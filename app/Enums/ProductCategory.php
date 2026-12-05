<?php

namespace App\Enums;

enum ProductCategory: string
{
    case Sofa = 'sofa';
    case Chair = 'chair';
    case Table = 'table';
    case Bed = 'bed';
    case Storage = 'storage';
    case Desk = 'desk';
    case Lighting = 'lighting';
    case Rug = 'rug';
    case Decor = 'decor';

    public function label(): string
    {
        return match ($this) {
            self::Sofa => 'Sofa',
            self::Chair => 'Chair',
            self::Table => 'Table',
            self::Bed => 'Bed',
            self::Storage => 'Storage',
            self::Desk => 'Desk',
            self::Lighting => 'Lighting',
            self::Rug => 'Rug',
            self::Decor => 'Decor',
        };
    }
}
