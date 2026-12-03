<?php

namespace App\Http\Controllers;

use App\Jobs\ClonePageJob;
use App\Jobs\GenerateCopyJob;
use App\Models\GoogleAdsAccount;
use App\Models\Page;
use App\Models\Track;
use App\Services\Pages\Cloner\PageCrawlerService;
use App\Services\Pages\Compiler\PresellCompilerEngine;
use App\Services\Pages\CookiePopupBackgroundService;
use App\Services\Pages\HtmlDocument;
use App\Services\Pages\HtmlRenderer;
use App\Services\Pages\PresellExportService;
use App\Services\Pages\VariationGeneratorService;
use App\Support\OfferUrl;
use App\Support\Options;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;
use Throwable;

class PageController extends Controller
{
    /**
     * Display the unified Presell Page Generator dashboard.
     */
    public function index(): Response
    {
        $strategies = [
            [
                'id' => 'cookie_popup',
                'name' => 'Custom Popup Pages',
                'badge' => 'High Intent',
                'subtitle' => 'Classic Cookie Consent Overlay',
                'description' => 'Cloned sales page shown blurred behind a cookie consent popup. Every click continues to the affiliate URL.',
                'features' => ['Blurred cloned background', 'Neutral cookie consent', 'Optional discount & timer'],
            ],
            [
                'id' => 'country_select',
                'name' => 'Country Selection Presell',
                'badge' => 'Global Geo Fit',
                'subtitle' => 'Interactive Delivery & Stock Check',
                'description' => 'Interactive flag cards prompting users to select their destination country to confirm regional warehouse stock and unlock exclusive pricing.',
                'features' => ['Interactive SVG flags', 'Inventory verification state', 'Tier 1 regional routing'],
            ],
            [
                'id' => 'flash_sale',
                'name' => 'Benefits & Flash Sale',
                'badge' => 'Top Converting',
                'subtitle' => 'Scarcity Timer & Exit-Intent Alert',
                'description' => 'Dynamic bottom-of-funnel presell highlighting core product pillars, a live scarcity countdown banner, and an exit-intent discount popup.',
                'features' => ['Live countdown timer', '3-Pillar benefit stack', 'Exit-intent discount modal'],
            ],
            [
                'id' => 'ai_express',
                'name' => 'AI Express Generator',
                'badge' => 'Deep Editorial',
                'subtitle' => 'Consumer Review & Analysis',
                'description' => 'Comprehensive editorial product review and quality analysis pages engineered for top and middle of funnel search traffic.',
                'features' => ['Objective review tone', 'Executive summary box', 'Sticky high-contrast CTA'],
            ],
        ];

        return Inertia::render('Pages/Index', [
            'pages' => Page::query()
                ->with([
                    'track:id,product_name',
                    'campaign:id,campaign_id,name,status,google_ads_account_id',
                    'campaign.account:id,name,customer_id',
                ])
                ->latest()
                ->get()
                ->map(fn (Page $page): array => [
                    'id' => $page->id,
                    'name' => $page->name,
                    'status' => $page->status ?? ($page->structure_json['status'] ?? 'completed'),
                    'error' => $page->failureReason(),
                    'failure_reason' => $page->failureReason(),
                    'page_type' => config('flowhub.page_types.'.$page->page_type, $page->page_type),
                    'product_name' => $page->track?->product_name ?? 'Standalone Offer',
                    'track_product_name' => $page->track?->product_name ?? 'Standalone Offer',
                    'track_id' => $page->track_id,
                    'campaign_id' => $page->campaign_id,
                    'campaign_name' => $page->campaign?->name,
                    'campaign_account_name' => $page->campaign?->account?->name,
                    'updated_at' => $page->updated_at?->toDateTimeString(),
                    'created_at' => $page->created_at?->toDateTimeString(),
                ]),
            'currentPage' => request()->query('page_id') ? Page::query()->find(request()->query('page_id')) : null,
            'jobStatus' => request()->query('job_id') ? Cache::get('clone_job:'.request()->query('job_id')) : null,
            'tracks' => Track::query()
                ->with([
                    'account:id,name,customer_id',
                    'conversionAction:id,name,external_id,resource_name',
                ])
                ->orderBy('product_name')
                ->get(['id', 'product_name', 'page_type', 'language', 'affiliate_url', 'google_ads_account_id', 'conversion_action_id']),
            'google_ads_accounts' => GoogleAdsAccount::query()
                ->with(['conversionActions:id,google_ads_account_id,name,external_id,resource_name'])
                ->orderByDesc('is_default')
                ->orderBy('name')
                ->get(['id', 'name', 'customer_id', 'is_default']),
            ...Options::forForms(),
            'strategies' => $strategies,
            'cookiePopupScreenshotAvailable' => app(CookiePopupBackgroundService::class)->isScreenshotAvailable(),
        ]);
    }

