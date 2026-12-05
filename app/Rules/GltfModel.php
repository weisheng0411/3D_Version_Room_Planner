<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;
use Illuminate\Translation\PotentiallyTranslatedString;

/**
 * Checks that an upload really is a glTF 2.0 model the room editor can load
 * from a single file: a binary .glb, or a .gltf with every buffer and texture
 * embedded as a data: URI.
 */
class GltfModel implements ValidationRule
{
    /**
     * Run the validation rule.
     *
     * @param  Closure(string, ?string=): PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! $value instanceof UploadedFile || ! $value->isValid()) {
            $fail('The 3D model could not be uploaded. Please try again.');

            return;
        }

        $error = match (strtolower($value->getClientOriginalExtension())) {
            'glb' => $this->binaryError($value),
            'gltf' => $this->jsonError($value),
            default => 'The 3D model must be a .glb or .gltf file.',
        };

        if ($error !== null) {
            $fail($error);
        }
    }

    /**
     * A .glb starts with a 12-byte header: "glTF", the version, then the total length.
     */
    private function binaryError(UploadedFile $file): ?string
    {
        $handle = fopen($file->getRealPath(), 'rb');
        $header = $handle === false ? false : fread($handle, 12);

        if ($handle !== false) {
            fclose($handle);
        }

        if ($header === false || strlen($header) < 12) {
            return 'This .glb file is empty or damaged.';
        }

        /** @var array{magic: string, version: int, length: int} $parts */
        $parts = unpack('a4magic/Vversion/Vlength', $header);

        if ($parts['magic'] !== 'glTF') {
            return 'This file is not a real .glb model.';
        }

        if ($parts['version'] !== 2) {
            return 'Only glTF 2.0 models are supported. Please re-export as glTF 2.0.';
        }

        if ($parts['length'] !== $file->getSize()) {
            return 'This .glb file is incomplete. Please export it again.';
        }

        return null;
    }

    /**
     * A .gltf is JSON. It must be version 2 and carry its data inside the file.
     */
    private function jsonError(UploadedFile $file): ?string
    {
        $document = json_decode((string) file_get_contents($file->getRealPath()), true);

        if (! is_array($document) || ! is_array($document['asset'] ?? null)) {
            return 'This .gltf file is not valid glTF JSON.';
        }

        if (! str_starts_with((string) ($document['asset']['version'] ?? ''), '2.')) {
            return 'Only glTF 2.0 models are supported. Please re-export as glTF 2.0.';
        }

        foreach (['buffers', 'images'] as $key) {
            foreach ((array) ($document[$key] ?? []) as $entry) {
                $uri = is_array($entry) ? ($entry['uri'] ?? null) : null;

                if (is_string($uri) && ! str_starts_with($uri, 'data:')) {
                    return 'This .gltf file links to separate files ('.basename($uri).'). Export as a single .glb instead.';
                }
            }
        }

        return null;
    }
}
