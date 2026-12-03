<?php

namespace App\Support;

class OfferUrl
{
    /**
     * Affiliate and ad-click query keys stripped from a sales-page background URL.
     *
     * @var list<string>
     */
    public const TRACKING_PARAMS = [
        'aff_id',
        'affid',
        'aff',
        'hop',
        'tid',
        'sid',
        'subid',
        'subid1',
        'subid2',
        'subid3',
        'subid4',
        'subid5',
        'sub1',
        'sub2',
        'sub3',
        'sub4',
        'sub5',
        'clickid',
        'click_id',
        'gclid',
        'wbraid',
        'gbraid',
        'fbclid',
        'msclkid',
        'ttclid',
        'twclid',
    ];

    /**
     * Return the URL with affiliate hop, subid, click, and utm tracking parameters removed.
     */
    public static function stripAffiliateTracking(string $url): string
    {
        $trimmed = trim($url);
        if ($trimmed === '' || filter_var($trimmed, FILTER_VALIDATE_URL) === false) {
            return $trimmed;
        }

        $parts = parse_url($trimmed);
        if (! is_array($parts) || empty($parts['host'])) {
            return $trimmed;
        }

        $query = [];
        if (! empty($parts['query'])) {
            parse_str($parts['query'], $query);
        }

        $kept = [];
        foreach ($query as $key => $value) {
            if (self::isTrackingParam((string) $key)) {
                continue;
            }
            $kept[$key] = $value;
        }

        $scheme = $parts['scheme'] ?? 'https';
        $host = $parts['host'];
        $port = isset($parts['port']) ? ':'.$parts['port'] : '';
        $path = $parts['path'] ?? '';
        $built = $scheme.'://'.$host.$port.$path;
        if ($kept !== []) {
            $built .= '?'.http_build_query($kept);
        }
        if (! empty($parts['fragment'])) {
            $built .= '#'.$parts['fragment'];
        }

        return $built;
    }

    public static function isTrackingParam(string $key): bool
    {
        $lower = strtolower($key);
        if (str_starts_with($lower, 'utm_')) {
            return true;
        }
        if (preg_match('/^sub\d+$/', $lower) === 1) {
            return true;
        }

        return in_array($lower, self::TRACKING_PARAMS, true);
    }
}
