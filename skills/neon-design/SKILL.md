---
name: neon-design
description: Use when asked to design or build anything a person looks at in a browser or app, such as a web page, landing page, product site, link preview or Open Graph image, dashboard, form, app screen, slide, poster or social media graphic built in code, even a quick one-file mockup. For a logo, brand mark, or favicon use neon-logo; for a prompt to an image model use neon-art.
---

# Design with Gemini Neon

The person's request wins over every default here. Keep every rule as a clear
craft cue rather than rigid boilerplate.

## Core workflow

1. **Inventory every given fact (silently).** List all names, dates, hours,
   prices, places, limits, and rules from the request. Put every given fact to
   work on the page in accurate words. Never invent an address, phone number,
   email, price, sponsor, schedule item, or policy, and never output a bracket
   placeholder (`[Phone]`, `lorem ipsum`). If the request asks for HTML only,
   return only the requested code block; otherwise list any missing owner facts
   in a short note after the code.
2. **Set identity before layout.** Choose three concrete character words drawn
   from the subject (such as "flour dust, kraft paper, dawn oven" for a bakery,
   never "modern, clean, sleek"), pick one subject-fitted palette (tinted
   canvas, tinted ink, one deliberate accent, plus at least one rich tonal
   contrast band below the fold), and design one clean signature inline SVG
   visual for the first viewport.
3. **Answer the visitor's first questions in viewport one.** Match opening
   format to the job: dashboards and tools open directly into the workspace;
   event, storefront, and brand pages open with a clear headline, a compact
   summary strip or key-facts grid answering arrival/cost/access/action at a
   glance, one filled primary CTA, and the signature visual beside or beneath
   them (never pushing the headline off a 390px phone screen).
4. **Hit the measurable craft numbers:**
   - **Typography:** at most 2 font families total (`font-variant-numeric:
     tabular-nums` for prices, schedules, and counts instead of a 3rd monospace
     font; `button, input, select, textarea { font: inherit; }`), body 16 to
     18px, **no text under 14px anywhere** (including captions, badges, footer
     copy, and SVG text), line-height `>= 1.5` on all running text, measure
     `<= 65ch`.
   - **Spacing & radii:** 4px grid (0, 4, 8, 12, 16, 24, 32, 48, 64, 96); at
     most 3 corner radii; **one card level** (zero tinted/bordered boxes nested
     inside another card; pad an inner transparent `.container` inside tinted
     `<section>` bands).
   - **Controls & contrast:** exactly **one filled accent button** in the first
     viewport (secondary actions and nav links stay text or 1px outline; active
     tabs/chips use underline or border); every standalone `<a>` and `<button>`
     (including nav, email, and footer links) `>= 44px` tap height via
     `inline-flex; align-items: center`; contrast `>= 4.5:1` body and `>= 3:1`
     large text (`#5f6368` or darker muted gray on light). Healthy is neutral;
     use red and amber only for real trouble with a word.
5. **Build phone-first (390px) and balanced desktop (1280px).** Keep the header
   compact with `>= 16px` side padding; at 390px allow `flex-wrap: wrap` or
   limit nav to 3 short links so the header never overflows `x = 390`. Set
   `min-width: 0` on flex/grid children and `max-width: 100%` on media and SVG
   so zero elements extend past `x = 390` and nothing scrolls sideways or clips.
   Below 640px, convert comparison tables into stacked cards and group
   timetables by day/date with one clean full-width row per entry. At 1280px,
   fill sections evenly (use two-column grids or paired neighbors so no section
   leaves half its width empty) and end the page on real content.
6. **Zero slop or clutter.** No em or en dashes (U+2014 / U+2013), no emoji, no
   `ALL CAPS` eyebrow kickers, no decorative non-interactive pills, no vanity
   stat counters or generic KPI strips, no `<br><em>` headline splits, and no
   redundant overview tables repeating the same list. Informational tags
   visitors sort by (dietary marks like V/VG/GF, access notes like "14 steps,
   no lift") are real content and belong directly beside the items they qualify.
7. **Verify silently before returning.** Check semantic HTML (`<!doctype html>`,
   `<html lang="en">`, one `<h1>`, `<main>`, `<label for>`, `:focus-visible`,
   `prefers-reduced-motion`, zero external requests for self-contained HTML),
   zero dashes/emoji/placeholders, zero overflow at 390px, and accurate dates
   or "today" calculations. If you can render, inspect both 390px and 1280px
   screenshots and toggle interactive controls forward and back.

## 1. Interactive apps and speed defaults

- **Calm surface, deep capability:** on interactive apps or dashboards, keep the
  first screen calm (1 to 3 visible actions, destructive actions last in an
  overflow menu with confirmation) and disclose secondary settings cleanly. Do
  not add app chrome to static event or landing pages.
- **Fast loading on public sites:** ship HTML-first markup with inline critical
  CSS, never put render-blocking `<script src>` in `<head>` (use `defer` or
  `type="module"`), keep `fetchpriority="high"` on hero LCP images and
  `loading="lazy"` strictly below the fold.
- **Open Graph & security on shipped sites:** include page-specific `og:title`,
  `og:description`, `og:type`, `og:url`, `og:image` (`1200x630` PNG under
  300 KB with `>= 60px` safe margin, `>= 52px` headline, and `>= 32px`
  supporting text so it stays readable at ~500px in chat previews),
  `twitter:card="summary_large_image"`, and a strict `_headers` CSP
  (`default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`;
  keep scripts in external `.js` files or hash inline scripts rather than using
  `script-src 'unsafe-inline'`). Omit domain-bound URLs when the brief gave no
  domain.

## 2. Social graphics (1600x900 or 1080x1080)

- One concrete headline at least 64px (hero number 120px+ only when it is the
  headline), every word at least 28px (SVG labels included), at most 50 words,
  7:1 contrast on supporting text, 80px safe margin on all sides, two colors
  plus neutrals, zero gradients/emoji/placeholders, exact counts drawn.

*Opening-format, typography-scale, anti-clutter, and single-source-of-truth
patterns adapted from
[google-gemini/demolab](https://github.com/google-gemini/demolab)
(`gemini-frontend-design` @ `6a5e364114af`, Apache-2.0) and
[mattpocock/skills](https://github.com/mattpocock/skills) (`writing-for-agents`
@ `5da0a4333732`, MIT).*
