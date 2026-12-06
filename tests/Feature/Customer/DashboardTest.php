<?php

namespace Tests\Feature\Customer;

use App\Enums\DesignBudget;
use App\Enums\ProductCategory;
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

    public function test_the_dashboard_sums_up_rooms_budgets_and_spending(): void
    {
        $customer = User::factory()->create();
        $sofa = Product::factory()->published()->create(['price' => 1500, 'category' => ProductCategory::Sofa]);
        $chair = Product::factory()->published()->create(['price' => 200, 'category' => ProductCategory::Chair]);
        $room = fn (array $attributes) => DesignProject::factory()->for($customer, 'customer')->create($attributes);
        $overBudget = $room(['name' => 'Living room', 'budget_range' => DesignBudget::UnderOneThousand]);
        $withinBudget = $room(['name' => 'Study', 'budget_range' => DesignBudget::OneToThreeThousand, 'conflict_count' => 2]);
        $empty = $room(['name' => 'Spare room', 'budget_range' => DesignBudget::NoLimit]);
        ProjectItem::factory()->for($overBudget, 'project')->for($sofa)->create();
        ProjectItem::factory()->for($withinBudget, 'project')->for($chair)->count(2)->create();
        DesignProject::factory()->create();

        $this->actingAs($customer)
            ->get(route('customer.dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('stats', [
                    'rooms' => 3,
                    'pieces' => 3,
                    'plannedValue' => 1900,
                    'budgeted' => 2,
                    'withinBudget' => 1,
                    'fitIssues' => 2,
                ])
                ->where('attention', [
                    ['project_id' => $overBudget->id, 'name' => 'Living room', 'issue' => 'RM 500 over the Below RM1,000 budget.', 'action' => 'Find savings', 'href' => route('customer.projects.show', $overBudget), 'tone' => 'warning'],
                    ['project_id' => $withinBudget->id, 'name' => 'Study', 'issue' => '2 pieces go through a wall, floor or ceiling.', 'action' => 'Fix layout', 'href' => route('customer.projects.show', $withinBudget), 'tone' => 'warning'],
                    ['project_id' => $empty->id, 'name' => 'Spare room', 'issue' => 'Empty room. Add furniture, or let the AI design it.', 'action' => 'Add furniture', 'href' => route('customer.projects.show', $empty), 'tone' => 'brand'],
                ])
                ->where('spending', [
                    ['category' => 'sofa', 'label' => ProductCategory::Sofa->label(), 'amount' => 1500, 'pieces' => 1],
                    ['category' => 'chair', 'label' => ProductCategory::Chair->label(), 'amount' => 400, 'pieces' => 2],
                ]));
    }
}
