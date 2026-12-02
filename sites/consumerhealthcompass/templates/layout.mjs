import { escapeHtml, renderJsonLd, safeJsonForScript } from './helpers.mjs';

export function renderLayout({
  siteConfig,
  categories,
  pageTitle,
  metaDescription,
  canonicalUrl,
  robotsDirective = 'index, follow',
  ogType = 'website',
  activeNav = '',
  schemas = [],
  flowhubTrackKey = '',
  flowhubPageId = '',
  bodyContent,
}) {
  const trackKey = flowhubTrackKey || siteConfig.tracking.defaultTrackKey || '';
  const pageId = flowhubPageId || '';

  const clientTrackingConfig = {
    ga4MeasurementId: siteConfig.tracking.ga4MeasurementId || '',
    googleAdsConversionId: siteConfig.tracking.googleAdsConversionId || '',
    googleAdsConversionLabel: siteConfig.tracking.googleAdsConversionLabel || '',
  };

  const footerCategoryLinks = categories
    .map(
      (cat) =>
        `<li><a href="/category/${escapeHtml(cat.slug)}/">${escapeHtml(cat.name)}</a></li>`
    )
    .join('\n            ');

  const navCurrent = (key) => (activeNav === key ? ' aria-current="page"' : '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <meta name="robots" content="${escapeHtml(robotsDirective)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
  <meta property="og:site_name" content="${escapeHtml(siteConfig.siteName)}">
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(metaDescription)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(siteConfig.siteUrl)}/assets/images/og-default.svg">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(metaDescription)}">
  <link rel="stylesheet" href="/assets/css/styles.css">
  ${renderJsonLd(schemas)}
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>

  <div class="disclosure-strip" role="note" aria-label="Affiliate disclosure">
    <div class="container disclosure-strip__inner">
      <span>${escapeHtml(siteConfig.disclosures.topBar)} <a href="/affiliate-disclosure/">How we stay independent</a>.</span>
    </div>
  </div>

  <header class="site-header">
    <div class="container site-header__inner">
      <a class="brand-logo" href="/" aria-label="${escapeHtml(siteConfig.siteName)} home">
        <svg class="brand-logo__icon" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
          <circle cx="14" cy="14" r="12.5" fill="none" stroke="currentColor" stroke-width="2"/>
          <polygon points="14,5 17,14 14,23 11,14" fill="currentColor"/>
          <circle cx="14" cy="14" r="2" fill="#ffffff"/>
        </svg>
        <span class="brand-logo__text">
          <span class="brand-logo__title">${escapeHtml(siteConfig.siteName)}</span>
          <span class="brand-logo__sub">Independent Supplement Reviews</span>
        </span>
      </a>

      <nav class="nav-desktop" aria-label="Primary navigation">
        <a href="/reviews/"${navCurrent('reviews')}>Reviews</a>
        <a href="/categories/"${navCurrent('categories')}>Categories</a>
        <a href="/compare/"${navCurrent('compare')}>Compare</a>
        <a href="/about/"${navCurrent('about')}>About</a>
      </nav>

      <button
        type="button"
        class="nav-toggle"
        data-nav-toggle
        aria-expanded="false"
        aria-controls="mobile-nav"
        aria-label="Toggle navigation menu"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
        <span class="nav-toggle__label">Menu</span>
      </button>
    </div>

    <nav id="mobile-nav" class="nav-mobile" aria-label="Mobile navigation" hidden>
      <div class="container nav-mobile__inner">
        <a href="/reviews/">Reviews</a>
        <a href="/categories/">Categories</a>
        <a href="/compare/">Compare</a>
        <a href="/about/">About</a>
        <a href="/affiliate-disclosure/">Affiliate Disclosure</a>
        <a href="/contact/">Contact Editorial Team</a>
      </div>
    </nav>
  </header>

  <main id="main-content">
    ${bodyContent}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-disclaimers">
        <div class="footer-disclaimer-card">
          <h2>Affiliate Disclosure</h2>
          <p>${escapeHtml(siteConfig.disclosures.affiliateSummary)} Read our full <a href="/affiliate-disclosure/">Affiliate Disclosure</a>.</p>
        </div>
        <div class="footer-disclaimer-card">
          <h2>Medical &amp; FDA Disclaimer</h2>
          <p>${escapeHtml(siteConfig.disclosures.medicalSummary)} Read our full <a href="/medical-disclaimer/">Medical Disclaimer</a>.</p>
        </div>
      </div>

      <div class="footer-grid">
        <div class="footer-col">
          <strong class="footer-brand">${escapeHtml(siteConfig.siteName)}</strong>
          <p class="footer-copy">Structured, label-first evaluations of dietary supplements and consumer health products. Published by ${escapeHtml(siteConfig.publisher)}.</p>
          <p class="footer-copy">Contact: <a href="mailto:${escapeHtml(siteConfig.contactEmail)}">${escapeHtml(siteConfig.contactEmail)}</a></p>
        </div>
        <div class="footer-col">
          <h3>Explore</h3>
          <ul>
            <li><a href="/reviews/">All Product Reviews</a></li>
            <li><a href="/categories/">Health Categories</a></li>
            <li><a href="/compare/">Side-by-Side Comparisons</a></li>
            <li><a href="/about/">Methodology &amp; About Us</a></li>
            <li><a href="/contact/">Contact &amp; Corrections</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Categories</h3>
          <ul>
            ${footerCategoryLinks}
          </ul>
        </div>
        <div class="footer-col">
          <h3>Policies &amp; Compliance</h3>
          <ul>
            <li><a href="/affiliate-disclosure/">Affiliate Disclosure</a></li>
            <li><a href="/medical-disclaimer/">Medical Disclaimer</a></li>
            <li><a href="/privacy-policy/">Privacy Policy</a></li>
            <li><a href="/cookie-policy/">Cookie Policy</a></li>
            <li><a href="/terms/">Terms of Use</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <p>&copy; 2026 ${escapeHtml(siteConfig.siteName)}. All rights reserved. Informational content only; not medical advice.</p>
      </div>
    </div>
  </footer>

  <div id="cookie-banner" class="cookie-banner" role="region" aria-label="Cookie preferences" hidden>
    <div class="container cookie-banner__inner">
      <p class="cookie-banner__text">
        We use essential storage to remember your privacy choices and first-party attribution parameters. Optional analytics tags remain off unless you accept. See our <a href="/cookie-policy/">Cookie Policy</a> and <a href="/privacy-policy/">Privacy Policy</a>.
      </p>
      <div class="cookie-banner__actions">
        <button type="button" class="btn btn-outline btn-sm" data-cookie-accept="essential">Essential Only</button>
        <button type="button" class="btn btn-primary btn-sm" data-cookie-accept="all">Accept All</button>
      </div>
    </div>
  </div>

  <script>
    window.CHC_CONFIG = ${safeJsonForScript(clientTrackingConfig)};
  </script>
  <script defer src="/assets/js/site.js"></script>
  <script async src="${escapeHtml(siteConfig.tracking.flowhubScriptUrl)}" data-track="${escapeHtml(trackKey)}" data-page="${escapeHtml(pageId)}"></script>
</body>
</html>
`;
}
