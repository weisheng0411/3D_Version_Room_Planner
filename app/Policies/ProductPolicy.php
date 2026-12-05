<?php

namespace App\Policies;

use App\Models\Product;
use App\Models\User;

class ProductPolicy
{
    /**
     * Providers manage their own catalogue.
     */
    public function viewAny(User $user): bool
    {
        return $user->isProvider();
    }

    public function create(User $user): bool
    {
        return $user->isProvider();
    }

    /**
     * Only the provider who listed a product may change it.
     */
    public function update(User $user, Product $product): bool
    {
        return $user->id === $product->provider_id;
    }

    public function delete(User $user, Product $product): bool
    {
        return $user->id === $product->provider_id;
    }
}
