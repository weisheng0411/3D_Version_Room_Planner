<?php

namespace App\Enums;

/**
 * Practical wishes a customer can tick for the AI design assistant.
 */
enum DesignNeed: string
{
    case ClearDoorPath = 'clear_door_path';
    case WorkFromHome = 'work_from_home';
    case MoreStorage = 'more_storage';
    case MoreWalkingSpace = 'more_walking_space';
    case KidFriendly = 'kid_friendly';
    case PetFriendly = 'pet_friendly';
    case HostGuests = 'host_guests';

    public function label(): string
    {
        return match ($this) {
            self::ClearDoorPath => 'Keep a clear path to the door',
            self::WorkFromHome => 'I work from home',
            self::MoreStorage => 'More storage',
            self::MoreWalkingSpace => 'More walking space',
            self::KidFriendly => 'Kid-friendly',
            self::PetFriendly => 'Pet-friendly',
            self::HostGuests => 'Room to host guests',
        };
    }
}
