<?php

namespace Tests\Feature\Provider;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ModelGenerationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['modly.base_url' => 'http://modly.test']);
    }

    public function test_customers_cannot_generate_product_models(): void
    {
        $this->actingAs(User::factory()->create())
            ->postJson(route('provider.model-generations.store'), ['image' => UploadedFile::fake()->image('sofa.jpg')])
            ->assertForbidden();
    }

    public function test_a_photo_starts_a_modly_job(): void
    {
        Http::fake(['modly.test/generate/from-image' => Http::response(['job_id' => 'job-1'])]);

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.model-generations.store'), ['image' => UploadedFile::fake()->image('sofa.jpg')])
            ->assertCreated()
            ->assertJson(['job_id' => 'job-1']);

        Http::assertSent(fn ($request) => $request->url() === 'http://modly.test/generate/from-image');
    }

    public function test_the_photo_must_be_an_image(): void
    {
        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.model-generations.store'), ['image' => UploadedFile::fake()->create('sofa.pdf', 10, 'application/pdf')])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('image');
    }

    public function test_an_offline_modly_gives_a_clear_message(): void
    {
        Http::fake(fn () => throw new ConnectionException('Connection refused'));

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.model-generations.store'), ['image' => UploadedFile::fake()->image('sofa.jpg')])
            ->assertServiceUnavailable()
            ->assertJsonPath('message', 'Modly could not start. Check that Modly is running and has a model installed, then try again.');
    }

    public function test_progress_is_reported_until_the_model_is_ready(): void
    {
        $provider = $this->providerWithJob();
        Http::fake(['modly.test/generate/status/job-1' => Http::sequence()
            ->push(['status' => 'running', 'progress' => 40, 'step' => 'Generating mesh'])
            ->push(['status' => 'done', 'progress' => 100, 'output_url' => '/workspace/sofa.glb'])]);

        $this->actingAs($provider)
            ->getJson(route('provider.model-generations.show', 'job-1'))
            ->assertOk()
            ->assertJson(['status' => 'running', 'progress' => 40, 'step' => 'Generating mesh', 'model_url' => null]);

        $this->actingAs($provider)
            ->getJson(route('provider.model-generations.show', 'job-1'))
            ->assertJson(['status' => 'done', 'model_url' => route('provider.model-generations.model', 'job-1')]);
    }

    public function test_the_finished_model_is_passed_through_as_a_glb(): void
    {
        $provider = $this->providerWithJob();
        Http::fake([
            'modly.test/generate/status/job-1' => Http::response(['status' => 'done', 'progress' => 100, 'output_url' => '/workspace/sofa.glb']),
            'modly.test/workspace/sofa.glb' => Http::response('glTF-binary-bytes'),
        ]);

        $response = $this->actingAs($provider)->get(route('provider.model-generations.model', 'job-1'));

        $response->assertOk()->assertHeader('Content-Type', 'model/gltf-binary');
        $this->assertSame('glTF-binary-bytes', $response->getContent());
    }

    public function test_another_provider_cannot_see_the_job(): void
    {
        $this->providerWithJob();

        $this->actingAs(User::factory()->provider()->create())
            ->getJson(route('provider.model-generations.show', 'job-1'))
            ->assertNotFound();
    }

    private function providerWithJob(): User
    {
        $provider = User::factory()->provider()->create();
        Http::fake(['modly.test/generate/from-image' => Http::response(['job_id' => 'job-1'])]);
        $this->actingAs($provider)->postJson(route('provider.model-generations.store'), ['image' => UploadedFile::fake()->image('sofa.jpg')]);
        Http::clearResolvedInstances();

        return $provider;
    }
}
