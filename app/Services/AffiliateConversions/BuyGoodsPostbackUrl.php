<?php

namespace App\Services\AffiliateConversions;

class BuyGoodsPostbackUrl
{
    public function purchase(): string
    {
        return $this->forEvent('purchase');
    }

    public function refund(): string
    {
        return $this->forEvent('refund');
    }

    public function chargeback(): string
    {
        return $this->forEvent('chargeback');
    }

    public function tokenIsConfigured(): bool
    {
        return $this->token() !== '';
    }

    public function forEvent(string $event): string
    {
        $token = $this->token();
        $placeholder = $token !== '' ? $token : '{token}';

        return rtrim((string) config('app.url'), '/').'/postback/buygoods/'.$placeholder
            .'?order_id={ORDERID}'
            .'&amount={COMMISSION_AMOUNT}'
            .'&currency=USD'
            .'&subid={SUBID}'
            .'&subid2={SUBID2}'
            .'&subid3={SUBID3}'
            .'&subid4={SUBID4}'
            .'&subid5={SUBID5}'
            .'&product={PRODUCT_CODENAME}'
            .'&conv_type={CONV_TYPE}'
            .'&type='.$event;
    }

    private function token(): string
    {
        return trim((string) config('flowhub.buygoods.postback_token', ''));
    }
}
