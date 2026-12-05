<?php

namespace App\Policies;

use App\Models\DesignProject;
use App\Models\User;

class DesignProjectPolicy
{
    public function create(User $user): bool
    {
        return $user->isCustomer();
    }

    /**
     * A project is private to the customer who made it.
     */
    public function view(User $user, DesignProject $project): bool
    {
        return $user->id === $project->customer_id;
    }

    public function update(User $user, DesignProject $project): bool
    {
        return $user->id === $project->customer_id;
    }

    public function delete(User $user, DesignProject $project): bool
    {
        return $user->id === $project->customer_id;
    }
}
