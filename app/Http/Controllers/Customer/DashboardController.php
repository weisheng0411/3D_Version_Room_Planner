<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Resources\DesignProjectResource;
use App\Http\Resources\ProductResource;
use App\Models\DesignProject;
use App\Models\Product;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /** How many recent projects the dashboard shows. */
    private const int RECENT_PROJECTS = 6;

    /** How many newly listed pieces the dashboard suggests. */
    private const int NEW_ARRIVALS = 4;

    public function __invoke(Request $request): Response
    {
        $projects = $request->user()->designProjects()
            ->with('items.product:id,price,length_m,width_m')
            ->latest('updated_at')
            ->get();

        return Inertia::render('customer/dashboard', [
            'projectCount' => $projects->count(),
            'stats' => [
                'pieces' => $projects->sum(fn (DesignProject $project) => $project->items->count()),
                'planned' => round((float) $projects->sum(fn (DesignProject $project) => $project->totalPrice()), 2),
                'needsAttention' => $projects
                    ->filter(fn (DesignProject $project) => $project->conflict_count > 0
                        || $this->isOverBudget($project))
                    ->count(),
            ],
            'recentProjects' => DesignProjectResource::collection(
                $projects->take(self::RECENT_PROJECTS),
            )->resolve(),
            'newArrivals' => ProductResource::collection(
                Product::query()->published()->latest()->limit(self::NEW_ARRIVALS)->get(),
            )->resolve(),
        ]);
    }

    /**
     * Whether the room costs more than its budget range allows, or than an older typed budget.
     */
    private function isOverBudget(DesignProject $project): bool
    {
        $limit = $project->budget_range?->maximum() ?? $project->budget;

        return $limit !== null && $project->totalPrice() > $limit;
    }
}
