import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  escapeHtml,
  isPlaceholderProduct,
  renderBreadcrumbs,
  renderTopComplianceBox,
} from './helpers.mjs';
import { renderLayout } from './layout.mjs';

export function renderComparePage({ siteConfig, categories, comparison }) {
  const { a, b, slug } = comparison;
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const catA = categoriesMap.get(a.category)?.name || a.category;
  const catB = categoriesMap.get(b.category)?.name || b.category;
  const pageUrl = `/compare/${slug}/`;

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Compare', href: '/compare/' },
    { label: `${a.name} vs ${b.name}`, href: pageUrl },
  ];

  const isSample = a.is_sample || b.is_sample;
  const extraNotice = isSample
    ? 'One or more products in this comparison are clearly labeled sample placeholders for layout verification.'
    : '';

  const bodyContent = `<section class="section">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(siteConfig, null, extraNotice)}

    <div class="section-header">
      <p class="eyebrow">Side-by-Side Comparison</p>
      <h1 style="font-size: 34px; font-weight: 800;">${escapeHtml(a.name)} vs. ${escapeHtml(b.name)}</h1>
      <p>Compare supplement format, daily serving size, editorial transparency scores, single-bottle pricing, and return policies.</p>
    </div>

    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Comparison Criterion</th>
            <th style="background: var(--brand-teal-light); color: var(--brand-teal);">${escapeHtml(a.name)}</th>
            <th>${escapeHtml(b.name)}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Category</strong></td>
            <td>${escapeHtml(catA)}</td>
            <td>${escapeHtml(catB)}</td>
          </tr>
          <tr>
            <td><strong>Editorial Rubric Score</strong></td>
            <td><strong>${escapeHtml(Number(a.rating.overall).toFixed(1))} / 5.0</strong></td>
            <td><strong>${escapeHtml(Number(b.rating.overall).toFixed(1))} / 5.0</strong></td>
          </tr>
          <tr>
            <td><strong>Label Transparency</strong></td>
            <td>${escapeHtml(Number(a.rating.criteria.label_transparency).toFixed(1))} / 5.0</td>
            <td>${escapeHtml(Number(b.rating.criteria.label_transparency).toFixed(1))} / 5.0</td>
          </tr>
          <tr>
            <td><strong>Format</strong></td>
            <td>${escapeHtml(a.key_facts.format)}</td>
            <td>${escapeHtml(b.key_facts.format)}</td>
          </tr>
          <tr>
            <td><strong>Daily Serving</strong></td>
            <td>${escapeHtml(a.key_facts.serving_size)}</td>
            <td>${escapeHtml(b.key_facts.serving_size)}</td>
          </tr>
          <tr>
            <td><strong>Single-Bottle Price</strong></td>
            <td>${escapeHtml(a.price_notes.single_bottle)}</td>
            <td>${escapeHtml(b.price_notes.single_bottle)}</td>
          </tr>
          <tr>
            <td><strong>3-Bottle Bundle</strong></td>
            <td>${escapeHtml(a.price_notes.bundle_3)}</td>
            <td>${escapeHtml(b.price_notes.bundle_3)}</td>
          </tr>
          <tr>
            <td><strong>Return Window</strong></td>
            <td>${escapeHtml(a.key_facts.refund_window)}</td>
            <td>${escapeHtml(b.key_facts.refund_window)}</td>
          </tr>
          <tr>
            <td><strong>Primary Strength</strong></td>
            <td>${escapeHtml(a.pros[0] || '')}</td>
            <td>${escapeHtml(b.pros[0] || '')}</td>
          </tr>
          <tr>
            <td><strong>Main Limitation</strong></td>
            <td>${escapeHtml(a.cons[0] || '')}</td>
            <td>${escapeHtml(b.cons[0] || '')}</td>
          </tr>
          <tr>
            <td><strong>Full Review</strong></td>
            <td><a href="/${escapeHtml(a.slug)}/review/">Read ${escapeHtml(a.name)} Review</a></td>
            <td><a href="/${escapeHtml(b.slug)}/review/">Read ${escapeHtml(b.name)} Review</a></td>
          </tr>
          <tr>
            <td><strong>Merchant checkout</strong></td>
            <td><a class="btn btn-primary btn-sm" href="/go/${escapeHtml(a.slug)}/" rel="sponsored nofollow noopener">Check ${escapeHtml(a.name)} price</a></td>
            <td><a class="btn btn-secondary btn-sm" href="/go/${escapeHtml(b.slug)}/" rel="sponsored nofollow noopener">Check ${escapeHtml(b.name)} price</a></td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pros-cons">
      <div class="panel">
        <h2>When ${escapeHtml(a.name)} Fits Better</h2>
        <p style="color: var(--text-muted); font-size: 14px;">${escapeHtml(a.editorial.who_is_it_for)}</p>
        <p style="font-size: 14px;"><strong>Verdict:</strong> ${escapeHtml(a.one_line_verdict)}</p>
      </div>
      <div class="panel">
        <h2>When ${escapeHtml(b.name)} Fits Better</h2>
        <p style="color: var(--text-muted); font-size: 14px;">${escapeHtml(b.editorial.who_is_it_for)}</p>
        <p style="font-size: 14px;"><strong>Verdict:</strong> ${escapeHtml(b.one_line_verdict)}</p>
      </div>
    </div>
  </div>
</section>`;

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `${a.name} vs ${b.name} Comparison | ${siteConfig.siteName}`,
    metaDescription: `Side-by-side comparison of ${a.name} and ${b.name}: ingredient transparency, daily servings, pricing tiers, and refund terms.`,
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, pageUrl),
    robotsDirective: isSample ? 'noindex, follow' : 'index, follow',
    ogType: 'article',
    activeNav: 'compare',
    schemas: [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    bodyContent,
  });
}

