**Who and where:** A shopper on a phone on Saturday morning, deciding whether to go and how to pay with SNAP or EBT. They need the hours and the info tent first.

**Character:** Dirt-road morning, striped awnings, paper receipts.

**Signature:** A scalloped market awning drawn in inline SVG, above the first headline.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Millrace Farmers Market: Saturdays 8 am to 1 pm</title>
<meta name="description" content="Produce, eggs, bread, honey and flowers from 22 vendors. Saturdays 8 am to 1 pm, May through October, at the pavilion in Millrace Park. SNAP and EBT accepted at the info tent.">
<meta name="theme-color" content="#2f6b3f">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Millrace Farmers Market">
<meta property="og:title" content="Millrace Farmers Market: Saturdays 8 am to 1 pm">
<meta property="og:description" content="Produce, eggs, bread, honey and flowers from 22 vendors. SNAP and EBT accepted at the info tent.">
<meta property="og:image:alt" content="Striped market awning over a basket of produce">
<meta name="twitter:card" content="summary">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%232f6b3f'/%3E%3Ccircle cx='32' cy='32' r='22' fill='%23d9a441'/%3E%3C/svg%3E" type="image/svg+xml">
<style>
  :root {
    --bg: #f7f3ea;
    --ink: #1d2a22;
    --muted: #4f5b53;
    --accent: #2f6b3f;
    --ochre: #d9a441;
    --line: #d9d2c3;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 17px;
    line-height: 1.5;
    color: var(--ink);
    background: var(--bg);
  }
  .wrap {
    max-width: 640px;
    margin: 0 auto;
    padding: 0 24px;
    min-width: 0;
  }
  img, svg { max-width: 100%; height: auto; }
  header.wrap { padding-top: 24px; }
  .brand {
    margin: 0;
    font-weight: 700;
    font-size: 17px;
  }
  .hero { padding-top: 16px; padding-bottom: 32px; }
  .awning { display: block; width: 100%; max-width: 320px; margin: 0 0 24px; }
  h1 {
    font-size: clamp(3rem, 10vw, 4.5rem);
    line-height: 1.1;
    margin: 0 0 24px;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  h2 {
    font-size: 24px;
    line-height: 1.3;
    margin: 0 0 16px;
  }
  .hours { margin: 0 0 16px; }
  .pill {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    margin: 0 0 16px;
    padding: 4px 12px;
    border: 1px solid var(--ink);
    border-radius: 999px;
    font-weight: 600;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }
  .muted { color: var(--muted); }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 12px 20px;
    border-radius: 8px;
    background: var(--accent);
    color: #fff;
    font-weight: 600;
    text-decoration: none;
  }
  section.block {
    padding: 32px 0;
    border-top: 1px solid var(--line);
  }
  .goods {
    list-style: none;
    margin: 0 0 16px;
    padding: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .goods li {
    min-width: 0;
    padding: 12px;
    border: 1px solid var(--line);
    border-radius: 8px;
    font-weight: 600;
  }
  .steps { margin: 0; padding-left: 24px; }
  .steps li { margin-bottom: 8px; min-width: 0; }
  footer.wrap {
    padding-top: 24px;
    padding-bottom: 48px;
    border-top: 1px solid var(--line);
    font-size: 15px;
    color: var(--muted);
  }
  a { color: var(--accent); }
  a.btn, a.btn:visited { color: #fff; }
  @media (prefers-reduced-motion: reduce) {
    * { transition: none !important; animation: none !important; }
  }
</style>
</head>
<body>

<header class="wrap">
  <p class="brand">Millrace Farmers Market</p>
</header>

<main>
  <section class="hero wrap">
    <svg class="awning" viewBox="0 0 320 120" role="img" aria-label="Striped market awning over a basket of produce">
      <rect x="0" y="18" width="320" height="14" fill="#1d2a22"/>
      <path d="M0 30H64V70A32 22 0 0 1 0 70Z" fill="#2f6b3f"/>
      <path d="M64 30H128V70A32 22 0 0 1 64 70Z" fill="#d9a441"/>
      <path d="M128 30H192V70A32 22 0 0 1 128 70Z" fill="#2f6b3f"/>
      <path d="M192 30H256V70A32 22 0 0 1 192 70Z" fill="#d9a441"/>
      <path d="M256 30H320V70A32 22 0 0 1 256 70Z" fill="#2f6b3f"/>
      <circle cx="80" cy="108" r="10" fill="#d9a441"/>
      <circle cx="104" cy="106" r="10" fill="#2f6b3f"/>
      <circle cx="128" cy="108" r="10" fill="#d9a441"/>
      <circle cx="192" cy="108" r="10" fill="#2f6b3f"/>
      <circle cx="216" cy="106" r="10" fill="#d9a441"/>
    </svg>

    <h1>Produce, eggs, bread, honey and flowers from 22 vendors.</h1>

    <p class="hours"><strong>Saturdays, 8 am to 1 pm</strong><br>May through October</p>
    <p class="pill" id="status" aria-live="polite">Saturdays 8 am to 1 pm</p>
    <p class="muted">At the pavilion in Millrace Park.</p>

    <a class="btn" href="#snap">How SNAP and EBT work</a>
  </section>

  <section class="block wrap" id="vendors">
    <h2>Get what you came for before the 1 pm close</h2>
    <ul class="goods">
      <li>Produce</li>
      <li>Eggs</li>
      <li>Bread</li>
      <li>Honey</li>
      <li>Flowers</li>
    </ul>
    <p class="muted">22 vendors sell here every Saturday.</p>
  </section>

  <section class="block wrap" id="snap">
    <h2>Pay with SNAP or EBT</h2>
    <ol class="steps">
      <li>Go to the info tent.</li>
      <li>Swap your card for market tokens.</li>
      <li>Spend the tokens at the market.</li>
    </ol>
  </section>
</main>

<footer class="wrap">
  Millrace Farmers Market. Saturdays, 8 am to 1 pm, May through October, at the pavilion in Millrace Park.
</footer>

<script>
  (function () {
    var el = document.getElementById('status');
    var now = new Date();
    var month = now.getMonth();          // 0 = January, 4 = May, 9 = October
    var day = now.getDay();             // 6 = Saturday
    var hour = now.getHours() + now.getMinutes() / 60;
    var text;
    if (month < 4 || month > 9) {
      text = 'Off season. Back in May.';
    } else if (day === 6 && hour >= 8 && hour < 13) {
      text = 'Open now until 1 pm.';
    } else if (day === 6 && hour < 8) {
      text = 'Opens today at 8 am.';
    } else {
      text = 'Closed now. Next market Saturday at 8 am.';
    }
    el.textContent = text;
  })();
</script>
</body>
</html>
```

**Choices I made:**
- The first screen answers "when are you open" with an open-now badge computed from the visitor's clock. Without JavaScript, the hours line still shows.
- It is December, so the badge reads "Off season. Back in May." until the season opens.
- The only filled button is "How SNAP and EBT work," which jumps to the tokens steps.
- I did not render the page here, so the layout is checked by reading the source only.

**Add before you publish:**
- The live domain. I left out `canonical`, `og:url`, `og:image` and `twitter:image` because no domain was given. A link preview image (1200 by 630 PNG) would go in once you have one.
- A street address or parking note, if you want visitors to find the pavilion more easily.
- A contact line (phone, email or social handle) for questions.
- The token value or how many tokens a card swap gives, if shoppers need it.
- A `_headers` file for the host. The inline script needs its SHA-256 hash added to a `script-src` rule, and that hash must be recomputed whenever the script changes.
