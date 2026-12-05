<?php

namespace Tests\Feature;

use App\Enums\ProductCategory;
use App\Models\DesignProject;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class MarketplaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_login(): void
    {
        $this->get(route('marketplace'))->assertRedirect(route('login'));
    }

    public function test_customers_and_providers_see_only_published_products(): void
    {
        $published = Product::factory()->published()->create();
        Product::factory()->create();

        foreach ([User::factory()->create(), User::factory()->provider()->create()] as $user) {
            $this->actingAs($user)
                ->get(route('marketplace'))
                ->assertInertia(fn (AssertableInertia $page) => $page
                    ->component('marketplace')
                    ->has('products', 1)
                    ->where('products.0.id', $published->id));
        }
    }

    public function test_products_can_be_filtered_by_category_and_second_hand(): void
    {
        $usedSofa = Product::factory()->published()->secondHand()->create(['category' => ProductCategory::Sofa]);
        Product::factory()->published()->create(['category' => ProductCategory::Sofa]);
        Product::factory()->published()->secondHand()->create(['category' => ProductCategory::Chair]);

        $this->actingAs(User::factory()->create())
            ->get(route('marketplace', ['category' => 'sofa', 'condition' => 'second_hand']))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('products', 1)
                ->where('products.0.id', $usedSofa->id));
    }

    public function test_products_can_be_searched_by_name_or_brand(): void
    {
        $byName = Product::factory()->published()->create(['name' => 'Linen sofa', 'brand' => 'Acme']);
        $byBrand = Product::factory()->published()->create(['name' => 'Desk', 'brand' => 'Sofaworks']);
        Product::factory()->published()->create(['name' => 'Lamp', 'brand' => 'Acme']);

        $this->actingAs(User::factory()->create())
            ->get(route('marketplace', ['search' => 'sofa']))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('products', 2)
                ->where('products', fn ($products) => collect($products)->pluck('id')->sort()->values()->all()
                    === collect([$byName->id, $byBrand->id])->sort()->values()->all()));
    }

    public function test_customers_get_their_projects_to_add_pieces_to(): void
    {
        $project = DesignProject::factory()->create();
        DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->get(route('marketplace'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('projects', 1)
                ->where('projects.0.id', $project->id));
    }
}
