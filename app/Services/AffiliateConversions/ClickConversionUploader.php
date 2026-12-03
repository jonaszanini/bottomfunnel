<?php

namespace App\Services\AffiliateConversions;

use App\Models\AffiliateConversion;

interface ClickConversionUploader
{
    public function upload(AffiliateConversion $conversion): ClickConversionUploadResult;

    public function supportsRetraction(): bool;

    public function retract(AffiliateConversion $conversion): ClickConversionUploadResult;
}
