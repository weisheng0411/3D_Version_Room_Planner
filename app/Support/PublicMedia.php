<?php

namespace App\Support;

use Illuminate\Http\File;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PublicMedia
{
    public function putFileAs(string $directory, File|UploadedFile $file, string $name): string
    {
        if (! app()->isProduction()) {
            $path = Storage::disk('public')->putFileAs($directory, $file, $name);
            throw_if($path === false, \RuntimeException::class, 'Could not store media.');

            return $path;
        }

        $path = $directory.'/'.$name;
        $stream = fopen($file->getPathname(), 'rb');

        try {
            $this->writeChunks($path, (function () use ($stream) {
                while (! feof($stream)) {
                    $chunk = fread($stream, 524288);
                    throw_if($chunk === false, \RuntimeException::class, 'Could not read media.');

                    if ($chunk !== '') {
                        yield $chunk;
                    }
                }
            })());
        } finally {
            fclose($stream);
        }

        return $path;
    }

    public function put(string $path, string $contents): void
    {
        if (app()->isProduction()) {
            $this->writeChunks($path, str_split($contents, 524288));

            return;
        }

        throw_unless(Storage::disk('public')->put($path, $contents), \RuntimeException::class, 'Could not store media.');
    }

    private function writeChunks(string $path, iterable $chunks): void
    {
        DB::transaction(function () use ($path, $chunks) {
            $this->delete($path);
            $position = 0;

            foreach ($chunks as $chunk) {
                DB::table('public_media')->insert([
                    'path' => $path,
                    'position' => $position++,
                    'contents' => base64_encode($chunk),
                ]);
            }
        });
    }

    public function exists(string $path): bool
    {
        return app()->isProduction()
            ? DB::table('public_media')->where('path', $path)->exists()
            : Storage::disk('public')->exists($path);
    }

    public function copy(string $source, string $target): void
    {
        if (app()->isProduction()) {
            $this->writeChunks($target, $this->chunks($source));

            return;
        }

        Storage::disk('public')->copy($source, $target);
    }

    public function chunks(string $path): iterable
    {
        $rows = DB::table('public_media')->where('path', $path)
            ->select('position', 'contents')->lazyById(4, 'position');

        foreach ($rows as $row) {
            yield base64_decode($row->contents);
        }
    }

    public function delete(string $path): void
    {
        if (app()->isProduction()) {
            DB::table('public_media')->where('path', $path)->delete();

            return;
        }

        Storage::disk('public')->delete($path);
    }

    public function deleteDirectory(string $directory): void
    {
        if (app()->isProduction()) {
            DB::table('public_media')->where('path', 'like', $directory.'/%')->delete();

            return;
        }

        Storage::disk('public')->deleteDirectory($directory);
    }

    public function firstPhoto(string $directory): ?string
    {
        $paths = app()->isProduction()
            ? DB::table('public_media')->where('path', 'like', $directory.'/%')
                ->where('position', 0)->orderBy('path')->pluck('path')
            : Storage::disk('public')->files($directory);

        foreach ($paths as $path) {
            if (in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), ['jpg', 'jpeg', 'png', 'webp'], true)) {
                return $path;
            }
        }

        return null;
    }

    public function url(string $path): string
    {
        return app()->isProduction()
            ? route('public-media', ['path' => $path])
            : Storage::disk('public')->url($path);
    }
}
