<?php

namespace App\Support;

use App\Models\DesignProject;
use Illuminate\Database\Eloquent\Collection;

/**
 * The customer's getting-started steps, each ticked off from what they have
 * actually done in their rooms, with the page that does the step.
 */
class CustomerGuide
{
    /**
     * @param  Collection<int, DesignProject>  $projects  The customer's rooms, newest first, with items and their products.
     * @return list<array{key: string, title: string, text: string, done: bool, href: string, action: string}>
     */
    public static function for(Collection $projects): array
    {
        $latest = $projects->first();
        $furnished = $projects->filter(fn (DesignProject $project) => $project->items->isNotEmpty());
        $clashing = $furnished->first(fn (DesignProject $project) => $project->conflict_count > 0);
        $budgeted = $projects->whereNotNull('budget');
        $overBudget = $budgeted->first(fn (DesignProject $project) => $project->totalPrice() > $project->budget);

        $open = fn (?DesignProject $project) => $project === null
            ? route('customer.projects.create')
            : route('customer.projects.show', $project);

        return [
            [
                'key' => 'room',
                'title' => 'Create your room',
                'text' => 'Type its length, width and height, or upload a 3D scan. Add a budget if you have one.',
                'done' => $latest !== null,
                'href' => route('customer.projects.create'),
                'action' => 'Create a room',
            ],
            [
                'key' => 'furnish',
                'title' => 'Place real furniture',
                'text' => 'Pick pieces from the catalogue in the planner. Each one is at its true size.',
                'done' => $furnished->isNotEmpty(),
                'href' => $open($latest),
                'action' => 'Open the planner',
            ],
            [
                'key' => 'fit',
                'title' => 'Make everything fit',
                'text' => 'Move or turn pieces until none overlap. The planner marks clashes in red.',
                'done' => $furnished->contains(fn (DesignProject $project) => $project->conflict_count === 0),
                'href' => $open($clashing ?? $furnished->first() ?? $latest),
                'action' => 'Check the layout',
            ],
            [
                'key' => 'budget',
                'title' => 'Stay on budget',
                'text' => 'Rooms with a budget show what is left as you add pieces.',
                'done' => $budgeted->contains(fn (DesignProject $project) => $project->items->isNotEmpty() && $project->totalPrice() <= $project->budget),
                'href' => $budgeted->isEmpty() ? route('customer.projects.create') : $open($overBudget ?? $budgeted->first()),
                'action' => $budgeted->isEmpty() ? 'Start a budgeted room' : 'Review the budget',
            ],
        ];
    }
}
