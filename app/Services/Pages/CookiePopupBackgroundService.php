<?php

namespace App\Services\Pages;

use App\Services\Pages\Cloner\PageCrawlerService;
use DOMDocument;
use DOMElement;
use DOMXPath;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Throwable;

class CookiePopupBackgroundService
{
    public const FETCH_TIMEOUT_SECONDS = 15;

    public const MAX_INLINE_BYTES = 3145728;

    public const MAX_STYLESHEET_BYTES = 524288;

    public const MAX_INLINE_IMAGES = 20;

    /** @var array<string, array{html: string, warning: ?string, mode: string, ctaStyle: ?array, ctaStyleWarning: ?string}> */
    protected array $requestCache = [];

    /** @var array<string, array{html: string, warning: ?string}> */
    protected array $fetchCache = [];

    protected int $inlinedBytes = 0;

    protected int $inlinedImages = 0;

    public function __construct(
        protected PageCrawlerService $crawler,
        protected HtmlSanitizer $sanitizer,
        protected CtaStyleDetector $ctaStyles = new CtaStyleDetector,
    ) {}

    /**
     * Full-page screenshots need a local Chromium/Playwright binary. That path is
     * already optional in the 1-Click Cloner and is not reliable on Hostinger
     * shared hosting (CloudLinux LVE), so screenshot mode stays disabled.
     */
    public function isScreenshotAvailable(): bool
    {
        return false;
    }

    /**
     * Fetch, sanitize, and cache a cookie-popup background for this request.
     *
     * @param  array{inlineImages?: bool, matchButtonStyle?: bool}  $options
     * @return array{html: string, warning: ?string, mode: string, ctaStyle: ?array, ctaStyleWarning: ?string}
     */
    public function prepare(string $url, string $mode = 'html', array $options = []): array
    {
        $url = trim($url);
        $mode = $mode === 'screenshot' ? 'screenshot' : 'html';
        $inlineImages = (bool) ($options['inlineImages'] ?? false);
        $matchButtonStyle = (bool) ($options['matchButtonStyle'] ?? true);
        $cacheKey = $mode.'|'.($inlineImages ? 'inline' : 'files').'|'.($matchButtonStyle ? 'match' : 'nomatch').'|'.$url;

        if (isset($this->requestCache[$cacheKey])) {
            return $this->requestCache[$cacheKey];
        }

        $warnings = [];
        $effectiveMode = 'html';

        if ($mode === 'screenshot' && ! $this->isScreenshotAvailable()) {
            $warnings[] = 'Screenshot capture is not available on Hostinger shared hosting. Using cloned HTML instead.';
        }

        $fetched = $this->fetchAndSanitize($url, $inlineImages);
        if ($fetched['warning'] !== null && $fetched['warning'] !== '') {
            $warnings[] = $fetched['warning'];
        }

        $ctaStyle = null;
        $ctaStyleWarning = null;
        if ($matchButtonStyle && $fetched['html'] !== '') {
            $ctaStyle = $this->ctaStyles->detect(
                $fetched['html'],
                function (string $url): ?string {
                    $decoded = html_entity_decode($url, ENT_QUOTES | ENT_HTML5);
                    $binary = $this->fetchBinaryAsset($decoded);

                    return $binary === null ? null : $binary[0];
                }
            );
            if ($ctaStyle === null) {
                $ctaStyleWarning = 'Could not match the sales page button style. Using the default Accept button style.';
                $warnings[] = $ctaStyleWarning;
            }
        }

        $prepared = [
            'html' => $fetched['html'],
            'warning' => $warnings === [] ? null : implode(' ', $warnings),
            'mode' => $effectiveMode,
            'ctaStyle' => $ctaStyle,
            'ctaStyleWarning' => $ctaStyleWarning,
        ];

        $this->requestCache[$cacheKey] = $prepared;

        return $prepared;
    }

