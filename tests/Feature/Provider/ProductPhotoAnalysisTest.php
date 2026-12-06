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

    public function test_customers_cannot_have_product_photos_read(): void
    {
        Http::preventStrayRequests();

        $this->actingAs(User::factory()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertForbidden();
    }

    public function test_the_ai_drafts_the_listing_from_the_photo(): void
    {
        $this->fakeGemini($this->reading());

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertOk()
            ->assertExactJson(['details' => [
                'name' => 'Oak armchair',
                'category' => 'chair',
                'description' => 'A solid oak armchair with a cream linen seat cushion.',
                'length_m' => 0.72,
                'width_m' => 0.8,
                'height_m' => 0.86,
            ]]);

        Http::assertSent(fn (Request $request) => $request['contents'][0]['parts'][0]['inline_data']['mime_type'] === 'image/jpeg');
    }

    public function test_unknown_types_and_impossible_sizes_are_kept_in_range(): void
    {
        $this->fakeGemini([...$this->reading(), 'category' => 'spaceship', 'length_m' => 40, 'height_m' => -1, 'width_m' => 'big']);

        $this->actingAs(User::factory()->provider()->create())
            ->postJson(route('provider.product-photo-analyses.store'), $this->upload())
            ->assertOk()
            ->assertJsonPath('details.category', 'decor')
            ->assertJsonPath('details.length_m', 5)
            ->assertJsonPath('details.width_m', 0.6)
            ->assertJsonPath('details.height_m', 0.05);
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
            'name' => 'Oak armchair',
            'category' => 'chair',
            'description' => 'A solid oak armchair with a cream linen seat cushion.',
            'length_m' => 0.72,
            'width_m' => 0.8,
            'height_m' => 0.857,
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
