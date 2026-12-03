import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  escapeHtml,
  renderBreadcrumbs,
  renderProductCard,
  renderTopComplianceBox,
} from './helpers.mjs';
import { renderLayout } from './layout.mjs';

export function renderCategoryPage({ siteConfig, categories, category, products }) {
  const catProducts = [...products]
    .filter((p) => p.category === category.slug)
    .sort((a, b) => Number(b.rating.overall) - Number(a.rating.overall));
  const pageUrl = `/category/${category.slug}/`;

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Categories', href: '/categories/' },
    { label: category.name, href: pageUrl },
  ];

  const topPick = catProducts[0] || null;

  const rankedCardsHtml =
    catProducts.length > 0
      ? catProducts
          .map((p, idx) => {
            const isTop = idx === 0;
            return `<article class="ranked-offer${isTop ? ' ranked-offer--top' : ''}">
  ${
    isTop
      ? `<div class="ranked-offer__ribbon">
    <span>#1 Overall Evaluation in ${escapeHtml(category.name)}</span>
    <span>Composite Score: ${escapeHtml(Number(p.rating.overall).toFixed(1))} / ${escapeHtml(Number(p.rating.max).toFixed(1))}</span>
  </div>`
      : ''
  }
  <div class="ranked-offer__body">
    <div class="ranked-offer__media">
      <img src="${escapeHtml(p.image.src)}" alt="${escapeHtml(p.image.alt)}" width="${Number(p.image.width) || 320}" height="${Number(p.image.height) || 240}" loading="lazy">
      <span style="font-size: 11px; font-weight: 700; color: var(--text-subtle); margin-top: 8px;">${escapeHtml(p.key_facts.format)} (${escapeHtml(p.key_facts.servings_per_container)} servings)</span>
    </div>
    <div>
      <div class="product-card__meta" style="margin-bottom: 8px;">
        <span class="badge ${isTop ? 'badge-emerald' : 'badge-neutral'}">#${idx + 1} Evaluated Pick</span>
        ${p.is_sample ? '<span class="badge badge-sample">Sample Placeholder</span>' : ''}
      </div>
      <h3 style="font-size: 22px; font-weight: 800; margin-bottom: 6px;">${idx + 1}. ${escapeHtml(p.name)}</h3>
      <p style="font-size: 14px; font-weight: 600; color: var(--brand-teal); margin: 0 0 10px;">${escapeHtml(p.one_line_verdict)}</p>
      <p style="font-size: 13.5px; color: var(--text-muted); margin: 0 0 12px;">${escapeHtml(p.short_description)}</p>
      <div style="display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px;">
        <span class="badge badge-neutral">Serving: ${escapeHtml(p.key_facts.serving_size)}</span>
        <span class="badge badge-neutral">Single: ${escapeHtml(p.price_notes.single_bottle)}</span>
        <span class="badge badge-teal">${escapeHtml(p.key_facts.refund_window)}</span>
      </div>
    </div>
    <div class="ranked-offer__cta">
      <div style="text-align: center;">
        <span style="display: block; font-size: 11px; color: var(--text-subtle);">Return Guarantee</span>
        <strong style="font-size: 13px;">${escapeHtml(p.key_facts.refund_window)}</strong>
      </div>
      <a class="btn btn-primary" href="/go/${escapeHtml(p.slug)}/" rel="sponsored nofollow noopener">View Official Offer &rarr;</a>
      <a class="btn btn-outline btn-sm" href="/${escapeHtml(p.slug)}/review/">See Full Evaluation</a>
    </div>
  </div>
</article>`;
          })
          .join('\n      ')
      : `<div class="empty-state">
      <h2>Editorial Guides Coming Soon</h2>
      <p>We are completing formulation audits for ${escapeHtml(category.name)}. Meanwhile, explore our active reviews or read our research rubric.</p>
      <div class="cta-stack" style="justify-content: center;">
        <a class="btn btn-primary" href="/reviews/">Browse Available Reviews</a>
        <a class="btn btn-outline" href="/about/">How We Review</a>
      </div>
    </div>`;

  const bodyContent = `<section class="subpage-hero">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    <div class="subpage-hero__grid">
      <div>
        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 14px;">
          <span class="badge badge-teal" style="background: var(--brand-teal); color: #ffffff;">Category Research Guide</span>
          <span class="badge badge-neutral">Last Updated: ${escapeHtml(siteConfig.lastUpdated)}</span>
        </div>
        <h1 style="font-size: 36px; font-weight: 800; margin-bottom: 12px;">${escapeHtml(category.name)} Solutions</h1>
        <p style="font-size: 17px; color: var(--text-muted); margin: 0;">${escapeHtml(category.description)} Review label checklists and evaluated picks below.</p>
      </div>

      <aside class="glance-box" aria-label="Category summary">
        <h2>Category At-a-Glance</h2>
        <div class="glance-row">
          <span style="color: var(--text-subtle);">Evaluated Entries</span>
          <strong>${catProducts.length} ${catProducts.length === 1 ? 'Product' : 'Products'}</strong>
        </div>
        <div class="glance-row">
          <span style="color: var(--text-subtle);">Top Ranked Pick</span>
          ${topPick ? `<a href="/${escapeHtml(topPick.slug)}/review/" style="font-weight: 700;">${escapeHtml(topPick.name)}</a>` : '<strong>In Review</strong>'}
        </div>
        <div class="glance-row">
          <span style="color: var(--text-subtle);">Open Label Required</span>
          <strong style="color: var(--emerald-text);">Yes (No Proprietary Blends)</strong>
        </div>
      </aside>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    ${renderTopComplianceBox(siteConfig)}

    <div class="article-body" style="margin-bottom: 28px;">
      <p class="eyebrow">Consumer Research Checklist</p>
      <h2>What to Look For in ${escapeHtml(category.name)} Supplements</h2>
      <div class="methodology-grid" style="margin-top: 16px;">
        <div class="method-card">
          <div class="method-card__num">01</div>
          <h3>Disclosed Milligram Amounts</h3>
          <p>Look for individual ingredient weights rather than grouped proprietary blend totals.</p>
        </div>
        <div class="method-card">
          <div class="method-card__num method-card__num--blue">02</div>
          <h3>Realistic Serving &amp; Cost</h3>
          <p>Check capsules per day and calculate the 30-day supply cost across bottle bundles.</p>
        </div>
        <div class="method-card">
          <div class="method-card__num method-card__num--dark">03</div>
          <h3>Verified Return Terms</h3>
          <p>Confirm the refund window, whether one-time purchases are clear, and contact channels.</p>
        </div>
      </div>
    </div>

    <div class="section-header">
      <p class="eyebrow">Comparative Rankings</p>
      <h2>Evaluated ${escapeHtml(category.name)} Formulations</h2>
    </div>
    ${rankedCardsHtml}
  </div>
</section>`;

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `${category.name} Supplement Reviews | ${siteConfig.siteName}`,
    metaDescription: `${category.name} product reviews: ${category.description}`,
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, pageUrl),
    robotsDirective: 'index, follow',
    activeNav: 'categories',
    schemas: [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    bodyContent,
  });
}

