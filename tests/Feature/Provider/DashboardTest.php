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
                ->where('stats', ['total' => 0, 'published' => 0, 'draft' => 0, 'placements' => 0, 'rooms' => 0, 'liveValue' => 0])
                ->where('attention', [])
                ->where('topPlaced', [])
                ->has('products', 0));
    }

    public function test_counts_and_list_cover_only_the_providers_own_products(): void
    {
        $provider = User::factory()->provider()->create();
        Product::factory()->for($provider, 'provider')->published()->count(2)->create(['price' => 500]);
        $placed = Product::factory()->for($provider, 'provider')->create();
        ProjectItem::factory()->for($placed)->create();
        Product::factory()->published()->create();

        $this->actingAs($provider)
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('stats', ['total' => 3, 'published' => 2, 'draft' => 1, 'placements' => 1, 'rooms' => 1, 'liveValue' => 1000])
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

    public function test_a_new_provider_is_guided_to_add_their_first_product(): void
    {
        $this->actingAs(User::factory()->provider()->create())
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('providerGuide', 4)
                ->where('providerGuide.0.key', 'add')
                ->where('providerGuide.0.done', false)
                ->where('providerGuide.0.href', route('provider.products.create'))
                ->where('providerGuide.1.done', false)
                ->where('providerGuide.2.done', false)
                ->where('providerGuide.3.done', false));
    }

    public function test_guide_steps_tick_off_from_what_the_provider_has_done(): void
    {
        $provider = User::factory()->provider()->create();
        $draft = Product::factory()->for($provider, 'provider')->create([
            'status' => 'draft',
            'thumbnail_path' => 'products/thumbnail.webp',
        ]);

        $this->actingAs($provider)
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('providerGuide.0.done', true)
                ->where('providerGuide.1.done', true)
                ->where('providerGuide.2.done', false)
                ->where('providerGuide.2.href', route('provider.products.edit', $draft))
                ->where('providerGuide.3.done', false));

        $draft->update(['status' => 'published']);
        ProjectItem::factory()->create(['product_id' => $draft->id]);

        $this->actingAs($provider)
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('providerGuide.2.done', true)
                ->where('providerGuide.3.done', true));
    }

    public function test_the_guide_follows_providers_to_every_page_but_not_customers(): void
    {
        $this->actingAs(User::factory()->provider()->create())
            ->get(route('provider.products.create'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('providerGuide', 4)
                ->where('providerGuide.0.key', 'add'));

        $this->actingAs(User::factory()->create())
            ->get(route('marketplace'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('providerGuide', null));
    }

    public function test_attention_lists_what_each_listing_still_needs_most_urgent_first(): void
    {
        $provider = User::factory()->provider()->create();
        $complete = ['thumbnail_path' => 'products/t.webp', 'description' => str_repeat('Solid oak, oiled. ', 4)];
        Product::factory()->for($provider, 'provider')->published()->create([...$complete, 'name' => 'Finished']);
        Product::factory()->for($provider, 'provider')->published()->create(['name' => 'No picture', 'thumbnail_path' => null, 'description' => $complete['description']]);
        Product::factory()->for($provider, 'provider')->create([...$complete, 'name' => 'Draft']);
        Product::factory()->for($provider, 'provider')->withoutModel()->create([...$complete, 'name' => 'No model']);

        $this->actingAs($provider)
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('attention', 3)
                ->where('attention.0.name', 'No model')
                ->where('attention.0.action', 'Upload model')
                ->where('attention.1.name', 'Draft')
                ->where('attention.1.action', 'Publish')
                ->where('attention.2.name', 'No picture')
                ->where('attention.2.action', 'Check size'));
    }

    public function test_top_placed_ranks_pieces_by_how_many_rooms_hold_them(): void
    {
        $provider = User::factory()->provider()->create();
        $popular = Product::factory()->for($provider, 'provider')->published()->create(['name' => 'Popular']);
        $once = Product::factory()->for($provider, 'provider')->published()->create(['name' => 'Once']);
        Product::factory()->for($provider, 'provider')->published()->create(['name' => 'Never']);
        ProjectItem::factory()->for($popular)->count(3)->create();
        ProjectItem::factory()->for($once)->create();

        $this->actingAs($provider)
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('topPlaced', 2)
                ->where('topPlaced.0.name', 'Popular')
                ->where('topPlaced.0.placements', 3)
                ->where('topPlaced.1.name', 'Once')
                ->where('stats.rooms', 4));
    }
}
