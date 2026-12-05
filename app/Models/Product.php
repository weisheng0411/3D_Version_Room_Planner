<?php

namespace App\Models;

use App\Enums\ProductCategory;
use App\Enums\ProductCondition;
use App\Enums\ProductStatus;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property int $provider_id
 * @property string $name
 * @property string|null $brand
 * @property string|null $description
 * @property ProductCategory $category
 * @property float $price
 * @property ProductCondition $condition
 * @property float $length_m
 * @property float $width_m
 * @property float $height_m
 * @property string|null $defect_notes
 * @property string|null $model_path
 * @property string|null $thumbnail_path
 * @property ProductStatus $status
 * @property bool $is_sample
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'name', 'brand', 'description', 'category', 'price', 'condition',
    'length_m', 'width_m', 'height_m', 'defect_notes', 'model_path', 'status', 'is_sample',
])]
class Product extends Model
{
    /** @use HasFactory<ProductFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'category' => ProductCategory::class,
            'condition' => ProductCondition::class,
            'status' => ProductStatus::class,
            'price' => 'float',
            'length_m' => 'float',
            'width_m' => 'float',
            'height_m' => 'float',
            'is_sample' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function provider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'provider_id');
    }

    /**
     * @return HasMany<ProjectItem, $this>
     */
    public function projectItems(): HasMany
    {
        return $this->hasMany(ProjectItem::class);
    }

    /**
     * Only products customers may see and place.
     *
     * @param  Builder<Product>  $query
     */
    #[Scope]
    protected function published(Builder $query): void
    {
        $query->where('status', ProductStatus::Published);
    }

    /**
     * What still stops this product from being published. Empty when it is ready.
     *
     * @return list<string>
     */
    public function publishBlockers(): array
    {
        $blockers = [];

        if ($this->model_path === null) {
            $blockers[] = 'Upload a 3D model (.glb or .gltf).';
        }

        return $blockers;
    }

    public function isPublished(): bool
    {
        return $this->status === ProductStatus::Published;
    }

    /**
     * Store a new 3D model on the public disk and remove the one it replaces.
     */
    public function replaceModel(UploadedFile $model): void
    {
        $previous = $this->model_path;

        $this->update([
            'model_path' => $model->storeAs(
                $this->filesDirectory(),
                Str::uuid().'.'.strtolower($model->getClientOriginalExtension()),
                'public',
            ),
        ]);

        if ($previous !== null) {
            Storage::disk('public')->delete($previous);
        }

        $this->replaceThumbnail(null);
    }

    /**
     * Store the still picture of the model, or drop it when there is none
     * (a replaced model makes the old picture wrong).
     */
    public function replaceThumbnail(?UploadedFile $thumbnail): void
    {
        $previous = $this->thumbnail_path;

        $this->forceFill([
            'thumbnail_path' => $thumbnail?->storeAs(
                $this->filesDirectory(),
                'thumbnail-'.Str::uuid().'.'.strtolower($thumbnail->extension()),
                'public',
            ),
        ])->save();

        if ($previous !== null) {
            Storage::disk('public')->delete($previous);
        }
    }

    /**
     * Every file uploaded for this product lives under one folder.
     */
    public function filesDirectory(): string
    {
        return 'products/'.$this->id;
    }
}
