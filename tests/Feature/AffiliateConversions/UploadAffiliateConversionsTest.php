<?php

namespace Tests\Feature\AffiliateConversions;

use App\Enums\AffiliateConversionStatus;
use App\Models\AffiliateConversion;
use App\Models\GoogleAdsAccount;
use App\Services\AffiliateConversions\DataManagerClickConversionUploader;
use App\Services\AffiliateConversions\GoogleAdsClickConversionUploader;
use App\Services\AffiliateConversions\UploadAffiliateConversions;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class UploadAffiliateConversionsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'flowhub.google_ads.client_id' => 'test-client-id',
            'flowhub.google_ads.client_secret' => 'test-client-secret',
            'flowhub.google_ads.developer_token' => 'test-dev-token',
            'flowhub.google_ads.version' => 'v26',
            'flowhub.conversions.customer_id' => '8124855766',
            'flowhub.conversions.conversion_action_id' => '7927525361',
            'flowhub.conversions.conversion_action' => 'customers/8124855766/conversionActions/7927525361',
            'flowhub.conversions.uploader' => 'data_manager',
            'flowhub.conversions.timezone' => 'America/Toronto',
        ]);

        GoogleAdsAccount::factory()->create([
            'customer_id' => '8124855766',
            'login_customer_id' => '8124855766',
            'refresh_token' => 'mock-refresh-token',
            'is_default' => true,
        ]);
    }

    public function test_data_manager_request_body_includes_click_id_cad_value_and_transaction_id(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'mock-dm-token',
                'expires_in' => 3600,
            ], 200),
            'https://datamanager.googleapis.com/v1/events:ingest' => Http::response([
                'requestId' => 'dm-shape-1',
            ], 200),
        ]);

        $this->travelTo(now()->timezone('America/Toronto')->setDateTime(2026, 6, 1, 14, 30, 0));

        $conversion = AffiliateConversion::factory()->create([
            'transaction_id' => 'BG-SHAPE-1',
            'gclid' => 'gclid-shape-99',
            'amount_cad' => 110.40,
            'conversion_time' => now(),
            'conversion_timezone' => 'America/Toronto',
        ]);

        $result = app(UploadAffiliateConversions::class)->uploadOne($conversion);

        $this->assertSame(AffiliateConversionStatus::Uploaded, $result->status);

        Http::assertSent(function (Request $request) {
            if ($request->url() !== 'https://datamanager.googleapis.com/v1/events:ingest') {
                return false;
            }

            $payload = $request->data();

            return ($payload['destinations'][0]['operatingAccount']['accountId'] ?? null) === '8124855766'
                && ($payload['destinations'][0]['productDestinationId'] ?? null) === '7927525361'
                && ($payload['events'][0]['adIdentifiers']['gclid'] ?? null) === 'gclid-shape-99'
                && ($payload['events'][0]['transactionId'] ?? null) === 'BG-SHAPE-1'
                && ($payload['events'][0]['conversionValue'] ?? null) === 110.4
                && ($payload['events'][0]['currency'] ?? null) === 'CAD'
                && ($payload['events'][0]['eventSource'] ?? null) === 'WEB';
        });
    }

    public function test_google_ads_uploader_sends_partial_failure_true_and_records_row_errors(): void
    {
        config(['flowhub.conversions.uploader' => 'google_ads']);

        Http::preventStrayRequests();
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'mock-ads-token',
                'expires_in' => 3600,
            ], 200),
            'https://googleads.googleapis.com/v26/customers/8124855766:uploadClickConversions' => Http::response([
                'partialFailureError' => [
                    'code' => 3,
                    'message' => 'The conversion action is invalid.',
                ],
            ], 200),
        ]);

        $conversion = AffiliateConversion::factory()->create([
            'transaction_id' => 'BG-PARTIAL-1',
            'gclid' => 'gclid-partial',
            'amount_cad' => 50.00,
        ]);

        $result = app(GoogleAdsClickConversionUploader::class)->upload($conversion);

        $this->assertFalse($result->ok);
        $this->assertStringContainsString('The conversion action is invalid.', (string) $result->error);

        Http::assertSent(function (Request $request) {
            if (! str_contains($request->url(), 'uploadClickConversions')) {
                return false;
            }

            $payload = $request->data();

            return ($payload['partialFailure'] ?? null) === true
                && ($payload['conversions'][0]['gclid'] ?? null) === 'gclid-partial'
                && ($payload['conversions'][0]['orderId'] ?? null) === 'BG-PARTIAL-1'
                && ($payload['conversions'][0]['currencyCode'] ?? null) === 'CAD'
                && ($payload['conversions'][0]['conversionAction'] ?? null) === 'customers/8124855766/conversionActions/7927525361';
        });
    }

    public function test_command_uploads_pending_conversions(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'mock-dm-token',
                'expires_in' => 3600,
            ], 200),
            'https://datamanager.googleapis.com/v1/events:ingest' => Http::response([
                'requestId' => 'dm-cmd-1',
            ], 200),
        ]);

        AffiliateConversion::factory()->create([
            'transaction_id' => 'BG-CMD-1',
            'status' => AffiliateConversionStatus::Received,
        ]);

        $this->artisan('conversions:upload')
            ->assertSuccessful();

        $this->assertSame(AffiliateConversionStatus::Uploaded, AffiliateConversion::query()->first()->status);
    }

    public function test_schedule_registers_conversions_upload_without_overlapping(): void
    {
        $events = collect(app(Schedule::class)->events());
        $match = $events->first(fn ($event) => str_contains($event->command ?? '', 'conversions:upload'));

        $this->assertNotNull($match);
        $this->assertNotNull($match->withoutOverlapping);
    }

    public function test_skips_upload_when_no_click_id_is_present(): void
    {
        Http::preventStrayRequests();
        Http::fake();

        $conversion = AffiliateConversion::factory()->create([
            'gclid' => null,
            'gbraid' => null,
            'wbraid' => null,
            'status' => AffiliateConversionStatus::Received,
        ]);

        $result = app(UploadAffiliateConversions::class)->uploadOne($conversion);

        $this->assertSame(AffiliateConversionStatus::Skipped, $result->status);
        Http::assertNothingSent();
    }

    public function test_does_not_send_refunds_to_google(): void
    {
        Http::preventStrayRequests();
        Http::fake();

        $conversion = AffiliateConversion::factory()->uploaded()->create([
            'transaction_type' => 'refund',
        ]);

        $result = app(UploadAffiliateConversions::class)->uploadOne($conversion);

        $this->assertSame(AffiliateConversionStatus::Flagged, $result->status);
        $this->assertSame(AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE, $result->last_error);
        Http::assertNothingSent();
    }

    public function test_does_not_send_chargebacks_to_google(): void
    {
        Http::preventStrayRequests();
        Http::fake();

        $conversion = AffiliateConversion::factory()->uploaded()->create([
            'transaction_type' => 'chargeback',
        ]);

        $result = app(UploadAffiliateConversions::class)->uploadOne($conversion);

        $this->assertSame(AffiliateConversionStatus::Flagged, $result->status);
        $this->assertSame(AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE, $result->last_error);
        Http::assertNothingSent();
    }

    public function test_data_manager_retract_does_not_call_google(): void
    {
        Http::preventStrayRequests();
        Http::fake();

        $conversion = AffiliateConversion::factory()->uploaded()->create([
            'transaction_type' => 'refund',
        ]);

        $result = app(DataManagerClickConversionUploader::class)->retract($conversion);

        $this->assertTrue($result->flagged);
        $this->assertSame(AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE, $result->flagReason);
        Http::assertNothingSent();
    }
}
