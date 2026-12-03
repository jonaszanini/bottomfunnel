<?php

namespace Database\Factories;

use App\Enums\AffiliateConversionStatus;
use App\Models\AffiliateConversion;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AffiliateConversion>
 */
class AffiliateConversionFactory extends Factory
{
    protected $model = AffiliateConversion::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'network' => 'buygoods',
            'transaction_id' => 'BG-'.fake()->unique()->numerify('########'),
            'offer' => 'herpafend',
            'gclid' => 'Cj0KCQjw-test-gclid-'.fake()->unique()->numerify('######'),
            'gbraid' => null,
            'wbraid' => null,
            'amount' => 80.00,
            'currency' => 'USD',
            'amount_cad' => 110.40,
            'fx_rate' => 1.38,
            'status' => AffiliateConversionStatus::Received,
            'transaction_type' => 'purchase',
            'attempt_count' => 0,
            'last_error' => null,
            'conversion_time' => now(),
            'conversion_timezone' => 'America/Toronto',
            'raw_payload' => ['order_id' => 'factory'],
            'uploaded_at' => null,
        ];
    }

    public function skipped(): static
    {
        return $this->state(fn (): array => [
            'gclid' => null,
            'gbraid' => null,
            'wbraid' => null,
            'status' => AffiliateConversionStatus::Skipped,
            'last_error' => 'No gclid, gbraid, or wbraid on this postback.',
        ]);
    }

    public function uploaded(): static
    {
        return $this->state(fn (): array => [
            'status' => AffiliateConversionStatus::Uploaded,
            'uploaded_at' => now(),
            'attempt_count' => 1,
        ]);
    }

    public function refunded(): static
    {
        return $this->state(fn (): array => [
            'status' => AffiliateConversionStatus::Refunded,
            'transaction_type' => 'refund',
            'amount' => 0,
            'amount_cad' => 0,
        ]);
    }
}
