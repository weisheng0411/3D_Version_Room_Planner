<?php

namespace App\Http\Controllers;

use App\Support\PublicMedia;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicMediaController
{
    public function __invoke(string $path, PublicMedia $media): StreamedResponse
    {
        abort_unless(app()->isProduction(), 404);
        // Customers' own room files are only served by PrivateMediaController.
        abort_if(PublicMedia::isPrivate($path), 404);

        $type = match (strtolower(pathinfo($path, PATHINFO_EXTENSION))) {
            'glb' => 'model/gltf-binary',
            'gltf' => 'model/gltf+json',
            'png' => 'image/png',
            'jpg', 'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            default => 'application/octet-stream',
        };
        abort_unless($media->exists($path), 404);

        return response()->stream(function () use ($media, $path) {
            foreach ($media->chunks($path) as $chunk) {
                echo $chunk;
            }
        }, 200, [
            'Content-Type' => $type,
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
