<?php

namespace App\Http\Controllers\Provider;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Models\ProjectItem;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /** How many to-dos and top pieces the dashboard lists. */
    private const int LIST_LIMIT = 5;

    /** Descriptions shorter than this read as unfinished. */
    private const int SHORT_DESCRIPTION = 40;

    public function __invoke(Request $request): Response
    {
        $products = $request->user()->products()
            ->withCount('projectItems')
            ->latest('updated_at')
            ->get();
        $published = $products->where('status', ProductStatus::Published);

        return Inertia::render('provider/dashboard', [
            'stats' => [
                'total' => $products->count(),
                'published' => $published->count(),
                'draft' => $products->where('status', ProductStatus::Draft)->count(),
                'placements' => (int) $products->sum('project_items_count'),
                'rooms' => ProjectItem::query()
                    ->whereIn('product_id', $products->modelKeys())
                    ->distinct()
                    ->count('project_id'),
                'liveValue' => round((float) $published->sum('price'), 2),
            ],
            'attention' => $this->attention($products),
            'topPlaced' => $products
                ->where('project_items_count', '>', 0)
                ->sortByDesc('project_items_count')
                ->take(self::LIST_LIMIT)
                ->map(fn (Product $product) => [
                    'id' => $product->id,
                    'name' => $product->name,
                    'placements' => $product->project_items_count,
                    'href' => route('provider.products.edit', $product),
                ])
                ->values()
                ->all(),
            'products' => ProductResource::collection($products)->resolve(),
        ]);
    }

    /**
     * What each listing still needs, most important first: a missing model
     * keeps it off the marketplace, a draft is ready to publish, and the rest
     * make it look and fit better in customers' rooms.
     *
     * @param  Collection<int, Product>  $products
     * @return list<array{product_id: int, name: string, issue: string, action: string, href: string, tone: string}>
     */
    private function attention(Collection $products): array
    {
        $items = [];

        foreach ($products as $product) {
            $href = route('provider.products.edit', $product);
            $issue = match (true) {
                $product->model_path === null => ['Upload its 3D model so it can be published.', 'Upload model', 'warning'],
                $product->status === ProductStatus::Draft => ['Ready to go live. Customers can’t see drafts.', 'Publish', 'brand'],
                $product->thumbnail_path === null => ['Check its real size and save to make its listing picture.', 'Check size', 'muted'],
                $product->condition->isSecondHand() && blank($product->defect_notes) => ['Second-hand with no wear notes. Buyers trust honest notes.', 'Add notes', 'muted'],
                mb_strlen((string) $product->description) < self::SHORT_DESCRIPTION => ['Short description. Add materials and finish.', 'Write more', 'muted'],
                default => null,
            };

            if ($issue !== null) {
                [$text, $action, $tone] = $issue;
                $items[] = [
                    'product_id' => $product->id,
                    'name' => $product->name,
                    'issue' => $text,
                    'action' => $action,
                    'href' => $href,
                    'tone' => $tone,
                ];
            }
        }

        $order = ['warning' => 0, 'brand' => 1, 'muted' => 2];
        usort($items, fn (array $a, array $b) => $order[$a['tone']] <=> $order[$b['tone']]);

        return array_slice($items, 0, self::LIST_LIMIT);
    }
}
