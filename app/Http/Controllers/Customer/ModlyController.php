<?php

namespace App\Http\Controllers\Customer;

use App\Enums\ProductCategory;
use App\Enums\ProductCondition;
use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\GenerateFurnitureRequest;
use App\Models\DesignProject;
use App\Services\ModlyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class ModlyController extends Controller
{
    public function __construct(protected ModlyService $modly) {}

    /**
     * Show the page that turns a photo of the customer's own furniture into a 3D piece.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('create', DesignProject::class);

        return Inertia::render('customer/modly/index', [
            'models' => $this->modly->listModels(),
            'projects' => $request->user()->designProjects()->latest('updated_at')->get(['id', 'name']),
            'categories' => array_map(
                fn (ProductCategory $category) => ['value' => $category->value, 'label' => $category->label()],
                ProductCategory::cases(),
            ),
        ]);
    }

    /**
     * Generate a 3D piece from the photo and place it in the chosen room.
     * The piece is the customer's own: free, and never listed on the marketplace.
     */
    public function generate(GenerateFurnitureRequest $request): RedirectResponse
    {
        set_time_limit($this->modly->timeout() + 60);

        try {
            $glb = $this->modly->generateModel(
                $request->file('image'),
                modelId: $request->validated('model_id'),
                collection: 'RoomFit User Models',
            );
        } catch (Throwable $exception) {
            Log::warning('Modly furniture generation failed.', ['exception' => $exception]);
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Generation failed: '.$exception->getMessage()]);

            return back();
        }

        $project = DesignProject::findOrFail($request->validated('project_id'));

        DB::transaction(function () use ($request, $project, $glb) {
            $product = $request->user()->products()->create([
                ...$request->safe()->only(['name', 'category', 'description', 'length_m', 'width_m', 'height_m']),
                'price' => 0,
                'condition' => ProductCondition::New,
                'status' => ProductStatus::Draft,
                'is_sample' => false,
            ]);
            $product->storeGeneratedModel($glb);
            $product->replacePhoto($request->file('image'));

            $project->items()->create(['product_id' => $product->id]);
            $project->touch();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => "3D piece generated and added to “{$project->name}”."]);

        return to_route('customer.projects.show', $project);
    }
}
