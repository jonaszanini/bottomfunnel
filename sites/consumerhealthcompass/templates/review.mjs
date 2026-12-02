import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  escapeHtml,
  renderBreadcrumbs,
  renderTopComplianceBox,
} from './helpers.mjs';
import { renderLayout } from './layout.mjs';

export function renderReviewPage({ siteConfig, categories, product }) {
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const category = categoriesMap.get(product.category);
  const categoryName = category ? category.name : product.category;
  const pageUrl = `/${product.slug}/review/`;

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: categoryName, href: `/category/${product.category}/` },
    { label: `${product.name} Evaluation`, href: pageUrl },
  ];

  const criteriaEntries = [
    ['Ingredient Standardization', product.rating.criteria.ingredient_dosing],
    ['Label & Dosage Transparency', product.rating.criteria.label_transparency],
    ['Price & Value', product.rating.criteria.price_value],
    ['Return Policy Terms', product.rating.criteria.return_policy],
  ];

  const criteriaBarsHtml = criteriaEntries
    .map(([label, score]) => {
      const pct = Math.min(100, Math.max(0, Math.round((Number(score) / 5) * 100)));
      return `<div>
  <div class="score-bar__head"><span>${escapeHtml(label)}</span><span>${escapeHtml(Number(score).toFixed(1))} / 5.0</span></div>
  <div class="score-bar__track"><div class="score-bar__fill" style="width: ${pct}%"></div></div>
</div>`;
    })
    .join('\n      ');

  const prosHtml = product.pros.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n        ');
  const consHtml = product.cons.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n        ');

  const ingredientsCardsHtml = product.ingredients
    .map(
      (ing, idx) => `<div class="ingredient-card">
  <div class="ingredient-card__head">
    <h3>${idx + 1}. ${escapeHtml(ing.name)}</h3>
    <span class="badge badge-teal">${escapeHtml(ing.amount)}</span>
  </div>
  <p><strong>Editorial Note:</strong> ${escapeHtml(ing.notes)}</p>
</div>`
    )
    .join('\n      ');

  const faqHtml = (product.editorial.faq || [])
    .map(
      (item, idx) => `<details class="faq-item"${idx === 0 ? ' open' : ''}>
  <summary>${escapeHtml(item.question)}</summary>
  <div class="faq-item__body"><p>${escapeHtml(item.answer)}</p></div>
</details>`
    )
    .join('\n      ');

  const bodyContent = `<section class="section">
  <div class="container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(siteConfig, product)}

    <div class="review-hero">
      <div class="review-scorecard">
        <div class="product-card__meta">
          <span class="badge badge-teal">${escapeHtml(categoryName)}</span>
          ${product.is_sample ? '<span class="badge badge-sample">Sample Placeholder</span>' : ''}
        </div>
        <div class="review-hero__media">
          <img src="${escapeHtml(product.image.src)}" alt="${escapeHtml(product.image.alt)}" width="${Number(product.image.width) || 320}" height="${Number(product.image.height) || 240}">
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 10px;">
          <strong style="font-size: 14px;">Composite Research Score</strong>
          <strong style="font-size: 20px; color: var(--brand-teal);">${escapeHtml(Number(product.rating.overall).toFixed(1))} / ${escapeHtml(Number(product.rating.max).toFixed(1))}</strong>
        </div>
        <div class="score-breakdown">
          ${criteriaBarsHtml}
        </div>
      </div>

      <div>
        <p class="eyebrow">Independent Formulation Audit</p>
        <h1 style="font-size: 34px; font-weight: 800;">${escapeHtml(product.name)} Evaluation</h1>
        <p class="review-byline">
          Evaluated by <strong>${escapeHtml(product.reviewed_by)}</strong> | Last updated: <time datetime="${escapeHtml(product.last_reviewed)}">${escapeHtml(product.last_reviewed)}</time>
        </p>
        <p style="color: var(--text-secondary);"><strong>Executive Summary:</strong> ${escapeHtml(product.editorial.summary)}</p>

        <div class="suitability-box">
          <div>
            <h2 style="color: var(--brand-teal-dark);">Best Suited For</h2>
            <ul>
              <li>${escapeHtml(product.editorial.who_is_it_for)}</li>
              <li>${escapeHtml(product.pros[0] || '')}</li>
            </ul>
          </div>
          <div>
            <h2>Key Considerations</h2>
            <ul>
              <li>${escapeHtml(product.cons[0] || '')}</li>
              <li>${escapeHtml(product.cons[1] || product.one_line_verdict)}</li>
            </ul>
          </div>
        </div>

        <div class="offer-action-card">
          <div>
            <span class="badge badge-emerald">Authorized Online Store</span>
            <p style="font-weight: 800; font-size: 17px; margin: 8px 0 4px;">${escapeHtml(product.price_notes.single_bottle)} | ${escapeHtml(product.key_facts.refund_window)}</p>
            <p style="font-size: 12.5px; color: var(--text-subtle); margin: 0;">${escapeHtml(product.price_notes.shipping_summary)}</p>
          </div>
          <div class="cta-stack" style="margin-top: 0;">
            <a class="btn btn-primary" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener">View Official Offer &rarr;</a>
            ${product.pages?.bof?.enabled ? `<a class="btn btn-outline" href="/${escapeHtml(product.slug)}/best-price/">Where to Buy</a>` : ''}
          </div>
        </div>
      </div>
    </div>

    <div class="pros-cons">
      <div class="pros-box">
        <h2>Why It Scored Well</h2>
        <ul>
          ${prosHtml}
        </ul>
      </div>
      <div class="cons-box">
        <h2>Limitations &amp; Drawbacks</h2>
        <ul>
          ${consHtml}
        </ul>
      </div>
    </div>

    <div>
      <div class="section-header" style="margin-bottom: 14px;">
        <p class="eyebrow">Supplement Facts Audit</p>
        <h2>Active Ingredients &amp; Label Notes</h2>
        <p>Always verify the physical label on your bottle before taking any supplement.</p>
      </div>
      <div class="ingredient-grid">
        ${ingredientsCardsHtml}
      </div>
    </div>

    <div class="article-body">
      <h2>Quick Product Facts</h2>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Evaluation Criterion</th>
              <th>Documented Details</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Format</td><td>${escapeHtml(product.key_facts.format)}</td></tr>
            <tr><td>Daily Serving Size</td><td>${escapeHtml(product.key_facts.serving_size)}</td></tr>
            <tr><td>Supply per Bottle</td><td>${escapeHtml(product.key_facts.servings_per_container)} servings</td></tr>
            <tr><td>Single-Bottle Price</td><td>${escapeHtml(product.price_notes.single_bottle)}</td></tr>
            <tr><td>Multi-Bottle Tiers</td><td>${escapeHtml(product.price_notes.bundle_3)} / ${escapeHtml(product.price_notes.bundle_6)}</td></tr>
            <tr><td>Return Window</td><td>${escapeHtml(product.key_facts.refund_window)}</td></tr>
            <tr><td>Shipping</td><td>${escapeHtml(product.key_facts.shipping_note)}</td></tr>
          </tbody>
        </table>
      </div>

      <h2>Usage &amp; Safety Notes</h2>
      <p>${escapeHtml(product.editorial.usage_notes)}</p>
      <p>${escapeHtml(product.compliance_notes.consult_note)}</p>

      <h2>Pricing &amp; Refund Summary</h2>
      <p>${escapeHtml(product.price_notes.where_to_buy_summary)} ${escapeHtml(product.price_notes.refund_policy_details)}</p>

      <h2>Bottom Line</h2>
      <p>${escapeHtml(product.editorial.bottom_line)}</p>
    </div>

    ${
      faqHtml
        ? `<div style="margin-bottom: 28px;">
      <h2 style="font-size: 24px; font-weight: 800; margin-bottom: 14px;">Product-Specific Questions</h2>
      <div class="faq-list">
        ${faqHtml}
      </div>
    </div>`
        : ''
    }

    <div class="bottom-cta-banner">
      <h2>Check Current Availability &amp; Bundles</h2>
      <p>Visit the official store via our affiliate link to review current bundle options, shipping details, and return policy terms.</p>
      <div class="cta-stack" style="justify-content: center;">
        <a class="btn btn-white btn-lg" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener">Visit Official ${escapeHtml(product.name)} Offer &rarr;</a>
        ${product.pages?.presell?.enabled ? `<a class="btn btn-outline" href="/${escapeHtml(product.slug)}/presell/" style="background: transparent; color: #ffffff; border-color: rgba(255,255,255,0.45);">Pre-Purchase Checklist</a>` : ''}
      </div>
    </div>

    <div class="compliance-box">
      <p><strong>Medical Disclaimer:</strong> ${escapeHtml(siteConfig.disclosures.medicalSummary)}</p>
    </div>
  </div>
</section>`;

  const canonicalUrl = buildCanonicalUrl(siteConfig.siteUrl, pageUrl);
  const robotsDirective = product.pages?.review?.noindex ? 'noindex, follow' : 'index, follow';

  const schemas = [
    buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems),
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.short_description,
      image: `${siteConfig.siteUrl}${product.image.src}`,
      category: categoryName,
      review: {
        '@type': 'Review',
        author: {
          '@type': 'Organization',
          name: product.reviewed_by,
        },
        datePublished: product.last_reviewed,
        reviewBody: product.one_line_verdict,
        reviewRating: {
          '@type': 'Rating',
          ratingValue: String(product.rating.overall),
          bestRating: String(product.rating.max),
          worstRating: '1',
        },
      },
    },
  ];

  if (product.editorial.faq && product.editorial.faq.length > 0) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: product.editorial.faq.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `${product.name} Evaluation (${product.last_reviewed}) | ${siteConfig.siteName}`,
    metaDescription: `${product.name} formulation evaluation: ingredient transparency, pros and drawbacks, daily serving cost, and refund policy details.`,
    canonicalUrl,
    robotsDirective,
    ogType: 'article',
    activeNav: 'reviews',
    schemas,
    flowhubTrackKey: product.tracking_params?.flowhub_track_key || '',
    flowhubPageId: product.tracking_params?.flowhub_page_ids?.review || '',
    bodyContent,
  });
}
