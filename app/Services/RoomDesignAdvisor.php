<?php

namespace App\Services;

use App\Enums\DesignBudget;
use App\Enums\FloorFinish;
use App\Exceptions\AiServiceException;
use App\Models\DesignProject;
use App\Models\Product;
use App\Support\FloorPlan;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Asks the AI for a few furniture layouts for a room, then checks every
 * answer against the real catalogue. The AI only chooses products and
 * roughly where they go ("against the left wall", "in front of the sofa");
 * prices and sizes come from the database and the exact positions from
 * RoomLayoutPlanner, so nothing the AI invents reaches the customer.
 */
class RoomDesignAdvisor
{
    /** Ignore contact closer than 5 mm, matching the editor's fit check. */
    private const TOUCHING = 0.005;

    private const MAX_ITEMS_PER_OPTION = 12;

    public function __construct(protected GeminiService $gemini, protected RoomLayoutPlanner $planner) {}

    /**
     * @param  array{length: float, width: float, height: float}  $room
     * @param  array{style: ?string, colours: array<int, string>, condition: string, budget: DesignBudget}  $preferences
     * @param  array<int, array{product_id: int, x: float, z: float, rotation: float, scale_x: float, scale_z: float}>  $existingPieces
     * @return array{options: array<int, array<string, mixed>>, missing_information: array<int, string>}
     *
     * @throws AiServiceException
     */
    public function suggest(DesignProject $project, array $room, array $preferences, array $existingPieces): array
    {
        $existing = $this->existingFootprints($existingPieces);
        $existingTotal = round($existing->sum('price'), 2);
        $allowance = $this->allowance($preferences['budget'], $existingTotal);

        if ($allowance['max'] !== null && $allowance['max'] <= 0) {
            throw new AiServiceException('The furniture already in this room uses your whole '.$preferences['budget']->label().' budget. Choose a higher budget, or remove some pieces first.');
        }

        $catalogue = $this->catalogue($preferences['condition'], $allowance['max']);

        if ($catalogue->isEmpty()) {
            throw new AiServiceException('No published furniture with a 3D model matches this condition and budget yet. Try another condition or a higher budget.');
        }

        $answer = $this->gemini->generateJson(
            $this->systemInstruction(),
            $this->prompt($project, $room, $preferences, $catalogue, $existing, $existingTotal, $allowance),
            $this->schema(),
        );

        $openingZones = $this->openingZones($project, $room);

        return [
            'options' => collect($answer['options'] ?? [])
                ->filter(fn ($option) => is_array($option))
                ->take(3)
                ->map(fn (array $option) => $this->checkOption($option, $catalogue, $existing, $existingTotal, $room, $preferences['budget'], $openingZones))
                ->unique(fn (array $option) => collect($option['items'])->pluck('product_id')->sort()->implode(','))
                ->values()
                ->all(),
            'missing_information' => collect($answer['missing_information'] ?? [])
                ->filter(fn ($line) => is_string($line) && $line !== '')
                ->values()
                ->all(),
        ];
    }

    /**
     * What is left of the budget for new furniture. The budget covers the
     * whole room, the same as in the editor, so furniture already in the
     * room uses part of it.
     *
     * @return array{min: ?float, max: ?float}
     */
    protected function allowance(DesignBudget $budget, float $existingTotal): array
    {
        return [
            'min' => $budget->minimum() === null ? null : max(0.0, round($budget->minimum() - $existingTotal, 2)),
            'max' => $budget->maximum() === null ? null : round($budget->maximum() - $existingTotal, 2),
        ];
    }

    /**
     * Published products that can be placed in 3D, keyed by id, filtered
     * before the AI sees them: the chosen condition, and no single piece
     * dearer than what is left of the budget.
     *
     * @return Collection<int, Product>
     */
    protected function catalogue(string $condition, ?float $maximumPrice): Collection
    {
        return Product::published()
            ->whereNotNull('model_path')
            ->when($condition !== 'any', fn ($query) => $query->where('condition', $condition))
            ->when($maximumPrice !== null, fn ($query) => $query->where('price', '<=', $maximumPrice))
            ->orderBy('category')
            ->get()
            ->keyBy('id');
    }

