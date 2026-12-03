import {
  buildCanonicalUrl,
  buildOrganizationSchema,
  escapeHtml,
  isPlaceholderProduct,
  renderProductCard,
} from './helpers.mjs';
import { renderLayout } from './layout.mjs';

const CATEGORY_ICONS = [
  '<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>',
  '<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>',
  '<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/></svg>',
  '<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/></svg>',
];

export function renderHomePage({ siteConfig, categories, products, comparisons }) {
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const liveProducts = products.filter((p) => !isPlaceholderProduct(p));
  const featuredProducts = liveProducts.filter((p) => p.featured !== false);
  const latestProducts = [...liveProducts].sort((a, b) =>
    String(b.last_reviewed).localeCompare(String(a.last_reviewed))
  );

  const hasSampleProducts = products.some((p) => p.is_sample);
  const sampleBanner = hasSampleProducts
    ? `<div class="sample-banner" role="status">
  <div class="container">
    <strong>Editorial Launch Preview:</strong> Sample product entries (${products
      .filter((p) => p.is_sample)
      .map((p) => escapeHtml(p.name))
      .join(', ')}) are clearly labeled placeholder examples used to verify layout, disclosures, and comparison structure. No clinical claims or real customer reviews are depicted.
  </div>
</div>`
    : '';

  const productCardsHtml = featuredProducts
    .map((p) => renderProductCard(p, categoriesMap))
    .join('\n        ');

  const categoryCardsHtml = categories
    .map((cat, idx) => {
      const count = products.filter((p) => p.category === cat.slug).length;
      const countLabel =
        count > 0
          ? `${count} Evaluated ${count === 1 ? 'Pick' : 'Picks'}`
          : 'Guide Ready';
      const isBlue = idx % 2 === 1;
      const iconSvg = CATEGORY_ICONS[idx % CATEGORY_ICONS.length];

      return `<article class="category-card">
  <div>
    <div class="category-card__top">
      <div class="category-card__icon${isBlue ? ' category-card__icon--blue' : ''}" aria-hidden="true">
        ${iconSvg}
      </div>
      <span class="badge ${count > 0 ? 'badge-teal' : 'badge-neutral'}">${escapeHtml(countLabel)}</span>
    </div>
    <h3>${escapeHtml(cat.name)}</h3>
    <p>${escapeHtml(cat.description)}</p>
  </div>
  <a class="category-card__cta" href="/category/${escapeHtml(cat.slug)}/">
    <span>Explore ${escapeHtml(cat.name)}</span>
    <span>&rarr;</span>
  </a>
</article>`;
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

  const liveComparisons = comparisons.filter(
    (comp) => !isPlaceholderProduct(comp.a) && !isPlaceholderProduct(comp.b)
  );
  const primaryComparison = liveComparisons[0] || null;
  const compareTeaserHtml = primaryComparison
    ? `<div class="panel">
  <p class="eyebrow">Side-by-Side Analysis</p>
  <h2>Formula Comparison Teaser</h2>
  <p style="color: var(--text-muted); font-size: 14px;">Compare ingredient transparency, daily serving counts, pricing tiers, and return windows side by side.</p>
  <div class="compare-mini">
    <div class="compare-mini__item">
      <strong>${escapeHtml(primaryComparison.a.name)}</strong>
      <span>Score: ${escapeHtml(primaryComparison.a.rating.overall)} / ${escapeHtml(primaryComparison.a.rating.max)}</span>
      <span>${escapeHtml(primaryComparison.a.key_facts.serving_size)}</span>
    </div>
    <div class="compare-mini__item">
      <strong>${escapeHtml(primaryComparison.b.name)}</strong>
      <span>Score: ${escapeHtml(primaryComparison.b.rating.overall)} / ${escapeHtml(primaryComparison.b.rating.max)}</span>
      <span>${escapeHtml(primaryComparison.b.key_facts.serving_size)}</span>
    </div>
  </div>
  <div class="cta-stack">
    <a class="btn btn-outline" href="/compare/${escapeHtml(primaryComparison.slug)}/">Compare ${escapeHtml(primaryComparison.a.name)} vs ${escapeHtml(primaryComparison.b.name)}</a>
    <a class="text-link" href="/compare/" style="align-self: center;">All comparisons &rarr;</a>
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
  <div class="container">
    <div class="hero__grid">
      <div>
        <div class="hero-pill">
          <span class="hero-pill__dot" aria-hidden="true"></span>
          <span class="hero-pill__text">Evidence-Oriented Nutraceutical Guides</span>
        </div>
        <h1>Clear guidance for better <span class="hero__accent">health decisions.</span></h1>
        <p class="hero__lead">
          Navigating modern supplements and wellness formulations should not require guesswork. Consumer Health Compass provides structured, hype-free evaluations based on ingredient standardization, dosage transparency, and clinical literature.
        </p>

        <div class="hero__cta-row">
          <a href="/reviews/" class="btn btn-primary btn-lg">Browse reviews</a>
          <a href="#categories-section" class="btn btn-outline btn-lg">Explore categories</a>
        </div>

        <form class="hero-search" role="search" action="#featured-picks" onsubmit="return false;">
          <label for="home-search" class="sr-only">Filter evaluated products by name or category</label>
          <input
            id="home-search"
            type="search"
            class="hero-search__input"
            placeholder="Filter evaluated solutions (e.g., blood sugar, joint, sleep)..."
            data-search-input
            autocomplete="off"
          >
        </form>

        <p class="hero-micro-note">
          <svg width="16" height="16" fill="none" stroke="#0284c7" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>
          <span>Independent evaluation criteria | No miracle claims | Updated ${escapeHtml(siteConfig.lastUpdated)}</span>
        </p>
      </div>

      <aside class="matrix-card" aria-label="Formulation Quality Index">
        <div class="matrix-card__head">
          <div class="matrix-card__brand">
            <div class="matrix-card__icon" aria-hidden="true">
              <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
            </div>
            <div>
              <span class="matrix-card__kicker">Standard Evaluation Matrix</span>
              <h2 class="matrix-card__title">Formulation Quality Index</h2>
            </div>
          </div>
          <span class="badge badge-emerald">Verified Protocol</span>
        </div>

        <div class="matrix-bars">
          <div class="matrix-bar-box">
            <div class="matrix-bar-box__head">
              <span>1. Clinical Dosage Alignment</span>
              <span style="color: var(--brand-teal);">Required</span>
            </div>
            <div class="matrix-bar-box__track"><div class="matrix-bar-box__fill" style="width: 94%"></div></div>
            <p class="matrix-bar-box__note">Active compounds compared against published human study ranges.</p>
          </div>

          <div class="matrix-bar-box">
            <div class="matrix-bar-box__head">
              <span>2. Full Label Transparency (No Hidden Blends)</span>
              <span style="color: var(--brand-blue-dark);">Strict Audit</span>
            </div>
            <div class="matrix-bar-box__track"><div class="matrix-bar-box__fill matrix-bar-box__fill--blue" style="width: 90%"></div></div>
            <p class="matrix-bar-box__note">Prioritizes open milligram disclosures over obscured proprietary mixes.</p>
          </div>

          <div class="matrix-bar-box">
            <div class="matrix-bar-box__head">
              <span>3. Return Policy &amp; Cost Clarity</span>
              <span style="color: var(--brand-teal);">Verified</span>
            </div>
            <div class="matrix-bar-box__track"><div class="matrix-bar-box__fill" style="width: 92%"></div></div>
            <p class="matrix-bar-box__note">Checks true per-day cost, shipping terms, and refund windows.</p>
          </div>
        </div>

        <div class="matrix-card__footer">
          <span>Read our evaluation rules:</span>
          <a class="text-link" href="/about/">Methodology &rarr;</a>
        </div>
      </aside>
    </div>

    <div class="trust-bar" aria-label="Editorial highlights">
      <div class="trust-item">
        <div class="trust-item__icon" aria-hidden="true">
          <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"/></svg>
        </div>
        <div>
          <h3>Researched Offers</h3>
          <p>Evaluated for ingredient integrity and label purity</p>
        </div>
      </div>

      <div class="trust-item">
        <div class="trust-item__icon trust-item__icon--blue" aria-hidden="true">
          <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
        </div>
        <div>
          <h3>Transparent Process</h3>
          <p>Clear pros, limitations, and daily dosing notes</p>
        </div>
      </div>

      <div class="trust-item">
        <div class="trust-item__icon" aria-hidden="true">
          <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
        </div>
        <div>
          <h3>Updated Regularly</h3>
          <p>Formulations and pricing verified periodically</p>
        </div>
      </div>
    </div>
  </div>
</section>

<section id="featured-picks" class="section">
  <div class="container">
    <div class="section-header">
      <p class="eyebrow">Benchmark Formulations</p>
      <h2>Featured Evaluated Solutions</h2>
      <p>Live write-ups will appear here after they pass our label, serving-cost, and refund-term checklist. Until then, see the <a href="/reviews/">reviews hub</a>.</p>
    </div>

    <div class="inline-disclosure">
      <strong>Affiliate Disclosure:</strong> Outbound "Check current offer" links route through our redirect pages to brand websites and may earn an affiliate commission at no extra cost to you. <a href="/affiliate-disclosure/">Read full disclosure</a>.
    </div>

    ${
      featuredProducts.length > 0
        ? `<div class="product-grid">
      ${productCardsHtml}
    </div>
    <div class="empty-state" data-search-empty hidden>
      No product reviews matched your filter. Try clearing the search box or browse by <a href="#categories-section">health category</a>.
    </div>`
        : `<div class="empty-state coming-soon">
      <h3>Live reviews coming soon</h3>
      <p>We have not published a live product review yet. See the <a href="/reviews/">reviews hub</a> for our checklist and coming-soon placeholders.</p>
    </div>`
    }
  </div>
</section>

<section id="categories-section" class="section section--white">
  <div class="container">
    <div class="section-header">
      <p class="eyebrow">Research Directories</p>
      <h2>Explore Solutions by Health Category</h2>
      <p>Select a focus area below to review active ingredient benchmarks, supplement panel checklists, and evaluated formulations.</p>
    </div>
    <div class="category-grid">
      ${categoryCardsHtml}
    </div>
  </div>
</section>

<section id="methodology-section" class="section">
  <div class="container">
    <div class="section-header section-header--center">
      <p class="eyebrow">Evaluation Framework</p>
      <h2>How Consumer Health Compass Works</h2>
      <p>Every category guide and product evaluation follows a consistent 3-step protocol designed to separate formulation substance from marketing noise.</p>
    </div>
    <div class="methodology-grid">
      <div class="method-card">
        <div class="method-card__num">01</div>
        <h3>Formulation &amp; Dosing Audit</h3>
        <p>We examine the complete Supplement Facts panel, verifying whether active ingredients list clear milligram amounts and standardized forms.</p>
      </div>
      <div class="method-card">
        <div class="method-card__num method-card__num--blue">02</div>
        <h3>Purity &amp; Transparency Check</h3>
        <p>Formulations that hide behind proprietary blends are penalized. We prioritize open labels, clear allergen notices, and verifiable quality standards.</p>
      </div>
      <div class="method-card">
        <div class="method-card__num method-card__num--dark">03</div>
        <h3>Clear, Actionable Comparisons</h3>
        <p>We summarize who a formulation fits best, cost-per-serving value, and return guarantee terms so you can compare options cleanly.</p>
      </div>
    </div>
    <div class="cta-stack" style="justify-content: center; margin-top: 24px;">
      <a class="btn btn-outline" href="/about/">Read Our Full Editorial Methodology</a>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="trust-showcase">
      <div class="trust-showcase__grid">
        <div>
          <span class="trust-showcase__pill">Institutional Research Standards</span>
          <h2>Why Readers Trust Consumer Health Compass</h2>
          <p class="trust-showcase__lead">
            Unlike hype-driven blogs, Consumer Health Compass operates as an impersonal, criterion-driven research publication anchored in label data, pricing clarity, and honest limitations.
          </p>
          <div class="trust-pillars">
            <div class="trust-pillar">
              <span class="trust-pillar__check" aria-hidden="true">&check;</span>
              <div>
                <h4>No Miracle Rhetoric</h4>
                <p>Zero cure claims, fake countdowns, or unverified testimonials.</p>
              </div>
            </div>
            <div class="trust-pillar">
              <span class="trust-pillar__check" aria-hidden="true">&check;</span>
              <div>
                <h4>Standardized Scoring Rubric</h4>
                <p>Every product is graded across the same 4 objective pillars.</p>
              </div>
            </div>
            <div class="trust-pillar">
              <span class="trust-pillar__check" aria-hidden="true">&check;</span>
              <div>
                <h4>Direct Storefront Routing</h4>
                <p>Links route to verified brand pages to help avoid counterfeits.</p>
              </div>
            </div>
            <div class="trust-pillar">
              <span class="trust-pillar__check" aria-hidden="true">&check;</span>
              <div>
                <h4>Transparent Commercial Model</h4>
                <p>Reader-supported via clearly disclosed affiliate partnerships.</p>
              </div>
            </div>
          </div>
        </div>

        <aside class="disqualify-panel" aria-label="Our Disqualification Criteria">
          <h3>Our Disqualification Criteria</h3>
          <p>We exclude supplements from top recommendations when any of the following red flags appear:</p>
          <ul class="disqualify-list">
            <li><span class="disqualify-x" aria-hidden="true">&times;</span><span>Undisclosed stimulants or hidden proprietary blends</span></li>
            <li><span class="disqualify-x" aria-hidden="true">&times;</span><span>Auto-ship billing traps without clear one-time purchase options</span></li>
            <li><span class="disqualify-x" aria-hidden="true">&times;</span><span>Disease-treatment claims that violate regulatory guidelines</span></li>
            <li><span class="disqualify-x" aria-hidden="true">&times;</span><span>Fake urgency timers or fabricated customer reviews</span></li>
          </ul>
        </aside>
      </div>
    </div>
  </div>
</section>

<section class="section section--white">
  <div class="container split-grid">
    <div class="panel">
      <p class="eyebrow">Recent Updates</p>
      <h2>Latest Product Reviews</h2>
      <ul class="latest-list">
        ${latestListHtml || '<li>No live reviews published yet. <a href="/reviews/">Open the reviews hub</a>.</li>'}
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

<section id="newsletter" class="section section--white">
  <div class="container">
    <div class="newsletter-box">
      <p class="eyebrow">Editorial Alerts</p>
      <h2>Get New Supplement Audits &amp; Price Checks</h2>
      <p style="color: var(--text-muted); margin: 0;">Receive concise updates when new product labels, safety notices, or pricing changes are added to our directory.</p>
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
    buildOrganizationSchema(siteConfig),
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
    pageTitle: `${siteConfig.siteName} | Clear Guidance for Better Health Decisions`,
    metaDescription:
      'Independent, evidence-oriented evaluations of nutritional supplements, ingredient transparency, dosage audits, and transparent pricing breakdowns.',
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, '/'),
    robotsDirective: 'index, follow',
    ogType: 'website',
    activeNav: 'home',
    schemas,
    bodyContent,
  });
}
