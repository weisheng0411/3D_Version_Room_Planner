<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class RoomPlannerController extends Controller
{
    /**
     * Open the planner on the project worked on last, or start a new one.
     */
    public function __invoke(Request $request): RedirectResponse
    {
        $project = $request->user()->designProjects()->latest('updated_at')->first();

        return $project === null
            ? to_route('customer.projects.create')
            : to_route('customer.projects.show', $project);
    }
}
