<?php

namespace Tests\Feature\Customer;

use App\Enums\DesignBudget;
use App\Enums\RoomSource;
use App\Models\DesignProject;
use App\Models\Product;
use App\Models\ProjectItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\Concerns\CreatesModelUploads;
use Tests\TestCase;

class DesignProjectTest extends TestCase
{
    use CreatesModelUploads, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Storage::fake('local');
    }

    public function test_customers_can_create_a_room_from_dimensions(): void
    {
        $customer = User::factory()->create();

        $response = $this->actingAs($customer)->post(route('customer.projects.store'), [
            'name' => 'Living room',
            'room_source' => 'dimensions',
            'room_length_m' => '4.8',
            'room_width_m' => '3.6',
            'room_height_m' => '2.7',
            'budget_range' => '3000_5000',
        ]);

        $project = DesignProject::sole();
        $response->assertRedirect(route('customer.projects.show', $project));
        $this->assertSame($customer->id, $project->customer_id);
        $this->assertSame(RoomSource::Dimensions, $project->room_source);
        $this->assertSame(4.8, $project->room_length_m);
        $this->assertNull($project->budget);
        $this->assertSame(DesignBudget::ThreeToFiveThousand, $project->budget_range);
        $this->assertNull($project->room_model_path);
    }

    public function test_customers_can_draw_an_l_shaped_room(): void
    {
        $customer = User::factory()->create();

        $this->actingAs($customer)->post(route('customer.projects.store'), [
            'name' => 'Studio',
            'room_source' => 'dimensions',
            'room_length_m' => '2',
            'room_width_m' => '1.5',
            'room_height_m' => '2.7',
            'budget_range' => '3000_5000',
            'floor_plan' => ['cell' => 0.5, 'rows' => ['..##', '..##', '####']],
        ])->assertSessionHasNoErrors();

        $this->assertSame(['cell' => 0.5, 'rows' => ['..##', '..##', '####']], DesignProject::sole()->floor_plan);
    }

    public function test_a_drawn_room_must_be_one_joined_up_floor(): void
    {
        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.store'), [
                'name' => 'Studio',
                'room_source' => 'dimensions',
                'room_length_m' => '2',
                'room_width_m' => '1',
                'room_height_m' => '2.7',
                'budget_range' => '3000_5000',
                'floor_plan' => ['rows' => ['#..#', '#..#']],
            ])
            ->assertSessionHasErrors('floor_plan');

        $this->assertSame(0, DesignProject::count());
    }

    public function test_a_room_from_dimensions_needs_a_real_size(): void
    {
        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.store'), [
                'name' => '',
                'room_source' => 'dimensions',
                'room_length_m' => '0.5',
                'room_width_m' => '',
                'room_height_m' => '1',
            ])
            ->assertSessionHasErrors(['name', 'room_length_m', 'room_width_m', 'room_height_m']);

        $this->assertDatabaseCount('design_projects', 0);
    }

    public function test_customers_can_create_a_room_from_their_own_model(): void
    {
        $customer = User::factory()->create();

        $this->actingAs($customer)->post(route('customer.projects.store'), [
            'name' => 'Office',
            'room_source' => 'upload',
            'room_model' => $this->glbUpload('office.glb'),
        ]);

        $project = DesignProject::sole();
        $this->assertSame(RoomSource::Upload, $project->room_source);
        $this->assertNull($project->room_length_m);
        $this->assertStringEndsWith('.glb', $project->room_model_path);
        Storage::disk('local')->assertExists($project->room_model_path);
    }

    public function test_an_uploaded_room_must_be_a_gltf_model(): void
    {
        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.store'), [
                'name' => 'Office',
                'room_source' => 'upload',
                'room_model' => UploadedFile::fake()->createWithContent('office.glb', 'this is not a model file'),
            ])
            ->assertSessionHasErrors(['room_model' => 'This file is not a real .glb model.']);

        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.store'), ['name' => 'Office', 'room_source' => 'upload'])
            ->assertSessionHasErrors(['room_model' => 'Upload your room as a .glb or .gltf file.']);

        $this->assertDatabaseCount('design_projects', 0);
    }

    public function test_providers_cannot_create_projects(): void
    {
        $this->actingAs(User::factory()->provider()->create())
            ->post(route('customer.projects.store'), ['name' => 'Shop'])
            ->assertForbidden();

        $this->assertDatabaseCount('design_projects', 0);
    }

    public function test_the_project_list_shows_only_the_customers_own_projects(): void
    {
        $own = DesignProject::factory()->uploadedRoom()->create();
        DesignProject::factory()->create();

        $this->actingAs($own->customer)
            ->get(route('customer.projects.index'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('customer/projects/index')
                ->has('projects', 1)
                ->where('projects.0.id', $own->id)
                ->where('projects.0.room_source_label', 'Uploaded 3D Room')
                ->where('projects.0.status', 'empty'));
    }

    public function test_the_editor_restores_the_room_and_every_placed_piece(): void
    {
        $project = DesignProject::factory()->create();
        $item = ProjectItem::factory()->for($project, 'project')->create([
            'position_x' => 1.25, 'position_y' => 0, 'position_z' => -0.5,
            'rotation_y' => 90, 'scale_x' => 1.2, 'scale_y' => 1, 'scale_z' => 0.8,
        ]);
        $published = Product::factory()->published()->create();
        Product::factory()->create();

        $this->actingAs($project->customer)
            ->get(route('customer.projects.show', $project))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('customer/projects/show')
                ->where('project.id', $project->id)
                ->where('project.total_price', $item->product->price)
                ->has('items', 1)
                ->where('items.0.position_x', 1.25)
                ->where('items.0.rotation_y', 90)
                ->where('items.0.scale_x', 1.2)
                ->where('items.0.scale_z', 0.8)
                ->where('placedProducts.0.id', $item->product_id)
                ->has('catalog', 2)
                ->where('catalog', fn ($catalog) => collect($catalog)->pluck('id')->contains($published->id)));
    }

    public function test_customers_cannot_open_or_change_another_customers_project(): void
    {
        $project = DesignProject::factory()->create(['name' => 'Theirs']);
        $stranger = User::factory()->create();

        $this->actingAs($stranger)->get(route('customer.projects.show', $project))->assertForbidden();
        $this->actingAs($stranger)->patch(route('customer.projects.update', $project), ['name' => 'Mine'])->assertForbidden();
        $this->actingAs($stranger)->delete(route('customer.projects.destroy', $project))->assertForbidden();
        $this->actingAs($stranger)->post(route('customer.projects.duplicate', $project))->assertForbidden();
        $this->actingAs($stranger)->put(route('customer.projects.layout.update', $project), ['items' => [], 'conflict_count' => 0])->assertForbidden();
        $this->actingAs($stranger)->put(route('customer.projects.budget.update', $project), ['budget_range' => 'no_limit'])->assertForbidden();

        $this->assertModelExists($project);
        $this->assertSame('Theirs', $project->fresh()->name);
        $this->assertDatabaseCount('design_projects', 1);
    }

    public function test_customers_can_rename_a_project(): void
    {
        $project = DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->patch(route('customer.projects.update', $project), ['name' => 'Guest bedroom'])
            ->assertSessionHasNoErrors();

        $this->assertSame('Guest bedroom', $project->fresh()->name);
    }

    public function test_customers_can_pick_a_budget_range_in_the_editor(): void
    {
        $project = DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->from(route('customer.projects.show', $project))
            ->put(route('customer.projects.budget.update', $project), ['budget_range' => '1000_3000'])
            ->assertRedirect(route('customer.projects.show', $project));

        $this->assertSame(DesignBudget::OneToThreeThousand, $project->fresh()->budget_range);

        $this->actingAs($project->customer)
            ->get(route('customer.projects.show', $project))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('project.budget_range', '1000_3000')
                ->where('project.budget_range_label', 'RM1,000–RM3,000')
                ->where('project.budget_limit', 3000));
    }

    public function test_budgets_go_up_to_one_hundred_thousand_cheapest_first(): void
    {
        $project = DesignProject::factory()->create(['budget_range' => DesignBudget::FiftyToHundredThousand]);

        $this->actingAs($project->customer)
            ->get(route('customer.projects.show', $project))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('designChoices.budgets', [
                    ['value' => 'under_1000', 'label' => 'Below RM1,000'],
                    ['value' => '1000_3000', 'label' => 'RM1,000–RM3,000'],
                    ['value' => '3000_5000', 'label' => 'RM3,000–RM5,000'],
                    ['value' => '5000_10000', 'label' => 'RM5,000–RM10,000'],
                    ['value' => '10000_20000', 'label' => 'RM10,000–RM20,000'],
                    ['value' => '20000_50000', 'label' => 'RM20,000–RM50,000'],
                    ['value' => '50000_100000', 'label' => 'RM50,000–RM100,000'],
                    ['value' => 'no_limit', 'label' => 'No Limit'],
                ])
                ->where('project.budget_limit', 100000));
    }

    public function test_only_the_offered_budget_ranges_are_accepted(): void
    {
        $project = DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->put(route('customer.projects.budget.update', $project), ['budget_range' => '2500'])
            ->assertSessionHasErrors('budget_range');

        $this->assertNull($project->fresh()->budget_range);
    }

    public function test_duplicating_copies_the_room_and_pieces_independently(): void
    {
        $project = DesignProject::factory()->uploadedRoom()->create(['name' => 'Office']);
        Storage::disk('local')->put($project->room_model_path, 'glb');
        ProjectItem::factory()->for($project, 'project')->count(2)->create();

        $this->actingAs($project->customer)->post(route('customer.projects.duplicate', $project));

        $copy = DesignProject::whereKeyNot($project->id)->sole();
        $this->assertSame('Office (copy)', $copy->name);
        $this->assertSame($project->customer_id, $copy->customer_id);
        $this->assertCount(2, $copy->items);
        $this->assertNotSame($project->room_model_path, $copy->room_model_path);
        Storage::disk('local')->assertExists($copy->room_model_path);

        $copy->items()->delete();
        $this->assertCount(2, $project->fresh()->items);
    }

    public function test_deleting_a_project_removes_its_files(): void
    {
        $project = DesignProject::factory()->uploadedRoom()->create();
        Storage::disk('local')->put($project->room_model_path, 'glb');

        $this->actingAs($project->customer)
            ->delete(route('customer.projects.destroy', $project))
            ->assertRedirect(route('customer.projects.index'));

        $this->assertModelMissing($project);
        Storage::disk('local')->assertMissing($project->room_model_path);
    }

    public function test_saving_the_layout_replaces_pieces_and_keeps_a_snapshot(): void
    {
        $project = DesignProject::factory()->create();
        ProjectItem::factory()->for($project, 'project')->create();
        $sofa = Product::factory()->published()->create(['price' => 2500]);
        $table = Product::factory()->published()->create(['price' => 800]);

        $this->actingAs($project->customer)
            ->put(route('customer.projects.layout.update', $project), [
                'items' => [
                    $this->piece($sofa, ['position_x' => 1.5, 'rotation_y' => 45, 'scale_x' => 1.2]),
                    $this->piece($table, ['position_z' => -1]),
                ],
                'conflict_count' => 1,
                'thumbnail' => 'data:image/png;base64,'.base64_encode(UploadedFile::fake()->image('room.png', 8, 6)->getContent()),
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('customer.projects.show', $project));

        $project->refresh()->load('items.product');
        $this->assertCount(2, $project->items);
        $this->assertSame(3300.0, $project->totalPrice());
        $this->assertSame(1.2, $project->items->firstWhere('product_id', $sofa->id)->scale_x);
        $this->assertSame(1, $project->conflict_count);
        Storage::disk('local')->assertExists($project->thumbnail_path);
    }

    public function test_resizing_a_piece_does_not_change_its_price(): void
    {
        $project = DesignProject::factory()->create();
        $sofa = Product::factory()->published()->create(['price' => 2500]);

        $this->actingAs($project->customer)->put(route('customer.projects.layout.update', $project), [
            'items' => [$this->piece($sofa, ['scale_x' => 2, 'scale_y' => 2, 'scale_z' => 2])],
            'conflict_count' => 0,
        ]);

        $this->assertSame(2500.0, $project->fresh()->load('items.product')->totalPrice());
    }

    public function test_the_layout_rejects_unpublished_pieces_that_were_not_already_in_the_room(): void
    {
        $project = DesignProject::factory()->create();
        $draft = Product::factory()->create();

        $this->actingAs($project->customer)
            ->put(route('customer.projects.layout.update', $project), [
                'items' => [$this->piece($draft)],
                'conflict_count' => 0,
            ])
            ->assertSessionHasErrors('items');

        $this->assertCount(0, $project->items);
    }

    public function test_a_piece_unpublished_after_placing_can_stay_in_the_room(): void
    {
        $item = ProjectItem::factory()->create();
        $item->product->update(['status' => 'draft']);

        $this->actingAs($item->project->customer)
            ->put(route('customer.projects.layout.update', $item->project), [
                'items' => [$this->piece($item->product)],
                'conflict_count' => 0,
            ])
            ->assertSessionHasNoErrors();
    }

    public function test_a_bad_snapshot_is_rejected(): void
    {
        $project = DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->put(route('customer.projects.layout.update', $project), [
                'items' => [],
                'conflict_count' => 0,
                'thumbnail' => 'data:image/png;base64,'.base64_encode('not an image'),
            ])
            ->assertSessionHasErrors('thumbnail');
    }

    public function test_customers_can_add_a_marketplace_piece_to_a_project(): void
    {
        $project = DesignProject::factory()->create();
        $product = Product::factory()->published()->create();

        $this->actingAs($project->customer)
            ->post(route('customer.projects.items.store', $project), ['product_id' => $product->id])
            ->assertSessionHasNoErrors();

        $this->assertSame([$product->id], $project->items()->pluck('product_id')->all());
    }

    public function test_draft_pieces_cannot_be_added_from_the_marketplace(): void
    {
        $project = DesignProject::factory()->create();
        $draft = Product::factory()->create();

        $this->actingAs($project->customer)
            ->post(route('customer.projects.items.store', $project), ['product_id' => $draft->id])
            ->assertSessionHasErrors('product_id');

        $this->assertCount(0, $project->items);
    }

    public function test_the_room_planner_opens_the_latest_project(): void
    {
        $customer = User::factory()->create();
        DesignProject::factory()->for($customer, 'customer')->create(['updated_at' => now()->subDay()]);
        $latest = DesignProject::factory()->for($customer, 'customer')->create();

        $this->actingAs($customer)
            ->get(route('customer.planner'))
            ->assertRedirect(route('customer.projects.show', $latest));
    }

    public function test_the_room_planner_starts_a_new_project_when_there_is_none(): void
    {
        $this->actingAs(User::factory()->create())
            ->get(route('customer.planner'))
            ->assertRedirect(route('customer.projects.create'));
    }

    /**
     * @param  array<string, float>  $overrides
     * @return array<string, float|int>
     */
    private function piece(Product $product, array $overrides = []): array
    {
        return [
            'product_id' => $product->id,
            'position_x' => 0, 'position_y' => 0, 'position_z' => 0,
            'rotation_y' => 0,
            'scale_x' => 1, 'scale_y' => 1, 'scale_z' => 1,
            ...$overrides,
        ];
    }
}
