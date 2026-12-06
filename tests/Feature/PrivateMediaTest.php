<?php

namespace Tests\Feature;

use App\Models\DesignProject;
use App\Models\User;
use App\Support\PublicMedia;
use App\Support\RoomPhotoDrafts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class PrivateMediaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Storage::fake('local');
    }

    #[TestWith(['room.glb', 'model/gltf-binary'])]
    #[TestWith(['room-photo.jpg', 'image/jpeg'])]
    #[TestWith(['thumbnail.png', 'image/png'])]
    public function test_the_owner_can_open_their_project_files(string $file, string $type): void
    {
        $project = DesignProject::factory()->create();
        $path = $project->filesDirectory().'/'.$file;
        Storage::disk('local')->put($path, 'contents');

        $response = $this->actingAs($project->customer)->get(route('private-media', ['path' => $path]));

        $response->assertOk()->assertHeader('Content-Type', $type);
        $this->assertSame('contents', $response->streamedContent());
        Storage::disk('public')->assertMissing($path);
    }

    public function test_another_customer_cannot_open_someone_elses_project_files(): void
    {
        $project = DesignProject::factory()->create();
        $path = $project->filesDirectory().'/room.glb';
        Storage::disk('local')->put($path, 'contents');

        $this->actingAs(User::factory()->create())
            ->get(route('private-media', ['path' => $path]))
            ->assertNotFound();
    }

    public function test_guests_are_sent_to_log_in(): void
    {
        $project = DesignProject::factory()->create();
        $path = $project->filesDirectory().'/room.glb';
        Storage::disk('local')->put($path, 'contents');

        $this->get(route('private-media', ['path' => $path]))->assertRedirect(route('login'));
    }

    public function test_only_the_customer_who_uploaded_a_room_photo_can_open_it(): void
    {
        $customer = User::factory()->create();
        $path = RoomPhotoDrafts::FOLDER.'/draft-1.jpg';
        Storage::disk('local')->put($path, 'photo');
        RoomPhotoDrafts::put('draft-1', [
            'customer_id' => $customer->id,
            'name' => 'Bedroom',
            'budget_range' => null,
            'photo_path' => $path,
            'analysis' => [],
        ]);

        $this->actingAs($customer)->get(route('private-media', ['path' => $path]))->assertOk();
        $this->actingAs(User::factory()->create())->get(route('private-media', ['path' => $path]))->assertNotFound();
    }

    #[TestWith(['products/1/chair.glb'])]
    #[TestWith(['projects/../products/1/chair.glb'])]
    public function test_files_outside_the_private_folders_are_not_served(string $path): void
    {
        $this->actingAs(User::factory()->create())
            ->get(route('private-media', ['path' => $path]))
            ->assertNotFound();
    }

    public function test_the_public_media_route_never_serves_a_customers_files(): void
    {
        $this->app['env'] = 'production';
        $project = DesignProject::factory()->create();
        $path = $project->filesDirectory().'/room.glb';
        app(PublicMedia::class)->put($path, 'contents');

        $this->get(route('public-media', ['path' => $path]))->assertNotFound();
        $this->actingAs($project->customer)->get(route('private-media', ['path' => $path]))->assertOk();
    }

    public function test_photos_of_expired_drafts_are_deleted(): void
    {
        $kept = RoomPhotoDrafts::FOLDER.'/live.jpg';
        $expired = RoomPhotoDrafts::FOLDER.'/expired.jpg';
        Storage::disk('local')->put($kept, 'photo');
        Storage::disk('local')->put($expired, 'photo');
        RoomPhotoDrafts::put('live', [
            'customer_id' => User::factory()->create()->id,
            'name' => 'Bedroom',
            'budget_range' => null,
            'photo_path' => $kept,
            'analysis' => [],
        ]);

        $this->artisan('room-photos:prune')->assertSuccessful();

        Storage::disk('local')->assertExists($kept);
        Storage::disk('local')->assertMissing($expired);
    }
}
