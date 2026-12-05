<?php

namespace App\Services;

use App\Enums\DesignBudget;
use App\Exceptions\AiServiceException;
use App\Models\DesignProject;
use App\Models\Product;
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
        $catalogue = $this->catalogue($preferences['condition'], $preferences['budget']);

        if ($catalogue->isEmpty()) {
            throw new AiServiceException('No published furniture with a 3D model matches this condition and budget yet. Try another condition or a higher budget.');
        }

        $existing = $this->existingFootprints($existingPieces);

        $answer = $this->gemini->generateJson(
            $this->systemInstruction(),
            $this->prompt($project, $room, $preferences, $catalogue, $existing),
            $this->schema(),
        );

        $existingTotal = round($existing->sum('price'), 2);

        return [
            'options' => collect($answer['options'] ?? [])
                ->filter(fn ($option) => is_array($option))
                ->take(3)
                ->map(fn (array $option) => $this->checkOption($option, $catalogue, $existing, $existingTotal, $room, $preferences['budget']))
                ->values()
                ->all(),
            'missing_information' => collect($answer['missing_information'] ?? [])
                ->filter(fn ($line) => is_string($line) && $line !== '')
                ->values()
                ->all(),
        ];
    }

    /**
     * Published products that can be placed in 3D, keyed by id, filtered
     * before the AI sees them: the chosen condition, and no single piece
     * dearer than the whole budget.
     *
     * @return Collection<int, Product>
     */
    protected function catalogue(string $condition, DesignBudget $budget): Collection
    {
        return Product::published()
            ->whereNotNull('model_path')
            ->when($condition !== 'any', fn ($query) => $query->where('condition', $condition))
            ->when($budget->maximum() !== null, fn ($query) => $query->where('price', '<=', $budget->maximum()))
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
     * @return array<string, mixed>
     */
    protected function checkOption(array $option, Collection $catalogue, Collection $existing, float $existingTotal, array $room, DesignBudget $budget): array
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

        $positions = $this->planner->place(
            $room,
            $existing->all(),
            array_map(fn (array $choice) => [
                'category' => $choice['product']->category->value,
                'length' => $choice['product']->length_m,
                'width' => $choice['product']->width_m,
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
        $isOverBudget = $limit !== null && $newItemsTotal > $limit;

        if ($isOverBudget) {
            $warnings[] = 'The new furniture is over your '.$budget->label().' budget by RM '.number_format($newItemsTotal - $limit, 2).', using the listed prices.';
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
                'remaining' => $limit === null ? null : round($limit - $newItemsTotal, 2),
                'is_over_budget' => $isOverBudget,
            ],
            'warnings' => array_values(array_unique($warnings)),
        ];
    }

    protected function systemInstruction(): string
    {
        return <<<'TEXT'
        You are Planova AI, an interior layout and budget assistant for a 3D room planner in Malaysia. Prices are in MYR.

        Your job: propose 2 or 3 distinct furniture layouts for one room, for example a budget-saving option, a balanced option and a more comfortable option. The customer compares them and picks one.

        Rules:
        - Only use products from the catalogue in the request, by their product_id. Never invent products, prices, sizes, suppliers or links. The catalogue is already filtered to the customer's condition and budget.
        - Furniture already in the room is locked: it stays where it is and still counts as part of the room (for example an existing desk can get a chair).
        - Respect the budget for new furniture: the sum of price_myr of the items you add must not exceed new_furniture_budget.max_myr when it is set, and should come close to new_furniture_budget.min_myr when that is set (the customer is happy to spend at least that much). Add up the prices before you answer. Never say an option is within budget unless that sum really is.
        - Do not overfill the room: compare the furniture's floor area with the room's and leave plenty of floor to walk on. Fewer, well-chosen pieces beat a crowded room.
        - Match the style and colours using the product names, brands and descriptions. Prefer pieces whose words fit; when no colour is given, any colour is fine. If the catalogue lacks pieces that fit the style or colours, still give the closest options and say so in missing_information instead of guessing.
        - Write short, plain explanations a customer understands.

        You do not give coordinates. For each item choose a spot and the application works out the exact position, flush against walls and without overlaps:
        - back_wall, front_wall, left_wall, right_wall: against that wall, facing into the room. any_wall: whichever wall has space. Use these for beds (headboard to the wall), sofas, desks, wardrobes and shelves. Spread big pieces over different walls.
        - corner: in a corner; good for floor lamps, plants and small decor.
        - centre: free floor in the middle of the room.
        - with_bed, with_sofa, with_desk, with_table: next to that piece (one already in the room or one you add earlier in the same option). A chair with_desk sits in front of the desk facing it; a coffee table or rug with_sofa sits in front of the sofa; a bedside table or lamp with_bed stands beside the bed.

        The application re-checks prices, sizes and placement after you answer, so be accurate rather than optimistic.
        TEXT;
    }

    /**
     * @param  array{length: float, width: float, height: float}  $room
     * @param  array{style: ?string, colours: array<int, string>, condition: string, budget: DesignBudget}  $preferences
     * @param  Collection<int, Product>  $catalogue
     * @param  Collection<int, array{product_id: int, name: string, category: string, price: float, x: float, z: float, rotation: float, length: float, width: float, half_x: float, half_z: float}>  $existing
     */
    protected function prompt(DesignProject $project, array $room, array $preferences, Collection $catalogue, Collection $existing): string
    {
        $request = [
            'room' => [
                'name' => $project->name,
                'length_m' => $room['length'],
                'width_m' => $room['width'],
                'height_m' => $room['height'],
            ],
            'new_furniture_budget' => [
                'label' => $preferences['budget']->label(),
                'min_myr' => $preferences['budget']->minimum(),
                'max_myr' => $preferences['budget']->maximum(),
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
                    'minItems' => 2,
                    'maxItems' => 3,
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'title' => ['type' => 'string', 'description' => 'Short name, e.g. "Budget saver".'],
                            'concept' => ['type' => 'string', 'description' => 'Two or three sentences on the idea and the budget.'],
                            'zones' => ['type' => 'array', 'items' => $text, 'description' => 'Functional zones, e.g. "Study corner by the window".'],
                            'items' => [
                                'type' => 'array',
                                'items' => [
                                    'type' => 'object',
                                    'properties' => [
                                        'product_id' => ['type' => 'integer'],
                                        'spot' => ['type' => 'string', 'enum' => RoomLayoutPlanner::SPOTS],
                                        'reason' => ['type' => 'string', 'description' => 'Why this piece and this spot, one sentence.'],
                                    ],
                                    'required' => ['product_id', 'spot', 'reason'],
                                ],
                            ],
                            'tips' => $textList,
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
