<?php

namespace App\Http\Controllers\Customer;

use App\Enums\RoomSource;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\GenerateRoomRequest;
use App\Models\DesignProject;
use App\Services\ModlyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class ModlyRoomController extends Controller
{
    public function __construct(protected ModlyService $modly) {}

    /**
     * Show the room generation page.
     */
    public function index(): Response
    {
        Gate::authorize('create', DesignProject::class);

        return Inertia::render('customer/modly/room', [
            'models' => $this->modly->listModels(),
        ]);
    }

    /**
     * Generate a 3D room from the photo and start a project in it.
     */
    public function generate(GenerateRoomRequest $request): RedirectResponse
    {
        set_time_limit($this->modly->timeout() + 60);

        try {
            $glb = $this->modly->generateModel(
                $request->file('image'),
                modelId: $request->validated('model_id'),
                collection: 'RoomFit User Rooms',
            );
        } catch (Throwable $exception) {
            Log::warning('Modly room generation failed.', ['exception' => $exception]);
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Room generation failed: '.$exception->getMessage()]);

            return back();
        }

        $project = DB::transaction(function () use ($request, $glb) {
            $project = $request->user()->designProjects()->create([
                ...$request->safe()->only(['name', 'budget']),
                'room_source' => RoomSource::Upload,
            ]);
            $project->storeGeneratedRoomModel($glb);

            return $project;
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => '3D room generated! You can now add furniture to it.']);

        return to_route('customer.projects.show', $project);
    }
}
