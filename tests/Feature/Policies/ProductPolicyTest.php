<?php

namespace Tests\Feature\Policies;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductPolicyTest extends TestCase
{
    use RefreshDatabase;

    public function test_providers_can_list_and_create_products(): void
    {
        $provider = User::factory()->provider()->create();

        $this->assertTrue($provider->can('viewAny', Product::class));
        $this->assertTrue($provider->can('create', Product::class));
    }

    public function test_customers_cannot_list_or_create_products(): void
    {
        $customer = User::factory()->create();

        $this->assertFalse($customer->can('viewAny', Product::class));
        $this->assertFalse($customer->can('create', Product::class));
    }

    public function test_only_the_owning_provider_can_change_a_product(): void
    {
        $product = Product::factory()->create();
        $otherProvider = User::factory()->provider()->create();

        $this->assertTrue($product->provider->can('update', $product));
        $this->assertTrue($product->provider->can('delete', $product));
        $this->assertFalse($otherProvider->can('update', $product));
        $this->assertFalse($otherProvider->can('delete', $product));
    }
}
