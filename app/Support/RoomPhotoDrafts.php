<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\Cache;

/**
 * A room photo the AI has read, waiting for the customer to check the room.
 * The details live in the cache for a few hours; the photo is a private
 * file named after the draft, removed once the draft is used or expires.
 */
class RoomPhotoDrafts
{
    public const FOLDER = 'room-photo-drafts';

    public const HOURS = 6;

    /**
     * @param  array{customer_id: int, name: string, budget_range: ?string, photo_path: string, analysis: array<string, mixed>}  $draft
     */
    public static function put(string $id, array $draft): void
    {
        Cache::put(self::key($id), $draft, now()->addHours(self::HOURS));
    }

    /**
     * A draft this customer made that has not expired.
     *
     * @return array{customer_id: int, name: string, budget_range?: ?string, photo_path: string, analysis: array<string, mixed>}|null
     */
    public static function find(User $customer, string $id): ?array
    {
        $draft = Cache::get(self::key($id));

        return is_array($draft) && $draft['customer_id'] === $customer->id ? $draft : null;
    }

    public static function forget(string $id): void
    {
        Cache::forget(self::key($id));
    }

    /**
     * The draft a photo belongs to, from its file name.
     */
    public static function idOf(string $photoPath): string
    {
        return pathinfo($photoPath, PATHINFO_FILENAME);
    }

    /**
     * Delete the photos of drafts that expired before they were used.
     *
     * @return int How many photos were deleted.
     */
    public static function prune(): int
    {
        $media = app(PublicMedia::class);
        $deleted = 0;

        foreach ($media->files(self::FOLDER) as $path) {
            if (! Cache::has(self::key(self::idOf($path)))) {
                $media->delete($path);
                $deleted++;
            }
        }

        return $deleted;
    }

    private static function key(string $id): string
    {
        return 'room-photo-draft:'.$id;
    }
}
