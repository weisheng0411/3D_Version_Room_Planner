<?php

namespace Database\Seeders;

use App\Enums\ProductCategory as Category;
use App\Enums\ProductCondition as Condition;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;
use App\Support\PublicMedia;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Published sample pieces so the marketplace and room editor can be tried
 * before real providers upload. Every one is flagged as a sample and is
 * labelled as such wherever it appears.
 *
 * A handful of base models are reused, so each piece repaints the model's
 * materials (wood, fabric, metal) in its own colours and has its own size:
 * two sofas never look the same. Every kind of furniture comes in several
 * styles and prices, new and second-hand, so customers furnish rooms
 * differently and an over-budget room always has a cheaper swap.
 *
 * Safe to run more than once: a rerun adds missing pieces and brings
 * existing sample pieces up to date with this list, keeping their ids, so
 * rooms that use them stay as they are.
 */
class SampleCatalogSeeder extends Seeder
{
    public const string PROVIDER_EMAIL = 'samples@roomfit.test';

    /** Paint colours the pieces are made from, as sRGB hex codes. */
    private const array PAINT = [
        'oak' => '#b98a5a',
        'pine' => '#dcbf93',
        'walnut' => '#5c3a24',
        'teak' => '#8c5a34',
        'white' => '#ece8e1',
        'black' => '#2b2927',
        'ash' => '#9c958c',
        'rattan' => '#c49a5e',
        'oatmeal' => '#cbbba2',
        'cream' => '#ece3d2',
        'grey' => '#9a9a98',
        'charcoal' => '#4a4b4f',
        'navy' => '#2f3e5c',
        'sage' => '#8a9a7b',
        'forest' => '#3f5a45',
        'teal' => '#2f6b6b',
        'terracotta' => '#b5653f',
        'mustard' => '#c9993a',
        'blush' => '#d9aaa0',
        'jute' => '#b9a074',
        'brass' => '#b8893a',
        'chrome' => '#c8ccd0',
    ];

