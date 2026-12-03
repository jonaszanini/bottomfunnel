<?php

namespace App\Services\Pages;

use App\Services\Pages\Cloner\PageCrawlerService;
use DOMDocument;
use DOMElement;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Throwable;

class PresellImageAssetService
{
    public const MAX_WIDTH = 1400;

    public const WEBP_QUALITY = 75;

    public const JPEG_QUALITY = 75;

    public const MAX_ASSET_BYTES = 3145728;

    public const ABOVE_FOLD_IMAGES = 2;

    public const MAX_SVG_BYTES = 24576;

    public const MAX_IMAGES = 40;

    public const MAX_DOWNLOAD_SECONDS = 25.0;

    public function __construct(
        protected PageCrawlerService $crawler,
    ) {}

    /**
     * Download images referenced by HTML, convert/compress them, rewrite URLs, and add lazy-loading.
     *
     * @return array{html: string, files: array<string, string>, warning: ?string}
     */
    public function materialize(string $html, bool $inline, ?string $urlPrefix = null): array
    {
        $urls = $this->collectImageUrls($html);
        $files = [];
        $replacements = [];
        $droppedCssUrls = [];
        $index = 1;
        $attempted = 0;
        $started = $this->now();
        $hitBudget = false;

        foreach ($urls as $url) {
            if ($attempted >= self::MAX_IMAGES || ($this->now() - $started) >= self::MAX_DOWNLOAD_SECONDS) {
                $hitBudget = true;
                break;
            }
            $attempted++;

            $fetched = $this->fetchImage(html_entity_decode($url, ENT_QUOTES | ENT_HTML5));
            if ($fetched === null) {
                continue;
            }

            [$bytes, $mime] = $fetched;
            $path = (string) parse_url(html_entity_decode($url, ENT_QUOTES | ENT_HTML5), PHP_URL_PATH);
            $isSvg = str_contains($mime, 'svg') || str_ends_with(strtolower($path), '.svg');
            if ($isSvg && strlen($bytes) > self::MAX_SVG_BYTES) {
                $droppedCssUrls[] = $url;

                continue;
            }

            if ($isSvg) {
                $cleanSvg = $this->sanitizeSvg($bytes);
                if ($cleanSvg === null) {
                    continue;
                }
                $processed = [
                    'bytes' => $cleanSvg,
                    'mime' => 'image/svg+xml',
                    'extension' => 'svg',
                ];
            } else {
                $processed = $this->convertOrCompress($bytes, $mime);
            }
            $outBytes = $processed['bytes'];
            $extension = $processed['extension'];
            $outMime = $processed['mime'];

            if ($inline) {
                $replacements[$url] = 'data:'.$outMime.';base64,'.base64_encode($outBytes);

                continue;
            }

            $filename = 'img-'.str_pad((string) $index, 2, '0', STR_PAD_LEFT).'.'.$extension;
            $index++;
            $relative = 'assets/'.$filename;
            $files[$relative] = $outBytes;
            $replacements[$url] = $this->publicPath($relative, $urlPrefix);
        }

        uksort($replacements, fn (string $a, string $b): int => strlen($b) <=> strlen($a));

        foreach ($replacements as $from => $to) {
            $html = str_replace($from, $to, $html);
        }

        foreach ($droppedCssUrls as $url) {
            $quoted = preg_quote($url, '/');
            $html = preg_replace('/url\(\s*[\'"]?'.$quoted.'[\'"]?\s*\)/i', 'none', $html) ?? $html;
        }

        $html = $this->applyLazyLoading($html);

        $warning = null;
        if ($hitBudget) {
            $warning = 'Stopped downloading images after '.self::MAX_IMAGES.' files or '.((int) self::MAX_DOWNLOAD_SECONDS).' seconds. Remaining images still use the original vendor URLs.';
        }

        return [
            'html' => $html,
            'files' => $files,
            'warning' => $warning,
        ];
    }

