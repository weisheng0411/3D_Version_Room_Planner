<?php

namespace Tests\Feature;

use App\Console\Commands\ServeCommand;
use Illuminate\Support\Facades\Artisan;
use ReflectionMethod;
use Symfony\Component\Console\Input\ArrayInput;
use Tests\TestCase;

class ServeCommandTest extends TestCase
{
    public function test_the_development_server_accepts_large_model_uploads(): void
    {
        $command = Artisan::all()['serve'];
        $this->assertInstanceOf(ServeCommand::class, $command);

        $command->setLaravel($this->app);
        $command->setInput(new ArrayInput([], $command->getDefinition()));
        $arguments = (new ReflectionMethod($command, 'serverCommand'))->invoke($command);

        $this->assertContains('upload_max_filesize='.ServeCommand::UPLOAD_LIMIT, $arguments);
        $this->assertContains('post_max_size='.ServeCommand::UPLOAD_LIMIT, $arguments);
        $this->assertContains('-S', $arguments);
    }
}
