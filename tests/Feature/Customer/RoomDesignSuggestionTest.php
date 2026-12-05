<?php

namespace Tests\Feature\Customer;

use App\Enums\ProductCategory;
use App\Models\DesignProject;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class RoomDesignSuggestionTest extends TestCase
{
    use RefreshDatabase;

    private const GEMINI_URL = 'generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent';

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'gemini-test',
        ]);
    }

    public function test_suggestions_are_checked_against_the_catalogue_laid_out_and_priced_from_the_database(): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();
        $desk = Product::factory()->published()->sized(1.2, 0.6, 0.75)->create(['price' => 300, 'category' => ProductCategory::Desk]);
        $chair = Product::factory()->published()->secondHand()->sized(0.5, 0.5, 0.9)->create(['price' => 80, 'category' => ProductCategory::Chair]);
        $bed = Product::factory()->published()->sized(2.0, 1.6, 0.5)->create(['price' => 600, 'category' => ProductCategory::Bed]);
        $draft = Product::factory()->create(['name' => 'Unlisted lamp']);
        $this->fakeGemini([
            'options' => [
                [
                    'title' => 'Study nook',
                    'concept' => 'A quiet desk by the window.',
                    'zones' => ['Study corner'],
                    'tips' => ['Add a warm lamp.'],
                    'items' => [
                        ['product_id' => $desk->id, 'spot' => 'back_wall', 'reason' => 'Fits the wall.'],
                        ['product_id' => $chair->id, 'spot' => 'with_desk', 'reason' => 'For the desk.'],
                        ['product_id' => $draft->id, 'spot' => 'corner', 'reason' => 'Light.'],
                    ],
                ],
                [
                    'title' => 'Too big',
                    'concept' => 'Cheapest.',
                    'zones' => [],
                    'tips' => [],
                    'items' => [
                        ['product_id' => $bed->id, 'spot' => 'any_wall', 'reason' => 'A second bed.'],
                    ],
                ],
            ],
            'missing_information' => ['No cream-coloured desk in the catalogue.'],
        ]);

        $response = $this->actingAs($project->customer)->postJson(
            route('customer.projects.design-suggestions', $project),
            $this->payload(['budget' => 'under_1000', 'room' => ['length' => 4.5, 'width' => 3.6, 'height' => 2.7], 'pieces' => [
                ['product_id' => $bed->id, 'x' => 0, 'z' => 0, 'rotation' => 90, 'scale_x' => 1, 'scale_z' => 1],
            ]]),
        );

        $response->assertOk()
            ->assertJsonPath('missing_information', ['No cream-coloured desk in the catalogue.'])
            ->assertJsonPath('options.0.title', 'Study nook')
            ->assertJsonCount(2, 'options.0.items')
            ->assertJsonPath('options.0.items.0.product_id', $desk->id)
            ->assertJsonPath('options.0.items.0.price', 300)
            ->assertJsonPath('options.0.items.0.z', -1.5)
            ->assertJsonPath('options.0.items.0.rotation', 0)
            ->assertJsonPath('options.0.items.1.product_id', $chair->id)
            ->assertJsonPath('options.0.items.1.rotation', 180)
            ->assertJsonPath('options.0.cost', [
                'new_items' => 380,
                'existing_items' => 600,
                'total' => 980,
                'budget' => 1000,
                'budget_label' => 'Below RM1,000',
                'remaining' => 620,
                'is_over_budget' => false,
            ])
            ->assertJsonPath('options.0.warnings', [
                'The AI picked a product that is not in the catalogue, so it was left out.',
            ])
            ->assertJsonCount(0, 'options.1.items')
            ->assertJsonPath('options.1.warnings', [
                "There was no free floor space for {$bed->name} without blocking other furniture, so it was left out.",
            ]);

        $chairZ = $response->json('options.0.items.1.z');
        $this->assertGreaterThan(-1.5, $chairZ, 'The chair stands in front of the desk, not inside it.');
        $this->assertEqualsWithDelta(0.3 + 0.05 + 0.25, $chairZ + 1.5, 0.001);

        Http::assertSent(fn (Request $request) => $request->hasHeader('x-goog-api-key', 'test-key')
            && str_contains($request['contents'][0]['parts'][0]['text'], $desk->name)
            && ! str_contains($request['contents'][0]['parts'][0]['text'], 'Unlisted lamp'));
    }

    public function test_an_option_over_the_budget_band_is_flagged_whatever_the_ai_says(): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();
        $desk = Product::factory()->published()->sized(1.2, 0.6, 0.75)->create(['price' => 790.5, 'category' => ProductCategory::Desk]);
        $chair = Product::factory()->published()->sized(0.5, 0.5, 0.9)->create(['price' => 300, 'category' => ProductCategory::Chair]);
        $this->fakeGemini([
            'options' => [[
                'title' => 'Study',
                'concept' => 'Well within your budget.',
                'zones' => [],
                'tips' => [],
                'items' => [
                    ['product_id' => $desk->id, 'spot' => 'back_wall', 'reason' => ''],
                    ['product_id' => $chair->id, 'spot' => 'with_desk', 'reason' => ''],
                ],
            ]],
            'missing_information' => [],
        ]);

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload(['budget' => 'under_1000']))
            ->assertOk()
            ->assertJsonPath('options.0.cost.new_items', 1090.5)
            ->assertJsonPath('options.0.cost.is_over_budget', true)
            ->assertJsonPath('options.0.cost.remaining', -90.5)
            ->assertJsonPath('options.0.warnings', ['The new furniture is over your Below RM1,000 budget by RM 90.50, using the listed prices.']);
    }

    public function test_the_budget_band_leaves_out_pieces_dearer_than_the_whole_budget(): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();
        $sofa = Product::factory()->published()->create(['name' => 'Velvet sofa', 'price' => 1200]);
        $lamp = Product::factory()->published()->create(['name' => 'Brass lamp', 'price' => 999]);
        $this->fakeGemini([
            'options' => [[
                'title' => 'Lounge',
                'concept' => '',
                'zones' => [],
                'tips' => [],
                'items' => [['product_id' => $sofa->id, 'spot' => 'any_wall', 'reason' => '']],
            ]],
            'missing_information' => [],
        ]);

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload(['budget' => 'under_1000']))
            ->assertOk()
            ->assertJsonCount(0, 'options.0.items')
            ->assertJsonPath('options.0.warnings', ['The AI picked a product that is not in the catalogue, so it was left out.']);

        Http::assertSent(function (Request $request) use ($sofa, $lamp) {
            $catalogue = collect($this->sentRequest($request)['catalogue']);

            return $catalogue->contains('product_id', $lamp->id) && ! $catalogue->contains('product_id', $sofa->id);
        });
    }

    public function test_no_furniture_within_the_filters_is_reported_without_calling_the_ai(): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();
        Product::factory()->published()->create(['price' => 4000]);

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload(['budget' => 'under_1000']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'generation' => 'No published furniture with a 3D model matches this condition and budget yet. Try another condition or a higher budget.',
            ]);
    }

    public function test_a_condition_preference_limits_the_catalogue(): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();
        $chair = Product::factory()->published()->secondHand()->create();
        Product::factory()->published()->create();
        $this->fakeGemini([
            'options' => [[
                'title' => 'New only',
                'concept' => '',
                'zones' => [],
                'tips' => [],
                'items' => [['product_id' => $chair->id, 'spot' => 'corner', 'reason' => '']],
            ]],
            'missing_information' => [],
        ]);

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload(['condition' => 'new']))
            ->assertOk()
            ->assertJsonCount(0, 'options.0.items')
            ->assertJsonPath('options.0.warnings', ['The AI picked a product that is not in the catalogue, so it was left out.']);
    }

    #[TestWith([429])]
    #[TestWith([503])]
    public function test_a_busy_ai_service_returns_a_readable_error(int $status): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();
        Product::factory()->published()->create();
        Http::fake([self::GEMINI_URL => Http::response(['error' => ['code' => $status]], $status)]);

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload())
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'generation' => 'The AI service is busy or the free quota is used up. Please try again in a minute.',
            ]);
    }

    public function test_a_missing_api_key_is_reported_without_calling_the_ai(): void
    {
        Http::preventStrayRequests();
        config(['services.gemini.api_key' => null]);
        $project = DesignProject::factory()->create();
        Product::factory()->published()->create();

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload())
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'generation' => 'The AI assistant is not set up yet: add GEMINI_API_KEY to the .env file.',
            ]);
    }

    public function test_customers_cannot_ask_for_suggestions_for_someone_elses_project(): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();

        $this->actingAs(User::factory()->create())
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload())
            ->assertForbidden();
    }

    public function test_the_room_size_condition_colours_and_budget_are_required(): void
    {
        $project = DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['condition', 'colours', 'budget', 'room.length', 'room.width', 'room.height', 'pieces']);
    }

    public function test_only_the_offered_choices_are_accepted(): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload([
                'style' => 'gothic',
                'colours' => ['white', 'pastel'],
                'budget' => 'cheap',
            ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['style', 'colours.1', 'budget']);
    }

    public function test_no_preference_cannot_be_picked_with_a_colour(): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload([
                'colours' => ['white', 'no_preference'],
            ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['colours' => 'Choose colours or “No Preference”, not both.']);
    }

    #[TestWith([['natural_wood', 'beige'], ['Natural Wood', 'Beige']])]
    #[TestWith([['no_preference'], 'No preference'])]
    public function test_the_ai_is_told_the_style_colours_condition_and_budget(array $colours, array|string $sentColours): void
    {
        Http::preventStrayRequests();
        $project = DesignProject::factory()->create();
        Product::factory()->published()->create(['price' => 2000]);
        $this->fakeGemini(['options' => [], 'missing_information' => []]);

        $this->actingAs($project->customer)
            ->postJson(route('customer.projects.design-suggestions', $project), $this->payload([
                'style' => 'japandi',
                'colours' => $colours,
                'condition' => 'new',
                'budget' => '1000_3000',
            ]))
            ->assertOk();

        Http::assertSent(function (Request $request) use ($sentColours) {
            $sent = $this->sentRequest($request);

            return str_starts_with($sent['preferences']['style'], 'Japandi:')
                && $sent['preferences']['colours'] === $sentColours
                && $sent['preferences']['product_condition'] === 'new'
                && $sent['new_furniture_budget'] === ['label' => 'RM1,000–RM3,000', 'min_myr' => 1000, 'max_myr' => 3000];
        });
    }

    /**
     * The request data the AI was given.
     *
     * @return array<string, mixed>
     */
    private function sentRequest(Request $request): array
    {
        return json_decode(Str::after($request['contents'][0]['parts'][0]['text'], "\n"), true);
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

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function payload(array $overrides = []): array
    {
        return [
            'style' => 'modern',
            'colours' => ['no_preference'],
            'condition' => 'any',
            'budget' => 'no_limit',
            'room' => ['length' => 4.5, 'width' => 3.6, 'height' => 2.7],
            'pieces' => [],
            ...$overrides,
        ];
    }
}
