<?php

namespace App\Http\Controllers;

use App\Enums\ProductCategory;
use App\Enums\ProductCondition;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MarketplaceController extends Controller
{
    /** Products per page. */
    private const int PER_PAGE = 24;

    /**
     * Every published piece, newest first. Search by name or brand, filter
     * by category and by new or second-hand.
     */
    public function __invoke(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', Rule::enum(ProductCategory::class)],
            'condition' => ['nullable', Rule::enum(ProductCondition::class)],
        ]);

        $products = Product::published()
            ->with('provider:id,name')
            ->when($filters['search'] ?? null, fn (Builder $query, string $search) => $query->where(
                fn (Builder $query) => $query
                    ->where('name', 'like', '%'.$search.'%')
                    ->orWhere('brand', 'like', '%'.$search.'%'),
            ))
            ->when($filters['category'] ?? null, fn (Builder $query, string $category) => $query->where('category', $category))
            ->when($filters['condition'] ?? null, fn (Builder $query, string $condition) => $query->where('condition', $condition))
            ->latest()
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        $user = $request->user();

        return Inertia::render('marketplace', [
            'products' => ProductResource::collection($products->getCollection())->resolve(),
            'pagination' => [
                'current' => $products->currentPage(),
                'last' => $products->lastPage(),
                'total' => $products->total(),
                'previous' => $products->previousPageUrl(),
                'next' => $products->nextPageUrl(),
            ],
            'filters' => [
                'search' => $filters['search'] ?? null,
                'category' => $filters['category'] ?? null,
                'condition' => $filters['condition'] ?? null,
            ],
            'categories' => array_map(
                fn (ProductCategory $category) => ['value' => $category->value, 'label' => $category->label()],
                ProductCategory::cases(),
            ),
            'conditions' => array_map(
                fn (ProductCondition $condition) => ['value' => $condition->value, 'label' => $condition->label()],
                ProductCondition::cases(),
            ),
            'projects' => $user->isCustomer()
                ? $user->designProjects()->latest('updated_at')->get(['id', 'name'])
                : [],
        ]);
    }
}
