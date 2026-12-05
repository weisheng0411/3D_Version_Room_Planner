<?php

namespace App\Http\Controllers\Provider;

use App\Enums\ProductCategory;
use App\Enums\ProductCondition;
use App\Http\Controllers\Controller;
use App\Http\Requests\Provider\StoreProductRequest;
use App\Http\Requests\Provider\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Support\PublicMedia;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $products = $request->user()->products()->withCount('projectItems')->latest()->get();

        return Inertia::render('provider/products/index', [
            'products' => ProductResource::collection($products)->resolve(),
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', Product::class);

        return Inertia::render('provider/products/create', $this->formOptions());
    }

    public function store(StoreProductRequest $request): RedirectResponse
    {
        $product = $request->user()->products()->create($request->safe()->except(['model', 'photo']));
        $product->replaceModel($request->file('model'));

        if ($request->hasFile('photo')) {
            $product->replacePhoto($request->file('photo'));
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Product saved as a draft. Check the preview, then publish.']);

        return to_route('provider.products.edit', $product);
    }

    public function edit(Product $product): Response
    {
        Gate::authorize('update', $product);

        return Inertia::render('provider/products/edit', [
            ...$this->formOptions(),
            'product' => ProductResource::make($product->loadCount('projectItems'))->resolve(),
            'publishBlockers' => $product->publishBlockers(),
        ]);
    }

    public function update(UpdateProductRequest $request, Product $product): RedirectResponse
    {
        $product->update($request->safe()->except(['model', 'photo']));

        if ($request->hasFile('model')) {
            $product->replaceModel($request->file('model'));
        }

        if ($request->hasFile('photo')) {
            $product->replacePhoto($request->file('photo'));
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Product updated.']);

        return to_route('provider.products.edit', $product);
    }

    /**
     * Delete a product and its model. Rooms that held it lose that piece.
     */
    public function destroy(Product $product): RedirectResponse
    {
        Gate::authorize('delete', $product);

        DB::transaction(function () use ($product) {
            $product->projectItems()->delete();
            $product->delete();
        });

        app(PublicMedia::class)->deleteDirectory($product->filesDirectory());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Product deleted.']);

        $index = route('provider.products.index');

        return url()->previous() === route('provider.products.edit', $product)
            ? redirect($index)
            : back(fallback: $index);
    }

    /**
     * Choices for the category and condition selects.
     *
     * @return array{categories: list<array{value: string, label: string}>, conditions: list<array{value: string, label: string}>, hi3dUrl: string}
     */
    private function formOptions(): array
    {
        return [
            'categories' => array_map(
                fn (ProductCategory $category) => ['value' => $category->value, 'label' => $category->label()],
                ProductCategory::cases(),
            ),
            'conditions' => array_map(
                fn (ProductCondition $condition) => ['value' => $condition->value, 'label' => $condition->label()],
                ProductCondition::cases(),
            ),
            'hi3dUrl' => config('services.hi3d.url'),
        ];
    }
}