    /**
     * Each piece names the base model it uses, and may repaint that model's
     * materials, by material name, with colours from PAINT.
     *
     * @var list<array{file: string, name: string, category: Category, condition: Condition, price: int, size: array{float, float, float}, description: string, defects?: string, paint?: array<string, string>}>
     */
    private const array PIECES = [
        // Sofas. Materials: Linen (body), Cushion, Walnut (legs).
        ['file' => 'sofa', 'name' => 'Linen three-seat sofa', 'category' => Category::Sofa, 'condition' => Condition::New, 'price' => 2500, 'size' => [2.0, 0.9, 0.82], 'description' => 'Deep seat, loose linen cushions, walnut legs.'],
        ['file' => 'sofa', 'name' => 'Navy velvet sofa', 'category' => Category::Sofa, 'condition' => Condition::New, 'price' => 2200, 'size' => [2.1, 0.92, 0.8], 'description' => 'Soft navy velvet on slim brass legs.', 'paint' => ['Linen' => 'navy', 'Cushion' => 'navy', 'Walnut' => 'brass']],
        ['file' => 'sofa', 'name' => 'Terracotta corduroy sofa', 'category' => Category::Sofa, 'condition' => Condition::New, 'price' => 1780, 'size' => [1.9, 0.9, 0.78], 'description' => 'Wide-wale corduroy in a warm rust colour.', 'paint' => ['Linen' => 'terracotta', 'Cushion' => 'cream', 'Walnut' => 'oak']],
        ['file' => 'sofa', 'name' => 'Cream boucle loveseat', 'category' => Category::Sofa, 'condition' => Condition::New, 'price' => 1450, 'size' => [1.5, 0.85, 0.76], 'description' => 'A two-seater in nubbly cream boucle.', 'paint' => ['Linen' => 'cream', 'Cushion' => 'oatmeal', 'Walnut' => 'pine']],
        ['file' => 'sofa', 'name' => 'Pre-loved fabric sofa', 'category' => Category::Sofa, 'condition' => Condition::SecondHand, 'price' => 1350, 'size' => [1.95, 0.88, 0.8], 'description' => 'Three seats in grey fabric, washable covers.', 'defects' => 'Slight fading on one arm.', 'paint' => ['Linen' => 'grey', 'Cushion' => 'cream', 'Walnut' => 'black']],
        ['file' => 'sofa', 'name' => 'Mustard two-seat sofa', 'category' => Category::Sofa, 'condition' => Condition::New, 'price' => 1150, 'size' => [1.65, 0.85, 0.8], 'description' => 'A cheerful mustard two-seater on oak legs.', 'paint' => ['Linen' => 'mustard', 'Cushion' => 'cream', 'Walnut' => 'oak']],
        ['file' => 'sofa', 'name' => 'Compact two-seat sofa', 'category' => Category::Sofa, 'condition' => Condition::New, 'price' => 990, 'size' => [1.6, 0.82, 0.78], 'description' => 'A smaller sage sofa for studios and bedrooms.', 'paint' => ['Linen' => 'sage', 'Cushion' => 'cream', 'Walnut' => 'oak']],
        ['file' => 'sofa', 'name' => 'Charcoal three-seat sofa', 'category' => Category::Sofa, 'condition' => Condition::SecondHand, 'price' => 850, 'size' => [2.0, 0.9, 0.82], 'description' => 'Hard-wearing charcoal fabric, black legs.', 'defects' => 'One seat cushion is a little flat.', 'paint' => ['Linen' => 'charcoal', 'Cushion' => 'grey', 'Walnut' => 'black']],

        // Beds. Queen materials: Oak (frame), Cotton, Sage throw, Lacquer. Single: Walnut, Cotton, Lacquer, Terracotta (throw).
        ['file' => 'bed', 'name' => 'White king bed', 'category' => Category::Bed, 'condition' => Condition::New, 'price' => 2400, 'size' => [2.15, 1.95, 1.05], 'description' => 'A wide white frame with a tall headboard. Mattress and bedding shown.', 'paint' => ['Oak' => 'white', 'Sage throw' => 'navy']],
        ['file' => 'bed', 'name' => 'Queen platform bed', 'category' => Category::Bed, 'condition' => Condition::New, 'price' => 1900, 'size' => [2.1, 1.65, 1.0], 'description' => 'Low oak frame with a tall headboard. Mattress and bedding shown.'],
        ['file' => 'bed', 'name' => 'Black metal queen bed', 'category' => Category::Bed, 'condition' => Condition::New, 'price' => 1250, 'size' => [2.08, 1.62, 0.95], 'description' => 'Powder-coated steel frame. Mattress and bedding shown.', 'paint' => ['Oak' => 'black', 'Sage throw' => 'terracotta']],
        ['file' => 'single-bed', 'name' => 'Walnut single bed', 'category' => Category::Bed, 'condition' => Condition::New, 'price' => 1100, 'size' => [2.0, 1.0, 0.9], 'description' => 'Walnut frame with a slim headboard. Mattress and throw shown.'],
        ['file' => 'bed', 'name' => 'Pre-loved walnut queen bed', 'category' => Category::Bed, 'condition' => Condition::SecondHand, 'price' => 1100, 'size' => [2.1, 1.64, 0.98], 'description' => 'Solid walnut frame, sturdy slats. Mattress and bedding shown.', 'defects' => 'Scuffs along the side rails.', 'paint' => ['Oak' => 'walnut', 'Sage throw' => 'mustard']],
        ['file' => 'bed', 'name' => 'Pine queen bed frame', 'category' => Category::Bed, 'condition' => Condition::SecondHand, 'price' => 980, 'size' => [2.08, 1.62, 0.95], 'description' => 'Solid pine frame with a padded headboard. Mattress and bedding shown.', 'defects' => 'Small dents on the footboard.', 'paint' => ['Oak' => 'pine', 'Sage throw' => 'grey']],
        ['file' => 'single-bed', 'name' => 'Teak super single bed', 'category' => Category::Bed, 'condition' => Condition::New, 'price' => 890, 'size' => [2.0, 1.1, 0.9], 'description' => 'A roomier single in warm teak. Mattress and throw shown.', 'paint' => ['Walnut' => 'teak', 'Terracotta' => 'teal']],
        ['file' => 'single-bed', 'name' => 'Pine single bed', 'category' => Category::Bed, 'condition' => Condition::New, 'price' => 520, 'size' => [1.98, 0.98, 0.88], 'description' => 'Simple pine frame with slats. Mattress and throw shown.', 'paint' => ['Walnut' => 'pine', 'Terracotta' => 'sage']],
        ['file' => 'single-bed', 'name' => 'White single bed', 'category' => Category::Bed, 'condition' => Condition::SecondHand, 'price' => 450, 'size' => [1.98, 0.96, 0.86], 'description' => 'Painted white frame. Mattress and throw shown.', 'defects' => 'Paint chipped on one leg.', 'paint' => ['Walnut' => 'white', 'Terracotta' => 'blush']],

        // Chairs and benches. Armchair: Rattan (frame), Cushion. Dining chair: Walnut, Linen shade (seat). Bench: Oak, Sage throw (cushion).
        ['file' => 'armchair', 'name' => 'Teal velvet accent chair', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 520, 'size' => [0.76, 0.8, 0.82], 'description' => 'Black frame with a deep teal velvet seat.', 'paint' => ['Rattan' => 'black', 'Cushion' => 'teal']],
        ['file' => 'storage-bench', 'name' => 'Sage end-of-bed bench', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 420, 'size' => [1.2, 0.4, 0.44], 'description' => 'Oak base with a padded sage cushion.'],
        ['file' => 'armchair', 'name' => 'Terracotta lounge chair', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 390, 'size' => [0.74, 0.78, 0.78], 'description' => 'Light cane frame with rust-coloured cushions.', 'paint' => ['Rattan' => 'rattan', 'Cushion' => 'terracotta']],
        ['file' => 'storage-bench', 'name' => 'Blush end-of-bed bench', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 330, 'size' => [1.1, 0.4, 0.44], 'description' => 'White base with a soft blush cushion.', 'paint' => ['Oak' => 'white', 'Sage throw' => 'blush']],
        ['file' => 'dining-chair', 'name' => 'Walnut dining chair', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 320, 'size' => [0.46, 0.52, 0.86], 'description' => 'Slatted back, upholstered seat.'],
        ['file' => 'armchair', 'name' => 'Rattan armchair', 'category' => Category::Chair, 'condition' => Condition::SecondHand, 'price' => 280, 'size' => [0.75, 0.78, 0.8], 'description' => 'A 1970s rattan chair with new cushions.', 'defects' => 'Light wear on the left arm.'],
        ['file' => 'dining-chair', 'name' => 'Oak dining chair', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 260, 'size' => [0.46, 0.5, 0.85], 'description' => 'Oak frame with a sage seat pad.', 'paint' => ['Walnut' => 'oak', 'Linen shade' => 'sage']],
        ['file' => 'storage-bench', 'name' => 'Pine end-of-bed bench', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 210, 'size' => [1.1, 0.38, 0.44], 'description' => 'Pine base with an oatmeal cushion.', 'paint' => ['Oak' => 'pine', 'Sage throw' => 'oatmeal']],
        ['file' => 'dining-chair', 'name' => 'Black dining chair', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 180, 'size' => [0.45, 0.5, 0.84], 'description' => 'Matt black frame with a charcoal seat.', 'paint' => ['Walnut' => 'black', 'Linen shade' => 'charcoal']],
        ['file' => 'armchair', 'name' => 'Pre-loved lounge chair', 'category' => Category::Chair, 'condition' => Condition::SecondHand, 'price' => 160, 'size' => [0.72, 0.75, 0.78], 'description' => 'Dark cane frame with grey cushions.', 'defects' => 'Cushion covers slightly worn.', 'paint' => ['Rattan' => 'teak', 'Cushion' => 'grey']],
        ['file' => 'dining-chair', 'name' => 'Beech dining chair', 'category' => Category::Chair, 'condition' => Condition::New, 'price' => 150, 'size' => [0.44, 0.5, 0.84], 'description' => 'Light beech with a cream seat.', 'paint' => ['Walnut' => 'pine', 'Linen shade' => 'cream']],

        // Coffee and side tables. Material: Oak.
        ['file' => 'coffee-table', 'name' => 'Walnut coffee table', 'category' => Category::Table, 'condition' => Condition::New, 'price' => 920, 'size' => [1.2, 0.6, 0.4], 'description' => 'Solid walnut, rounded corners, lower shelf.', 'paint' => ['Oak' => 'walnut']],
        ['file' => 'coffee-table', 'name' => 'Oak coffee table', 'category' => Category::Table, 'condition' => Condition::New, 'price' => 800, 'size' => [1.1, 0.6, 0.42], 'description' => 'Solid oak with a lower shelf for books.'],
        ['file' => 'coffee-table', 'name' => 'White coffee table', 'category' => Category::Table, 'condition' => Condition::New, 'price' => 450, 'size' => [1.0, 0.55, 0.4], 'description' => 'White lacquer top with a lower shelf.', 'paint' => ['Oak' => 'white']],
        ['file' => 'coffee-table', 'name' => 'Pine coffee table', 'category' => Category::Table, 'condition' => Condition::New, 'price' => 290, 'size' => [1.0, 0.55, 0.42], 'description' => 'Light pine with a lower shelf.', 'paint' => ['Oak' => 'pine']],
        ['file' => 'coffee-table', 'name' => 'Black ash coffee table', 'category' => Category::Table, 'condition' => Condition::SecondHand, 'price' => 260, 'size' => [1.05, 0.55, 0.42], 'description' => 'Black-stained ash, simple and sturdy.', 'defects' => 'A few cup rings on the top.', 'paint' => ['Oak' => 'black']],
        ['file' => 'coffee-table', 'name' => 'Teak side table', 'category' => Category::Table, 'condition' => Condition::New, 'price' => 180, 'size' => [0.5, 0.5, 0.5], 'description' => 'A small square side table in teak.', 'paint' => ['Oak' => 'teak']],

        // Desks. Materials: Oak (top), Iron (legs), Brass (handle).
        ['file' => 'desk', 'name' => 'Walnut executive desk', 'category' => Category::Desk, 'condition' => Condition::New, 'price' => 1400, 'size' => [1.5, 0.75, 0.76], 'description' => 'A wide walnut top with a brass-handled drawer.', 'paint' => ['Oak' => 'walnut']],
        ['file' => 'desk', 'name' => 'Oak writing desk', 'category' => Category::Desk, 'condition' => Condition::SecondHand, 'price' => 950, 'size' => [1.3, 0.65, 0.75], 'description' => 'Iron legs, one drawer.', 'defects' => 'Ink stain inside the drawer.'],
        ['file' => 'desk', 'name' => 'White writing desk', 'category' => Category::Desk, 'condition' => Condition::New, 'price' => 520, 'size' => [1.2, 0.6, 0.75], 'description' => 'White top on black legs, chrome handle.', 'paint' => ['Oak' => 'white', 'Brass' => 'chrome']],
        ['file' => 'desk', 'name' => 'Compact study desk', 'category' => Category::Desk, 'condition' => Condition::New, 'price' => 380, 'size' => [1.1, 0.55, 0.74], 'description' => 'Pine top on black steel legs, one drawer.', 'paint' => ['Oak' => 'pine']],
        ['file' => 'desk', 'name' => 'Black computer desk', 'category' => Category::Desk, 'condition' => Condition::SecondHand, 'price' => 300, 'size' => [1.4, 0.65, 0.75], 'description' => 'Wide black top, room for two screens.', 'defects' => 'Scratches near the cable hole.', 'paint' => ['Oak' => 'black', 'Brass' => 'chrome']],

        // Storage. Wardrobe and chest: Walnut (body), Oak (doors or drawer fronts), Brass, Iron. Bedside: Oak, Lacquer (drawers), Brass.
        ['file' => 'wardrobe', 'name' => 'Two-door wardrobe', 'category' => Category::Storage, 'condition' => Condition::SecondHand, 'price' => 1200, 'size' => [1.2, 0.64, 2.0], 'description' => 'Walnut carcass, oak doors, brass handles.', 'defects' => 'Small scratch on the right door.'],
        ['file' => 'wardrobe', 'name' => 'White two-door wardrobe', 'category' => Category::Storage, 'condition' => Condition::New, 'price' => 880, 'size' => [1.2, 0.6, 2.0], 'description' => 'All white, with chrome handles.', 'paint' => ['Walnut' => 'white', 'Oak' => 'white', 'Brass' => 'chrome']],
        ['file' => 'chest-of-drawers', 'name' => 'Walnut chest of drawers', 'category' => Category::Storage, 'condition' => Condition::SecondHand, 'price' => 850, 'size' => [1.0, 0.51, 0.85], 'description' => 'Three deep oak-fronted drawers, brass pulls.', 'defects' => 'Top drawer sticks slightly.'],
        ['file' => 'chest-of-drawers', 'name' => 'Sage chest of drawers', 'category' => Category::Storage, 'condition' => Condition::New, 'price' => 720, 'size' => [1.0, 0.5, 0.85], 'description' => 'Oak body with sage-painted drawer fronts.', 'paint' => ['Walnut' => 'oak', 'Oak' => 'sage']],
        ['file' => 'wardrobe', 'name' => 'Pine two-door wardrobe', 'category' => Category::Storage, 'condition' => Condition::New, 'price' => 620, 'size' => [1.1, 0.58, 1.9], 'description' => 'Hanging rail and one shelf behind two pine doors.', 'paint' => ['Walnut' => 'pine', 'Oak' => 'pine', 'Brass' => 'black']],
        ['file' => 'chest-of-drawers', 'name' => 'White chest of drawers', 'category' => Category::Storage, 'condition' => Condition::New, 'price' => 590, 'size' => [0.95, 0.48, 0.82], 'description' => 'Three white drawers with brass pulls.', 'paint' => ['Walnut' => 'white', 'Oak' => 'white']],
        ['file' => 'wardrobe', 'name' => 'Black wardrobe', 'category' => Category::Storage, 'condition' => Condition::SecondHand, 'price' => 540, 'size' => [1.0, 0.58, 1.85], 'description' => 'Black doors with chrome handles.', 'defects' => 'One hinge needs tightening.', 'paint' => ['Walnut' => 'black', 'Oak' => 'black', 'Brass' => 'chrome']],
        ['file' => 'chest-of-drawers', 'name' => 'Pine chest of drawers', 'category' => Category::Storage, 'condition' => Condition::New, 'price' => 430, 'size' => [0.95, 0.48, 0.82], 'description' => 'Three drawers on metal runners.', 'paint' => ['Walnut' => 'pine', 'Oak' => 'pine', 'Brass' => 'black']],
        ['file' => 'bedside-table', 'name' => 'Walnut bedside table', 'category' => Category::Storage, 'condition' => Condition::New, 'price' => 340, 'size' => [0.5, 0.44, 0.55], 'description' => 'Walnut with two cream drawers.', 'paint' => ['Oak' => 'walnut']],
        ['file' => 'bedside-table', 'name' => 'Oak bedside table', 'category' => Category::Storage, 'condition' => Condition::New, 'price' => 290, 'size' => [0.5, 0.44, 0.55], 'description' => 'Two cream drawers with brass knobs.'],
        ['file' => 'bedside-table', 'name' => 'White bedside table', 'category' => Category::Storage, 'condition' => Condition::New, 'price' => 160, 'size' => [0.46, 0.4, 0.52], 'description' => 'White with two sage drawers.', 'paint' => ['Oak' => 'white', 'Lacquer' => 'sage', 'Brass' => 'chrome']],
        ['file' => 'bedside-table', 'name' => 'Pre-loved bedside table', 'category' => Category::Storage, 'condition' => Condition::SecondHand, 'price' => 120, 'size' => [0.48, 0.42, 0.52], 'description' => 'Teak with two drawers, freshly waxed.', 'defects' => 'Ring mark on the top.', 'paint' => ['Oak' => 'teak']],

        // Lighting. Floor lamp: Iron (base), Brass (stem), Linen (shade). Table lamp: Brass, Linen.
        ['file' => 'floor-lamp', 'name' => 'Linen floor lamp', 'category' => Category::Lighting, 'condition' => Condition::New, 'price' => 260, 'size' => [0.4, 0.4, 1.6], 'description' => 'Brass stem, linen shade, warm light.'],
        ['file' => 'floor-lamp', 'name' => 'Black floor lamp', 'category' => Category::Lighting, 'condition' => Condition::New, 'price' => 180, 'size' => [0.38, 0.38, 1.55], 'description' => 'All-black stem and a charcoal shade.', 'paint' => ['Brass' => 'black', 'Linen' => 'charcoal']],
        ['file' => 'table-lamp', 'name' => 'Brass bedside lamp', 'category' => Category::Lighting, 'condition' => Condition::New, 'price' => 140, 'size' => [0.28, 0.28, 0.47], 'description' => 'Slim brass stem with a linen drum shade.'],
        ['file' => 'table-lamp', 'name' => 'Terracotta table lamp', 'category' => Category::Lighting, 'condition' => Condition::New, 'price' => 120, 'size' => [0.3, 0.3, 0.45], 'description' => 'Terracotta base, cream shade.', 'paint' => ['Brass' => 'terracotta', 'Linen' => 'cream']],
        ['file' => 'floor-lamp', 'name' => 'Chrome floor lamp', 'category' => Category::Lighting, 'condition' => Condition::SecondHand, 'price' => 110, 'size' => [0.4, 0.4, 1.6], 'description' => 'Chrome stem with a grey shade.', 'defects' => 'Shade has a small dent.', 'paint' => ['Brass' => 'chrome', 'Linen' => 'grey']],
        ['file' => 'floor-lamp', 'name' => 'Paper floor lamp', 'category' => Category::Lighting, 'condition' => Condition::New, 'price' => 95, 'size' => [0.38, 0.38, 1.55], 'description' => 'Paper shade on a black stem, warm light.', 'paint' => ['Brass' => 'black', 'Linen' => 'cream']],
        ['file' => 'table-lamp', 'name' => 'White bedside lamp', 'category' => Category::Lighting, 'condition' => Condition::New, 'price' => 55, 'size' => [0.26, 0.26, 0.45], 'description' => 'White metal base with a fabric shade.', 'paint' => ['Brass' => 'white', 'Linen' => 'oatmeal']],

        // Rugs. Materials: Wool (field), Wool border.
        ['file' => 'rug', 'name' => 'Large mustard rug', 'category' => Category::Rug, 'condition' => Condition::New, 'price' => 980, 'size' => [2.4, 1.7, 0.02], 'description' => 'Hand-tufted wool, 240 × 170 cm.', 'paint' => ['Wool' => 'mustard', 'Wool border' => 'cream']],
        ['file' => 'rug', 'name' => 'Terracotta wool rug', 'category' => Category::Rug, 'condition' => Condition::New, 'price' => 680, 'size' => [2.0, 1.4, 0.02], 'description' => 'Hand-tufted wool, 200 × 140 cm.'],
        ['file' => 'rug', 'name' => 'Navy wool rug', 'category' => Category::Rug, 'condition' => Condition::New, 'price' => 590, 'size' => [2.0, 1.4, 0.02], 'description' => 'Deep navy wool with a cream border, 200 × 140 cm.', 'paint' => ['Wool' => 'navy', 'Wool border' => 'cream']],
        ['file' => 'rug', 'name' => 'Sage runner rug', 'category' => Category::Rug, 'condition' => Condition::New, 'price' => 260, 'size' => [2.4, 0.8, 0.02], 'description' => 'A long sage runner, 240 × 80 cm.', 'paint' => ['Wool' => 'sage', 'Wool border' => 'oatmeal']],
        ['file' => 'rug', 'name' => 'Jute flatweave rug', 'category' => Category::Rug, 'condition' => Condition::New, 'price' => 220, 'size' => [1.9, 1.3, 0.02], 'description' => 'Natural jute, 190 × 130 cm.', 'paint' => ['Wool' => 'jute', 'Wool border' => 'oatmeal']],
        ['file' => 'rug', 'name' => 'Grey shaggy rug', 'category' => Category::Rug, 'condition' => Condition::SecondHand, 'price' => 150, 'size' => [1.6, 1.2, 0.03], 'description' => 'Thick grey pile, 160 × 120 cm.', 'defects' => 'Professionally cleaned; slight wear at one edge.', 'paint' => ['Wool' => 'grey', 'Wool border' => 'charcoal']],

        // Mirrors. Materials: Oak (frame), Mirror.
        ['file' => 'floor-mirror', 'name' => 'Oak floor mirror', 'category' => Category::Decor, 'condition' => Condition::New, 'price' => 360, 'size' => [0.55, 0.3, 1.7], 'description' => 'Full-length mirror in a slim oak frame, leans or stands.'],
        ['file' => 'floor-mirror', 'name' => 'Black floor mirror', 'category' => Category::Decor, 'condition' => Condition::New, 'price' => 280, 'size' => [0.6, 0.3, 1.75], 'description' => 'Full-length mirror in a matt black frame.', 'paint' => ['Oak' => 'black']],
        ['file' => 'floor-mirror', 'name' => 'White floor mirror', 'category' => Category::Decor, 'condition' => Condition::New, 'price' => 230, 'size' => [0.5, 0.3, 1.6], 'description' => 'Full-length mirror in a white frame.', 'paint' => ['Oak' => 'white']],
        ['file' => 'floor-mirror', 'name' => 'Pine floor mirror', 'category' => Category::Decor, 'condition' => Condition::New, 'price' => 150, 'size' => [0.5, 0.3, 1.6], 'description' => 'Full-length mirror in a pine frame.', 'paint' => ['Oak' => 'pine']],
    ];

