<?php

namespace Tests\Feature\Policies;

use App\Models\DesignProject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DesignProjectPolicyTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_customers_can_create_projects(): void
    {
        $this->assertTrue(User::factory()->create()->can('create', DesignProject::class));
        $this->assertFalse(User::factory()->provider()->create()->can('create', DesignProject::class));
    }

    public function test_only_the_owner_can_view_or_change_a_project(): void
    {
        $project = DesignProject::factory()->create();
        $stranger = User::factory()->create();

        foreach (['view', 'update', 'delete'] as $ability) {
            $this->assertTrue($project->customer->can($ability, $project));
            $this->assertFalse($stranger->can($ability, $project));
        }
    }
}