    /**
     * @return list<string>
     */
    public function collectImageUrls(string $html): array
    {
        $urls = [];

        if (preg_match_all('/<(?:img|source)\b[^>]*\bsrc=["\'](https?:\/\/[^"\']+)["\']/i', $html, $matches) > 0) {
            foreach ($matches[1] as $url) {
                $urls[] = $url;
            }
        }

        if (preg_match_all('/\bsrcset=["\']([^"\']+)["\']/i', $html, $srcsets) > 0) {
            foreach ($srcsets[1] as $srcset) {
                foreach (explode(',', $srcset) as $part) {
                    $url = trim(explode(' ', trim($part))[0]);
                    if (str_starts_with($url, 'http://') || str_starts_with($url, 'https://')) {
                        $urls[] = $url;
                    }
                }
            }
        }

        if (preg_match_all('/url\(\s*[\'"]?(https?:\/\/[^\'")\s]+)[\'"]?\s*\)/i', $html, $cssUrls) > 0) {
            foreach ($cssUrls[1] as $url) {
                $urls[] = $url;
            }
        }

        $unique = [];
        foreach ($urls as $url) {
            if (str_starts_with($url, 'data:')) {
                continue;
            }
            $decoded = html_entity_decode($url, ENT_QUOTES | ENT_HTML5);
            if (! $this->crawler->isSafeUrl($decoded)) {
                continue;
            }
            $path = strtolower((string) parse_url($decoded, PHP_URL_PATH));
            $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
            if ($ext !== '' && in_array($ext, ['css', 'js', 'woff', 'woff2', 'ttf', 'eot', 'otf', 'html', 'htm'], true)) {
                continue;
            }
            $unique[$url] = true;
        }

        return array_keys($unique);
    }

