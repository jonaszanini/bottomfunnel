<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LoginRememberMeTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function createOwner(array $overrides = []): User
    {
        return User::factory()->create(array_merge([
            'username' => 'owner',
            'password' => 'ChangeMe123!',
            'remember_token' => null,
        ], $overrides));
    }

    private function recallerName(): string
    {
        return Auth::guard('web')->getRecallerName();
    }

    public function test_remember_true_sets_remember_cookie_and_token(): void
    {
        $user = $this->createOwner();

        $response = $this->post('/login', [
            'username' => $user->username,
            'password' => 'ChangeMe123!',
            'remember' => true,
        ]);

        $response->assertRedirect(route('dashboard'));
        $this->assertAuthenticatedAs($user);

        $recallerName = $this->recallerName();
        $this->assertStringStartsWith('remember_web_', $recallerName);
        $response->assertCookie($recallerName);
        $this->assertNotNull($user->fresh()->remember_token);

        $cookie = $response->getCookie($recallerName);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('lax', $cookie->getSameSite());
        $this->assertSame((bool) config('session.secure'), $cookie->isSecure());
    }

    public function test_login_without_remember_does_not_set_remember_cookie(): void
    {
        $user = $this->createOwner();

        $response = $this->post('/login', [
            'username' => $user->username,
            'password' => 'ChangeMe123!',
        ]);

        $response->assertRedirect(route('dashboard'));
        $this->assertAuthenticatedAs($user);
        $response->assertCookieMissing($this->recallerName());
    }

    public function test_remember_cookie_expiry_matches_guard_config(): void
    {
        $user = $this->createOwner();

        $response = $this->post('/login', [
            'username' => $user->username,
            'password' => 'ChangeMe123!',
            'remember' => true,
        ]);

        $cookie = $response->getCookie($this->recallerName());
        $this->assertNotNull($cookie);

        $actualMinutes = (int) round(($cookie->getExpiresTime() - time()) / 60);
        $this->assertEqualsWithDelta((int) config('auth.guards.web.remember'), $actualMinutes, 1);
        $this->assertSame(43200, (int) config('auth.guards.web.remember'));
    }

    public function test_remember_cookie_authenticates_a_fresh_session_on_the_dashboard(): void
    {
        $user = $this->createOwner();

        $login = $this->post('/login', [
            'username' => $user->username,
            'password' => 'ChangeMe123!',
            'remember' => true,
        ]);

        $recallerName = $this->recallerName();
        $plain = $login->getCookie($recallerName)?->getValue();
        $this->assertNotEmpty($plain);

        $this->flushSession();
        $this->app['auth']->forgetGuards();
        $this->assertGuest();

        $response = $this->withCookie($recallerName, $plain)
            ->get(route('dashboard'));

        $response->assertOk();
        $this->assertAuthenticatedAs($user);
        $response->assertInertia(fn (Assert $page) => $page->component('Dashboard'));
    }

    public function test_logout_clears_remember_cookie_and_cycles_remember_token(): void
    {
        $user = $this->createOwner();

        $login = $this->post('/login', [
            'username' => $user->username,
            'password' => 'ChangeMe123!',
            'remember' => true,
        ]);

        $recallerName = $this->recallerName();
        $plain = $login->getCookie($recallerName)?->getValue();
        $originalToken = $user->fresh()->remember_token;
        $this->assertNotNull($originalToken);
        $this->assertNotEmpty($plain);

        $logout = $this->withCookie($recallerName, $plain)
            ->post(route('logout'));

        $logout->assertRedirect(route('login'));
        $this->assertGuest();
        $logout->assertCookieExpired($recallerName);
        $this->assertNotSame($originalToken, $user->fresh()->remember_token);
        $this->assertNotNull($user->fresh()->remember_token);
    }

    public function test_bad_credentials_with_remember_fail_without_setting_a_cookie(): void
    {
        $user = $this->createOwner();

        $response = $this->from(route('login'))->post('/login', [
            'username' => $user->username,
            'password' => 'wrong-password',
            'remember' => true,
        ]);

        $response->assertSessionHasErrors('username');
        $this->assertSame(
            'Those credentials do not match.',
            session('errors')->first('username'),
        );
        $this->assertGuest();
        $response->assertCookieMissing($this->recallerName());
        $this->assertNull($user->fresh()->remember_token);
    }

    public function test_non_boolean_remember_fails_validation(): void
    {
        $user = $this->createOwner();

        $response = $this->from(route('login'))->post('/login', [
            'username' => $user->username,
            'password' => 'ChangeMe123!',
            'remember' => 'yes',
        ]);

        $response->assertSessionHasErrors('remember');
        $this->assertGuest();
        $response->assertCookieMissing($this->recallerName());
    }
}
