<?php

namespace Tests\Feature\Tracking;

use Tests\TestCase;

class CollectCorsTest extends TestCase
{
    public function test_collect_preflight_allows_cross_origin_json_post(): void
    {
        $response = $this->options('/t/collect', [], [
            'Origin' => 'https://consumerhealthcompass.com',
            'Access-Control-Request-Method' => 'POST',
            'Access-Control-Request-Headers' => 'content-type',
        ]);

        $response->assertNoContent();
        $response->assertHeader('Access-Control-Allow-Origin', '*');
        $response->assertHeaderContains('Access-Control-Allow-Methods', 'POST');
        $response->assertHeaderContains('Access-Control-Allow-Headers', 'content-type');
    }

    public function test_dashboard_does_not_send_cors_headers(): void
    {
        $response = $this->get('/', [
            'Origin' => 'https://consumerhealthcompass.com',
        ]);

        $response->assertOk();
        $response->assertHeaderMissing('Access-Control-Allow-Origin');
        $response->assertHeaderMissing('Access-Control-Allow-Methods');
        $response->assertHeaderMissing('Access-Control-Allow-Headers');
    }
}
