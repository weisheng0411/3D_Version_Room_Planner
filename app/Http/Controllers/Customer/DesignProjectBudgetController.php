<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\UpdateDesignProjectBudgetRequest;
use App\Models\DesignProject;
use Illuminate\Http\RedirectResponse;

class DesignProjectBudgetController extends Controller
{
    /**
     * Change the budget range picked in the editor. The editor stays open
     * with its unsaved layout, so this only goes back.
     */
    public function update(UpdateDesignProjectBudgetRequest $request, DesignProject $project): RedirectResponse
    {
        $project->update($request->validated());

        return back();
    }
}