    /**
     * @return array{html: string, warning: ?string}
     */
    protected function fetchAndSanitize(string $url, bool $inlineImages = false): array
    {
        if ($url === '') {
            return [
                'html' => '',
                'warning' => 'No background source URL was provided. Using the default template background.',
            ];
        }

        $fetchKey = ($inlineImages ? 'inline|' : 'files|').$url;
        if (isset($this->fetchCache[$fetchKey])) {
            return $this->fetchCache[$fetchKey];
        }

        try {
            $this->crawler->validateUrlSecurity($url);
        } catch (Throwable $e) {
            throw $e;
        }

        try {
            $crawled = $this->crawler->crawl($url, false, self::FETCH_TIMEOUT_SECONDS, null, false);
        } catch (Throwable $e) {
            if (str_contains($e->getMessage(), 'SSRF blocked')) {
                throw $e;
            }

            $result = [
                'html' => '',
                'warning' => $this->friendlyFetchWarning($url, $e),
            ];
            $this->fetchCache[$fetchKey] = $result;

            return $result;
        }

        $rawHtml = (string) ($crawled['html'] ?? '');
        $finalUrl = (string) ($crawled['finalUrl'] ?? $url);

        $this->inlinedBytes = 0;
        $this->inlinedImages = 0;

        $result = [
            'html' => $this->sanitizeAndMakeSelfContained($rawHtml, $finalUrl, $inlineImages),
            'warning' => null,
        ];
        $this->fetchCache[$fetchKey] = $result;

        return $result;
    }

    protected function friendlyFetchWarning(string $url, Throwable $e): string
    {
        $message = $e->getMessage();

        if ($e instanceof ConnectionException || str_contains(strtolower($message), 'timed out') || str_contains(strtolower($message), 'timeout')) {
            return "Could not fetch the background page from {$url}: the request timed out after ".self::FETCH_TIMEOUT_SECONDS.' seconds. Using the default template background.';
        }

        if (preg_match('/status code (\d+)/i', $message, $matches) === 1) {
            return "Could not fetch the background page from {$url} (HTTP {$matches[1]}). Using the default template background.";
        }

        if (str_contains(strtolower($message), 'blocked') || str_contains($message, '403') || str_contains($message, '401')) {
            return "Could not fetch the background page from {$url}: the remote host blocked the request. Using the default template background.";
        }

        return "Could not fetch the background page from {$url}. Using the default template background.";
    }

    protected function sanitizeAndMakeSelfContained(string $html, string $sourceUrl, bool $inlineImages = false): string
    {
        $clean = $this->sanitizer->stripThirdPartyTrackers($html);

        $dom = new DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="utf-8" ?>'.$clean, LIBXML_NOERROR | LIBXML_NOWARNING | LIBXML_NONET);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $xpath = new DOMXPath($dom);

        $this->stripInteractiveAndUnsafeNodes($dom, $xpath);
        $this->stripEventHandlersAndMetaRefresh($xpath);
        $this->neutralizeAnchors($xpath);
        $this->absolutizeAndInlineAssets($dom, $xpath, $sourceUrl, $inlineImages);

        return $this->extractEmbeddableFragment($dom);
    }

    protected function stripInteractiveAndUnsafeNodes(DOMDocument $dom, DOMXPath $xpath): void
    {
        $removeTags = ['script', 'noscript', 'iframe', 'object', 'embed', 'applet', 'input', 'textarea', 'select', 'base'];
        foreach ($removeTags as $tag) {
            $nodes = $xpath->query('//'.$tag);
            if (! $nodes) {
                continue;
            }
            $toRemove = [];
            foreach ($nodes as $node) {
                $toRemove[] = $node;
            }
            foreach ($toRemove as $node) {
                $node->parentNode?->removeChild($node);
            }
        }

        $forms = $xpath->query('//form');
        if ($forms) {
            $formList = [];
            foreach ($forms as $form) {
                $formList[] = $form;
            }
            foreach ($formList as $form) {
                if (! $form instanceof DOMElement) {
                    continue;
                }
                $wrapper = $dom->createElement('div');
                while ($form->firstChild) {
                    $wrapper->appendChild($form->firstChild);
                }
                $form->parentNode?->replaceChild($wrapper, $form);
            }
        }

        $buttons = $xpath->query('//button');
        if ($buttons) {
            $buttonList = [];
            foreach ($buttons as $button) {
                $buttonList[] = $button;
            }
            foreach ($buttonList as $button) {
                if (! $button instanceof DOMElement) {
                    continue;
                }
                $span = $dom->createElement('span');
                while ($button->firstChild) {
                    $span->appendChild($button->firstChild);
                }
                if ($button->hasAttribute('class')) {
                    $span->setAttribute('class', $button->getAttribute('class'));
                }
                if ($button->hasAttribute('style')) {
                    $span->setAttribute('style', $button->getAttribute('style'));
                }
                $button->parentNode?->replaceChild($span, $button);
            }
        }
    }

