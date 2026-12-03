<?php

namespace Tests\Feature;

use App\Models\Page;
use App\Models\User;
use App\Services\Pages\Cloner\PageCrawlerService;
use App\Services\Pages\Compiler\PresellCompilerEngine;
use App\Services\Pages\PresellExportService;
use App\Services\Pages\PresellImageAssetService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use ZipArchive;

class PresellFileExportTest extends TestCase
{
    use RefreshDatabase;

    public function test_default_export_is_a_zip_of_html_and_image_files_without_data_uris(): void
    {
        $user = User::factory()->create();
        $png = $this->tinyPng();

        Http::preventStrayRequests();
        Http::fake([
            'vendor.test/a.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'vendor.test/b.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'vendor.test/c.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'vendor.test/*' => Http::response($this->salesHtmlWithImages(), 200, [
                'Content-Type' => 'text/html; charset=utf-8',
            ]),
        ]);

        $generated = $this->actingAs($user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://vendor.test/offer?aff_id=1',
            'backgroundSourceUrl' => 'https://vendor.test/sales',
            'backgroundMode' => 'html',
            'seoEnabled' => false,
            'showDiscount' => false,
            'showTimer' => false,
        ]);

        $generated->assertOk();
        $variation = $generated->json('variations.0');
        $this->assertIsArray($variation);
        $this->assertStringNotContainsString('data:image', (string) ($variation['backgroundHtml'] ?? ''));

        $response = $this->actingAs($user)->post('/pages/export-direct', [
            'variation' => $variation,
            'inline_images' => false,
        ]);

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/zip');
        $this->assertStringContainsString('attachment; filename="', (string) $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('.zip', (string) $response->headers->get('Content-Disposition'));

        $tmp = tempnam(sys_get_temp_dir(), 'presell-export-');
        $this->assertNotFalse($tmp);
        file_put_contents($tmp, $response->getContent());

        $zip = new ZipArchive;
        $this->assertTrue($zip->open($tmp) === true);
        $this->assertNotFalse($zip->locateName('index.html'));
        $this->assertNotFalse($zip->locateName('bg.html'));

        $indexHtml = (string) $zip->getFromName('index.html');
        $bgHtml = (string) $zip->getFromName('bg.html');
        $this->assertStringNotContainsString('data:image', $indexHtml);
        $this->assertStringNotContainsString('data:image', $bgHtml);
        $this->assertStringContainsString('src="bg.html"', $indexHtml);
        $this->assertStringNotContainsString('srcdoc=', $indexHtml);

        $assetNames = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if (is_string($name) && str_starts_with($name, 'assets/')) {
                $assetNames[] = $name;
            }
        }
        $this->assertGreaterThanOrEqual(3, count($assetNames));
        $this->assertMatchesRegularExpression('/loading="lazy"/', $bgHtml);
        $this->assertMatchesRegularExpression('/decoding="async"/', $bgHtml);

        $zip->close();
        @unlink($tmp);
    }

    public function test_inline_images_export_returns_a_single_html_file_with_data_uris(): void
    {
        $user = User::factory()->create();
        $png = $this->tinyPng();

        Http::preventStrayRequests();
        Http::fake([
            'vendor.test/a.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'vendor.test/b.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'vendor.test/c.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'vendor.test/*' => Http::response($this->salesHtmlWithImages(), 200, [
                'Content-Type' => 'text/html; charset=utf-8',
            ]),
        ]);

        $generated = $this->actingAs($user)->postJson('/pages/generate-variations', [
            'strategyType' => 'cookie_popup',
            'productName' => 'Herpafend',
            'language' => 'en',
            'affiliateUrl' => 'https://vendor.test/offer?aff_id=1',
            'backgroundSourceUrl' => 'https://vendor.test/sales',
            'backgroundMode' => 'html',
            'inlineImages' => true,
        ]);

        $generated->assertOk();
        $variation = $generated->json('variations.0');

        $response = $this->actingAs($user)->post('/pages/export-direct', [
            'variation' => $variation,
            'inline_images' => true,
        ]);

        $response->assertOk()
            ->assertHeader('Content-Type', 'text/html; charset=UTF-8');
        $this->assertStringContainsString('.html', (string) $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('data:image', $response->getContent());
    }

    public function test_materialize_writes_a_sanitized_svg_without_active_content(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'vendor.test/evil.svg' => Http::response(
                (string) file_get_contents(base_path('tests/Fixtures/malicious-cta.svg')),
                200,
                ['Content-Type' => 'image/svg+xml']
            ),
        ]);

        $html = '<img src="https://vendor.test/evil.svg" alt="cta">';
        $result = app(PresellImageAssetService::class)->materialize($html, false);

        $this->assertArrayHasKey('assets/img-01.svg', $result['files']);
        $svg = $result['files']['assets/img-01.svg'];
        $this->assertStringContainsString('<circle', $svg);
        $this->assertStringNotContainsString('<script', $svg);
        $this->assertStringNotContainsString('onload', $svg);
        $this->assertStringNotContainsString('foreignObject', $svg);
        $this->assertStringNotContainsString('javascript:', $svg);
        $this->assertStringNotContainsString('evil.test', $svg);

        $inlined = app(PresellImageAssetService::class)->materialize($html, true);
        $this->assertStringContainsString('data:image/svg+xml;base64,', $inlined['html']);
        $this->assertSame(1, preg_match('/data:image\/svg\+xml;base64,([A-Za-z0-9+\/=]+)/', $inlined['html'], $match));
        $decoded = base64_decode($match[1], true);
        $this->assertNotFalse($decoded);
        $this->assertStringNotContainsString('<script', $decoded);
        $this->assertStringNotContainsString('javascript:', $decoded);
    }

    public function test_stops_after_forty_images_and_keeps_remaining_vendor_urls(): void
    {
        $png = $this->tinyPng();
        $fakes = [];
        $tags = '';
        for ($i = 1; $i <= 41; $i++) {
            $url = 'https://vendor.test/img-'.$i.'.png';
            $fakes['vendor.test/img-'.$i.'.png'] = Http::response($png, 200, ['Content-Type' => 'image/png']);
            $tags .= '<img src="'.$url.'" alt="'.$i.'">';
        }

        Http::preventStrayRequests();
        Http::fake($fakes);

        $result = app(PresellImageAssetService::class)->materialize('<div>'.$tags.'</div>', false);

        $this->assertCount(40, array_filter($result['files'], fn (string $name): bool => str_starts_with($name, 'assets/'), ARRAY_FILTER_USE_KEY));
        $this->assertStringContainsString('https://vendor.test/img-41.png', $result['html']);
        $this->assertStringNotContainsString('https://vendor.test/img-1.png', $result['html']);
        $this->assertNotNull($result['warning']);
        $this->assertStringContainsString('40', (string) $result['warning']);
        $this->assertCount(40, Http::recorded());
    }

    public function test_export_direct_sends_a_non_blocking_budget_warning_header(): void
    {
        $user = User::factory()->create();
        $png = $this->tinyPng();
        $fakes = [];
        $tags = '';
        for ($i = 1; $i <= 41; $i++) {
            $url = 'https://vendor.test/img-'.$i.'.png';
            $fakes['vendor.test/img-'.$i.'.png'] = Http::response($png, 200, ['Content-Type' => 'image/png']);
            $tags .= '<img src="'.$url.'" alt="'.$i.'">';
        }

        Http::preventStrayRequests();
        Http::fake($fakes);

        $response = $this->actingAs($user)->post('/pages/export-direct', [
            'variation' => [
                'id' => 'v1',
                'strategyType' => 'cookie_popup',
                'productName' => 'Offer',
                'language' => 'en',
                'affiliateUrl' => 'https://vendor.test/hop',
                'backgroundHtml' => '<div>'.$tags.'</div>',
            ],
            'inline_images' => false,
        ]);

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/zip');
        $warning = (string) $response->headers->get('X-Presell-Warning');
        $this->assertStringContainsString('40', $warning);
        $this->assertStringContainsString('25', $warning);
        $this->assertStringContainsString('vendor URLs', $warning);
    }

    public function test_saving_a_page_with_too_many_images_flashes_a_non_blocking_warning(): void
    {
        $user = User::factory()->create();
        $png = $this->tinyPng();
        $fakes = [];
        $tags = '';
        for ($i = 1; $i <= 41; $i++) {
            $url = 'https://vendor.test/img-'.$i.'.png';
            $fakes['vendor.test/img-'.$i.'.png'] = Http::response($png, 200, ['Content-Type' => 'image/png']);
            $tags .= '<img src="'.$url.'" alt="'.$i.'">';
        }

        Http::preventStrayRequests();
        Http::fake($fakes);

        $this->actingAs($user)
            ->post('/pages', [
                'name' => 'Many Images',
                'page_type' => 'cookie_popup',
                'language' => 'en',
                'html' => '<html><body>x</body></html>',
                'variation' => [
                    'id' => 'v1',
                    'strategyType' => 'cookie_popup',
                    'productName' => 'Offer',
                    'language' => 'en',
                    'affiliateUrl' => 'https://vendor.test/hop',
                    'backgroundHtml' => '<div>'.$tags.'</div>',
                ],
            ])
            ->assertRedirect('/pages')
            ->assertSessionHas('success')
            ->assertSessionHas('warning', function ($warning): bool {
                return is_string($warning)
                    && str_contains($warning, '40')
                    && str_contains($warning, 'vendor URLs');
            });
    }

    public function test_stops_when_the_download_time_budget_is_exceeded(): void
    {
        $png = $this->tinyPng();
        Http::preventStrayRequests();
        Http::fake([
            'vendor.test/a.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'vendor.test/b.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
            'vendor.test/c.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
        ]);

        $crawler = app(PageCrawlerService::class);
        $service = new class($crawler) extends PresellImageAssetService
        {
            public int $ticks = 0;

            protected function now(): float
            {
                return $this->ticks++ * 10.0;
            }
        };

        $html = '<img src="https://vendor.test/a.png"><img src="https://vendor.test/b.png"><img src="https://vendor.test/c.png">';
        $result = $service->materialize($html, false);

        $this->assertCount(2, array_filter($result['files'], fn (string $name): bool => str_starts_with($name, 'assets/'), ARRAY_FILTER_USE_KEY));
        $this->assertStringContainsString('https://vendor.test/c.png', $result['html']);
        $this->assertStringNotContainsString('https://vendor.test/a.png', $result['html']);
        $this->assertNotNull($result['warning']);
        $this->assertStringContainsString('25', (string) $result['warning']);
        $this->assertCount(2, Http::recorded());
    }

    public function test_persisted_bg_html_contains_no_script_or_event_handler_attributes(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);

        $png = $this->tinyPng();
        Http::preventStrayRequests();
        Http::fake([
            'vendor.test/a.png' => Http::response($png, 200, ['Content-Type' => 'image/png']),
        ]);

        $page = Page::factory()->create();
        $exporter = new PresellExportService(app(PresellCompilerEngine::class), app(PresellImageAssetService::class));
        $exporter->persistForPage($page, [
            'id' => 'v1',
            'strategyType' => 'cookie_popup',
            'productName' => 'Offer',
            'language' => 'en',
            'affiliateUrl' => 'https://vendor.test/hop',
            'backgroundHtml' => '<p onclick="alert(1)">Hello</p><script>alert(1)</script><img src="https://vendor.test/a.png" onerror="alert(1)">',
        ]);

        $bgPath = storage_path('app'.DIRECTORY_SEPARATOR.'public'.DIRECTORY_SEPARATOR.PresellExportService::STORAGE_DIR.DIRECTORY_SEPARATOR.$page->id.DIRECTORY_SEPARATOR.'bg.html');
        $this->assertFileExists($bgPath);
        $bg = (string) file_get_contents($bgPath);
        $this->assertStringNotContainsString('<script', $bg);
        $this->assertDoesNotMatchRegularExpression('/\son[a-z]+\s*=/i', $bg);
        $this->assertStringContainsString('Hello', $bg);
    }

    private function salesHtmlWithImages(): string
    {
        return <<<'HTML'
<!DOCTYPE html>
<html>
<head>
    <style>
        .btn-cart { background: #ffd700; color: #111; border-radius: 8px; font-weight: 700; text-transform: uppercase; padding: 12px 24px; }
    </style>
</head>
<body>
    <img src="https://vendor.test/a.png" alt="one">
    <img src="https://vendor.test/b.png" alt="two">
    <img src="https://vendor.test/c.png" alt="three">
    <a class="btn-cart" href="/cart">ADD TO CART</a>
</body>
</html>
HTML;
    }

    private function tinyPng(): string
    {
        return base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', true) ?: '';
    }
}
