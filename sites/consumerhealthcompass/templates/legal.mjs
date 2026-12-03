import {
  buildBreadcrumbSchema,
  buildCanonicalUrl,
  escapeHtml,
  renderBreadcrumbs,
} from './helpers.mjs';
import { renderLayout } from './layout.mjs';

export function renderLegalPage({
  siteConfig,
  categories,
  slug,
  title,
  metaDescription,
  activeNav = '',
  robotsDirective = 'index, follow',
  bodyHtml,
}) {
  const pageUrl = slug === '404' ? '/404.html' : `/${slug}/`;
  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: title, href: pageUrl },
  ];

  const bodyContent = `<section class="section">
  <div class="reading-container">
    ${slug === '404' ? '' : renderBreadcrumbs(breadcrumbItems)}
    <article class="article-body">
      <h1>${escapeHtml(title)}</h1>
      <p class="review-byline">Published by ${escapeHtml(siteConfig.publisher)} | Last updated: ${escapeHtml(siteConfig.lastUpdated)}</p>
      ${bodyHtml}
    </article>
  </div>
</section>`;

  return renderLayout({
    siteConfig,
    categories,
    pageTitle: `${title} | ${siteConfig.siteName}`,
    metaDescription,
    canonicalUrl: buildCanonicalUrl(siteConfig.siteUrl, slug === '404' ? '/' : `/${slug}/`),
    robotsDirective,
    activeNav,
    schemas: slug === '404' ? [] : [buildBreadcrumbSchema(siteConfig.siteUrl, breadcrumbItems)],
    bodyContent,
  });
}

