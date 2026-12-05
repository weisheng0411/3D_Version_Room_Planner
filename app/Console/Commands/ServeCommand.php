<?php

namespace App\Console\Commands;

use Illuminate\Foundation\Console\ServeCommand as BaseServeCommand;
use Symfony\Component\Console\Attribute\AsCommand;

/**
 * `php artisan serve`, started with PHP upload limits large enough for the
 * original 3D models providers and customers upload. PHP's defaults (2 MB a
 * file, 8 MB a request) reject most .glb files before Laravel sees them.
 */
#[AsCommand(name: 'serve')]
class ServeCommand extends BaseServeCommand
{
    /**
     * The largest upload the development server accepts, file and request alike.
     */
    public const string UPLOAD_LIMIT = '512M';

    /**
     * @return list<string>
     */
    protected function serverCommand(): array
    {
        [$php, $serveFlag, $address, $router] = parent::serverCommand();

        return [
            $php,
            '-d', 'upload_max_filesize='.self::UPLOAD_LIMIT,
            '-d', 'post_max_size='.self::UPLOAD_LIMIT,
            $serveFlag,
            $address,
            $router,
        ];
    }
}
