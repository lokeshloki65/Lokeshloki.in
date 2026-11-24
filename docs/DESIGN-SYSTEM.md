# Design System — Portfolio v2

All tokens live at the top of [`css/main.css`](../css/main.css). Pages load the minified copy `css/main.min.css`.

## Concept
**"Midnight editorial"**: deep navy canvas, large Space Grotesk display headings, Inter body text,
a single blue→violet brand gradient (kept from the v1 brand colours `#00a6ff` / `#7000ff`, tuned for WCAG AA),
mono "eyebrow" labels, a faint blueprint grid with two soft aurora glows in the hero, and calm glass surfaces
only where content sits over imagery (sticky header).

## Tokens
| Group | Tokens |
|---|---|
| Type families | `--font-display` (Space Grotesk var), `--font-sans` (Inter var), `--font-mono` (system mono) |
| Fluid type | `--step--2 … --step-5` — `clamp()` from 360 px to 1440 px viewports |
| Spacing | `--space-3xs … --space-3xl`, `--space-section` (fluid), `--gutter` (fluid) |
| Radii | `--radius-xs` 6 · `s` 10 · `m` 14 · `l` 20 · `xl` 28 · `pill` |
| Z-index | `--z-below` −1 · `base` 1 · `raised` 10 · `header` 100 · `menu` 150 · `fab` 200 · `modal` 300 · `toast` 400 · `progress` 500 |
| Motion | `--ease-out`, `--ease-in-out`, `--ease-spring`; `--dur-fast` 150 · `--dur` 250 · `--dur-slow` 500 · `--dur-reveal` 700 ms |
| Colour (per theme) | `--bg`, `--bg-soft`, `--surface`, `--surface-2`, `--surface-glass`, `--border`, `--border-strong`, `--text`, `--text-muted`, `--text-subtle`, `--accent`, `--accent-2`, `--accent-soft`, `--accent-ring`, `--success`, `--warning`, `--danger`, `--glow-1/2`, `--grid-line`, `--shadow-s/m/l/glow` |

### Contrast (WCAG 2.1)
| Pair | Dark | Light |
|---|---|---|
| `--text` on `--bg` | 15.9 : 1 | 16.8 : 1 |
| `--text-muted` on `--bg` | 8.6 : 1 | 8.1 : 1 |
| `--text-subtle` on `--bg` | 5.9 : 1 | 5.6 : 1 |
| `--accent` on `--bg` | 7.9 : 1 | 5.9 : 1 |
| white on brand gradient (`#2563eb`→`#7c3aed`) | ≥ 5.2 : 1 | ≥ 5.2 : 1 |

## Theme
* `<html data-theme="dark|light">` is set by a tiny inline script in `<head>` **before CSS paints** (no flash).
* Order of precedence: saved choice in `localStorage.theme` → `prefers-color-scheme` → dark.
* The toggle button updates `data-theme`, `localStorage.theme`, `aria-pressed` and the `theme-color` meta.

## Components (BEM)
`btn` (`--primary`, `--ghost`, `--sm`), `icon-btn`, `chip` (`--accent`, `--success`, `--warning`, `--violet`),
`card` (`__body`, `__title`, `__text`, `--interactive`), `icon-tile`, `field` (`__label`, `__input`, `__hint`, `__error`, `--invalid`),
`status` (`--success`, `--error`), `site-header`, `nav`, `mobile-menu`, `theme-toggle`, `menu-toggle`, `to-top`, `toast`,
`dialog` (native `<dialog>`), `scroll-progress`, `skip-link`, `section-head` (`eyebrow`, `section-title`, `section-lede`).

## Layout
* Mobile-first, `min-width` media queries only: `40em` (640 px), `48em` (768 px), `64em` (1024 px), `72em` (1152 px, desktop nav).
* `.container` = `min(100% - 2×gutter, 74rem)` — never wider than the viewport, so no horizontal overflow.
* Grids use `repeat(auto-fill, minmax(min(100%, X), 1fr))`.

## Motion rules
* Only `transform` and `opacity` are animated.
* `[data-reveal]` elements fade/slide in via IntersectionObserver, and are hidden **only** when JS runs and
  `prefers-reduced-motion: no-preference`.
* A global `prefers-reduced-motion: reduce` block disables all animation/transition durations.

## Icons
Inline SVG sprite `image/icons.svg` (Lucide, ISC; Font Awesome Free brands, CC BY 4.0):
`<svg class="icon" aria-hidden="true"><use href="image/icons.svg#i-github"/></svg>` (add `icon--fill` for brand glyphs).

