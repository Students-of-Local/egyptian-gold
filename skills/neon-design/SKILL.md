---
name: neon-design
description: Use when asked to design or build anything a person looks at, such as a web page, landing page, product site, dashboard, form, app screen, slide, poster or social media graphic, even a quick one-file mockup.
---

# Design with Gemini Neon

Neon's layouts are tidy and its hierarchy is sound. Left alone it loses on two
fronts: details a careful designer catches (dashes, nested boxes, tiny controls)
and identity (pages that are correct but could belong to any business). This
skill fixes both with numbers you can check.

## 1. Identity first (before layout)

Write three lines in your answer before the code:

- **Who and where:** the visitor, their device, and the one action they came to
  take.
- **Character:** three concrete words drawn from the subject, such as "flour
  dust, kraft paper, early morning" for a bakery, never "modern, clean, sleek".
- **Signature:** one visual idea a visitor would remember, built from the
  subject: a hand-drawn loaf in inline SVG, a stamped pickup ticket, a chalkboard
  price list. It appears in the first viewport.

Then pick from the character, not from habit:

- **Opening format:** match the first screen to the job. Dashboards, news front
  pages, docs, directories, and utility tools open directly into live content
  or workspace with zero marketing hero banner. When a page earns a hero
  (brands, storefronts, events, portfolios), skip the generic 50/50 split with
  a bottom stat row: let a full-width headline or visual command the viewport,
  with at most 25 words of supporting copy and one primary action.
- **Type:** at most 2 font families (use `font-variant-numeric: tabular-nums`
  instead of adding a 3rd monospace font for prices or counts unless building a
  code or terminal tool). Lock at most 3 font sizes across the body below the
  hero (differentiate subheadings and labels by weight and color), keep all
  body paragraphs and bullet lists at the same size (`<= 65ch` wide), use
  sentence case for UI labels, and set display headings at 48 to 72px (or
  larger on hero-led pages) with body 17 to 18px.
- **Color:** explore beyond default beige/terracotta or dark-slate/neon-purple
  unless the brief calls for them. Use a background that is not pure white, one
  ink color, and one deliberate accent used for the main action and almost
  nothing else.
- **Imagery:** hero-led pages have a real visual in the first viewport. With no
  photos available, draw it: inline SVG illustration, shapes and texture in
  CSS, or a product drawn as simple geometry. A text-only hero is a failure.
- **Brand mark:** when a page needs a logo, monogram, or favicon, follow
  `neon-logo`: flat inline SVG paths only, zero `<text>` or filters, one clear
  idea that still reads at 16px and in one color.

## 2. Detail rules

1. **No em or en dashes in visible text.** Use a colon, a comma, a middle dot
   or two sentences. Ranges: "2 to 5".
2. **One card level.** A card is any box with 8px or more padding and a border
   or background unlike its parent. Never put a tinted or bordered box inside
   one; group with space, a 1px rule or a heading.
3. **One filled button in the first viewport.** Selected tabs and filter chips
   use an underline, bold text or a 1px border, not the accent fill.
4. **Controls at least 24 by 24px; the main action at least 44px tall** on
   phone. Pad small links and icon buttons with
   `min-height:44px; display:inline-flex; align-items:center`.
5. **Line height 1.5** on running text, captions included. Tighten headings
   only. **No text under 13px**, eyebrow labels and footnotes included; body
   text 16px or more on phone.
6. **4px grid** for every margin, padding and gap: 4, 8, 12, 16, 24, 32, 48,
   64, 96.
7. **Three radii at most.** Cards 8 to 12px, pills 999px.
8. **Contrast** 4.5:1 for body text, 3:1 for large text. Muted gray on white:
   `#5f6368` or darker.
