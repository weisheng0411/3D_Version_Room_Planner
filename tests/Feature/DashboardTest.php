<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page()
    {
        $response = $this->get(route('dashboard'));
        $response->assertRedirect(route('login'));
    }

    public function test_customers_are_sent_to_the_customer_dashboard()
    {
        $this->actingAs(User::factory()->create())
            ->get(route('dashboard'))
            ->assertRedirect(route('customer.dashboard'));
    }

    public function test_users_with_unverified_emails_can_reach_their_dashboard()
    {
        $this->actingAs(User::factory()->unverified()->create())
            ->get(route('customer.dashboard'))
            ->assertOk();
    }

    public function test_providers_are_sent_to_the_provider_dashboard()
    {
        $this->actingAs(User::factory()->provider()->create())
            ->get(route('dashboard'))
            ->assertRedirect(route('provider.dashboard'));
    }

    public function test_signed_in_users_opening_the_login_page_go_to_their_dashboard()
    {
        $this->actingAs(User::factory()->provider()->create())
            ->get(route('login'))
            ->assertRedirect(route('dashboard'));
    }

    public function test_each_role_is_kept_out_of_the_other_roles_pages()
    {
        $customer = User::factory()->create();
        $provider = User::factory()->provider()->create();

        $this->actingAs($customer)->get(route('provider.dashboard'))->assertForbidden();
        $this->actingAs($provider)->get(route('customer.dashboard'))->assertForbidden();
        $this->actingAs($provider)->get(route('customer.projects.index'))->assertForbidden();
        $this->actingAs($provider)->get(route('customer.planner'))->assertForbidden();
    }
}