    public function run(): void
    {
        $provider = User::firstOrCreate(['email' => self::PROVIDER_EMAIL], [
            'name' => 'Planova Samples',
            'role' => UserRole::Provider,
            'password' => Str::password(32),
        ]);

        $existing = $provider->products()->get()->keyBy('name');
        $media = app(PublicMedia::class);

        foreach (self::PIECES as $piece) {
            [$length, $width, $height] = $piece['size'];

            $product = $existing->get($piece['name']) ?? new Product(['provider_id' => $provider->id]);
            $product->forceFill([
                'provider_id' => $provider->id,
                'name' => $piece['name'],
                'brand' => 'Planova Samples',
                'description' => $piece['description'],
                'category' => $piece['category'],
                'price' => $piece['price'],
                'condition' => $piece['condition'],
                'length_m' => $length,
                'width_m' => $width,
                'height_m' => $height,
                'defect_notes' => $piece['defects'] ?? null,
                'status' => ProductStatus::Published,
                'is_sample' => true,
            ])->save();

            // A repainted piece gets a model file of its own name, so it is not
            // shown with the base model's photo (see Product::photoUrl()).
            $path = $product->filesDirectory().'/'.(isset($piece['paint']) ? Str::slug($piece['name']) : $piece['file']).'.glb';

            if ($product->model_path !== null && $product->model_path !== $path) {
                $media->delete($product->model_path);
            }

            $media->put($path, $this->model($piece['file'], $piece['paint'] ?? []));
            $product->forceFill(['model_path' => $path])->save();
        }
    }

