import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  buildCollectionPageSchema,
  buildOrganizationSchema,
  escapeHtml,
  isPlaceholderProduct,
  renderBreadcrumbs,
  renderProductCard,
  renderTopComplianceBox,
} from './helpers.mjs';
import { renderLayout } from './layout.mjs';

export function renderCategoryPage({ siteConfig, categories, category, products }) {
  const liveProducts = [...products]
    .filter((p) => p.category === category.slug && !isPlaceholderProduct(p))
    .sort((a, b) => String(b.last_reviewed).localeCompare(String(a.last_reviewed)));
  const placeholderProducts = products.filter(
    (p) => p.category === category.slug && isPlaceholderProduct(p)
  );
  const catProducts = liveProducts;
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
      <a class="btn btn-primary" href="/go/${escapeHtml(p.slug)}/" rel="sponsored nofollow noopener">Check current offer &rarr;</a>
      <a class="btn btn-outline btn-sm" href="/${escapeHtml(p.slug)}/review/">Read the review</a>
    </div>
  </div>
</article>`;
          })
          .join('\n      ')
      : `<div class="empty-state coming-soon">
      <h2>Reviews coming soon</h2>
      <p>We have not published a live ${escapeHtml(category.name)} review yet. Browse the reviews hub or read how the editorial team inspects labels.</p>
      <div class="cta-stack" style="justify-content: center;">
        <a class="btn btn-primary" href="/reviews/">Browse all reviews</a>
        <a class="btn btn-outline" href="/about/">Editorial policy</a>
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
        <h1 class="page-title" style="margin-bottom: 12px;">${escapeHtml(category.name)} Solutions</h1>
        <p style="font-size: 17px; color: var(--text-muted); margin: 0;">${escapeHtml(category.description)} Review label checklists below, or see the <a href="/reviews/">reviews hub</a>.</p>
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

    ${
      catProducts.length > 0
        ? `<div class="section-header">
      <p class="eyebrow">Published reviews</p>
      <h2>${escapeHtml(category.name)} reviews</h2>
    </div>
    ${rankedCardsHtml}`
        : rankedCardsHtml
    }
    ${
      placeholderProducts.length > 0
        ? `<div class="coming-soon coming-soon--inline">
      <h2>Coming soon in this category</h2>
      <p>The entries below are layout placeholders, not live product reviews.</p>
      <ul class="coming-soon__list">
        ${placeholderProducts
          .map(
            (p) =>
              `<li><span class="badge badge-sample">Coming soon</span> ${escapeHtml(p.name)}</li>`
          )
          .join('\n        ')}
      </ul>
      <p><a href="/reviews/">See all reviews</a> · <a href="/about/">Editorial policy</a></p>
    </div>`
        : `<p class="hub-meta"><a href="/reviews/">See all reviews</a> · <a href="/about/">Editorial policy</a></p>`
    }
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
      <p>Browse consumer health categories structured around ingredient transparency, daily cost, and return policy checks. Live write-ups also appear in the <a href="/reviews/">reviews hub</a>.</p>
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
  const liveProducts = products.filter((p) => !isPlaceholderProduct(p));
  const placeholderProducts = products.filter((p) => isPlaceholderProduct(p));
  const pageTitle = `Independent Supplement Reviews | ${siteConfig.siteName}`;
  const metaDescription =
    'Independent supplement reviews of labels, serving costs, and refund terms. Not medical advice; consult a licensed professional before using one.';
  const canonicalUrl = buildCanonicalUrl(siteConfig.siteUrl, pageUrl);

  const liveCardsHtml = liveProducts.map((p) => renderProductCard(p, categoriesMap)).join('\n      ');
  const liveSection =
    liveProducts.length > 0
      ? `<form class="hero-search" role="search" onsubmit="return false;" style="margin-bottom: 24px;">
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
      ${liveCardsHtml}
    </div>
    <div class="empty-state" data-search-empty hidden>
      No product reviews matched your search. Clear the filter to see all listings.
    </div>`
      : `<div class="empty-state coming-soon">
      <h2>Live reviews coming soon</h2>
      <p>Consumer Health Compass has not published a live product review yet. When a supplement meets our label-first checklist, it will appear here with a last-reviewed date, affiliate disclosure, and a link to our editorial policy.</p>
    </div>`;

  const placeholderSection =
    placeholderProducts.length > 0
      ? `<div class="coming-soon coming-soon--inline">
      <h2>Coming soon (layout placeholders)</h2>
      <p>These pages are sample templates used to check layout and disclosures. They are not live product reviews, do not include customer ratings, and are not submitted as commercial reviews in search.</p>
      <ul class="coming-soon__list">
        ${placeholderProducts
          .map(
            (p) =>
              `<li><span class="badge badge-sample">Coming soon</span> ${escapeHtml(p.name)} <span class="coming-soon__note">layout preview only</span></li>`
          )
          .join('\n        ')}
      </ul>
    </div>`
      : '';

  const bodyContent = `<section class="section">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(siteConfig)}
    <div class="section-header">
      <p class="eyebrow">Review Hub</p>
      <h1 class="page-title">Independent supplement reviews</h1>
      <p>Label-first write-ups of everyday health supplements. We inspect disclosed milligram amounts, serving cost, and refund terms. This is not medical advice; talk with a licensed professional before using any supplement.</p>
      <p class="hub-meta">Last reviewed: <time datetime="${escapeHtml(siteConfig.lastUpdated)}">${escapeHtml(siteConfig.lastUpdated)}</time> · Written by ${escapeHtml(siteConfig.publisher)} · <a href="/about/">Editorial policy</a> · <a href="/medical-disclaimer/">Medical disclaimer</a></p>
    </div>
    ${liveSection}
    ${placeholderSection}
  </div>
</section>`;

  return renderLayout({
    siteConfig,
    categories,
    pageTitle,
    metaDescription,
    canonicalUrl,
    robotsDirective: 'index, follow',
    activeNav: 'reviews',
    schemas: [
      buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems),
      buildOrganizationSchema(siteConfig),
      buildCollectionPageSchema(siteConfig, {
        name: pageTitle,
        description: metaDescription,
        url: canonicalUrl,
      }),
    ],
    bodyContent,
  });
}
