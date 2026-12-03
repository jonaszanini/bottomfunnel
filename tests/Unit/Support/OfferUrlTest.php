<?php

namespace Tests\Unit\Support;

use App\Support\OfferUrl;
use Tests\TestCase;

class OfferUrlTest extends TestCase
{
    public function test_strips_aff_id_and_keeps_the_sales_page_path(): void
    {
        $stripped = OfferUrl::stripAffiliateTracking('https://herpafend.com/news-research?aff_id=157358');

        $this->assertSame('https://herpafend.com/news-research', $stripped);
    }

    public function test_strips_known_affiliate_and_utm_parameters(): void
    {
        $url = 'https://vendor.example/offer?aff=myid&hop=1&tid=abc&subid=9&sub1=a&utm_source=google&utm_campaign=x&clickid=zz&keep=yes';

        $stripped = OfferUrl::stripAffiliateTracking($url);

        $this->assertStringContainsString('keep=yes', $stripped);
        $this->assertStringNotContainsString('aff=', $stripped);
        $this->assertStringNotContainsString('hop=', $stripped);
        $this->assertStringNotContainsString('utm_source', $stripped);
        $this->assertStringNotContainsString('clickid', $stripped);
        $this->assertStringNotContainsString('subid=', $stripped);
    }
}
