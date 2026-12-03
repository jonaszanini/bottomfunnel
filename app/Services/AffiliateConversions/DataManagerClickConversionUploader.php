<?php

namespace App\Services\AffiliateConversions;

use App\Models\AffiliateConversion;
use App\Services\Google\GoogleAdsClient;
use App\Services\Google\GoogleRequestException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class DataManagerClickConversionUploader implements ClickConversionUploader
{
    public function __construct(
        private readonly GoogleAdsClient $googleAds,
        private readonly GoogleAdsAccountResolver $accounts,
    ) {}

    public function upload(AffiliateConversion $conversion): ClickConversionUploadResult
    {
        return $this->ingest($conversion, (float) $conversion->amount_cad);
    }

    public function supportsRetraction(): bool
    {
        return false;
    }

    public function retract(AffiliateConversion $conversion): ClickConversionUploadResult
    {
        return ClickConversionUploadResult::flagged(AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE);
    }

    private function ingest(AffiliateConversion $conversion, float $value): ClickConversionUploadResult
    {
        try {
            $account = $this->accounts->account();
        } catch (RuntimeException $exception) {
            return ClickConversionUploadResult::failure($exception->getMessage());
        }

        $identifiers = array_filter([
            'gclid' => $conversion->gclid ?: null,
            'gbraid' => $conversion->gbraid ?: null,
            'wbraid' => $conversion->wbraid ?: null,
        ]);

        if ($identifiers === []) {
            return ClickConversionUploadResult::failure('This conversion has no gclid, gbraid, or wbraid, so Google cannot attribute it.');
        }

        $operatingAccountId = $this->accounts->customerId();
        $destination = [
            'operatingAccount' => [
                'accountType' => 'GOOGLE_ADS',
                'accountId' => $operatingAccountId,
            ],
            'productDestinationId' => $this->accounts->conversionActionId(),
        ];

        $login = $this->googleAds->digits((string) $account->login_customer_id);
        if ($login !== '' && $login !== $operatingAccountId) {
            $destination['loginAccount'] = [
                'accountType' => 'GOOGLE_ADS',
                'accountId' => $login,
            ];
        }

        $event = [
            'adIdentifiers' => $identifiers,
            'transactionId' => $conversion->transaction_id,
            'eventTimestamp' => $conversion->eventTimestamp(),
            'eventSource' => 'WEB',
            'currency' => 'CAD',
            'conversionValue' => $value,
        ];

        try {
            $token = $this->googleAds->accessToken($account);
        } catch (GoogleRequestException $exception) {
            return ClickConversionUploadResult::failure($exception->getMessage(), $exception->transient);
        }

        $response = Http::withToken($token)
            ->connectTimeout(3)
            ->timeout(20)
            ->acceptJson()
            ->post('https://datamanager.googleapis.com/v1/events:ingest', [
                'destinations' => [$destination],
                'events' => [$event],
            ]);

        if ($response->failed()) {
            $message = $response->json('error.message') ?: 'Data Manager ingest failed.';

            return ClickConversionUploadResult::failure(
                'Data Manager: '.$message,
                in_array($response->status(), [429, 500, 502, 503, 504], true),
            );
        }

        $requestId = $response->json('requestId');

        return ClickConversionUploadResult::success(
            is_string($requestId) && $requestId !== '' ? $requestId : 'accepted',
        );
    }
}
