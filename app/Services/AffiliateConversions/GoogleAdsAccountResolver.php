<?php

namespace App\Services\AffiliateConversions;

use App\Models\GoogleAdsAccount;
use App\Services\Google\GoogleAdsClient;
use RuntimeException;

class GoogleAdsAccountResolver
{
    public function __construct(private readonly GoogleAdsClient $googleAds) {}

    public function account(): GoogleAdsAccount
    {
        $customerId = $this->googleAds->digits((string) config('flowhub.conversions.customer_id', '8124855766'));

        $account = null;
        if ($customerId !== '') {
            $account = GoogleAdsAccount::query()->where('customer_id', $customerId)->first();
        }

        $account ??= GoogleAdsAccount::getDefault();

        if (! $account) {
            throw new RuntimeException('No linked Google Ads account is available to upload conversions.');
        }

        return $account;
    }

    public function customerId(): string
    {
        $configured = $this->googleAds->digits((string) config('flowhub.conversions.customer_id', '8124855766'));

        return $configured !== '' ? $configured : $this->googleAds->digits($this->account()->customer_id);
    }

    public function conversionActionId(): string
    {
        $configured = trim((string) config('flowhub.conversions.conversion_action_id', '7927525361'));
        if ($configured !== '') {
            return $this->googleAds->digits($configured);
        }

        $resource = trim((string) config('flowhub.conversions.conversion_action', ''));
        if ($resource !== '') {
            $digits = $this->googleAds->digits($resource);

            return $digits !== '' ? $digits : '7927525361';
        }

        return '7927525361';
    }

    public function conversionActionResource(): string
    {
        $configured = trim((string) config('flowhub.conversions.conversion_action', ''));
        if ($configured !== '') {
            return $configured;
        }

        return 'customers/'.$this->customerId().'/conversionActions/'.$this->conversionActionId();
    }
}