    /**
     * The sample model, with its named materials repainted.
     *
     * @param  array<string, string>  $paint  Material name => PAINT key.
     */
    public static function model(string $file, array $paint): string
    {
        $glb = (string) file_get_contents(database_path("seeders/sample-models/{$file}.glb"));

        if ($paint === []) {
            return $glb;
        }

        $jsonLength = unpack('V', $glb, 12)[1];
        $gltf = json_decode(substr($glb, 20, $jsonLength), true, flags: JSON_THROW_ON_ERROR);
        $painted = [];

        foreach ($gltf['materials'] as $index => $material) {
            if (isset($paint[$material['name'] ?? ''])) {
                $alpha = $material['pbrMetallicRoughness']['baseColorFactor'][3] ?? 1;
                $gltf['materials'][$index]['pbrMetallicRoughness']['baseColorFactor'] = [...self::linear(self::PAINT[$paint[$material['name']]]), $alpha];
                $painted[] = $material['name'];
            }
        }

        $unknown = array_diff(array_keys($paint), $painted);
        throw_unless($unknown === [], \InvalidArgumentException::class, "{$file}.glb has no material named ".implode(', ', $unknown).'.');

        $json = json_encode($gltf, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $json .= str_repeat(' ', (4 - strlen($json) % 4) % 4);
        $rest = substr($glb, 20 + $jsonLength);

        return 'glTF'.pack('VV', 2, 12 + 8 + strlen($json) + strlen($rest))
            .pack('V', strlen($json)).'JSON'.$json
            .$rest;
    }

    /**
     * glTF colours are linear, so a hex colour picked by eye is converted.
     *
     * @return array{float, float, float}
     */
    private static function linear(string $hex): array
    {
        return array_map(function (string $pair) {
            $channel = hexdec($pair) / 255;

            return round($channel <= 0.04045 ? $channel / 12.92 : (($channel + 0.055) / 1.055) ** 2.4, 4);
        }, str_split(ltrim($hex, '#'), 2));
    }
}
