<?php

use App\Http\Controllers\Customer\DashboardController as CustomerDashboardController;
use App\Http\Controllers\Customer\DesignProjectController;
use App\Http\Controllers\Customer\ModlyController;
use App\Http\Controllers\Customer\ModlyRoomController;
use App\Http\Controllers\Customer\ProjectDuplicateController;
use App\Http\Controllers\Customer\ProjectItemController;
use App\Http\Controllers\Customer\ProjectLayoutController;
use App\Http\Controllers\Customer\RoomPlannerController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\MarketplaceController;
use App\Http\Controllers\Provider\DashboardController as ProviderDashboardController;
use App\Http\Controllers\Provider\ProductController;
use App\Http\Controllers\Provider\ProductPublicationController;
use App\Http\Controllers\PublicMediaController;
use Illuminate\Support\Facades\Route;

Route::get('media/{path}', PublicMediaController::class)->where('path', '.+')->name('public-media');

Route::inertia('/', 'welcome')->name('home');
Route::inertia('budget-preview', 'budget/preview')->name('budget.preview');

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('marketplace', MarketplaceController::class)->name('marketplace');

    Route::middleware('role:customer')->prefix('customer')->name('customer.')->group(function () {
        Route::get('dashboard', CustomerDashboardController::class)->name('dashboard');
        Route::get('planner', RoomPlannerController::class)->name('planner');
        Route::resource('projects', DesignProjectController::class)->except('edit');
        Route::post('projects/{project}/duplicate', ProjectDuplicateController::class)->name('projects.duplicate');
        Route::put('projects/{project}/layout', [ProjectLayoutController::class, 'update'])->name('projects.layout.update');
        Route::post('projects/{project}/items', [ProjectItemController::class, 'store'])->name('projects.items.store');

        // Modly AI 2D-to-3D generation
        Route::get('generate', [ModlyController::class, 'index'])->name('modly.index');
        Route::post('generate', [ModlyController::class, 'generate'])->name('modly.generate');

        // Modly room generation from photo
        Route::get('generate-room', [ModlyRoomController::class, 'index'])->name('modly.room.index');
        Route::post('generate-room', [ModlyRoomController::class, 'generate'])->name('modly.room.generate');
    });

    Route::middleware('role:provider')->prefix('provider')->name('provider.')->group(function () {
        Route::get('dashboard', ProviderDashboardController::class)->name('dashboard');
        Route::resource('products', ProductController::class)->except('show');
        Route::post('products/{product}/publication', [ProductPublicationController::class, 'store'])
            ->name('products.publication.store');
        Route::delete('products/{product}/publication', [ProductPublicationController::class, 'destroy'])
            ->name('products.publication.destroy');
    });
});

require __DIR__.'/settings.php';
