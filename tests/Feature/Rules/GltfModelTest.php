<?php

namespace Tests\Feature\Rules;

use App\Rules\GltfModel;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Validator;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\CreatesModelUploads;
use Tests\TestCase;

class GltfModelTest extends TestCase
{
    use CreatesModelUploads;

    public function test_a_binary_gltf_2_model_passes(): void
    {
        $this->assertTrue($this->passes($this->glbUpload()));
    }

    public function test_a_gltf_file_with_embedded_data_passes(): void
    {
        $this->assertTrue($this->passes($this->gltfUpload()));
    }

    /**
     * @return array<string, array{0: callable(self): UploadedFile, 1: string}>
     */
    public static function invalidModels(): array
    {
        return [
            'renamed text file' => [
                fn (self $test) => UploadedFile::fake()->createWithContent('chair.glb', 'not a model at all'),
                'This file is not a real .glb model.',
            ],
            'glTF 1.0 binary' => [
                fn (self $test) => $test->glbUpload(version: 1),
                'Only glTF 2.0 models are supported. Please re-export as glTF 2.0.',
            ],
            'truncated binary' => [
                fn (self $test) => $test->glbUpload(declaredLength: 4096),
                'This .glb file is incomplete. Please export it again.',
            ],
            'empty binary' => [
                fn (self $test) => UploadedFile::fake()->createWithContent('chair.glb', 'glTF'),
                'This .glb file is empty or damaged.',
            ],
            'gltf that is not json' => [
                fn (self $test) => UploadedFile::fake()->createWithContent('lamp.gltf', '<html>'),
                'This .gltf file is not valid glTF JSON.',
            ],
            'glTF 1.0 json' => [
                fn (self $test) => $test->gltfUpload(version: '1.0'),
                'Only glTF 2.0 models are supported. Please re-export as glTF 2.0.',
            ],
            'gltf linking a separate bin file' => [
                fn (self $test) => $test->gltfUpload(bufferUri: 'lamp.bin'),
                'This .gltf file links to separate files (lamp.bin). Export as a single .glb instead.',
            ],
            'other extension' => [
                fn (self $test) => UploadedFile::fake()->createWithContent('chair.obj', 'v 0 0 0'),
                'The 3D model must be a .glb or .gltf file.',
            ],
        ];
    }

    /**
     * @param  callable(self): UploadedFile  $makeFile
     */
    #[DataProvider('invalidModels')]
    public function test_invalid_models_fail_with_a_clear_reason(callable $makeFile, string $message): void
    {
        $validator = Validator::make(['model' => $makeFile($this)], ['model' => [new GltfModel]]);

        $this->assertSame([$message], $validator->errors()->get('model'));
    }

    private function passes(UploadedFile $file): bool
    {
        return Validator::make(['model' => $file], ['model' => [new GltfModel]])->passes();
    }
}
