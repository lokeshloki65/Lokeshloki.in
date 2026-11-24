# AUDIT.md — Portfolio v1 baseline (Phase 1)

> **Scope:** every file in the local copy `Lokeshloki.in-main` (ZIP of `main`), plus the live deployment
> `https://lokeshloki-in.vercel.app`. **No code was changed in this phase.**
> **Date:** 2026-11-24 · **Tools:** Playwright 1.x (Chromium / Firefox / WebKit), Lighthouse 13, custom overflow / a11y probes.
> Analytics endpoints (Firestore, ipapi.co, GA) were **blocked during all automated runs** so tests did not pollute real visitor data.

Severity key: 🔴 critical · 🟠 high · 🟡 medium · ⚪ low

---

## 0. TL;DR

| Area | Baseline |
|---|---|
| Lighthouse **mobile** (live) | **Perf 16** · A11y 79 · Best Practices 100 · SEO 92 |
| Lighthouse **desktop** (live) | Perf 68 · A11y 79 · Best Practices 100 · SEO 92 |
| Core Web Vitals (mobile lab) | **LCP 17.0 s** · **CLS 0.343** · **TBT 2,480 ms** · FCP 3.1 s · TTI 18.3 s |
| Page weight | 3.2 MB (hero PNG alone = 1.88 MB) |
| Horizontal overflow | Present at **every phone width** (body ≈ 436 px wide on a 360 px screen), hidden by `body{overflow-x:hidden}` |
| Navigation | **Broken at 769–900 px** (landscape phones, iPad Air/Mini portrait): no hamburger and no menu |
| Security | 🔴 **Admin email + password + PIN hard-coded in public client JS**; admin falls back to dashboard even if Firebase auth fails; stored-XSS sinks in admin |
| CMS | Admin "Content (CMS)" edits are **never shown on the site** (public page doesn't load `js/cms.js`; collection paths don't match) |
| Reviews | Reviews are collected (`/review/`) but **never displayed** — the carousel markup is missing from `index.html` |

---

## 1. Repository map

### 1.1 Files

| Path | Size | Role | Status |
|---|---|---|---|
| `index.html` | 258 KB / 7,946 lines | The whole site: ~5,340 lines inline CSS (L46–5387 + 3 more `<style>` blocks inside sections), ~1,100 lines markup, ~1,400 lines inline JS (L6557–7942) | Used |
| `resume.html` | 32 KB | HTML résumé with PDF download/view toast | Used (linked from hero) |
| `review/index.html` | 15 KB | Public "Leave a review" form → Firestore `reviews` | Used (not linked from site; shared by URL) |
| `admin/index.html` | 84 KB | Admin dashboard: analytics, map, CMS, reviews, messages | Used |
| `js/firebase-config.js` | 1.5 KB | Firebase init (app, analytics, auth, firestore, storage) | Used by index, review |
| `js/tracking.js` | 8.5 KB | Visitor tracking → Firestore | **Used** (`index.html:28`) |
| `js/cms.js` | 8.5 KB | CMS listeners + contact form | **Not loaded anywhere** |
| `tracking.js` (root) | 8 KB | Older copy of `js/tracking.js` (30 s heartbeat, beacon to non-existent `/api/close-tracking`) | **Not loaded anywhere** |
| `cms.js` (root) | 3.7 KB | Older copy; imports `../../firebase/firebase-config.js` (path does not exist) | **Not loaded anywhere; would throw** |
| `css/style.css` | 22.5 KB | Old stylesheet (`header`, bouncing `.profile-img`) | **Not referenced by any page** |
| `sitemap.xml` | 0.4 KB | Lists `/`, `/projects`, `/contact` on `lokeshloki.in` | Used by crawlers — 2 of 3 URLs don't exist |
| `CNAME` | 15 B | `lokeshloki.site` | GitHub-Pages artefact; domain does not resolve; Vercel ignores it |
| `google07696b887e8b8105.html`, `google10725fbe58f87508.html` | — | Search Console verification | Keep |
| `RESUME.pdf` | 226 KB | Résumé linked from About + resume.html | Used |
| `My Resume.pdf` | 98 KB | Older résumé? | Unreferenced |
| `image/RESUME.pdf` | 48 KB | Older résumé? | Unreferenced |
| `videos/shop.mp4` | **19.5 MB** | — | **Unreferenced** |
| Missing | — | `robots.txt`, `404.html`, `vercel.json`, `manifest.webmanifest`, favicon set, `README.md`, OG image | Not present |

