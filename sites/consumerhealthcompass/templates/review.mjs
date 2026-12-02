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
    { label: `${product.name} Review`, href: pageUrl },
  ];

  const criteriaEntries = [
    ['Label Transparency', product.rating.criteria.label_transparency],
    ['Ingredient Dosing Clarity', product.rating.criteria.ingredient_dosing],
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

  const ingredientsRowsHtml = product.ingredients
    .map(
      (ing) => `<tr>
  <td><strong>${escapeHtml(ing.name)}</strong></td>
  <td>${escapeHtml(ing.amount)}</td>
  <td>${escapeHtml(ing.notes)}</td>
</tr>`
    )
    .join('\n        ');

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
      <div class="review-hero__media">
        <img src="${escapeHtml(product.image.src)}" alt="${escapeHtml(product.image.alt)}" width="${Number(product.image.width) || 320}" height="${Number(product.image.height) || 240}">
      </div>
      <div>
        <div class="product-card__meta" style="margin-bottom: 10px;">
          <span class="badge badge-category">${escapeHtml(categoryName)}</span>
          ${product.is_sample ? '<span class="badge badge-sample">Sample Placeholder</span>' : ''}
        </div>
        <h1>${escapeHtml(product.name)} Review</h1>
        <p class="review-byline">
          Reviewed by <strong>${escapeHtml(product.reviewed_by)}</strong> | Last updated: <time datetime="${escapeHtml(product.last_reviewed)}">${escapeHtml(product.last_reviewed)}</time>
        </p>
        <div class="rating-pill" style="margin-bottom: 12px;">
          <strong>${escapeHtml(Number(product.rating.overall).toFixed(1))}</strong>
          <span>/ ${escapeHtml(Number(product.rating.max).toFixed(1))} Editorial Rubric Score</span>
        </div>
        <p>${escapeHtml(product.one_line_verdict)}</p>

        <div class="score-breakdown">
          ${criteriaBarsHtml}
        </div>

        <div class="cta-stack">
          <a class="btn btn-primary" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener">Check Official Price</a>
          ${product.pages?.bof?.enabled ? `<a class="btn btn-secondary" href="/${escapeHtml(product.slug)}/best-price/">Where to Buy &amp; Price Breakdown</a>` : ''}
          ${product.pages?.presell?.enabled ? `<a class="btn btn-outline" href="/${escapeHtml(product.slug)}/presell/">Pre-Purchase Checklist</a>` : ''}
        </div>
      </div>
    </div>

    <div class="pros-cons">
      <div class="pros-box">
        <h2>Key Strengths Observed</h2>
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

    <div class="article-body">
      <h2>Quick Product Facts</h2>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Attribute</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Format</td><td>${escapeHtml(product.key_facts.format)}</td></tr>
            <tr><td>Daily Serving Size</td><td>${escapeHtml(product.key_facts.serving_size)}</td></tr>
            <tr><td>Supply per Bottle</td><td>${escapeHtml(product.key_facts.servings_per_container)} servings</td></tr>
            <tr><td>Single-Bottle Price</td><td>${escapeHtml(product.price_notes.single_bottle)}</td></tr>
            <tr><td>Multi-Bottle Options</td><td>${escapeHtml(product.price_notes.bundle_3)} / ${escapeHtml(product.price_notes.bundle_6)}</td></tr>
            <tr><td>Return Window</td><td>${escapeHtml(product.key_facts.refund_window)}</td></tr>
            <tr><td>Shipping</td><td>${escapeHtml(product.key_facts.shipping_note)}</td></tr>
          </tbody>
        </table>
      </div>

      <h2>Ingredient Panel Overview</h2>
      <p>Always verify the physical label on your bottle before taking any supplement. Amounts below reflect the product profile documented during our review.</p>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Ingredient</th>
              <th>Amount per Serving</th>
              <th>Editorial Label Note</th>
            </tr>
          </thead>
          <tbody>
            ${ingredientsRowsHtml}
          </tbody>
        </table>
      </div>

      <h2>Editorial Overview</h2>
      <p>${escapeHtml(product.editorial.summary)}</p>

      <h2>Who Should Consider It</h2>
      <p>${escapeHtml(product.editorial.who_is_it_for)}</p>

      <h2>Usage &amp; Safety Notes</h2>
      <p>${escapeHtml(product.editorial.usage_notes)}</p>
      <p>${escapeHtml(product.compliance_notes.consult_note)}</p>

      <h2>Pricing &amp; Refund Summary</h2>
      <p>${escapeHtml(product.price_notes.where_to_buy_summary)} ${escapeHtml(product.price_notes.shipping_summary)}</p>
      <p>${escapeHtml(product.price_notes.refund_policy_details)}</p>

      <h2>Bottom Line</h2>
      <p>${escapeHtml(product.editorial.bottom_line)}</p>

      <div class="compliance-box" style="margin-top: 20px;">
        <p><strong>Medical &amp; FDA Notice:</strong> ${escapeHtml(siteConfig.disclosures.medicalSummary)}</p>
      </div>

      <div class="cta-stack">
        <a class="btn btn-primary" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener">Visit Official Store</a>
        ${product.pages?.bof?.enabled ? `<a class="btn btn-outline" href="/${escapeHtml(product.slug)}/best-price/">Compare Bottle Packages</a>` : ''}
      </div>
    </div>

    ${
      faqHtml
        ? `<div class="panel">
      <h2>Frequently Asked Questions About ${escapeHtml(product.name)}</h2>
      <div class="faq-list">
        ${faqHtml}
      </div>
    </div>`
        : ''
    }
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
    pageTitle: `${product.name} Review (${product.last_reviewed}) | ${siteConfig.siteName}`,
    metaDescription: `${product.name} editorial review: ingredient transparency, pros and cons, daily serving cost, and refund policy details.`,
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
