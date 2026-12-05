<?php

namespace App\Services\Gateways;

class PaystackException extends \RuntimeException
{
    public function __construct(string $message, public readonly ?int $httpStatus = null)
    {
        parent::__construct($message);
    }
}