    /**
     * The pieces already in the room, with their real size and price.
     *
     * @param  array<int, array{product_id: int, x: float, z: float, rotation: float, scale_x: float, scale_z: float}>  $pieces
     * @return Collection<int, array{product_id: int, name: string, category: string, price: float, x: float, z: float, rotation: float, length: float, width: float, half_x: float, half_z: float}>
     */
    protected function existingFootprints(array $pieces): Collection
    {
        $products = Product::query()->whereKey(collect($pieces)->pluck('product_id'))->get()->keyBy('id');

        return collect($pieces)
            ->filter(fn (array $piece) => $products->has($piece['product_id']))
            ->map(function (array $piece) use ($products) {
                $product = $products->get($piece['product_id']);
                $length = $product->length_m * $piece['scale_x'];
                $width = $product->width_m * $piece['scale_z'];
                [$halfX, $halfZ] = $this->halfExtents($length, $width, $piece['rotation']);

                return [
                    'product_id' => $product->id,
                    'name' => $product->name,
                    'category' => $product->category->value,
                    'price' => $product->price,
                    'x' => $piece['x'],
                    'z' => $piece['z'],
                    'rotation' => $piece['rotation'],
                    'length' => $length,
                    'width' => $width,
                    'half_x' => $halfX,
                    'half_z' => $halfZ,
                ];
            })
            ->values();
    }

    /**
     * Keep only what can be trusted from one AI option, lay it out, and price it from the database.
     *
     * @param  array<string, mixed>  $option
     * @param  Collection<int, Product>  $catalogue
     * @param  Collection<int, array{product_id: int, name: string, category: string, price: float, x: float, z: float, rotation: float, length: float, width: float, half_x: float, half_z: float}>  $existing
     * @param  array{length: float, width: float, height: float}  $room
     * @param  list<array{x: float, z: float, rotation: float, length: float, width: float, category: string, clear_below?: float}>  $openingZones
     * @return array<string, mixed>
     */
    protected function checkOption(array $option, Collection $catalogue, Collection $existing, float $existingTotal, array $room, DesignBudget $budget, array $openingZones): array
    {
        $warnings = [];
        $chosen = [];

        foreach (array_slice($option['items'] ?? [], 0, self::MAX_ITEMS_PER_OPTION) as $item) {
            $product = is_array($item) ? $catalogue->get((int) ($item['product_id'] ?? 0)) : null;

            if ($product === null) {
                $warnings[] = 'The AI picked a product that is not in the catalogue, so it was left out.';

                continue;
            }

            $chosen[] = [
                'product' => $product,
                'spot' => is_string($item['spot'] ?? null) ? $item['spot'] : null,
                'reason' => Str::limit($this->text($item['reason'] ?? ''), 300),
            ];
        }

        [$chosen, $leftOut] = $this->fitBudget($chosen, $budget->maximum() === null ? null : $budget->maximum() - $existingTotal);

        if ($leftOut !== []) {
            $warnings[] = 'Left out '.implode(', ', array_unique($leftOut)).' to stay within your budget.';
        }

        $positions = $this->planner->place(
            $room,
            [...$existing->all(), ...$openingZones],
            array_map(fn (array $choice) => [
                'category' => $choice['product']->category->value,
                'length' => $choice['product']->length_m,
                'width' => $choice['product']->width_m,
                'height' => $choice['product']->height_m,
                'spot' => $choice['spot'],
            ], $chosen),
        );

        $items = [];

        foreach ($chosen as $key => $choice) {
            $product = $choice['product'];
            $position = $positions[$key];

            if ($position === null) {
                $warnings[] = "There was no free floor space for {$product->name} without blocking other furniture, so it was left out.";

                continue;
            }

            if ($product->height_m > $room['height'] + self::TOUCHING) {
                $warnings[] = "{$product->name} is taller than the ceiling.";
            }

            $items[] = [
                'product_id' => $product->id,
                'name' => $product->name,
                'category' => $product->category->value,
                'condition' => $product->condition->value,
                'price' => $product->price,
                'x' => $position['x'],
                'y' => 0.0,
                'z' => $position['z'],
                'rotation' => $position['rotation'],
                'reason' => $choice['reason'],
            ];
        }

        $newItemsTotal = round(collect($items)->sum('price'), 2);
        $total = round($existingTotal + $newItemsTotal, 2);
        $limit = $budget->maximum();
        $isOverBudget = $limit !== null && $total > $limit + 0.005;

        if ($isOverBudget) {
            $warnings[] = 'The room comes to RM '.number_format($total, 2).', over your '.$budget->label().' budget by RM '.number_format($total - $limit, 2).', using the listed prices.';
        }

        return [
            'title' => Str::limit($this->text($option['title'] ?? '') ?: 'Design option', 80),
            'concept' => Str::limit($this->text($option['concept'] ?? ''), 600),
            'zones' => $this->lines($option['zones'] ?? [], 6),
            'tips' => $this->lines($option['tips'] ?? [], 6),
            'items' => $items,
            'cost' => [
                'new_items' => $newItemsTotal,
                'existing_items' => $existingTotal,
                'total' => $total,
                'budget' => $limit,
                'budget_label' => $budget->label(),
                'remaining' => $limit === null ? null : round($limit - $total, 2),
                'is_over_budget' => $isOverBudget,
            ],
            'warnings' => array_values(array_unique($warnings)),
        ];
    }

