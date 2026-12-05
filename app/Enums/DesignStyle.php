<?php

namespace App\Enums;

/**
 * Looks a customer can ask the AI design assistant for.
 */
enum DesignStyle: string
{
    case Modern = 'modern';
    case Minimalist = 'minimalist';
    case Scandinavian = 'scandinavian';
    case Japandi = 'japandi';
    case Industrial = 'industrial';
    case Luxury = 'luxury';

    public function label(): string
    {
        return match ($this) {
            self::Modern => 'Modern',
            self::Minimalist => 'Minimalist',
            self::Scandinavian => 'Scandinavian',
            self::Japandi => 'Japandi',
            self::Industrial => 'Industrial',
            self::Luxury => 'Luxury',
        };
    }

    /**
     * What the style looks like, so the AI can match it from product names and descriptions.
     */
    public function brief(): string
    {
        return match ($this) {
            self::Modern => 'Modern: clean lines, smooth surfaces, simple shapes, a few bold accents.',
            self::Minimalist => 'Minimalist: very few pieces, plain forms, no clutter, lots of open floor.',
            self::Scandinavian => 'Scandinavian: light wood, soft textiles, bright and cosy, practical pieces.',
            self::Japandi => 'Japandi: low natural-wood pieces, calm earthy tones, handmade texture, uncluttered.',
            self::Industrial => 'Industrial: metal frames, dark wood, leather, exposed and raw materials.',
            self::Luxury => 'Luxury: rich materials such as velvet, marble, brass and leather, statement pieces.',
        };
    }
}
