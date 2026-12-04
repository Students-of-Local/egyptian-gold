---
name: neon-logo
description: Use when asked to design a logo, brand mark, wordmark, monogram, emblem, badge, app icon or favicon, usually as SVG files, or to explore logo directions and build a logo spec sheet. For a prompt to an image model use neon-art; for a whole web page use neon-design.
---

# Logo design with Gemini Neon

## Quick path

If you read nothing else, do these steps. The person's request (colors, files,
motif, name) wins over every default here.

1. **Brief line.** Copy the exact name, spelling and capitalization, the
   colors asked for, and the files asked for. Every file you deliver uses
   them; no invented tagline, founding year or slogan, no placeholder text.
2. **One idea** that only this business has (its craft, its name, its place),
   not the category's clip art. Say it in one sentence.
3. **Draw it as SVG paths** on a square `viewBox="0 0 64 64"`: 4 to 14 crisp
   paths for the primary mark, 2 to 6 bold shapes for `mark.svg`, nothing thinner than 8 units (2px at 16px), gaps at least twice the stroke, the
   mark filling about 80 percent of the square. No `<text>`, gradient,
   filter, `<image>` or external link in the mark.
4. **Colors that work on both grounds:** mid-value brand colors with 3:1
   contrast on `#ffffff` and on `#111111`, or `currentColor`.
5. **Files**, each in its own code block with its name on the line before:
   `logo.svg` (mark plus name, light ground), `logo-reversed.svg` (light ink
   for dark ground), `logo-mono.svg` (one solid color) and `mark.svg` (the
   symbol alone, simplified for 16px), plus the favicon and 180px Apple
   touch icon from section 3 when the brief asks for an icon set. The name is drawn as paths or set
   with a full font stack and spelled exactly as given.
6. **Check** each file: valid SVG with a viewBox, the brief line's name and
   colors present, nothing under 2px at 16px, no dashes or placeholders.

Left alone, Neon builds busy clipart marks with thin strokes, gradients, glow
filters, and embedded `<text>` tags that collapse into gray smudges at 16px.
A trademark is identification, not illustration: one clear geometric idea,
built as clean vector paths, tested at favicon size and in one color. When the
user asks for something specific (a color, motif, wordmark, or format), the
user's request wins over every default here.

## 1. Reference first (before sketching)

Before drawing any final mark, ground the work in real visual references from
the field, never in generic adjectives ("modern, clean, sleek"):

1. **6 to 10 named references:** list 6 to 10 real, established marks or design
   traditions relevant to the subject and domain (for example, historic guild
   stamps, transit pictograms, municipal seals, Swiss grid marks, or specific
   known marks in the category).
2. **Reference contact sheet:** summarize the recurring structural traits across
   those references (silhouette shape, positive/negative balance, stroke weight,
   geometry) so the visual territory is visible before you invent.
3. **3 lines on what to borrow:** write exactly three short lines naming what to
   borrow (structure, proportion, counter space) and what cliché to avoid.
4. **6 to 10 directions on a contact sheet:** sketch 6 to 10 genuinely distinct
   geometric directions (different metaphors or constructions, not minor color
   swaps) as small simplified monochrome thumbnails on a contact sheet.
5. **Pick with reasons:** choose one direction and state why it wins on
   silhouette clarity, originality, and 16px legibility.

## 2. Vector craft rules

Every rule below separates an enduring mark from fragile clipart.

1. **Inline SVG paths only.** Build marks from clean `<path>` and basic vector
   primitives (`<circle>`, `<rect>`, `<polygon>`) on a square `viewBox` (such as
   `0 0 64 64` or `0 0 100 100`) with explicit coordinates. No raster `<image>`,
   no external `href`/`url()` references, no remote fonts.
