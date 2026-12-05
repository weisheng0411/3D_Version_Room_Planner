<?php

namespace App\Models;

use App\Enums\ProjectStatus;
use App\Enums\RoomSource;
use App\Support\PublicMedia;
use Database\Factories\DesignProjectFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * One room a customer is furnishing. The room is either built from typed
 * dimensions or is the customer's own uploaded 3D model.
 *
 * @property int $id
 * @property int $customer_id
 * @property string $name
 * @property RoomSource $room_source
 * @property string|null $room_model_path
 * @property float|null $room_length_m
 * @property float|null $room_width_m
 * @property float|null $room_height_m
 * @property float|null $budget
 * @property string|null $thumbnail_path
 * @property int $conflict_count
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'name', 'room_source', 'room_length_m', 'room_width_m', 'room_height_m', 'budget',
])]
class DesignProject extends Model
{
    /** @use HasFactory<DesignProjectFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'room_source' => RoomSource::class,
            'room_length_m' => 'float',
            'room_width_m' => 'float',
            'room_height_m' => 'float',
            'budget' => 'float',
            'conflict_count' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    /**
     * @return HasMany<ProjectItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(ProjectItem::class, 'project_id');
    }

    /**
     * What every placed piece costs together. Resizing a piece never changes its price.
     */
    public function totalPrice(): float
    {
        return round((float) $this->items->sum(fn (ProjectItem $item) => $item->product->price), 2);
    }

    public function status(): ProjectStatus
    {
        return match (true) {
            $this->items->isEmpty() => ProjectStatus::Empty,
            $this->conflict_count > 0 => ProjectStatus::NeedsAttention,
            default => ProjectStatus::AllFits,
        };
    }

    public function isUploadedRoom(): bool
    {
        return $this->room_source === RoomSource::Upload;
    }

    /**
     * Every file stored for this project lives under one folder.
     */
    public function filesDirectory(): string
    {
        return 'projects/'.$this->id;
    }

    public function storeRoomModel(UploadedFile $model): void
    {
        $this->forceFill([
            'room_model_path' => app(PublicMedia::class)->putFileAs(
                $this->filesDirectory(),
                $model,
                'room-'.Str::uuid().'.'.strtolower($model->getClientOriginalExtension()),
            ),
        ])->save();
    }

    /**
     * Store a room model generated elsewhere (e.g. Modly) from its raw .glb bytes.
     */
    public function storeGeneratedRoomModel(string $glb): void
    {
        $path = $this->filesDirectory().'/room-'.Str::uuid().'.glb';
        app(PublicMedia::class)->put($path, $glb);

        $this->forceFill(['room_model_path' => $path])->save();
    }

    /**
     * Keep a PNG snapshot of the room taken by the editor, for the project cards.
     */
    public function storeThumbnail(string $png): void
    {
        $path = $this->filesDirectory().'/thumbnail-'.Str::uuid().'.png';
        app(PublicMedia::class)->put($path, $png);

        if ($this->thumbnail_path !== null) {
            app(PublicMedia::class)->delete($this->thumbnail_path);
        }

        $this->forceFill(['thumbnail_path' => $path])->save();
    }

    /**
     * An independent copy: its own room file, thumbnail and placed pieces.
     */
    public function duplicate(string $name): self
    {
        return DB::transaction(function () use ($name) {
            $copy = $this->replicate(['room_model_path', 'thumbnail_path']);
            $copy->name = $name;
            $copy->save();

            $disk = app(PublicMedia::class);

            foreach (['room_model_path', 'thumbnail_path'] as $column) {
                if ($this->{$column} !== null && $disk->exists($this->{$column})) {
                    $target = $copy->filesDirectory().'/'.basename($this->{$column});
                    $disk->copy($this->{$column}, $target);
                    $copy->forceFill([$column => $target]);
                }
            }

            $copy->save();

            $copy->items()->createMany(
                $this->items->map(fn (ProjectItem $item) => $item->only([
                    'product_id', 'position_x', 'position_y', 'position_z',
                    'rotation_y', 'scale_x', 'scale_y', 'scale_z',
                ]))->all(),
            );

            return $copy;
        });
    }
}
