<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\DesignProject;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class ProjectItemController extends Controller
{
    /**
     * Add a marketplace piece to a project. It lands in the middle of the
     * room; the editor keeps it inside the walls when the room opens.
     */
    public function store(Request $request, DesignProject $project): RedirectResponse
    {
        Gate::authorize('update', $project);

        $validated = $request->validate([
            'product_id' => ['required', 'integer', Rule::exists(Product::class, 'id')->where('status', 'published')],
        ]);

        $project->items()->create(['product_id' => $validated['product_id']]);
        $project->touch();

        Inertia::flash('toast', ['type' => 'success', 'message' => "Added to “{$project->name}”."]);

        return back();
    }
}
