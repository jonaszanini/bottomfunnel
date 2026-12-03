<?php

namespace App\Models;

use App\Enums\AffiliateConversionStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

class AffiliateConversion extends Model
{
    use HasFactory;

    public const MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE = 'Refund stored. Google Ads Data Manager cannot retract conversions, so Flow Hub did not send anything to Google. Adjust this conversion in Google Ads manually.';

    public const NEGATIVE_NEVER_UPLOADED_NOTE = 'Refund stored. The original conversion was never uploaded to Google Ads, so no Google-side adjustment is needed.';

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => 'received',
        'transaction_type' => 'purchase',
        'attempt_count' => 0,
        'currency' => 'USD',
        'conversion_timezone' => 'America/Toronto',
    ];

    protected $fillable = [
        'network',
        'transaction_id',
        'offer',
        'gclid',
        'gbraid',
        'wbraid',
        'amount',
        'currency',
        'amount_cad',
        'fx_rate',
        'status',
        'transaction_type',
        'attempt_count',
        'last_error',
        'conversion_time',
        'conversion_timezone',
        'raw_payload',
        'uploaded_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'amount_cad' => 'decimal:2',
            'fx_rate' => 'decimal:8',
            'status' => AffiliateConversionStatus::class,
            'attempt_count' => 'integer',
            'conversion_time' => 'datetime',
            'raw_payload' => 'array',
            'uploaded_at' => 'datetime',
        ];
    }

    public function hasClickId(): bool
    {
        return filled($this->gclid) || filled($this->gbraid) || filled($this->wbraid);
    }

    public function isNegative(): bool
    {
        return in_array($this->transaction_type, ['refund', 'chargeback'], true);
    }

    public function clickIdSummary(): string
    {
        if (filled($this->gclid)) {
            return 'gclid';
        }
        if (filled($this->gbraid)) {
            return 'gbraid';
        }
        if (filled($this->wbraid)) {
            return 'wbraid';
        }

        return 'none';
    }

    /**
     * Google Ads ConversionUploadService conversion_date_time format.
     */
    public function googleAdsDateTime(): string
    {
        return $this->timedConversion()->format('Y-m-d H:i:sP');
    }

    /**
     * Data Manager eventTimestamp (ISO-8601 with offset).
     */
    public function eventTimestamp(): string
    {
        return $this->timedConversion()->toIso8601String();
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopePendingUpload(Builder $query): Builder
    {
        return $query->whereIn('status', [
            AffiliateConversionStatus::Received,
            AffiliateConversionStatus::Failed,
        ]);
    }

    private function timedConversion(): Carbon
    {
        $timezone = $this->conversion_timezone ?: (string) config('flowhub.conversions.timezone', 'America/Toronto');
        $time = $this->conversion_time instanceof Carbon ? $this->conversion_time->copy() : now();

        return $time->timezone($timezone);
    }
}
