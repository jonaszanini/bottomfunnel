<?php

namespace Tests\Feature\AffiliateConversions;

use App\Enums\AffiliateConversionStatus;
use App\Models\AffiliateConversion;
use App\Models\GoogleAdsAccount;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BuyGoodsPostbackTest extends TestCase
{
    use RefreshDatabase;

    private const Token = 'test-buygoods-postback-token-abcdefghijklmnopqrstuvwxyz';

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutMiddleware(ThrottleRequests::class);
        config([
            'flowhub.buygoods.postback_token' => self::Token,
            'flowhub.google_ads.client_id' => 'test-client-id',
            'flowhub.google_ads.client_secret' => 'test-client-secret',
            'flowhub.google_ads.developer_token' => 'test-dev-token',
            'flowhub.conversions.customer_id' => '8124855766',
            'flowhub.conversions.conversion_action_id' => '7927525361',
            'flowhub.conversions.uploader' => 'data_manager',
        ]);

        GoogleAdsAccount::factory()->create([
            'customer_id' => '8124855766',
            'login_customer_id' => '8124855766',
            'refresh_token' => 'mock-refresh-token',
            'is_default' => true,
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.frankfurter.app/*' => Http::response(['amount' => 1, 'base' => 'USD', 'rates' => ['CAD' => 1.38]], 200),
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'mock-dm-token',
                'expires_in' => 3600,
            ], 200),
            'https://datamanager.googleapis.com/v1/events:ingest' => Http::response([
                'requestId' => 'dm-req-postback-1',
            ], 200),
        ]);
    }

    public function test_returns_404_when_postback_token_does_not_match(): void
    {
        $this->get('/postback/buygoods/wrong-token?order_id=BG-1&amount=10&subid=gclid-1')
            ->assertNotFound();

        $this->assertDatabaseCount('affiliate_conversions', 0);
    }

    public function test_returns_404_when_postback_token_is_empty_in_config(): void
    {
        config(['flowhub.buygoods.postback_token' => '']);

        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-1&amount=10&subid=gclid-1')
            ->assertNotFound();
    }

    public function test_get_postback_stores_gclid_from_subid_and_converts_usd_to_cad(): void
    {
        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-1001&amount=80&currency=USD&subid=gclid-abc&product=herpafend&type=purchase')
            ->assertOk()
            ->assertSee('ok');

        $conversion = AffiliateConversion::query()->first();
        $this->assertNotNull($conversion);
        $this->assertSame('buygoods', $conversion->network);
        $this->assertSame('BG-1001', $conversion->transaction_id);
        $this->assertSame('gclid-abc', $conversion->gclid);
        $this->assertSame('herpafend', $conversion->offer);
        $this->assertSame('80.00', (string) $conversion->amount);
        $this->assertSame('USD', $conversion->currency);
        $this->assertSame('110.40', (string) $conversion->amount_cad);
        $this->assertSame('1.38000000', (string) $conversion->fx_rate);
        $this->assertSame(AffiliateConversionStatus::Uploaded, $conversion->status);
    }

    public function test_post_postback_without_csrf_token_stores_the_sale(): void
    {
        $this->post('/postback/buygoods/'.self::Token, [
            'order_id' => 'BG-2002',
            'amount' => '40.50',
            'currency' => 'USD',
            'subid' => 'gclid-post',
        ])->assertOk();

        $this->assertDatabaseHas('affiliate_conversions', [
            'transaction_id' => 'BG-2002',
            'gclid' => 'gclid-post',
        ]);
    }

    public function test_is_idempotent_on_network_and_transaction_id(): void
    {
        $url = '/postback/buygoods/'.self::Token.'?order_id=BG-dup&amount=10&subid=gclid-dup';

        $this->get($url)->assertOk();
        $this->get($url)->assertOk();

        $this->assertSame(1, AffiliateConversion::query()->count());
    }

    public function test_skips_upload_when_click_id_is_missing(): void
    {
        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-noclick&amount=25&currency=USD')
            ->assertOk();

        $conversion = AffiliateConversion::query()->first();
        $this->assertSame(AffiliateConversionStatus::Skipped, $conversion->status);
        $this->assertSame('No gclid, gbraid, or wbraid on this postback.', $conversion->last_error);

        Http::assertNotSent(fn ($request) => $request->url() === 'https://datamanager.googleapis.com/v1/events:ingest');
    }

    public function test_maps_gbraid_prefix_from_subid2(): void
    {
        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-ios&amount=12&subid2=gbraid:AAAA1111')
            ->assertOk();

        $conversion = AffiliateConversion::query()->first();
        $this->assertNull($conversion->gclid);
        $this->assertSame('AAAA1111', $conversion->gbraid);
        $this->assertSame(AffiliateConversionStatus::Uploaded, $conversion->status);
    }

    public function test_stores_refund_of_uploaded_sale_without_sending_to_google(): void
    {
        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-ref&amount=80&subid=gclid-ref&type=purchase')
            ->assertOk();

        $this->assertSame(AffiliateConversionStatus::Uploaded, AffiliateConversion::query()->first()->status);

        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-ref&amount=80&subid=gclid-ref&type=refund')
            ->assertOk();

        $conversion = AffiliateConversion::query()->first();
        $this->assertSame(1, AffiliateConversion::query()->count());
        $this->assertSame('refund', $conversion->transaction_type);
        $this->assertSame(AffiliateConversionStatus::Flagged, $conversion->status);
        $this->assertSame(AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE, $conversion->last_error);

        $ingests = collect(Http::recorded())
            ->filter(fn (array $pair) => $pair[0]->url() === 'https://datamanager.googleapis.com/v1/events:ingest');
        $this->assertCount(1, $ingests);
        $this->assertSame(110.4, $ingests->first()[0]->data()['events'][0]['conversionValue']);
    }

    public function test_stores_refund_without_prior_upload_without_sending_to_google(): void
    {
        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-ref-only&amount=80&subid=gclid-ref&type=refund')
            ->assertOk();

        $conversion = AffiliateConversion::query()->first();
        $this->assertSame('refund', $conversion->transaction_type);
        $this->assertSame(AffiliateConversionStatus::Refunded, $conversion->status);
        $this->assertSame(AffiliateConversion::NEGATIVE_NEVER_UPLOADED_NOTE, $conversion->last_error);

        Http::assertNotSent(fn ($request) => $request->url() === 'https://datamanager.googleapis.com/v1/events:ingest');
    }

    public function test_stores_chargeback_of_uploaded_sale_without_sending_to_google(): void
    {
        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-cgbk&amount=80&subid=gclid-cgbk&type=purchase')
            ->assertOk();

        $this->get('/postback/buygoods/'.self::Token.'?order_id=BG-cgbk&amount=80&subid=gclid-cgbk&type=chargeback')
            ->assertOk();

        $conversion = AffiliateConversion::query()->first();
        $this->assertSame('chargeback', $conversion->transaction_type);
        $this->assertSame(AffiliateConversionStatus::Flagged, $conversion->status);
        $this->assertSame(AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE, $conversion->last_error);

        $ingests = collect(Http::recorded())
            ->filter(fn (array $pair) => $pair[0]->url() === 'https://datamanager.googleapis.com/v1/events:ingest');
        $this->assertCount(1, $ingests);
    }
}
