<?php

return [
    'base_url' => env('MODLY_BASE_URL', 'http://127.0.0.1:8765'),
    'default_model' => env('MODLY_DEFAULT_MODEL', 'hunyuan3d-mini/generate'),
    'remesh' => env('MODLY_REMESH', 'quad'),
    'texture_resolution' => (int) env('MODLY_TEXTURE_RESOLUTION', 1024),
    'enable_texture' => (bool) env('MODLY_ENABLE_TEXTURE', true),
    'timeout' => (int) env('MODLY_TIMEOUT', 300),
];
