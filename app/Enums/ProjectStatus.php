<?php

namespace App\Enums;

/**
 * Where a design project stands, shown on its card.
 */
enum ProjectStatus: string
{
    case Empty = 'empty';
    case NeedsAttention = 'needs_attention';
    case AllFits = 'all_fits';

    public function label(): string
    {
        return match ($this) {
            self::Empty => 'Empty room',
            self::NeedsAttention => 'Needs attention',
            self::AllFits => 'Everything fits',
        };
    }
}
