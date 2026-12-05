<?php

namespace Tests\Feature\Models;

use App\Models\DesignProject;
use App\Models\ProjectItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DesignProjectTest extends TestCase
{
    use RefreshDatabase;

    public function test_deleting_a_project_removes_its_placed_items(): void
    {
        $project = DesignProject::factory()->create();
        ProjectItem::factory()->count(2)->for($project, 'project')->create();

        $project->delete();

        $this->assertDatabaseCount('project_items', 0);
    }

    public function test_deleting_the_customer_removes_their_projects(): void
    {
        $project = DesignProject::factory()->create();

        $project->customer->delete();

        $this->assertModelMissing($project);
    }
}
