import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(SITE_ROOT, 'dist');
const PRODUCTS_DIR = path.join(SITE_ROOT, 'content', 'products');
const OVERLAYS_GO_DIR = path.join(SITE_ROOT, 'static-overlays', 'go');
const SITE_CONFIG_PATH = path.join(SITE_ROOT, 'content', 'site.config.json');
const CANONICAL_ORIGIN = 'https://consumerhealthcompass.com';

async function exists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function decodeEntities(text) {
  return String(text ?? '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&nbsp;', ' ');
}

function jsonContainsKey(value, key) {
  if (Array.isArray(value)) {
    return value.some((item) => jsonContainsKey(item, key));
  }
  if (value && typeof value === 'object') {
    return Object.keys(value).some((k) => k === key || jsonContainsKey(value[k], key));
  }
  return false;
}

function collectJsonLd(html) {
  return [...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map(
    (match) => match[1]
  );
}

function isPlaceholderRelPath(relPath) {
  return /(?:^|\/)sample-product-[^/]+\//.test(relPath);
}

async function collectHtmlFiles(dir) {
  const results = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectHtmlFiles(full)));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      results.push(full);
    }
  }
  return results;
}

async function resolveInternalTarget(rawUrl) {
  const withoutHash = rawUrl.split('#')[0];
  const clean = withoutHash.split('?')[0];
  if (!clean.startsWith('/')) return true;

  const segments = clean.split('/').filter(Boolean);
  if (segments.length === 0) {
    return exists(path.join(DIST_DIR, 'index.html'));
  }

  const directFile = path.join(DIST_DIR, ...segments);
  if (await exists(directFile)) {
    const stat = await fs.stat(directFile);
    if (stat.isFile()) return true;
    if (stat.isDirectory()) {
      return exists(path.join(directFile, 'index.html'));
    }
  }

  return exists(path.join(DIST_DIR, ...segments, 'index.html'));
}