export function renderCompareIndexPage({ siteConfig, categories, comparisons }) {
  const pageUrl = '/compare/';
  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Comparisons', href: pageUrl },
  ];

  const liveComparisons = comparisons.filter(
    (comp) => !isPlaceholderProduct(comp.a) && !isPlaceholderProduct(comp.b)
  );
  const cardsHtml = liveComparisons
    .map(
      (comp) => `<article class="panel">
  <span class="badge badge-teal">Comparison Guide</span>
  <h2 style="margin-top: 12px;">${escapeHtml(comp.a.name)} vs. ${escapeHtml(comp.b.name)}</h2>
  <p style="color: var(--text-muted); font-size: 14px;">Side-by-side look at disclosed labels, serving counts, pricing, and return policies.</p>
  <div class="cta-stack">
    <a class="btn btn-primary btn-sm" href="/compare/${escapeHtml(comp.slug)}/">Open Comparison</a>
    <a class="btn btn-outline btn-sm" href="/${escapeHtml(comp.a.slug)}/review/">${escapeHtml(comp.a.name)} Review</a>
  </div>
</article>`
    )
    .join('\n      ');

  const bodyContent = `<section class="section">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(siteConfig)}
    <div class="section-header">
      <p class="eyebrow">Directory</p>
      <h1>Product Comparisons</h1>
      <p>Objective side-by-side tables comparing supplement labels, per-day pricing, and refund windows. Individual write-ups live in the <a href="/reviews/">reviews hub</a>.</p>
    </div>
    <div class="pros-cons">
      ${cardsHtml || '<div class="empty-state coming-soon"><h2>Comparisons coming soon</h2><p>Live side-by-side tables will appear here after we publish product reviews. See the <a href="/reviews/">reviews hub</a>.</p></div>'}
    </div>
  </div>
</section>`;

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `Supplement Comparisons | ${siteConfig.siteName}`,
    metaDescription: 'Side-by-side supplement comparisons evaluating ingredient labels, pricing tiers, and return windows.',
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, pageUrl),
    robotsDirective: 'index, follow',
    activeNav: 'compare',
    schemas: [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    bodyContent,
  });
}
