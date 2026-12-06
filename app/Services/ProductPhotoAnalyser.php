<?php

namespace App\Services;

use App\Enums\ProductCategory;
use App\Exceptions\AiServiceException;
use Illuminate\Support\Str;

/**
 * Reads a photo of one piece of furniture with the AI and drafts its
 * listing: a name, its type, a short description and roughly how big it
 * is. A photo cannot be measured exactly, so the provider always checks
 * the result before saving.
 */
class ProductPhotoAnalyser
{
    public function __construct(protected GeminiService $gemini) {}

    /**
     * @return array{is_furniture: bool, name: string, category: string, description: string, length_m: float, width_m: float, height_m: float}
     *
     * @throws AiServiceException
     */
    public function analyse(string $photo, string $mimeType): array
    {
        $answer = $this->gemini->generateJson(
            $this->systemInstruction(),
            'Draft the listing for the piece in this photo.',
            $this->schema(),
            [['mime_type' => $mimeType, 'data' => $photo]],
        );

        $category = ProductCategory::tryFrom((string) ($answer['category'] ?? '')) ?? ProductCategory::Decor;

        return [
            'is_furniture' => (bool) ($answer['is_furniture'] ?? true),
            'name' => Str::limit($this->text($answer['name'] ?? null), 120, ''),
            'category' => $category->value,
            'description' => Str::limit($this->text($answer['description'] ?? null), 2000, ''),
            'length_m' => $this->size($answer['length_m'] ?? null, 0.6),
            'width_m' => $this->size($answer['width_m'] ?? null, 0.6),
            'height_m' => $this->size($answer['height_m'] ?? null, 0.8),
        ];
    }

    protected function systemInstruction(): string
    {
        return <<<'TEXT'
        You help a furniture seller in Malaysia list one piece on a marketplace where customers place it, at its real size, in a 3D copy of their room. Look at the photo and draft the listing.

        name: a short, plain product name of 2 to 5 words, such as "Oak dining chair" or "Grey three-seater sofa". No brand unless a logo is clearly visible. No marketing words.
        category: the closest type of piece.
        description: 2 to 4 plain sentences a customer can trust. Say what it is, its materials, colour and finish, and anything useful such as how many seats or drawers. Only describe what you can see; do not invent dimensions, prices, warranties or care instructions.

        Size, in metres, of the piece itself:
        - length_m: side to side, the widest dimension seen from the front.
        - width_m: front to back (depth).
        - height_m: floor to the top.
        Estimate from typical sizes: a dining chair seat is about 0.45 m high and the chair about 0.85 m tall, a dining table about 0.75 m high, a three-seater sofa about 2.0 m long and 0.9 m deep, a single bed 0.9 by 1.9 m, a queen bed 1.5 by 1.9 m, a desk about 0.75 m high. The seller checks and corrects your numbers.

        If the photo does not show a piece of furniture, lighting or home decor, set is_furniture to false.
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
                'name' => ['type' => 'string'],
                'category' => ['type' => 'string', 'enum' => array_column(ProductCategory::cases(), 'value')],
                'description' => ['type' => 'string'],
                'length_m' => ['type' => 'number'],
                'width_m' => ['type' => 'number'],
                'height_m' => ['type' => 'number'],
            ],
            'required' => ['is_furniture', 'name', 'category', 'description', 'length_m', 'width_m', 'height_m'],
        ];
    }

    private function text(mixed $value): string
    {
        return is_string($value) ? trim($value) : '';
    }

    /**
     * A size in metres kept to what a real piece could be, rounded to the centimetre.
     */
    private function size(mixed $value, float $fallback): float
    {
        $metres = is_numeric($value) ? (float) $value : $fallback;

        return round(max(0.05, min(5.0, $metres)), 2);
    }
}