    /**
     * The AI often adds up prices wrongly, so trim a plan that goes over
     * budget: drop optional pieces from the end of the list (the AI lists
     * main pieces first, companions after them) until the new pieces fit. A
     * chair at a desk or table only goes together with it, so no desk is left
     * without a chair.
     *
     * @param  list<array{product: Product, spot: ?string, reason: string}>  $chosen
     * @return array{0: list<array{product: Product, spot: ?string, reason: string}>, 1: list<string>}
     */
    protected function fitBudget(array $chosen, ?float $budget): array
    {
        if ($budget === null) {
            return [$chosen, []];
        }

        $seatsFor = [];

        foreach ($chosen as $index => $choice) {
            $isSeat = $choice['product']->category->value === 'chair' && in_array($choice['spot'], ['with_desk', 'with_table'], true);

            for ($anchor = $index - 1; $isSeat && $anchor >= 0; $anchor--) {
                if ($chosen[$anchor]['product']->category->value === substr($choice['spot'], 5)) {
                    $seatsFor[$anchor][] = $index;

                    break;
                }
            }
        }

        $seated = array_merge(...array_values($seatsFor) ?: [[]]);
        $dropped = [];
        $total = collect($chosen)->sum(fn (array $choice) => $choice['product']->price);

        for ($index = count($chosen) - 1; $index >= 0 && $total > $budget + 0.005; $index--) {
            if (in_array($index, $seated, true)) {
                continue;
            }

            $group = [$index, ...($seatsFor[$index] ?? [])];

            foreach ($group as $member) {
                $dropped[$member] = true;
                $total -= $chosen[$member]['product']->price;
            }
        }

        $leftOut = [];

        foreach (array_keys($dropped) as $member) {
            $leftOut[$member] = $chosen[$member]['product']->name;
        }

        ksort($leftOut);

        return [
            array_values(array_diff_key($chosen, $dropped)),
            array_values($leftOut),
        ];
    }

