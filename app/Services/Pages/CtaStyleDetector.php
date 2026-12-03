<?php

namespace App\Services\Pages;

use DOMDocument;
use DOMElement;
use DOMXPath;

class CtaStyleDetector
{
    /**
     * CSS properties copied onto the cookie popup Accept button.
     *
     * @var list<string>
     */
    public const MATCHED_PROPERTIES = [
        'background',
        'background-color',
        'background-image',
        'color',
        'border',
        'border-width',
        'border-style',
        'border-color',
        'border-radius',
        'font-family',
        'font-weight',
        'text-transform',
        'padding',
        'padding-top',
        'padding-right',
        'padding-bottom',
        'padding-left',
        'box-shadow',
    ];

    /**
     * @param  (callable(string): ?string)|null  $fetchImage  Returns raw image bytes for a URL.
     * @return array{css: string, properties: array<string, string>}|null
     */
    public function detect(string $html, ?callable $fetchImage = null): ?array
    {
        $html = trim($html);
        if ($html === '') {
            return null;
        }

        $dom = new DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="utf-8" ?>'.$html, LIBXML_NOERROR | LIBXML_NOWARNING | LIBXML_NONET);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $xpath = new DOMXPath($dom);
        $classStyles = $this->collectClassStyles($xpath);

        $groups = [];
        $nodes = $xpath->query('//a | //button | //span');
        if ($nodes) {
            foreach ($nodes as $node) {
                if (! $node instanceof DOMElement) {
                    continue;
                }

                $text = strtolower(trim(preg_replace('/\s+/', ' ', $node->textContent) ?? ''));
                $classAttr = strtolower(trim($node->getAttribute('class')));
                $classes = array_values(array_filter(preg_split('/\s+/', $classAttr) ?: []));
                $tag = strtolower($node->tagName);

                $score = $this->scoreCandidate($text, $classes, $node);
                if ($score < 1) {
                    continue;
                }

                $style = $this->resolveStyle($node, $tag, $classes, $classStyles);
                if (! $this->hasVisibleBackground($style)) {
                    $imageSrc = $this->ctaImageSrc($node);
                    if ($imageSrc !== null) {
                        $fromImage = $this->styleFromImage($imageSrc, $fetchImage);
                        if (is_array($fromImage) && $fromImage !== []) {
                            $style = $fromImage;
                        }
                    }
                }
                if ($style === [] || ! $this->hasVisibleBackground($style)) {
                    continue;
                }

                $signature = $this->styleSignature($style);
                if (! isset($groups[$signature])) {
                    $groups[$signature] = [
                        'style' => $style,
                        'count' => 0,
                        'score' => 0,
                    ];
                }
                $groups[$signature]['count']++;
                $groups[$signature]['score'] = max($groups[$signature]['score'], $score);
            }
        }

        if ($groups === []) {
            return null;
        }

        usort($groups, function (array $a, array $b): int {
            $aRank = $a['score'] * $a['count'];
            $bRank = $b['score'] * $b['count'];
            if ($aRank === $bRank) {
                return $b['count'] <=> $a['count'];
            }

            return $bRank <=> $aRank;
        });

        $winner = $groups[0];
        if ($winner['score'] < 3) {
            return null;
        }

        $css = $this->toInlineCss($winner['style']);
        if ($css === '') {
            return null;
        }

        return [
            'css' => $css,
            'properties' => $winner['style'],
        ];
    }

    /**
     * @param  array<string, array<string, string>>  $classStyles
     * @param  list<string>  $classes
     * @return array<string, string>
     */
    protected function resolveStyle(DOMElement $node, string $tag, array $classes, array $classStyles): array
    {
        $resolved = [];

        foreach ($classStyles as $selector => $props) {
            if ($this->selectorMatches($selector, $tag, $classes)) {
                $resolved = array_merge($resolved, $props);
            }
        }

        $inline = $this->parseDeclarations($node->getAttribute('style'));

        return $this->filterProperties(array_merge($resolved, $inline));
    }

