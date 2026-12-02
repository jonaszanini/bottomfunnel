import { buildCanonicalUrl, escapeHtml, renderProductCard } from './helpers.mjs';
import { renderLayout } from './layout.mjs';

export function renderHomePage({ siteConfig, categories, products, comparisons }) {
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const featuredProducts = products.filter((p) => p.featured !== false);
  const latestProducts = [...products].sort((a, b) =>
    String(b.last_reviewed).localeCompare(String(a.last_reviewed))
  );

  const hasSampleProducts = products.some((p) => p.is_sample);
  const sampleBanner = hasSampleProducts
    ? `<div class="sample-banner" role="status">
  <div class="container">
    <strong>Editorial Launch Preview:</strong> Sample product entries (${products.map((p) => escapeHtml(p.name)).join(', ')}) are clearly labeled placeholder examples used to verify layout, disclosures, and comparison structure. No clinical claims or real user reviews are depicted.
  </div>
</div>`
    : '';

  const shortcutLinks = categories
    .slice(0, 5)
    .map(
      (cat) =>
        `<a class="shortcut-pill" href="/category/${escapeHtml(cat.slug)}/">${escapeHtml(cat.name)}</a>`
    )
    .join('\n          ');

  const productCardsHtml = featuredProducts
    .map((p) => renderProductCard(p, categoriesMap))
    .join('\n        ');

  const categoryCardsHtml = categories
    .map((cat) => {
      const count = products.filter((p) => p.category === cat.slug).length;
      const countLabel =
        count > 0
          ? `${count} ${count === 1 ? 'review' : 'reviews'} available`
          : 'Editorial guide ready';
      return `<a class="category-card" href="/category/${escapeHtml(cat.slug)}/">
  <h3>${escapeHtml(cat.name)}</h3>
  <p>${escapeHtml(cat.description)}</p>
  <span class="category-card__count">${escapeHtml(countLabel)} &rarr;</span>
</a>`;
    })
    .join('\n        ');

  const latestListHtml = latestProducts
    .map((p) => {
      const catName = categoriesMap.get(p.category)?.name || p.category;
      return `<li>
  <span class="latest-list__date">Last reviewed: ${escapeHtml(p.last_reviewed)} | ${escapeHtml(catName)}${p.is_sample ? ' (Sample)' : ''}</span>
  <a class="latest-list__title" href="/${escapeHtml(p.slug)}/review/">${escapeHtml(p.name)}</a>
  <p class="latest-list__summary">${escapeHtml(p.short_description)}</p>
</li>`;
    })
    .join('\n          ');

  const primaryComparison = comparisons[0] || null;
  const compareTeaserHtml = primaryComparison
    ? `<div class="panel">
  <p class="eyebrow">Side-by-Side Analysis</p>
  <h2>Formula Comparison Teaser</h2>
  <p>Not sure which supplement profile fits your daily routine? Compare ingredient disclosure, serving counts, pricing tiers, and return policies side by side.</p>
  <div class="compare-mini">
    <div class="compare-mini__item">
      <strong>${escapeHtml(primaryComparison.a.name)}</strong>
      <span>Score: ${escapeHtml(primaryComparison.a.rating.overall)} / 5.0</span>
      <span>${escapeHtml(primaryComparison.a.key_facts.serving_size)}</span>
    </div>
    <div class="compare-mini__item">
      <strong>${escapeHtml(primaryComparison.b.name)}</strong>
      <span>Score: ${escapeHtml(primaryComparison.b.rating.overall)} / 5.0</span>
      <span>${escapeHtml(primaryComparison.b.key_facts.serving_size)}</span>
    </div>
  </div>
  <div class="cta-stack">
    <a class="btn btn-outline" href="/compare/${escapeHtml(primaryComparison.slug)}/">Compare ${escapeHtml(primaryComparison.a.name)} vs ${escapeHtml(primaryComparison.b.name)}</a>
    <a class="text-link" href="/compare/">All comparisons &rarr;</a>
  </div>
</div>`
    : '';

  const faqHtml = siteConfig.homeFaq
    .map(
      (item, idx) => `<details class="faq-item"${idx === 0 ? ' open' : ''}>
  <summary>${escapeHtml(item.question)}</summary>
  <div class="faq-item__body"><p>${escapeHtml(item.answer)}</p></div>
</details>`
    )
    .join('\n        ');

  const bodyContent = `${sampleBanner}
<section class="hero">
  <div class="container hero__grid">
    <div class="hero__content">
      <p class="eyebrow">Evidence-Aware Supplement Directory</p>
      <h1>Clear, Label-First Reviews of Consumer Health Products</h1>
      <p class="hero__lead">
        We inspect supplement ingredient panels, daily serving costs, refund terms, and manufacturer transparency so you can discuss informed options with your healthcare provider.
      </p>
      <form class="hero-search" role="search" action="#featured-reviews" onsubmit="return false;">
        <label for="home-search" class="sr-only">Filter reviewed products by name or category</label>
        <input
          id="home-search"
          type="search"
          class="hero-search__input"
          placeholder="Filter reviews (e.g., blood sugar, joint, sleep)..."
          data-search-input
          autocomplete="off"
        >
        <a href="#featured-reviews" class="btn btn-primary">Browse Reviews</a>
      </form>
      <div class="hero-shortcuts" aria-label="Popular categories">
        <span class="hero-shortcuts__label">Jump to:</span>
        ${shortcutLinks}
      </div>
    </div>
    <aside class="hero__trust-card" aria-label="Editorial standards summary">
      <h2 class="hero__trust-title">Our Editorial Standards</h2>
      <ul class="trust-checklist">
        <li><strong>Ingredient Panel Audit:</strong> Standardized extracts vs. undisclosed proprietary blends.</li>
        <li><strong>True Per-Day Cost:</strong> Calculated from actual daily serving instructions, not bottle price alone.</li>
        <li><strong>Policy Verification:</strong> Return windows, restocking rules, and recurring billing checks.</li>
        <li><strong>No Hype Claims:</strong> Zero miracle promises, fake countdowns, or unverified testimonials.</li>
      </ul>
      <a class="text-link" href="/about/">Read our full review methodology &rarr;</a>
    </aside>
  </div>
</section>

<section id="featured-reviews" class="section">
  <div class="container">
    <div class="section-header">
      <p class="eyebrow">Top-Rated Directory</p>
      <h2>Featured Supplement Reviews</h2>
      <p>Each entry summarizes label clarity, daily serving requirements, published refund windows, and pricing tiers.</p>
    </div>
    <div class="inline-disclosure">
      <strong>Affiliate Notice:</strong> Outbound "Check price" links route through our redirect pages to brand websites and may earn an affiliate commission at no extra cost to you. <a href="/affiliate-disclosure/">Full disclosure</a>.
    </div>
    <div class="product-grid">
      ${productCardsHtml}
    </div>
    <div class="empty-state" data-search-empty hidden>
      No product reviews matched your filter. Try clearing the search box or browse by <a href="#categories">health category</a>.
    </div>
  </div>
</section>

<section id="categories" class="section section--alt">
  <div class="container">
    <div class="section-header">
      <p class="eyebrow">Browse by Goal</p>
      <h2>Health &amp; Wellness Categories</h2>
      <p>Explore consumer health categories organized around daily routines, ingredient transparency, and transparent pricing.</p>
    </div>
    <div class="category-grid">
      ${categoryCardsHtml}
    </div>
  </div>
</section>

<section id="methodology" class="section">
  <div class="container">
    <div class="section-header">
      <p class="eyebrow">Editorial Rubric</p>
      <h2>How We Review Consumer Health Products</h2>
      <p>Every guide follows the same four-part checklist before publication so comparisons stay consistent across categories.</p>
    </div>
    <div class="methodology-grid">
      <div class="method-card">
        <div class="method-card__step">Step 01</div>
        <h3>Label &amp; Dosage Transparency</h3>
        <p>We check whether individual active ingredients list exact milligram or microgram amounts instead of hiding behind proprietary blends.</p>
      </div>
      <div class="method-card">
        <div class="method-card__step">Step 02</div>
        <h3>Published Ingredient Context</h3>
        <p>We review standard safety notes, allergen warnings, and serving instructions without making disease treatment or cure claims.</p>
      </div>
      <div class="method-card">
        <div class="method-card__step">Step 03</div>
        <h3>Total Ownership Cost</h3>
        <p>We compare single-bottle vs. multi-bottle pricing, shipping charges, and whether automatic recurring billing is enabled at checkout.</p>
      </div>
      <div class="method-card">
        <div class="method-card__step">Step 04</div>
        <h3>Editorial Independence</h3>
        <p>Reader-supported affiliate commissions keep our guides free, and brands cannot pay to remove drawbacks or change ratings.</p>
      </div>
    </div>
    <div class="cta-stack" style="margin-top: 22px;">
      <a class="btn btn-outline" href="/about/">About Our Editorial Team &amp; Methodology</a>
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container split-grid">
    <div class="panel">
      <p class="eyebrow">Recent Updates</p>
      <h2>Latest Product Reviews</h2>
      <ul class="latest-list">
        ${latestListHtml}
      </ul>
      <div class="cta-stack">
        <a class="text-link" href="/reviews/">View full review index &rarr;</a>
      </div>
    </div>
    ${compareTeaserHtml}
  </div>
</section>

<section id="faq" class="section">
  <div class="container">
    <div class="section-header">
      <p class="eyebrow">Reader Questions</p>
      <h2>Frequently Asked Questions</h2>
      <p>Answers about our editorial rubric, affiliate transparency, and how to use supplement reviews safely.</p>
    </div>
    <div class="faq-list">
      ${faqHtml}
    </div>
  </div>
</section>

<section id="newsletter" class="section section--alt">
  <div class="container">
    <div class="newsletter-box">
      <p class="eyebrow">Editorial Alerts</p>
      <h2>Get New Supplement Audits &amp; Price Checks</h2>
      <p>Receive concise updates when new product labels, recall notices, or pricing changes are added to our directory.</p>
      <!-- TODO: Connect newsletter form action to double opt-in email provider endpoint -->
      <form class="newsletter-form" action="#" method="post" onsubmit="return false;" aria-describedby="newsletter-todo-note">
        <label for="newsletter-email" class="sr-only">Email address</label>
        <input id="newsletter-email" type="email" name="email" placeholder="you@example.com" disabled>
        <button type="submit" class="btn btn-secondary" disabled>Subscribe (Coming Soon)</button>
      </form>
      <p id="newsletter-todo-note" class="todo-note">TODO: Newsletter signup endpoint is not yet connected. No email data is collected here.</p>
    </div>
  </div>
</section>`;

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: siteConfig.siteName,
      url: siteConfig.siteUrl,
      email: siteConfig.contactEmail,
      logo: `${siteConfig.siteUrl}/assets/images/favicon.svg`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteConfig.siteName,
      url: siteConfig.siteUrl,
      description: siteConfig.tagline,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: siteConfig.homeFaq.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ];

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `${siteConfig.siteName} | Independent Supplement & Health Product Reviews`,
    metaDescription:
      'Independent, label-first reviews of consumer health supplements, ingredient panels, transparent pricing breakdowns, and side-by-side comparisons.',
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, '/'),
    robotsDirective: 'index, follow',
    ogType: 'website',
    activeNav: 'home',
    schemas,
    bodyContent,
  });
}
