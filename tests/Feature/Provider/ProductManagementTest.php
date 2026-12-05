<?php

namespace Tests\Feature\Provider;

use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\ProjectItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\Concerns\CreatesModelUploads;
use Tests\TestCase;

class ProductManagementTest extends TestCase
{
    use CreatesModelUploads, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
    }

    public function test_guests_are_redirected_to_login(): void
    {
        $this->get(route('provider.products.index'))->assertRedirect(route('login'));
    }

    public function test_customers_cannot_reach_provider_pages(): void
    {
        $customer = User::factory()->create();

        $this->actingAs($customer)->get(route('provider.products.index'))->assertForbidden();
        $this->actingAs($customer)->get(route('provider.products.create'))->assertForbidden();
        $this->actingAs($customer)->post(route('provider.products.store'), $this->validDetails())->assertForbidden();
        $this->assertDatabaseCount('products', 0);
    }

    public function test_providers_see_only_their_own_products(): void
    {
        $provider = User::factory()->provider()->create();
        $own = Product::factory()->for($provider, 'provider')->create();
        Product::factory()->create();

        $this->actingAs($provider)
            ->get(route('provider.products.index'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('provider/products/index')
                ->has('products', 1)
                ->where('products.0.id', $own->id));
    }

    public function test_the_product_form_offers_categories_and_conditions(): void
    {
        $this->actingAs(User::factory()->provider()->create())
            ->get(route('provider.products.create'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('provider/products/create')
                ->has('categories', 9)
                ->missing('hi3dUrl')
                ->where('conditions', [
                    ['value' => 'new', 'label' => 'New'],
                    ['value' => 'second_hand', 'label' => 'Second-hand'],
                ]));
    }

    public function test_providers_can_create_a_product_with_its_model(): void
    {
        $provider = User::factory()->provider()->create();

        $response = $this->actingAs($provider)->post(route('provider.products.store'), [
            ...$this->validDetails(),
            'model' => $this->glbUpload(),
        ]);

        $product = Product::sole();
        $response->assertRedirect(route('provider.products.edit', $product));
        $this->assertSame($provider->id, $product->provider_id);
        $this->assertSame('Oak sideboard', $product->name);
        $this->assertSame('Nordwood', $product->brand);
        $this->assertSame(ProductStatus::Draft, $product->status);
        $this->assertFalse($product->is_sample);
        $this->assertStringEndsWith('.glb', $product->model_path);
        Storage::disk('public')->assertExists($product->model_path);
    }

    public function test_a_large_model_is_accepted(): void
    {
        $provider = User::factory()->provider()->create();
        $model = $this->largeGlbUpload(60 * 1024 * 1024);

        $this->actingAs($provider)
            ->post(route('provider.products.store'), [...$this->validDetails(), 'model' => $model])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseCount('products', 1);
    }

    public function test_a_product_needs_its_details_and_a_model(): void
    {
        $provider = User::factory()->provider()->create();

        $this->actingAs($provider)
            ->post(route('provider.products.store'), [])
            ->assertSessionHasErrors([
                'name', 'brand', 'description', 'category', 'price', 'condition',
                'length_m', 'width_m', 'height_m', 'model' => 'Upload the 3D model (.glb or .gltf).',
            ]);
    }

    public function test_only_new_and_second_hand_are_accepted_conditions(): void
    {
        $this->actingAs(User::factory()->provider()->create())
            ->post(route('provider.products.store'), [...$this->validDetails(), 'condition' => 'good', 'model' => $this->glbUpload()])
            ->assertSessionHasErrors('condition');
    }

    public function test_a_model_that_is_not_gltf_is_rejected(): void
    {
        $provider = User::factory()->provider()->create();

        $this->actingAs($provider)
            ->post(route('provider.products.store'), [
                ...$this->validDetails(),
                'model' => UploadedFile::fake()->createWithContent('chair.glb', 'renamed jpeg'),
            ])
            ->assertSessionHasErrors(['model' => 'This file is not a real .glb model.']);

        $this->assertDatabaseCount('products', 0);
    }

    public function test_providers_cannot_edit_another_providers_product(): void
    {
        $product = Product::factory()->create(['name' => 'Original']);
        $otherProvider = User::factory()->provider()->create();

        $this->actingAs($otherProvider)->get(route('provider.products.edit', $product))->assertForbidden();
        $this->actingAs($otherProvider)
            ->put(route('provider.products.update', $product), $this->validDetails())
            ->assertForbidden();

        $this->assertSame('Original', $product->fresh()->name);
    }

    public function test_updating_keeps_the_model_unless_a_new_one_is_uploaded(): void
    {
        $product = Product::factory()->create();
        $model = $product->model_path;

        $this->actingAs($product->provider)
            ->put(route('provider.products.update', $product), [...$this->validDetails(), 'price' => '420.50'])
            ->assertRedirect(route('provider.products.edit', $product));

        $product->refresh();
        $this->assertSame(420.5, $product->price);
        $this->assertSame($model, $product->model_path);
    }

    public function test_a_new_product_can_be_saved_and_published_at_once(): void
    {
        $provider = User::factory()->provider()->create();

        $this->actingAs($provider)
            ->post(route('provider.products.store'), [
                ...$this->validDetails(),
                'model' => $this->glbUpload(),
                'publish' => '1',
            ])
            ->assertSessionHasNoErrors();

        $this->assertSame(ProductStatus::Published, Product::sole()->status);
    }

    public function test_saving_a_draft_can_publish_it(): void
    {
        $product = Product::factory()->create();

        $this->actingAs($product->provider)
            ->put(route('provider.products.update', $product), [...$this->validDetails(), 'publish' => '1'])
            ->assertRedirect(route('provider.products.edit', $product));

        $this->assertSame(ProductStatus::Published, $product->refresh()->status);
    }

    public function test_saving_and_publishing_without_a_model_changes_nothing(): void
    {
        $product = Product::factory()->withoutModel()->create();

        $this->actingAs($product->provider)
            ->put(route('provider.products.update', $product), [...$this->validDetails(), 'publish' => '1'])
            ->assertSessionHasErrors('publish');

        $product->refresh();
        $this->assertSame(ProductStatus::Draft, $product->status);
        $this->assertNotSame('Oak sideboard', $product->name);
    }

    public function test_replacing_the_model_removes_the_old_file(): void
    {
        $product = Product::factory()->create();
        $oldModel = $product->model_path;
        Storage::disk('public')->put($oldModel, 'old');

        $this->actingAs($product->provider)
            ->put(route('provider.products.update', $product), [...$this->validDetails(), 'model' => $this->gltfUpload()]);

        $product->refresh();
        $this->assertStringEndsWith('.gltf', $product->model_path);
        Storage::disk('public')->assertExists($product->model_path);
        Storage::disk('public')->assertMissing($oldModel);
    }

    public function test_the_model_picture_is_saved_and_shown_in_listings(): void
    {
        $provider = User::factory()->provider()->create();

        $this->actingAs($provider)->post(route('provider.products.store'), [
            ...$this->validDetails(),
            'model' => $this->glbUpload(),
            'thumbnail' => UploadedFile::fake()->image('thumbnail.png', 480, 384),
        ])->assertSessionHasNoErrors();

        $product = Product::sole();
        Storage::disk('public')->assertExists($product->thumbnail_path);

        $this->actingAs($provider)
            ->get(route('provider.products.index'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('products.0.thumbnail_url', Storage::disk('public')->url($product->thumbnail_path)));
    }

    public function test_a_new_picture_replaces_the_old_one(): void
    {
        $product = Product::factory()->create(['thumbnail_path' => 'products/old-thumbnail.png']);
        Storage::disk('public')->put('products/old-thumbnail.png', 'old');

        $this->actingAs($product->provider)->put(route('provider.products.update', $product), [
            ...$this->validDetails(),
            'thumbnail' => UploadedFile::fake()->image('thumbnail.webp'),
        ])->assertSessionHasNoErrors();

        $product->refresh();
        Storage::disk('public')->assertExists($product->thumbnail_path);
        Storage::disk('public')->assertMissing('products/old-thumbnail.png');
    }

    public function test_replacing_the_model_drops_the_outdated_picture(): void
    {
        $product = Product::factory()->create(['thumbnail_path' => 'products/old-thumbnail.png']);
        Storage::disk('public')->put('products/old-thumbnail.png', 'old');

        $this->actingAs($product->provider)
            ->put(route('provider.products.update', $product), [...$this->validDetails(), 'model' => $this->gltfUpload()]);

        $this->assertNull($product->refresh()->thumbnail_path);
        Storage::disk('public')->assertMissing('products/old-thumbnail.png');
    }

    public function test_a_picture_that_is_not_an_image_is_rejected(): void
    {
        $product = Product::factory()->create();

        $this->actingAs($product->provider)
            ->put(route('provider.products.update', $product), [
                ...$this->validDetails(),
                'thumbnail' => UploadedFile::fake()->create('thumbnail.pdf', 10, 'application/pdf'),
            ])
            ->assertSessionHasErrors('thumbnail');

        $this->assertNull($product->refresh()->thumbnail_path);
    }

    public function test_providers_can_delete_a_product_and_its_files(): void
    {
        $product = Product::factory()->create();
        Storage::disk('public')->put($product->filesDirectory().'/model.glb', 'glb');

        $this->actingAs($product->provider)
            ->delete(route('provider.products.destroy', $product))
            ->assertRedirect(route('provider.products.index'));

        $this->assertModelMissing($product);
        Storage::disk('public')->assertMissing($product->filesDirectory().'/model.glb');
    }

    public function test_deleting_a_placed_product_removes_it_from_rooms(): void
    {
        $item = ProjectItem::factory()->create();
        $product = $item->product;

        $this->actingAs($product->provider)->delete(route('provider.products.destroy', $product));

        $this->assertModelMissing($product);
        $this->assertModelMissing($item);
        $this->assertModelExists($item->project);
    }

    public function test_providers_cannot_delete_another_providers_product(): void
    {
        $product = Product::factory()->create();

        $this->actingAs(User::factory()->provider()->create())
            ->delete(route('provider.products.destroy', $product))
            ->assertForbidden();

        $this->assertModelExists($product);
    }

    /**
     * @return array<string, string>
     */
    private function validDetails(): array
    {
        return [
            'name' => 'Oak sideboard',
            'brand' => 'Nordwood',
            'description' => 'Three drawers, soft close.',
            'category' => 'storage',
            'price' => '1200',
            'condition' => 'new',
            'length_m' => '1.6',
            'width_m' => '0.45',
            'height_m' => '0.8',
        ];
    }
}
