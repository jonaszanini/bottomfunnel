<?php

namespace App\Services\AffiliateConversions;

use App\Enums\AffiliateConversionStatus;
use App\Models\AffiliateConversion;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Throwable;

class UploadAffiliateConversions
{
    /** @var list<int> */
    private const BackoffSeconds = [0, 60, 120, 300, 600, 900];

    public function __construct(private readonly ClickConversionUploader $uploader) {}

    public function uploadPending(): int
    {
        $maxAttempts = $this->maxAttempts();
        $uploaded = 0;

        $ids = AffiliateConversion::query()
            ->pendingUpload()
            ->where('attempt_count', '<', $maxAttempts)
            ->orderBy('id')
            ->limit(50)
            ->pluck('id');

        foreach ($ids as $id) {
            $conversion = $this->uploadById((int) $id, false);
            if ($conversion && in_array($conversion->status, [
                AffiliateConversionStatus::Uploaded,
                AffiliateConversionStatus::Refunded,
                AffiliateConversionStatus::Chargeback,
                AffiliateConversionStatus::Flagged,
            ], true)) {
                $uploaded++;
            }
        }

        return $uploaded;
    }

    public function uploadById(int $id, bool $force = false): ?AffiliateConversion
    {
        return DB::transaction(function () use ($id, $force) {
            $conversion = AffiliateConversion::query()->lockForUpdate()->find($id);
            if (! $conversion) {
                return null;
            }

            if (! $force && ! $this->backoffElapsed($conversion)) {
                return $conversion;
            }

            return $this->uploadOne($conversion);
        });
    }

    public function uploadOne(AffiliateConversion $conversion): AffiliateConversion
    {
        if (! $conversion->hasClickId()) {
            $conversion->update([
                'status' => AffiliateConversionStatus::Skipped,
                'last_error' => 'No gclid, gbraid, or wbraid on this postback.',
            ]);

            return $conversion;
        }

        if ($conversion->isNegative()) {
            $status = AffiliateConversionStatus::Flagged;
            $note = AffiliateConversion::MANUAL_GOOGLE_ADS_ADJUSTMENT_NOTE;
            if ($conversion->uploaded_at === null) {
                $status = $conversion->transaction_type === 'chargeback'
                    ? AffiliateConversionStatus::Chargeback
                    : AffiliateConversionStatus::Refunded;
                $note = AffiliateConversion::NEGATIVE_NEVER_UPLOADED_NOTE;
            }

            $conversion->update([
                'status' => $status,
                'last_error' => $note,
            ]);

            return $conversion;
        }

        if ($conversion->attempt_count >= $this->maxAttempts()) {
            return $conversion;
        }

        $conversion->increment('attempt_count');
        $conversion->refresh();

        try {
            $result = $this->uploader->upload($conversion);
        } catch (Throwable $exception) {
            $conversion->update([
                'status' => AffiliateConversionStatus::Failed,
                'last_error' => $exception->getMessage(),
            ]);

            return $conversion;
        }

        if ($result->flagged) {
            $conversion->update([
                'status' => AffiliateConversionStatus::Flagged,
                'last_error' => $result->flagReason,
                'uploaded_at' => $conversion->uploaded_at ?? now(),
            ]);

            return $conversion;
        }

        if (! $result->ok) {
            $conversion->update([
                'status' => AffiliateConversionStatus::Failed,
                'last_error' => $result->error,
            ]);

            return $conversion;
        }

        $conversion->update([
            'status' => AffiliateConversionStatus::Uploaded,
            'last_error' => null,
            'uploaded_at' => now(),
        ]);

        return $conversion;
    }

    private function backoffElapsed(AffiliateConversion $conversion): bool
    {
        $index = min($conversion->attempt_count, count(self::BackoffSeconds) - 1);
        $wait = self::BackoffSeconds[$index];
        if ($wait === 0) {
            return true;
        }

        $updated = $conversion->updated_at instanceof Carbon ? $conversion->updated_at : now();

        return $updated->lte(now()->subSeconds($wait));
    }

    private function maxAttempts(): int
    {
        return max(1, (int) config('flowhub.conversions.max_attempts', 5));
    }
}