### 1.2 Sections in `index.html` (in DOM order)

| # | Section | Element / line | Content source |
|---|---|---|---|
| — | Scroll progress bar | `#scroll-progress-bar` L5391 | CSS/JS |
| — | Intro "LM" logo animation overlay | `#logo-animation-overlay` L5394 | JS L7596–7691 (first visit per session, ~3.2 s) |
| — | Particle background | `#particles-js` L5406 | tsParticles (CDN) |
| 1 | Navbar | `<nav>` L5408 (no `<header>`) | static |
| 2 | Hero | `#home` L5444 | static + Typed.js roles L6879 |
| 3 | About + stat boxes + counters | `#about` L5520 | static (counters: 65 / 10 / 2 / 2) |
| 4 | Achievements (3 cards + cert modal) | `#achievements` L5617 | static |
| 5 | Experience & Education timeline | `#timeline-section` L6080 | JS array `timelineData` L6584 |
| 6 | Technical Skills (filter tabs) | `#skill` L6085 | JS array `skillCategories` L6617 |
| 7 | Projects (6 featured + "View All" GitHub API) | `#projects` L6113 | JS array `featuredProjectsData` L6673 + GitHub REST |
| 8 | Certifications (6 featured) | `#certifications` L6137 | JS array `allCertificatesData` L6809 |
| 9 | All Certifications (hidden until clicked) | `#view-certifications` L6157 | same array |
| — | Certificate lightbox | `#cert-lightbox` L6163 | JS |
| 10 | Contact (info + form) | `#contact` L6201 | static; form → Firestore `messages` **and** Formspree `xnjaveww` |
| 11 | Footer | `footer.lokesh-footer` L6501 | static |
| — | Toast, scroll-top button, project modal (unused) | L6542–6555 | JS |
| ✗ | **Reviews carousel** | *missing* | JS at L7781 expects `#reviews-track` + `.reviews-swiper` (CSS exists L4187–4400) |
| ✗ | **Services** | *missing* | Data exists implicitly: review form service options + PropCare deliverables |

### 1.3 Data flow (Firebase project `admin--portfolio`)

```mermaid
flowchart LR
  V["Visitor (index.html)"] -->|"js/tracking.js: setDoc/updateDoc every 10s"| A[("analytics/visitors/list/{id}<br/>analytics/stats, analytics/pages")]
  V -->|"ipapi.co lookup (IP, city, lat/lon)"| IP["ipapi.co"]
  V -->|"contact form (inline module L7881)"| M[("messages")]
  V -->|"contact form"| F["Formspree xnjaveww"]
  R["review/index.html"] -->|addDoc| RV[("reviews")]
  RV -.->|"onSnapshot (L7792) — target #reviews-track MISSING"| V
  AD["admin/index.html"] -->|read| A & M & RV
  AD -->|"write cms/home, cms/about, cms/config"| C[("cms/*")]
  AD -->|"write top-level skills, projects, certificates"| S[("skills / projects / certificates")]
  C -.->|"js/cms.js would read — NOT LOADED"| V
  S -.->|"js/cms.js reads cms/skills etc. — WRONG PATH"| V
```

