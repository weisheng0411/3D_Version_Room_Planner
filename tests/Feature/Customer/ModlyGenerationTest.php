<?php

namespace Tests\Feature\Customer;

use App\Enums\ProductStatus;
use App\Enums\RoomSource;
use App\Models\DesignProject;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Sleep;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class ModlyGenerationTest extends TestCase
{
    use RefreshDatabase;

    private const string GLB = "glTF\x02\x00\x00\x00generated";

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        config(['modly.base_url' => 'http://modly.test', 'inertia.ssr.enabled' => false]);
        Http::preventStrayRequests();
    }

    public function test_customers_turn_a_photo_into_a_free_piece_placed_in_their_room(): void
    {
        $this->fakeSuccessfulGeneration();
        $customer = User::factory()->create();
        $project = DesignProject::factory()->for($customer, 'customer')->create();

        $response = $this->actingAs($customer)->post(route('customer.modly.generate'), [
            ...$this->furnitureDetails(),
            'project_id' => $project->id,
        ]);

        $product = Product::sole();
        $response->assertRedirect(route('customer.projects.show', $project));
        $this->assertSame($customer->id, $product->provider_id);
        $this->assertSame(ProductStatus::Draft, $product->status);
        $this->assertSame(0.0, $product->price);
        $this->assertSame(1.2, $product->length_m);
        Storage::disk('public')->assertExists($product->model_path);
        $this->assertSame(self::GLB, Storage::disk('public')->get($product->model_path));
        Storage::disk('public')->assertExists($product->photo_path);
        $this->assertSame([$product->id], $project->items()->pluck('product_id')->all());
    }

    public function test_a_generated_piece_stays_visible_in_its_room(): void
    {
        $this->fakeSuccessfulGeneration();
        $customer = User::factory()->create();
        $project = DesignProject::factory()->for($customer, 'customer')->create();

        $this->actingAs($customer)->post(route('customer.modly.generate'), [
            ...$this->furnitureDetails(),
            'project_id' => $project->id,
        ]);

        $this->actingAs($customer)->get(route('customer.projects.show', $project))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('placedProducts', 1)
                ->where('placedProducts.0.id', Product::sole()->id)
                ->has('catalog', 0));
    }

    public function test_customers_cannot_place_a_generated_piece_in_someone_elses_room(): void
    {
        $customer = User::factory()->create();
        $othersProject = DesignProject::factory()->create();

        $this->actingAs($customer)->post(route('customer.modly.generate'), [
            ...$this->furnitureDetails(),
            'project_id' => $othersProject->id,
        ])->assertSessionHasErrors(['project_id' => 'The selected room is invalid.']);

        $this->assertDatabaseCount('products', 0);
        Http::assertNothingSent();
    }

    public function test_generating_furniture_needs_a_photo_and_real_size(): void
    {
        $this->actingAs(User::factory()->create())
            ->post(route('customer.modly.generate'), [])
            ->assertSessionHasErrors(['image', 'name', 'category', 'length_m', 'width_m', 'height_m', 'project_id']);
    }

    public function test_providers_cannot_generate_customer_furniture(): void
    {
        $this->actingAs(User::factory()->provider()->create())
            ->post(route('customer.modly.generate'), $this->furnitureDetails())
            ->assertForbidden();
    }

    public function test_a_failed_generation_saves_nothing_and_says_why(): void
    {
        Http::fake([
            'modly.test/generate/from-image' => Http::response(['job_id' => 'job-1']),
            'modly.test/generate/status/job-1' => Http::response(['status' => 'error', 'error' => 'No object found']),
        ]);
        $customer = User::factory()->create();
        $project = DesignProject::factory()->for($customer, 'customer')->create();

        $this->actingAs($customer)
            ->from(route('customer.modly.index'))
            ->post(route('customer.modly.generate'), [...$this->furnitureDetails(), 'project_id' => $project->id])
            ->assertRedirect(route('customer.modly.index'))
            ->assertInertiaFlash('toast.message', 'Generation failed: Modly generation failed: No object found');

        $this->assertDatabaseCount('products', 0);
        $this->assertDatabaseCount('project_items', 0);
    }

    public function test_generation_waits_for_modly_to_finish(): void
    {
        Sleep::fake();
        Http::fake([
            'modly.test/generate/from-image' => Http::response(['job_id' => 'job-1']),
            'modly.test/generate/status/job-1' => Http::sequence()
                ->push(['status' => 'running'])
                ->push(['status' => 'done', 'output_url' => '/outputs/job-1.glb']),
            'modly.test/outputs/job-1.glb' => Http::response(self::GLB),
        ]);

        $this->actingAs(User::factory()->create())->post(route('customer.modly.room.generate'), [
            'name' => 'Bedroom',
            'image' => UploadedFile::fake()->image('room.jpg'),
        ]);

        Sleep::assertSleptTimes(1);
        $this->assertSame(self::GLB, Storage::disk('public')->get(DesignProject::sole()->room_model_path));
    }

    public function test_customers_turn_a_photo_into_a_new_room(): void
    {
        $this->fakeSuccessfulGeneration();
        $customer = User::factory()->create();

        $response = $this->actingAs($customer)->post(route('customer.modly.room.generate'), [
            'name' => 'Bedroom',
            'image' => UploadedFile::fake()->image('room.jpg'),
        ]);

        $project = DesignProject::sole();
        $response->assertRedirect(route('customer.projects.show', $project));
        $this->assertSame($customer->id, $project->customer_id);
        $this->assertSame(RoomSource::Upload, $project->room_source);
        $this->assertNull($project->budget);
        $this->assertNotNull($project->room_model_path);
        $this->assertSame(self::GLB, Storage::disk('public')->get($project->room_model_path));
    }

    public function test_the_generation_pages_open_when_modly_is_failing(): void
    {
        Http::fake(['modly.test/models' => Http::response('', 500)]);
        $customer = User::factory()->create();
        $project = DesignProject::factory()->for($customer, 'customer')->create();

        $this->actingAs($customer)->get(route('customer.modly.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('customer/modly/index')
                ->where('models', [])
                ->where('projects.0.id', $project->id));

        $this->actingAs($customer)->get(route('customer.modly.room.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->where('models', []));
    }

    private function fakeSuccessfulGeneration(): void
    {
        Http::fake([
            'modly.test/generate/from-image' => Http::response(['job_id' => 'job-1']),
            'modly.test/generate/status/job-1' => Http::response(['status' => 'done', 'output_url' => '/outputs/job-1.glb']),
            'modly.test/outputs/job-1.glb' => Http::response(self::GLB),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function furnitureDetails(): array
    {
        return [
            'image' => UploadedFile::fake()->image('sideboard.jpg'),
            'name' => 'Oak sideboard',
            'category' => 'storage',
            'length_m' => '1.2',
            'width_m' => '0.45',
            'height_m' => '0.8',
        ];
    }
}
