<?php

namespace App\Jobs;

use App\Services\AffiliateConversions\UploadAffiliateConversions;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class UploadAffiliateConversionJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [60, 120, 300, 600, 900];

    public int $uniqueFor = 120;

    public function __construct(public int $affiliateConversionId) {}

    public function uniqueId(): string
    {
        return (string) $this->affiliateConversionId;
    }

    public function handle(UploadAffiliateConversions $uploader): void
    {
        $uploader->uploadById($this->affiliateConversionId, true);
    }
}
