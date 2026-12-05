<?php

namespace Tests\Feature\Provider;

use App\Models\Product;
use App\Models\ProjectItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_new_provider_sees_empty_counts(): void
    {
        $this->actingAs(User::factory()->provider()->create())
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('provider/dashboard')
                ->where('stats', ['total' => 0, 'published' => 0, 'draft' => 0])
                ->has('products', 0));
    }

    public function test_counts_and_list_cover_only_the_providers_own_products(): void
    {
        $provider = User::factory()->provider()->create();
        Product::factory()->for($provider, 'provider')->published()->count(2)->create();
        $placed = Product::factory()->for($provider, 'provider')->create();
        ProjectItem::factory()->for($placed)->create();
        Product::factory()->published()->create();

        $this->actingAs($provider)
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('stats', ['total' => 3, 'published' => 2, 'draft' => 1])
                ->has('products', 3)
                ->where('products', fn ($products) => collect($products)
                    ->firstWhere('id', $placed->id)['placements_count'] === 1));
    }

    public function test_deleting_from_the_dashboard_returns_to_the_dashboard(): void
    {
        Storage::fake('public');
        $product = Product::factory()->create();

        $this->actingAs($product->provider)
            ->from(route('provider.dashboard'))
            ->delete(route('provider.products.destroy', $product))
            ->assertRedirect(route('provider.dashboard'));
    }
}
