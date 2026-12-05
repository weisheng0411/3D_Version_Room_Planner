<?php

namespace App\Enums;

/**
 * What the floor of a room built from a photo looks like.
 */
enum FloorFinish: string
{
    case LightWood = 'light_wood';
    case DarkWood = 'dark_wood';
    case Tile = 'tile';
    case Concrete = 'concrete';
    case Carpet = 'carpet';

    public function label(): string
    {
        return match ($this) {
            self::LightWood => 'Light wood',
            self::DarkWood => 'Dark wood',
            self::Tile => 'Tiles',
            self::Concrete => 'Concrete',
            self::Carpet => 'Carpet',
        };
    }
}
