<?php

namespace App\Http\Controllers;

use App\Models\DesignProject;
use App\Support\PublicMedia;
use App\Support\RoomPhotoDrafts;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * A customer's own room files: the photo of their home, their room model
 * and room snapshots. Only the customer they belong to can open them;
 * anyone else gets "not found", so the files' existence is not revealed.
 */
class PrivateMediaController extends Controller
{
    public function __invoke(Request $request, string $path, PublicMedia $media): StreamedResponse
    {
        abort_if(! PublicMedia::isPrivate($path) || str_contains($path, '..'), 404);
        abort_unless($this->mayOpen($request, $path) && $media->exists($path), 404);

        return response()->stream(function () use ($media, $path) {
            foreach ($media->chunks($path) as $chunk) {
                echo $chunk;
            }
        }, 200, [
            'Content-Type' => match (strtolower(pathinfo($path, PATHINFO_EXTENSION))) {
                'glb' => 'model/gltf-binary',
                'gltf' => 'model/gltf+json',
                'png' => 'image/png',
                'jpg', 'jpeg' => 'image/jpeg',
                'webp' => 'image/webp',
                default => 'application/octet-stream',
            },
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function mayOpen(Request $request, string $path): bool
    {
        if (Str::startsWith($path, RoomPhotoDrafts::FOLDER.'/')) {
            return RoomPhotoDrafts::find($request->user(), RoomPhotoDrafts::idOf($path)) !== null;
        }

        $project = DesignProject::find((int) Str::between($path, 'projects/', '/'));

        return $project !== null && $request->user()->can('view', $project);
    }
}
