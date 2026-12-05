<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use Illuminate\Support\Str;
use Throwable;

/**
 * Talks to a local Modly server, which turns one photo into a .glb model.
 */
class ModlyService
{
    /** Seconds to wait for the model list, so a stopped Modly never stalls a page. */
    private const int LIST_TIMEOUT = 3;

    /**
     * Submit a 2D image for 3D model generation and return the job id to poll.
     */
    public function generateFromImage(UploadedFile $image, ?string $modelId = null, ?string $collection = null): string
    {
        $response = $this->client()->attach(
            'image',
            (string) file_get_contents($image->getRealPath()),
            $image->getClientOriginalName(),
            ['Content-Type' => $image->getMimeType()],
        )->post('/generate/from-image', [
            'model_id' => $modelId ?? config('modly.default_model'),
            'remesh' => config('modly.remesh'),
            'enable_texture' => config('modly.enable_texture') ? 'true' : 'false',
            'texture_resolution' => (string) config('modly.texture_resolution'),
            'collection' => $collection ?? 'RoomFit User Models',
            'params' => '{}',
        ]);

        if (! $response->successful()) {
            throw new \RuntimeException('Modly generation request failed: '.$response->body());
        }

        $jobId = $response->json('job_id');

        if (! is_string($jobId) || $jobId === '') {
            throw new \RuntimeException('Modly did not return a job id.');
        }

        return $jobId;
    }

    /**
     * Poll a generation job until it is done and return its final status.
     *
     * @return array<string, mixed>
     */
    public function waitForJob(string $jobId, int $pollInterval = 3): array
    {
        $start = time();

        while (time() - $start < $this->timeout()) {
            $response = $this->client()->get("/generate/status/{$jobId}");

            if (! $response->successful()) {
                throw new \RuntimeException('Modly status check failed: '.$response->body());
            }

            $data = $response->json();

            if (($data['status'] ?? '') === 'done') {
                return $data;
            }

            if (($data['status'] ?? '') === 'error') {
                throw new \RuntimeException('Modly generation failed: '.($data['error'] ?? 'Unknown error'));
            }

            Sleep::for($pollInterval)->seconds();
        }

        throw new \RuntimeException('Modly generation timed out after '.$this->timeout().' seconds');
    }

    /**
     * Generate a 3D model from an image and return the bytes of the .glb file.
     */
    public function generateModel(UploadedFile $image, ?string $modelId = null, ?string $collection = null): string
    {
        $result = $this->waitForJob($this->generateFromImage($image, $modelId, $collection));
        $outputUrl = $result['output_url'] ?? null;

        if (! is_string($outputUrl) || $outputUrl === '') {
            throw new \RuntimeException('No output URL in Modly response');
        }

        return $this->download($outputUrl);
    }

    /**
     * Download a generated file. Modly may answer with a path on its own server.
     */
    public function download(string $outputUrl): string
    {
        $response = $this->client()->get($this->resolveOutputUrl($outputUrl));

        if (! $response->successful() || $response->body() === '') {
            throw new \RuntimeException('Could not download the generated model from Modly.');
        }

        return $response->body();
    }

    /**
     * The generators Modly offers. Empty when Modly is not running.
     *
     * @return list<array{id: string, name: string}>
     */
    public function listModels(): array
    {
        try {
            $response = Http::baseUrl($this->baseUrl())->timeout(self::LIST_TIMEOUT)->acceptJson()->get('/models');
        } catch (Throwable) {
            return [];
        }

        if (! $response->successful() || ! is_array($response->json())) {
            return [];
        }

        return collect($response->json())
            ->filter(fn ($model) => is_array($model) && isset($model['id']))
            ->map(fn (array $model) => ['id' => (string) $model['id'], 'name' => (string) ($model['name'] ?? $model['id'])])
            ->values()
            ->all();
    }

    /**
     * Build the full download URL for a Modly output path.
     */
    public function resolveOutputUrl(string $outputPath): string
    {
        if (Str::startsWith($outputPath, ['http://', 'https://'])) {
            return $outputPath;
        }

        return $this->baseUrl().'/'.ltrim($outputPath, '/');
    }

    /**
     * Seconds one generation may take before it is abandoned.
     */
    public function timeout(): int
    {
        return (int) config('modly.timeout');
    }

    private function client(): PendingRequest
    {
        return Http::baseUrl($this->baseUrl())
            ->timeout($this->timeout())
            ->acceptJson();
    }

    private function baseUrl(): string
    {
        return rtrim((string) config('modly.base_url'), '/');
    }
}
