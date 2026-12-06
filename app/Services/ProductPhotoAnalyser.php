<?php

namespace App\Services;

use App\Exceptions\AiServiceException;

/**
 * Reads a photo of one piece of furniture with the AI and describes its
 * shape as simple parts (a seat, a back, four legs…), each a box or a
 * cylinder with a colour. The product form builds a 3D model from those
 * parts, the same way a customer's room is built from a photo. The model
 * is then scaled to the real size the provider types, so the AI's sizes
 * only need to be right in proportion.
 */
class ProductPhotoAnalyser
{
    /** At most this many parts, to keep the model light. */
    public const int MAX_PARTS = 40;

    public const array SHAPES = ['box', 'cylinder'];

    private const string FALLBACK_COLOUR = '#8a7a68';

    public function __construct(protected GeminiService $gemini) {}

    /**
     * @return array{is_furniture: bool, parts: list<array{shape: string, x: float, y: float, z: float, width: float, height: float, depth: float, colour: string}>}
     *
     * @throws AiServiceException
     */
    public function analyse(string $photo, string $mimeType): array
    {
        $answer = $this->gemini->generateJson(
            $this->systemInstruction(),
            'Describe the shape of the piece in this photo as parts.',
            $this->schema(),
            [['mime_type' => $mimeType, 'data' => $photo]],
        );

        $parts = collect(is_array($answer['parts'] ?? null) ? $answer['parts'] : [])
            ->filter(fn ($part) => is_array($part))
            ->map(fn (array $part) => [
                'shape' => in_array($part['shape'] ?? null, self::SHAPES, true) ? $part['shape'] : 'box',
                'x' => $this->between($part['x'] ?? null, -5.0, 5.0, 0.0),
                'y' => $this->between($part['y'] ?? null, 0.0, 5.0, 0.0),
                'z' => $this->between($part['z'] ?? null, -5.0, 5.0, 0.0),
                'width' => $this->between($part['width'] ?? null, 0.005, 5.0, 0.1),
                'height' => $this->between($part['height'] ?? null, 0.005, 5.0, 0.1),
                'depth' => $this->between($part['depth'] ?? null, 0.005, 5.0, 0.1),
                'colour' => $this->colour($part['colour'] ?? null),
            ])
            ->take(self::MAX_PARTS)
            ->values()
            ->all();

        $isFurniture = (bool) ($answer['is_furniture'] ?? true);

        if ($isFurniture && $parts === []) {
            throw new AiServiceException('The AI could not make out the shape of this piece. Try a clearer photo of the whole piece on a plain background.');
        }

        return ['is_furniture' => $isFurniture, 'parts' => $parts];
    }

    protected function systemInstruction(): string
    {
        return <<<'TEXT'
        You turn a photo of one piece of furniture into a simple 3D model for a room planner. Describe the piece as a set of parts, each a box or an upright cylinder, so that together they look like the piece: for example a chair is a seat box, a back box and four thin leg boxes or cylinders; a table is a top and legs; a sofa is a base, a back, two arms and seat cushions; a lamp is a base, a pole and a shade.

        Coordinates, in metres, seen from the front of the piece:
        - x: left (-) to right (+), with 0 at the centre of the piece.
        - z: back (-) to front (+), with 0 at the centre of the piece.
        - y: height of the part's BOTTOM above the floor; the lowest parts have y = 0.
        - width (along x), depth (along z) and height (along y): the part's size. For a cylinder, width is its diameter and depth is ignored.
        Make the proportions match the photo. Exact sizes do not matter: the seller enters the real size and the model is scaled to it.

        Include every part you can see, and the ones hidden behind that the piece must have (such as the back legs), up to 40 parts. Parts may touch or overlap slightly, but none should float.
        colour: the part's main colour as a hex code such as #a0784f, as it looks in even daylight.

        If the photo does not show a piece of furniture, lighting or home decor, set is_furniture to false and leave parts empty.
        TEXT;
    }

    /**
     * @return array<string, mixed>
     */
    protected function schema(): array
    {
        return [
            'type' => 'object',
            'properties' => [
                'is_furniture' => ['type' => 'boolean'],
                'parts' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'shape' => ['type' => 'string', 'enum' => self::SHAPES],
                            'x' => ['type' => 'number'],
                            'y' => ['type' => 'number'],
                            'z' => ['type' => 'number'],
                            'width' => ['type' => 'number'],
                            'height' => ['type' => 'number'],
                            'depth' => ['type' => 'number'],
                            'colour' => ['type' => 'string', 'description' => 'Hex colour such as #a0784f.'],
                        ],
                        'required' => ['shape', 'x', 'y', 'z', 'width', 'height', 'depth', 'colour'],
                    ],
                ],
            ],
            'required' => ['is_furniture', 'parts'],
        ];
    }

    private function between(mixed $value, float $min, float $max, float $fallback): float
    {
        return round(is_numeric($value) ? max($min, min($max, (float) $value)) : $fallback, 3);
    }

    private function colour(mixed $value): string
    {
        return is_string($value) && preg_match('/^#[0-9a-f]{6}$/i', trim($value)) === 1
            ? strtolower(trim($value))
            : self::FALLBACK_COLOUR;
    }
}