    protected function stripEventHandlersAndMetaRefresh(DOMXPath $xpath): void
    {
        $metaRefreshes = $xpath->query('//meta[translate(@http-equiv, "REFSH", "refsh")="refresh"]');
        if ($metaRefreshes) {
            $toRemove = [];
            foreach ($metaRefreshes as $meta) {
                $toRemove[] = $meta;
            }
            foreach ($toRemove as $meta) {
                $meta->parentNode?->removeChild($meta);
            }
        }

        $all = $xpath->query('//*');
        if (! $all) {
            return;
        }

        foreach ($all as $el) {
            if (! $el instanceof DOMElement) {
                continue;
            }

            $remove = [];
            foreach ($el->attributes as $attribute) {
                $name = strtolower($attribute->name);
                if (str_starts_with($name, 'on')) {
                    $remove[] = $attribute->name;

                    continue;
                }
                if (in_array($name, ['href', 'src', 'action', 'xlink:href', 'poster'], true)
                    && preg_match('/^\s*(javascript|vbscript|data\s*:\s*text\/html)/i', $attribute->value) === 1) {
                    $remove[] = $attribute->name;
                }
            }
            foreach ($remove as $name) {
                $el->removeAttribute($name);
            }
        }
    }

    protected function neutralizeAnchors(DOMXPath $xpath): void
    {
        $anchors = $xpath->query('//a');
        if (! $anchors) {
            return;
        }

        foreach ($anchors as $a) {
            if (! $a instanceof DOMElement) {
                continue;
            }
            $a->setAttribute('href', '#');
            $a->removeAttribute('target');
            $a->setAttribute('rel', 'nofollow noopener');
            $a->setAttribute('tabindex', '-1');
        }
    }

