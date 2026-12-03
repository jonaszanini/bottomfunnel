import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderBofPage } from '../templates/bof.mjs';
import {
  renderCategoriesIndexPage,
  renderCategoryPage,
  renderReviewsIndexPage,
} from '../templates/category.mjs';
import { renderCompareIndexPage, renderComparePage } from '../templates/compare.mjs';
import { renderGoRedirectPage } from '../templates/go.mjs';
import { buildCanonicalUrl, escapeHtml } from '../templates/helpers.mjs';
import { renderHomePage } from '../templates/home.mjs';
import { buildLegalPages } from '../templates/legal.mjs';
import { renderPresellPage } from '../templates/presell.mjs';
import { renderReviewPage } from '../templates/review.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(SITE_ROOT, 'content');
const PRODUCTS_DIR = path.join(CONTENT_DIR, 'products');
const ASSETS_DIR = path.join(SITE_ROOT, 'assets');
const DIST_DIR = path.join(SITE_ROOT, 'dist');
const OVERLAYS_DIR = path.join(SITE_ROOT, 'static-overlays');

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

async function copyDirectory(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDirectory(srcPath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

async function writeRouteHtml(routeSegments, html) {
  const targetDir = path.join(DIST_DIR, ...routeSegments);
  await fs.mkdir(targetDir, { recursive: true });
  await fs.writeFile(path.join(targetDir, 'index.html'), html, 'utf8');
}

function buildComparisons(products) {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const seen = new Set();
  const comparisons = [];

  for (const prod of products) {
    const peers = Array.isArray(prod.compare_with) ? prod.compare_with : [];
    for (const peerSlug of peers) {
      const peer = bySlug.get(peerSlug);
      if (!peer || peer.slug === prod.slug) continue;
      const compSlug = `${prod.slug}-vs-${peer.slug}`;
      if (seen.has(compSlug)) continue;
      seen.add(compSlug);
      comparisons.push({
        slug: compSlug,
        a: prod,
        b: peer,
      });
    }
  }

  return comparisons;
}

function buildSitemapXml(siteUrl, entries) {
  const urls = entries
    .map(
      (entry) => `  <url>
    <loc>${escapeHtml(buildCanonicalUrl(siteUrl, entry.url))}</loc>
    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

function buildRobotsTxt(siteUrl) {
  const base = String(siteUrl).replace(/\/+$/, '');
  return `User-agent: *
Allow: /
Disallow: /go/

Sitemap: ${base}/sitemap.xml
`;
}

function buildHtaccess() {
  return `# Consumer Health Compass static site rules
Options -Indexes
DirectoryIndex index.html
ErrorDocument 404 /404.html

<IfModule mod_rewrite.c>
  RewriteEngine On
  # Normalize /go/<slug> to /go/<slug>/ while preserving gclid, gbraid, wbraid, and utm_* params
  RewriteRule ^go/([a-z0-9-]+)$ /go/$1/ [R=302,L,QSA]
</IfModule>

<IfModule mod_headers.c>
  <FilesMatch "\\.(css|js|svg|png|jpg|jpeg|webp|woff2)$">
    Header set Cache-Control "public, max-age=604800"
  </FilesMatch>
  <If "%{REQUEST_URI} =~ m#^/go/#">
    Header set Cache-Control "no-store, no-cache, must-revalidate"
    Header set X-Robots-Tag "noindex, nofollow"
  </If>
</IfModule>
`;
}

async function main() {
  const siteConfig = await readJson(path.join(CONTENT_DIR, 'site.config.json'));
  const categories = await readJson(path.join(CONTENT_DIR, 'categories.json'));

  const productFiles = (await fs.readdir(PRODUCTS_DIR))
    .filter((f) => f.endsWith('.json'))
    .sort();

  const products = [];
  for (const file of productFiles) {
    const product = await readJson(path.join(PRODUCTS_DIR, file));
    products.push(product);
  }
  products.sort((a, b) => a.slug.localeCompare(b.slug));

  const comparisons = buildComparisons(products);
  const sitemapEntries = [];

  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });

  await copyDirectory(ASSETS_DIR, path.join(DIST_DIR, 'assets'));

  // 1. Home page
  await writeRouteHtml([], renderHomePage({ siteConfig, categories, products, comparisons }));
  sitemapEntries.push({ url: '/', lastmod: siteConfig.lastUpdated });

  // 2. Directory index pages
  await writeRouteHtml(['reviews'], renderReviewsIndexPage({ siteConfig, categories, products }));
  sitemapEntries.push({ url: '/reviews/', lastmod: siteConfig.lastUpdated });

  await writeRouteHtml(['categories'], renderCategoriesIndexPage({ siteConfig, categories, products }));
  sitemapEntries.push({ url: '/categories/', lastmod: siteConfig.lastUpdated });

  await writeRouteHtml(['compare'], renderCompareIndexPage({ siteConfig, categories, comparisons }));
  sitemapEntries.push({ url: '/compare/', lastmod: siteConfig.lastUpdated });

  // 3. Category pages
  for (const category of categories) {
    await writeRouteHtml(
      ['category', category.slug],
      renderCategoryPage({ siteConfig, categories, category, products })
    );
    sitemapEntries.push({
      url: `/category/${category.slug}/`,
      lastmod: siteConfig.lastUpdated,
    });
  }

  // 4. Product pages (review, best-price, presell, /go/)
  for (const product of products) {
    const isPlaceholder =
      product.is_sample === true || String(product.slug || '').startsWith('sample-product-');

    if (product.pages?.review?.enabled !== false) {
      await writeRouteHtml(
        [product.slug, 'review'],
        renderReviewPage({ siteConfig, categories, product })
      );
      if (!isPlaceholder && !product.pages?.review?.noindex) {
        sitemapEntries.push({
          url: `/${product.slug}/review/`,
          lastmod: product.last_reviewed || siteConfig.lastUpdated,
        });
      }
    }

    if (product.pages?.bof?.enabled) {
      await writeRouteHtml(
        [product.slug, 'best-price'],
        renderBofPage({ siteConfig, categories, product })
      );
      if (!isPlaceholder && !product.pages?.bof?.noindex) {
        sitemapEntries.push({
          url: `/${product.slug}/best-price/`,
          lastmod: product.last_reviewed || siteConfig.lastUpdated,
        });
      }
    }

    if (product.pages?.presell?.enabled) {
      await writeRouteHtml(
        [product.slug, 'presell'],
        renderPresellPage({ siteConfig, categories, product })
      );
      if (product.pages?.presell?.noindex === false) {
        sitemapEntries.push({
          url: `/${product.slug}/presell/`,
          lastmod: product.last_reviewed || siteConfig.lastUpdated,
        });
      }
    }

    // /go/<slug>/ outbound redirect page (always generated)
    await writeRouteHtml(['go', product.slug], renderGoRedirectPage({ siteConfig, product }));
  }

  // 5. Comparison pages
  for (const comparison of comparisons) {
    await writeRouteHtml(
      ['compare', comparison.slug],
      renderComparePage({ siteConfig, categories, comparison })
    );
    const placeholderComparison =
      comparison.a.is_sample === true ||
      comparison.b.is_sample === true ||
      String(comparison.a.slug || '').startsWith('sample-product-') ||
      String(comparison.b.slug || '').startsWith('sample-product-');
    if (!placeholderComparison) {
      sitemapEntries.push({
        url: `/compare/${comparison.slug}/`,
        lastmod: siteConfig.lastUpdated,
      });
    }
  }

  // 6. Legal & 404 pages
  const legalPages = buildLegalPages({ siteConfig, categories });
  for (const page of legalPages) {
    if (page.slug === '404') {
      await fs.writeFile(path.join(DIST_DIR, '404.html'), page.html, 'utf8');
    } else {
      await writeRouteHtml([page.slug], page.html);
      if (!page.noindex) {
        sitemapEntries.push({
          url: `/${page.slug}/`,
          lastmod: siteConfig.lastUpdated,
        });
      }
    }
  }

  // 7. Sitemap, robots.txt, and .htaccess
  await fs.writeFile(
    path.join(DIST_DIR, 'sitemap.xml'),
    buildSitemapXml(siteConfig.siteUrl, sitemapEntries),
    'utf8'
  );
  await fs.writeFile(path.join(DIST_DIR, 'robots.txt'), buildRobotsTxt(siteConfig.siteUrl), 'utf8');
  await fs.writeFile(path.join(DIST_DIR, '.htaccess'), buildHtaccess(), 'utf8');

  try {
    await fs.access(OVERLAYS_DIR);
    await copyDirectory(OVERLAYS_DIR, DIST_DIR);
    console.log(`Copied static overlays from ${OVERLAYS_DIR}`);
  } catch {
    // No overlays directory is fine.
  }

  console.log(
    `Built Consumer Health Compass static site into ${DIST_DIR} (${products.length} products, ${categories.length} categories, ${sitemapEntries.length} indexed URLs).`
  );
}

main().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