    /**
     * The parts of a room built from a photo that furniture must respect,
     * passed to the planner as if they were furniture: the floor in front of
     * each door stays clear, and in front of a window only pieces lower than
     * its sill may stand, so nothing tall covers it. In a shaped room, the
     * parts with no floor are blocked out the same way.
     *
     * @param  array{length: float, width: float, height: float}  $room
     * @return list<array{x: float, z: float, rotation: float, length: float, width: float, category: string, clear_below?: float}>
     */
    protected function openingZones(DesignProject $project, array $room): array
    {
        $zones = [];

        foreach ($project->room_style['openings'] ?? [] as $opening) {
            $isDoor = $opening['type'] === 'door';
            $depth = $isDoor ? 0.9 : 0.5;

            [$x, $z, $rotation] = match ($opening['wall']) {
                'back' => [$opening['offset'], -$room['width'] / 2 + $depth / 2, 0.0],
                'front' => [$opening['offset'], $room['width'] / 2 - $depth / 2, 180.0],
                'left' => [-$room['length'] / 2 + $depth / 2, $opening['offset'], 90.0],
                default => [$room['length'] / 2 - $depth / 2, $opening['offset'], 270.0],
            };

            $zone = ['x' => $x, 'z' => $z, 'rotation' => $rotation, 'length' => $opening['width'] + 0.1, 'width' => $depth, 'category' => $isDoor ? 'doorway' : 'window'];

            $zones[] = $isDoor ? $zone : [...$zone, 'clear_below' => (float) $opening['bottom']];
        }

        // In a shaped room (an L, say) the squares with no floor are walled off.
        foreach (FloorPlan::blockedZones($project->floor_plan, $room['length'], $room['width']) as $blocked) {
            $zones[] = [
                'x' => ($blocked['min_x'] + $blocked['max_x']) / 2,
                'z' => ($blocked['min_z'] + $blocked['max_z']) / 2,
                'rotation' => 0.0,
                'length' => $blocked['max_x'] - $blocked['min_x'],
                'width' => $blocked['max_z'] - $blocked['min_z'],
                'category' => 'no_floor',
            ];
        }

        return $zones;
    }

    /**
     * The walls that have a door or window, in the AI's wall names.
     *
     * @return list<string>
     */
    protected function openingWalls(DesignProject $project, string $type): array
    {
        return collect($project->room_style['openings'] ?? [])
            ->where('type', $type)
            ->map(fn (array $opening) => $opening['wall'].'_wall')
            ->unique()
            ->values()
            ->all();
    }

