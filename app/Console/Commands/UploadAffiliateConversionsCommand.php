<?php

namespace App\Console\Commands;

use App\Services\AffiliateConversions\UploadAffiliateConversions;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('conversions:upload')]
#[Description('Upload pending BuyGoods affiliate conversions to Google Ads')]
class UploadAffiliateConversionsCommand extends Command
{
    public function handle(UploadAffiliateConversions $uploader): int
    {
        $uploaded = $uploader->uploadPending();
        $this->info('Uploaded '.$uploaded.' affiliate conversion(s).');

        return self::SUCCESS;
    }
}
