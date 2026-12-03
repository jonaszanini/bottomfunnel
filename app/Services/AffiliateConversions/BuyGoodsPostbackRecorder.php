<?php

namespace App\Services\AffiliateConversions;

use App\Enums\AffiliateConversionStatus;
use App\Models\AffiliateConversion;
use App\Services\WatchingProducts\Fx\FrankfurterFx;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class BuyGoodsPostbackRecorder
{
    public function __construct(
        private readonly ClickIdMapper $clickIds,
        private readonly FrankfurterFx $fx,
        private readonly UploadAffiliateConversions $uploader,
    ) {}

    /**
     * @param  array<string, mixed>  $fields
     */
    public function record(array $fields, string $rawPayload): AffiliateConversion
    {
        $normalized = $this->flatten($fields);
        $transactionId = $this->first($normalized, ['order_id', 'orderid', 'txid', 'transaction_id', 'transactionid']);
        if ($transactionId === null || $transactionId === '') {
            $transactionId = 'missing-'.sha1($rawPayload !== '' ? $rawPayload : http_build_query($normalized));
        }

        $ids = $this->clickIds->fromPostback($normalized);
        $event = $this->eventType($normalized);
        $amount = $this->amount($normalized, $event);
        $currency = strtoupper((string) ($this->first($normalized, ['currency', 'currency_code', 'cy']) ?: 'USD'));
        if (strlen($currency) !== 3) {
            $currency = 'USD';
        }

        $timezone = (string) config('flowhub.conversions.timezone', 'America/Toronto');
        $conversionTime = $this->conversionTime($normalized, $timezone);
        $money = $this->convert($amount, $currency, $conversionTime);

        $payload = array_merge($normalized, [
            '_raw' => $rawPayload,
        ]);

        Log::info('BuyGoods postback received', [
            'transaction_id' => $transactionId,
            'event' => $event,
            'payload' => $normalized,
        ]);

        $conversion = DB::transaction(function () use ($transactionId, $ids, $event, $amount, $currency, $money, $conversionTime, $timezone, $payload, $normalized) {
            $existing = AffiliateConversion::query()
                ->where('network', 'buygoods')
                ->where('transaction_id', $transactionId)
                ->lockForUpdate()
                ->first();

            $wasUploaded = $existing?->uploaded_at !== null;
            $status = $this->initialStatus($event, $ids, $wasUploaded, $existing);

            $attributes = [
                'network' => 'buygoods',
                'transaction_id' => $transactionId,
                'offer' => $this->first($normalized, ['product', 'product_codename', 'offer', 'offer_id']),
                'gclid' => $ids['gclid'] ?? $existing?->gclid,
                'gbraid' => $ids['gbraid'] ?? $existing?->gbraid,
                'wbraid' => $ids['wbraid'] ?? $existing?->wbraid,
                'amount' => $amount,
                'currency' => $currency,
                'amount_cad' => $money['cad'],
                'fx_rate' => $money['rate'],
                'status' => $status,
                'transaction_type' => $event,
                'last_error' => $this->lastError($status, $ids, $money['error'], $transactionId, $wasUploaded),
                'conversion_time' => $existing?->conversion_time ?? $conversionTime,
                'conversion_timezone' => $existing?->conversion_timezone ?? $timezone,
                'raw_payload' => $payload,
            ];

            if ($existing && $event === 'purchase' && ! in_array($existing->transaction_type, ['refund', 'chargeback'], true)) {
                $existing->fill([
                    'raw_payload' => $payload,
                    'gclid' => $attributes['gclid'],
                    'gbraid' => $attributes['gbraid'],
                    'wbraid' => $attributes['wbraid'],
                ])->save();

                return $existing->fresh();
            }

            $conversion = $existing ?? new AffiliateConversion;
            $conversion->fill($attributes)->save();

            return $conversion->fresh();
        });

        if ($this->shouldAttemptUpload($conversion)) {
            dispatch(function () use ($conversion) {
                $this->uploader->uploadById($conversion->id, true);
            })->afterResponse();
        }

        return $conversion;
    }

    private function shouldAttemptUpload(AffiliateConversion $conversion): bool
    {
        if ($conversion->isNegative() || $conversion->status === AffiliateConversionStatus::Skipped) {
            return false;
        }

        return in_array($conversion->status, [
            AffiliateConversionStatus::Received,
            AffiliateConversionStatus::Failed,
        ], true);
    }

    /**
     * @param  array{gclid: ?string, gbraid: ?string, wbraid: ?string}  $ids
     */
    private function initialStatus(string $event, array $ids, bool $wasUploaded, ?AffiliateConversion $existing): AffiliateConversionStatus
    {
        $hasClickId = filled($ids['gclid'] ?? null) || filled($ids['gbraid'] ?? null) || filled($ids['wbraid'] ?? null)
            || ($existing?->hasClickId() ?? false);

        if (! $hasClickId) {
            return AffiliateConversionStatus::Skipped;
        }

        if ($event === 'refund' || $event === 'chargeback') {
            if ($wasUploaded) {
                return AffiliateConversionStatus::Flagged;
            }

            return $event === 'chargeback'
                ? AffiliateConversionStatus::Chargeback
                : AffiliateConversionStatus::Refunded;
        }

        return AffiliateConversionStatus::Received;
    }

    /**
     * @param  array{gclid: ?string, gbraid: ?string, wbraid: ?string}  $ids
     */
    private function lastError(
        AffiliateConversionStatus $status,
        array $ids,
        ?string $fxError,
        string $transactionId,
        bool $wasUploaded,
    ): ?string {
        if (str_starts_with($transactionId, 'missing-')) {
            return 'Order id was not in the payload.';
        }
        if ($fxError !== null) {
            return $fxError;
        }
        if ($status === AffiliateConversionStatus::Skipped) {
            return 'No gclid, gbraid, or wbraid on this postback.';
        }
        if ($status === AffiliateConversionStatus::Flagged && $wasUploaded) {
            return AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE;
        }
        if (in_array($status, [AffiliateConversionStatus::Refunded, AffiliateConversionStatus::Chargeback], true) && ! $wasUploaded) {
            return AffiliateConversion::NEGATIVE_NEVER_UPLOADED_NOTE;
        }

        return null;
    }

    /**
     * @param  array<string, string>  $fields
     */
    private function eventType(array $fields): string
    {
        $event = strtolower((string) ($this->first($fields, ['type', 'event', 'transaction_type', 'transactiontype', 'txn_type', 'status']) ?: 'purchase'));
        if (str_contains($event, 'charge') || $event === 'cgbk' || $event === 'chargeback') {
            return 'chargeback';
        }
        if (str_contains($event, 'refund') || $event === 'rfnd' || $event === 'refund') {
            return 'refund';
        }
        if (str_contains($event, 'upsell') || strtolower((string) ($fields['conv_type'] ?? '')) === 'upsell') {
            return 'upsell';
        }

        return 'purchase';
    }

    /**
     * @param  array<string, string>  $fields
     */
    private function amount(array $fields, string $event): float
    {
        if (in_array($event, ['refund', 'chargeback'], true)) {
            $raw = $this->first($fields, ['amount', 'commission_amount', 'payout', 'commission']);

            return is_numeric($raw) ? abs((float) $raw) : 0.0;
        }

        $raw = $this->first($fields, [
            'amount', 'commission_amount', 'payout', 'commission', 'earnings',
        ]);

        return is_numeric($raw) ? (float) $raw : 0.0;
    }

    /**
     * @param  array<string, string>  $fields
     */
    private function conversionTime(array $fields, string $timezone): Carbon
    {
        $raw = $this->first($fields, ['timestamp', 'datetime', 'conversion_time', 'date', 'time']);
        if ($raw === null) {
            return now($timezone);
        }

        try {
            return Carbon::parse($raw, $timezone);
        } catch (Throwable) {
            return now($timezone);
        }
    }

    /**
     * @return array{cad: string, rate: string, error: ?string}
     */
    private function convert(float $amount, string $currency, Carbon $on): array
    {
        try {
            $rate = $this->fx->rateOnDate($currency, 'CAD', $on);
            $cad = round($amount * $rate, 2);

            return [
                'cad' => number_format($cad, 2, '.', ''),
                'rate' => number_format($rate, 8, '.', ''),
                'error' => null,
            ];
        } catch (Throwable $exception) {
            return [
                'cad' => '0.00',
                'rate' => '0.00000000',
                'error' => $exception->getMessage(),
            ];
        }
    }

    /**
     * @param  array<string, mixed>  $source
     * @return array<string, string>
     */
    private function flatten(array $source): array
    {
        $flat = [];
        foreach ($source as $key => $value) {
            if (is_array($value)) {
                foreach ($this->flatten($value) as $childKey => $child) {
                    $flat[strtolower((string) $key.'.'.$childKey)] = $child;
                    $flat[strtolower((string) $childKey)] = $child;
                }

                continue;
            }
            if (is_scalar($value) || $value === null) {
                $flat[strtolower((string) $key)] = trim((string) $value);
            }
        }

        return $flat;
    }

    /**
     * @param  array<string, string>  $fields
     * @param  list<string>  $keys
     */
    private function first(array $fields, array $keys): ?string
    {
        foreach ($keys as $key) {
            if (isset($fields[$key]) && $fields[$key] !== '') {
                return $fields[$key];
            }
        }

        return null;
    }
}
