import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(SITE_ROOT, 'dist');
const ARTIFACT_DIR = process.env.SCREENSHOT_DIR || '/opt/cursor/artifacts';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

function contentType(filePath) {
  return MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function startStaticServer(root) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      let relative = decodeURIComponent(url.pathname);
      if (relative.endsWith('/')) {
        relative += 'index.html';
      }
      const filePath = path.join(root, relative);
      if (!filePath.startsWith(root) || !existsSync(filePath) || !statSync(filePath).isFile()) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType(filePath) });
      createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });
}

async function main() {
  await mkdir(ARTIFACT_DIR, { recursive: true });
  const { server, port } = await startStaticServer(DIST_DIR);
  const localUrl = `http://127.0.0.1:${port}/go/herpafend/`;
  const vendorUrl = 'https://herpafend.com/news-research';
  const gtagHits = [];

  const browser = await chromium.launch({
    headless: true,
    channel: existsSync('/usr/local/bin/google-chrome') ? 'chrome' : undefined,
  });
  try {
    const vendorPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await vendorPage.goto(vendorUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await vendorPage.waitForTimeout(2500);
    const vendorCta = vendorPage.locator('img.pk__cta-img').first();
    await vendorCta.waitFor({ timeout: 15000 });
    await vendorPage.screenshot({
      path: path.join(ARTIFACT_DIR, 'herpafend-vendor-page-desktop.png'),
      fullPage: false,
    });
    await vendorCta.screenshot({
      path: path.join(ARTIFACT_DIR, 'herpafend-vendor-add-to-cart.png'),
    });

    const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    desktop.on('request', (req) => {
      if (req.url().includes('googletagmanager.com/gtag/js')) {
        gtagHits.push(req.url());
      }
    });
    await desktop.goto(localUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await desktop.waitForTimeout(1500);
    await desktop.screenshot({
      path: path.join(ARTIFACT_DIR, 'herpafend-presell-desktop.png'),
      fullPage: false,
    });
    const acceptDesktop = desktop.locator('a[class*="btn_primary"]').first();
    await acceptDesktop.screenshot({
      path: path.join(ARTIFACT_DIR, 'herpafend-accept-desktop.png'),
    });

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await mobile.goto(localUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await mobile.waitForTimeout(1500);
    await mobile.screenshot({
      path: path.join(ARTIFACT_DIR, 'herpafend-presell-mobile-390.png'),
      fullPage: false,
    });
    const acceptMobile = mobile.locator('a[class*="btn_primary"]').first();
    await acceptMobile.screenshot({
      path: path.join(ARTIFACT_DIR, 'herpafend-accept-mobile-390.png'),
    });

    const acceptStyle = await acceptDesktop.evaluate((el) => {
      const computed = getComputedStyle(el);
      return {
        backgroundColor: computed.backgroundColor,
        color: computed.color,
        fontWeight: computed.fontWeight,
        textTransform: computed.textTransform,
        borderRadius: computed.borderRadius,
      };
    });

    await writeFile(
      path.join(ARTIFACT_DIR, 'herpafend-screenshot-meta.json'),
      JSON.stringify({ localUrl, vendorUrl, gtagHits, acceptStyle }, null, 2)
    );
    console.log(JSON.stringify({ localUrl, gtagHits, acceptStyle, artifactDir: ARTIFACT_DIR }, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
