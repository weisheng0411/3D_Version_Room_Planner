<?php

namespace Tests\Feature\Provider;

use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductPublicationTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_product_with_a_model_can_be_published(): void
    {
        $product = Product::factory()->create();

        $this->actingAs($product->provider)
            ->post(route('provider.products.publication.store', $product))
            ->assertSessionHasNoErrors();

        $this->assertSame(ProductStatus::Published, $product->fresh()->status);
    }

    public function test_a_product_without_a_model_cannot_be_published(): void
    {
        $product = Product::factory()->withoutModel()->create();

        $this->actingAs($product->provider)
            ->post(route('provider.products.publication.store', $product))
            ->assertSessionHasErrors(['publish' => 'Upload a 3D model (.glb or .gltf).']);

        $this->assertSame(ProductStatus::Draft, $product->fresh()->status);
    }

    public function test_a_published_product_can_be_moved_back_to_draft(): void
    {
        $product = Product::factory()->published()->create();

        $this->actingAs($product->provider)->delete(route('provider.products.publication.destroy', $product));

        $this->assertSame(ProductStatus::Draft, $product->fresh()->status);
    }

    public function test_providers_cannot_publish_another_providers_product(): void
    {
        $product = Product::factory()->create();

        $this->actingAs(User::factory()->provider()->create())
            ->post(route('provider.products.publication.store', $product))
            ->assertForbidden();

        $this->actingAs(User::factory()->provider()->create())
            ->delete(route('provider.products.publication.destroy', $product->fresh()))
            ->assertForbidden();

        $this->assertSame(ProductStatus::Draft, $product->fresh()->status);
    }
}
