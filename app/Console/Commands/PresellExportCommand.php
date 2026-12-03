<?php

namespace App\Console\Commands;

use App\Services\Pages\PresellExportService;
use App\Services\Pages\VariationGeneratorService;
use Illuminate\Console\Command;

class PresellExportCommand extends Command
{
    protected $signature = 'presell:export
        {--strategy=cookie_popup : Presell strategy type}
        {--product= : Product name}
        {--language=en : Copy language}
        {--affiliate-url= : Affiliate destination URL}
        {--background-source-url= : Sales page to clone behind the cookie popup}
        {--google-global-tag= : Google global tag ID or HTML snippet}
        {--google-action-tag= : Google conversion send_to or HTML snippet}
        {--discount : Enable the fake discount on the cookie popup}
        {--timer : Enable the countdown timer on the cookie popup}
        {--background-mode=html : Background mode (html or screenshot)}
        {--variation=v1 : Variation id (v1, v2, or v3)}
        {--inline-images : Inline images as data URIs (single HTML file)}
        {--no-match-button-style : Do not copy the sales page CTA style onto Accept}
        {--seo : Emit indexable SEO markup instead of noindex}
        {--track-script= : Optional Flow Hub t.js tag}
        {--out= : Output directory or .zip path}';

    protected $description = 'Compile a presell page with the Studio generator and write HTML/ZIP files';

    public function handle(VariationGeneratorService $generator, PresellExportService $exporter): int
    {
        $product = trim((string) $this->option('product'));
        $affiliateUrl = trim((string) $this->option('affiliate-url'));
        $out = trim((string) $this->option('out'));

        if ($product === '' || $affiliateUrl === '' || $out === '') {
            $this->error('The --product, --affiliate-url, and --out options are required.');

            return self::FAILURE;
        }

        $variationId = strtolower(trim((string) $this->option('variation') ?: 'v1'));
        $inlineImages = (bool) $this->option('inline-images');

        $input = [
            'strategyType' => (string) $this->option('strategy'),
            'productName' => $product,
            'language' => (string) $this->option('language'),
            'affiliateUrl' => $affiliateUrl,
            'backgroundSourceUrl' => trim((string) $this->option('background-source-url')),
            'googleGlobalTag' => (string) $this->option('google-global-tag'),
            'googleActionTag' => (string) $this->option('google-action-tag'),
            'seoEnabled' => (bool) $this->option('seo'),
            'showDiscount' => (bool) $this->option('discount'),
            'showTimer' => (bool) $this->option('timer'),
            'backgroundMode' => (string) $this->option('background-mode'),
            'matchSalesPageButtonStyle' => ! (bool) $this->option('no-match-button-style'),
            'inlineImages' => $inlineImages,
        ];

        $trackScript = trim((string) $this->option('track-script'));

        $this->info('Generating presell variations…');
        $variations = $generator->generateVariations($input);
        $variation = collect($variations)->first(fn (array $item): bool => ($item['id'] ?? '') === $variationId) ?? $variations[0] ?? null;
        if (! is_array($variation)) {
            $this->error('The generator did not return a variation.');

            return self::FAILURE;
        }

        if ($trackScript !== '') {
            $variation['flowhubTrackScript'] = $trackScript;
        }

        $bundle = $exporter->build($variation, $inlineImages);
        $warning = $variation['backgroundWarning'] ?? null;
        if (is_string($warning) && $warning !== '') {
            $this->warn($warning);
        }
        $assetWarning = $bundle['warning'] ?? null;
        if (is_string($assetWarning) && $assetWarning !== '') {
            $this->warn($assetWarning);
        }

        if (str_ends_with(strtolower($out), '.zip')) {
            $parent = dirname($out);
            if ($parent !== '' && $parent !== '.' && ! is_dir($parent)) {
                mkdir($parent, 0755, true);
            }
            file_put_contents($out, $exporter->zip($bundle['files']));
            $this->info('Wrote ZIP to '.$out.' ('.strlen($bundle['html']).' bytes of HTML).');
        } else {
            $exporter->writeDirectory($out, $bundle['files']);
            $this->info('Wrote '.count($bundle['files']).' files to '.$out);
        }

        return self::SUCCESS;
    }
}
