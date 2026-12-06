<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Resources\DesignProjectResource;
use App\Models\DesignProject;
use App\Models\ProjectItem;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /** How many recent projects the dashboard shows. */
    private const int RECENT_PROJECTS = 6;

    /** How many to-dos the dashboard lists. */
    private const int ATTENTION_LIMIT = 5;

    public function __invoke(Request $request): Response
    {
        $projects = $request->user()->designProjects()
            ->with('items.product:id,price,category,length_m,width_m')
            ->latest('updated_at')
            ->get();
        $totals = $projects->mapWithKeys(fn (DesignProject $project) => [
            $project->id => round((float) $project->items->sum(fn (ProjectItem $item) => $item->product->price), 2),
        ]);
        $budgeted = $projects->filter(fn (DesignProject $project) => $project->budget_range?->maximum() !== null);
        $overBudget = $budgeted->filter(fn (DesignProject $project) => $totals[$project->id] > $project->budget_range->maximum());

        return Inertia::render('customer/dashboard', [
            'projectCount' => $projects->count(),
            'stats' => [
                'rooms' => $projects->count(),
                'pieces' => $projects->sum(fn (DesignProject $project) => $project->items->count()),
                'plannedValue' => round($totals->sum(), 2),
                'budgeted' => $budgeted->count(),
                'withinBudget' => $budgeted->count() - $overBudget->count(),
                'fitIssues' => (int) $projects->sum('conflict_count'),
            ],
            'attention' => $this->attention($projects, $totals->all()),
            'spending' => $this->spending($projects),
            'recentProjects' => DesignProjectResource::collection(
                $projects->take(self::RECENT_PROJECTS),
            )->resolve(),
        ]);
    }

    /**
     * What each room still needs, most important first: going over budget
     * and furniture through a wall are problems, an empty room is a next
     * step, and a missing budget is a nudge.
     *
     * @param  Collection<int, DesignProject>  $projects
     * @param  array<int, float>  $totals
     * @return list<array{project_id: int, name: string, issue: string, action: string, href: string, tone: string}>
     */
    private function attention(Collection $projects, array $totals): array
    {
        $items = [];

        foreach ($projects as $project) {
            $limit = $project->budget_range?->maximum();
            $issue = match (true) {
                $limit !== null && $totals[$project->id] > $limit => [0, 'RM '.number_format($totals[$project->id] - $limit).' over the '.$project->budget_range->label().' budget.', 'Find savings', 'warning'],
                $project->conflict_count > 0 => [1, $project->conflict_count.' '.($project->conflict_count === 1 ? 'piece goes' : 'pieces go').' through a wall, floor or ceiling.', 'Fix layout', 'warning'],
                $project->items->isEmpty() => [2, 'Empty room. Add furniture, or let the AI design it.', 'Add furniture', 'brand'],
                $project->budget_range === null => [3, 'No budget yet. Set one to keep the total in check.', 'Set budget', 'muted'],
                default => null,
            };

            if ($issue !== null) {
                [$rank, $text, $action, $tone] = $issue;
                $items[] = [
                    'rank' => $rank,
                    'project_id' => $project->id,
                    'name' => $project->name,
                    'issue' => $text,
                    'action' => $action,
                    'href' => route('customer.projects.show', $project),
                    'tone' => $tone,
                ];
            }
        }

        usort($items, fn (array $a, array $b) => $a['rank'] <=> $b['rank']);

        return array_map(
            fn (array $item) => array_diff_key($item, ['rank' => true]),
            array_slice($items, 0, self::ATTENTION_LIMIT),
        );
    }

    /**
     * What the furniture in all the customer's rooms costs, by kind, dearest first.
     *
     * @param  Collection<int, DesignProject>  $projects
     * @return list<array{category: string, label: string, amount: float, pieces: int}>
     */
    private function spending(Collection $projects): array
    {
        return $projects
            ->flatMap(fn (DesignProject $project) => $project->items)
            ->groupBy(fn (ProjectItem $item) => $item->product->category->value)
            ->map(fn ($items) => [
                'category' => $items->first()->product->category->value,
                'label' => $items->first()->product->category->label(),
                'amount' => round((float) $items->sum(fn (ProjectItem $item) => $item->product->price), 2),
                'pieces' => $items->count(),
            ])
            ->sortByDesc('amount')
            ->values()
            ->all();
    }
}