async function main() {
  const errors = [];

  for (const required of ['index.html', 'sitemap.xml', 'robots.txt', '.htaccess', '404.html']) {
    if (!(await exists(path.join(DIST_DIR, required)))) {
      errors.push(`Missing required dist output: ${required}`);
    }
  }

  const productFiles = (await fs.readdir(PRODUCTS_DIR)).filter((f) => f.endsWith('.json'));
  const products = [];
  for (const file of productFiles) {
    products.push(JSON.parse(await fs.readFile(path.join(PRODUCTS_DIR, file), 'utf8')));
  }

  const overlaySlugs = new Set();
  if (await exists(OVERLAYS_GO_DIR)) {
    const overlayEntries = await fs.readdir(OVERLAYS_GO_DIR, { withFileTypes: true });
    for (const entry of overlayEntries) {
      if (entry.isDirectory()) {
        overlaySlugs.add(entry.name);
      }
    }
  }

  const htmlFiles = await collectHtmlFiles(DIST_DIR);
  if (htmlFiles.length === 0) {
    errors.push('No HTML files generated in dist.');
  }

  for (const filePath of htmlFiles) {
    const relPath = path.relative(DIST_DIR, filePath).split(path.sep).join('/');
    const html = await fs.readFile(filePath, 'utf8');
    const isGoPage = relPath.startsWith('go/');
    const goSlug = relPath.match(/^go\/([^/]+)\//)?.[1];
    const isStaticOverlay = Boolean(goSlug && overlaySlugs.has(goSlug));
    if (isStaticOverlay && !relPath.endsWith('/index.html')) {
      continue;
    }
    const isProductOrComparePage =
      !isGoPage &&
      (/^[^/]+\/(review|best-price|presell)\/index\.html$/.test(relPath) ||
        /^compare\/[^/]+\/index\.html$/.test(relPath));

    // 1. Title, meta description, canonical
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    if (!titleMatch || !titleMatch[1].trim()) {
      errors.push(`${relPath}: missing or empty <title>`);
    }

    if (isStaticOverlay) {
      const robotsOk =
        /<meta\s+name=["']robots["']\s+content=["']noindex,\s*nofollow["']/i.test(html) ||
        /<meta\s+name=["']robots["']\s+content=["']noindex,\s*follow["']/i.test(html);
      if (!robotsOk) {
        errors.push(`${relPath}: static overlay must include robots noindex,nofollow or noindex,follow`);
      }
      if (html.includes('t.js') && !html.includes('https://bottomfunnel.app/t.js')) {
        errors.push(`${relPath}: Flow Hub t.js must point at https://bottomfunnel.app`);
      }
      if (html.includes('/t/collect') && !html.includes('https://bottomfunnel.app/t/collect')) {
        errors.push(`${relPath}: Flow Hub collect URL must point at https://bottomfunnel.app/t/collect`);
      }
    } else {
      if (!/<meta\s+name="description"\s+content="[^"]+"/i.test(html)) {
        errors.push(`${relPath}: missing meta description`);
      }

      if (!/<link\s+rel="canonical"\s+href="https:\/\/consumerhealthcompass\.com\/[^"]*"/i.test(html)) {
        errors.push(`${relPath}: missing canonical link`);
      }

      // 2. Flow Hub tracking script present on every editorial page
      if (!html.includes('https://bottomfunnel.app/t.js')) {
        errors.push(`${relPath}: missing bottomfunnel.app/t.js tracking script`);
      }

      // 3. Affiliate disclosure present on every editorial page
      const lowerHtmlForDisclosure = html.toLowerCase();
      if (
        !lowerHtmlForDisclosure.includes('affiliate commission') &&
        !lowerHtmlForDisclosure.includes('affiliate disclosure')
      ) {
        errors.push(`${relPath}: missing affiliate disclosure text`);
      }
    }

    const lowerHtml = html.toLowerCase();

    // 4. Zero em dashes (cloned overlay backgrounds keep vendor copy as-is)
    if (
      !isStaticOverlay &&
      (html.includes('\u2014') ||
        lowerHtml.includes('&mdash;') ||
        html.includes('&#8212;'))
    ) {
      errors.push(`${relPath}: contains forbidden em dash`);
    }

    // 5. JSON-LD validation
    const jsonLdMatches = collectJsonLd(html);
    const parsedJsonLd = [];
    for (const raw of jsonLdMatches) {
      try {
        const parsed = JSON.parse(raw);
        parsedJsonLd.push(parsed);
        if (jsonContainsKey(parsed, 'aggregateRating') || jsonContainsKey(parsed, 'reviewRating')) {
          errors.push(`${relPath}: JSON-LD must not include aggregateRating or reviewRating without real review data`);
        }
      } catch (err) {
        errors.push(`${relPath}: invalid JSON-LD (${err.message})`);
      }
    }

    const robotsMatch = html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i);
    const robotsContent = (robotsMatch ? robotsMatch[1] : '').toLowerCase();
    const canonicalMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
    const canonicalHref = canonicalMatch ? canonicalMatch[1] : '';
    const isReviewsHub = relPath === 'reviews/index.html';
    const isReviewPage = /^[^/]+\/review\/index\.html$/.test(relPath);
    const isHomePage = relPath === 'index.html';
    const isCategoryPage =
      relPath === 'categories/index.html' || /^category\/[^/]+\/index\.html$/.test(relPath);
    const isPlaceholderPage = isPlaceholderRelPath(relPath);

    if (!isStaticOverlay) {
      if (!/<meta\s+name=["']viewport["']\s+content=["']width=device-width,\s*initial-scale=1["']/i.test(html)) {
        errors.push(`${relPath}: missing mobile viewport meta`);
      }

      if (canonicalHref) {
        if (!canonicalHref.startsWith(`${CANONICAL_ORIGIN}/`)) {
          errors.push(`${relPath}: canonical must be an absolute ${CANONICAL_ORIGIN} URL`);
        }
        if (!canonicalHref.endsWith('/')) {
          errors.push(`${relPath}: canonical must use a trailing slash (${canonicalHref})`);
        }
        const expectedPath = relPath === 'index.html' ? '/' : `/${relPath.replace(/index\.html$/, '')}`;
        const expectedCanonical = `${CANONICAL_ORIGIN}${expectedPath}`;
        if (relPath !== '404.html' && canonicalHref !== expectedCanonical) {
          errors.push(`${relPath}: canonical should self-reference ${expectedCanonical} (found ${canonicalHref})`);
        }
      }
    }

    if (isGoPage && !isStaticOverlay) {
      if (!/noindex\s*,\s*nofollow/.test(robotsContent)) {
        errors.push(`${relPath}: /go/ pages must use robots noindex, nofollow`);
      }
    }

    if (isPlaceholderPage && (isReviewPage || /\/best-price\/index\.html$/.test(relPath))) {
      if (!/noindex\s*,\s*follow/.test(robotsContent)) {
        errors.push(`${relPath}: placeholder pages must use robots noindex, follow`);
      }
    }

    if (isReviewsHub || isReviewPage) {
      const titleText = decodeEntities(titleMatch ? titleMatch[1].trim() : '');
      if (titleText.length < 50 || titleText.length > 60) {
        errors.push(`${relPath}: title should be about 50-60 characters (found ${titleText.length}: "${titleText}")`);
      }

      const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
      const descText = decodeEntities(descMatch ? descMatch[1].trim() : '');
      if (descText.length < 140 || descText.length > 160) {
        errors.push(
          `${relPath}: meta description should be about 140-160 characters (found ${descText.length})`
        );
      }

      const h1Count = (html.match(/<h1\b/gi) || []).length;
      if (h1Count !== 1) {
        errors.push(`${relPath}: expected exactly one H1, found ${h1Count}`);
      }

      if (!html.includes('href="/reviews/"') && !isReviewsHub) {
        errors.push(`${relPath}: review page must link back to /reviews/`);
      }
      if (isReviewsHub && !html.includes('href="/"')) {
        errors.push(`${relPath}: reviews hub must link to home`);
      }
      if (!html.includes('class="breadcrumbs"')) {
        errors.push(`${relPath}: missing visible breadcrumbs`);
      }
      if (!/last reviewed/i.test(html)) {
        errors.push(`${relPath}: missing visible Last reviewed date`);
      }
      if (!html.includes('href="/about/"')) {
        errors.push(`${relPath}: missing editorial policy / about link`);
      }
      if (!/not medical advice/i.test(html)) {
        errors.push(`${relPath}: missing medical disclaimer`);
      }
      if (/\bofficial site\b/i.test(html) || /\bofficial store\b/i.test(html)) {
        errors.push(`${relPath}: must not use official site/store wording`);
      }

      const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
      for (const tag of imgTags) {
        if (!/\bwidth="/i.test(tag) || !/\bheight="/i.test(tag)) {
          errors.push(`${relPath}: image missing width/height (${tag})`);
        }
      }

      const jsonLdTypes = parsedJsonLd.map((schema) => schema['@type']);
      if (!jsonLdTypes.includes('BreadcrumbList')) {
        errors.push(`${relPath}: missing BreadcrumbList JSON-LD`);
      }
      if (!jsonLdTypes.includes('Organization')) {
        errors.push(`${relPath}: missing Organization JSON-LD`);
      }
      if (isReviewsHub && !jsonLdTypes.includes('CollectionPage') && !jsonLdTypes.includes('WebPage')) {
        errors.push(`${relPath}: hub must include CollectionPage or WebPage JSON-LD`);
      }
      if (isReviewPage && !jsonLdTypes.includes('Article') && !jsonLdTypes.includes('Review')) {
        errors.push(`${relPath}: review page must include Article or Review JSON-LD`);
      }

      const orgSchema = parsedJsonLd.find((schema) => schema['@type'] === 'Organization');
      if (orgSchema) {
        if (orgSchema.name !== 'Consumer Health Compass') {
          errors.push(`${relPath}: Organization JSON-LD name must be Consumer Health Compass`);
        }
        if (orgSchema.email !== 'editorial@consumerhealthcompass.com') {
          errors.push(`${relPath}: Organization JSON-LD must use editorial@consumerhealthcompass.com`);
        }
      }
    }

    if ((isHomePage || isCategoryPage) && !html.includes('href="/reviews/"')) {
      errors.push(`${relPath}: home and category pages must link to /reviews/`);
    }

    if (isReviewsHub) {
      if (!/coming soon/i.test(html)) {
        errors.push(`${relPath}: placeholder products must be labeled coming soon or omitted`);
      }
      if (/score-pill/i.test(html)) {
        errors.push(`${relPath}: hub must not present placeholder star/score values as live reviews`);
      }
    }

    // 6. Internal link & asset resolution
    const assetOrHrefMatches = [...html.matchAll(/\b(?:href|src)="(\/[^"]*)"/gi)];
    for (const match of assetOrHrefMatches) {
      const target = match[1];
      const ok = await resolveInternalTarget(target);
      if (!ok) {
        errors.push(`${relPath}: broken internal link or asset ${target}`);
      }
    }

    // 7. Outbound /go/ rel attributes & raw affiliate_url leakage check
    const goLinks = [...html.matchAll(/<a\b[^>]*\bhref="\/go\/[^"]*"[^>]*>/gi)];
    for (const match of goLinks) {
      const tag = match[0];
      const relMatch = tag.match(/\brel="([^"]*)"/i);
      const relTokens = (relMatch ? relMatch[1] : '').toLowerCase().split(/\s+/);
      for (const reqToken of ['sponsored', 'nofollow', 'noopener']) {
        if (!relTokens.includes(reqToken)) {
          errors.push(`${relPath}: /go/ link missing rel="${reqToken}" (${tag})`);
        }
      }
    }

    if (!isGoPage) {
      for (const prod of products) {
        if (prod.affiliate_url && html.includes(prod.affiliate_url)) {
          errors.push(`${relPath}: raw affiliate_url exposed in non-/go/ HTML (${prod.affiliate_url})`);
        }
      }
    }

    // 8. Product page disclosure order & medical disclaimer check
    if (isProductOrComparePage) {
      const bodyStart = lowerHtml.indexOf('<body');
      const bodyLower = bodyStart !== -1 ? lowerHtml.slice(bodyStart) : lowerHtml;
      const disclosureIdx = bodyLower.indexOf('affiliate disclosure');
      const firstGoIdx = bodyLower.indexOf('href="/go/');
      if (disclosureIdx === -1) {
        errors.push(`${relPath}: product page missing affiliate disclosure`);
      } else if (firstGoIdx !== -1 && disclosureIdx > firstGoIdx) {
        errors.push(`${relPath}: affiliate disclosure must appear before the first /go/ link`);
      }

      if (!bodyLower.includes('not medical advice') || !bodyLower.includes('fda')) {
        errors.push(`${relPath}: missing medical / FDA disclaimer`);
      }
    }
  }

  function stripVisibleText(html) {
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const herpafendBannedPatterns = [
    /\bofficial\s+site\b/i,
    /\bcure\b/i,
    /\btreat\b/i,
    /\bheal\b/i,
    /\bdisease\b/i,
    /\bvirus\b/i,
    /\bherpes\b/i,
    /\bgone\b/i,
    /\bfor\s+good\b/i,
    /\bpermanent\b/i,
    /\boutbreak\b/i,
    /\bsymptom\b/i,
    /\bclinically\s+proven\b/i,
    /\bguaranteed\s+results\b/i,
    /\bcountdown\b/i,
    /\bwhile\s+stocks\s+last\b/i,
    /\blimited\s+time\b/i,
    /\bfake\s+news\b/i,
    /\bbreaking\b/i,
    /\bbreakthrough\b/i,
    /\bbuygoods\b/i,
  ];

  const herpafendDir = path.join(OVERLAYS_GO_DIR, 'herpafend');
  const herpafendForbiddenFiles = [
    path.join(herpafendDir, 'bg.html'),
    path.join(DIST_DIR, 'go', 'herpafend', 'bg.html'),
  ];
  for (const forbiddenPath of herpafendForbiddenFiles) {
    if (await exists(forbiddenPath)) {
      const relPath = path.relative(SITE_ROOT, forbiddenPath).split(path.sep).join('/');
      errors.push(`${relPath}: must be removed from the Herpafend presell`);
    }
  }

  const herpafendFiles = [
    path.join(OVERLAYS_GO_DIR, 'herpafend', 'index.html'),
    path.join(DIST_DIR, 'go', 'herpafend', 'index.html'),
  ];
  let herpafendHtml = null;
  for (const filePath of herpafendFiles) {
    const relPath = path.relative(SITE_ROOT, filePath).split(path.sep).join('/');
    if (!(await exists(filePath))) {
      errors.push(`${relPath}: missing Herpafend page`);
      continue;
    }
    const html = await fs.readFile(filePath, 'utf8');
    if (herpafendHtml === null) {
      herpafendHtml = html;
    } else if (html !== herpafendHtml) {
      errors.push(`${relPath}: must stay identical to static-overlays/go/herpafend/index.html`);
    }
    if (html.includes('AW-8124855766')) {
      errors.push(`${relPath}: must not use AW-8124855766 (customer id is not the Google tag)`);
    }
    const sendToMatch = html.match(/var conversionSendTo = ('[^']+'|null)/);
    if (!sendToMatch || sendToMatch[1] === 'null') {
      errors.push(`${relPath}: conversionSendTo must be a non-null conversion label`);
    }
    if (!html.includes("var conversionSendTo = 'AW-18535570891/")) {
      errors.push(`${relPath}: conversionSendTo must use tag AW-18535570891 with a conversion label`);
    }
    if (!html.includes('AW-18535570891')) {
      errors.push(`${relPath}: missing Google tag AW-18535570891`);
    }
    if (html.includes('bg.html') || /<iframe[\s>]/i.test(html)) {
      errors.push(`${relPath}: must not reference bg.html or use an iframe`);
    }
  }

  if (herpafendHtml) {
    const visibleLower = stripVisibleText(herpafendHtml).toLowerCase();
    for (const pattern of herpafendBannedPatterns) {
      if (pattern.test(visibleLower)) {
        errors.push(`herpafend/index.html: banned wording in visible text (${pattern})`);
      }
    }
    const disclosureNeedles = ['affiliate disclosure', 'may earn', 'independent review'];
    for (const needle of disclosureNeedles) {
      if (!visibleLower.includes(needle)) {
        errors.push(`herpafend/index.html: missing affiliate disclosure content (${needle})`);
      }
    }
    if (!herpafendHtml.includes('href="/privacy-policy/"')) {
      errors.push('herpafend/index.html: missing Privacy Policy link');
    }
    if (!herpafendHtml.includes('href="/contact/"')) {
      errors.push('herpafend/index.html: missing Contact link');
    }
    if (!herpafendHtml.includes('data-outbound="1"') || !herpafendHtml.includes('aff_id=157358')) {
      errors.push('herpafend/index.html: missing data-outbound links with aff_id=157358');
    }
    const outboundCount = (herpafendHtml.match(/data-outbound="1"/g) || []).length;
    if (outboundCount < 1 || outboundCount > 3) {
      errors.push(`herpafend/index.html: expected 1–3 data-outbound links, found ${outboundCount}`);
    }
  }

  // 9. Sitemap, robots, and placeholder indexation
  const sitemap = await fs.readFile(path.join(DIST_DIR, 'sitemap.xml'), 'utf8');
  const robotsTxt = await fs.readFile(path.join(DIST_DIR, 'robots.txt'), 'utf8');
  const siteConfig = JSON.parse(await fs.readFile(SITE_CONFIG_PATH, 'utf8'));

  if (sitemap.includes('/go/') || sitemap.includes('/presell/')) {
    errors.push('sitemap.xml must exclude /go/ and noindex /presell/ URLs');
  }
  if (!sitemap.includes('https://consumerhealthcompass.com/')) {
    errors.push('sitemap.xml missing home URL');
  }

  const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(
    (match) => ({ loc: match[1], lastmod: match[2] })
  );
  const reviewsEntry = sitemapUrls.find((entry) => entry.loc === `${CANONICAL_ORIGIN}/reviews/`);
  if (!reviewsEntry) {
    errors.push('sitemap.xml missing https://consumerhealthcompass.com/reviews/');
  } else if (reviewsEntry.lastmod !== siteConfig.lastUpdated) {
    errors.push(
      `sitemap.xml /reviews/ lastmod (${reviewsEntry.lastmod}) must match site lastUpdated (${siteConfig.lastUpdated})`
    );
  }
  for (const entry of sitemapUrls) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.lastmod)) {
      errors.push(`sitemap.xml lastmod must be YYYY-MM-DD (${entry.loc}: ${entry.lastmod})`);
    }
    if (entry.loc.includes('/go/')) {
      errors.push(`sitemap.xml must not include /go/ URL ${entry.loc}`);
    }
    if (/\/sample-product-[^/]+\/(review|best-price)\//.test(entry.loc)) {
      errors.push(`sitemap.xml must not include placeholder review URL ${entry.loc}`);
    }
  }

  if (!/^Disallow:\s*\/go\/\s*$/m.test(robotsTxt)) {
    errors.push('robots.txt must Disallow /go/');
  }
  if (/Disallow:\s*\/reviews\//i.test(robotsTxt)) {
    errors.push('robots.txt must not block /reviews/');
  }

  for (const prod of products) {
    const isPlaceholder = prod.is_sample === true || String(prod.slug || '').startsWith('sample-product-');
    if (!isPlaceholder) {
      continue;
    }
    const reviewRel = `${prod.slug}/review/index.html`;
    if (sitemap.includes(`/${prod.slug}/review/`)) {
      errors.push(`sitemap.xml must omit placeholder ${prod.slug}/review/`);
    }
    const reviewPath = path.join(DIST_DIR, prod.slug, 'review', 'index.html');
    if (await exists(reviewPath)) {
      const reviewHtml = await fs.readFile(reviewPath, 'utf8');
      if (!/name=["']robots["']\s+content=["']noindex,\s*follow["']/i.test(reviewHtml)) {
        errors.push(`${reviewRel}: placeholder must be noindex,follow`);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`Site check failed with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(` - ${err}`);
    }
    process.exit(1);
  }

  console.log(`Site check passed (${htmlFiles.length} HTML files verified, 0 errors).`);
}

main().catch((err) => {
  console.error('Check script error:', err);
  process.exit(1);
});
