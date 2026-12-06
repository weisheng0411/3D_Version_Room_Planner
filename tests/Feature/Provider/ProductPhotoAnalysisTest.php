<?php

namespace Tests\Feature\Provider;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ProductPhotoAnalysisTest extends TestCase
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

    public function test_customers_cannot_make_product_models_from_photos(): void
    {
        Http::preventStrayRequests();

        $this->actingAs(User::factory()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertForbidden();
    }

    public function test_the_ai_reads_the_photo_as_parts_of_a_3d_model(): void
    {
        $this->fakeGemini($this->reading());

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertOk()
            ->assertExactJson(['parts' => [
                ['shape' => 'box', 'x' => 0, 'y' => 0.42, 'z' => 0, 'width' => 0.6, 'height' => 0.08, 'depth' => 0.55, 'colour' => '#c8b89c'],
                ['shape' => 'cylinder', 'x' => -0.26, 'y' => 0, 'z' => 0.23, 'width' => 0.04, 'height' => 0.42, 'depth' => 0.04, 'colour' => '#7a5232'],
            ]]);

        Http::assertSent(fn (Request $request) => $request['contents'][0]['parts'][0]['inline_data']['mime_type'] === 'image/jpeg');
    }

    public function test_odd_parts_are_kept_in_range(): void
    {
        $this->fakeGemini(['is_furniture' => true, 'parts' => [
            ['shape' => 'pyramid', 'x' => 40, 'y' => -2, 'z' => 'front', 'width' => 0, 'height' => 9, 'depth' => 0.5, 'colour' => 'brown'],
            'not a part',
        ]]);

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertOk()
            ->assertExactJson(['parts' => [
                ['shape' => 'box', 'x' => 5, 'y' => 0, 'z' => 0, 'width' => 0.005, 'height' => 5, 'depth' => 0.5, 'colour' => '#8a7a68'],
            ]]);
    }

    public function test_a_reading_with_no_parts_asks_for_a_clearer_photo(): void
    {
        $this->fakeGemini(['is_furniture' => true, 'parts' => []]);

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['image' => 'The AI could not make out the shape of this piece.']);
    }

    public function test_a_photo_that_is_not_furniture_is_turned_away(): void
    {
        $this->fakeGemini([...$this->reading(), 'is_furniture' => false]);

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['image' => 'This does not look like a piece of furniture.']);
    }

    public function test_a_busy_ai_service_is_reported_on_the_photo(): void
    {
        Http::fake([self::GEMINI_URL => Http::response([], 429)]);

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['image' => 'The AI service is busy']);
    }

    public function test_the_photo_must_be_an_image(): void
    {
        Http::preventStrayRequests();

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.product-photo-analyses.store'), ['image' => UploadedFile::fake()->create('chair.pdf', 10, 'application/pdf')])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('image');
    }

    /**
     * @return array{image: UploadedFile}
     */
    private function upload(): array
    {
        return ['image' => UploadedFile::fake()->image('armchair.jpg', 640, 480)];
    }

    /**
     * @return array<string, mixed>
     */
    private function reading(): array
    {
        return [
            'is_furniture' => true,
            'parts' => [
                ['shape' => 'box', 'x' => 0, 'y' => 0.42, 'z' => 0, 'width' => 0.6, 'height' => 0.08, 'depth' => 0.55, 'colour' => '#C8B89C'],
                ['shape' => 'cylinder', 'x' => -0.26, 'y' => 0, 'z' => 0.23, 'width' => 0.04, 'height' => 0.42, 'depth' => 0.04, 'colour' => '#7a5232'],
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
