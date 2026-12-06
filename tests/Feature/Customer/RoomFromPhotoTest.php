<?php

namespace Tests\Feature\Customer;

use App\Enums\DesignBudget;
use App\Enums\RoomSource;
use App\Models\DesignProject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class RoomFromPhotoTest extends TestCase
{
    use RefreshDatabase;

    private const GEMINI_URL = 'generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent';

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Storage::fake('local');
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'gemini-test',
            'services.gemini.photo_models' => ['gemini-test'],
        ]);
    }

    public function test_the_ai_reads_the_photo_and_the_customer_reviews_what_it_saw(): void
    {
        $customer = User::factory()->create();
        $this->fakeGemini($this->reading());

        $response = $this->actingAs($customer)->post(route('customer.projects.from-photo.analyse'), $this->upload());

        $draftId = str($response->headers->get('Location'))->after('draft=')->toString();
        $response->assertRedirect(route('customer.projects.from-photo.create', ['draft' => $draftId]));

        Http::assertSent(fn (Request $request) => $request['contents'][0]['parts'][0]['inline_data']['mime_type'] === 'image/jpeg'
            && $request['contents'][0]['parts'][0]['inline_data']['data'] !== ''
            && $request['generationConfig']['temperature'] === 0);

        $this->actingAs($customer)
            ->get(route('customer.projects.from-photo.create', ['draft' => $draftId]))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('customer/projects/from-photo')
                ->where('draft.name', 'Bedroom')
                ->where('draft.analysis.length', 4.5)
                ->where('draft.analysis.width', 5)
                ->where('draft.analysis.style.wall_colour', '#b8b8be')
                ->where('draft.analysis.style.wall_colours', ['back' => '#3a3d42', 'left' => '#b8b8be', 'right' => '#c46a2b', 'front' => '#b8b8be'])
                ->where('draft.analysis.style.wall_stripes', [
                    ['wall' => 'back', 'colour' => '#e0a030', 'offset' => -1.13, 'height' => 1.5, 'angle' => 35, 'thickness' => 0.25],
                    ['wall' => 'right', 'colour' => '#e0a030', 'offset' => 1.5, 'height' => 1.2, 'angle' => -20, 'thickness' => 0.2],
                ])
                ->where('draft.analysis.style.floor', 'light_wood')
                ->where('draft.analysis.style.openings.0.wall', 'right')
                ->where('draft.analysis.style.openings.0.offset', -1.25)
                ->has('floors', 5));

        $this->assertDatabaseEmpty('design_projects');
    }

    public function test_a_photo_that_is_not_a_room_is_turned_away(): void
    {
        Http::preventStrayRequests();
        $this->fakeGemini([...$this->reading(), 'is_room' => false]);

        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.from-photo.analyse'), $this->upload())
            ->assertSessionHasErrors('photo');

        $this->assertEmpty(Storage::disk('local')->allFiles());
    }

    #[TestWith([429])]
    #[TestWith([503])]
    public function test_a_busy_ai_service_is_reported_on_the_photo(int $status): void
    {
        Http::preventStrayRequests();
        Http::fake([self::GEMINI_URL => Http::response([], $status)]);

        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.from-photo.analyse'), $this->upload())
            ->assertSessionHasErrors(['photo' => 'The AI service is busy or the free quota is used up. Please try again in a minute.']);
    }

    public function test_a_busy_model_hands_the_photo_to_the_next_one(): void
    {
        Http::preventStrayRequests();
        config(['services.gemini.photo_models' => ['gemini-busy', 'gemini-test']]);
        Http::fake([
            'generativelanguage.googleapis.com/v1beta/models/gemini-busy:generateContent' => Http::response([], 503),
            self::GEMINI_URL => Http::response(['candidates' => [['content' => ['parts' => [['text' => json_encode($this->reading())]]]]]]),
        ]);

        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.from-photo.analyse'), $this->upload())
            ->assertSessionHasNoErrors()
            ->assertRedirectContains('draft=');

        Http::assertSentCount(2);
    }

    public function test_a_rejected_api_key_is_not_tried_on_the_next_model(): void
    {
        Http::preventStrayRequests();
        config(['services.gemini.photo_models' => ['gemini-test', 'gemini-other']]);
        Http::fake([self::GEMINI_URL => Http::response([], 403)]);

        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.from-photo.analyse'), $this->upload())
            ->assertSessionHasErrors(['photo' => 'The AI service rejected the API key. Check GEMINI_API_KEY in the .env file.']);

        Http::assertSentCount(1);
    }

    public function test_the_confirmed_room_becomes_a_project_with_its_photo_and_look(): void
    {
        $customer = User::factory()->create();
        $draftId = $this->analysedDraft($customer);

        $response = $this->actingAs($customer)->post(route('customer.projects.from-photo.store'), $this->confirmed($draftId, [
            'wall_colours' => ['back' => '#3A3D42', 'right' => '#C46A2B'],
            'wall_stripes' => [
                ['wall' => 'back', 'colour' => '#E0A030', 'offset' => 9, 'height' => 1.5, 'angle' => 35, 'thickness' => 0.25],
            ],
            'openings' => [
                ['type' => 'window', 'wall' => 'right', 'offset' => 9, 'width' => 1.2, 'height' => 1.4, 'bottom' => 1],
                ['type' => 'door', 'wall' => 'back', 'offset' => 0, 'width' => 0.9, 'height' => 2.1, 'bottom' => 0.5],
            ],
        ]));

        $project = DesignProject::sole();
        $response->assertRedirect(route('customer.projects.show', $project));
        $this->assertSame($customer->id, $project->customer_id);
        $this->assertSame(RoomSource::Photo, $project->room_source);
        $this->assertSame(DesignBudget::OneToThreeThousand, $project->budget_range);
        $this->assertSame([4.2, 3.8, 2.7], [$project->room_length_m, $project->room_width_m, $project->room_height_m]);
        $this->assertEquals([
            'wall_colour' => '#aabbcc',
            'wall_colours' => ['back' => '#3a3d42', 'left' => '#aabbcc', 'right' => '#c46a2b', 'front' => '#aabbcc'],
            'wall_stripes' => [
                ['wall' => 'back', 'colour' => '#e0a030', 'offset' => 2.1, 'height' => 1.5, 'angle' => 35.0, 'thickness' => 0.25],
            ],
            'floor' => 'tile',
            'openings' => [
                ['type' => 'window', 'wall' => 'right', 'offset' => 1.25, 'width' => 1.2, 'height' => 1.4, 'bottom' => 1.0],
                ['type' => 'door', 'wall' => 'back', 'offset' => 0.0, 'width' => 0.9, 'height' => 2.1, 'bottom' => 0.0],
            ],
        ], $project->room_style);
        Storage::disk('local')->assertExists($project->room_photo_path);
        $this->assertStringStartsWith($project->filesDirectory().'/', $project->room_photo_path);
        $this->assertEmpty(Storage::disk('local')->files('room-photo-drafts'));

        $this->actingAs($customer)
            ->get(route('customer.projects.from-photo.create', ['draft' => $draftId]))
            ->assertRedirect(route('customer.projects.create', ['source' => 'photo']));
    }

    public function test_customers_cannot_build_a_room_from_someone_elses_photo(): void
    {
        $draftId = $this->analysedDraft(User::factory()->create());

        $this->actingAs(User::factory()->create())
            ->post(route('customer.projects.from-photo.store'), $this->confirmed($draftId))
            ->assertSessionHasErrors('draft');

        $this->assertDatabaseEmpty('design_projects');
    }

    public function test_the_room_must_have_a_real_size_colour_and_floor(): void
    {
        $customer = User::factory()->create();
        $draftId = $this->analysedDraft($customer);

        $this->actingAs($customer)
            ->post(route('customer.projects.from-photo.store'), $this->confirmed($draftId, [
                'room_length_m' => 0,
                'wall_colour' => 'grey',
                'wall_colours' => ['right' => 'orange'],
                'wall_stripes' => [['wall' => 'ceiling', 'colour' => 'yellow', 'offset' => 0, 'height' => 1, 'angle' => 120, 'thickness' => 0.2]],
                'floor' => 'marble',
                'openings' => [['type' => 'skylight', 'wall' => 'ceiling', 'offset' => 0, 'width' => 1, 'height' => 1, 'bottom' => 0]],
            ]))
            ->assertSessionHasErrors(['room_length_m', 'wall_colour', 'wall_colours.right', 'wall_stripes.0.wall', 'wall_stripes.0.colour', 'wall_stripes.0.angle', 'floor', 'openings.0.type', 'openings.0.wall']);
    }

    public function test_an_l_shaped_room_in_the_photo_is_suggested_and_saved(): void
    {
        $customer = User::factory()->create();
        $this->fakeGemini([...$this->reading(), 'length_m' => 2, 'width_m' => 1.5, 'shape' => 'l_shape', 'missing_corner' => 'back_left', 'cut_length_m' => 1, 'cut_width_m' => 1]);
        $response = $this->actingAs($customer)->post(route('customer.projects.from-photo.analyse'), $this->upload());
        $draftId = str($response->headers->get('Location'))->after('draft=')->toString();

        $this->actingAs($customer)
            ->get(route('customer.projects.from-photo.create', ['draft' => $draftId]))
            ->assertInertia(fn (AssertableInertia $page) => $page->where('draft.analysis.floor_plan.rows', ['..##', '..##', '####']));

        $this->actingAs($customer)->post(route('customer.projects.from-photo.store'), $this->confirmed($draftId, [
            'room_length_m' => 2,
            'room_width_m' => 1.5,
            'floor_plan' => ['cell' => 0.5, 'rows' => ['..##', '####', '####']],
        ]))->assertSessionHasNoErrors();

        $this->assertSame(['..##', '####', '####'], DesignProject::sole()->floor_plan['rows']);
    }

    private function analysedDraft(User $customer): string
    {
        $this->fakeGemini($this->reading());
        $response = $this->actingAs($customer)->post(route('customer.projects.from-photo.analyse'), $this->upload());

        return str($response->headers->get('Location'))->after('draft=')->toString();
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function confirmed(string $draftId, array $overrides = []): array
    {
        return [
            'draft' => $draftId,
            'name' => 'Bedroom',
            'room_length_m' => 4.2,
            'room_width_m' => 3.8,
            'room_height_m' => 2.7,
            'wall_colour' => '#AABBCC',
            'floor' => 'tile',
            'openings' => [],
            ...$overrides,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function upload(): array
    {
        return [
            'name' => 'Bedroom',
            'photo' => UploadedFile::fake()->image('room.jpg', 640, 480),
            'budget_range' => '1000_3000',
        ];
    }

    /**
     * What the AI reads from an empty room with one window on the right wall.
     *
     * @return array<string, mixed>
     */
    private function reading(): array
    {
        return [
            'is_room' => true,
            'room_type' => 'empty room',
            'summary' => 'An empty room with grey walls and a wood floor.',
            'length_m' => 4.5,
            'width_m' => 5,
            'height_m' => 2.8,
            'wall_colour' => '#B8B8BE',
            'wall_colours' => ['back' => '#3A3D42', 'left' => '#B8B8BE', 'right' => '#C46A2B', 'front' => 'not visible'],
            'wall_stripes' => [
                ['wall' => 'back', 'colour' => '#E0A030', 'position' => 0.25, 'height_m' => 1.5, 'angle_deg' => 35, 'thickness_m' => 0.25],
                // On a side wall, rising towards the back of the room is towards -z.
                ['wall' => 'right', 'colour' => '#E0A030', 'position' => 0.2, 'height_m' => 1.2, 'angle_deg' => 20, 'thickness_m' => 0.2],
                ['wall' => 'ceiling', 'colour' => '#E0A030', 'position' => 0.5, 'height_m' => 1, 'angle_deg' => 0, 'thickness_m' => 0.2],
            ],
            'floor' => 'light_wood',
            'openings' => [
                ['type' => 'window', 'wall' => 'right', 'position' => 0.75, 'width_m' => 1.2, 'height_m' => 1.4, 'bottom_m' => 1],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $answer
     */
    private function fakeGemini(array $answer): void
    {
        Http::fake([
            self::GEMINI_URL => Http::response([
                'candidates' => [['content' => ['parts' => [['text' => json_encode($answer)]]]]],
            ]),
        ]);
    }
}
