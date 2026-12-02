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
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const catProducts = products.filter((p) => p.category === category.slug);
  const pageUrl = `/category/${category.slug}/`;

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Categories', href: '/categories/' },
    { label: category.name, href: pageUrl },
  ];

  const cardsHtml =
    catProducts.length > 0
      ? `<div class="product-grid">
      ${catProducts.map((p) => renderProductCard(p, categoriesMap)).join('\n      ')}
    </div>`
      : `<div class="empty-state">
      <h2>Editorial Guides Coming Soon</h2>
      <p>We are currently completing label audits for ${escapeHtml(category.name)} supplements. Meanwhile, you can explore all available reviews or review our evaluation methodology.</p>
      <div class="cta-stack" style="justify-content: center;">
        <a class="btn btn-primary" href="/reviews/">Browse Available Reviews</a>
        <a class="btn btn-outline" href="/about/">How We Review</a>
      </div>
    </div>`;

  const bodyContent = `<section class="section">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(siteConfig)}
    <div class="section-header">
      <p class="eyebrow">Category Guide</p>
      <h1>${escapeHtml(category.name)} Reviews</h1>
      <p>${escapeHtml(category.description)}</p>
    </div>
    ${cardsHtml}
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
    .map((cat) => {
      const count = products.filter((p) => p.category === cat.slug).length;
      const countLabel =
        count > 0
          ? `${count} ${count === 1 ? 'review' : 'reviews'} available`
          : 'Editorial guide ready';
      return `<a class="category-card" href="/category/${escapeHtml(cat.slug)}/">
  <h2>${escapeHtml(cat.name)}</h2>
  <p>${escapeHtml(cat.description)}</p>
  <span class="category-card__count">${escapeHtml(countLabel)} &rarr;</span>
</a>`;
    })
    .join('\n      ');

  const bodyContent = `<section class="section">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(siteConfig)}
    <div class="section-header">
      <p class="eyebrow">Health Directory</p>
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
      <p class="eyebrow">Review Directory</p>
      <h1>All Supplement &amp; Health Product Reviews</h1>
      <p>Filter by keyword to review label breakdowns, pros and cons, and authorized pricing guides.</p>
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
    metaDescription: 'Directory of label-first consumer health and supplement reviews with ingredient tables and pricing checks.',
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, pageUrl),
    robotsDirective: 'index, follow',
    activeNav: 'reviews',
    schemas: [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    bodyContent,
  });
}
