<?php

namespace App\Services\AffiliateConversions;

use App\Models\AffiliateConversion;
use App\Services\Google\GoogleAdsClient;
use App\Services\Google\GoogleRequestException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GoogleAdsClickConversionUploader implements ClickConversionUploader
{
    public function __construct(
        private readonly GoogleAdsClient $googleAds,
        private readonly GoogleAdsAccountResolver $accounts,
    ) {}

    public function upload(AffiliateConversion $conversion): ClickConversionUploadResult
    {
        return $this->sendConversions([
            $this->clickConversion($conversion, (float) $conversion->amount_cad),
        ]);
    }

    public function supportsRetraction(): bool
    {
        return true;
    }

    public function retract(AffiliateConversion $conversion): ClickConversionUploadResult
    {
        return $this->sendAdjustments([[
            'adjustmentType' => 'RETRACTION',
            'conversionAction' => $this->accounts->conversionActionResource(),
            'adjustmentDateTime' => $conversion->googleAdsDateTime(),
            'orderId' => $conversion->transaction_id,
        ]]);
    }

    /**
     * @param  list<array<string, mixed>>  $conversions
     */
    private function sendConversions(array $conversions): ClickConversionUploadResult
    {
        $customerId = $this->accounts->customerId();
        $path = '/customers/'.$customerId.':uploadClickConversions';

        return $this->post($path, [
            'partialFailure' => true,
            'conversions' => $conversions,
        ]);
    }

    /**
     * @param  list<array<string, mixed>>  $adjustments
     */
    private function sendAdjustments(array $adjustments): ClickConversionUploadResult
    {
        $customerId = $this->accounts->customerId();
        $path = '/customers/'.$customerId.':uploadConversionAdjustments';

        return $this->post($path, [
            'partialFailure' => true,
            'conversionAdjustments' => $adjustments,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function clickConversion(AffiliateConversion $conversion, float $value): array
    {
        $payload = [
            'conversionAction' => $this->accounts->conversionActionResource(),
            'conversionDateTime' => $conversion->googleAdsDateTime(),
            'conversionValue' => $value,
            'currencyCode' => 'CAD',
            'orderId' => $conversion->transaction_id,
        ];

        if (filled($conversion->gclid)) {
            $payload['gclid'] = $conversion->gclid;
        }
        if (filled($conversion->gbraid)) {
            $payload['gbraid'] = $conversion->gbraid;
        }
        if (filled($conversion->wbraid)) {
            $payload['wbraid'] = $conversion->wbraid;
        }

        return $payload;
    }

    /**
     * @param  array<string, mixed>  $body
     */
    private function post(string $path, array $body): ClickConversionUploadResult
    {
        try {
            $account = $this->accounts->account();
            $token = $this->googleAds->accessToken($account);
        } catch (GoogleRequestException $exception) {
            return ClickConversionUploadResult::failure($exception->getMessage(), $exception->transient);
        } catch (RuntimeException $exception) {
            return ClickConversionUploadResult::failure($exception->getMessage());
        }

        $version = (string) config('flowhub.google_ads.version', 'v26');
        $headers = [
            'Authorization' => 'Bearer '.$token,
            'developer-token' => (string) config('flowhub.google_ads.developer_token'),
        ];
        $login = $this->googleAds->digits((string) $account->login_customer_id);
        if ($login !== '') {
            $headers['login-customer-id'] = $login;
        }

        $response = Http::withHeaders($headers)
            ->connectTimeout(3)
            ->timeout(20)
            ->acceptJson()
            ->post('https://googleads.googleapis.com/'.$version.$path, $body);

        return $this->resultFromResponse($response);
    }

    private function resultFromResponse(Response $response): ClickConversionUploadResult
    {
        if ($response->failed()) {
            $message = $response->json('error.message') ?: $response->body() ?: 'Google Ads conversion upload failed.';

            return ClickConversionUploadResult::failure(
                'Google Ads: '.$message,
                in_array($response->status(), [429, 500, 502, 503, 504], true),
            );
        }

        $partial = $response->json('partialFailureError');
        if (is_array($partial) && ($partial['message'] ?? '') !== '') {
            return ClickConversionUploadResult::failure(
                'Google Ads partial failure: '.(string) $partial['message'],
                false,
            );
        }

        $requestId = $response->json('jobId') ?? $response->json('requestId');

        return ClickConversionUploadResult::success(
            is_scalar($requestId) ? (string) $requestId : 'accepted',
        );
    }
}
