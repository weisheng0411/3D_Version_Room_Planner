<?php

namespace App\Enums;

/**
 * Colour themes a customer can ask the AI design assistant for.
 */
enum DesignColour: string
{
    case CreamBeige = 'cream_beige';
    case White = 'white';
    case Grey = 'grey';
    case WoodTones = 'wood_tones';
    case Black = 'black';
    case Green = 'green';
    case Blue = 'blue';
    case Pastel = 'pastel';

    public function label(): string
    {
        return match ($this) {
            self::CreamBeige => 'Cream and beige',
            self::White => 'White',
            self::Grey => 'Grey',
            self::WoodTones => 'Wood tones',
            self::Black => 'Black',
            self::Green => 'Earthy green',
            self::Blue => 'Navy blue',
            self::Pastel => 'Pastel',
        };
    }
}
