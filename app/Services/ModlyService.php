<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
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
     * Submit a 2D image for 3D model generation.
     * Returns the job_id for polling.
     */
    public function generateFromImage(
        \Illuminate\Http\UploadedFile $image,
        ?string $modelId = null,
        ?string $collection = null
    ): string {
        $response = $this->client()->attach(
            'image',
            file_get_contents($image->getRealPath()),
            $image->getClientOriginalName(),
            ['Content-Type' => $image->getMimeType()]
        )->asMultipart()->post('/generate/from-image', [
            'model_id' => $modelId ?? $this->defaultModel,
            'remesh' => $this->remesh,
            'enable_texture' => $this->enableTexture ? 'true' : 'false',
            'texture_resolution' => (string) $this->textureResolution,
            'collection' => $collection ?? 'RoomFit User Models',
            'params' => '{}',
        ]);

        if (! $response->successful()) {
            throw new \RuntimeException('Modly generation request failed: ' . $response->body());
        }

        return $response->json('job_id');
    }

    /**
     * Poll a generation job until completion.
     * Returns the output URL when done.
     */
    public function waitForJob(string $jobId, int $pollInterval = 3): array
    {
        $start = time();

        while (time() - $start < $this->timeout) {
            $response = $this->client()->get("/generate/status/{$jobId}");

            if (! $response->successful()) {
                throw new \RuntimeException('Modly status check failed: ' . $response->body());
            }

            $data = $response->json();

            if (($data['status'] ?? '') === 'done') {
                return $data;
            }

            if (($data['status'] ?? '') === 'error') {
                throw new \RuntimeException('Modly generation failed: ' . ($data['error'] ?? 'Unknown error'));
            }

            sleep($pollInterval);
        }

        throw new \RuntimeException('Modly generation timed out after ' . $this->timeout . ' seconds');
    }

    /**
     * Generate a 3D model from an image in one call (blocking).
     * Returns the output URL.
     */
    public function generateAndWait(
        \Illuminate\Http\UploadedFile $image,
        ?string $modelId = null,
        ?string $collection = null
    ): string {
        $jobId = $this->generateFromImage($image, $modelId, $collection);
        $result = $this->waitForJob($jobId);

        return $result['output_url'] ?? throw new \RuntimeException('No output URL in Modly response');
    }

    /**
     * List available models.
     */
    public function listModels(): array
    {
        $response = $this->client()->get('/models');

        if (! $response->successful()) {
            return [];
        }

        return $response->json() ?? [];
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

        return $this->baseUrl . $outputPath;
    }
}
