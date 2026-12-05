<?php

namespace App\Enums;

/**
 * Colours a customer can ask the AI design assistant for. Several may be
 * picked; "No preference" stands alone and means any colour.
 */
enum DesignColour: string
{
    case White = 'white';
    case Black = 'black';
    case Grey = 'grey';
    case Beige = 'beige';
    case Brown = 'brown';
    case NaturalWood = 'natural_wood';
    case Green = 'green';
    case Blue = 'blue';
    case NoPreference = 'no_preference';

    public function label(): string
    {
        return match ($this) {
            self::White => 'White',
            self::Black => 'Black',
            self::Grey => 'Grey',
            self::Beige => 'Beige',
            self::Brown => 'Brown',
            self::NaturalWood => 'Natural Wood',
            self::Green => 'Green',
            self::Blue => 'Blue',
            self::NoPreference => 'No Preference',
        };
    }
}
