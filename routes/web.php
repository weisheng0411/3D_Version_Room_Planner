<?php

use App\Http\Controllers\Customer\DashboardController as CustomerDashboardController;
use App\Http\Controllers\Customer\DesignProjectBudgetController;
use App\Http\Controllers\Customer\DesignProjectController;
use App\Http\Controllers\Customer\ProjectDuplicateController;
use App\Http\Controllers\Customer\ProjectItemController;
use App\Http\Controllers\Customer\ProjectLayoutController;
use App\Http\Controllers\Customer\RoomDesignSuggestionController;
use App\Http\Controllers\Customer\RoomFromPhotoController;
use App\Http\Controllers\Customer\RoomPlannerController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\MarketplaceController;
use App\Http\Controllers\PrivateMediaController;
use App\Http\Controllers\Provider\DashboardController as ProviderDashboardController;
use App\Http\Controllers\Provider\ModelGenerationController;
use App\Http\Controllers\Provider\ProductController;
use App\Http\Controllers\Provider\ProductPhotoAnalysisController;
use App\Http\Controllers\Provider\ProductPublicationController;
use App\Http\Controllers\PublicMediaController;
use Illuminate\Support\Facades\Route;

Route::get('media/{path}', PublicMediaController::class)->where('path', '.+')->name('public-media');

Route::inertia('/', 'welcome')->name('home');
Route::inertia('budget-preview', 'budget/preview')->name('budget.preview');

Route::middleware(['auth'])->group(function () {
    Route::get('private-media/{path}', PrivateMediaController::class)->where('path', '.+')->name('private-media');

    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('marketplace', MarketplaceController::class)->name('marketplace');

    Route::middleware('role:customer')->prefix('customer')->name('customer.')->group(function () {
        Route::get('dashboard', CustomerDashboardController::class)->name('dashboard');
        Route::get('planner', RoomPlannerController::class)->name('planner');
        Route::get('projects/from-photo', [RoomFromPhotoController::class, 'create'])->name('projects.from-photo.create');
        Route::post('projects/from-photo/analysis', [RoomFromPhotoController::class, 'analyse'])
            ->middleware('throttle:5,1')
            ->name('projects.from-photo.analyse');
        Route::post('projects/from-photo', [RoomFromPhotoController::class, 'store'])->name('projects.from-photo.store');
        Route::resource('projects', DesignProjectController::class)->except('edit');
        Route::post('projects/{project}/duplicate', ProjectDuplicateController::class)->name('projects.duplicate');
        Route::put('projects/{project}/budget', [DesignProjectBudgetController::class, 'update'])->name('projects.budget.update');
        Route::put('projects/{project}/layout', [ProjectLayoutController::class, 'update'])->name('projects.layout.update');
        Route::post('projects/{project}/items', [ProjectItemController::class, 'store'])->name('projects.items.store');
        Route::post('projects/{project}/design-suggestions', RoomDesignSuggestionController::class)
            ->middleware('throttle:5,1')
            ->name('projects.design-suggestions');
    });

    Route::middleware('role:provider')->prefix('provider')->name('provider.')->group(function () {
        Route::get('dashboard', ProviderDashboardController::class)->name('dashboard');
        Route::resource('products', ProductController::class)->except('show');
        Route::post('products/{product}/publication', [ProductPublicationController::class, 'store'])
            ->name('products.publication.store');
        Route::delete('products/{product}/publication', [ProductPublicationController::class, 'destroy'])
            ->name('products.publication.destroy');

        // Modly: a product photo becomes its 3D model
        Route::post('model-generations', [ModelGenerationController::class, 'store'])
            ->middleware('throttle:10,1')
            ->name('model-generations.store');
        Route::get('model-generations/{job}', [ModelGenerationController::class, 'show'])->name('model-generations.show');
        Route::get('model-generations/{job}/model', [ModelGenerationController::class, 'model'])->name('model-generations.model');

        // Gemini: a product photo drafts the listing's details
        Route::post('product-photo-analyses', ProductPhotoAnalysisController::class)
            ->middleware('throttle:10,1')
            ->name('product-photo-analyses.store');
    });
});

require __DIR__.'/settings.php';