    /**
     * Stage A: Generate 3 distinct structural and visual variations for the chosen strategy.
     *
     * Runs inline because VariationGeneratorService is deterministic and local.
     * Heavy OpenAI, vision, scrape, and clone jobs remain queued.
     */
    public function generateVariations(Request $request, VariationGeneratorService $generator, PageCrawlerService $crawler): JsonResponse
    {
        $data = $request->validate([
            'strategyType' => ['required', Rule::in(['cookie_popup', 'country_select', 'flash_sale', 'ai_express'])],
            'productName' => ['required', 'string', 'max:255'],
            'language' => ['required', 'string', 'max:10'],
            'affiliateUrl' => ['required', 'url', 'max:2048'],
            'trackingCode' => ['nullable', 'string', 'max:10000'],
            'googleGlobalTag' => ['nullable', 'string', 'max:10000'],
            'googleActionTag' => ['nullable', 'string', 'max:10000'],
            'seoEnabled' => ['boolean'],
            'backgroundSourceUrl' => ['nullable', 'url', 'max:2048'],
            'backgroundMode' => ['nullable', Rule::in(['html', 'screenshot'])],
            'showDiscount' => ['boolean'],
            'showTimer' => ['boolean'],
            'matchSalesPageButtonStyle' => ['boolean'],
            'inlineImages' => ['boolean'],
        ]);

        if ($data['strategyType'] === 'cookie_popup') {
            if (empty($data['backgroundSourceUrl'])) {
                $data['backgroundSourceUrl'] = OfferUrl::stripAffiliateTracking($data['affiliateUrl']);
            }

            try {
                $crawler->validateUrlSecurity($data['backgroundSourceUrl']);
            } catch (Throwable $e) {
                throw ValidationException::withMessages([
                    'backgroundSourceUrl' => $e->getMessage(),
                ]);
            }
        }

        try {
            $variations = $generator->generateVariations($data);
        } catch (Throwable $e) {
            $message = trim($e->getMessage());

            return response()->json([
                'success' => false,
                'message' => $message !== '' ? $message : 'Variation generation failed.',
            ], 422);
        }

        if (count($variations) !== 3) {
            return response()->json([
                'success' => false,
                'message' => 'No variations were returned by the generator engine.',
            ], 422);
        }

        $warning = $variations[0]['backgroundWarning'] ?? null;

        return response()->json([
            'success' => true,
            'variations' => $variations,
            'warning' => $warning,
        ]);
    }

    /**
     * Poll status of an asynchronous variation generation job.
     */
    public function variationsStatus(string $jobId): JsonResponse
    {
        $cached = Cache::get("generate_copy_job:{$jobId}");
        if (! $cached) {
            return response()->json([
                'status' => 'pending',
                'job_id' => $jobId,
            ]);
        }

        if ($cached['status'] === 'completed') {
            return response()->json(array_merge([
                'job_id' => $jobId,
                'status' => 'completed',
            ], $cached['result'] ?? []));
        }

        if ($cached['status'] === 'failed') {
            return response()->json([
                'success' => false,
                'job_id' => $jobId,
                'status' => 'failed',
                'message' => $cached['error'] ?? 'Variations generation failed.',
            ], 422);
        }

        return response()->json([
            'status' => $cached['status'] ?? 'processing',
            'job_id' => $jobId,
        ]);
    }

