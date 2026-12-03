<?php

namespace App\Http\Controllers;

use App\Services\AffiliateConversions\BuyGoodsPostbackRecorder;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class BuyGoodsPostbackController extends Controller
{
    public function __invoke(Request $request, string $token, BuyGoodsPostbackRecorder $recorder): Response
    {
        $expected = trim((string) config('flowhub.buygoods.postback_token', ''));
        if ($expected === '' || ! hash_equals($expected, $token)) {
            abort(404);
        }

        $raw = $request->getContent();
        if ($raw === '') {
            $raw = http_build_query($request->request->all());
        }
        if ($raw === '') {
            $raw = $request->getQueryString() ?? '';
        }

        $fields = array_merge($request->query->all(), $request->request->all());
        if ($this->looksLikeJson($raw)) {
            $json = json_decode($raw, true);
            if (is_array($json)) {
                $fields = array_merge($fields, $json);
            }
        }

        try {
            $recorder->record($fields, $raw);
        } catch (\Throwable $exception) {
            Log::error('BuyGoods postback failed to store', [
                'message' => $exception->getMessage(),
            ]);
        }

        return response('ok', 200)->header('Content-Type', 'text/plain; charset=UTF-8');
    }

    private function looksLikeJson(string $raw): bool
    {
        $trim = ltrim($raw);

        return $trim !== '' && ($trim[0] === '{' || $trim[0] === '[');
    }
}
