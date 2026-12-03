<?php

namespace App\Services\AffiliateConversions;

class ClickConversionUploadResult
{
    public function __construct(
        public readonly bool $ok,
        public readonly ?string $requestId = null,
        public readonly ?string $error = null,
        public readonly bool $transient = false,
        public readonly bool $flagged = false,
        public readonly ?string $flagReason = null,
    ) {}

    public static function success(?string $requestId = null): self
    {
        return new self(ok: true, requestId: $requestId);
    }

    public static function failure(string $error, bool $transient = false): self
    {
        return new self(ok: false, error: $error, transient: $transient);
    }

    public static function flagged(string $reason, ?string $requestId = null): self
    {
        return new self(ok: true, requestId: $requestId, flagged: true, flagReason: $reason);
    }
}
