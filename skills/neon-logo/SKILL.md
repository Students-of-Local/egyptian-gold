---
name: neon-logo
description: Use when asked to design a logo, brand mark, wordmark, monogram, emblem, badge, app icon or favicon, usually as SVG files, or to explore logo directions and build a logo spec sheet. For a prompt to an image model use neon-art; for a whole web page use neon-design.
---

# Logo design with Gemini Neon

The person's request (exact name, capitalization, colors, motif, deliverable
list) wins over every default here. Copy the name and requested colors verbatim
and invent no tagline, founding year, slogan, or placeholder text.

Left alone, Neon draws fragile clipart with thin strokes, gradients, glow
filters, and `<text>` tags that collapse at 16px. A mark is identification, not
illustration: one ownable geometric idea, built as clean inline vector paths,
tested at 16px and in one color.

## 1. Ground the idea before drawing

Do not start from generic adjectives ("modern, clean, sleek").

1. **Named references:** when building a brand exploration or spec sheet, ground
   the direction in 6 to 10 established marks or visual traditions from the
   domain (guild stamps, transit pictograms, municipal seals, Swiss grids) and
   extract three concrete traits to borrow plus one category cliche to avoid.
2. **Distinct geometric concepts:** explore distinct metaphors or constructions
   rather than color swaps, then pick one direction on silhouette clarity,
   originality, and 16px readability. (If the user asks straight for final SVG
   files, state the chosen visual hook in one sentence and move directly to the
   SVGs.)

## 2. Vector craft rules

1. **Pure inline SVG geometry.** Use `<path>` and basic primitives (`<circle>`,
   `<rect>`, `<polygon>`) on an explicit `viewBox` with explicit coordinates:
   square (`0 0 64 64` or `0 0 100 100`) for standalone symbol marks and
   favicons, or a proportional wide `viewBox` (such as `2:1` to `6:1`) for
   horizontal symbol-plus-wordmark lockups (`logo.svg`, `logo-reversed.svg`).
   Zero raster `<image>`, external `href`/`url()`, or remote fonts.
2. **Flat primary mark.** Zero `<filter>`, blur, drop shadow,
   `<linearGradient>`, `<radialGradient>`, or opacity layers in the primary
   mark. Flat solid shapes force the silhouette to carry the mark
   ([Paul Rand](https://www.paulrand.design/writing/articles/1991-logos-flags-and-escutcheons.html)).
3. **No `<text>` in symbol marks.** Never embed `<text>` or `<tspan>` inside a
   symbol or favicon SVG; construct monograms or numerals as explicit `<path>`
   geometry. In a full lockup (`logo.svg` or `logo-reversed.svg`) that includes
   a wordmark, draw the name as paths or use a complete fallback font stack
   spelled exactly as given.
4. **One cohesive silhouette.** Ground the mark in one hook tied to the brand's
   name or craft, never unrelated clipart or generic UI icons (power button,
   play triangle, stock gear). Keep the primary symbol mark to 4 to 14 crisp
   paths (wordmark letter paths in a lockup are counted separately) so it holds
   character at 64px and 256px without clutter
   ([Chermayeff & Geismar & Haviv](https://www.cghnyc.com);
   [Logo Design Love](https://www.logodesignlove.com/)).
5. **Authoritative weight and open counters.** Give primary structural strokes
   12.5% to 18% of symbol `viewBox` width (at least 8 units on a 64x64 grid so
   strokes stay >= 2px at 16px). Use at most 2 or 3 deliberate stroke weights,
   keep `stroke-linecap` and `stroke-linejoin` consistent across the mark, and
   keep every internal gap at least 2x the secondary stroke width so counters
   stay open when rasterized small.
6. **Keyline balance and exact math.** Size standalone symbol marks to fill
   76% to 84% of their square `viewBox`, optically centered
   ([Material Design 3](https://m3.material.io/styles/icons/designing-icons)).
   Compute arc endpoints, symmetry axes, and requested angles mathematically
   instead of eyeballing.
7. **Dual-ground contrast and single-ink integrity.** The mark must work in one
   solid color with no color-coded overlap. In `primary` and `favicon`, avoid
   hardcoded near-black (`#111`, `#1a1a1a`, deep navy) that disappears on dark
   bars: use mid-value brand colors hitting >= 3:1 WCAG non-text contrast on
   both `#ffffff` and `#111111` (such as `#2563eb`, `#c85a32`, `#2a7b50`,
   `#4b6880`, `#d97724`), or `currentColor` paired with a dual-ground accent
   ([WCAG 2.1 SC 1.4.11](https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html)).
8. **Optical-size favicon.** Never just shrink the primary mark for 16px and
   32px. Simplify into 2 to 6 bold paths with heavier strokes (14% to 18% of
   `viewBox`) and wider counters while preserving the exact silhouette.

## 3. Deliverables

Match the exact file names the user requested. When no file list is specified,
provide each deliverable in its own fenced block labeled with its filename:

| Deliverable | Spec |
| --- | --- |
| **Primary (`logo.svg`)** | Full-color flat vector mark (with wordmark if requested), max 2 colors plus neutral, >= 3:1 contrast on light and dark grounds |
| **Reversed (`logo-reversed.svg`)** | Light-ink variant tuned for `#111111` / `#161618` dark surfaces |
| **Mono (`logo-mono.svg`)** | Single-ink solid mark (`#111111` or `currentColor`) using positive/negative space only |
| **Favicon (`mark.svg`)** | Optical-size simplified symbol for 16px and 32px (2 to 6 bold paths, wide counters) |
| **Apple touch (`apple-touch-icon.svg`)** | 180x180 full-bleed square canvas with solid brand fill and symbol centered in a 64% to 72% safe zone, no pre-baked rounded corners ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/app-icons)) |

When building an HTML spec sheet, display the marks at **16, 32, 48, 64, and
180 px** on both light and dark grounds using `mark.svg` at 16/32px, `logo.svg`
on light and `logo-reversed.svg` on dark plus `logo-mono.svg` at 48/64px, and
`apple-touch-icon.svg` at 180px.

## 4. Verify before returning

If a renderer is available, rasterize at 16, 32, 48, 64, and 180 px on light
and dark grounds and inspect the actual pixels. Otherwise audit the SVG source:

1. Valid inline SVG with explicit `viewBox` (square for standalone symbols and
   favicons, proportional wide `viewBox` for wordmark lockups), zero external
   links, zero `<filter>`, gradients, or `<text>` inside symbol marks.
2. Tight symbol path count (primary symbol 4 to 14, favicon 2 to 6; wordmark
   letter paths counted separately), consistent caps/joins, `mark.svg` and
   primary structural strokes >= 2px at 16px, and gaps >= 2x stroke width.
3. >= 3:1 contrast on both `#ffffff` and `#111111`, plus clean single-ink mono.
4. Exact brand name, spelling, and requested colors, with zero placeholders,
   emoji, or em/en dashes.
