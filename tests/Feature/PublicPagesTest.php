<?php

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PublicPagesTest extends TestCase
{
    public function test_home_page_returns_200_with_privacy_and_terms_links(): void
    {
        $response = $this->get('/');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page->component('Home'));
        $response->assertSee('BottomFunnel');
        $response->assertSee('What BottomFunnel does', false);
        $response->assertSee('Privacy Policy');
        $response->assertSee('Terms of Service');
        $response->assertSee('/privacy-policy', false);
        $response->assertSee('/terms-of-service', false);
        $response->assertSee('/login', false);
        $response->assertSee('Google Ads API', false);
        $response->assertSee('Google OAuth', false);
        $response->assertSee('Access is limited to authorized users.', false);
    }

    public function test_login_page_returns_200(): void
    {
        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Login'));
    }
}
