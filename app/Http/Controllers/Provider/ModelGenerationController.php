<?php

namespace App\Http\Controllers\Provider;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\ModlyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;

/**
 * Turn a product photo into its 3D model with the local Modly server.
 *
 * Generation takes minutes, so the product form starts a job here, polls
 * its progress, then downloads the finished .glb and treats it like an
 * uploaded file. Nothing is saved to the product until the form is saved.
 */
class ModelGenerationController extends Controller
{
    /** How long a started job stays tied to the provider who started it. */
    private const int PENDING_HOURS = 6;

    public function __construct(protected ModlyService $modly) {}

    /**
     * Hand the photo to Modly and answer at once with the job to watch.
     */
    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $request->validate([
            'image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
        ], [
            'image.required' => 'Choose a photo of the piece.',
            'image.image' => 'The photo must be a JPEG, PNG or WebP image.',
            'image.mimes' => 'The photo must be a JPEG, PNG or WebP image.',
            'image.max' => 'The photo must be 10 MB or smaller.',
        ]);

        try {
            $jobId = $this->modly->generateFromImage(
                $request->file('image'),
                collection: 'Planova Product Models',
            );
        } catch (\Throwable $exception) {
            Log::warning('Modly product model generation could not start.', ['error' => $exception->getMessage()]);

            return response()->json([
                'message' => 'Modly could not start. Check that Modly is running and has a model installed, then try again.',
            ], 503);
        }

        Cache::put($this->cacheKey($jobId), $request->user()->id, now()->addHours(self::PENDING_HOURS));

        return response()->json(['job_id' => $jobId], 201);
    }

    /**
     * Where the job is now, and where to fetch the model once it is done.
     */
    public function show(Request $request, string $job): JsonResponse
    {
        $this->ensureOwnJob($request, $job);

        try {
            $status = $this->modly->jobStatus($job);
        } catch (\Throwable) {
            $status = ['status' => 'unreachable', 'progress' => 0, 'step' => null, 'output_url' => null, 'error' => null];
        }

        $isDone = $status['status'] === 'done' && $status['output_url'] !== null;

        return response()->json([
            'status' => $status['status'],
            'progress' => max(0, min(100, $status['progress'])),
            'step' => $status['step'],
            'error' => $status['error'],
            'model_url' => $isDone ? route('provider.model-generations.model', $job) : null,
        ]);
    }

    /**
     * The finished model, passed through from Modly as a .glb file.
     */
    public function model(Request $request, string $job): Response|JsonResponse
    {
        $this->ensureOwnJob($request, $job);

        try {
            $status = $this->modly->jobStatus($job);
            throw_unless($status['status'] === 'done' && $status['output_url'] !== null, \RuntimeException::class, 'The model is not ready.');
            $model = $this->modly->downloadOutput($status['output_url']);
        } catch (\Throwable $exception) {
            Log::warning('Modly product model could not be downloaded.', ['job' => $job, 'error' => $exception->getMessage()]);

            return response()->json(['message' => 'The 3D model could not be downloaded from Modly.'], 502);
        }

        return response($model, 200, [
            'Content-Type' => 'model/gltf-binary',
            'Content-Disposition' => 'attachment; filename="generated-model.glb"',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    /**
     * Only the provider who started a job may watch or download it.
     */
    private function ensureOwnJob(Request $request, string $job): void
    {
        abort_unless(Cache::get($this->cacheKey($job)) === $request->user()->id, 404);
    }

    private function cacheKey(string $job): string
    {
        return 'modly-product-job:'.$job;
    }
}
