<?php

namespace Tests\Feature\AffiliateConversions;

use App\Services\WatchingProducts\Fx\FrankfurterFx;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AffiliateConversionCurrencyTest extends TestCase
{
    use RefreshDatabase;

    public function test_converts_usd_to_cad_on_the_conversion_date_via_frankfurter(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://api.frankfurter.app/2026-05-20*' => Http::response([
                'amount' => 1,
                'base' => 'USD',
                'date' => '2026-05-20',
                'rates' => ['CAD' => 1.3712],
            ], 200),
        ]);

        $rate = app(FrankfurterFx::class)->rateOnDate('USD', 'CAD', now()->setDate(2026, 5, 20)->startOfDay());

        $this->assertSame(1.3712, $rate);

        Http::assertSent(function (Request $request) {
            return str_starts_with($request->url(), 'https://api.frankfurter.app/2026-05-20')
                && ($request['from'] ?? null) === 'USD'
                && ($request['to'] ?? null) === 'CAD';
        });
    }
}
