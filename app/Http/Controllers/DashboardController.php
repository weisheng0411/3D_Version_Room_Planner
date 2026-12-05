<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    /**
     * Send each role to its own home after sign-in.
     */
    public function __invoke(Request $request): RedirectResponse
    {
        return to_route($request->user()->isProvider() ? 'provider.dashboard' : 'customer.dashboard');
    }
}
