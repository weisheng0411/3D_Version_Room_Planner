<?php

namespace App\Http\Controllers\Provider;

use App\Exceptions\AiServiceException;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\ProductPhotoAnalyser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Read a product photo with the AI and answer with the piece's shape as
 * simple parts, which the product form builds into a 3D model. Nothing
 * is saved here: the model is uploaded when the provider saves the form.
 */
class ProductPhotoAnalysisController extends Controller
{
    public function __invoke(Request $request, ProductPhotoAnalyser $analyser): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $request->validate([
            'image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
        ], [
            'image.required' => 'Choose a photo of the piece.',
            'image.image' => 'The photo must be a JPEG, PNG or WebP image.',
            'image.mimes' => 'The photo must be a JPEG, PNG or WebP image.',
            'image.max' => 'The photo must be 10 MB or smaller.',
        ]);

        $photo = $request->file('image');

        try {
            $analysis = $analyser->analyse((string) file_get_contents($photo->getRealPath()), (string) $photo->getMimeType());
        } catch (AiServiceException $exception) {
            throw ValidationException::withMessages(['image' => $exception->getMessage()]);
        }

        if (! $analysis['is_furniture']) {
            throw ValidationException::withMessages(['image' => 'This does not look like a piece of furniture. Try a photo of one piece on a plain background.']);
        }

        return response()->json(['parts' => $analysis['parts']]);
    }
}
