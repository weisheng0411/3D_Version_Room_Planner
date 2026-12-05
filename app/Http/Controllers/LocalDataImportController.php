<?php

namespace App\Http\Controllers;

use App\Support\PublicMedia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class LocalDataImportController
{
    public function __invoke(Request $request, PublicMedia $media): JsonResponse
    {
        $hash = Cache::get('local-data-import-token');
        abort_unless(is_string($hash) && hash_equals($hash, hash('sha256', (string) $request->bearerToken())), 404);

        return Cache::lock('local-data-import', 120)->block(3, function () use ($request, $media) {
            abort_unless(Cache::has('local-data-import-token'), 404);
            $payload = json_decode(gzdecode($request->getContent()), true, flags: JSON_THROW_ON_ERROR);

            $counts = DB::transaction(function () use ($payload, $media) {
                $ids = [];
                foreach ($payload['users'] as $user) {
                    $old = $user['id'];
                    unset($user['id'], $user['remember_token']);
                    $existing = DB::table('users')->where('email', $user['email'])->first();
                    abort_if($existing && $existing->role !== $user['role'], 409, 'An existing account has a different role.');
                    $ids['users'][$old] = $existing->id ?? DB::table('users')->insertGetId($user);
                }

                foreach (['products' => ['provider_id', 'products', ['model_path']], 'design_projects' => ['customer_id', 'projects', ['room_model_path', 'thumbnail_path']]] as $table => [$owner, $directory, $paths]) {
                    foreach ($payload[$table] as $row) {
                        $old = $row['id'];
                        unset($row['id']);
                        $row[$owner] = $ids['users'][$row[$owner]];
                        $new = $ids[$table][$old] = DB::table($table)->insertGetId($row);
                        $prefix = "$directory/$old/";
                        foreach ($payload['files'] as $path => $encoded) {
                            if (str_starts_with($path, $prefix)) {
                                $media->put("$directory/$new/".substr($path, strlen($prefix)), base64_decode($encoded, true));
                            }
                        }
                        $updates = [];
                        foreach ($paths as $column) {
                            if ($row[$column] !== null) {
                                abort_unless(str_starts_with($row[$column], $prefix) && isset($payload['files'][$row[$column]]), 422, 'Referenced media is missing.');
                                $updates[$column] = "$directory/$new/".substr($row[$column], strlen($prefix));
                            }
                        }
                        if ($updates !== []) {
                            DB::table($table)->where('id', $new)->update($updates);
                        }
                    }
                }

                foreach ($payload['project_items'] as $item) {
                    unset($item['id']);
                    $item['project_id'] = $ids['design_projects'][$item['project_id']];
                    $item['product_id'] = $ids['products'][$item['product_id']];
                    DB::table('project_items')->insert($item);
                }

                return array_map('count', $payload);
            });

            Cache::forget('local-data-import-token');

            return response()->json($counts);
        });
    }
}
