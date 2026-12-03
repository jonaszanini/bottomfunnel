<?php

namespace Tests\Unit\Pages;

use App\Services\Pages\Cloner\PageCrawlerService;
use App\Services\Pages\PresellImageAssetService;
use Tests\TestCase;

class PresellImageAssetServiceTest extends TestCase
{
    public function test_sanitize_svg_strips_script_onload_foreign_object_and_javascript_hrefs(): void
    {
        $raw = (string) file_get_contents(base_path('tests/Fixtures/malicious-cta.svg'));
        $service = app(PresellImageAssetService::class);

        $clean = $service->sanitizeSvg($raw);

        $this->assertNotNull($clean);
        $this->assertStringContainsString('<circle', $clean);
        $this->assertStringContainsString('#ff0000', $clean);
        $this->assertStringNotContainsString('<script', $clean);
        $this->assertStringNotContainsString('onload', $clean);
        $this->assertStringNotContainsString('foreignObject', $clean);
        $this->assertStringNotContainsString('iframe', $clean);
        $this->assertStringNotContainsString('javascript:', $clean);
        $this->assertStringNotContainsString('evil.test', $clean);
        $this->assertStringNotContainsString('<use', $clean);
    }

    public function test_sanitize_svg_returns_null_when_parsing_fails(): void
    {
        $service = new PresellImageAssetService(app(PageCrawlerService::class));

        $this->assertNull($service->sanitizeSvg('<svg><not-closed>'));
        $this->assertNull($service->sanitizeSvg('not-an-svg'));
    }
}