    protected function absolutizeAndInlineAssets(DOMDocument $dom, DOMXPath $xpath, string $sourceUrl, bool $inlineImages = false): void
    {
        $links = $xpath->query('//link[@href]');
        if ($links) {
            $linkList = [];
            foreach ($links as $link) {
                $linkList[] = $link;
            }
            foreach ($linkList as $link) {
                if (! $link instanceof DOMElement) {
                    continue;
                }

                $rawHref = $link->getAttribute('href');
                if ($rawHref === '' || str_starts_with($rawHref, 'data:')) {
                    continue;
                }

                $absHref = $this->crawler->resolveAbsoluteUrl($rawHref, $sourceUrl);
                if (! $this->crawler->isSafeUrl($absHref)) {
                    $link->parentNode?->removeChild($link);

                    continue;
                }

                $rel = strtolower($link->getAttribute('rel'));
                if (str_contains($rel, 'stylesheet')) {
                    $css = $this->fetchTextAsset($absHref, self::MAX_STYLESHEET_BYTES);
                    if ($css !== null) {
                        $style = $dom->createElement('style');
                        $style->textContent = $this->rewriteCssUrls($css, $absHref);
                        $link->parentNode?->replaceChild($style, $link);

                        continue;
                    }
                }

                $link->setAttribute('href', $absHref);
            }
        }

        $styleElements = $xpath->query('//style');
        if ($styleElements) {
            foreach ($styleElements as $styleEl) {
                if ($styleEl instanceof DOMElement) {
                    $css = $styleEl->textContent;
                    $rewritten = $this->rewriteCssUrls($css, $sourceUrl);
                    if ($rewritten !== $css) {
                        $styleEl->textContent = $rewritten;
                    }
                }
            }
        }

        $elementsWithStyle = $xpath->query('//*[@style]');
        if ($elementsWithStyle) {
            foreach ($elementsWithStyle as $el) {
                if ($el instanceof DOMElement) {
                    $inlineStyle = $el->getAttribute('style');
                    $rewritten = $this->rewriteCssUrls($inlineStyle, $sourceUrl);
                    if ($rewritten !== $inlineStyle) {
                        $el->setAttribute('style', $rewritten);
                    }
                }
            }
        }

        $media = $xpath->query('//img | //source');
        if (! $media) {
            return;
        }

        foreach ($media as $el) {
            if (! $el instanceof DOMElement) {
                continue;
            }

            $lazySrc = $el->getAttribute('data-src')
                ?: $el->getAttribute('data-lazy-src')
                ?: $el->getAttribute('data-original');
            if ($lazySrc !== '' && $el->getAttribute('src') === '') {
                $el->setAttribute('src', $lazySrc);
            }

            if ($el->hasAttribute('srcset')) {
                $el->setAttribute('srcset', $this->rewriteSrcset($el->getAttribute('srcset'), $sourceUrl));
            }

            if (! $el->hasAttribute('src')) {
                continue;
            }

            $src = $el->getAttribute('src');
            if ($src === '' || str_starts_with($src, 'data:')) {
                continue;
            }

            $absSrc = $this->crawler->resolveAbsoluteUrl($src, $sourceUrl);
            if (! $this->crawler->isSafeUrl($absSrc)) {
                $el->removeAttribute('src');

                continue;
            }

            if ($this->sanitizer->isTrackingUrl($absSrc) || $this->looksLikeTrackingPixel($el)) {
                $el->parentNode?->removeChild($el);

                continue;
            }

            $dataUri = $inlineImages ? $this->maybeInlineImage($absSrc) : null;
            $el->setAttribute('src', $dataUri ?? $absSrc);
        }
    }

    protected function looksLikeTrackingPixel(DOMElement $img): bool
    {
        $width = (int) $img->getAttribute('width');
        $height = (int) $img->getAttribute('height');

        return ($width === 1 && $height === 1) || ($width === 0 && $height === 1) || ($width === 1 && $height === 0);
    }

    protected function maybeInlineImage(string $url): ?string
    {
        if ($this->inlinedImages >= self::MAX_INLINE_IMAGES || $this->inlinedBytes >= self::MAX_INLINE_BYTES) {
            return null;
        }

        $path = parse_url($url, PHP_URL_PATH) ?: '';
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        if (in_array($ext, ['svg', 'svgz'], true)) {
            return null;
        }

        $fetched = $this->fetchBinaryAsset($url);
        if ($fetched === null) {
            return null;
        }

        [$bytes, $contentType] = $fetched;
        $size = strlen($bytes);
        if ($size === 0 || ($this->inlinedBytes + $size) > self::MAX_INLINE_BYTES) {
            return null;
        }

        $mime = strtolower(trim(explode(';', $contentType)[0]));
        $allowed = [
            'image/jpeg' => 'image/jpeg',
            'image/jpg' => 'image/jpeg',
            'image/png' => 'image/png',
            'image/gif' => 'image/gif',
            'image/webp' => 'image/webp',
        ];
        if ($mime === '' || $mime === 'application/octet-stream') {
            $extMap = ['png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'gif' => 'image/gif', 'webp' => 'image/webp'];
            $mime = $extMap[$ext] ?? '';
        }
        if (! isset($allowed[$mime])) {
            return null;
        }

        $this->inlinedBytes += $size;
        $this->inlinedImages++;

        return 'data:'.$allowed[$mime].';base64,'.base64_encode($bytes);
    }

    protected function fetchTextAsset(string $url, int $maxBytes): ?string
    {
        $binary = $this->fetchBinaryAsset($url, $maxBytes);

        return $binary === null ? null : $binary[0];
    }

    /**
     * @return array{0: string, 1: string}|null
     */
    protected function fetchBinaryAsset(string $url, int $maxBytes = 1048576): ?array
    {
        try {
            if (! $this->crawler->isSafeUrl($url)) {
                return null;
            }

            $response = Http::withoutVerifying()
                ->withOptions(['verify' => false, 'allow_redirects' => false])
                ->connectTimeout(2)
                ->timeout(5)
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
                    ->connectTimeout(2)
                    ->timeout(5)
                    ->get($next);
            }

            if (! $response->successful()) {
                return null;
            }

            $length = (int) $response->header('Content-Length');
            if ($length > $maxBytes) {
                return null;
            }

            $body = $response->body();
            if (strlen($body) > $maxBytes) {
                return null;
            }

            return [$body, (string) $response->header('Content-Type')];
        } catch (Throwable) {
            return null;
        }
    }