    /**
     * Stage B: Deterministic instant HTML recompilation without calling LLM.
     */
    public function compile(Request $request, PresellCompilerEngine $compiler): JsonResponse
    {
        $data = $request->validate([
            'variation' => ['required', 'array'],
        ]);

        $html = $compiler->compile($data['variation']);

        return response()->json([
            'success' => true,
            'compiledHtml' => $html,
        ]);
    }

    /**
     * Crawl an external sales page and clone it with asset rewriting and affiliate link replacement.
     */
    public function crawlAndClone(Request $request, PageCrawlerService $crawler): JsonResponse
    {
        $data = $request->validate([
            'url' => ['required', 'url', 'max:2048'],
            'affiliate_link' => ['required', 'url', 'max:2048'],
            'product_name' => ['nullable', 'string', 'max:255'],
            'page_id' => ['nullable', 'integer', 'exists:pages,id'],
            'force_browser' => ['boolean'],
            'custom_head' => ['nullable', 'string', 'max:15000'],
            'custom_body' => ['nullable', 'string', 'max:15000'],
            'strip_trackers' => ['boolean'],
            'optimize_images' => ['boolean'],
            'enable_param_pass_through' => ['boolean'],
        ]);

        try {
            $crawler->validateUrlSecurity($data['url']);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }

        if (! empty($data['page_id'])) {
            Page::query()->where('id', $data['page_id'])->update([
                'status' => 'processing',
                'error_message' => null,
            ]);
        }

        $jobId = (string) Str::uuid();

        ClonePageJob::dispatch($jobId, $data);

        // If running in sync mode, check if the job already stored completed result
        $cached = Cache::get("clone_job:{$jobId}");
        if (is_array($cached) && ($cached['status'] ?? null) === 'completed') {
            return response()->json(array_merge([
                'job_id' => $jobId,
                'status' => 'completed',
            ], $cached['result']));
        }

        return response()->json([
            'success' => true,
            'job_id' => $jobId,
            'status' => 'pending',
            'message' => 'Page cloning job queued successfully.',
        ], 202);
    }

    /**
     * Poll status of an asynchronous crawl and clone job.
     */
    public function crawlStatus(string $jobId): JsonResponse
    {
        $cached = Cache::get("clone_job:{$jobId}");
        if (! $cached) {
            return response()->json([
                'status' => 'pending',
                'job_id' => $jobId,
            ]);
        }

        if ($cached['status'] === 'completed') {
            return response()->json(array_merge([
                'job_id' => $jobId,
                'status' => 'completed',
            ], $cached['result'] ?? []));
        }

        if ($cached['status'] === 'failed') {
            return response()->json([
                'success' => false,
                'job_id' => $jobId,
                'status' => 'failed',
                'message' => $cached['error'] ?? 'Page cloning failed.',
                'error' => $cached['error'] ?? 'Page cloning failed.',
            ], 422);
        }

        return response()->json([
            'status' => $cached['status'] ?? 'processing',
            'job_id' => $jobId,
        ]);
    }

