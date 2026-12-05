<?php

namespace Tests\Concerns;

use Illuminate\Http\UploadedFile;

trait CreatesModelUploads
{
    /**
     * A minimal binary glTF file. Pass a version or length to make a broken one.
     */
    protected function glbUpload(string $name = 'chair.glb', int $version = 2, ?int $declaredLength = null): UploadedFile
    {
        $json = str_pad('{"asset":{"version":"2.0"}}', 28, ' ');
        $chunk = pack('V', strlen($json)).'JSON'.$json;
        $length = $declaredLength ?? 12 + strlen($chunk);

        return UploadedFile::fake()->createWithContent($name, 'glTF'.pack('V', $version).pack('V', $length).$chunk);
    }

    /**
     * A glTF JSON file. Its buffer is embedded unless a separate file is named.
     */
    protected function gltfUpload(string $version = '2.0', string $bufferUri = 'data:application/octet-stream;base64,AAAA'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('lamp.gltf', (string) json_encode([
            'asset' => ['version' => $version],
            'buffers' => [['uri' => $bufferUri, 'byteLength' => 3]],
        ]));
    }

    /**
     * A valid .glb header on a sparse file of the given size, so size limits
     * can be tested without holding the bytes in memory.
     */
    protected function largeGlbUpload(int $bytes): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'glb');
        $handle = fopen($path, 'wb');
        fwrite($handle, 'glTF'.pack('V', 2).pack('V', $bytes));
        ftruncate($handle, $bytes);
        fclose($handle);

        return new UploadedFile($path, 'huge.glb', 'model/gltf-binary', null, true);
    }
}
