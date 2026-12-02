<?php

namespace Tests\Feature\Tracking;

use App\Models\Track;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TrackingCollectCorsTest extends TestCase
{
    use RefreshDatabase;

    public function test_options_preflight_to_collect_allows_cross_origin_json_post(): void
    {
        $response = $this->withHeaders([
            'Origin' => 'https://consumerhealthcompass.com',
            'Access-Control-Request-Method' => 'POST',
            'Access-Control-Request-Headers' => 'content-type',
        ])->options('/t/collect');

        $response->assertNoContent();
        $response->assertHeader('Access-Control-Allow-Origin', '*');
        $response->assertHeaderContains('Access-Control-Allow-Methods', 'POST');
        $response->assertHeaderContains('Access-Control-Allow-Headers', 'content-type');
    }

    public function test_collect_post_from_cross_origin_includes_cors_headers(): void
    {
        $track = Track::factory()->create();

        $response = $this->withHeaders([
            'Origin' => 'https://consumerhealthcompass.com',
        ])->postJson('/t/collect', [
            'key' => $track->public_script_key,
            'engagement' => [],
        ]);

        $response->assertOk();
        $response->assertHeader('Access-Control-Allow-Origin', '*');
        $response->assertHeaderMissing('Access-Control-Allow-Credentials');
    }

    public function test_login_page_does_not_return_cors_headers_for_cross_origin_request(): void
    {
        $response = $this->withHeaders([
            'Origin' => 'https://consumerhealthcompass.com',
        ])->get('/login');

        $response->assertOk();
        $response->assertHeaderMissing('Access-Control-Allow-Origin');
        $response->assertHeaderMissing('Access-Control-Allow-Methods');
        $response->assertHeaderMissing('Access-Control-Allow-Headers');
    }
}
