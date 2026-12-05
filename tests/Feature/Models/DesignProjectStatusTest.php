<?php

namespace Tests\Feature\Models;

use App\Enums\ProjectStatus;
use App\Models\DesignProject;
use App\Models\ProjectItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DesignProjectStatusTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_project_without_pieces_is_empty(): void
    {
        $this->assertSame(ProjectStatus::Empty, DesignProject::factory()->create()->status());
    }

    public function test_a_project_with_overlapping_pieces_needs_attention(): void
    {
        $project = DesignProject::factory()->create(['conflict_count' => 0]);
        $project->forceFill(['conflict_count' => 2])->save();
        ProjectItem::factory()->for($project, 'project')->create();

        $this->assertSame(ProjectStatus::NeedsAttention, $project->load('items')->status());
    }

    public function test_a_project_where_everything_fits(): void
    {
        $project = DesignProject::factory()->create();
        ProjectItem::factory()->for($project, 'project')->create();

        $this->assertSame(ProjectStatus::AllFits, $project->load('items')->status());
    }
}
