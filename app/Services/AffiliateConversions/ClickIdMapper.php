<?php

namespace App\Services\AffiliateConversions;

class ClickIdMapper
{
    public const GbraidPrefix = 'gbraid:';

    public const WbraidPrefix = 'wbraid:';

    /**
     * @param  array<string, string>  $fields
     * @return array{gclid: ?string, gbraid: ?string, wbraid: ?string}
     */
    public function fromPostback(array $fields): array
    {
        $gclid = $this->value($fields, ['gclid']);
        $gbraid = $this->value($fields, ['gbraid']);
        $wbraid = $this->value($fields, ['wbraid']);

        $subid = $this->value($fields, ['subid', 'sub_id']);
        $slots = [
            $subid,
            $this->value($fields, ['subid2', 'sub_id2']),
            $this->value($fields, ['subid3', 'sub_id3']),
            $this->value($fields, ['subid4', 'sub_id4']),
            $this->value($fields, ['subid5', 'sub_id5']),
        ];

        if ($gclid === null && is_string($subid) && ! $this->hasKnownPrefix($subid)) {
            $gclid = $subid;
        }

        foreach ($slots as $slot) {
            if (! is_string($slot) || $slot === '') {
                continue;
            }
            $lower = strtolower($slot);
            if (str_starts_with($lower, self::GbraidPrefix)) {
                $gbraid = $gbraid ?: substr($slot, strlen(self::GbraidPrefix));
            } elseif (str_starts_with($lower, self::WbraidPrefix)) {
                $wbraid = $wbraid ?: substr($slot, strlen(self::WbraidPrefix));
            }
        }

        return [
            'gclid' => $this->clean($gclid),
            'gbraid' => $this->clean($gbraid),
            'wbraid' => $this->clean($wbraid),
        ];
    }

    /**
     * @param  array<string, string>  $fields
     * @param  list<string>  $keys
     */
    private function value(array $fields, array $keys): ?string
    {
        foreach ($keys as $key) {
            if (isset($fields[$key]) && trim($fields[$key]) !== '') {
                return trim($fields[$key]);
            }
        }

        return null;
    }

    private function hasKnownPrefix(string $value): bool
    {
        $lower = strtolower($value);

        return str_starts_with($lower, self::GbraidPrefix) || str_starts_with($lower, self::WbraidPrefix);
    }

    private function clean(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
