<?php

namespace App\Enums;

/**
 * How much a customer wants to spend on the whole room, in MYR: from below
 * RM1,000 up to RM100,000, or no limit. Listed cheapest first; pickers show
 * the first few and the rest on request.
 */
enum DesignBudget: string
{
    case UnderOneThousand = 'under_1000';
    case OneToThreeThousand = '1000_3000';
    case ThreeToFiveThousand = '3000_5000';
    case FiveToTenThousand = '5000_10000';
    case TenToTwentyThousand = '10000_20000';
    case TwentyToFiftyThousand = '20000_50000';
    case FiftyToHundredThousand = '50000_100000';
    case NoLimit = 'no_limit';

    public function label(): string
    {
        return match ($this) {
            self::UnderOneThousand => 'Below RM1,000',
            self::NoLimit => 'No Limit',
            default => 'RM'.number_format($this->minimum()).'–RM'.number_format($this->maximum()),
        };
    }

    /**
     * The least the customer expects to spend, or null when there is no floor.
     */
    public function minimum(): ?float
    {
        return $this->bounds()[0];
    }

    /**
     * The most the room may cost, or null when there is no ceiling.
     */
    public function maximum(): ?float
    {
        return $this->bounds()[1];
    }

    /**
     * @return array{0: ?float, 1: ?float}
     */
    private function bounds(): array
    {
        return match ($this) {
            self::UnderOneThousand => [null, 1000.0],
            self::OneToThreeThousand => [1000.0, 3000.0],
            self::ThreeToFiveThousand => [3000.0, 5000.0],
            self::FiveToTenThousand => [5000.0, 10000.0],
            self::TenToTwentyThousand => [10000.0, 20000.0],
            self::TwentyToFiftyThousand => [20000.0, 50000.0],
            self::FiftyToHundredThousand => [50000.0, 100000.0],
            self::NoLimit => [null, null],
        };
    }
}
