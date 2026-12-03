import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  escapeHtml,
  isPlaceholderProduct,
  renderBreadcrumbs,
  renderTopComplianceBox,
} from './helpers.mjs';
import { renderLayout } from './layout.mjs';

export function renderBofPage({ siteConfig, categories, product }) {
  const categoriesMap = new Map(categories.map((c) => [c.slug, c]));
  const category = categoriesMap.get(product.category);
  const categoryName = category ? category.name : product.category;
  const pageUrl = `/${product.slug}/best-price/`;

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Reviews', href: '/reviews/' },
    { label: `${product.name} Review`, href: `/${product.slug}/review/` },
    { label: 'Where to Buy & Best Price', href: pageUrl },
  ];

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
        <div style="text-align: center;">
          <span class="badge badge-emerald">${escapeHtml(product.key_facts.refund_window)}</span>
        </div>
      </div>

      <div>
        <p class="eyebrow">Pricing &amp; Policy Verification</p>
        <h1 style="font-size: 32px; font-weight: 800;">${escapeHtml(product.name)}: Where to Buy &amp; Price Breakdown</h1>
        <p class="review-byline">
          Pricing &amp; Policy Check | Updated: <time datetime="${escapeHtml(product.last_reviewed)}">${escapeHtml(product.last_reviewed)}</time>
        </p>
        <p style="color: var(--text-secondary);">${escapeHtml(product.price_notes.where_to_buy_summary)} Compare the official bottle options, shipping rules, and refund terms below before ordering.</p>

        <div class="offer-action-card">
          <div>
            <span class="badge badge-emerald">Direct Storefront Routing</span>
            <p style="font-weight: 800; font-size: 16px; margin: 8px 0 4px;">${escapeHtml(product.price_notes.single_bottle)} to ${escapeHtml(product.price_notes.bundle_6)}</p>
            <p style="font-size: 12.5px; color: var(--text-subtle); margin: 0;">${escapeHtml(product.price_notes.shipping_summary)}</p>
          </div>
          <div class="cta-stack" style="margin-top: 0;">
            <a class="btn btn-primary" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener">Check current price &rarr;</a>
            <a class="btn btn-outline" href="/${escapeHtml(product.slug)}/review/">Read Full Evaluation</a>
          </div>
        </div>
      </div>
    </div>

    <div class="tier-grid">
      <div class="tier-card">
        <span class="badge badge-neutral">1-Bottle Option</span>
        <h3>30-Day Supply</h3>
        <div class="tier-card__price">${escapeHtml(product.price_notes.single_bottle)}</div>
        <p style="font-size: 13.5px; color: var(--text-muted);">${escapeHtml(product.key_facts.shipping_note)}. Best suited if you want to check individual tolerance before committing to a larger package.</p>
        <a class="btn btn-outline" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener" style="margin-top: auto;">Check 1-Bottle Price</a>
      </div>

      <div class="tier-card tier-card--highlight">
        <span class="badge badge-teal">Popular Multi-Pack</span>
        <h3>90-Day Supply (3 Bottles)</h3>
        <div class="tier-card__price">${escapeHtml(product.price_notes.bundle_3)}</div>
        <p style="font-size: 13.5px; color: var(--text-muted);">${escapeHtml(product.price_notes.shipping_summary)} Lowers the per-day cost compared to buying single bottles one at a time.</p>
        <a class="btn btn-primary" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener" style="margin-top: auto;">Check 3-Bottle Package &rarr;</a>
      </div>

      <div class="tier-card">
        <span class="badge badge-blue">6-Bottle Bundle</span>
        <h3>180-Day Supply</h3>
        <div class="tier-card__price">${escapeHtml(product.price_notes.bundle_6)}</div>
        <p style="font-size: 13.5px; color: var(--text-muted);">Lowest modeled unit cost per bottle. Recommended only after confirming ingredient fit with your healthcare provider.</p>
        <a class="btn btn-secondary" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener" style="margin-top: auto;">Check 6-Bottle Package</a>
      </div>
    </div>

    <div class="article-body">
      <h2>Package &amp; Policy Comparison Table</h2>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Package Tier</th>
              <th>Supply Length</th>
              <th>Modeled Unit Price</th>
              <th>Shipping Note</th>
              <th>Return Window</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Single Bottle</td>
              <td>${escapeHtml(product.key_facts.servings_per_container)} days</td>
              <td>${escapeHtml(product.price_notes.single_bottle)}</td>
              <td>Standard shipping applies</td>
              <td>${escapeHtml(product.key_facts.refund_window)}</td>
            </tr>
            <tr>
              <td>3-Bottle Bundle</td>
              <td>${escapeHtml(Number(product.key_facts.servings_per_container) * 3)} days</td>
              <td>${escapeHtml(product.price_notes.bundle_3)}</td>
              <td>${escapeHtml(product.price_notes.shipping_summary)}</td>
              <td>${escapeHtml(product.key_facts.refund_window)}</td>
            </tr>
            <tr>
              <td>6-Bottle Bundle</td>
              <td>${escapeHtml(Number(product.key_facts.servings_per_container) * 6)} days</td>
              <td>${escapeHtml(product.price_notes.bundle_6)}</td>
              <td>${escapeHtml(product.price_notes.shipping_summary)}</td>
              <td>${escapeHtml(product.key_facts.refund_window)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>How to Avoid Unauthorized Resellers</h2>
      <p>Third-party marketplace listings can carry expired inventory, damaged seals, or invalid return coverage. When evaluating ${escapeHtml(product.name)}, verify that your order confirmation comes directly from the official brand checkout or its authorized payment processor.</p>

      <h2>Refund &amp; Return Verification</h2>
      <p>${escapeHtml(product.price_notes.refund_policy_details)}</p>

      <div class="compliance-box">
        <p><strong>Safety Reminder:</strong> ${escapeHtml(product.compliance_notes.consult_note)}</p>
      </div>
    </div>

    <div class="bottom-cta-banner">
      <h2>Proceed to Official ${escapeHtml(product.name)} Storefront</h2>
      <p>Review current availability, bottle bundles, and return terms directly on the brand website.</p>
      <div class="cta-stack" style="justify-content: center;">
        <a class="btn btn-white btn-lg" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener">Visit Official Offer Page &rarr;</a>
        <a class="btn btn-outline" href="/${escapeHtml(product.slug)}/review/" style="background: transparent; color: #ffffff; border-color: rgba(255,255,255,0.45);">Back to Evaluation Report</a>
      </div>
    </div>
  </div>
</section>`;

  const canonicalUrl = buildCanonicalUrl(siteConfig.siteUrl, pageUrl);
  const robotsDirective =
    isPlaceholderProduct(product) || product.pages?.bof?.noindex
      ? 'noindex, follow'
      : 'index, follow';

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `${product.name} Best Price & Where to Buy (${product.last_reviewed}) | ${siteConfig.siteName}`,
    metaDescription: `Compare ${product.name} bottle packages, shipping fees, authorized store details, and return policy terms before ordering.`,
    canonicalUrl,
    robotsDirective,
    ogType: 'article',
    activeNav: 'reviews',
    schemas: [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    flowhubTrackKey: product.tracking_params?.flowhub_track_key || '',
    flowhubPageId: product.tracking_params?.flowhub_page_ids?.bof || '',
    bodyContent,
  });
}
