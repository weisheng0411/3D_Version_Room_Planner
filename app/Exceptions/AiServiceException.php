<?php

namespace App\Exceptions;

use Exception;

/**
 * The AI provider could not give a usable answer. The message is written
 * for the customer, so it can be shown as it is.
 */
class AiServiceException extends Exception
{
    /**
     * @param  bool  $retryable  Whether another model, or a later try, may still answer.
     */
    public function __construct(string $message, public readonly bool $retryable = false)
    {
        parent::__construct($message);
    }
}
