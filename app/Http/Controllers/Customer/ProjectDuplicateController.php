<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\DesignProject;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class ProjectDuplicateController extends Controller
{
    /**
     * Copy a project with its room and every placed piece. The copy is
     * independent: changing it never touches the original.
     */
    public function __invoke(Request $request, DesignProject $project): RedirectResponse
    {
        Gate::authorize('view', $project);
        Gate::authorize('create', DesignProject::class);

        $copy = $project->load('items')->duplicate(str($project->name)->limit(110, '')->append(' (copy)')->toString());

        Inertia::flash('toast', ['type' => 'success', 'message' => "Duplicated as “{$copy->name}”."]);

        return back(fallback: route('customer.projects.index'));
    }
}
