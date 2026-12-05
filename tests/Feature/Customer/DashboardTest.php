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
}
