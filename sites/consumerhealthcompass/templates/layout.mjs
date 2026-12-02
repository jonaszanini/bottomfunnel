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

  <div class="disclosure-strip" role="note" aria-label="Affiliate and medical disclosure">
    <div class="container disclosure-strip__inner">
      <span><strong>Medical &amp; Affiliate Notice:</strong> Informational content only, not medical advice. ${escapeHtml(siteConfig.disclosures.topBar)}</span>
      <a href="/affiliate-disclosure/">Advertising &amp; Research Disclosure</a>
    </div>
  </div>

  <header class="site-header">
    <div class="container site-header__inner">
      <a class="brand-logo" href="/" aria-label="${escapeHtml(siteConfig.siteName)} home">
        <div class="brand-logo__mark" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="9" stroke-opacity="0.45"/>
            <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" stroke="none"/>
            <circle cx="12" cy="12" r="1.5" fill="#0F766E" stroke="#ffffff" stroke-width="1.5"/>
          </svg>
        </div>
        <div class="brand-logo__text">
          <span class="brand-logo__title">Consumer Health <span class="brand-logo__accent">Compass</span></span>
          <span class="brand-logo__sub">Independent Wellness Research</span>
        </div>
      </a>

      <nav class="nav-desktop" aria-label="Primary navigation">
        <a href="/reviews/"${navCurrent('reviews')}>Reviews</a>
        <a href="/categories/"${navCurrent('categories')}>Categories</a>
        <a href="/compare/"${navCurrent('compare')}>Compare</a>
        <a href="/about/"${navCurrent('about')}>Research Standards</a>
      </nav>

      <div class="header-actions">
        <a class="btn btn-primary btn-sm header-cta" href="/#featured-picks">See Top Picks &rarr;</a>
        <button
          type="button"
          class="nav-toggle"
          data-nav-toggle
          aria-expanded="false"
          aria-controls="mobile-nav"
          aria-label="Toggle navigation menu"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <line x1="4" y1="6" x2="20" y2="6"/>
            <line x1="4" y1="12" x2="20" y2="12"/>
            <line x1="4" y1="18" x2="20" y2="18"/>
          </svg>
          <span>Menu</span>
        </button>
      </div>
    </div>

    <nav id="mobile-nav" class="nav-mobile" aria-label="Mobile navigation" hidden>
      <div class="container nav-mobile__inner">
        <a href="/reviews/">All Product Reviews</a>
        <a href="/categories/">Health Categories</a>
        <a href="/compare/">Side-by-Side Comparisons</a>
        <a href="/about/">Research Standards &amp; Methodology</a>
        <a href="/affiliate-disclosure/">Affiliate Disclosure</a>
        <a href="/contact/">Contact Editorial Desk</a>
      </div>
    </nav>
  </header>

  <main id="main-content">
    ${bodyContent}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <div class="footer-brand-row">
            <div class="footer-brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="9" stroke-opacity="0.45"/>
                <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" stroke="none"/>
              </svg>
            </div>
            <strong class="footer-brand">${escapeHtml(siteConfig.siteName)}</strong>
          </div>
          <p class="footer-copy">${escapeHtml(siteConfig.tagline)} Published by ${escapeHtml(siteConfig.publisher)}.</p>
          <p class="footer-copy">Institutional Inquiries: <a href="mailto:${escapeHtml(siteConfig.contactEmail)}">${escapeHtml(siteConfig.contactEmail)}</a></p>
        </div>

        <div class="footer-col">
          <h3>Research Categories</h3>
          <ul>
            ${footerCategoryLinks}
          </ul>
        </div>

        <div class="footer-col">
          <h3>Explore</h3>
          <ul>
            <li><a href="/reviews/">All Product Reviews</a></li>
            <li><a href="/categories/">Category Directories</a></li>
            <li><a href="/compare/">Side-by-Side Comparisons</a></li>
            <li><a href="/about/">Research Methodology</a></li>
            <li><a href="/contact/">Contact Editorial Desk</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h3>Standards &amp; Legal</h3>
          <ul>
            <li><a href="/affiliate-disclosure/">Affiliate Disclosure</a></li>
            <li><a href="/medical-disclaimer/">Medical Disclaimer</a></li>
            <li><a href="/privacy-policy/">Privacy Policy</a></li>
            <li><a href="/cookie-policy/">Cookie Policy</a></li>
            <li><a href="/terms/">Terms of Use</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-disclaimers">
        <div class="footer-disclaimer-card">
          <h2>Affiliate &amp; Advertising Disclosure</h2>
          <p>${escapeHtml(siteConfig.disclosures.affiliateSummary)} <a href="/affiliate-disclosure/">Read full disclosure</a>.</p>
        </div>
        <div class="footer-disclaimer-card">
          <h2>Mandatory Medical &amp; FDA Disclaimer</h2>
          <p>${escapeHtml(siteConfig.disclosures.medicalSummary)} <a href="/medical-disclaimer/">Read medical disclaimer</a>.</p>
        </div>
      </div>

      <div class="footer-bottom">
        <p>&copy; 2026 ${escapeHtml(siteConfig.siteName)} (consumerhealthcompass.com). All rights reserved.</p>
        <p>Independent Wellness Research | US / CA Editions</p>
      </div>
    </div>
  </footer>

  <div id="cookie-banner" class="cookie-banner" role="region" aria-label="Cookie preferences" hidden>
    <div class="container cookie-banner__inner">
      <p class="cookie-banner__text">
        We use essential browser storage for privacy choices and first-party attribution parameters. Optional analytics remain off unless you accept. See our <a href="/cookie-policy/">Cookie Policy</a> and <a href="/privacy-policy/">Privacy Policy</a>.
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
