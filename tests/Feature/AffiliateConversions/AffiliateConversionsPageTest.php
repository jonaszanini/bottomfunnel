<?php

namespace Tests\Feature\AffiliateConversions;

use App\Enums\AffiliateConversionStatus;
use App\Models\AffiliateConversion;
use App\Models\GoogleAdsAccount;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AffiliateConversionsPageTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        config([
            'flowhub.buygoods.postback_token' => 'page-token-abcdefghijklmnopqrstuvwxyz012345',
            'app.url' => 'https://bottomfunnel.app',
            'flowhub.google_ads.client_id' => 'test-client-id',
            'flowhub.google_ads.client_secret' => 'test-client-secret',
            'flowhub.google_ads.developer_token' => 'test-dev-token',
            'flowhub.conversions.uploader' => 'data_manager',
            'flowhub.conversions.customer_id' => '8124855766',
        ]);
        GoogleAdsAccount::factory()->create([
            'customer_id' => '8124855766',
            'login_customer_id' => '8124855766',
            'refresh_token' => 'mock-refresh-token',
            'is_default' => true,
        ]);
    }

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/conversions')->assertRedirect('/login');
    }

    public function test_authenticated_user_sees_received_sales_and_postback_url(): void
    {
        AffiliateConversion::factory()->create([
            'transaction_id' => 'BG-PAGE-1',
            'status' => AffiliateConversionStatus::Failed,
            'last_error' => 'Data Manager: timeout',
            'amount_cad' => 99.00,
        ]);

        $this->actingAs($this->user)
            ->get('/conversions')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Conversions/Index')
                ->where('conversions.0.transaction_id', 'BG-PAGE-1')
                ->where('conversions.0.status', 'failed')
                ->where('conversions.0.has_click_id', true)
                ->where('conversions.0.last_error', 'Data Manager: timeout')
                ->where('conversions.0.can_retry', true)
                ->where('postback.configured', true)
                ->where('postback.purchase_url', fn (string $url) => str_contains($url, '/postback/buygoods/')
                    && str_contains($url, 'subid={SUBID}')
                    && str_contains($url, 'order_id={ORDERID}')
                    && str_contains($url, 'type=purchase'))
                ->where('postback.refund_url', fn (string $url) => str_contains($url, 'type=refund'))
                ->where('oauth.needs_reconnect', true)
                ->where('oauth.has_datamanager_scope', false)
                ->where('oauth.connect_url', route('google.connect'))
            );
    }

    public function test_page_warns_when_google_ads_account_lacks_datamanager_scope(): void
    {
        $this->actingAs($this->user)
            ->get('/conversions')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Conversions/Index')
                ->where('oauth.needs_reconnect', true)
                ->where('oauth.has_datamanager_scope', false)
                ->where('oauth.connect_url', route('google.connect'))
                ->where('oauth.message', fn (?string $message) => is_string($message) && str_contains($message, 'Data Manager'))
            );
    }

    public function test_page_hides_datamanager_warning_when_scope_is_granted(): void
    {
        GoogleAdsAccount::query()->where('customer_id', '8124855766')->first()?->update([
            'oauth_scopes' => [
                'https://www.googleapis.com/auth/adwords',
                'https://www.googleapis.com/auth/datamanager',
                'https://www.googleapis.com/auth/userinfo.email',
            ],
        ]);

        $this->actingAs($this->user)
            ->get('/conversions')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Conversions/Index')
                ->where('oauth.needs_reconnect', false)
                ->where('oauth.has_datamanager_scope', true)
                ->where('oauth.message', null)
            );
    }

    public function test_retry_reuploads_a_failed_conversion(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'mock-dm-token',
                'expires_in' => 3600,
            ], 200),
            'https://datamanager.googleapis.com/v1/events:ingest' => Http::response([
                'requestId' => 'dm-retry-1',
            ], 200),
        ]);

        $conversion = AffiliateConversion::factory()->create([
            'status' => AffiliateConversionStatus::Failed,
            'last_error' => 'temporary',
            'attempt_count' => 1,
        ]);

        $this->actingAs($this->user)
            ->post('/affiliate-conversions/'.$conversion->id.'/retry')
            ->assertRedirect();

        $this->assertSame(AffiliateConversionStatus::Uploaded, $conversion->fresh()->status);
    }

    public function test_retry_does_not_send_refunds_to_google(): void
    {
        Http::preventStrayRequests();
        Http::fake();

        $conversion = AffiliateConversion::factory()->uploaded()->create([
            'transaction_type' => 'refund',
            'status' => AffiliateConversionStatus::Flagged,
            'last_error' => AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE,
        ]);

        $this->actingAs($this->user)
            ->from('/conversions')
            ->post('/affiliate-conversions/'.$conversion->id.'/retry')
            ->assertRedirect('/conversions')
            ->assertSessionHas('error', AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE);

        $this->assertSame(AffiliateConversionStatus::Flagged, $conversion->fresh()->status);
        Http::assertNothingSent();
    }
}
