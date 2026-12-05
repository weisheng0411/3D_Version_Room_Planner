<?php

namespace App\Http\Controllers\Provider;

use App\Enums\ProductCategory;
use App\Enums\ProductCondition;
use App\Enums\ProductStatus;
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
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    /** Request fields that are files or actions, not product columns. */
    private const array NOT_FILLED = ['model', 'photo', 'thumbnail', 'publish'];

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
        $product = $request->user()->products()->create($request->safe()->except(self::NOT_FILLED));
        $product->replaceModel($request->file('model'));
        $product->replaceThumbnail($request->file('thumbnail'));

        if ($request->hasFile('photo')) {
            $product->replacePhoto($request->file('photo'));
        }

        $message = $this->publishIfAsked($request->boolean('publish'), $product)
            ? 'Product saved and published. Customers can now place it.'
            : 'Product saved as a draft. Check the preview, then publish.';

        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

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
        if ($request->boolean('publish') && ! $request->hasFile('model') && $product->publishBlockers() !== []) {
            throw ValidationException::withMessages(['publish' => $product->publishBlockers()]);
        }

        $product->update($request->safe()->except(self::NOT_FILLED));

        if ($request->hasFile('model')) {
            $product->replaceModel($request->file('model'));
        }

        if ($request->hasFile('photo')) {
            $product->replacePhoto($request->file('photo'));
        }

        if ($request->hasFile('thumbnail')) {
            $product->replaceThumbnail($request->file('thumbnail'));
        }

        $message = $this->publishIfAsked($request->boolean('publish'), $product)
            ? 'Changes saved and published. Customers can now place it.'
            : 'Product updated.';

        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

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
     * Publish the product when the provider pressed "Save & publish" and
     * nothing stops it. Says whether it was published by this request.
     */
    private function publishIfAsked(bool $isAsked, Product $product): bool
    {
        if (! $isAsked || $product->isPublished() || $product->publishBlockers() !== []) {
            return false;
        }

        $product->update(['status' => ProductStatus::Published]);

        return true;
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
