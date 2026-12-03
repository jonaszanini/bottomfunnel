<?php

namespace Tests\Feature;

use App\Models\Page;
use App\Models\Track;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PresellPageSaveOverwriteTest extends TestCase
{
    use RefreshDatabase;

    public function test_saving_a_new_name_for_the_same_track_creates_a_second_page(): void
    {
        $user = User::factory()->create();
        $track = Track::factory()->create([
            'product_name' => 'Herpafend Presell (V2)',
        ]);
        $existing = Page::factory()->create([
            'track_id' => $track->id,
            'name' => 'Herpafend Presell (V2)',
            'page_type' => 'flash_sale',
            'html' => '<html><body>Original</body></html>',
        ]);

        $this->actingAs($user)
            ->post('/pages', [
                'name' => 'Herpafend Cookie Clone (V2)',
                'track_id' => $track->id,
                'page_type' => 'cookie_popup',
                'language' => 'en',
                'html' => '<html><body>Cookie clone</body></html>',
                'variation' => ['strategyType' => 'cookie_popup'],
            ])
            ->assertRedirect('/pages')
            ->assertSessionHas('success');

        $this->assertSame(2, Page::query()->count());
        $existing->refresh();
        $this->assertSame('Herpafend Presell (V2)', $existing->name);
        $this->assertSame('flash_sale', $existing->page_type);
        $this->assertSame('<html><body>Original</body></html>', $existing->html);
        $this->assertDatabaseHas('pages', [
            'name' => 'Herpafend Cookie Clone (V2)',
            'track_id' => $track->id,
            'page_type' => 'cookie_popup',
        ]);
    }

    public function test_explicit_page_id_overwrites_that_saved_page_only(): void
    {
        $user = User::factory()->create();
        $track = Track::factory()->create();
        $page = Page::factory()->create([
            'track_id' => $track->id,
            'name' => 'Herpafend Presell (V2)',
            'page_type' => 'flash_sale',
        ]);
        $other = Page::factory()->create([
            'track_id' => $track->id,
            'name' => 'Keep me',
        ]);

        $this->actingAs($user)
            ->post('/pages', [
                'page_id' => $page->id,
                'name' => 'Herpafend Cookie Clone (V2)',
                'track_id' => $track->id,
                'page_type' => 'cookie_popup',
                'language' => 'en',
                'html' => '<html><body>Updated</body></html>',
                'variation' => ['strategyType' => 'cookie_popup'],
            ])
            ->assertRedirect('/pages');

        $this->assertSame(2, Page::query()->count());
        $page->refresh();
        $other->refresh();
        $this->assertSame('Herpafend Cookie Clone (V2)', $page->name);
        $this->assertSame('cookie_popup', $page->page_type);
        $this->assertSame('<html><body>Updated</body></html>', $page->html);
        $this->assertSame('Keep me', $other->name);
    }
}
