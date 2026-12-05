<?php

namespace App\Http\Controllers\Customer;

use App\Enums\DesignBudget;
use App\Enums\DesignColour;
use App\Enums\DesignStyle;
use App\Enums\RoomSource;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\StoreDesignProjectRequest;
use App\Http\Requests\Customer\UpdateDesignProjectRequest;
use App\Http\Resources\DesignProjectResource;
use App\Http\Resources\ProductResource;
use App\Models\DesignProject;
use App\Models\Product;
use App\Models\ProjectItem;
use App\Support\PublicMedia;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class DesignProjectController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('customer/projects/index', [
            'projects' => DesignProjectResource::collection(
                $request->user()->designProjects()
                    ->with('items.product:id,price,length_m,width_m')
                    ->latest('updated_at')
                    ->get(),
            )->resolve(),
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', DesignProject::class);

        return Inertia::render('customer/projects/create', [
            'budgets' => $this->choices(DesignBudget::cases()),
        ]);
    }

    public function store(StoreDesignProjectRequest $request): RedirectResponse
    {
        $isUpload = $request->enum('room_source', RoomSource::class) === RoomSource::Upload;

        $project = $request->user()->designProjects()->create(
            $isUpload
                ? $request->safe()->only(['name', 'room_source', 'budget', 'budget_range'])
                : $request->safe()->except('room_model'),
        );

        if ($isUpload) {
            $project->storeRoomModel($request->file('room_model'));
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Project created. Add furniture from the left.']);

        return to_route('customer.projects.show', $project);
    }

    /**
     * The 3D room editor for one project.
     */
    public function show(DesignProject $project): Response
    {
        Gate::authorize('view', $project);

        $project->load('items.product');
        $catalog = Product::published()->with('provider:id,name')->orderBy('name')->get();

        return Inertia::render('customer/projects/show', [
            'project' => DesignProjectResource::make($project)->resolve(),
            'items' => $project->items->map(fn (ProjectItem $item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'position_x' => $item->position_x,
                'position_y' => $item->position_y,
                'position_z' => $item->position_z,
                'rotation_y' => $item->rotation_y,
                'scale_x' => $item->scale_x,
                'scale_y' => $item->scale_y,
                'scale_z' => $item->scale_z,
            ])->all(),
            'placedProducts' => ProductResource::collection($project->items->pluck('product')->unique('id')->values())->resolve(),
            'catalog' => ProductResource::collection($catalog)->resolve(),
            'otherProjects' => $project->customer->designProjects()
                ->whereKeyNot($project->id)
                ->latest('updated_at')
                ->get(['id', 'name']),
            'designChoices' => [
                'styles' => $this->choices(DesignStyle::cases()),
                'colours' => $this->choices(DesignColour::cases()),
                'budgets' => $this->choices(DesignBudget::cases()),
            ],
        ]);
    }

    /**
     * Rename a project.
     */
    public function update(UpdateDesignProjectRequest $request, DesignProject $project): RedirectResponse
    {
        $project->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Project renamed.']);

        return back();
    }

    public function destroy(DesignProject $project): RedirectResponse
    {
        Gate::authorize('delete', $project);

        $project->delete();
        app(PublicMedia::class)->deleteDirectory($project->filesDirectory());

        Inertia::flash('toast', ['type' => 'success', 'message' => "“{$project->name}” deleted."]);

        return url()->previous() === route('customer.projects.show', $project)
            ? to_route('customer.projects.index')
            : back(fallback: route('customer.projects.index'));
    }

    /**
     * Enum cases as the value and label pairs the AI design form shows.
     *
     * @param  array<int, DesignStyle|DesignColour|DesignBudget>  $cases
     * @return array<int, array{value: string, label: string}>
     */
    private function choices(array $cases): array
    {
        return array_map(fn ($case) => ['value' => $case->value, 'label' => $case->label()], $cases);
    }
}
