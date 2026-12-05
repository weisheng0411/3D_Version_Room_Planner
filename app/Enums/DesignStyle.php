<?php

namespace App\Enums;

/**
 * Looks a customer can ask the AI design assistant for.
 */
enum DesignStyle: string
{
    case CozyMinimalist = 'cozy_minimalist';
    case Modern = 'modern';
    case Scandinavian = 'scandinavian';
    case Japandi = 'japandi';
    case Industrial = 'industrial';
    case Classic = 'classic';
    case Bohemian = 'bohemian';

    public function label(): string
    {
        return match ($this) {
            self::CozyMinimalist => 'Cozy minimalist',
            self::Modern => 'Modern',
            self::Scandinavian => 'Scandinavian',
            self::Japandi => 'Japandi',
            self::Industrial => 'Industrial',
            self::Classic => 'Classic',
            self::Bohemian => 'Bohemian',
        };
    }
}
