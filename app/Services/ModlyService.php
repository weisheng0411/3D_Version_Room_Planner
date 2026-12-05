<?php

namespace App\Services;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;

class ModlyService
{
    protected function client()
    {
        return Http::baseUrl(config('services.modly.url'))
            ->acceptJson()
            ->connectTimeout(10)
            ->timeout(300);
    }

    public function checkConnection(): Response
    {
        return $this->client()->get('/health');
    }

    public function generateFromImage(
        string $imagePath,
        array $options = []
    ): Response {
        if (!is_file($imagePath) || !is_readable($imagePath)) {
            throw new InvalidArgumentException(
                'Image file does not exist or cannot be read.'
            );
        }

        $image = file_get_contents($imagePath);

        $fields = [
            'model_id' => $options['model_id'] ?? 'sf3d',
            'collection' => $options['collection'] ?? 'Default',
            'remesh' => $options['remesh'] ?? 'quad',
            'enable_texture' => ($options['enable_texture'] ?? false)
                ? 'true' : 'false',
            'texture_resolution' => (string) (
                $options['texture_resolution'] ?? 1024
            ),
            'params' => json_encode($options['params'] ?? []),
        ];

        if (!empty($options['parent_run_id'])) {
            $fields['parent_run_id'] = $options['parent_run_id'];
        }

        return $this->client()
            ->attach('image', $image, basename($imagePath))
            ->post('/generate/from-image', $fields);
    }

    public function getJobStatus(string $jobId): Response
    {
        return $this->client()->get("/generate/status/{$jobId}");
    }

    public function cancelJob(string $jobId): Response
    {
        return $this->client()->post("/generate/cancel/{$jobId}");
    }

    public function health(): Response
    {
        return $this->client()->get('/health');
    }
}