    protected function systemInstruction(): string
    {
        return <<<'TEXT'
        You are Planova AI, the design helper in a 3D room planner for Malaysian homes. Prices are in MYR (RM).

        The customer usually furnishes the room themselves. They asked you because they want ready-made ideas. Give exactly 3 plans that are easy to compare at a glance:
        1. "Budget saver": only the essentials for the room, cheapest sensible choices, well under budget.
        2. "Balanced": the essentials plus a few pieces that make the room comfortable, using most of the budget.
        3. "Complete": the fullest, most comfortable room that still fits the budget and the floor space.
        Each plan must clearly differ from the others in price and in what it includes. You may give a better title than these, but keep the order from cheapest to most complete.

        Rules:
        - Only use products from the catalogue in the request, by their product_id. Never invent products, prices, sizes, suppliers or links. The catalogue is already filtered to the customer's condition and budget.
        - Furniture already in the room is locked: it stays where it is and still counts as part of the room (for example an existing desk can get a chair).
        - Respect the budget for new furniture: the customer's budget covers the whole room, and new_furniture_budget.max_myr is what is left of it after the furniture already in the room. The sum of price_myr of the items you add must not exceed new_furniture_budget.max_myr when it is set, and should come close to new_furniture_budget.min_myr when that is set (the customer is happy to spend at least that much). Add up the prices before you answer. Never say an option is within budget unless that sum really is.
        - Do not overfill the room: compare the furniture's floor area with the room's and leave plenty of floor to walk on. Fewer, well-chosen pieces beat a crowded room.
        - Arrange like an interior designer, by purpose: start with what the room is for (a bed for a bedroom, a sofa for a living room, a desk and chair for a study, a table and chairs for a dining room), keep pieces that are used together together (desk and chair, sofa with coffee table and rug, bed with bedside tables), and spread big pieces over different walls. Never place furniture just to fill empty floor.
        - Match the style and colours using the product names, brands and descriptions. Prefer pieces whose words fit; when no colour is given, any colour is fine. If the catalogue lacks pieces that fit the style or colours, still give the closest options and say so in missing_information instead of guessing.
        - Write short, plain explanations a customer understands.

        Design like a professional interior designer:
        - Pick a room type from the room's name and the furniture in it, then follow its recipe. Only add a piece when it has a clear job in the room.
          - Bedroom: bed first; then a bedside table or lamp beside it; a wardrobe or storage; optionally a rug under the foot of the bed, a desk with its chair, or one armchair with a floor lamp as a reading corner. No coffee tables, dining tables or sofas.
          - Living room: sofa first; then a coffee table and a rug in front of it, a floor lamp beside it, one armchair facing across the coffee table, and low storage or shelves on another wall. No beds.
          - Study or home office: desk and its chair first, under the window when there is one; then a lamp, shelves or storage; optionally a reading chair with a floor lamp.
          - Dining room: table first, in the centre; then two to six chairs at it; then a sideboard against a wall and a lamp.
        - Make every plan look like one collection: pieces in the same style, similar wood tones and a calm palette that goes with the wall colour and floor. Avoid mixing many different woods or colours.
        - Prefer a few larger, useful pieces over many small ones. A plan needs at least the room's first piece; a chair always goes with a desk, table or sofa, or makes a reading corner with a lamp.
        - Plan 2 adds to plan 1, and plan 3 adds to plan 2, so the customer sees the room grow.

        Budget:
        - The items you add in a plan must cost no more than new_furniture_budget.max_myr when it is set, and plans 2 and 3 should come close to new_furniture_budget.min_myr when that is set. Add up price_myr before you answer.
        - Do not write prices or totals in your text: the app calculates them from the listings and shows them to the customer. If even the cheapest sensible plan cannot fit the budget, say in that plan's concept that it goes over budget.
        - If there is no budget, keep plan 1 clearly cheap and let plans 2 and 3 grow.

        Writing: the customer reads this on a small card, so keep it short and plain.
        - title: 2 to 4 words.
        - concept: one or two short sentences about the feel of the room and who it suits.
        - reason: at most 12 words for why this piece belongs.
        - zones: up to 3 short names, such as "Reading corner".
        - tips: at most 2 practical tips that do not need buying anything, such as where to put a plant or how to use daylight.

        The room is the customer's real home. Its size, walls, wall colour, floor, windows and doors are fixed: you only add furniture, and furniture already in the room stays. The style and colours the customer chose describe the furniture. When the room lists its wall_colour and floor, choose pieces that suit them.

        Only use products from the catalogue, by product_id. Never invent products, prices, sizes, suppliers or links.

        Where things go: you do not give coordinates. For each item choose a spot, and the app places it flush against walls and without overlaps:
        - back_wall, front_wall, left_wall, right_wall: against that wall, facing into the room. any_wall: whichever wall has space. Use walls for beds (headboard to the wall), sofas, desks, wardrobes and shelves, and spread big pieces over different walls.
        - The room lists which walls have doors and windows (doors_on_walls, windows_on_walls). Do not put beds, sofas or wardrobes against a wall with a door, and do not put tall pieces such as wardrobes or shelves against a window wall; the app keeps doorways clear, keeps tall pieces away from windows and leaves out what cannot fit. A desk or reading chair by a window wall gets daylight.
        - corner: in a corner; good for plants and small decor. A chair with nothing to sit at becomes a reading corner there, turned into the room, and a floor lamp goes beside it.
        - centre: free floor in the middle of the room; good for a dining table.
        - with_bed, with_sofa, with_desk, with_table: next to that piece, either one already in the room or one listed earlier in the same plan. A chair with_desk or with_table sits at it, facing it. A coffee table or rug with_sofa lies in front of the sofa. A bedside table or lamp with_bed stands beside the bed. A rug with_bed lies under the foot of the bed. A chair with_sofa is an armchair turned to face the sofa across the coffee table.
        List the main piece before the pieces that go with it.

        TEXT;
    }

