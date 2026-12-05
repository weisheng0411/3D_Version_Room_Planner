<?php

namespace App\Http\Controllers\Customer;

use App\Enums\DesignBudget;
use App\Enums\FloorFinish;
use App\Enums\RoomSource;
use App\Exceptions\AiServiceException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\StoreRoomFromPhotoRequest;
use App\Models\DesignProject;
use App\Services\RoomPhotoAnalyser;
use App\Support\PublicMedia;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Build a room from a photo: the AI reads the room's size, wall colour,
 * floor, windows and doors, the customer checks and corrects them, and a
 * box-shaped room that looks like the photo is created from the result.
 */
class RoomFromPhotoController extends Controller
{
    private const DRAFT_HOURS = 6;

    /**
     * The review step once a photo has been read. The photo itself is
     * uploaded from the New Design Project page, so without a draft (or
     * once it expired) the customer goes back there.
     */
    public function create(Request $request): Response|RedirectResponse
    {
        Gate::authorize('create', DesignProject::class);

        $draftId = $request->string('draft')->toString();
        $draft = $draftId === '' ? null : $this->draft($request, $draftId);

        if ($draft === null) {
            return to_route('customer.projects.create', ['source' => 'photo']);
        }

        return Inertia::render('customer/projects/from-photo', [
            'draft' => [
                'id' => $draftId,
                'name' => $draft['name'],
                'photo_url' => app(PublicMedia::class)->url($draft['photo_path']),
                'analysis' => $draft['analysis'],
            ],
            'floors' => array_map(
                fn (FloorFinish $floor) => ['value' => $floor->value, 'label' => $floor->label()],
                FloorFinish::cases(),
            ),
        ]);
    }

    /**
     * Read the photo with the AI and keep it as a draft for the review step.
     */
    public function analyse(Request $request, RoomPhotoAnalyser $analyser): RedirectResponse
    {
        Gate::authorize('create', DesignProject::class);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'photo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            'budget_range' => ['nullable', Rule::enum(DesignBudget::class)],
        ]);

        $photo = $request->file('photo');

        try {
            $analysis = $analyser->analyse((string) file_get_contents($photo->getRealPath()), (string) $photo->getMimeType());
        } catch (AiServiceException $exception) {
            throw ValidationException::withMessages(['photo' => $exception->getMessage()]);
        }

        if (! $analysis['is_room']) {
            throw ValidationException::withMessages(['photo' => 'This does not look like the inside of a room. Try a photo taken from a doorway or corner, showing the walls and floor.']);
        }

        $draftId = (string) Str::uuid();
        $photoPath = app(PublicMedia::class)->putFileAs(
            'room-photo-drafts',
            $photo,
            $draftId.'.'.strtolower($photo->getClientOriginalExtension() ?: $photo->extension()),
        );

        Cache::put($this->draftKey($draftId), [
            'customer_id' => $request->user()->id,
            'name' => $validated['name'],
            'budget_range' => $validated['budget_range'] ?? null,
            'photo_path' => $photoPath,
            'analysis' => $analysis,
        ], now()->addHours(self::DRAFT_HOURS));

        return to_route('customer.projects.from-photo.create', ['draft' => $draftId]);
    }

    /**
     * Create the project from the room the customer confirmed.
     */
    public function store(StoreRoomFromPhotoRequest $request): RedirectResponse
    {
        $draftId = $request->validated('draft');
        $draft = $this->draft($request, $draftId);

        if ($draft === null) {
            throw ValidationException::withMessages(['draft' => 'This photo has expired. Upload it again.']);
        }

        $project = DB::transaction(function () use ($request, $draft) {
            $project = $request->user()->designProjects()->create([
                'name' => $request->validated('name'),
                'room_source' => RoomSource::Photo,
                'room_length_m' => $request->validated('room_length_m'),
                'room_width_m' => $request->validated('room_width_m'),
                'room_height_m' => $request->validated('room_height_m'),
                'room_style' => $request->style(),
                'budget_range' => $draft['budget_range'] ?? null,
            ]);
            $project->keepRoomPhoto($draft['photo_path']);

            return $project;
        });

        Cache::forget($this->draftKey($draftId));
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Your room is ready. Add furniture from the left, or let the AI suggest a design.']);

        return to_route('customer.projects.show', $project);
    }

    /**
     * A draft this customer made that has not expired.
     *
     * @return array{customer_id: int, name: string, budget_range?: ?string, photo_path: string, analysis: array<string, mixed>}|null
     */
    private function draft(Request $request, string $draftId): ?array
    {
        $draft = Cache::get($this->draftKey($draftId));

        return is_array($draft) && $draft['customer_id'] === $request->user()->id ? $draft : null;
    }

    private function draftKey(string $draftId): string
    {
        return 'room-photo-draft:'.$draftId;
    }
}
