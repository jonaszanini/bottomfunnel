export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function safeJsonForScript(data) {
  return JSON.stringify(data, null, 2)
    .replaceAll('</script', '<\\/script')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}

export function renderJsonLd(schemas) {
  const list = Array.isArray(schemas) ? schemas.filter(Boolean) : [schemas].filter(Boolean);
  return list
    .map(
      (schema) =>
        `<script type="application/ld+json">\n${safeJsonForScript(schema)}\n</script>`
    )
    .join('\n  ');
}

export function buildCanonicalUrl(siteUrl, pathSlug) {
  const base = String(siteUrl).replace(/\/+$/, '');
  if (!pathSlug || pathSlug === '/') {
    return `${base}/`;
  }
  const clean = pathSlug.startsWith('/') ? pathSlug : `/${pathSlug}`;
  return `${base}${clean.endsWith('/') ? clean : `${clean}/`}`;
}

export function renderBreadcrumbs(items) {
  const lis = items
    .map((item, idx) => {
      const isLast = idx === items.length - 1;
      if (isLast || !item.href) {
        return `<li aria-current="page">${escapeHtml(item.label)}</li>`;
      }
      return `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`;
    })
    .join('');

  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${lis}</ol></nav>`;
}

export function buildBreadcrumbSchema(siteUrl, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      item: item.href ? buildCanonicalUrl(siteUrl, item.href) : undefined,
    })),
  };
}

export function renderTopComplianceBox(siteConfig, product = null, extraLabel = '') {
  const sampleLine =
    product && product.is_sample
      ? `<p><strong>Sample Content Notice:</strong> ${escapeHtml(product.sample_notice)}</p>`
      : '';
  const extraLine = extraLabel
    ? `<p><strong>Notice:</strong> ${escapeHtml(extraLabel)}</p>`
    : '';
  const medicalText =
    product?.compliance_notes?.disclaimer || siteConfig.disclosures.medicalSummary;
  const consultText = product?.compliance_notes?.consult_note
    ? ` ${product.compliance_notes.consult_note}`
    : '';

  return `<div class="compliance-box" role="note" aria-label="Affiliate and medical disclosures">
  ${extraLine}
  ${sampleLine}
  <p><strong>Affiliate Disclosure:</strong> ${escapeHtml(siteConfig.disclosures.topBar)} <a href="/affiliate-disclosure/">Read full disclosure</a>.</p>
  <p><strong>Medical Disclaimer:</strong> ${escapeHtml(medicalText + consultText)} <a href="/medical-disclaimer/">Read medical disclaimer</a>.</p>
</div>`;
}

export function renderProductCard(product, categoriesMap) {
  const category = categoriesMap.get(product.category);
  const categoryName = category ? category.name : product.category;
  const sampleBadge = product.is_sample
    ? '<span class="badge badge-sample">Sample</span>'
    : '';

  return `<article class="product-card" data-product-card data-name="${escapeHtml(product.name)}" data-category="${escapeHtml(categoryName)}" data-summary="${escapeHtml(product.short_description)}">
  <div>
    <div class="product-card__meta">
      <span class="badge badge-teal">${escapeHtml(categoryName)}</span>
      <div style="display:flex;align-items:center;gap:6px;">
        ${sampleBadge}
        <span class="score-pill">${escapeHtml(Number(product.rating.overall).toFixed(1))} / ${escapeHtml(Number(product.rating.max).toFixed(1))}</span>
      </div>
    </div>
    <div class="product-card__img-wrap" style="margin-top: 14px; margin-bottom: 14px;">
      <img src="${escapeHtml(product.image.src)}" alt="${escapeHtml(product.image.alt)}" width="${Number(product.image.width) || 320}" height="${Number(product.image.height) || 240}" loading="lazy">
    </div>
    <h3 class="product-card__title"><a href="/${escapeHtml(product.slug)}/review/">${escapeHtml(product.name)}</a></h3>
    <p class="product-card__subtitle">${escapeHtml(product.key_facts.format)} | ${escapeHtml(product.key_facts.serving_size)}</p>
    <p class="product-card__verdict" style="margin-top: 10px;">${escapeHtml(product.one_line_verdict)}</p>
  </div>
  <div>
    <dl class="product-card__facts" style="margin-bottom: 12px;">
      <div><dt>Supply</dt><dd>${escapeHtml(product.key_facts.servings_per_container)} days</dd></div>
      <div><dt>Single Bottle</dt><dd>${escapeHtml(product.price_notes.single_bottle)}</dd></div>
    </dl>
    <div class="product-card__actions">
      <a class="btn btn-primary" href="/${escapeHtml(product.slug)}/review/">See Evaluation Details</a>
      <a class="btn btn-outline" href="/go/${escapeHtml(product.slug)}/" rel="sponsored nofollow noopener">View Official Offer &nearr;</a>
      ${product.pages?.bof?.enabled ? `<a class="product-card__sublink" href="/${escapeHtml(product.slug)}/best-price/">Where to buy &amp; price breakdown &rarr;</a>` : ''}
    </div>
  </div>
</article>`;
}
