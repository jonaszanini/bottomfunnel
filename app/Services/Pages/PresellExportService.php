<?php

namespace App\Services\Pages;

use App\Models\Page;
use App\Services\Pages\Compiler\PresellCompilerEngine;
use RuntimeException;
use ZipArchive;

class PresellExportService
{
    /**
     * Saved-page assets live on the public disk and are served at /storage/...
     * after `php artisan storage:link`. Paths on disk use DIRECTORY_SEPARATOR
     * so this works on Windows XAMPP and Linux Hostinger.
     */
    public const STORAGE_DIR = 'presell-pages';

    public function __construct(
        protected PresellCompilerEngine $compiler,
        protected PresellImageAssetService $images,
    ) {}

    /**
     * Compile a variation into either a ZIP-ready file map (default) or a single inlined HTML file.
     *
     * @param  array<string, mixed>  $variation
     * @return array{html: string, files: array<string, string>, inline: bool, warning: ?string}
     */
    public function build(array $variation, bool $inlineImages = false, ?string $urlPrefix = null): array
    {
        $backgroundHtml = (string) ($variation['backgroundHtml'] ?? '');
        $files = [];
        $warning = null;

        if ($backgroundHtml !== '') {
            $materialized = $this->images->materialize($backgroundHtml, $inlineImages, $urlPrefix);
            $variation['backgroundHtml'] = $materialized['html'];
            $files = $materialized['files'];
            $warning = $materialized['warning'] ?? null;

            if (! $inlineImages) {
                $variation['backgroundFrameSrc'] = $this->backgroundFrameSrc($urlPrefix);
            }
        }

        $html = $this->compiler->compile($variation);

        if (! $inlineImages && isset($variation['backgroundFrameSrc'])) {
            $files['bg.html'] = $this->compiler->backgroundDocument((string) $variation['backgroundHtml']);
        }

        $files['index.html'] = $html;

        return [
            'html' => $html,
            'files' => $files,
            'inline' => $inlineImages,
            'warning' => $warning,
        ];
    }

    public function zip(array $files): string
    {
        $tmp = tempnam(sys_get_temp_dir(), 'presell-zip-');
        if ($tmp === false) {
            throw new RuntimeException('Unable to create a temporary file for the ZIP export.');
        }

        $zip = new ZipArchive;
        if ($zip->open($tmp, ZipArchive::OVERWRITE) !== true) {
            @unlink($tmp);
            throw new RuntimeException('Unable to open a ZIP archive for the presell export.');
        }

        foreach ($files as $name => $contents) {
            $zip->addFromString(str_replace('\\', '/', (string) $name), $contents);
        }
        $zip->close();

        $data = file_get_contents($tmp);
        @unlink($tmp);
        if ($data === false) {
            throw new RuntimeException('Unable to read the generated ZIP export.');
        }

        return $data;
    }

    /**
     * Persist file-based assets for a saved Flow Hub page and return compiled HTML
     * that references them via public /storage URLs.
     *
     * @param  array<string, mixed>  $variation
     * @return array{html: string, files: array<string, string>, inline: bool, warning: ?string}
     */
    public function persistForPage(Page $page, array $variation): array
    {
        $urlPrefix = '/storage/'.self::STORAGE_DIR.'/'.$page->id;
        $bundle = $this->build($variation, false, $urlPrefix);

        $root = storage_path('app'.DIRECTORY_SEPARATOR.'public'.DIRECTORY_SEPARATOR.self::STORAGE_DIR.DIRECTORY_SEPARATOR.$page->id);
        if (! is_dir($root) && ! mkdir($root, 0755, true) && ! is_dir($root)) {
            throw new RuntimeException('Unable to create presell asset directory: '.$root);
        }

        foreach ($bundle['files'] as $relative => $contents) {
            $relativeFs = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, (string) $relative);
            $path = $root.DIRECTORY_SEPARATOR.$relativeFs;
            $parent = dirname($path);
            if (! is_dir($parent) && ! mkdir($parent, 0755, true) && ! is_dir($parent)) {
                throw new RuntimeException('Unable to create presell asset directory: '.$parent);
            }
            file_put_contents($path, $contents);
        }

        return $bundle;
    }

    /**
     * Write a file map to a directory using DIRECTORY_SEPARATOR.
     *
     * @param  array<string, string>  $files
     */
    public function writeDirectory(string $directory, array $files): void
    {
        $directory = rtrim($directory, '/\\');
        if (! is_dir($directory) && ! mkdir($directory, 0755, true) && ! is_dir($directory)) {
            throw new RuntimeException('Unable to create export directory: '.$directory);
        }

        foreach ($files as $relative => $contents) {
            $relativeFs = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, (string) $relative);
            $path = $directory.DIRECTORY_SEPARATOR.$relativeFs;
            $parent = dirname($path);
            if (! is_dir($parent) && ! mkdir($parent, 0755, true) && ! is_dir($parent)) {
                throw new RuntimeException('Unable to create export directory: '.$parent);
            }
            file_put_contents($path, $contents);
        }
    }

    public function downloadFilename(array $variation, bool $inlineImages): string
    {
        $product = strtolower(trim((string) ($variation['productName'] ?? 'presell')));
        $safe = preg_replace('/[^a-z0-9]+/', '-', $product) ?: 'presell';
        $variationId = strtolower((string) ($variation['id'] ?? 'v1'));
        $ext = $inlineImages ? 'html' : 'zip';

        return $safe.'-presell-'.$variationId.'.'.$ext;
    }

    protected function backgroundFrameSrc(?string $urlPrefix): string
    {
        if ($urlPrefix === null || $urlPrefix === '') {
            return 'bg.html';
        }

        return rtrim(str_replace('\\', '/', $urlPrefix), '/').'/bg.html';
    }
}
