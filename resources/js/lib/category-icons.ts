import {
    Archive,
    Armchair,
    BedDouble,
    Flower2,
    LampDesk,
    LampFloor,
    RectangleHorizontal,
    Sofa,
    UtensilsCrossed,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/** One icon per furniture type, shared by the product form and the marketplace. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
    sofa: Sofa,
    chair: Armchair,
    table: UtensilsCrossed,
    bed: BedDouble,
    storage: Archive,
    desk: LampDesk,
    lighting: LampFloor,
    rug: RectangleHorizontal,
    decor: Flower2,
};

export function categoryIcon(category: string): LucideIcon {
    return CATEGORY_ICONS[category] ?? Flower2;
}
