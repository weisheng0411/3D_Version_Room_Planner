<?php

use App\Support\RoomPhotoDrafts;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('room-photos:prune', function () {
    $this->info('Deleted '.RoomPhotoDrafts::prune().' expired room photo drafts.');
})->purpose('Delete photos of room drafts that expired before they were used');

Schedule::command('room-photos:prune')->hourly();
