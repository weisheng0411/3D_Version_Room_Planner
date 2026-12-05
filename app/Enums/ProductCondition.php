<?php

namespace App\Enums;

enum ProductCondition: string
{
    case New = 'new';
    case SecondHand = 'second_hand';

    public function label(): string
    {
        return match ($this) {
            self::New => 'New',
            self::SecondHand => 'Second-hand',
        };
    }

    public function isSecondHand(): bool
    {
        return $this === self::SecondHand;
    }
}
