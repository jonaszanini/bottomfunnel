<?php

namespace Tests\Unit\Pages;

use App\Services\Pages\CtaStyleDetector;
use Tests\TestCase;

class CtaStyleDetectorTest extends TestCase
{
    public function test_detects_yellow_add_to_cart_button_styles_from_class_selectors(): void
    {
        $html = file_get_contents(base_path('tests/Fixtures/yellow-add-to-cart.html'));

        $detected = (new CtaStyleDetector)->detect((string) $html);

        $this->assertIsArray($detected);
        $this->assertArrayHasKey('css', $detected);
        $this->assertArrayHasKey('properties', $detected);

        $css = strtolower($detected['css']);
        $this->assertStringContainsString('#ffd700', $css);
        $this->assertStringContainsString('uppercase', $css);
        $this->assertStringContainsString('7', $css);
        $this->assertStringContainsString('8px', $css);
        $this->assertStringContainsString('arial', $css);

        $props = $detected['properties'];
        $this->assertSame('#ffd700', $props['background'] ?? $props['background-color'] ?? null);
        $this->assertSame('#111111', $props['color'] ?? null);
        $this->assertSame('8px', $props['border-radius'] ?? null);
        $this->assertSame('700', $props['font-weight'] ?? null);
        $this->assertSame('uppercase', $props['text-transform'] ?? null);
        $this->assertSame('12px 24px', $props['padding'] ?? null);
        $this->assertSame('Arial, sans-serif', $props['font-family'] ?? null);
        $this->assertNotEmpty($props['box-shadow'] ?? null);
    }

    public function test_returns_null_when_the_page_has_no_styled_cta(): void
    {
        $html = '<html><body><p>Hello world</p><a href="/x">Read more</a></body></html>';

        $this->assertNull((new CtaStyleDetector)->detect($html));
    }

    public function test_approximates_image_cta_buttons_with_dominant_yellow(): void
    {
        $png = $this->solidPng(255, 215, 0);
        $dataUri = 'data:image/png;base64,'.base64_encode($png);
        $html = '<html><body><a href="/buy"><img class="pk__cta-img" src="'.$dataUri.'" alt="ADD TO CART"></a></body></html>';

        $detected = (new CtaStyleDetector)->detect($html);

        $this->assertIsArray($detected);
        $css = strtolower($detected['css']);
        $this->assertMatchesRegularExpression('/#ffd[0-9a-f]{3}|#ffc[0-9a-f]{3}|#ffe[0-9a-f]{3}/', $css);
        $this->assertStringContainsString('uppercase', $css);
        $this->assertStringContainsString('#111111', $css);
    }

    private function solidPng(int $r, int $g, int $b): string
    {
        $image = imagecreatetruecolor(40, 20);
        $color = imagecolorallocate($image, $r, $g, $b);
        imagefilledrectangle($image, 0, 0, 39, 19, $color);
        ob_start();
        imagepng($image);
        $bytes = (string) ob_get_clean();
        imagedestroy($image);

        return $bytes;
    }
}