    /**
     * @return array<string, array<string, string>>
     */
    protected function collectClassStyles(DOMXPath $xpath): array
    {
        $rules = [];
        $styles = $xpath->query('//style');
        if (! $styles) {
            return $rules;
        }

        foreach ($styles as $styleEl) {
            $css = $styleEl->textContent;
            if ($css === '') {
                continue;
            }

            $css = preg_replace('/\/\*.*?\*\//s', '', $css) ?? $css;
            $css = preg_replace('/@(?:media|keyframes|supports|font-face)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/is', '', $css) ?? $css;

            if (preg_match_all('/([^{}@]+)\{([^{}]+)\}/', $css, $matches, PREG_SET_ORDER) !== false) {
                foreach ($matches as $match) {
                    $selectors = explode(',', $match[1]);
                    $props = $this->filterProperties($this->parseDeclarations($match[2]));
                    if ($props === []) {
                        continue;
                    }
                    foreach ($selectors as $selector) {
                        $selector = strtolower(trim($selector));
                        if ($selector === '' || ! $this->isSimpleSelector($selector)) {
                            continue;
                        }
                        $rules[$selector] = array_merge($rules[$selector] ?? [], $props);
                    }
                }
            }
        }

        return $rules;
    }

    /**
     * @param  list<string>  $classes
     */
    protected function scoreCandidate(string $text, array $classes, DOMElement $node): int
    {
        $score = 0;
        $classBlob = implode(' ', $classes);

        if (preg_match('/add\s+to\s+cart|buy\s+now|order\s+now|rush\s+my\s+order|check\s*out|\bclaim\b|\bget\b|\byes\b/i', $text) === 1) {
            $score += 5;
        }

        if (preg_match('/\b(cta|btn|button|buy|order|cart|checkout)\b/i', $classBlob) === 1) {
            $score += 3;
        } elseif (preg_match('/cta|btn|buy|order|cart/i', $classBlob) === 1) {
            $score += 2;
        }

        $imgClassBlob = '';
        foreach ($node->getElementsByTagName('img') as $img) {
            if ($img instanceof DOMElement) {
                $imgClassBlob .= ' '.strtolower($img->getAttribute('class'));
            }
        }
        if (preg_match('/cta|btn|buy|order|cart/i', $imgClassBlob) === 1) {
            $score += 4;
        }

        return $score;
    }

    protected function ctaImageSrc(DOMElement $node): ?string
    {
        foreach ($node->getElementsByTagName('img') as $img) {
            if (! $img instanceof DOMElement) {
                continue;
            }
            $className = strtolower($img->getAttribute('class'));
            if (preg_match('/cta|btn|buy|order|cart/i', $className) !== 1) {
                continue;
            }
            $src = trim(html_entity_decode($img->getAttribute('src'), ENT_QUOTES | ENT_HTML5));
            if ($src !== '') {
                return $src;
            }
        }

        return null;
    }

    /**
     * @param  (callable(string): ?string)|null  $fetchImage
     * @return array<string, string>|null
     */
    protected function styleFromImage(string $src, ?callable $fetchImage): ?array
    {
        $bytes = $this->imageBytes($src, $fetchImage);
        if ($bytes === null || $bytes === '') {
            return null;
        }

        $color = $this->dominantCssColor($bytes);
        if ($color === null) {
            return null;
        }

        return [
            'background' => $color,
            'background-color' => $color,
            'color' => $this->contrastingTextColor($color),
            'border' => 'none',
            'border-radius' => '8px',
            'font-weight' => '700',
            'text-transform' => 'uppercase',
            'padding' => '12px 24px',
            'box-shadow' => '0 2px 4px rgba(0,0,0,.2)',
        ];
    }

    /**
     * @param  (callable(string): ?string)|null  $fetchImage
     */
    protected function imageBytes(string $src, ?callable $fetchImage): ?string
    {
        if (str_starts_with($src, 'data:image/')) {
            if (preg_match('/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/', $src, $matches) !== 1) {
                return null;
            }

            $decoded = base64_decode($matches[1], true);

            return $decoded === false ? null : $decoded;
        }

        if ($fetchImage === null) {
            return null;
        }

        $bytes = $fetchImage($src);

        return is_string($bytes) && $bytes !== '' ? $bytes : null;
    }

    protected function dominantCssColor(string $bytes): ?string
    {
        if (! function_exists('imagecreatefromstring')) {
            return null;
        }

        $image = @imagecreatefromstring($bytes);
        if ($image === false) {
            return null;
        }

        $width = imagesx($image);
        $height = imagesy($image);
        $counts = [];
        $stepX = max(1, intdiv($width, 80));
        $stepY = max(1, intdiv($height, 40));

        for ($y = 0; $y < $height; $y += $stepY) {
            for ($x = 0; $x < $width; $x += $stepX) {
                $rgba = imagecolorsforindex($image, imagecolorat($image, $x, $y));
                if (($rgba['alpha'] ?? 0) > 60) {
                    continue;
                }
                $r = (int) $rgba['red'];
                $g = (int) $rgba['green'];
                $b = (int) $rgba['blue'];
                $max = max($r, $g, $b);
                $min = min($r, $g, $b);
                if ($max < 50) {
                    continue;
                }
                if (($max - $min) < 25 && $max > 220) {
                    continue;
                }
                $qr = min(255, (int) (round($r / 16) * 16));
                $qg = min(255, (int) (round($g / 16) * 16));
                $qb = min(255, (int) (round($b / 16) * 16));
                $key = sprintf('#%02x%02x%02x', $qr, $qg, $qb);
                $counts[$key] = ($counts[$key] ?? 0) + max(1, $max - $min);
            }
        }
        imagedestroy($image);

        if ($counts === []) {
            return null;
        }

        arsort($counts);

        return (string) array_key_first($counts);
    }

