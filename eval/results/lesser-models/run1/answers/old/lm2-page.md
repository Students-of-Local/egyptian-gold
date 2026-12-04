- **Who and where:** Saturday-morning shoppers on their phones, deciding whether to go and whether they can pay with SNAP or EBT.
- **Character:** sun-warmed canvas, crate wood, fresh eggs.
- **Signature:** a striped market awning over crates of tomatoes, eggs, bread, honey, and flowers, drawn in inline SVG in the first viewport. The status line shows whether the market is open right now.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Millrace Farmers Market: Saturdays, 8 am to 1 pm</title>
<meta name="description" content="Millrace Farmers Market: 22 vendors selling produce, eggs, bread, honey and flowers. Saturdays 8 am to 1 pm, May to October. SNAP and EBT accepted.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Millrace Farmers Market">
<meta property="og:title" content="Millrace Farmers Market">
<meta property="og:description" content="Saturdays 8 am to 1 pm, May through October, at the pavilion in Millrace Park. SNAP and EBT accepted.">
<meta name="twitter:card" content="summary">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%232f6b3a'/%3E%3Ccircle cx='32' cy='32' r='22' fill='%23c8432b'/%3E%3C/svg%3E">
<meta name="theme-color" content="#2f6b3a">
<style>
:root{--bg:#f7f4ec;--ink:#1d2a1f;--muted:#5b5f55;--accent:#2f6b3a;--rule:#d8d3c3}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:1080px;margin:0 auto;padding:0 16px}
.wrap>*,.hero>*{min-width:0}
header.wrap{padding-top:16px}
.brand{margin:0;font-weight:700}
.hero{display:grid;gap:32px;max-width:1080px;margin:0 auto;padding:24px 16px 48px}
@media (min-width:800px){.hero{grid-template-columns:1fr 1fr;align-items:center}}
h1{font-size:clamp(48px,8vw,72px);line-height:1.1;margin:0 0 16px;letter-spacing:-0.01em}
h2{font-size:22px;line-height:1.3;margin:0 0 16px}
.lede{max-width:65ch;margin:0 0 16px}
.status{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid var(--ink);border-radius:999px;font-weight:600;margin:0 0 24px}
.btn{display:inline-flex;align-items:center;min-height:44px;padding:0 24px;border-radius:8px;background:var(--accent);color:#fff;font-weight:600;text-decoration:none;transition:background-color 160ms ease-out}
.btn:hover{background:#245430}
a:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
svg{display:block;width:100%;height:auto;max-width:100%}
section.band{padding:48px 0;border-top:1px solid var(--rule)}
.facts{display:grid;gap:16px;margin:0}
@media (min-width:640px){.facts{grid-template-columns:1fr 1fr}}
.facts dt{font-size:14px;font-weight:600;color:var(--muted)}
.facts dd{margin:4px 0 0}
.goods{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px}
.goods li{padding:16px 0;border-top:1px solid var(--rule);font-weight:600}
@media (min-width:640px){.goods{grid-template-columns:repeat(5,minmax(0,1fr))}}
.steps{padding-left:24px;margin:0}
.steps li{margin-bottom:16px}
footer.wrap{padding:32px 16px;color:var(--muted);font-size:14px;border-top:1px solid var(--rule)}
footer p{margin:0}
@media (prefers-reduced-motion:reduce){.btn{transition:none}}
</style>
</head>
<body>
<header class="wrap">
  <p class="brand">Millrace Farmers Market</p>
</header>

<main>
  <section class="hero" aria-labelledby="top">
    <div>
      <h1 id="top">Fresh produce, eggs, bread, honey and flowers on Saturday mornings</h1>
      <p class="lede">22 vendors at the pavilion in Millrace Park, 8 am to 1 pm, May through October. We accept SNAP and EBT.</p>
      <p class="status" id="status" aria-live="polite">Saturdays, 8 am to 1 pm, May through October.</p>
      <p><a class="btn" href="#snap">Pay with SNAP or EBT</a></p>
    </div>
    <svg viewBox="0 0 480 270" role="img" aria-label="Striped market awning over crates of tomatoes, eggs, bread, honey and flowers">
      <rect x="0" y="24" width="80" height="76" fill="#2f6b3a" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="80" y="24" width="80" height="76" fill="#f7f4ec" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="160" y="24" width="80" height="76" fill="#2f6b3a" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="240" y="24" width="80" height="76" fill="#f7f4ec" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="320" y="24" width="80" height="76" fill="#2f6b3a" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="400" y="24" width="80" height="76" fill="#f7f4ec" stroke="#1d2a1f" stroke-width="2"/>
      <path d="M0 100a40 40 0 0 0 80 0Z" fill="#2f6b3a" stroke="#1d2a1f" stroke-width="2"/>
      <path d="M80 100a40 40 0 0 0 80 0Z" fill="#f7f4ec" stroke="#1d2a1f" stroke-width="2"/>
      <path d="M160 100a40 40 0 0 0 80 0Z" fill="#2f6b3a" stroke="#1d2a1f" stroke-width="2"/>
      <path d="M240 100a40 40 0 0 0 80 0Z" fill="#f7f4ec" stroke="#1d2a1f" stroke-width="2"/>
      <path d="M320 100a40 40 0 0 0 80 0Z" fill="#2f6b3a" stroke="#1d2a1f" stroke-width="2"/>
      <path d="M400 100a40 40 0 0 0 80 0Z" fill="#f7f4ec" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="36" y="196" width="120" height="56" fill="#b9854a" stroke="#1d2a1f" stroke-width="2"/>
      <circle cx="66" cy="196" r="16" fill="#c8432b" stroke="#1d2a1f" stroke-width="2"/>
      <circle cx="100" cy="194" r="16" fill="#c8432b" stroke="#1d2a1f" stroke-width="2"/>
      <circle cx="134" cy="196" r="16" fill="#c8432b" stroke="#1d2a1f" stroke-width="2"/>
      <path d="M190 176Q232 128 274 176Z" fill="#d9a25f" stroke="#1d2a1f" stroke-width="2"/>
      <path d="M214 160L222 150M236 152L244 142" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="300" y="150" width="40" height="26" rx="8" fill="#e0a526" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="304" y="142" width="32" height="8" rx="2" fill="#1d2a1f"/>
      <rect x="352" y="196" width="88" height="56" fill="#efe5cf" stroke="#1d2a1f" stroke-width="2"/>
      <ellipse cx="372" cy="214" rx="10" ry="13" fill="#fffdf7" stroke="#1d2a1f" stroke-width="2"/>
      <ellipse cx="396" cy="212" rx="10" ry="13" fill="#fffdf7" stroke="#1d2a1f" stroke-width="2"/>
      <ellipse cx="420" cy="214" rx="10" ry="13" fill="#fffdf7" stroke="#1d2a1f" stroke-width="2"/>
      <rect x="20" y="176" width="440" height="14" rx="4" fill="#1d2a1f"/>
      <path d="M434 176Q430 166 434 156M448 176Q452 168 456 160" stroke="#2f6b3a" stroke-width="3" fill="none"/>
      <circle cx="434" cy="154" r="8" fill="#d9568a" stroke="#1d2a1f" stroke-width="2"/>
      <circle cx="456" cy="158" r="8" fill="#d9568a" stroke="#1d2a1f" stroke-width="2"/>
    </svg>
  </section>

  <section class="wrap band" id="visit">
    <h2>When and where</h2>
    <dl class="facts">
      <div><dt>Day</dt><dd>Saturdays</dd></div>
      <div><dt>Hours</dt><dd>8 am to 1 pm</dd></div>
      <div><dt>Season</dt><dd>May through October</dd></div>
      <div><dt>Location</dt><dd>The pavilion in Millrace Park</dd></div>
    </dl>
  </section>

  <section class="wrap band" id="goods">
    <h2>Produce, eggs, bread, honey and flowers from 22 vendors</h2>
    <ul class="goods">
      <li>Produce</li>
      <li>Eggs</li>
      <li>Bread</li>
      <li>Honey</li>
      <li>Flowers</li>
    </ul>
  </section>

  <section class="wrap band" id="snap">
    <h2>Shop with SNAP or EBT</h2>
    <ol class="steps">
      <li>Go to the info tent at the pavilion.</li>
      <li>Swap your SNAP or EBT card for market tokens.</li>
      <li>Spend the tokens with the vendors.</li>
    </ol>
  </section>
</main>

<footer class="wrap">
  <p>Millrace Farmers Market, at the pavilion in Millrace Park</p>
</footer>

<script>
(function () {
  var el = document.getElementById('status');
  var now = new Date();
  var month = now.getMonth() + 1;
  var day = now.getDay();
  var hour = now.getHours() + now.getMinutes() / 60;
  var inSeason = month >= 5 && month <= 10;
  var text;
  if (!inSeason) {
    text = 'Closed for the season. Returns in May.';
  } else if (day === 6 && hour >= 8 && hour < 13) {
    text = 'Open now until 1 pm.';
  } else if (day === 6 && hour < 8) {
    text = 'Opens today at 8 am.';
  } else {
    text = 'Next market: Saturday at 8 am.';
  }
  el.textContent = text;
})();
</script>
</body>
</html>
```

**For the owner to add before launch:**
- The live domain. I left out `canonical`, `og:url`, `og:image`, and `twitter:image` because no domain was given. Once you have one, add those tags with absolute `https://` URLs.
- A 1200 by 630 PNG share card under 600 KB, and a PNG or `.ico` favicon. This single file uses an inline SVG icon as a placeholder.
- The `_headers` file with a CSP. The page's script is inline, so its hash must go into `script-src` and be recomputed whenever the script changes.
- Vendor names, a contact line, and parking or rain-plan details, if you want them on the page.

I have not rendered the page. I checked the source against the skill's numbers: no dashes or emoji in visible text, a 390px-safe single column, 44px controls, and no text under 14px. The open-now line runs on the visitor's device clock, and the page currently shows the off-season message because today is December 3.
