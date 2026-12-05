<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\SaveProjectLayoutRequest;
use App\Models\DesignProject;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class ProjectLayoutController extends Controller
{
    /**
     * Save the room as the editor holds it, replacing every placed piece,
     * and return to the editor so the customer can carry on.
     */
    public function update(SaveProjectLayoutRequest $request, DesignProject $project): RedirectResponse
    {
        DB::transaction(function () use ($request, $project) {
            $project->items()->delete();
            $project->items()->createMany(
                collect($request->validated('items'))->map(fn (array $item) => [
                    'product_id' => $item['product_id'],
                    'position_x' => $item['position_x'],
                    'position_y' => $item['position_y'],
                    'position_z' => $item['position_z'],
                    'rotation_y' => $item['rotation_y'],
                    'scale_x' => $item['scale_x'],
                    'scale_y' => $item['scale_y'],
                    'scale_z' => $item['scale_z'],
                ])->all(),
            );

            $project->forceFill(['conflict_count' => $request->integer('conflict_count')]);
            $project->touch();
        });

        if ($request->filled('thumbnail')) {
            $project->storeThumbnail((string) $request->thumbnailBytes());
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => "“{$project->name}” saved."]);

        return to_route('customer.projects.show', $project);
    }
}
