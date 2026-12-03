<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CookiePopupClassicPresellTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create([
            'username' => 'cookie-studio',
        ]);
    }

    public function test_pages_index_reports_screenshot_mode_unavailable(): void
    {
        $this->actingAs($this->user)
            ->get('/pages')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Pages/Index')
                ->where('cookiePopupScreenshotAvailable', false)
            );
    }

    public function test_herpafend_cookie_popup_clones_blurred_background_and_routes_clicks_to_affiliate(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'herpafend.com/logo.png' => Http::response($this->tinyPng(), 200, [
                'Content-Type' => 'image/png',
            ]),
            'herpafend.com/*' => Http::response($this->vendorSalesHtml(), 200, [
                'Content-Type' => 'text/html; charset=utf-8',
            ]),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'googleGlobalTag' => 'AW-8124855766',
            'seoEnabled' => true,
            'backgroundMode' => 'html',
            'showDiscount' => false,
            'showTimer' => false,
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(3, 'variations');

        $variations = $response->json('variations');
        $this->assertSame(['v1', 'v2', 'v3'], array_column($variations, 'id'));
        $this->assertSame('https://herpafend.com/news-research', $variations[0]['backgroundSourceUrl']);

        $positions = [];
        foreach ($variations as $variation) {
            $html = $variation['compiledHtml'] ?? '';
            $this->assertNotEmpty($html);
            $this->assertStringContainsString('blur(8px)', $html);
            $this->assertMatchesRegularExpression('/class="[^"]*background[^"]*"/', $html);
            $this->assertStringContainsString('aria-hidden="true"', $html);
            $this->assertStringContainsString('click_layer', $html);
            $this->assertStringContainsString('https://herpafend.com/news-research?aff_id=157358', $html);
            $this->assertStringContainsString('https://www.googletagmanager.com/gtag/js?id=AW-8124855766', $html);
            $this->assertMatchesRegularExpression("/gtag\\('config',\\s*'AW-8124855766'\\)/", $html);
            $this->assertStringContainsString('<iframe', $html);
            $this->assertMatchesRegularExpression('/<iframe[^>]*srcdoc=/i', $html);
            $this->assertMatchesRegularExpression('/<iframe[^>]*sandbox=""/i', $html);
            $this->assertStringContainsString('We use cookies to improve your experience', $html);
            $this->assertStringContainsString('Accept', $html);
            $this->assertStringContainsString('Continue', $html);
            $this->assertStringContainsString('Independent news research', $html);
            $this->assertStringNotContainsString('window.vendorTracker', $html);
            $this->assertStringNotContainsString('<form', $html);
            $this->assertStringNotContainsString('<FORM', $html);
            $this->assertStringNotContainsString('vendor-offer.example', $html);
            $this->assertStringNotContainsString('50% OFF', $html);
            $this->assertStringNotContainsString('45% OFF', $html);
            $this->assertStringNotContainsString('60% OFF', $html);
            $this->assertStringNotContainsString('Time remaining:', $html);
            $this->assertDoesNotMatchRegularExpression('/<div class="[^"]*cookie_discount"/', $html);
            $this->assertDoesNotMatchRegularExpression('/<strong class="[^"]*timer_display"/', $html);
            $this->assertTrue(
                str_contains($html, 'popup_center')
                || str_contains($html, 'popup_bottom')
                || str_contains($html, 'popup_topright')
            );
            if (str_contains($html, 'popup_center')) {
                $positions[] = 'center';
            }
            if (str_contains($html, 'popup_bottom')) {
                $positions[] = 'bottom';
            }
            if (str_contains($html, 'popup_topright')) {
                $positions[] = 'topright';
            }
        }

        $this->assertSame(['center', 'bottom', 'topright'], array_values(array_unique($positions)));

        $htmlPageHits = collect(Http::recorded())
            ->filter(fn (array $pair): bool => str_contains($pair[0]->url(), 'herpafend.com/news-research')
                && ! str_contains($pair[0]->url(), 'logo.png'))
            ->count();
        $this->assertSame(1, $htmlPageHits);
    }

    public function test_accept_button_copies_yellow_add_to_cart_styles_and_continue_stays_neutral(): void
    {
        Http::fake([
            'herpafend.com/logo.png' => Http::response($this->tinyPng(), 200, [
                'Content-Type' => 'image/png',
            ]),
            'herpafend.com/*' => Http::response($this->vendorSalesHtml(), 200, [
                'Content-Type' => 'text/html; charset=utf-8',
            ]),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'backgroundMode' => 'html',
            'matchSalesPageButtonStyle' => true,
        ]);

        $response->assertOk();
        $this->assertNull($response->json('warning'));
        $html = (string) $response->json('variations.0.compiledHtml');
        $this->assertNotEmpty($response->json('variations.0.ctaButtonStyle'));

        $this->assertSame(1, preg_match('/<a class="[^"]*btn_primary"[^>]*>/', $html, $accept));
        $this->assertSame(1, preg_match('/<a class="[^"]*btn_secondary"[^>]*>/', $html, $continue));

        $this->assertStringContainsString('#ffd700', $accept[0]);
        $this->assertStringContainsString('uppercase', $accept[0]);
        $this->assertStringContainsString('8px', $accept[0]);
        $this->assertStringContainsString('700', $accept[0]);
        $this->assertStringContainsString('Arial', $accept[0]);
        $this->assertStringContainsString('12px 24px', $accept[0]);
        $this->assertStringContainsString('style=', $accept[0]);

        $this->assertStringNotContainsString('#ffd700', $continue[0]);
        $this->assertStringNotContainsString('style=', $continue[0]);
    }

    public function test_missing_cta_keeps_default_accept_style_and_warns(): void
    {
        Http::fake([
            'plain.test/*' => Http::response('<html><body><p>No buttons here</p></body></html>', 200),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Plain',
            'language' => 'en',
            'affiliateUrl' => 'https://plain.test/offer',
            'backgroundSourceUrl' => 'https://plain.test/sales',
            'backgroundMode' => 'html',
        ]);

        $response->assertOk();
        $this->assertStringContainsString('Could not match the sales page button style', (string) $response->json('warning'));
        $html = (string) $response->json('variations.0.compiledHtml');
        $this->assertSame(1, preg_match('/<a class="[^"]*btn_primary"[^>]*>/', $html, $accept));
        $this->assertStringNotContainsString('style=', $accept[0]);
    }

    public function test_cookie_popup_discount_and_timer_toggles_add_promotional_elements(): void
    {
        Http::fake([
            'herpafend.com/*' => Http::response($this->vendorSalesHtml(), 200),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'googleGlobalTag' => 'AW-8124855766',
            'showDiscount' => true,
            'showTimer' => true,
            'backgroundMode' => 'html',
        ]);

        $response->assertOk();
        $html = $response->json('variations.0.compiledHtml');

        $this->assertStringContainsString('50% OFF', $html);
        $this->assertStringContainsString('Time remaining:', $html);
        $this->assertMatchesRegularExpression('/<strong class="[^"]*timer_display"/', $html);
        $this->assertStringContainsString('We use cookies to improve your experience', $html);
    }

    public function test_fetch_failure_falls_back_to_template_with_visible_warning(): void
    {
        Http::fake([
            'herpafend.com/*' => Http::response('Forbidden', 403),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'googleGlobalTag' => 'AW-8124855766',
            'backgroundSourceUrl' => 'https://herpafend.com/news-research',
            'backgroundMode' => 'html',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(3, 'variations');

        $warning = (string) $response->json('warning');
        $this->assertStringContainsString('HTTP 403', $warning);
        $this->assertStringContainsString('default template background', $warning);

        $html = $response->json('variations.0.compiledHtml');
        $this->assertStringContainsString('cookie_modal', $html);
        $this->assertStringContainsString('OFFICIAL PORTAL ACCESS', $html);
        $this->assertStringContainsString('blur(8px)', $html);
        $this->assertMatchesRegularExpression('/class="[^"]*background[^"]*"/', $html);
        $this->assertStringNotContainsString('window.vendorTracker', $html);
        $this->assertStringNotContainsString('Independent news research', $html);
        $this->assertStringContainsString('https://herpafend.com/news-research?aff_id=157358', $html);
        $this->assertStringContainsString('AW-8124855766', $html);
        $this->assertStringNotContainsString('CURLOPT', $warning);
        $this->assertStringNotContainsString('Guzzle', $warning);
        $this->assertStringNotContainsString('Playwright', $warning);
    }

    public function test_ssrf_private_ip_is_rejected_with_422(): void
    {
        Http::fake();

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'backgroundSourceUrl' => 'http://127.0.0.1/secret',
            'backgroundMode' => 'html',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['backgroundSourceUrl']);
        $this->assertStringContainsString('SSRF blocked', (string) $response->json('message'));
    }

    public function test_html_mode_clones_page_without_screenshot_warning(): void
    {
        Http::fake([
            'herpafend.com/*' => Http::response($this->vendorSalesHtml(), 200),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'backgroundMode' => 'html',
        ]);

        $response->assertOk();
        $this->assertNull($response->json('warning'));
        $this->assertSame('html', $response->json('variations.0.backgroundMode'));
        $this->assertStringContainsString('Independent news research', $response->json('variations.0.compiledHtml'));
    }

    public function test_screenshot_mode_falls_back_to_html_with_visible_note(): void
    {
        Http::fake([
            'herpafend.com/*' => Http::response($this->vendorSalesHtml(), 200),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'backgroundMode' => 'screenshot',
        ]);

        $response->assertOk();
        $warning = (string) $response->json('warning');
        $this->assertStringContainsString('Screenshot capture is not available', $warning);
        $this->assertSame('html', $response->json('variations.0.backgroundMode'));
        $this->assertStringContainsString('Independent news research', $response->json('variations.0.compiledHtml'));
        $this->assertStringContainsString('blur(8px)', $response->json('variations.0.compiledHtml'));
    }

    public function test_vendor_css_in_cloned_background_does_not_hide_popup_or_click_layer(): void
    {
        Http::fake([
            'herpafend.com/*' => Http::response($this->vendorSalesHtml(), 200),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'backgroundMode' => 'html',
        ]);

        $response->assertOk();
        $html = $response->json('variations.0.compiledHtml');

        $this->assertStringContainsString('body{overflow:hidden;font-size:40px} a{display:none} *{visibility:hidden}', $html);
        $this->assertMatchesRegularExpression('/<iframe[^>]*sandbox=""/i', $html);

        $parentHtml = preg_replace('/<iframe\b[^>]*>.*?<\/iframe>/is', '', $html) ?? '';
        $this->assertStringContainsString('cookie_modal', $parentHtml);
        $this->assertStringContainsString('click_layer', $parentHtml);
        $this->assertStringContainsString('Accept', $parentHtml);
        $this->assertStringContainsString('Continue', $parentHtml);
        $this->assertStringNotContainsString('body{overflow:hidden;font-size:40px} a{display:none} *{visibility:hidden}', $parentHtml);
        $this->assertStringNotContainsString('allow-scripts', $html);
    }

    public function test_bare_google_action_send_to_fires_on_outbound_click(): void
    {
        Http::fake([
            'herpafend.com/*' => Http::response($this->vendorSalesHtml(), 200),
        ]);

        $response = $this->actingAs($this->user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'googleGlobalTag' => 'AW-8124855766',
            'googleActionTag' => 'AW-8124855766/abcLabel',
            'backgroundMode' => 'html',
        ]);

        $response->assertOk();
        $html = $response->json('variations.0.compiledHtml');
        $headSection = explode('</head>', $html)[0];

        $this->assertStringContainsString('https://www.googletagmanager.com/gtag/js?id=AW-8124855766', $html);
        $this->assertStringContainsString('AW-8124855766/abcLabel', $html);
        $this->assertStringContainsString('gtag("event", "conversion"', $html);
        $this->assertStringContainsString('send_to: conversionSendTo', $html);
        $this->assertStringContainsString('data-outbound', $html);
        $this->assertStringNotContainsString('AW-8124855766/abcLabel', $headSection);
    }

    private function vendorSalesHtml(): string
    {
        return <<<'HTML'
<!DOCTYPE html>
<html>
<head>
    <style>body { background: #fff; color: #111; } body{overflow:hidden;font-size:40px} a{display:none} *{visibility:hidden} .btn-cart { background: #ffd700; color: #111111; border: none; border-radius: 8px; font-family: Arial, sans-serif; font-weight: 700; text-transform: uppercase; padding: 12px 24px; box-shadow: 0 2px 4px rgba(0,0,0,.2); }</style>
    <script>window.vendorTracker = true;</script>
    <meta http-equiv="refresh" content="0;url=https://evil.example">
</head>
<body>
    <form action="/checkout"><input type="text" name="email" value="x"></form>
    <a href="https://vendor-offer.example/buy-now-cta">Buy from vendor</a>
    <a class="btn-cart" href="/cart">ADD TO CART</a>
    <a class="btn-cart" href="/cart">ADD TO CART</a>
    <img src="https://herpafend.com/logo.png" alt="Herpafend logo">
    <p style="color:navy">Independent news research</p>
</body>
</html>
HTML;
    }

    private function tinyPng(): string
    {
        return base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', true) ?: '';
    }
}