export function renderCategoriesIndexPage({ siteConfig, categories, products }) {
  const pageUrl = '/categories/';
  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Categories', href: pageUrl },
  ];

  const cardsHtml = categories
    .map((cat, idx) => {
      const count = products.filter((p) => p.category === cat.slug).length;
      const countLabel =
        count > 0
          ? `${count} Evaluated ${count === 1 ? 'Pick' : 'Picks'}`
          : 'Guide Ready';
      const isBlue = idx % 2 === 1;
      return `<article class="category-card">
  <div>
    <div class="category-card__top">
      <div class="category-card__icon${isBlue ? ' category-card__icon--blue' : ''}" aria-hidden="true">
        <svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
      </div>
      <span class="badge ${count > 0 ? 'badge-teal' : 'badge-neutral'}">${escapeHtml(countLabel)}</span>
    </div>
    <h2>${escapeHtml(cat.name)}</h2>
    <p>${escapeHtml(cat.description)}</p>
  </div>
  <a class="category-card__cta" href="/category/${escapeHtml(cat.slug)}/">
    <span>Explore ${escapeHtml(cat.name)}</span>
    <span>&rarr;</span>
  </a>
</article>`;
    })
    .join('\n      ');

  const bodyContent = `<section class="section">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(siteConfig)}
    <div class="section-header">
      <p class="eyebrow">Research Directories</p>
      <h1>All Supplement &amp; Health Categories</h1>
      <p>Browse consumer health categories structured around ingredient transparency, daily cost, and return policy checks.</p>
    </div>
    <div class="category-grid">
      ${cardsHtml}
    </div>
  </div>
</section>`;

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `Health & Supplement Categories | ${siteConfig.siteName}`,
    metaDescription: 'Browse consumer health categories including blood sugar support, weight management, joint health, sleep, and oral health.',
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, pageUrl),
    robotsDirective: 'index, follow',
    activeNav: 'categories',
    schemas: [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    bodyContent,
  });
}

export function renderReviewsIndexPage({ siteConfig, categories, products }) {
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const pageUrl = '/reviews/';
  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Reviews', href: pageUrl },
  ];

  const cardsHtml = products.map((p) => renderProductCard(p, categoriesMap)).join('\n      ');

  const bodyContent = `<section class="section">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(siteConfig)}
    <div class="section-header">
      <p class="eyebrow">Evaluation Directory</p>
      <h1>All Supplement &amp; Health Product Reviews</h1>
      <p>Filter by keyword to inspect formulation audits, pros and limitations, and authorized pricing guides.</p>
    </div>
    <form class="hero-search" role="search" onsubmit="return false;" style="margin-bottom: 24px;">
      <label for="reviews-search" class="sr-only">Filter reviews</label>
      <input
        id="reviews-search"
        type="search"
        class="hero-search__input"
        placeholder="Filter reviews by name or category..."
        data-search-input
        autocomplete="off"
      >
    </form>
    <div class="product-grid">
      ${cardsHtml}
    </div>
    <div class="empty-state" data-search-empty hidden>
      No product reviews matched your search. Clear the filter to see all listings.
    </div>
  </div>
</section>`;

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `All Product Reviews | ${siteConfig.siteName}`,
    metaDescription: 'Directory of label-first consumer health and supplement reviews with ingredient audits and pricing checks.',
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, pageUrl),
    robotsDirective: 'index, follow',
    activeNav: 'reviews',
    schemas: [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    bodyContent,
  });
}