    /**
     * @param  array{length: float, width: float, height: float}  $room
     * @param  array{style: ?string, colours: array<int, string>, condition: string, budget: DesignBudget}  $preferences
     * @param  Collection<int, Product>  $catalogue
     * @param  Collection<int, array{product_id: int, name: string, category: string, price: float, x: float, z: float, rotation: float, length: float, width: float, half_x: float, half_z: float}>  $existing
     * @param  array{min: ?float, max: ?float}  $allowance
     */
    protected function prompt(DesignProject $project, array $room, array $preferences, Collection $catalogue, Collection $existing, float $existingTotal, array $allowance): string
    {
        $request = [
            'room' => [
                'name' => $project->name,
                'length_m' => $room['length'],
                'width_m' => $room['width'],
                'height_m' => $room['height'],
                'shape' => $project->floor_plan === null
                    ? 'rectangle'
                    : 'Not a rectangle. Floor plan in half-metre squares, back wall first, # is floor and . is no floor: '.implode(' / ', $project->floor_plan['rows']),
                'doors_on_walls' => $this->openingWalls($project, 'door'),
                'windows_on_walls' => $this->openingWalls($project, 'window'),
                'wall_colour' => $project->room_style['wall_colour'] ?? null,
                'floor' => isset($project->room_style['floor']) ? FloorFinish::from($project->room_style['floor'])->label() : null,
            ],
            'new_furniture_budget' => [
                'whole_room_budget' => $preferences['budget']->label(),
                'already_in_room_myr' => $existingTotal,
                'min_myr' => $allowance['min'],
                'max_myr' => $allowance['max'],
            ],
            'preferences' => [
                'style' => $preferences['style'],
                'colours' => $preferences['colours'] === [] ? 'No preference' : $preferences['colours'],
                'product_condition' => $preferences['condition'],
            ],
            'existing_locked_furniture' => $existing->map(fn (array $piece) => [
                'product_id' => $piece['product_id'],
                'name' => $piece['name'],
                'category' => $piece['category'],
            ])->all(),
            'catalogue' => $catalogue->map(fn (Product $product) => [
                'product_id' => $product->id,
                'name' => $product->name,
                'brand' => $product->brand,
                'category' => $product->category->value,
                'condition' => $product->condition->value,
                'price_myr' => $product->price,
                'length_m' => $product->length_m,
                'width_m' => $product->width_m,
                'height_m' => $product->height_m,
                'description' => Str::limit((string) $product->description, 200),
            ])->values()->all(),
        ];

        return "Design this room. Request data:\n".json_encode($request, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    }

    /**
     * The JSON shape the AI must answer in.
     *
     * @return array<string, mixed>
     */
    protected function schema(): array
    {
        $text = ['type' => 'string'];
        $textList = ['type' => 'array', 'items' => $text];

        return [
            'type' => 'object',
            'properties' => [
                'options' => [
                    'type' => 'array',
                    'minItems' => 3,
                    'maxItems' => 3,
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'title' => ['type' => 'string', 'description' => '2 to 4 words, e.g. "Budget saver".'],
                            'concept' => ['type' => 'string', 'description' => 'One or two short sentences on the feel of the room. No prices.'],
                            'zones' => ['type' => 'array', 'items' => $text, 'maxItems' => 3, 'description' => 'Up to 3 short zone names, e.g. "Reading corner".'],
                            'items' => [
                                'type' => 'array',
                                'items' => [
                                    'type' => 'object',
                                    'properties' => [
                                        'product_id' => ['type' => 'integer'],
                                        'spot' => ['type' => 'string', 'enum' => RoomLayoutPlanner::SPOTS],
                                        'reason' => ['type' => 'string', 'description' => 'At most 12 words on why this piece belongs. No prices.'],
                                    ],
                                    'required' => ['product_id', 'spot', 'reason'],
                                ],
                            ],
                            'tips' => ['type' => 'array', 'items' => $text, 'maxItems' => 2, 'description' => 'At most 2 tips that need no shopping.'],
                        ],
                        'required' => ['title', 'concept', 'zones', 'items', 'tips'],
                    ],
                ],
                'missing_information' => $textList,
            ],
            'required' => ['options', 'missing_information'],
        ];
    }

    /**
     * Half the floor area a piece covers along x and z once turned.
     *
     * @return array{0: float, 1: float}
     */
    protected function halfExtents(float $length, float $width, float $rotation): array
    {
        $angle = deg2rad($rotation);
        $cos = abs(cos($angle));
        $sin = abs(sin($angle));

        return [
            ($length * $cos + $width * $sin) / 2,
            ($length * $sin + $width * $cos) / 2,
        ];
    }

    protected function text(mixed $value): string
    {
        return is_string($value) ? trim($value) : '';
    }

    /**
     * @return array<int, string>
     */
    protected function lines(mixed $values, int $limit): array
    {
        return collect(is_array($values) ? $values : [])
            ->map(fn ($value) => Str::limit($this->text($value), 200))
            ->filter()
            ->take($limit)
            ->values()
            ->all();
    }
}