    protected function contrastingTextColor(string $hex): string
    {
        $hex = ltrim($hex, '#');
        if (strlen($hex) !== 6) {
            return '#111111';
        }
        $r = hexdec(substr($hex, 0, 2));
        $g = hexdec(substr($hex, 2, 2));
        $b = hexdec(substr($hex, 4, 2));
        $luminance = (0.299 * $r) + (0.587 * $g) + (0.114 * $b);

        return $luminance > 150 ? '#111111' : '#ffffff';
    }

    /**
     * @param  list<string>  $classes
     */
    protected function selectorMatches(string $selector, string $tag, array $classes): bool
    {
        if (! $this->isSimpleSelector($selector)) {
            return false;
        }

        if (preg_match('/^([a-z][a-z0-9-]*)?((?:\.[a-z_][a-z0-9_-]*)+)$/i', $selector, $matches) !== 1) {
            return false;
        }

        $selTag = strtolower($matches[1] ?? '');
        $selClasses = array_values(array_filter(explode('.', $matches[2])));
        if ($selTag !== '' && $selTag !== $tag) {
            return false;
        }

        foreach ($selClasses as $className) {
            if (! in_array(strtolower($className), $classes, true)) {
                return false;
            }
        }

        return true;
    }

    protected function isSimpleSelector(string $selector): bool
    {
        if ($selector === '' || strpbrk($selector, ' >+~:[]#*') !== false) {
            return false;
        }

        return preg_match('/^([a-z][a-z0-9-]*)?(\.[a-z_][a-z0-9_-]*)+$/i', $selector) === 1;
    }

    /**
     * @return array<string, string>
     */
    protected function parseDeclarations(string $block): array
    {
        $props = [];
        foreach (explode(';', $block) as $declaration) {
            if (! str_contains($declaration, ':')) {
                continue;
            }
            [$name, $value] = explode(':', $declaration, 2);
            $name = strtolower(trim($name));
            $value = trim($value);
            if ($name === '' || $value === '') {
                continue;
            }
            $safe = $this->sanitizeCssValue($value);
            if ($safe === null) {
                continue;
            }
            $props[$name] = $safe;
        }

        return $props;
    }

    /**
     * @param  array<string, string>  $props
     * @return array<string, string>
     */
    protected function filterProperties(array $props): array
    {
        $filtered = [];
        foreach (self::MATCHED_PROPERTIES as $name) {
            if (isset($props[$name]) && $props[$name] !== '') {
                $filtered[$name] = $props[$name];
            }
        }

        return $filtered;
    }

    /**
     * @param  array<string, string>  $style
     */
    protected function hasVisibleBackground(array $style): bool
    {
        foreach (['background', 'background-color', 'background-image'] as $prop) {
            if (! isset($style[$prop])) {
                continue;
            }
            $value = strtolower($style[$prop]);
            if ($value !== '' && $value !== 'none' && $value !== 'transparent' && $value !== 'inherit') {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, string>  $style
     */
    protected function styleSignature(array $style): string
    {
        ksort($style);

        return json_encode($style, JSON_UNESCAPED_SLASHES) ?: '';
    }

    /**
     * @param  array<string, string>  $style
     */
    protected function toInlineCss(array $style): string
    {
        $parts = [];
        foreach ($style as $name => $value) {
            $parts[] = $name.': '.$value;
        }

        return implode('; ', $parts);
    }

    protected function sanitizeCssValue(string $value): ?string
    {
        $value = trim($value);
        if ($value === '' || strlen($value) > 400) {
            return null;
        }
        if (preg_match('/expression\s*\(|javascript\s*:|behavior\s*:|@import|url\s*\(\s*[\'"]?\s*javascript/i', $value) === 1) {
            return null;
        }

        return $value;
    }
}
