<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Resources\DesignProjectResource;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /** How many recent projects the dashboard shows. */
    private const int RECENT_PROJECTS = 6;

    public function __invoke(Request $request): Response
    {
        $projects = $request->user()->designProjects();

        return Inertia::render('customer/dashboard', [
            'projectCount' => $projects->count(),
            'recentProjects' => DesignProjectResource::collection(
                $projects->clone()
                    ->with('items.product:id,price,length_m,width_m')
                    ->latest('updated_at')
                    ->limit(self::RECENT_PROJECTS)
                    ->get(),
            )->resolve(),
        ]);
    }
}
