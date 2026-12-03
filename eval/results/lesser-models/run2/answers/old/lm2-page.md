**Who and where:** Saturday-morning shoppers on their phones, deciding whether to go to Millrace Park and what they can buy there.
**Character:** dew on produce, kraft-paper bags, striped canvas.
**Signature:** a striped market pavilion drawn in inline SVG, with produce tables under its awning, in the first viewport.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Millrace Farmers Market: Saturdays 8 am to 1 pm</title>
<meta name="description" content="22 vendors sell produce, eggs, bread, honey and flowers. Saturdays 8 am to 1 pm, May through October, at the Millrace Park pavilion. We accept SNAP and EBT.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Millrace Farmers Market">
<meta property="og:title" content="Millrace Farmers Market">
<meta property="og:description" content="Produce, eggs, bread, honey and flowers. Saturdays 8 am to 1 pm, May through October.">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="Millrace Farmers Market">
<meta name="twitter:description" content="Produce, eggs, bread, honey and flowers. Saturdays 8 am to 1 pm, May through October.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%232f6b3a'/%3E%3Cpath d='M32 4 L60 30 H4 Z' fill='%23f6f1e7'/%3E%3Crect x='12' y='34' width='40' height='26' fill='%23f6f1e7'/%3E%3C/svg%3E" type="image/svg+xml">
<meta name="theme-color" content="#f6f1e7">
<style>
  :root {
    --paper: #f6f1e7;
    --ink: #1f2a1f;
    --muted: #5f6368;
    --accent: #2f6b3a;
    --accent-deep: #245330;
    --rule: #d9cfbb;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 17px;
    line-height: 1.5;
  }
  h1, h2, .wordmark {
    font-family: Charter, Georgia, "Times New Roman", serif;
    font-weight: 700;
  }
  h1 { font-size: clamp(3rem, 9vw, 4.5rem); line-height: 1.1; margin: 0 0 16px; overflow-wrap: break-word; }
  h2 { font-size: 28px; line-height: 1.2; margin: 0 0 16px; }
  p { max-width: 65ch; margin: 0; }
  .wrap { max-width: 1100px; margin: 0 auto; padding: 0 16px; }
  a:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }

  .site-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 8px 0;
  }
  .wordmark { color: var(--ink); text-decoration: none; font-size: 20px; display: inline-flex; align-items: center; min-height: 44px; }
  .site-head nav { display: flex; flex-wrap: wrap; }
  .site-head nav a {
    color: var(--ink);
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 8px;
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 4px;
    transition: color 160ms ease-out;
  }
  .site-head nav a:hover { color: var(--accent); }

  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    align-items: center;
    padding: 24px 0 40px;
  }
  .hero-copy { min-width: 0; }
  .hero p { margin-bottom: 24px; }
  .btn {
    display: inline-flex;
    align-items: center;
    min-height: 48px;
    padding: 0 24px;
    background: var(--accent);
    color: #fff;
    border-radius: 999px;
    font-weight: 600;
    text-decoration: none;
    transition: background-color 160ms ease-out;
  }
  .btn:hover { background: var(--accent-deep); }
  .hero-art { display: block; width: 100%; height: auto; max-width: 100%; }

  .facts {
    margin: 0;
    border-top: 1px solid var(--rule);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .facts div { padding: 16px 0; border-bottom: 1px solid var(--rule); min-width: 0; }
  .facts dt { font-size: 14px; color: var(--muted); }
  .facts dd { margin: 4px 0 0; font-weight: 600; font-variant-numeric: tabular-nums; }

  section.block { padding: 48px 0; border-top: 1px solid var(--rule); }
  .kinds { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); }
  .kinds li { padding: 12px 0; border-bottom: 1px solid var(--rule); }
  .steps { margin: 16px 0 0; padding-left: 24px; max-width: 65ch; }
  .steps li { padding: 4px 0 8px; }

  footer {
    padding: 32px 0;
    border-top: 1px solid var(--rule);
    color: var(--muted);
    font-size: 14px;
  }

  @media (min-width: 640px) {
    .facts { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .facts div { padding-right: 16px; border-bottom: 0; }
    .kinds { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 24px; }
  }
  @media (min-width: 860px) {
    .hero { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 48px; padding: 48px 0 56px; }
  }
  @media (prefers-reduced-motion: reduce) {
    * { transition: none !important; }
  }
</style>
</head>
<body>
<div class="wrap">

  <header class="site-head">
    <a class="wordmark" href="#top">Millrace Farmers Market</a>
    <nav aria-label="Page sections">
      <a href="#vendors">Vendors</a>
      <a href="#snap">SNAP and EBT</a>
      <a href="#visit">Find us</a>
    </nav>
  </header>

  <main id="top">
    <section class="hero">
      <div class="hero-copy">
        <h1>Fresh produce, eggs, bread, honey and flowers, every Saturday morning.</h1>
        <p>Twenty-two vendors at the pavilion in Millrace Park, 8 am to 1 pm, May through October. We accept SNAP and EBT.</p>
        <a class="btn" href="#vendors">See the vendors</a>
      </div>

      <svg class="hero-art" viewBox="0 0 480 300" role="img" aria-label="A striped market pavilion over tables of produce, eggs, bread, honey and flowers">
        <rect width="480" height="300" rx="16" fill="#e9dfc9"/>
        <rect x="56" y="110" width="10" height="160" fill="#1f2a1f"/>
        <rect x="414" y="110" width="10" height="160" fill="#1f2a1f"/>
        <path d="M30 66 L240 26 L450 66 Z" fill="#1f2a1f"/>
        <rect x="40" y="64" width="50" height="56" fill="#2f6b3a"/>
        <rect x="90" y="64" width="50" height="56" fill="#fbf8f0"/>
        <rect x="140" y="64" width="50" height="56" fill="#2f6b3a"/>
        <rect x="190" y="64" width="50" height="56" fill="#fbf8f0"/>
        <rect x="240" y="64" width="50" height="56" fill="#2f6b3a"/>
        <rect x="290" y="64" width="50" height="56" fill="#fbf8f0"/>
        <rect x="340" y="64" width="50" height="56" fill="#2f6b3a"/>
        <rect x="390" y="64" width="50" height="56" fill="#fbf8f0"/>
        <circle cx="65" cy="120" r="25" fill="#2f6b3a"/>
        <circle cx="115" cy="120" r="25" fill="#fbf8f0"/>
        <circle cx="165" cy="120" r="25" fill="#2f6b3a"/>
        <circle cx="215" cy="120" r="25" fill="#fbf8f0"/>
        <circle cx="265" cy="120" r="25" fill="#2f6b3a"/>
        <circle cx="315" cy="120" r="25" fill="#fbf8f0"/>
        <circle cx="365" cy="120" r="25" fill="#2f6b3a"/>
        <circle cx="415" cy="120" r="25" fill="#fbf8f0"/>
        <rect x="40" y="200" width="400" height="12" fill="#1f2a1f"/>
        <rect x="60" y="212" width="8" height="58" fill="#1f2a1f"/>
        <rect x="412" y="212" width="8" height="58" fill="#1f2a1f"/>
        <rect x="90" y="176" width="60" height="24" fill="#b08a55"/>
        <circle cx="100" cy="170" r="10" fill="#2f6b3a"/>
        <circle cx="120" cy="168" r="10" fill="#2f6b3a"/>
        <circle cx="140" cy="170" r="10" fill="#2f6b3a"/>
        <rect x="330" y="176" width="60" height="24" fill="#b08a55"/>
        <ellipse cx="210" cy="188" rx="28" ry="12" fill="#b08a55"/>
        <rect x="260" y="168" width="22" height="32" fill="#d89b2b"/>
        <rect x="258" y="162" width="26" height="6" fill="#1f2a1f"/>
        <line x1="360" y1="200" x2="360" y2="164" stroke="#2f6b3a" stroke-width="3"/>
        <circle cx="360" cy="158" r="8" fill="#fbf8f0"/>
        <rect x="0" y="270" width="480" height="4" fill="#1f2a1f"/>
      </svg>
    </section>

    <dl class="facts" id="visit">
      <div>
        <dt>When</dt>
        <dd>Saturdays, 8 am to 1 pm</dd>
      </div>
      <div>
        <dt>Season</dt>
        <dd>May through October</dd>
      </div>
      <div>
        <dt>Where</dt>
        <dd>Pavilion, Millrace Park</dd>
      </div>
      <div>
        <dt>Payment</dt>
        <dd>SNAP and EBT at the info tent</dd>
      </div>
    </dl>

    <section class="block" id="vendors">
      <h2>22 vendors, five kinds of goods</h2>
      <ul class="kinds">
        <li>Produce</li>
        <li>Eggs</li>
        <li>Bread</li>
        <li>Honey</li>
        <li>Flowers</li>
      </ul>
    </section>

    <section class="block" id="snap">
      <h2>Shopping with SNAP or EBT</h2>
      <p>Swap your card for market tokens at the info tent, then spend the tokens with the vendors.</p>
      <ol class="steps">
        <li>Go to the info tent.</li>
        <li>Swap your SNAP or EBT card for market tokens.</li>
        <li>Spend the tokens at the stalls.</li>
      </ol>
    </section>
  </main>

  <footer>
    Millrace Farmers Market. Saturdays, 8 am to 1 pm, May through October.
  </footer>

</div>
</body>
</html>
```

**Before you deploy:**

- **Domain:** You didn't give one, so the page has no `canonical`, `og:url`, or `og:image` tags. Add the live domain and those tags once you have it.
- **Preview image:** Link previews will show no picture until you add a 1200 by 630 PNG card (under 600 KB) and point `og:image` and `twitter:image` at it. Add `summary_large_image` to the card type at that point.
- **Icons:** The favicon is an inline SVG. For iOS, add a 180px `apple-touch-icon.png`.
- **Vendor and pavilion details:** Vendor names, the street address, and any exclusions from the token program are not on the page. Add them if you want the page to list them.
- **Headers:** The page has no scripts, and its one `<style>` block needs `style-src 'unsafe-inline'`. If you host it with a CSP, use `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`.

I checked this by reading the source against the skill's numbers, not by rendering it at 390px and 1280px, so please check the layout on a phone before you publish.