2. **Flat primary mark.** Zero `<filter>`, zero blur or drop shadow, zero
   `<linearGradient>` or `<radialGradient>`, and zero opacity tricks in the
   primary mark. Flat solid color forces the silhouette itself to carry the mark
   ([Paul Rand, "Logos, Flags, and Escutcheons"](https://www.paulrand.design/writing/articles/1991-logos-flags-and-escutcheons.html)).
3. **No `<text>` elements in final marks.** Never put `<text>` or `<tspan>`
   inside a finished logo SVG; fonts shift across machines and break at 16px. If
   a monogram or numeral belongs in the mark, construct its strokes as explicit
   `<path>` geometry.
4. **One ownable idea, cohesive silhouette.** Express one memorable visual hook
   grounded in the brand's name or craft (such as an interlocked emblem, a
   monogram fused with a domain instrument, or a bold gauge with precision
   scale ticks), never a pile of unrelated objects and never disconnected
   floating wedges. Keep `primary` to 4 to 14 crisp paths so it has real craft
   character at 64px and 256px without clipart clutter
   ([Chermayeff & Geismar & Haviv](https://www.cghnyc.com);
   [Logo Design Love](https://www.logodesignlove.com/)). Do not over-abstract
   into generic geometric scraps, and never redraw a universal UI icon (power
   button, play triangle, generic gear).
5. **Substantial visual weight, 2 or 3 stroke weights, consistent caps.** Give
   primary structural rings, arches, and beams authoritative weight (12% to 18%
   of `viewBox`, never frail wireframes), and taper pointers, stems, or blades
   with intentional craft rather than blunt stub bars. Use at most 2 or 3
   deliberate stroke weights across a mark, and keep `stroke-linecap` and
   `stroke-linejoin` consistent across the mark (all `round` for organic
   subjects or all `butt`/`miter` for architectural and instrument subjects).
6. **Minimum gap of 2x stroke width.** Keep every internal counter and gap
   between adjacent strokes or shapes at least `2x` the secondary stroke width
   (and wide enough to stay open when rasterized at 32px and 16px) so negative
   space never seals shut in stamps, etching, or small renders.
7. **Fill the keyline grid.** Size the mark to occupy 76% to 84% of the square
   `viewBox` (about 8% to 12% margin on each side), optically centered, so the
   mark carries consistent visual mass alongside other icons
   ([Material Design 3: Designing icons](https://m3.material.io/styles/icons/designing-icons)).
8. **Exact geometry.** Compute arc endpoints, symmetry axes, and angles with
   real math. If a brief calls for a specific angle, ratio, or percentage (such
   as a 90% dial arc), calculate the exact coordinates rather than eyeballing.
9. **One color, and dual-ground contrast on light and dark.** The mark must read
   cleanly in a single flat ink (`mono`) with zero overlapping color-coded
   layers. In `primary` and `favicon`, never hardcode near-black (`#111`,
   `#1a1a1a`, deep charcoal, or dark navy/forest with contrast under 3:1 on
   `#111111`), because it vanishes on dark tabs and dark dashboards. Either
   pick rich mid-value brand colors that hit at least 3:1 WCAG non-text contrast
   against BOTH `#ffffff` and `#111111` (relative luminance roughly 0.13 to
   0.23, such as `#2563eb`, `#c85a32`, `#2a7b50`, `#4b6880`, `#d97724`), or use
   `currentColor` for the neutral structural ink paired with a dual-ground
   accent ([WCAG 2.1 SC 1.4.11](https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html)).
10. **Optical-size favicon.** Never just shrink the full mark for 16px and 32px.
    Build a dedicated favicon variant with heavier structural strokes (14% to
    18% of `viewBox`), wider counters, and 2 to 6 bold paths (dropping fine
    inner ticks or secondary leaf/joinery detail from `primary` while keeping
    the exact same recognizable silhouette) using the same dual-ground contrast
    rule ([Material Design 3: Designing icons](https://m3.material.io/styles/icons/designing-icons)).

## 3. Deliverables

Unless the user asks for a narrower set, deliver four vector marks and a size
verification strip:

| Deliverable | Spec |
| --- | --- |
| **Primary** | Full-color flat vector mark on a transparent square `viewBox`, max 2 colors (plus neutral if needed), >= 3:1 contrast on its target ground |
| **Mono** | Single-ink version (`#111111` or `currentColor`) using solid shapes and negative space only; inverts cleanly to `#ffffff` on dark |
| **Favicon** | Optical-size simplified vector mark tuned for 16px and 32px (heavier strokes, wider counters, <= 6 paths) |
| **Apple touch** | 180 by 180 full-bleed square icon with a solid brand background and the mark centered inside a 64% to 72% safe zone, with no pre-baked rounded corners so iOS applies its own mask ([Apple HIG: App Icons](https://developer.apple.com/design/human-interface-guidelines/app-icons)) |

Show all deliverables on a presentation strip at **16, 32, 48, 64, and 180 px**
on both light (`#ffffff` or `#f7f5f0`) and dark (`#111111` or `#161618`)
surfaces, using the optical-size favicon for 16px and 32px, the primary/mono
marks for 48px and 64px, and the Apple touch icon for 180px. Keep the spec
sheet free of invented brand facts, placeholders, emoji, and em or en dashes.

## 4. Check before you return it

If you can render the SVGs, rasterize them at 16, 32, 48, 64, and 180 px on
light and dark backgrounds and inspect the actual pixels. If you cannot render,
audit the SVG source directly:

1. Every SVG parses cleanly with a square `viewBox` and zero external links.
2. Zero `<filter>`, `feGaussianBlur`, `<linearGradient>`, `<radialGradient>`,
   or `<text>` tags in any final mark.
3. Path count stays tight (primary 4 to 14 paths, favicon 2 to 6 paths) with
   one cohesive, recognizable silhouette and bold structural weight.
4. Stroke weights are limited to 2 or 3 values, caps and joins are consistent,
   and every gap is at least 2x stroke width.
5. The primary and favicon marks stay >= 3:1 contrast on BOTH `#ffffff` and
   `#111111` (via dual-ground mid-value colors or `currentColor`), and the mono
   mark reads in pure `#111111` on `#ffffff` and pure `#ffffff` on `#111111`.
6. The 16px favicon still reads as the same recognizable silhouette, not a solid
   blob or a faint blur.
7. The 180px Apple touch icon fills a full square canvas with generous inset
   padding and zero fake rounded-rectangle clipping.
8. Every fact, name, or number matches the brief, with zero em or en dashes.
