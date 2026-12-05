<?php

namespace Tests\Feature\Customer;

use App\Models\DesignProject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class ModlyRoomGenerationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        config(['modly.base_url' => 'http://modly.test']);
    }

    public function test_the_page_still_opens_when_modly_is_offline(): void
    {
        Http::fake(fn () => throw new ConnectionException('Connection refused'));

        $this->actingAs(User::factory()->create())
            ->get(route('customer.modly.room.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('customer/modly/room')
                ->where('isModlyOnline', false)
                ->where('models', []));
    }

    public function test_submitting_a_photo_starts_a_job_without_waiting_for_it(): void
    {
        Http::fake(['modly.test/generate/from-image' => Http::response(['job_id' => 'job-1'])]);

        $this->actingAs(User::factory()->create())
            ->post(route('customer.modly.room.generate'), $this->photo())
            ->assertRedirect(route('customer.modly.room.index', ['job' => 'job-1']));

        $this->assertDatabaseEmpty('design_projects');
        Http::assertSentCount(1);
    }

    public function test_the_page_shows_the_progress_of_a_running_job(): void
    {
        $customer = User::factory()->create();
        $this->startJob($customer);
        Http::fake(['modly.test/generate/status/job-1' => Http::response(['status' => 'running', 'progress' => 40, 'step' => 'Generating mesh'])]);

        $this->actingAs($customer)
            ->get(route('customer.modly.room.index', ['job' => 'job-1']))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('job.status', 'running')
                ->where('job.progress', 40)
                ->where('job.step', 'Generating mesh')
                ->where('job.name', 'Bedroom'));

        $this->assertDatabaseEmpty('design_projects');
    }

    public function test_a_finished_job_creates_the_project_once_and_opens_the_editor(): void
    {
        $customer = User::factory()->create();
        $this->startJob($customer);
        Http::fake([
            'modly.test/generate/status/job-1' => Http::response(['status' => 'done', 'progress' => 100, 'output_url' => '/workspace/rooms/job-1.glb']),
            'modly.test/workspace/rooms/job-1.glb' => Http::response('glb-bytes'),
        ]);

        $response = $this->actingAs($customer)->get(route('customer.modly.room.index', ['job' => 'job-1']));
        $this->actingAs($customer)->get(route('customer.modly.room.index', ['job' => 'job-1']));

        $project = DesignProject::sole();
        $response->assertRedirect(route('customer.projects.show', $project));
        $this->assertSame($customer->id, $project->customer_id);
        $this->assertSame('Bedroom', $project->name);
        $this->assertEquals(3000, $project->budget);
        $this->assertSame('glb-bytes', Storage::disk('public')->get($project->room_model_path));
    }

    #[TestWith(['error', 'Modly generation failed'])]
    #[TestWith(['cancelled', null])]
    public function test_a_failed_job_creates_no_project_and_says_so(string $status, ?string $error): void
    {
        $customer = User::factory()->create();
        $this->startJob($customer);
        Http::fake(['modly.test/generate/status/job-1' => Http::response(['status' => $status, 'error' => $error])]);

        $this->actingAs($customer)
            ->get(route('customer.modly.room.index', ['job' => 'job-1']))
            ->assertRedirect(route('customer.modly.room.index'))
            ->assertInertiaFlash('toast.type', 'error');

        $this->assertDatabaseEmpty('design_projects');
    }

    public function test_a_failed_output_download_creates_no_project(): void
    {
        $customer = User::factory()->create();
        $this->startJob($customer);
        Http::fake([
            'modly.test/generate/status/job-1' => Http::response(['status' => 'done', 'output_url' => '/workspace/rooms/job-1.glb']),
            'modly.test/workspace/rooms/job-1.glb' => Http::response('missing', 404),
        ]);

        $this->actingAs($customer)
            ->get(route('customer.modly.room.index', ['job' => 'job-1']))
            ->assertRedirect(route('customer.modly.room.index'));

        $this->assertDatabaseEmpty('design_projects');
    }

    public function test_customers_cannot_watch_or_claim_someone_elses_job(): void
    {
        $this->startJob(User::factory()->create());
        Http::fake([
            'modly.test/generate/status/job-1' => Http::response(['status' => 'done', 'output_url' => '/workspace/rooms/job-1.glb']),
            'modly.test/workspace/rooms/job-1.glb' => Http::response('glb-bytes'),
            'modly.test/model/all' => Http::response([]),
        ]);

        $this->actingAs(User::factory()->create())
            ->get(route('customer.modly.room.index', ['job' => 'job-1']))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->where('job', null));

        $this->assertDatabaseEmpty('design_projects');
    }

    private function startJob(User $customer): void
    {
        Http::fake(['modly.test/generate/from-image' => Http::response(['job_id' => 'job-1'])]);

        $this->actingAs($customer)->post(route('customer.modly.room.generate'), $this->photo(['budget' => 3000]));

        Http::clearResolvedInstances();
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function photo(array $overrides = []): array
    {
        return [
            'image' => UploadedFile::fake()->image('room.jpg'),
            'name' => 'Bedroom',
            ...$overrides,
        ];
    }
}
