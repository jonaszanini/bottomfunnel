import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  escapeHtml,
  renderBreadcrumbs,
  renderTopComplianceBox,
} from './helpers.mjs';
import { renderLayout } from './layout.mjs';

export function renderPresellPage({ siteConfig, categories, product }) {
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const categoryName = categoriesMap.get(product.category)?.name || product.category;
  const pageUrl = `/${product.slug}/presell/`;

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: `${product.name} Review`, href: `/${product.slug}/review/` },
    { label: 'Buyer Briefing', href: pageUrl },
  ];

  const checklistHtml = (product.editorial.presell_checklist || [])
    .map(
      (step) => `<div class="method-card" style="margin-bottom: 14px;">
  <h3>${escapeHtml(step.heading)}</h3>
  <p>${escapeHtml(step.body)}</p>
</div>`
    )
    .join('\n      ');

  const bodyContent = `<section class="section">
  <div class="reading-container">
    ${renderBreadcrumbs(breadcrumbItems)}
    ${renderTopComplianceBox(
      siteConfig,
      product,
      'Editorial Buyer Briefing (Advertisement / Informational Checklist).'
    )}

    <div class="article-body">
      <div class="product-card__meta" style="margin-bottom: 10px;">
        <span class="badge badge-category">${escapeHtml(categoryName)}</span>
        ${product.is_sample ? '<span class="badge badge-sample">Sample Placeholder</span>' : ''}
      </div>
      <h1>What to Check Before Ordering ${escapeHtml(product.name)}</h1>
      <p>${escapeHtml(product.short_description)}</p>
      <p>Before visiting the official product store, review these straightforward checks covering label transparency, pricing tiers, and return policies.</p>

      ${checklistHtml}

      <div class="compliance-box">
        <p><strong>Consult Your Doctor:</strong> ${escapeHtml(product.compliance_notes.consult_note)}</p>
      </div>

      <div class="cta-stack">
        <a class="btn btn-primary" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener">Continue to Official Store</a>
        <a class="btn btn-outline" href="/${escapeHtml(product.slug)}/review/">Read Full Editorial Review</a>
      </div>
    </div>
  </div>
</section>`;

  const noindex = product.pages?.presell?.noindex !== false;

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `${product.name} Buyer Checklist | ${siteConfig.siteName}`,
    metaDescription: `Pre-purchase checklist for ${product.name}: label verification, package pricing, and return policy reminders.`,
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, pageUrl),
    robotsDirective: noindex ? 'noindex, nofollow' : 'index, follow',
    ogType: 'article',
    activeNav: 'reviews',
    schemas: [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    flowhubTrackKey: product.tracking_params?.flowhub_track_key || '',
    flowhubPageId: product.tracking_params?.flowhub_page_ids?.presell || '',
    bodyContent,
  });
}
