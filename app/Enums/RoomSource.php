<?php

namespace App\Enums;

/**
 * How a design project's room was made.
 */
enum RoomSource: string
{
    /** Built in the editor from the length, width and height the customer typed. */
    case Dimensions = 'dimensions';

    /** The customer's own .glb or .gltf room model, shown as uploaded. */
    case Upload = 'upload';

    /** Built from the size and look the AI read from a room photo, checked by the customer. */
    case Photo = 'photo';

    public function label(): string
    {
        return match ($this) {
            self::Dimensions => 'Room from dimensions',
            self::Upload => 'Uploaded 3D Room',
            self::Photo => 'Room from photo',
        };
    }
}
