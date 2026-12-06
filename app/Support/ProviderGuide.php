<?php

namespace App\Support;

use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\User;

/**
 * The provider's getting-started steps, each ticked off from what they have
 * actually done, with the page that does the step. Shared with every
 * provider page so the guide follows them around.
 */
class ProviderGuide
{
    /**
     * @return list<array{key: string, title: string, text: string, done: bool, href: string, action: string}>
     */
    public static function for(User $provider): array
    {
        $products = $provider->products()
            ->withCount('projectItems')
            ->latest('updated_at')
            ->get(['id', 'provider_id', 'model_path', 'thumbnail_path', 'status', 'updated_at']);

        $withModel = $products->whereNotNull('model_path');
        $draft = $withModel->firstWhere('status', ProductStatus::Draft);
        $sized = $products->first(fn (Product $product) => $product->thumbnail_path !== null);
        $published = $products->where('status', ProductStatus::Published);

        return [
            [
                'key' => 'add',
                'title' => 'Add your first product',
                'text' => 'Fill in its name, price and condition, and add its 3D model: make it from a photo with Gemini, or upload a .glb or .gltf file.',
                'done' => $withModel->isNotEmpty(),
                'href' => route('provider.products.create'),
                'action' => 'Add a product',
            ],
            [
                'key' => 'size',
                'title' => 'Check its real size',
                'text' => 'Use “Measured from your 3D model” so it appears at true scale in rooms, then save.',
                'done' => $sized !== null,
                'href' => route('provider.products.edit', $withModel->first() ?? $products->first() ?? 0),
                'action' => 'Check the size',
            ],
            [
                'key' => 'publish',
                'title' => 'Publish it',
                'text' => 'Press Publish on the product page. Only published pieces reach customers.',
                'done' => $published->isNotEmpty(),
                'href' => $draft
                    ? route('provider.products.edit', $draft)
                    : route('provider.products.index'),
                'action' => 'Go to publishing',
            ],
            [
                'key' => 'placed',
                'title' => 'Get placed in a customer’s room',
                'text' => 'Customers find published pieces in the marketplace and add them to their rooms.',
                'done' => $products->sum('project_items_count') > 0,
                'href' => route('marketplace'),
                'action' => 'See the marketplace',
            ],
        ];
    }
}