    protected function rewriteCssUrls(string $css, string $baseUrl): string
    {
        $css = preg_replace_callback('/url\(\s*(["\']?)([^)"\']+)\1\s*\)/i', function (array $matches) use ($baseUrl): string {
            $quote = $matches[1];
            $url = trim($matches[2]);

            if (str_starts_with($url, 'data:') || str_starts_with($url, '#')) {
                return $matches[0];
            }

            $abs = $this->crawler->resolveAbsoluteUrl($url, $baseUrl);
            if (! $this->crawler->isSafeUrl($abs)) {
                return $matches[0];
            }

            return "url({$quote}{$abs}{$quote})";
        }, $css) ?? $css;

        return preg_replace_callback('/@import\s+(["\'])([^"\']+)\1/i', function (array $matches) use ($baseUrl): string {
            $quote = $matches[1];
            $url = trim($matches[2]);
            $abs = $this->crawler->resolveAbsoluteUrl($url, $baseUrl);
            if (! $this->crawler->isSafeUrl($abs)) {
                return $matches[0];
            }

            return "@import {$quote}{$abs}{$quote}";
        }, $css) ?? $css;
    }

    protected function rewriteSrcset(string $srcset, string $baseUrl): string
    {
        $parts = explode(',', $srcset);
        $rewritten = [];

        foreach ($parts as $part) {
            $trimmed = trim($part);
            if ($trimmed === '') {
                continue;
            }
            if (preg_match('/^(\S+)(\s+.+)?$/', $trimmed, $matches) !== 1) {
                $rewritten[] = $trimmed;

                continue;
            }
            $url = $matches[1];
            $descriptor = $matches[2] ?? '';
            if (str_starts_with($url, 'data:')) {
                $rewritten[] = $trimmed;

                continue;
            }
            $abs = $this->crawler->resolveAbsoluteUrl($url, $baseUrl);
            $rewritten[] = ($this->crawler->isSafeUrl($abs) ? $abs : $url).$descriptor;
        }

        return implode(', ', $rewritten);
    }

    protected function extractEmbeddableFragment(DOMDocument $dom): string
    {
        $parts = [];
        $head = $dom->getElementsByTagName('head')->item(0);
        if ($head instanceof DOMElement) {
            foreach ($head->childNodes as $child) {
                if (! $child instanceof DOMElement) {
                    continue;
                }
                $tag = strtolower($child->tagName);
                if ($tag === 'style' || ($tag === 'link' && str_contains(strtolower($child->getAttribute('rel')), 'stylesheet'))) {
                    $parts[] = $dom->saveHTML($child);
                }
            }
        }

        $body = $dom->getElementsByTagName('body')->item(0);
        if ($body instanceof DOMElement) {
            foreach ($body->childNodes as $child) {
                $parts[] = $dom->saveHTML($child);
            }
        }

        return trim(implode("\n", $parts));
    }
}
