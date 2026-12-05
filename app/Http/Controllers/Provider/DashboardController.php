<?php

namespace App\Http\Controllers\Provider;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $products = $request->user()->products()
            ->withCount('projectItems')
            ->latest('updated_at')
            ->get();

        return Inertia::render('provider/dashboard', [
            'stats' => [
                'total' => $products->count(),
                'published' => $products->where('status', ProductStatus::Published)->count(),
                'draft' => $products->where('status', ProductStatus::Draft)->count(),
            ],
            'products' => ProductResource::collection($products)->resolve(),
        ]);
    }
}
