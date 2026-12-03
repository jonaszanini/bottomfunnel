<?php

namespace App\Http\Controllers;

use App\Enums\AffiliateConversionStatus;
use App\Models\AffiliateConversion;
use App\Models\GoogleAdsAccount;
use App\Services\AffiliateConversions\BuyGoodsPostbackUrl;
use App\Services\AffiliateConversions\GoogleAdsAccountResolver;
use App\Services\AffiliateConversions\UploadAffiliateConversions;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

class AffiliateConversionController extends Controller
{
    public function index(BuyGoodsPostbackUrl $postbackUrl, GoogleAdsAccountResolver $accounts): Response
    {
        $conversions = AffiliateConversion::query()
            ->orderByDesc('conversion_time')
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn (AffiliateConversion $conversion): array => [
                'id' => $conversion->id,
                'network' => $conversion->network,
                'transaction_id' => $conversion->transaction_id,
                'offer' => $conversion->offer,
                'status' => $conversion->status->value,
                'status_label' => $conversion->status->label(),
                'transaction_type' => $conversion->transaction_type,
                'amount' => $conversion->amount,
                'currency' => $conversion->currency,
                'amount_cad' => $conversion->amount_cad,
                'has_click_id' => $conversion->hasClickId(),
                'click_id_type' => $conversion->clickIdSummary(),
                'gclid' => $conversion->gclid,
                'gbraid' => $conversion->gbraid,
                'wbraid' => $conversion->wbraid,
                'last_error' => $conversion->last_error,
                'attempt_count' => $conversion->attempt_count,
                'conversion_time' => $conversion->conversion_time?->timezone($conversion->conversion_timezone ?: 'UTC')->toDateTimeString(),
                'uploaded_at' => $conversion->uploaded_at?->toDateTimeString(),
                'can_retry' => in_array($conversion->status->value, ['failed', 'received'], true)
                    && $conversion->hasClickId()
                    && ! $conversion->isNegative(),
            ]);

        return Inertia::render('Conversions/Index', [
            'conversions' => $conversions,
            'postback' => [
                'configured' => $postbackUrl->tokenIsConfigured(),
                'purchase_url' => $postbackUrl->purchase(),
                'refund_url' => $postbackUrl->refund(),
                'chargeback_url' => $postbackUrl->chargeback(),
            ],
            'oauth' => $this->oauthWarning($accounts),
        ]);
    }

    public function retry(AffiliateConversion $affiliateConversion, UploadAffiliateConversions $uploader): RedirectResponse
    {
        if (! $affiliateConversion->hasClickId()) {
            return back()->with('error', 'This sale has no gclid, gbraid, or wbraid, so Google cannot attribute it.');
        }

        if ($affiliateConversion->isNegative()) {
            return back()->with('error', AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE);
        }

        $affiliateConversion->update([
            'status' => AffiliateConversionStatus::Received,
        ]);

        $result = $uploader->uploadById($affiliateConversion->id, true);
        if ($result && in_array($result->status->value, ['uploaded', 'refunded', 'chargeback', 'flagged'], true) && $result->last_error === null) {
            return back()->with('success', 'Conversion uploaded to Google Ads.');
        }

        if ($result?->status->value === 'flagged') {
            return back()->with('warning', $result->last_error ?: 'Conversion was flagged after upload.');
        }

        return back()->with('error', $result?->last_error ?: 'Upload did not complete.');
    }

    /**
     * @return array{has_datamanager_scope: bool, needs_reconnect: bool, connect_url: string, message: ?string}
     */
    private function oauthWarning(GoogleAdsAccountResolver $accounts): array
    {
        $connectUrl = route('google.connect');

        try {
            $account = $accounts->account();
        } catch (RuntimeException) {
            $account = null;
        }

        if ($account instanceof GoogleAdsAccount && $account->hasDataManagerScope()) {
            return [
                'has_datamanager_scope' => true,
                'needs_reconnect' => false,
                'connect_url' => $connectUrl,
                'message' => null,
            ];
        }

        $message = $account
            ? 'This Google Ads login does not include the Data Manager scope, so click conversions will fail to upload. Reconnect Google Ads and approve Data Manager access.'
            : 'Link a Google Ads account and approve Data Manager access so conversions can be uploaded.';

        return [
            'has_datamanager_scope' => false,
            'needs_reconnect' => true,
            'connect_url' => $connectUrl,
            'message' => $message,
        ];
    }
}
