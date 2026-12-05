<?php

namespace App\Http\Controllers\Customer;

use App\Enums\RoomSource;
use App\Http\Controllers\Controller;
use App\Models\DesignProject;
use App\Services\ModlyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Turn a room photo into a 3D room with the local Modly server.
 *
 * Generation takes minutes, far longer than one request may run, so it
 * happens in two halves: generate() hands the photo to Modly and returns
 * straight away, then the page polls index() with the job id until Modly
 * is done, and that poll creates the project and opens the editor.
 */
class ModlyRoomController extends Controller
{
    private const PENDING_HOURS = 6;

    public function __construct(protected ModlyService $modly) {}

    /**
     * The generation page, and while a job runs, its progress.
     */
    public function index(Request $request): Response|RedirectResponse
    {
        Gate::authorize('create', DesignProject::class);

        $jobId = $request->string('job')->toString();
        $pending = $jobId === '' ? null : $this->pendingJob($request, $jobId);
        $job = null;

        if ($pending !== null) {
            try {
                $status = $this->modly->jobStatus($jobId);
            } catch (\Throwable) {
                $status = ['status' => 'unreachable', 'progress' => 0, 'step' => null, 'output_url' => null, 'error' => null];
            }

            if ($status['status'] === 'done') {
                try {
                    return $this->finish($request, $jobId, $status['output_url']);
                } catch (\Throwable $exception) {
                    Log::warning('Modly room could not be saved.', ['job' => $jobId, 'error' => $exception->getMessage()]);

                    return $this->fail($jobId, 'the 3D model could not be downloaded from Modly.');
                }
            }

            if (in_array($status['status'], ['error', 'cancelled'], true)) {
                return $this->fail($jobId, $status['error'] ?? 'Modly stopped the generation.');
            }

            $job = [
                'id' => $jobId,
                'name' => $pending['name'],
                'status' => $status['status'],
                'progress' => max(0, min(100, $status['progress'])),
                'step' => $status['step'],
            ];
        }

        // Asked lazily, so progress polls (which only reload the job) skip it.
        $models = function (): ?array {
            static $list = false;

            return $list === false ? $list = $this->modly->listModels() : $list;
        };

        return Inertia::render('customer/modly/room', [
            'models' => fn () => $models() ?? [],
            'isModlyOnline' => fn () => $models() !== null,
            'job' => $job,
        ]);
    }

    /**
     * Hand the photo to Modly and come back to the page to watch the job.
     */
    public function generate(Request $request): RedirectResponse
    {
        Gate::authorize('create', DesignProject::class);

        $validated = $request->validate([
            'image' => ['required', 'file', 'image', 'max:10240'],
            'name' => ['required', 'string', 'max:120'],
            'budget' => ['nullable', 'numeric', 'min:0', 'decimal:0,2'],
            'model_id' => ['nullable', 'string', 'max:120'],
        ]);

        try {
            $jobId = $this->modly->generateFromImage(
                $request->file('image'),
                modelId: $validated['model_id'] ?? null,
                collection: 'RoomFit User Rooms',
            );
        } catch (\Throwable $exception) {
            Log::warning('Modly room generation could not start.', ['error' => $exception->getMessage()]);
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Modly could not start the generation. Check that Modly is running and has a model installed.']);

            return back();
        }

        Cache::put($this->cacheKey($jobId), [
            'customer_id' => $request->user()->id,
            'name' => $validated['name'],
            'budget' => $validated['budget'] ?? null,
        ], now()->addHours(self::PENDING_HOURS));

        return to_route('customer.modly.room.index', ['job' => $jobId]);
    }

    /**
     * Download the finished model and create the project, once, even when
     * two polls see the finished job at the same moment.
     */
    private function finish(Request $request, string $jobId, ?string $outputUrl): RedirectResponse
    {
        $project = Cache::lock($this->cacheKey($jobId).':finish', 120)->block(60, function () use ($request, $jobId, $outputUrl) {
            $pending = $this->pendingJob($request, $jobId);

            if ($pending === null) {
                return null;
            }

            if ($outputUrl === null) {
                throw new \RuntimeException('Modly finished without a model file.');
            }

            $model = $this->modly->downloadOutput($outputUrl);

            $project = $request->user()->designProjects()->create([
                'name' => $pending['name'],
                'room_source' => RoomSource::Upload,
                'budget' => $pending['budget'],
            ]);
            $project->storeGeneratedRoomModel($model);
            Cache::forget($this->cacheKey($jobId));

            return $project;
        });

        if ($project === null) {
            return to_route('customer.projects.index');
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Your 3D room is ready. Add furniture from the left.']);

        return to_route('customer.projects.show', $project);
    }

    private function fail(string $jobId, string $reason): RedirectResponse
    {
        Cache::forget($this->cacheKey($jobId));
        Inertia::flash('toast', ['type' => 'error', 'message' => 'Room generation failed: '.$reason]);

        return to_route('customer.modly.room.index');
    }

    /**
     * The job this customer started, or null for someone else's or an expired one.
     *
     * @return array{customer_id: int, name: string, budget: ?string}|null
     */
    private function pendingJob(Request $request, string $jobId): ?array
    {
        $pending = Cache::get($this->cacheKey($jobId));

        return is_array($pending) && $pending['customer_id'] === $request->user()->id ? $pending : null;
    }

    private function cacheKey(string $jobId): string
    {
        return 'modly-room-job:'.$jobId;
    }
}
