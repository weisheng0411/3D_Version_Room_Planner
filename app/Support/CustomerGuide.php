<?php

namespace App\Support;

use App\Models\DesignProject;
use App\Models\User;

/**
 * The customer's getting-started steps, each ticked off from what they have
 * actually done, with the page that does the step. Shared with every
 * customer page so the guide follows them around.
 */
class CustomerGuide
{
    /**
     * @return list<array{key: string, title: string, text: string, done: bool, href: string, action: string}>
     */
    public static function for(User $customer): array
    {
        $projects = $customer->designProjects()
            ->withCount('items')
            ->latest('updated_at')
            ->get(['id', 'customer_id', 'budget_range', 'thumbnail_path', 'updated_at']);

        $latest = $projects->first();
        $inLatestRoom = fn (?DesignProject $project) => $project === null
            ? route('customer.projects.create')
            : route('customer.projects.show', $project);

        return [
            [
                'key' => 'room',
                'title' => 'Create your room',
                'text' => 'Type its length, width and height, or upload a photo and let the AI read the room.',
                'done' => $projects->isNotEmpty(),
                'href' => route('customer.projects.create'),
                'action' => 'New design project',
            ],
            [
                'key' => 'budget',
                'title' => 'Pick your budget',
                'text' => 'Choose a budget range in the room planner, so you see how much is left as you add pieces.',
                'done' => $projects->whereNotNull('budget_range')->isNotEmpty(),
                'href' => $inLatestRoom($projects->firstWhere('budget_range', null) ?? $latest),
                'action' => 'Choose a budget',
            ],
            [
                'key' => 'furniture',
                'title' => 'Add furniture',
                'text' => 'Add real pieces from the catalogue, or press Design with AI for three ready-made layouts.',
                'done' => $projects->sum('items_count') > 0,
                'href' => $inLatestRoom($latest),
                'action' => 'Open your room',
            ],
            [
                'key' => 'save',
                'title' => 'Save your layout',
                'text' => 'Press Save layout to keep the room. It then appears with its picture in My Design Projects.',
                'done' => $projects->whereNotNull('thumbnail_path')->isNotEmpty(),
                'href' => $inLatestRoom($latest),
                'action' => 'Go to your room',
            ],
        ];
    }
}
