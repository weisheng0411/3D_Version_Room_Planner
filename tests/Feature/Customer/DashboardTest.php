<?php

namespace Tests\Feature\Customer;

use App\Models\DesignProject;
use App\Models\Product;
use App\Models\ProjectItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_new_customer_sees_no_projects(): void
    {
        $this->actingAs(User::factory()->create())
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('customer/dashboard')
                ->where('projectCount', 0)
                ->has('recentProjects', 0));
    }

    public function test_a_new_customer_is_guided_to_create_their_first_room(): void
    {
        $this->actingAs(User::factory()->create())
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('customerGuide', 4)
                ->where('customerGuide.0.key', 'room')
                ->where('customerGuide.0.done', false)
                ->where('customerGuide.0.href', route('customer.projects.create'))
                ->where('customerGuide.1.done', false)
                ->where('customerGuide.2.done', false)
                ->where('customerGuide.3.done', false)
                ->where('providerGuide', null));
    }

    public function test_guide_steps_tick_off_from_what_the_customer_has_done(): void
    {
        $project = DesignProject::factory()->create(['budget_range' => null, 'thumbnail_path' => null]);

        $this->actingAs($project->customer)
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('customerGuide.0.done', true)
                ->where('customerGuide.1.done', false)
                ->where('customerGuide.1.href', route('customer.projects.show', $project))
                ->where('customerGuide.2.done', false)
                ->where('customerGuide.3.done', false));

        $project->update(['budget_range' => '1000_3000']);
        $project->forceFill(['thumbnail_path' => 'projects/'.$project->id.'/thumbnail.webp'])->save();
        ProjectItem::factory()->for($project, 'project')->create();

        $this->actingAs($project->customer)
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('customerGuide.1.done', true)
                ->where('customerGuide.2.done', true)
                ->where('customerGuide.3.done', true));
    }

    public function test_the_guide_follows_customers_to_other_pages_but_not_providers(): void
    {
        $this->actingAs(User::factory()->create())
            ->get(route('customer.projects.index'))
            ->assertInertia(fn (AssertableInertia $page) => $page->has('customerGuide', 4));

        $this->actingAs(User::factory()->provider()->create())
            ->get(route('provider.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page->where('customerGuide', null));
    }

    public function test_recent_projects_show_their_size_piece_count_and_total(): void
    {
        $project = DesignProject::factory()->create([
            'room_length_m' => 5, 'room_width_m' => 4, 'room_height_m' => 2.7,
        ]);
        ProjectItem::factory()->for($project, 'project')
            ->for(Product::factory()->published()->create(['price' => 1200]))->create();
        ProjectItem::factory()->for($project, 'project')
            ->for(Product::factory()->published()->create(['price' => 350.5]))->create();
        DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('projectCount', 1)
                ->has('recentProjects', 1)
                ->where('recentProjects.0.id', $project->id)
                ->where('recentProjects.0.room_length_m', 5)
                ->where('recentProjects.0.items_count', 2)
                ->where('recentProjects.0.total_price', 1550.5)
                ->has('recentProjects.0.footprints', 2));
    }

    public function test_only_the_six_latest_projects_are_listed(): void
    {
        $customer = User::factory()->create();
        DesignProject::factory()->for($customer, 'customer')->count(7)->create();

        $this->actingAs($customer)
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('projectCount', 7)
                ->has('recentProjects', 6));
    }

    public function test_stats_add_up_pieces_spend_and_rooms_that_need_attention(): void
    {
        $customer = User::factory()->create();
        $overBudget = DesignProject::factory()->for($customer, 'customer')->create(['budget_range' => 'under_1000']);
        ProjectItem::factory()->for($overBudget, 'project')
            ->for(Product::factory()->published()->create(['price' => 1200]))->create();
        $clashing = DesignProject::factory()->for($customer, 'customer')->create(['conflict_count' => 2]);
        ProjectItem::factory()->for($clashing, 'project')
            ->for(Product::factory()->published()->create(['price' => 200]))->create();
        DesignProject::factory()->for($customer, 'customer')->create();

        $this->actingAs($customer)
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('stats.pieces', 2)
                ->where('stats.planned', 1400)
                ->where('stats.needsAttention', 2));
    }

    public function test_new_arrivals_list_only_published_pieces(): void
    {
        $published = Product::factory()->published()->create();
        Product::factory()->create();

        $this->actingAs(User::factory()->create())
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->has('newArrivals', 1)
                ->where('newArrivals.0.id', $published->id));
    }
}
