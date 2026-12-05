<?php

namespace App\Models;

use Database\Factories\ProjectItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One placed piece in a design project. Position is the centre of the
 * piece's base, in metres in the room's own coordinates: for rooms built
 * from dimensions the origin is the centre of the floor. Scale is per axis,
 * relative to the provider's stated size.
 *
 * @property int $id
 * @property int $project_id
 * @property int $product_id
 * @property float $position_x
 * @property float $position_y
 * @property float $position_z
 * @property float $rotation_y
 * @property float $scale_x
 * @property float $scale_y
 * @property float $scale_z
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['product_id', 'position_x', 'position_y', 'position_z', 'rotation_y', 'scale_x', 'scale_y', 'scale_z'])]
class ProjectItem extends Model
{
    /** @use HasFactory<ProjectItemFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'position_x' => 'float',
            'position_y' => 'float',
            'position_z' => 'float',
            'rotation_y' => 'float',
            'scale_x' => 'float',
            'scale_y' => 'float',
            'scale_z' => 'float',
        ];
    }

    /**
     * @return BelongsTo<DesignProject, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(DesignProject::class, 'project_id');
    }

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