    /**
     * @return array{0: string, 1: string}|null
     */
    protected function fetchImage(string $url): ?array
    {
        try {
            $response = Http::withoutVerifying()
                ->withOptions(['verify' => false, 'allow_redirects' => false])
                ->connectTimeout(3)
                ->timeout(8)
                ->retry([100, 250], 0, function (Throwable $exception): bool {
                    return $exception instanceof ConnectionException
                        || ($exception instanceof RequestException
                            && ($exception->response?->serverError() || $exception->response?->status() === 429));
                })
                ->get($url);

            if ($response->redirect()) {
                $location = $response->header('Location');
                if (! $location) {
                    return null;
                }
                $next = $this->crawler->resolveAbsoluteUrl($location, $url);
                if (! $this->crawler->isSafeUrl($next)) {
                    return null;
                }
                $response = Http::withoutVerifying()
                    ->withOptions(['verify' => false, 'allow_redirects' => false])
                    ->connectTimeout(3)
                    ->timeout(8)
                    ->get($next);
            }

            if (! $response->successful()) {
                return null;
            }

            $length = (int) $response->header('Content-Length');
            if ($length > self::MAX_ASSET_BYTES) {
                return null;
            }

            $body = $response->body();
            if ($body === '' || strlen($body) > self::MAX_ASSET_BYTES) {
                return null;
            }

            $mime = strtolower(trim(explode(';', (string) $response->header('Content-Type'))[0]));
            if ($mime === '' || $mime === 'application/octet-stream') {
                $path = parse_url($url, PHP_URL_PATH) ?: '';
                $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
                $extMap = [
                    'png' => 'image/png',
                    'jpg' => 'image/jpeg',
                    'jpeg' => 'image/jpeg',
                    'gif' => 'image/gif',
                    'webp' => 'image/webp',
                    'svg' => 'image/svg+xml',
                ];
                $mime = $extMap[$ext] ?? '';
            }

            if (! str_starts_with($mime, 'image/')) {
                return null;
            }

            return [$body, $mime];
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * @return array{bytes: string, mime: string, extension: string}
     */
    public function convertOrCompress(string $bytes, string $mime): array
    {
        $mime = strtolower(trim(explode(';', $mime)[0]));
        if ($mime === 'image/svg+xml' || $mime === 'image/svg') {
            $clean = $this->sanitizeSvg($bytes);
            if ($clean === null) {
                return ['bytes' => '', 'mime' => 'image/svg+xml', 'extension' => 'svg'];
            }

            return ['bytes' => $clean, 'mime' => 'image/svg+xml', 'extension' => 'svg'];
        }
        if ($mime === 'image/gif') {
            return ['bytes' => $bytes, 'mime' => 'image/gif', 'extension' => 'gif'];
        }

        if ($this->webpSupported()) {
            $webp = $this->encodeWebp($bytes);
            if ($webp !== null) {
                return ['bytes' => $webp, 'mime' => 'image/webp', 'extension' => 'webp'];
            }
        }

        $compressed = $this->compressOriginal($bytes, $mime);
        $extension = match ($mime) {
            'image/jpeg', 'image/jpg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'bin',
        };

        return ['bytes' => $compressed, 'mime' => $mime, 'extension' => $extension];
    }

    public function webpSupported(): bool
    {
        if (function_exists('imagewebp')) {
            return true;
        }

        if (class_exists(\Imagick::class)) {
            try {
                $formats = array_map('strtoupper', \Imagick::queryFormats('WEBP') ?: []);

                return $formats !== [];
            } catch (Throwable) {
                return false;
            }
        }

        return false;
    }

    protected function encodeWebp(string $bytes): ?string
    {
        if (function_exists('imagecreatefromstring') && function_exists('imagewebp')) {
            $image = @imagecreatefromstring($bytes);
            if ($image === false) {
                return null;
            }

            $image = $this->resizeIfNeeded($image);
            imagepalettetotruecolor($image);
            imagealphablending($image, true);
            imagesavealpha($image, true);

            ob_start();
            $ok = imagewebp($image, null, self::WEBP_QUALITY);
            $out = (string) ob_get_clean();
            imagedestroy($image);

            return ($ok && $out !== '') ? $out : null;
        }

        if (class_exists(\Imagick::class)) {
            try {
                $imagick = new \Imagick;
                $imagick->readImageBlob($bytes);
                $width = $imagick->getImageWidth();
                if ($width > self::MAX_WIDTH) {
                    $imagick->resizeImage(self::MAX_WIDTH, 0, \Imagick::FILTER_LANCZOS, 1);
                }
                $imagick->setImageFormat('webp');
                $imagick->setImageCompressionQuality(self::WEBP_QUALITY);
                $blob = $imagick->getImageBlob();
                $imagick->clear();
                $imagick->destroy();

                return $blob !== '' ? $blob : null;
            } catch (Throwable) {
                return null;
            }
        }

        return null;
    }

    /**
     * @param  \GdImage  $image
     * @return \GdImage
     */
    protected function resizeIfNeeded($image)
    {
        $width = imagesx($image);
        $height = imagesy($image);
        if ($width <= self::MAX_WIDTH) {
            return $image;
        }

        $newWidth = self::MAX_WIDTH;
        $newHeight = max(1, (int) round($height * ($newWidth / $width)));
        $resized = imagecreatetruecolor($newWidth, $newHeight);
        imagealphablending($resized, false);
        imagesavealpha($resized, true);
        $transparent = imagecolorallocatealpha($resized, 0, 0, 0, 127);
        imagefilledrectangle($resized, 0, 0, $newWidth, $newHeight, $transparent);
        imagecopyresampled($resized, $image, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);
        imagedestroy($image);

        return $resized;
    }

    protected function compressOriginal(string $bytes, string $mime): string
    {
        if (! function_exists('imagecreatefromstring')) {
            return $bytes;
        }

        $image = @imagecreatefromstring($bytes);
        if ($image === false) {
            return $bytes;
        }

        $image = $this->resizeIfNeeded($image);
        ob_start();
        if (str_contains($mime, 'jpeg') || str_contains($mime, 'jpg')) {
            imagejpeg($image, null, self::JPEG_QUALITY);
        } elseif (str_contains($mime, 'png')) {
            imagepng($image, null, 6);
        } elseif (str_contains($mime, 'webp') && function_exists('imagewebp')) {
            imagewebp($image, null, self::WEBP_QUALITY);
        } else {
            ob_end_clean();
            imagedestroy($image);

            return $bytes;
        }
        $out = (string) ob_get_clean();
        imagedestroy($image);

        return $out !== '' ? $out : $bytes;
    }

    protected function publicPath(string $relative, ?string $urlPrefix): string
    {
        $relative = str_replace('\\', '/', $relative);
        if ($urlPrefix === null || $urlPrefix === '') {
            return $relative;
        }

        return rtrim(str_replace('\\', '/', $urlPrefix), '/').'/'.$relative;
    }

    /**
     * Strip active content from a vendor SVG. Returns null when the document cannot be parsed.
     */
    public function sanitizeSvg(string $bytes): ?string
    {
        $bytes = preg_replace('/^\xEF\xBB\xBF/', '', $bytes) ?? $bytes;
        $bytes = trim($bytes);
        if ($bytes === '') {
            return null;
        }

        $dom = new DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $loaded = $dom->loadXML($bytes, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        if ($loaded !== true || $dom->documentElement === null) {
            return null;
        }

        if (strtolower($dom->documentElement->localName) !== 'svg') {
            return null;
        }

        $elements = [];
        foreach ($dom->getElementsByTagName('*') as $node) {
            if ($node instanceof DOMElement) {
                $elements[] = $node;
            }
        }

        $removeElements = [];
        foreach ($elements as $el) {
            $tag = strtolower($el->localName);
            if (in_array($tag, ['script', 'foreignobject', 'iframe', 'embed', 'object'], true)) {
                $removeElements[] = $el;

                continue;
            }

            if (! $el->hasAttributes()) {
                continue;
            }

            $removeAttrs = [];
            $unsafeUse = false;
            foreach (iterator_to_array($el->attributes) as $attr) {
                $attrName = strtolower($attr->name);
                $localName = strtolower($attr->localName);
                if (str_starts_with($attrName, 'on') || str_starts_with($localName, 'on')) {
                    $removeAttrs[] = $attr;

                    continue;
                }
                if ($localName !== 'href' && $attrName !== 'href' && $attrName !== 'xlink:href') {
                    continue;
                }
                if ($this->isSafeSvgHref($attr->value)) {
                    continue;
                }
                $removeAttrs[] = $attr;
                if ($tag === 'use') {
                    $unsafeUse = true;
                }
            }

            foreach ($removeAttrs as $attr) {
                if ($attr->namespaceURI) {
                    $el->removeAttributeNS($attr->namespaceURI, $attr->localName);
                } else {
                    $el->removeAttribute($attr->name);
                }
            }

            if ($unsafeUse) {
                $removeElements[] = $el;
            }
        }

        foreach ($removeElements as $el) {
            $el->parentNode?->removeChild($el);
        }

        $out = $dom->saveXML($dom->documentElement);
        if (! is_string($out) || $out === '') {
            return null;
        }
        if (preg_match('/<script[\s>]/i', $out) === 1) {
            return null;
        }

        return $out;
    }

    protected function isSafeSvgHref(string $value): bool
    {
        $value = trim(html_entity_decode($value, ENT_QUOTES | ENT_HTML5));
        if ($value === '') {
            return false;
        }
        if (str_starts_with($value, '#')) {
            return true;
        }

        return str_starts_with(strtolower($value), 'data:image');
    }

    protected function now(): float
    {
        return microtime(true);
    }

    public function applyLazyLoading(string $html, int $skip = self::ABOVE_FOLD_IMAGES): string
    {
        $count = 0;

        return preg_replace_callback('/<img\b([^>]*)>/i', function (array $matches) use (&$count, $skip): string {
            $count++;
            $attrs = $matches[1];
            if ($count <= $skip) {
                return '<img'.$attrs.'>';
            }
            if (preg_match('/\bloading\s*=/i', $attrs) !== 1) {
                $attrs .= ' loading="lazy"';
            }
            if (preg_match('/\bdecoding\s*=/i', $attrs) !== 1) {
                $attrs .= ' decoding="async"';
            }

            return '<img'.$attrs.'>';
        }, $html) ?? $html;
    }
}
