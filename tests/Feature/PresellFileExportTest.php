<?php

namespace Tests\Feature;

use App\Models\User;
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
