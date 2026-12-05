<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class ModlyService
{
    protected string $baseUrl;

    protected string $defaultModel;

    protected string $remesh;

    protected int $textureResolution;

    protected bool $enableTexture;

    protected int $timeout;

    public function __construct()
    {
        $this->baseUrl = rtrim(config('modly.base_url'), '/');
        $this->defaultModel = config('modly.default_model');
        $this->remesh = config('modly.remesh');
        $this->textureResolution = config('modly.texture_resolution');
        $this->enableTexture = config('modly.enable_texture');
        $this->timeout = config('modly.timeout');
    }

    /**
     * Submit a 2D image for 3D model generation. Modly answers at once with
     * a job id and builds the model in the background; poll jobStatus().
     * Never retried, so one click never starts two generations.
     */
    public function generateFromImage(
        UploadedFile $image,
        ?string $modelId = null,
        ?string $collection = null
    ): string {
        $response = Http::baseUrl($this->baseUrl)
            ->timeout(60)
            ->acceptJson()
            ->attach(
                'image',
                file_get_contents($image->getRealPath()),
                $image->getClientOriginalName(),
                ['Content-Type' => $image->getMimeType()]
            )->asMultipart()->post('/generate/from-image', [
                'model_id' => $modelId ?? $this->defaultModel,
                'remesh' => $this->remesh,
                'enable_texture' => $this->enableTexture ? 'true' : 'false',
                'texture_resolution' => (string) $this->textureResolution,
                'collection' => $collection ?? 'Planova Product Models',
                'params' => '{}',
            ]);

        if (! $response->successful() || ! is_string($response->json('job_id'))) {
            throw new \RuntimeException('Modly generation request failed: '.$response->body());
        }

        return $response->json('job_id');
    }

    /**
     * Where a generation job is now. Status is one of pending, running, done,
     * error or cancelled; output_url is set once it is done.
     *
     * @return array{status: string, progress: int, step: ?string, output_url: ?string, error: ?string}
     */
    public function jobStatus(string $jobId): array
    {
        $response = Http::baseUrl($this->baseUrl)->timeout(10)->acceptJson()->get('/generate/status/'.rawurlencode($jobId));

        if ($response->notFound()) {
            return ['status' => 'error', 'progress' => 0, 'step' => null, 'output_url' => null, 'error' => 'Modly no longer knows this job (it may have restarted).'];
        }

        if (! $response->successful()) {
            throw new \RuntimeException('Modly status check failed: '.$response->status());
        }

        return [
            'status' => (string) $response->json('status', 'pending'),
            'progress' => (int) $response->json('progress', 0),
            'step' => is_string($response->json('step')) ? $response->json('step') : null,
            'output_url' => is_string($response->json('output_url')) ? $response->json('output_url') : null,
            'error' => is_string($response->json('error')) ? $response->json('error') : null,
        ];
    }

    /**
     * Download a generated model's bytes from a Modly output URL or path.
     */
    public function downloadOutput(string $outputUrl): string
    {
        $response = $this->client()->get($this->resolveOutputUrl($outputUrl));

        if (! $response->successful()) {
            throw new \RuntimeException('Modly output download failed: '.$response->status());
        }

        return $response->body();
    }

    /**
     * List available models, or null when the Modly server cannot be reached.
     *
     * Uses a short timeout and no retries so pages that show the list stay fast
     * when Modly is not running.
     *
     * @return array<int, array{id: string, name: string}>|null
     */
    public function listModels(): ?array
    {
        try {
            $response = Http::baseUrl($this->baseUrl)->timeout(3)->acceptJson()->get('/model/all');
        } catch (ConnectionException) {
            return null;
        }

        if (! $response->successful()) {
            return null;
        }

        return collect($response->json() ?? [])
            ->filter(fn ($model) => is_array($model) && isset($model['id']))
            ->map(fn (array $model) => [
                'id' => (string) $model['id'],
                'name' => (string) ($model['name'] ?? $model['id']),
            ])
            ->values()
            ->all();
    }

    /**
     * Get the HTTP client configured for Modly.
     */
    protected function client(): PendingRequest
    {
        return Http::baseUrl($this->baseUrl)
            ->timeout($this->timeout)
            ->acceptJson()
            ->retry(3, 1000);
    }

    /**
     * Build the full download URL for a Modly output path.
     */
    public function resolveOutputUrl(string $outputPath): string
    {
        if (Str::startsWith($outputPath, 'http')) {
            return $outputPath;
        }

        return $this->baseUrl.$outputPath;
    }
}
