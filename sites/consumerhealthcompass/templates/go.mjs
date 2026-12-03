import { buildCanonicalUrl, escapeHtml, safeJsonForScript } from './helpers.mjs';

export function renderGoRedirectPage({ siteConfig, product }) {
  const canonicalUrl = buildCanonicalUrl(siteConfig.siteUrl, `/go/${product.slug}/`);
  const trackKey = product.tracking_params?.flowhub_track_key || siteConfig.tracking.defaultTrackKey || '';
  const pageId = product.tracking_params?.flowhub_page_ids?.bof || product.tracking_params?.flowhub_page_ids?.review || '';
  const collectUrl = siteConfig.tracking.flowhubScriptUrl.replace(/\/t\.js(?:\?.*)?$/, '/t/collect');

  const fallbackTarget = (() => {
    try {
      const url = new URL(product.affiliate_url);
      const staticParams = product.tracking_params?.static_params || {};
      for (const [k, v] of Object.entries(staticParams)) {
        if (v !== '' && v !== null && v !== undefined && !url.searchParams.has(k)) {
          url.searchParams.set(k, String(v));
        }
      }
      return url.toString();
    } catch {
      return product.affiliate_url;
    }
  })();

  const goConfig = {
    affiliateUrl: product.affiliate_url,
    staticParams: product.tracking_params?.static_params || {},
    clickParam: product.tracking_params?.click_param || 'tid',
    trackKey,
    pageId,
    collectUrl,
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Redirecting to ${escapeHtml(product.name)} | ${escapeHtml(siteConfig.siteName)}</title>
  <meta name="description" content="Affiliate redirect notice for ${escapeHtml(product.name)} on ${escapeHtml(siteConfig.siteName)}.">
  <meta name="robots" content="noindex, nofollow">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
  <link rel="stylesheet" href="/assets/css/styles.css">
</head>
<body>
  <main id="main-content" class="section">
    <div class="reading-container">
      <div class="article-body" style="text-align: center;">
        <p class="eyebrow">Outbound Partner Redirect</p>
        <h1>Taking you to ${escapeHtml(product.name)}</h1>
        <p>${escapeHtml(siteConfig.disclosures.topBar)}</p>
        ${
          product.is_sample
            ? `<div class="compliance-box" style="text-align: left;"><p><strong>Sample Placeholder:</strong> ${escapeHtml(product.sample_notice)}</p></div>`
            : ''
        }
        <p>If your browser does not redirect automatically within a moment, use the button below.</p>
        <div class="cta-stack" style="justify-content: center;">
          <a id="continue-link" class="btn btn-primary" href="${escapeHtml(fallbackTarget)}" rel="sponsored nofollow noopener">Continue to Official Store</a>
          <a class="btn btn-outline" href="/${escapeHtml(product.slug)}/review/">Return to Review</a>
        </div>
      </div>
    </div>
  </main>
  <script>
    (function () {
      var cfg = ${safeJsonForScript(goConfig)};
      var PASS_THROUGH = ["gclid", "gbraid", "wbraid", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

      function readStoredAttr() {
        try {
          var raw = sessionStorage.getItem("chc_attribution");
          if (!raw) return {};
          var parsed = JSON.parse(raw);
          return parsed && typeof parsed === "object" ? parsed : {};
        } catch (e) {
          return {};
        }
      }

      var query = new URLSearchParams(window.location.search);
      var stored = readStoredAttr();
      var merged = {};

      for (var i = 0; i < PASS_THROUGH.length; i += 1) {
        var key = PASS_THROUGH[i];
        var val = query.get(key) || stored[key];
        if (val) merged[key] = val;
      }

      var sessionId = "";
      if (cfg.trackKey) {
        try {
          sessionId = sessionStorage.getItem("flowhub_" + cfg.trackKey) || "";
        } catch (e) {}
      }

      var target;
      try {
        target = new URL(cfg.affiliateUrl);
      } catch (e) {
        return;
      }

      var staticEntries = Object.entries(cfg.staticParams || {});
      for (var s = 0; s < staticEntries.length; s += 1) {
        var sk = staticEntries[s][0];
        var sv = staticEntries[s][1];
        if (sv !== "" && sv !== null && sv !== undefined && !target.searchParams.has(sk)) {
          target.searchParams.set(sk, String(sv));
        }
      }

      var mergedEntries = Object.entries(merged);
      for (var m = 0; m < mergedEntries.length; m += 1) {
        target.searchParams.set(mergedEntries[m][0], mergedEntries[m][1]);
      }

      if (cfg.clickParam) {
        if (sessionId) {
          target.searchParams.set(cfg.clickParam, sessionId);
        } else if (merged.gclid && !target.searchParams.has(cfg.clickParam)) {
          target.searchParams.set(cfg.clickParam, merged.gclid);
        }
      }

      var finalUrl = target.toString();
      var link = document.getElementById("continue-link");
      if (link) link.setAttribute("href", finalUrl);

      if (cfg.trackKey && cfg.collectUrl && typeof fetch === "function") {
        try {
          fetch(cfg.collectUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            keepalive: true,
            body: JSON.stringify({
              key: cfg.trackKey,
              session_id: sessionId || null,
              page_id: cfg.pageId ? Number(cfg.pageId) : null,
              time_on_page: 1,
              gclid: merged.gclid || null,
              gbraid: merged.gbraid || null,
              wbraid: merged.wbraid || null,
              referrer: document.referrer || null,
              presell_hop: true,
              engagement: {
                scroll_depth: 100,
                cta_clicks: 1,
                button_clicks: 1,
                form_interactions: 0,
                exit_intent: false,
                presell_hop: true
              }
            })
          }).catch(function () {});
        } catch (e) {}
      }

      setTimeout(function () {
        window.location.replace(finalUrl);
      }, 150);
    })();
  </script>
  <script async src="${escapeHtml(siteConfig.tracking.flowhubScriptUrl)}" data-track="${escapeHtml(trackKey)}" data-page="${escapeHtml(pageId)}"></script>
</body>
</html>
`;
}
