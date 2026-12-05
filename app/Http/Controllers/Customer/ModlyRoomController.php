<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\DesignProject;
use App\Services\ModlyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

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
     * Generate a 3D room from an uploaded 2D image.
     */
    public function generate(Request $request): RedirectResponse
    {
        Gate::authorize('create', DesignProject::class);

        $validated = $request->validate([
            'image' => ['required', 'file', 'image', 'max:10240'],
            'name' => ['required', 'string', 'max:120'],
            'budget' => ['nullable', 'numeric', 'min:0', 'decimal:0,2'],
        ]);

        try {
            $outputUrl = $this->modly->generateAndWait(
                $request->file('image'),
                modelId: $validated['model_id'] ?? null,
                collection: 'RoomFit User Rooms'
            );

            // Download the generated .glb
            $glbContents = $this->modly->client()->get($outputUrl)->body();

            // Store it
            $filename = 'modly-room-' . Str::uuid() . '.glb';
            $path = "projects/room-generated/{$filename}";
            Storage::disk('public')->put($path, $glbContents);

            // Create the project with uploaded room
            $project = $request->user()->designProjects()->create([
                'name' => $validated['name'],
                'room_source' => 'upload',
                'room_model_path' => $path,
                'room_length_m' => null,
                'room_width_m' => null,
                'room_height_m' => null,
                'budget' => $validated['budget'],
            ]);

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => '3D room generated! You can now add furniture to it.',
            ]);

            return to_route('customer.projects.show', $project);
        } catch (\Throwable $e) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Room generation failed: ' . $e->getMessage(),
            ]);

            return back()->withInput();
        }
    }
}