export function buildLegalPages({ siteConfig, categories }) {
  const email = escapeHtml(siteConfig.contactEmail);
  const publisher = escapeHtml(siteConfig.publisher);
  const location = escapeHtml(siteConfig.editorialLocation);

  const defs = [
    {
      slug: 'about',
      title: 'About Consumer Health Compass & Editorial Methodology',
      metaDescription: 'Learn how Consumer Health Compass evaluates supplement labels, calculates per-day costs, and maintains editorial independence.',
      activeNav: 'about',
      bodyHtml: `
        <h2>Who We Are</h2>
        <p>Consumer Health Compass is an independent consumer health publication operated by ${publisher} (${location}). Pages are researched and published by the Consumer Health Compass Editorial Team. We do not list named physicians or invented credentials. Our goal is to help readers inspect supplement labels, understand serving sizes, and compare refund policies before talking with a healthcare provider.</p>
        <h2>Editorial Policy</h2>
        <p>Reviews describe publicly available labels, serving instructions, advertised prices, and refund terms. We do not claim that a supplement is a cure or treatment, and we do not invent statistics, star ratings, or customer reviews. Content is informational only and is not medical advice; consult a licensed professional. Affiliate links are disclosed before outbound offers. See the <a href="/reviews/">reviews hub</a> for current write-ups.</p>
        <h2>Our Four-Pillar Review Rubric</h2>
        <ul>
          <li><strong>Label Transparency:</strong> Whether active ingredients list exact milligram or microgram quantities instead of hiding inside proprietary blends.</li>
          <li><strong>Ingredient Dosing Clarity:</strong> Whether serving instructions are clearly stated along with allergen and safety warnings.</li>
          <li><strong>Price &amp; Value:</strong> True cost per 30-day supply across single-bottle and multi-bottle bundles, including shipping charges.</li>
          <li><strong>Return Policy Terms:</strong> Whether the seller clearly states its refund window, return address, and any recurring subscription terms.</li>
        </ul>
        <h2>Editorial Independence</h2>
        <p>We earn affiliate commissions when readers purchase through outbound links on our pages. Commissions never determine whether a product is listed, what score it receives, or which drawbacks we highlight.</p>
        <h2>Sample Launch Policy</h2>
        <p>During initial launch verification, clearly labeled placeholder entries demonstrate our layout and disclosure standards. We do not publish fabricated clinical trials, fake doctor endorsements, or invented customer testimonials.</p>
      `,
    },
    {
      slug: 'contact',
      title: 'Contact Us',
      metaDescription: 'Contact Consumer Health Compass for editorial corrections, label updates, privacy requests, or compliance inquiries.',
      bodyHtml: `
        <h2>Editorial &amp; Compliance Inquiries</h2>
        <p>If you spot an outdated ingredient label, pricing change, or broken link, please contact our editorial desk so we can verify and update the page.</p>
        <ul>
          <li><strong>Email:</strong> <a href="mailto:${email}">${email}</a></li>
          <li><strong>Publisher:</strong> ${publisher}</li>
          <li><strong>Editorial Office:</strong> ${location}</li>
          <li><strong>Response Time:</strong> We aim to review editorial and privacy inquiries within 3 business days.</li>
        </ul>
        <h2>Medical Questions</h2>
        <p>Our editorial team cannot provide personal medical advice, dosing recommendations, or diagnoses. Please contact a licensed physician or pharmacist for medical questions.</p>
      `,
    },
    {
      slug: 'affiliate-disclosure',
      title: 'Affiliate Disclosure',
      metaDescription: 'FTC affiliate disclosure explaining how Consumer Health Compass earns commissions through outbound product links.',
      bodyHtml: `
        <h2>FTC Material Connection Disclosure</h2>
        <p>In accordance with Federal Trade Commission (FTC) guidelines (16 CFR Part 255), Consumer Health Compass discloses that we have financial relationships with certain supplement brands and affiliate networks referenced on this website.</p>
        <h2>How Outbound Links Work</h2>
        <p>Links labeled "Check current offer" or "Check current price" route through internal redirect pages (<code>/go/&lt;product-slug&gt;/</code>) to the merchant checkout page. If you complete a purchase after clicking one of these links, ${publisher} may earn a referral commission at no additional cost to you.</p>
        <h2>No Influence Over Ratings</h2>
        <p>Affiliate compensation does not buy favorable reviews or remove listed drawbacks. Every product page displays a prominent disclosure notice before the first affiliate link.</p>
      `,
    },
    {
      slug: 'medical-disclaimer',
      title: 'Medical & FDA Disclaimer',
      metaDescription: 'Important medical and FDA compliance disclaimer for readers of Consumer Health Compass.',
      bodyHtml: `
        <h2>Informational Purpose Only</h2>
        <p>All articles, comparison tables, ingredient summaries, and checklists published on Consumer Health Compass are provided strictly for general informational and educational purposes. Nothing on this website constitutes medical advice, clinical diagnosis, or personalized treatment.</p>
        <h2>FDA Dietary Supplement Statement</h2>
        <p>Statements made about dietary supplements on this website have not been evaluated by the U.S. Food and Drug Administration (FDA). Dietary supplements reviewed or referenced here are not intended to diagnose, treat, cure, or prevent any disease.</p>
        <h2>Consult a Healthcare Professional</h2>
        <p>Always consult a licensed physician, pharmacist, or qualified healthcare provider before starting any dietary supplement, changing an existing medication, or making health decisions, especially if you are pregnant, nursing, under 18, or managing a medical condition. In a medical emergency, call your local emergency services immediately.</p>
      `,
    },
    {
      slug: 'privacy-policy',
      title: 'Privacy Policy',
      metaDescription: 'Privacy Policy describing first-party visit telemetry, campaign attribution parameters, and user privacy rights.',
      bodyHtml: `
        <h2>Overview</h2>
        <p>${publisher} operates Consumer Health Compass (<code>consumerhealthcompass.com</code>). We design this site as a fast static publication that minimizes personal data collection.</p>
        <h2>Information Processed</h2>
        <ul>
          <li><strong>Campaign Attribution Parameters:</strong> When you arrive from an advertisement or referral link, query parameters such as <code>gclid</code>, <code>gbraid</code>, <code>wbraid</code>, and <code>utm_*</code> may be stored temporarily in browser <code>sessionStorage</code> so outbound merchant links preserve campaign attribution.</li>
          <li><strong>First-Party Visit Telemetry:</strong> We load our first-party measurement script (<code>bottomfunnel.app/t.js</code>) to record non-intrusive page engagement metrics (time on page, scroll depth, outbound click counts) and guard against automated ad-click fraud.</li>
          <li><strong>Optional Analytics:</strong> Third-party analytics or advertising tags remain disabled unless configured and accepted via the cookie consent banner.</li>
        </ul>
        <h2>No Sale of Personal Data</h2>
        <p>We do not sell personal contact lists or sensitive health profiles to data brokers.</p>
        <h2>Your Rights &amp; Contact</h2>
        <p>To request information about data handling or submit a privacy request, email <a href="mailto:${email}">${email}</a>.</p>
      `,
    },
    {
      slug: 'cookie-policy',
      title: 'Cookie & Browser Storage Policy',
      metaDescription: 'Details on browser storage keys and cookie consent choices used by Consumer Health Compass.',
      bodyHtml: `
        <h2>How We Use Browser Storage</h2>
        <p>Consumer Health Compass uses lightweight browser storage instead of invasive tracking cookies.</p>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Key Name</th>
                <th>Storage Type</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>chc_cookie_consent</code></td>
                <td>localStorage</td>
                <td>Remembers whether you selected Essential Only or Accept All on the cookie banner.</td>
              </tr>
              <tr>
                <td><code>chc_attribution</code></td>
                <td>sessionStorage</td>
                <td>Temporarily holds URL campaign parameters (<code>gclid</code>, <code>gbraid</code>, <code>wbraid</code>, <code>utm_*</code>) during your visit.</td>
              </tr>
              <tr>
                <td><code>flowhub_*</code></td>
                <td>sessionStorage</td>
                <td>Holds an anonymous first-party session identifier for visit engagement and click-fraud protection.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <h2>Managing Your Preferences</h2>
        <p>You can clear browser storage or block cookies at any time using your browser settings. Choosing "Essential Only" keeps optional third-party analytics scripts disabled.</p>
      `,
    },
    {
      slug: 'terms',
      title: 'Terms of Use',
      metaDescription: 'Terms of Use governing access to Consumer Health Compass editorial content and outbound links.',
      bodyHtml: `
        <h2>Acceptance of Terms</h2>
        <p>By accessing Consumer Health Compass, you agree to these Terms of Use and acknowledge our <a href="/medical-disclaimer/">Medical Disclaimer</a> and <a href="/affiliate-disclosure/">Affiliate Disclosure</a>.</p>
        <h2>Accuracy &amp; Pricing Changes</h2>
        <p>Manufacturers frequently update supplement labels, bundle prices, shipping terms, and return policies. While we note a last-reviewed date on each product page, always verify current terms on the official merchant checkout page before purchasing.</p>
        <h2>Third-Party Websites</h2>
        <p>Outbound links direct you to third-party merchant websites governed by their own privacy policies, terms of sale, and customer support procedures. ${publisher} is not responsible for third-party fulfillment or billing.</p>
        <h2>Limitation of Liability</h2>
        <p>To the maximum extent permitted by applicable law, ${publisher} is not liable for indirect or consequential damages arising from reliance on informational content published on this site.</p>
      `,
    },
    {
      slug: '404',
      title: 'Page Not Found',
      metaDescription: 'The requested Consumer Health Compass page could not be found.',
      robotsDirective: 'noindex, follow',
      bodyHtml: `
        <p>The page you requested could not be found or has moved. You can return to the home directory or browse our active review categories below.</p>
        <div class="cta-stack">
          <a class="btn btn-primary" href="/">Back to Home</a>
          <a class="btn btn-outline" href="/reviews/">Browse Reviews</a>
          <a class="btn btn-outline" href="/categories/">Browse Categories</a>
        </div>
      `,
    },
  ];

  return defs.map((def) => ({
    slug: def.slug,
    noindex: def.slug === '404',
    html: renderLegalPage({ siteConfig, categories, ...def }),
  }));
}