9. **Healthy is neutral.** Red and amber only for trouble, always with a word.
10. **Everything fits at 390px, with nothing cut off.** Set `min-width:0` on
    grid and flex children and `max-width:100%` on images and SVG. A table the
    visitor must read never hides behind a sideways scroller on a phone: below
    640px, turn a comparison table into one stacked card per plan (each card
    lists every row), and a before-and-after table into one card per row. Tabs
    wrap onto a second line rather than scroll. A decorative element must
    never widen the page: `overflow:hidden` on its section.
11. **No emoji** as icons or decoration. Draw a simple SVG icon or use none.
12. **Real content, no invented facts.** Write the copy a real business would
    show, never lorem ipsum or "Feature one". Use only the names, handles,
    addresses, dates and times the user gave. Where the design needs one they
    didn't give, leave it out and write the section so it reads finished
    without it; then list, after the code, what the owner should add. A page
    never shows a bracketed placeholder. Put the facts they did give to work:
    hours become a today's-hours line or an open-now badge, a price becomes a
    plan card, a rule becomes a step.
13. **Zero decorative UI clutter.** Start sections directly with `<h1>` or
    `<h2>`: no pre-heading eyebrow kickers, no decorative non-interactive pills
    or category chips above headings or inside cards, no decorative `01`/`02`
    heading prefixes, and no fake `"LIVE"` or `"SCROLL"` cues. Use non-button
    controls (tabs, segmented toggles, radios, `<select>`) for mode or filter
    choices instead of clusters of bordered buttons.
14. **Benefit-led headings and calibrated motion.** Lead headings with what
    helps the visitor rather than raw specs, and keep headlines whole without
    `<br><em>` italic splits. Keep transitions explicit and brisk (140 to
    240ms ease-out, never `transition: all`), avoid idle bobbing loops, and
    honor `prefers-reduced-motion`. Sustain visual craft below the fold instead
    of dropping into generic three-column card rows after screen one.

## 3. Social graphics (1600 by 900 or 1080 by 1080)

Read at thumb size in a feed.

- One claim as the headline, at least 64px, saying what the news means in
  words a scroller feels ("more than tripled"), not a label ("Our club grew").
  One number, if any, at least 120px.
- Match the energy to the news. A celebration needs one bold move a thumb
  stops for: a saturated color field, a big jump in scale, strong contrast.
  Calm and quiet suits a page, not a feed.
- Every word at least 28px, labels inside SVG included. 40 words at most on
  the whole image.
- 80px safe margin on every side. Nothing crosses the edge.
- Two colors plus neutrals. No emoji, no stock icons.
- If it shows a count (12 people, 40 seats), draw that exact count, and label
  it with what the request names (students, not laptops). Add no fact the
  request did not give.
- Every shape carries the message. No ornament a viewer has to puzzle over
  (punch holes, stray circles, fake UI chrome), and no empty band inside a
  panel taller than one row of its content: size the panel to what it holds.
- Source or account line at the bottom, 28px, muted, only when you know it.
  A finished image never shows a bracket placeholder ("[Library name]"): write
  a line that needs no unknown detail, or leave it out.

## 4. Check before you return it

If you can render the page, screenshot it at 390 and 1280 wide and look. If you
can't, check the source:

1. Search for em dashes (U+2014), en dashes (U+2013) and emoji: none in
   visible text.
2. The first viewport has a picture and the signature idea.
3. No bordered or tinted box sits inside another.
4. One filled button above the fold.
5. Every `a`, `button`, `summary` and input is at least 24px both ways.
6. `body { line-height: 1.5 }` is set; spacing values sit on the 4px grid.
7. Nothing is wider than the viewport at 390px: check fixed widths, large
   `left`/`right` offsets and wide SVGs.
8. Every count, price and date agrees everywhere it appears.
9. At 390px no text is cut off inside a scroller or a clipped box, and every
   plan or column of a table can be read without scrolling sideways.
10. No text under 13px at either width, table headers and fine print
    included.

*Note: Opening-format, typography-scale, anti-clutter, and motion patterns
incorporate ideas adapted from [google-gemini/demolab](https://github.com/google-gemini/demolab)
(`gemini-frontend-design`, Apache License 2.0).*