    /**
     * Rapid extraction of product metadata and CTA links before cloning.
     */
    public function extractMetadata(Request $request, PageCrawlerService $crawler): JsonResponse
    {
        $data = $request->validate([
            'url' => ['required', 'url', 'max:2048'],
            'force_browser' => ['boolean'],
        ]);

        try {
            $result = $crawler->crawl($data['url'], (bool) ($data['force_browser'] ?? false), 15);

            return response()->json([
                'success' => true,
                'url' => $data['url'],
                'finalUrl' => $result['finalUrl'],
                'title' => $result['title'],
                'description' => $result['description'],
                'image' => $result['image'],
                'priceRange' => $result['priceRange'],
                'detectedPlatform' => $result['detectedPlatform'],
                'ctaLinks' => $result['ctaLinks'],
                'renderedVia' => $result['renderedVia'],
                'stats' => $result['stats'],
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Save the compiled presell page to the database.
     */
    public function store(Request $request, PresellCompilerEngine $compiler, PresellExportService $exporter): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'track_id' => ['nullable', 'integer', 'exists:tracks,id'],
            'campaign_id' => ['nullable', 'string', 'max:64'],
            'page_type' => ['nullable', 'string', 'max:64'],
            'language' => ['nullable', 'string', 'max:10'],
            'variation' => ['nullable', 'array'],
            'html' => ['nullable', 'string'],
            'page_id' => ['nullable', 'integer', 'exists:pages,id'],
            'inline_images' => ['boolean'],
        ]);

        // Resolve or associate Track. pages.track_id is required, so standalone
        // saves still attach to a track, but we never overwrite by track_id.
        $trackId = $data['track_id'] ?? null;
        if (! $trackId) {
            $firstTrack = Track::query()->first();
            if (! $firstTrack) {
                $firstTrack = Track::query()->create([
                    'product_name' => $data['name'],
                    'platform' => 'other',
                    'affiliate_url' => $data['variation']['affiliateUrl'] ?? 'https://example.com',
                    'page_type' => $data['page_type'] ?? 'presell',
                    'strategy' => 'manual_cpc',
                    'language' => $data['language'] ?? 'en',
                ]);
            }
            $trackId = $firstTrack->id;
        }

        $inlineImages = $request->boolean('inline_images');
        $attributes = [
            'track_id' => $trackId,
            'campaign_id' => ! empty($data['campaign_id']) ? $data['campaign_id'] : null,
            'name' => $data['name'],
            'page_type' => $data['page_type'] ?? ($data['variation']['strategyType'] ?? 'presell'),
            'language' => $data['language'] ?? ($data['variation']['language'] ?? 'en'),
            'structure_json' => $data['variation'] ?? [],
            'injected_script' => '',
        ];

        // Overwrite only when the client sends an explicit page_id (editing an
        // existing saved page). A new name with the same track always creates.
        $pageId = $data['page_id'] ?? null;
        if ($pageId) {
            $page = Page::query()->findOrFail($pageId);
            $page->fill($attributes);
            $page->save();
        } else {
            $page = Page::query()->create(array_merge($attributes, [
                'html' => $data['html'] ?? '',
            ]));
        }

        $html = $data['html'] ?? '';
        $assetWarning = null;
        if (! empty($data['variation']) && ! $inlineImages && $this->variationHasFileAssets($data['variation'])) {
            $bundle = $exporter->persistForPage($page, $data['variation']);
            $html = $bundle['html'];
            $assetWarning = $bundle['warning'] ?? null;
        } elseif ($html === '' && ! empty($data['variation'])) {
            $html = $compiler->compile($data['variation']);
        }

        $page->update(['html' => $html]);

        $verb = $pageId ? 'updated' : 'saved';
        $redirect = redirect()->route('pages.index')->with('success', "Presell page '{$page->name}' {$verb} successfully.");
        if (is_string($assetWarning) && $assetWarning !== '') {
            $redirect->with('warning', $assetWarning);
        }

        return $redirect;
    }

    /**
     * Assign or unassign a page to a Google Ads campaign.
     */
    public function assignCampaign(Request $request, Page $page): RedirectResponse|JsonResponse
    {
        $data = $request->validate([
            'campaign_id' => ['nullable', 'string', 'max:64'],
        ]);

        $campaignId = ! empty($data['campaign_id']) ? trim($data['campaign_id']) : null;

        $page->update([
            'campaign_id' => $campaignId,
        ]);

        if ($request->wantsJson()) {
            return response()->json([
                'ok' => true,
                'success' => true,
                'page_id' => $page->id,
                'campaign_id' => $page->campaign_id,
                'message' => $campaignId ? 'Page assigned to campaign.' : 'Page unassigned from campaign.',
            ]);
        }

        return back()->with('success', $campaignId ? 'Page assigned to campaign.' : 'Page unassigned from campaign.');
    }

    /**
     * Direct download of compiled HTML (legacy single file) or a ZIP of index.html + assets/.
     */
    public function exportDirect(Request $request, PresellExportService $exporter): HttpResponse
    {
        $inlineImages = $request->boolean('inline_images');
        $variation = $request->input('variation');

        if (is_array($variation)) {
            $bundle = $exporter->build($variation, $inlineImages);
            $filename = $exporter->downloadFilename($variation, $inlineImages);

            $headers = [
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            ];
            $warning = $bundle['warning'] ?? null;
            if (is_string($warning) && $warning !== '') {
                $headers['X-Presell-Warning'] = $warning;
            }

            if ($inlineImages) {
                $headers['Content-Type'] = 'text/html; charset=UTF-8';

                return response($bundle['html'], 200, $headers);
            }

            $headers['Content-Type'] = 'application/zip';

            return response($exporter->zip($bundle['files']), 200, $headers);
        }

        $html = $request->input('html');
        if (empty($html)) {
            $html = '<!DOCTYPE html><html><body>Error generating page</body></html>';
        }

        return response($html, 200, [
            'Content-Type' => 'text/html; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="index.html"',
        ]);
    }

    /**
     * @param  array<string, mixed>  $variation
     */
    private function variationHasFileAssets(array $variation): bool
    {
        return trim((string) ($variation['backgroundHtml'] ?? '')) !== '';
    }

    /**
     * Legacy generate endpoint preserved for track integrations.
     */
    public function generate(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'track_id' => ['required', 'integer', 'exists:tracks,id'],
            'page_type' => ['required', Rule::in(array_keys(config('flowhub.page_types')))],
            'product_name' => ['required', 'string', 'max:160'],
            'language' => ['nullable', Rule::in(array_keys(config('flowhub.languages')))],
            'instructions' => ['nullable', 'string', 'max:4000'],
        ]);

