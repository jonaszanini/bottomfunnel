<?php

namespace Tests\Feature\Pages;

use App\Services\Pages\Compiler\PresellCompilerEngine;
use App\Services\Pages\HtmlSanitizer;
use Tests\TestCase;

class PresellClickIdPassthroughTest extends TestCase
{
    public function test_compiler_js_persists_click_ids_and_maps_them_to_buygoods_subids(): void
    {
        $html = (new PresellCompilerEngine(new HtmlSanitizer))->compile([
            'productName' => 'Herpafend',
            'affiliateUrl' => 'https://herpafend.com/news-research?aff_id=157358',
            'strategyType' => 'flash_sale',
            'editableParams' => [
                'headline' => 'Headline',
                'ctaText' => 'Continue',
            ],
        ]);

        $this->assertStringContainsString('function getAttributedUrl', $html);
        $this->assertStringContainsString('function persistClickIds', $html);
        $this->assertStringContainsString('fh_click_ids', $html);
        $this->assertStringContainsString('clickIdCookieDays = 90', $html);
        $this->assertStringContainsString('SameSite=Lax', $html);
        $this->assertStringContainsString('url.searchParams.set("subid", ids.gclid)', $html);
        $this->assertStringContainsString('gbraid:" + ids.gbraid', $html);
        $this->assertStringContainsString('wbraid:" + ids.wbraid', $html);
        $this->assertStringContainsString('aff_id=157358', $html);
        $this->assertStringContainsString('el.setAttribute("href", getAttributedUrl(href))', $html);
    }

    public function test_herpafend_overlay_and_dist_pages_are_identical_and_passthrough_click_ids(): void
    {
        $overlay = $this->herpafendPath(['sites', 'consumerhealthcompass', 'static-overlays', 'go', 'herpafend', 'index.html']);
        $dist = $this->herpafendPath(['sites', 'consumerhealthcompass', 'dist', 'go', 'herpafend', 'index.html']);

        $this->assertFileExists($overlay);
        $this->assertFileExists($dist);

        $overlayHtml = file_get_contents($overlay);
        $distHtml = file_get_contents($dist);

        $this->assertNotFalse($overlayHtml);
        $this->assertNotFalse($distHtml);
        $this->assertSame($overlayHtml, $distHtml);
        $outboundCount = preg_match_all('/data-outbound="1"/', $overlayHtml);
        $this->assertGreaterThanOrEqual(1, $outboundCount);
        $this->assertLessThanOrEqual(3, $outboundCount);
        $this->assertStringContainsString('https://herpafend.com/news-research?aff_id=157358', $overlayHtml);
        $this->assertStringContainsString('function persistClickIds', $overlayHtml);
        $this->assertStringContainsString('url.searchParams.set("subid", ids.gclid)', $overlayHtml);
        $this->assertStringContainsString('gbraid:" + ids.gbraid', $overlayHtml);
        $this->assertStringContainsString('clickIdCookieDays = 90', $overlayHtml);
        $this->assertStringNotContainsString('AW-8124855766', $overlayHtml);
        $this->assertStringContainsString("gtag('config', 'AW-18535570891')", $overlayHtml);
        $this->assertStringContainsString("var conversionSendTo = 'AW-18535570891/DRzLCLHElMQdEMu7uYZF'", $overlayHtml);
        $this->assertDoesNotMatchRegularExpression('/var conversionSendTo = null/', $overlayHtml);
        $this->assertStringNotContainsString('bg.html', $overlayHtml);
        $this->assertStringNotContainsString('<iframe', $overlayHtml);
        $this->assertStringNotContainsString('fp_afac08_click_layer', $overlayHtml);
        $this->assertStringContainsString('href="/privacy-policy/"', $overlayHtml);
        $this->assertStringContainsString('href="/contact/"', $overlayHtml);
        $this->assertStringContainsString('Affiliate disclosure', $overlayHtml);
        $this->assertStringContainsString('fireConversionThen', $overlayHtml);
        $this->assertStringContainsString('event_callback', $overlayHtml);
    }

    /**
     * @param  list<string>  $segments
     */
    private function herpafendPath(array $segments): string
    {
        return base_path(implode(DIRECTORY_SEPARATOR, $segments));
    }
}