**What `js/tracking.js` sends** (per visitor, stored in Firestore): random `visitorId` (localStorage), **public IP, city, country, latitude/longitude** (from ipapi.co), OS, browser, device class, screen resolution, `firstVisit`, `lastActive`, `online` flag (heartbeat **every 10 s** while visible), per-section dwell time (`pageTimes.<sectionId>`), plus global counters `analytics/stats.totalVisitors` and `analytics/pages`. Firebase Analytics (gtag) is also initialised **without a `measurementId`** → loads `gtag/js?id=undefined` (57 KB wasted).

**How the CMS is (not) wired:**
- Admin writes `cms/home`, `cms/about`, `cms/config` and top-level collections `skills`, `projects`, `certificates`.
- `js/cms.js` would read `collection(db,"cms","skills")` etc. — an even-segment path, which Firestore rejects (`Invalid collection reference`) — and the IDs it targets (`home-title`, `home-subtitle`, `home-desc`, `about-text`, `skills-list`, `projects-grid`, `tech-stats`) **don't exist** in `index.html`.
- `index.html` never loads `js/cms.js`, so **nothing edited in admin's CMS tab ever appears on the site.** All visible content is hard-coded in `index.html` (JS arrays + markup).
- Section-visibility toggles (`cms/config`) target `#tech-stats` (doesn't exist), `#timeline-section`, `#certifications`.

**How `resume.html` works:** standalone page duplicating its own CSS; content is static HTML (different from `index.html` in several facts — see §6); floating download button intercepted to show a View/Download toast that also auto-pops after 2 s; AOS from CDN; no print styles.

### 1.4 Asset usage (54 binaries)

**Referenced (14):** `logo.png`, `aboutlokesh.png` (hero), `lokeshm2026.jpeg` (about), `lokesh1213.png` (resume), `RESUME.pdf`, 9 certificate images.

**Unreferenced (37, ≈ 40 MB total):**

| File | KB | Notes |
|---|---:|---|
| `videos/shop.mp4` | 19,496 | unused video |
| `image/vivid-blurred-colorful-wallpaper-background.jpg` | 3,820 | 6016×4016 |
| `image/1106.jpg` | 3,490 | 6132×4077 |
| `aboutlokesh11.png` | 1,751 | alt hero photo |
| `image/27269.jpg` | 1,514 | 7801×4001 |
| `image/lokeshM1.jpg`, `image/lokeshm.jpg`, `lokeshm.jpg`, `loki.jpg`, `me3.jpg`, `lokesh1213.jpg` | 925 / 628 / 211 / 276 / 495 / 87 | alt profile photos |
| `image/svhec.png`, `image/quize.png`, `image/lokesh portfolio.png`, `image/lokeshloki.site(1).png`, `image/lokeshloki.site.png`, `image/learnpro.png`, `image/WEATHER.png`, `image/xyntra.png`, `image/real time chat.png`, `image/stock analyzer.png`, `image/ssvms.JPG` | 32–768 | **project screenshots — owner's real work; could replace the Pinterest hot-links** |
| `image/tamil_meme.png`, `image/Whats certfi.jpg`, `image/WhatsApp Image 2025-03-08 …jpg`, `image/blue 4.webp`, `image/contact2.jpg` | 52–348 | misc |
| `image/certifications image/certfication kongu hackathon.jpg` | 227 | **probably the correct image for "Gen-AI with Cloud" or "Hackathon (Kongu)"** — see §6 |
| `image/certifications image/new_cert_.jpg` | 119 | **byte-identical duplicate** of `new_cert_3.jpg` |
| social icons (`github.png`, `insta.jpg`, `gmail1.jpg`, `linkedin1.webp`, `whatsapp.png`, `x-logo.webp`, `html5.jpg`, `css 8.jpeg`, `java 3.png`, `py1.jpg`, `mysql11.png`) | 1–32 | superseded by Font Awesome |
| `My Resume.pdf`, `image/RESUME.pdf` | 98 / 48 | older résumés? |

Project cards hot-link **6 images from `i.pinimg.com`** (Pinterest) — fragile, slow third-party origin, unknown licence.

---

## 2. Bug list (layout / functional)

Viewports tested (Chromium, plus Firefox/WebKit smoke at 360 & 1440): 320×640, 360×740, 375×667, 390×844, 412×915, 768×1024, 820×1180, 1024×768, 1280×800, 1366×768, 1440×900, 1920×1080, 2560×1440, 844×390 (landscape phone).
Raw data: `report_chromium.json`, screenshots and section shots kept in the agent scratch folder (available on request).

| # | Sev | Bug | Where (file:line) | Viewports |
|---|---|---|---|---|
| B1 | 🔴 | **No navigation at 769–900 px.** `@media (max-width:900px)` shows `.nav-toggle` and collapses `.menu` to `max-height:0`, but a later unconditional `.nav-toggle{display:none}` overrides it until the 768 px query. Result: menu is a 1 px strip and no hamburger. | `index.html:527-556` vs `index.html:3876-3878`, `3949-3983` | 820×1180, 844×390, any 769–900 |
| B2 | 🔴 | **Horizontal overflow masked by `overflow-x:hidden`** on `body` (twice). Real document width ≈ 432–439 px on 320–390 screens (all 3 engines). Offenders: hero orbit rings (`.orbit-ring.ring-3` 644 px wide at 390), `.profile-glow-ring-2`, `.stat-item` grid (fixed 200 px items, L-45…R365), `.ach-glow-ring` (200 px decorative, R433), inline 400 px blur blobs in `#skill` and `#contact`, `.contact-card-info/.contact-card-form` (340 px in 320 viewport). Causes sideways "wobble" on iOS, broken `position:sticky`, and clipped content. | `index.html:111-115, 367-370, 1105, 1127-1130, 1785, 5771, 6088-6091, 6204-6207` | all ≤ 820; ring-3 also at 1440 (R1464) |
| B3 | 🔴 | **Project links invisible on touch & keyboard.** "Live View / View on GitHub" exist only in `.overlay`, shown on `:hover`. No `:focus-within`; on phones there is no visible link at all. | `index.html:2537`, JS `7175-7179` | all touch devices; keyboard everywhere |
| B4 | 🔴 | **Reviews never render**: module script looks for `#reviews-track`, `.reviews-swiper`, `.clients-completed-badge` which don't exist in markup. Reviews submitted at `/review/` disappear into Firestore. | `index.html:7786-7880` | all |
| B5 | 🟠 | **Hero text clipped at 320 px**: typed-role pill overflows ("And I'm a Aspiring Full Stack d…"), right orbit icon cut off; name/CTAs pushed below the fold on all phones (photo first, 520 px orbit container). | `index.html:895, 1127-1135, 3901-3914` | 320–412, landscape |
| B6 | 🟠 | **CLS 0.24–0.45 on phones** (target < 0.1). Main culprits: `.orbit-ring.ring-3` resizing/animating geometry (0.248), `.typed-text-wrapper` width changing while typing, unsized images (43 `<img>` without width/height), AOS/intro overlay. | `index.html:1127+, 895, 5492, 5528` | 320–412 (0.24–0.45), 768/820 (0.03–0.04) |
| B7 | 🟠 | **Hamburger is a `<div>`**: not focusable (tabindex −1), no `aria-expanded`/`aria-controls`/label, Esc doesn't close, no focus trap, page still scrolls behind open menu. | `index.html:5436-5440`, JS `6973-6982` | ≤ 768 |
| B8 | 🟠 | **Theme**: ignores `prefers-color-scheme`; theme class applied on `DOMContentLoaded` → flash of dark theme for light-mode users; toggle is a hidden checkbox with icon-only label (no accessible name). | `index.html:5429-5435`, JS `6984-6993` | all |
| B9 | 🟠 | **Intro overlay blocks content ~3.2 s** on first visit (LCP delay); forces `scrollTo(0,0)` (breaks deep links like `/#contact`); hard 4 s safety net. | `index.html:5394-5403`, JS `7596-7691` | all |
| B10 | 🟠 | **Skills grid has no side padding** (cards touch both screen edges at 360/768) and long names are truncated with ellipsis: "LLMs (Larg…", "Prompt En…", "GCP (Goog…". At 768 the grid is left-aligned leaving the right side empty. | `index.html:2045, 2199-2235`; JS `7105-7122` | 320–820 |
| B11 | 🟡 | AOS is force-disabled with `!important` at ≤ 992 px while still being loaded and initialised (wasted 412 ms script on mobile). | `index.html:3884-3889` | ≤ 992 |
| B12 | 🟡 | Active-link highlighting runs on every `scroll` event with layout reads (`offsetTop/offsetHeight`) — forced reflow; `window.onscroll` also overwritten for scroll-top button. | JS `6960-6970`, `6998` | all |
| B13 | 🟡 | Two different `showToast` functions are declared globally; the later one (L7696) silently replaces the first (L6941). | JS `6941`, `7696` | all |
| B14 | 🟡 | Certificate cards are `div onclick` — not keyboard reachable; lightbox has no focus management, no Esc/arrow keys, no `role="dialog"`. Same for `#achCertModal`. | JS `7192`, `7236`; `index.html:5732-5739, 6163-6199` | all |
| B15 | 🟡 | "View All Projects/Certificates" are `<a href="javascript:void(0)">` (non-crawlable, wrong semantics). GitHub API fallback has no rate-limit handling beyond a message. | `index.html:6131, 6152` | all |
| B16 | 🟡 | Contact form labels are not associated (`<label>` without `for`, floating-label pattern), uses blocking `alert`-style toasts, no honeypot, no inline validation, success shown even if only one of Firebase/Formspree succeeded. | `index.html:6256-6276`, JS `7881-7941` | all |
| B17 | 🟡 | **Anti-user scripts**: right-click, F12, Ctrl+U/S/**P (print)**/**A (select all)**, drag, and PrintScreen are blocked; PrintScreen clears the clipboard and blanks the page for 100 ms. Harms accessibility (screen-reader/selection users), breaks print, and provides zero real protection. Admin page additionally wipes itself when window size suggests DevTools (also triggers on docked sidebars/zoom). | `index.html:7692-7780`; `admin/index.html:2388-2419` | all |
| B18 | 🟡 | Sticky-nav offset: `scroll-padding-top:90px` but nav height differs per breakpoint; section titles land partly under the header on some anchors. | `index.html:88-89` | phones |
| B19 | ⚪ | Swiper loaded from **unversioned** `unpkg.com/swiper` (currently resolves to v14) — any major release can break the site without a code change. | `index.html:43, 6580` | all |
| B20 | ⚪ | Typed.js string grammar: "And I'm a **Aspiring** …" (should be "an"). | JS `6879` + markup `5451` | all |
| B21 | ⚪ | Empty `<p class="skills-section-desc">` and unused `#projectModal`, `showAllSkills()` (references non-existent `#view-skills`), `initTiltEffect` 1 s `setTimeout` race, `skillData` badge array unused. | `index.html:6101-6104, 6547-6555`; JS `7310-7329`, `6856` | — |
| B22 | ⚪ | Heading order broken: `h3 "Hello,"` precedes the `h1`; `h4` stat boxes inside About before any `h3`; counters use `h3`; footer uses `h2/h3` out of order; empty `h2#modalTitle`. | `index.html:5446, 5558-5580, 5595-5610, 6504-6530` | — |
| B23 | ⚪ | `resume.html`: floating actions overlap the auto-popup toast area on small phones (toast `bottom:10.5rem` sized for 2 buttons); no `@media print`; heading gradient uses `-webkit-text-fill-color` without fallback colour. | `resume.html:325-356, 378-539` | ≤ 390, print |
| B24 | ⚪ | `review/index.html`: labels not associated with inputs (no `for`), star radios `display:none` (not keyboard-operable), `alert()` validation. | `review/index.html:207-209, 361-391` | all |
| B25 | ⚪ | Admin: Messages tab references `#msg-count` (doesn't exist → TypeError on first snapshot); map reads `v.loc.lat` but tracker stores `lat/lon` at top level (map is always empty); `renderVisitorTable` search is a stub; `overview-total-count`, `avg-duration`, `date-label` IDs absent. | `admin/index.html:2158, 1673, 1784-1811, 1479, 1892` | — |

**Console (with analytics blocked, i.e. ad-blocker simulation):** `Failed to fetch IP info` warning, Firebase Analytics `TypeError: Failed to fetch`, repeated Firestore `WebChannelConnection … transport errored` warnings, and the heartbeat keeps retrying every 10 s. → `tracking.js` is **not ad-blocker-safe**. No uncaught page errors in any engine. No 404s for local assets.

**Verified as NOT bugs:** About-image 3D reveal and stat counters work in Chromium, Firefox and WebKit at 360 & 1440 (blank captures in element screenshots were timing artefacts).

---

## 3. Performance

| Issue | Evidence | Impact |
|---|---|---|
| Hero LCP image `aboutlokesh.png` **1.88 MB PNG** (1086×1317) displayed at 200–300 px | Lighthouse image-delivery: 2,197 KB savings | LCP 17 s mobile |
| LCP "element render delay" 1.2 s from intro overlay + AOS `zoom-in` on hero | LCP breakdown | |
| Render-blocking CSS: Google Fonts (6 Poppins weights), Font Awesome all.min.css (whole icon set, ~100 KB+ fonts), AOS css, Swiper css | Lighthouse render-blocking insight ≈ 1,050 ms | FCP 3.1 s |
| Blocking JS at end of body: tsParticles (**3.26 s main-thread**), AOS, Typed, Swiper — none `defer` | bootup-time | TBT 2,480 ms |
| Firebase: analytics + auth + firestore + storage all loaded on the public page (auth/storage unused there); gtag with `id=undefined` | unused-JS 209 KB | |
| `js/tracking.js` loaded in `<head>` as module and starts IP lookup + Firestore writes immediately; 10 s heartbeat writes forever | — | battery/network, Firestore cost |
| 258 KB HTML with ~5,300 lines of inline CSS, ~95 `!important`, 38 `body.light-mode` overrides, 4 separate `#home{}` blocks, 4 `<style>` blocks | unminified-css/js, unused-css 33 KB | parse cost, maintainability |
| No `width/height` on 43 images; no `srcset`; no WebP/AVIF; only 2 `loading="lazy"` groups | unsized-images | CLS |
| 6 Pinterest-hosted project images (third-party origin, 736 px JPEGs) | — | extra DNS/TLS |
| `font-display` insight: icon font blocks text 440 ms | font-display-insight | |
| Cache headers: `Cache-Control: public, max-age=0, must-revalidate` on everything (no `vercel.json`) | live headers | repeat-visit cost (80 KB) |
| 19.5 MB unused MP4 + ~20 MB unused images deployed | §1.4 | deploy size |

---

## 4. SEO gaps

- **Canonical points to a redirect**: `<link rel=canonical href="https://lokeshloki.in/">`, but `lokeshloki.in` 308-redirects to **`https://www.lokeshloki.in/`**. OG URL, sitemap and JSON-LD (none) all use the non-www host.
- `CNAME` contains `lokeshloki.site` (does not resolve) — conflicting domain signal (harmless on Vercel, but confusing).
- `sitemap.xml` lists `/projects` and `/contact` (no such pages → 404s/redirects); `lastmod` 2025-01-01; `resume.html` missing.
- No `robots.txt` in repo (Cloudflare serves a managed one with content-signals only — no `Sitemap:` line).
- OG/Twitter image is `logo.png` (195×200) — needs a 1200×630 card; no `twitter:card`, `og:site_name`, `og:locale`; `og:title` differs from `<title>`.
- No JSON-LD `Person` schema; `meta name="keywords"` (ignored by Google).
- No `<main>`/`<header>` landmarks; heading order issues (B22); 2 non-crawlable `javascript:` anchors.
- `resume.html` / `review/` have no description/OG/canonical; `admin/` is not `noindex`.
- Favicon is a single 195×200 PNG; no apple-touch-icon, no manifest, no `theme-color`.

## 5. Accessibility gaps (Lighthouse A11y 79)

- `link-name` ×14: icon-only social links (hero ×5, contact dock ×4, footer ×5) have no accessible name.
- `label` ×3: contact inputs not programmatically labelled.
- `color-contrast` ×4: `.ach-tag.org` purple chips and `.ach-link-li` LinkedIn buttons; light-mode gradient name text (cyan on white) also borderline.
- `aria-required-children`: skills `role="tablist"` without `role="tab"` children / `aria-selected`.
- `landmark-one-main`: no `<main>`; no skip-to-content link.
- Keyboard: hamburger, certificate cards, achievement certificate preview, lightbox close/prev/next (`<span onclick>`) are not operable; project links hidden until hover (B3); modals don't trap/restore focus.
- `prefers-reduced-motion` only partially respected (orbit, particles, typed text, intro overlay, AOS still run).
- Blocking select-all / right-click / print (B17).
- `review/`: star rating not keyboard-operable; `admin/`: 5 `h1`s, icon-only buttons unlabeled.

---

## 6. Content inconsistencies (owner must decide — I will NOT change facts)

| # | Fact | `index.html` | Elsewhere |
|---|---|---|---|
| C1 | Phone number | +91 80728 94184 (contact, footer, WhatsApp) | `resume.html:558` → **9655865777** |
| C2 | HSC score | "scoring 90%" (timeline L6612) | `resume.html:719` → **62/100** |
| C3 | NIT/TCS internship dates | "MAY 2026 – Present" (L6587); About says "I've worked as" (past) | `resume.html:606` → May 2026 – June 2026 |
| C4 | CodeTech internship dates | "June 2025 – July 2025" (L6602) | `resume.html:618` → June–Aug 2025; certificate image says 20 Jun–20 Jul 2025 |
| C5 | FutureAI hackathon size | About text "350+ participants" | About stat box "450+ Teams" (L5579); resume "350+ participants, 20+ judges" |
| C6 | Year of study | About: "Final-year B.Tech student" | Timeline: "Currently in pre-final year" (L6598) |
| C7 | Role title | Nav: "AI Engineer"; About label: "AI & Full-Stack Developer"; Typed: "AI & Data Science Student", "Aspiring Web Developer" | resume: "AI & Data Science Student" |
| C8 | Certificates | "Ideathon 2026 (NIT Trichy)" listed **twice** (L6810 & L6820); "Gen-AI with Cloud" reuses the Kongu **Hackathon** image (L6819); unused `certfication kongu hackathon.jpg` likely belongs to one of them; "Oracle – AI Agent Studio" image shows "Oracle Certified **Foundations Associate**" | resume lists "AI Association Foundation" + "AI Agent Studio" |
| C9 | Certificate "verification" | Cards show "VERIFIED", "SECURE ID: LM-xxxx", "ACTIVE", lightbox "SECURE ENCRYPTED VIEW" — the IDs are a hash of the title, not real credential IDs, and there are **no verify links** | Looks like fabricated verification → recommend removing or replacing with real credential URLs |
| C10 | "Clients Served" stat | Hard-coded 2, then **overwritten with the number of reviews** in Firestore | — |
| C11 | SV Academy project | Description: admissions / gallery / notices portal; link → `quiz.lokeshloki.in` | resume: "SV Academy (Quiz)… assessments, leaderboards" |
| C12 | Résumé file | `RESUME.pdf` (used) vs `My Resume.pdf`, `image/RESUME.pdf` (unused) | Which one is current? |

---

## 7. Security notes

| # | Sev | Finding | Location |
|---|---|---|---|
| S1 | 🔴 | **Admin credentials hard-coded in public JS**: email `lokesh152005@gmail.com` + password, compared client-side. Anyone can read them at `/admin/` (view-source) and in the public GitHub repo. **If this password is used for the Google account or anything else, change it immediately.** | `admin/index.html:1406` |
| S2 | 🔴 | **Auth bypass**: if `signInWithEmailAndPassword` fails, the code calls `showDashboard()` anyway. Dashboard data access then depends entirely on Firestore rules. | `admin/index.html:1410-1415` |
| S3 | 🔴 | **4-digit PIN hard-coded** (`SECRET_PIN`) — client-side only, trivially bypassed. | `admin/index.html:1321` |
| S4 | 🟠 | **Firestore rules unknown / likely permissive**: public pages write `analytics/*`, `messages`, `reviews` unauthenticated; admin reads the same collections. If rules allow public reads, **anyone can download all contact messages (names, emails) and visitor IPs/geo**. Rules must be verified in the Firebase console (not in repo). | Firebase project `admin--portfolio` |
| S5 | 🟠 | **Stored XSS sinks**: admin renders `msg.name/email/message`, review `name/text/service`, visitor `city/country/browser` via `innerHTML` and inline `onclick="openReply('${msg.email}'…)"`. A malicious message or review can execute JS **in the admin session**. Public site review rendering (L7814-7831) and GitHub repo descriptions (L6785-6802) also use `innerHTML`. | `admin/index.html:1579-1604, 2133-2145, 2276-2293`; `index.html:7814-7831, 6785-6802` |
| S6 | 🟠 | Reviews are **auto-published, unmoderated** (no approval flag) and anyone can spam `reviews`/`messages`; no honeypot / rate limit / App Check. | `review/index.html:442`, `index.html:7902` |
| S7 | 🟡 | **Privacy**: visitor IP + city + lat/lon stored indefinitely with no notice/consent; ipapi.co called on every visit (free tier ≈ 1k/day). Consider a privacy note and coarser data (country only). | `js/tracking.js:68-110` |
| S8 | 🟡 | Firebase web `apiKey` is in client code — **this is normal and not a secret** for Firebase, provided rules (S4) and API-key restrictions (HTTP referrer) are configured. Firebase config is duplicated inline in admin. | `js/firebase-config.js:10-17`, `admin/index.html:1275-1282` |
| S9 | 🟡 | No security headers except HSTS: no CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`/`frame-ancestors`, `Permissions-Policy`. | live response headers |
| S10 | 🟡 | 22 `target="_blank"` links at runtime (18 in markup + JS-generated cards) without `rel="noopener noreferrer"`. | `index.html` (hero, achievements, contact, footer, JS cards) |
| S11 | ⚪ | Third-party CDN scripts without SRI (except Leaflet); unversioned Swiper (B19). | `index.html:37-43, 6557-6580` |
| S12 | ⚪ | "Anti-DevTools" scripts are security theatre (B17) — they don't protect anything and hurt users. | — |

---

## 8. Environment notes & blockers for later phases

1. **This folder is not a git repository** (extracted ZIP). Phase 2 requires branch `upgrade/portfolio-v2` — needs a decision (see summary).
2. **No full ffmpeg available** on this machine (Playwright's bundled ffmpeg is recording-only). The only video (`videos/shop.mp4`) is unused, so compression may be unnecessary.
3. Image conversion is possible with Python Pillow 10.4: **WebP supported, AVIF not** (needs the `pillow-avif-plugin` package or `sharp` via npm — will install into the scratch tooling folder, not the project).
4. I cannot see Firestore security rules or Firebase Auth users; S2/S4 fixes need console access by the owner.
5. Lighthouse baseline was run against the **live** site; Phase 5 "after" scores will be run against a local production build *and* a Vercel preview if available, with identical settings.
