<?php

namespace App\Enums;

/**
 * How much a customer wants to spend on the furniture the AI design
 * assistant adds, in MYR.
 */
enum DesignBudget: string
{
    case UnderOneThousand = 'under_1000';
    case OneToThreeThousand = '1000_3000';
    case ThreeToFiveThousand = '3000_5000';
    case OverFiveThousand = '5000_plus';
    case NoLimit = 'no_limit';

    public function label(): string
    {
        return match ($this) {
            self::UnderOneThousand => 'Below RM1,000',
            self::OneToThreeThousand => 'RM1,000–RM3,000',
            self::ThreeToFiveThousand => 'RM3,000–RM5,000',
            self::OverFiveThousand => 'RM5,000+',
            self::NoLimit => 'No Limit',
        };
    }

    /**
     * The least the customer expects to spend, or null when there is no floor.
     */
    public function minimum(): ?float
    {
        return match ($this) {
            self::OneToThreeThousand => 1000.0,
            self::ThreeToFiveThousand => 3000.0,
            self::OverFiveThousand => 5000.0,
            self::UnderOneThousand, self::NoLimit => null,
        };
    }

    /**
     * The most the new furniture may cost together, or null when there is no ceiling.
     */
    public function maximum(): ?float
    {
        return match ($this) {
            self::UnderOneThousand => 1000.0,
            self::OneToThreeThousand => 3000.0,
            self::ThreeToFiveThousand => 5000.0,
            self::OverFiveThousand, self::NoLimit => null,
        };
    }
}
