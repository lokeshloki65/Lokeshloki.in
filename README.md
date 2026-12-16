# Lokesh M — Developer Portfolio (v4.6)

Personal portfolio for **Lokesh M** (AI & Full-Stack Developer, Web Developer & UI/UX Developer). Built with plain static HTML, CSS, and vanilla JavaScript — zero framework runtime, zero build step required to deploy. Designed in a **Midnight × Sapphire** dual-theme system (strict **Midnight Black** dark default + **Pure White × Sapphire** light mode with View Transitions circular reveal), featuring a lazy-mounted living starfield & shooting-star sky canvas, cinema-vignetted Studio Portrait hero (`1366×768` laptop-framed), balanced Bento About with interactive process tabs, asymmetric editorial Projects with a native `<dialog>` details viewer, scroll-linked Experience timeline, pill-filtered Skills matrix, 3 × 3 Certifications lightbox gallery, full JSON-LD SEO graph, and hardened Firebase Auth in `/admin/` — achieving **100 / 100 / 100** across Accessibility, Best Practices, and SEO (**0** axe-core WCAG 2.1 AA violations, **0.000 CLS**, **193–198 KiB** transfer weight, and **91–99** unthrottled Lighthouse Performance).

- **Live site:** https://www.lokeshloki.in (Vercel: https://lokeshloki-in.vercel.app)
- **Design tokens & component guide:** [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)
- **Upgrade audit & verification report:** [AUDIT.md](AUDIT.md) · [REPORT.md](REPORT.md)

## Project Structure

```text
├── index.html          # Main portfolio (hero, bento about, achievements, timeline, skills, projects, 3x3 certs, services, contact)
├── resume.html         # Print-friendly online résumé (A4 @media print) + PDF download
├── 404.html            # Custom 404 error page (served automatically by Vercel)
├── review/index.html   # Public client review submission form → Firestore `reviews`
├── admin/index.html    # Private dashboard (visitor analytics, map, CMS, reviews, messages)
├── css/
│   ├── main.css        # Readable design system + section styles (source)
│   ├── main.min.css    # Minified production CSS loaded by pages
│   ├── pages.css       # Readable secondary-page & print styles (source)
│   └── pages.min.css   # Minified secondary-page CSS
├── js/
│   ├── main.js         # Readable core interactions (source, deferred)
│   ├── main.min.js     # Minified production JS loaded by pages
│   ├── firebase-config.js # Shared Firebase Firestore init (lazy-loaded)
│   ├── cms.js          # Live Firestore CMS + reviews renderer (lazy-loaded)
│   ├── tracking.js     # Ad-blocker-safe visitor analytics → Firestore (lazy-loaded)
│   └── review.js       # Review form handler for /review/
├── fonts/              # Self-hosted Inter & Space Grotesk variable WOFF2 fonts (SIL OFL 1.1)
├── image/
│   ├── icons.svg       # Inline SVG icon sprite (Lucide + FA Brands)
│   ├── optimized/      # Responsive AVIF / WebP / JPEG images + OG card (1200×630)
│   ├── skills/         # Self-hosted skill SVG logos
│   └── favicon/        # Favicon & PWA icons (16/32/180/192/512/maskable)
├── vercel.json         # Security (CSP, HSTS, X-Frame-Options) & static cache headers
├── robots.txt          # Crawler rules + sitemap pointer
├── sitemap.xml         # Canonical sitemap (www.lokeshloki.in)
├── site.webmanifest    # Web app manifest
└── RESUME.pdf          # Downloadable PDF résumé
```

## Running Locally

Serve the repo root with any static HTTP server (opening via `file://` will block ES modules and SVG sprites):

```bash
# Option 1: Node (no install needed)
npx serve .

# Option 2: Python 3
python -m http.server 8000
```

Then open `http://localhost:8000` (or the port printed by `serve`).

> Note: `/admin/` and live reviews/messages talk to your Firebase project (`admin--portfolio`). Visitor tracking in `js/tracking.js` runs after interaction or idle and fails silently if offline or blocked by an ad-blocker.

## Editing Content

### Option 1 — Via the Admin CMS (`/admin/`)
1. Open `/admin/` and sign in.
2. Under **Content (CMS)**:
   - **Skills / Projects / Certificates:** items added here appear live on `index.html` alongside the built-in items (`data-source="cms"`). Deleting an item removes it live.
   - **Manage Sections:** toggle visibility of **Stats**, **Timeline**, and **Certifications**.
   - **Home / About text overrides:** off by default so the curated HTML copy stays intact. Turn on **"Use CMS text for Home & About"** after verifying the saved fields to override the hero and bio text dynamically.
3. Under **Reviews** and **Messages:** moderate client reviews submitted via `/review/` and read/reply to contact form submissions.

### Option 2 — Directly in HTML / CSS / JS
- **Copy, projects, certificates, timeline:** edit `index.html` or `resume.html` directly.
- **Styles or scripts:** edit the readable source (`css/main.css`, `css/pages.css`, `js/main.js`), then re-minify before deploying:
  ```bash
  npx esbuild css/main.css --minify --outfile=css/main.min.css
  npx esbuild css/pages.css --minify --outfile=css/pages.min.css
  npx esbuild js/main.js --minify --outfile=js/main.min.js
  ```
- **Resume PDF:** replace `RESUME.pdf` at the repo root (keep the filename so all links continue working).

## Deploying to Vercel

Vercel auto-deploys static files from the connected GitHub branch:
1. Merge `upgrade/portfolio-v2` into `main` (or push the branch to get a Preview URL first).
2. Vercel reads `vercel.json` automatically for security/cache headers and serves `404.html` on unknown routes.
3. Ensure your custom domain (`www.lokeshloki.in`) is set as the primary domain in Vercel Project Settings → Domains.

