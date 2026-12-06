<?php

namespace App\Services;

use App\Exceptions\AiServiceException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/**
 * Thin client for Google Gemini's generateContent endpoint that asks for a
 * JSON answer shaped by a JSON Schema. All Gemini specifics live here, so
 * switching provider means replacing only this class.
 */
class GeminiService
{
    /**
     * Ask Gemini for JSON that follows the given schema, optionally about images.
     *
     * Each model is tried in turn while the one before is busy, slow or gives
     * an answer that cannot be read; a wrong API key stops at once.
     *
     * @param  array<string, mixed>  $schema
     * @param  list<array{mime_type: string, data: string}>  $images  Raw image bytes and their MIME type.
     * @param  list<string>|null  $models  The models to try, best first; the configured model when null.
     * @param  bool  $steady  Answer the same way each time for the same input, instead of varying.
     * @return array<string, mixed>
     *
     * @throws AiServiceException
     */
    public function generateJson(string $systemInstruction, string $prompt, array $schema, array $images = [], ?array $models = null, bool $steady = false): array
    {
        $apiKey = config('services.gemini.api_key');

        if (blank($apiKey)) {
            throw new AiServiceException('The AI assistant is not set up yet: add GEMINI_API_KEY to the .env file.');
        }

        $models = array_values(array_filter($models ?? [config('services.gemini.model')]));

        foreach ($models as $index => $model) {
            try {
                return $this->ask($apiKey, $model, $systemInstruction, $prompt, $schema, $images, $steady);
            } catch (AiServiceException $exception) {
                if (! $exception->retryable || $index === count($models) - 1) {
                    throw $exception;
                }
            }
        }

        throw new AiServiceException('The AI service is not set up with a model.');
    }

    /**
     * One request to one model.
     *
     * @param  array<string, mixed>  $schema
     * @param  list<array{mime_type: string, data: string}>  $images
     * @return array<string, mixed>
     *
     * @throws AiServiceException
     */
    protected function ask(string $apiKey, string $model, string $systemInstruction, string $prompt, array $schema, array $images, bool $steady): array
    {
        try {
            $response = Http::baseUrl(config('services.gemini.base_url'))
                ->withHeaders(['x-goog-api-key' => $apiKey])
                ->timeout(config('services.gemini.timeout'))
                ->acceptJson()
                ->post('/models/'.$model.':generateContent', [
                    'systemInstruction' => ['parts' => [['text' => $systemInstruction]]],
                    'contents' => [['role' => 'user', 'parts' => [
                        ...array_map(fn (array $image) => ['inline_data' => [
                            'mime_type' => $image['mime_type'],
                            'data' => base64_encode($image['data']),
                        ]], $images),
                        ['text' => $prompt],
                    ]]],
                    'generationConfig' => [
                        'responseMimeType' => 'application/json',
                        'responseJsonSchema' => $schema,
                        ...($steady ? ['temperature' => 0, 'seed' => 1] : []),
                    ],
                ]);
        } catch (ConnectionException) {
            throw new AiServiceException('The AI service did not answer in time or could not be reached. Please try again.', retryable: true);
        }

        if (in_array($response->status(), [429, 503], true)) {
            throw new AiServiceException('The AI service is busy or the free quota is used up. Please try again in a minute.', retryable: true);
        }

        if (in_array($response->status(), [401, 403], true)) {
            throw new AiServiceException('The AI service rejected the API key. Check GEMINI_API_KEY in the .env file.');
        }

        if ($response->failed()) {
            throw new AiServiceException('The AI service returned an error ('.$response->status().'). Please try again.', retryable: true);
        }

        $text = collect($response->json('candidates.0.content.parts', []))
            ->pluck('text')
            ->filter()
            ->implode('');

        $decoded = json_decode($text, true);

        if (! is_array($decoded)) {
            throw new AiServiceException('The AI gave an answer that could not be read. Please try again.', retryable: true);
        }

        return $decoded;
    }
}
