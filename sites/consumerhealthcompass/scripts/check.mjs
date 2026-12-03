import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(SITE_ROOT, 'dist');
const PRODUCTS_DIR = path.join(SITE_ROOT, 'content', 'products');
const OVERLAYS_GO_DIR = path.join(SITE_ROOT, 'static-overlays', 'go');

async function exists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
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
    const jsonLdMatches = [...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
    for (const match of jsonLdMatches) {
      try {
        JSON.parse(match[1]);
      } catch (err) {
        errors.push(`${relPath}: invalid JSON-LD (${err.message})`);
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

  // 9. Sitemap check
  const sitemap = await fs.readFile(path.join(DIST_DIR, 'sitemap.xml'), 'utf8');
  if (sitemap.includes('/go/') || sitemap.includes('/presell/')) {
    errors.push('sitemap.xml must exclude /go/ and noindex /presell/ URLs');
  }
  if (!sitemap.includes('https://consumerhealthcompass.com/')) {
    errors.push('sitemap.xml missing home URL');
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
