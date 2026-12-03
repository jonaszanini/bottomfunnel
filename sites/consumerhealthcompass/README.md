# Consumer Health Compass (`consumerhealthcompass.com`)

Static, compliance-first health review hub built with zero external runtime dependencies using Node.js (`>=20`). Lives inside the `bottomfunnel` repository while building and deploying independently to `consumerhealthcompass.com` on Hostinger.

## Directory Layout

- `content/site.config.json`: Site metadata, disclosures, Home FAQ items, and tracking IDs (`flowhubScriptUrl`, `defaultTrackKey`, optional `ga4MeasurementId`, optional `googleAdsConversionId`).
- `content/categories.json`: Category definitions used to render Home, `/categories/`, and `/category/<slug>/`.
- `content/products/<slug>.json`: One JSON data file per product.
- `assets/`: Stylesheet (`css/styles.css`), vanilla JS (`js/site.js`), and SVG graphics (`images/`).
- `templates/`: HTML templates for Home, Review, BOF (`/best-price/`), Comparison, Presell, Category, Legal, and `/go/` redirect pages.
- `scripts/build.mjs`: Cross-platform static site generator writing to `dist/`.
- `scripts/check.mjs`: CI verification script validating links, `<title>`, meta description, canonical URLs, JSON-LD, Flow Hub `t.js`, `rel="sponsored nofollow noopener"`, disclosure ordering, zero em dashes, `/reviews/` hub SEO (single H1, sitemap lastmod, Organization/CollectionPage), placeholder `noindex,follow`, `/go/` still disallowed, and no `aggregateRating`/`reviewRating`.
- `scripts/serve.mjs`: Local preview server (`http://127.0.0.1:4173/`).
- `dist/`: Generated static HTML/CSS/JS/SVG/XML/htaccess files ready to upload to `public_html`.

## How to Add a New Product

1. Add a product image to `sites/consumerhealthcompass/assets/images/products/<slug>.svg` (or `.webp`/`.png`).
2. Create `sites/consumerhealthcompass/content/products/<slug>.json` using one of the `sample-product-*.json` files as a template:
   - Set `is_sample: false` for real products.
   - Populate `affiliate_url`, `affiliate_network`, `tracking_params.click_param` (`tid`, `sid`, `subid`, `subid1`), and `tracking_params.flowhub_track_key` (from your Track in Flow Hub).
   - Toggle `pages.review.enabled`, `pages.bof.enabled`, `pages.presell.enabled` and their `noindex` flags.
3. Run the build and CI check:
   - Windows (PowerShell):
     ```powershell
     cd sites\consumerhealthcompass
     node scripts\build.mjs
     node scripts\check.mjs
     ```
   - Linux / macOS:
     ```bash
     cd sites/consumerhealthcompass
     node scripts/build.mjs
     node scripts/check.mjs
     ```
4. Commit the new JSON file, image, and updated `dist/` output, then push/merge to `main`. Only `.github/workflows/deploy-consumerhealthcompass.yml` runs when files under `sites/consumerhealthcompass/` change.

## Local Preview (Windows & Linux)

```powershell
node sites/consumerhealthcompass/scripts/serve.mjs
```

Open `http://127.0.0.1:4173/` in your browser. Set `PORT=8080` if `4173` is already in use.

## Flow Hub Tracking & Google Ads Attribution

- Every page loads `<script async src="https://bottomfunnel.app/t.js" data-track="..." data-page="..."></script>`.
- Configure `tracking_params.flowhub_track_key` and `tracking_params.flowhub_page_ids` inside each product JSON file (or `tracking.defaultTrackKey` in `content/site.config.json`).
- `assets/js/site.js` captures `gclid`, `gbraid`, `wbraid`, and `utm_*` into `sessionStorage` (`chc_attribution`) and decorates `/go/<slug>/` links.
- `/go/<slug>/index.html` forwards those parameters plus the Flow Hub `session_id` click parameter to `affiliate_url` and sends a `keepalive` hop event to `https://bottomfunnel.app/t/collect`.
- Optional `ga4MeasurementId` and `googleAdsConversionId` fields in `content/site.config.json` are empty by default and only load after cookie consent (`Accept All`).

## GitHub Secrets Required for Deployment

Add these repository secrets in GitHub (`Settings > Secrets and variables > Actions`) for `.github/workflows/deploy-consumerhealthcompass.yml`. Do **not** reuse or modify the `bottomfunnel.app` secrets:

| Secret Name | Example Value | Notes |
| --- | --- | --- |
| `CHC_SSH_HOST` | `185.x.x.x` or `ssh.hostinger.com` | Hostinger SSH hostname or IP |
| `CHC_SSH_PORT` | `65002` | Hostinger SSH port (commonly `65002`) |
| `CHC_SSH_USER` | `u372714627` | Hostinger SSH username |
| `CHC_SSH_KEY` | `-----BEGIN OPENSSH PRIVATE KEY-----...` | Dedicated deploy SSH private key |
| `CHC_REMOTE_PATH` | `/home/u372714627/domains/consumerhealthcompass.com/public_html` | Exact Hostinger `public_html` directory (must start with `/home/` and contain `consumerhealthcompass.com`) |
| `CHC_SSH_KNOWN_HOSTS` | *(optional)* | Host key line from `ssh-keyscan`; if omitted, workflow scans `CHC_SSH_HOST` |

## Hostinger Manual Setup Checklist

1. **Verify `public_html` path**: In Hostinger hPanel, open **Websites > consumerhealthcompass.com > File Manager** (or SSH in) and confirm the exact document root path (usually `/home/<username>/domains/consumerhealthcompass.com/public_html`).
2. **Remove default Hostinger placeholder**: Delete `default.php` inside `consumerhealthcompass.com/public_html` if present so `index.html` loads instead.
3. **SSH Key**: Ensure the public key matching `CHC_SSH_KEY` is added in Hostinger **Advanced > SSH Access** (note Hostinger SSH uses port `65002` by default).
4. **SSL & HTTPS Redirect**: Enable **Force HTTPS** and verify the free Let's Encrypt / Hostinger SSL certificate is active for `consumerhealthcompass.com` and `www.consumerhealthcompass.com`.
5. **Confirm PHP is not needed**: Only static HTML, CSS, JS, SVG, XML, and `.htaccess` files are uploaded; no PHP version or database is required for this domain.
