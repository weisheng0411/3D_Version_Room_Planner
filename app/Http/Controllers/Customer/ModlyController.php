<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\ModlyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ModlyController extends Controller
{
    public function __construct(protected ModlyService $modly) {}

    /**
     * Show the Modly generation page.
     */
    public function index(): Response
    {
        Gate::authorize('create', Product::class);

        return Inertia::render('customer/modly/index', [
            'models' => $this->modly->listModels(),
        ]);
    }

    /**
     * Generate a 3D model from an uploaded 2D image.
     */
    public function generate(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $validated = $request->validate([
            'image' => ['required', 'file', 'image', 'max:10240'], // 10 MB
            'name' => ['required', 'string', 'max:120'],
            'category' => ['required', 'string', 'exists:product_categories,value'],
            'brand' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string'],
            'length_m' => ['required', 'numeric', 'min:0.05', 'max:20'],
            'width_m' => ['required', 'numeric', 'min:0.05', 'max:20'],
            'height_m' => ['required', 'numeric', 'min:0.05', 'max:10'],
            'price' => ['required', 'numeric', 'min:0', 'decimal:0,2'],
            'condition' => ['required', 'string', 'in:new,second_hand'],
            'defect_notes' => ['nullable', 'string'],
        ]);

        try {
            $outputUrl = $this->modly->generateAndWait(
                $request->file('image'),
                modelId: $validated['model_id'] ?? null,
                collection: 'RoomFit User Models'
            );

            // Download the generated .glb
            $glbContents = $this->modly->client()->get($outputUrl)->body();

            // Store it
            $filename = 'modly-' . Str::uuid() . '.glb';
            $path = "products/user-generated/{$filename}";
            Storage::disk('public')->put($path, $glbContents);

            // Create the product (draft, user's own)
            $product = $request->user()->products()->create([
                'name' => $validated['name'],
                'brand' => $validated['brand'],
                'description' => $validated['description'],
                'category' => $validated['category'],
                'price' => $validated['price'],
                'condition' => $validated['condition'],
                'length_m' => $validated['length_m'],
                'width_m' => $validated['width_m'],
                'height_m' => $validated['height_m'],
                'defect_notes' => $validated['defect_notes'],
                'status' => 'draft',
                'is_sample' => false,
                'model_path' => $path,
            ]);

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => '3D model generated and saved as draft. You can now edit and publish it.',
            ]);

            return to_route('provider.products.edit', $product);
        } catch (\Throwable $e) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Generation failed: ' . $e->getMessage(),
            ]);

            return back()->withInput();
        }
    }
}
