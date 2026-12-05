<?php

namespace App\Http\Controllers\Provider;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class ProductPublicationController extends Controller
{
    /**
     * Publish a product so customers can place it in their rooms.
     */
    public function store(Product $product): RedirectResponse
    {
        Gate::authorize('update', $product);

        $blockers = $product->publishBlockers();

        if ($blockers !== []) {
            throw ValidationException::withMessages(['publish' => $blockers]);
        }

        $product->update(['status' => ProductStatus::Published]);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Published. Customers can now place it.']);

        return back();
    }

    /**
     * Take a product off the catalogue. Rooms that already hold it keep it.
     */
    public function destroy(Product $product): RedirectResponse
    {
        Gate::authorize('update', $product);

        $product->update(['status' => ProductStatus::Draft]);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Moved back to draft.']);

        return back();
    }
}
