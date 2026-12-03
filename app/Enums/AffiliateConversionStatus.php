<?php

namespace App\Enums;

enum AffiliateConversionStatus: string
{
    case Received = 'received';
    case Uploaded = 'uploaded';
    case Failed = 'failed';
    case Skipped = 'skipped';
    case Refunded = 'refunded';
    case Chargeback = 'chargeback';
    case Flagged = 'flagged';

    public function label(): string
    {
        return match ($this) {
            self::Received => 'Received',
            self::Uploaded => 'Uploaded',
            self::Failed => 'Failed',
            self::Skipped => 'Skipped',
            self::Refunded => 'Refunded',
            self::Chargeback => 'Chargeback',
            self::Flagged => 'Flagged',
        };
    }
}
