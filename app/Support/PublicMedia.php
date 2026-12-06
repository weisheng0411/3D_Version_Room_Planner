<?php

namespace App\Support;

use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\File;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Uploaded files: product photos and models anyone may see, and customers'
 * own room files (photos of their home, room models, snapshots), which only
 * their owner may see. In production every file lives in the database;
 * elsewhere public files go on the public disk and private ones on the
 * local disk, which the web server does not serve.
 */
class PublicMedia
{
    /** Folders that hold a customer's own files. */
    public const PRIVATE_FOLDERS = ['projects/', 'room-photo-drafts/'];

    /**
     * Whether only the file's owner may see it.
     */
    public static function isPrivate(string $path): bool
    {
        return Str::startsWith($path, self::PRIVATE_FOLDERS);
    }

    public function putFileAs(string $directory, File|UploadedFile $file, string $name): string
    {
        if (! app()->isProduction()) {
            $path = $this->disk($directory.'/')->putFileAs($directory, $file, $name);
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

        throw_unless($this->disk($path)->put($path, $contents), \RuntimeException::class, 'Could not store media.');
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
            : $this->diskHolding($path) !== null;
    }

    public function copy(string $source, string $target): void
    {
        if (app()->isProduction()) {
            $this->writeChunks($target, $this->chunks($source));

            return;
        }

        $from = $this->diskHolding($source);
        throw_if($from === null, \RuntimeException::class, 'Could not find media to copy.');
        throw_unless($this->disk($target)->put($target, (string) $from->get($source)), \RuntimeException::class, 'Could not store media.');
    }

    /**
     * The file's contents, in pieces small enough to stream.
     *
     * @return iterable<string>
     */
    public function chunks(string $path): iterable
    {
        if (! app()->isProduction()) {
            $contents = $this->diskHolding($path)?->get($path);

            if ($contents !== null) {
                yield $contents;
            }

            return;
        }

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

        foreach ($this->disksFor($path) as $disk) {
            $disk->delete($path);
        }
    }

    public function deleteDirectory(string $directory): void
    {
        if (app()->isProduction()) {
            DB::table('public_media')->where('path', 'like', $directory.'/%')->delete();

            return;
        }

        foreach ($this->disksFor($directory.'/') as $disk) {
            $disk->deleteDirectory($directory);
        }
    }

    /**
     * The files directly in a folder.
     *
     * @return list<string>
     */
    public function files(string $directory): array
    {
        if (app()->isProduction()) {
            return DB::table('public_media')
                ->where('path', 'like', $directory.'/%')
                ->where('path', 'not like', $directory.'/%/%')
                ->distinct()
                ->orderBy('path')
                ->pluck('path')
                ->all();
        }

        return collect($this->disksFor($directory.'/'))
            ->flatMap(fn (Filesystem $disk) => $disk->files($directory))
            ->unique()
            ->values()
            ->all();
    }

    public function firstPhoto(string $directory): ?string
    {
        $paths = app()->isProduction()
            ? DB::table('public_media')->where('path', 'like', $directory.'/%')
                ->where('position', 0)->orderBy('path')->pluck('path')
            : $this->disk($directory.'/')->files($directory);

        foreach ($paths as $path) {
            if (in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), ['jpg', 'jpeg', 'png', 'webp'], true)) {
                return $path;
            }
        }

        return null;
    }

    /**
     * Private files go through a route that checks who is asking.
     */
    public function url(string $path): string
    {
        if (self::isPrivate($path)) {
            return route('private-media', ['path' => $path]);
        }

        return app()->isProduction()
            ? route('public-media', ['path' => $path])
            : Storage::disk('public')->url($path);
    }

    /**
     * Where a new file at this path goes outside production.
     */
    private function disk(string $path): Filesystem
    {
        return Storage::disk(self::isPrivate($path) ? 'local' : 'public');
    }

    /**
     * Every disk a file at this path may be on. Private files stored before
     * they moved to the local disk may still be on the public one.
     *
     * @return list<Filesystem>
     */
    private function disksFor(string $path): array
    {
        return self::isPrivate($path)
            ? [Storage::disk('local'), Storage::disk('public')]
            : [Storage::disk('public')];
    }

    private function diskHolding(string $path): ?Filesystem
    {
        foreach ($this->disksFor($path) as $disk) {
            if ($disk->exists($path)) {
                return $disk;
            }
        }

        return null;
    }
}