        $jobId = (string) Str::uuid();

        GenerateCopyJob::dispatch(GenerateCopyJob::TYPE_OPENAI_PAGE, $data, $jobId);

        $cached = Cache::get("generate_copy_job:{$jobId}");
        if (is_array($cached) && ($cached['status'] ?? null) === 'completed' && ! empty($cached['result']['page_id'])) {
            $page = Page::query()->find($cached['result']['page_id']);
            if ($page) {
                return redirect()->route('pages.edit', $page)->with('success', 'Page generated. Review it, then export index.html.');
            }
        }

        return redirect()->route('pages.index')->with('success', 'Page generation job queued.');
    }

    public function edit(Page $page): Response
    {
        $page->load('track:id,product_name,public_script_key,page_type');

        $pageData = [
            'id' => $page->id,
            'name' => $page->name,
            'status' => $page->status ?? ($page->structure_json['status'] ?? 'completed'),
            'error' => $page->failureReason(),
            'failure_reason' => $page->failureReason(),
            'page_type' => $page->page_type,
            'page_type_label' => config('flowhub.page_types.'.$page->page_type, $page->page_type),
            'language' => $page->language,
            'structure' => $page->structure_json,
            'injected_script' => $page->injected_script,
            'product_name' => $page->track?->product_name,
        ];

        return Inertia::render('Pages/Builder', [
            'page' => $pageData,
            'currentPage' => $pageData,
            'pages' => Page::query()
                ->latest()
                ->get()
                ->map(fn (Page $p): array => [
                    'id' => $p->id,
                    'name' => $p->name,
                    'status' => $p->status ?? ($p->structure_json['status'] ?? 'completed'),
                    'error' => $p->failureReason(),
                    'failure_reason' => $p->failureReason(),
                    'page_type' => $p->page_type,
                    'updated_at' => $p->updated_at?->toDateTimeString(),
                ]),
            'jobStatus' => request()->query('job_id') ? Cache::get('clone_job:'.request()->query('job_id')) : null,
        ]);
    }

    /**
     * Retry a failed page generation or clone job.
     */
    public function retry(Request $request, Page $page): RedirectResponse|JsonResponse
    {
        $structure = is_array($page->structure_json) ? $page->structure_json : [];
        $jobId = (string) Str::uuid();

        $page->update([
            'status' => 'processing',
            'error_message' => null,
        ]);

        if ($page->page_type === 'cloned' || ! empty($structure['sourceUrl']) || ! empty($structure['cloned_url']) || ! empty($structure['url'])) {
            $sourceUrl = $structure['sourceUrl'] ?? $structure['cloned_url'] ?? $structure['url'] ?? $page->track?->affiliate_url ?? 'https://example.com';
            $affiliateLink = $structure['affiliateUrl'] ?? $structure['affiliate_link'] ?? $page->track?->affiliate_url ?? 'https://example.com';

            ClonePageJob::dispatch($jobId, [
                'url' => $sourceUrl,
                'affiliate_link' => $affiliateLink,
                'product_name' => $page->name,
                'page_id' => $page->id,
                'force_browser' => false,
                'strip_trackers' => true,
                'optimize_images' => true,
                'enable_param_pass_through' => true,
            ]);
        } else {
            GenerateCopyJob::dispatch(GenerateCopyJob::TYPE_VARIATIONS, [
                'page_id' => $page->id,
                'strategyType' => $page->page_type ?: 'flash_sale',
                'productName' => $page->name,
                'language' => $page->language ?: 'en',
                'affiliateUrl' => $page->track?->affiliate_url ?? 'https://example.com',
            ], $jobId);
        }

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'status' => 'processing',
                'job_id' => $jobId,
                'page_id' => $page->id,
                'message' => 'Job queued for retry.',
            ]);
        }

        return back()->with('success', "Retrying page generation for '{$page->name}'.");
    }

    public function update(Request $request, Page $page, HtmlRenderer $renderer): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'structure' => ['required', 'array'],
            'injected_script' => ['nullable', 'string', 'max:1000'],
        ]);
        $page->load('track');
        $script = $this->script($data['injected_script'] ?? '', $page);
        $structure = $renderer->normalize($data['structure']);
        $page->update([
            'name' => $data['name'],
            'structure_json' => $structure,
            'html' => $renderer->render($structure),
            'injected_script' => $script,
        ]);
        $page->track?->update(['page_type' => $page->page_type]);

        return back()->with('success', 'Page saved.');
    }

    public function preview(Request $request, Page $page, HtmlRenderer $renderer, HtmlDocument $document): JsonResponse
    {
        $data = $request->validate([
            'structure' => ['required', 'array'],
        ]);
        $html = $renderer->render($renderer->normalize($data['structure']));

        return response()->json([
            'html' => $document->wrap($html, $page->name),
        ]);
    }

    public function export(Page $page, HtmlDocument $document): HttpResponse
    {
        $page->load('track');
        $script = $page->injected_script;
        if ($page->track) {
            $script = $this->script($page->injected_script, $page);
        }

        // If the page was created via the standalone compiler, its html is already a full document
        if (str_starts_with(trim($page->html), '<!DOCTYPE html')) {
            $documentHtml = $page->html;
        } else {
            $documentHtml = $document->wrap($page->html, $page->name, $script);
        }

        return response($documentHtml, 200, [
            'Content-Type' => 'text/html; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="index.html"',
        ]);
    }

    public function destroy(Page $page): RedirectResponse
    {
        $page->delete();

        return redirect()->route('pages.index')->with('success', 'Page removed.');
    }

    private function script(string $script, Page $page): string
    {
        $track = $page->track;
        if (! $track) {
            return '';
        }
        $script = trim($script);
        if ($script === '') {
            return $track->scriptTag($page->id);
        }
        $pattern = '/^<script async src="(https?:\/\/[^"]+\/t\.js)" data-track="([A-Za-z0-9]+)" data-page="(\d*)"><\/script>$/';
        if (! preg_match($pattern, $script, $matches) || ! hash_equals($track->public_script_key, $matches[2])) {
            throw ValidationException::withMessages([
                'injected_script' => 'The script field must be this Track script tag.',
            ]);
        }
        if ($matches[3] !== '' && $matches[3] !== (string) $page->id) {
            throw ValidationException::withMessages([
                'injected_script' => 'The script field must point at this page.',
            ]);
        }

        return $script;
    }
}
