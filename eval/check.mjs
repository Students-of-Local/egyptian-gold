// Render and measure Neon's output the way the skills' checklists describe.
//
//   node eval/check.mjs page  <file.html> <outdir>   screenshots at 390 and 1280, plus metrics
//   node eval/check.mjs graphic <file.html> <outdir> <w> <h>
//   node eval/check.mjs video <file.html> <outdir> [seconds]
//
// Needs Playwright (npm i -g playwright && npx playwright install chromium).
// Set CHROME=/path/to/chrome to use an installed Chrome instead.
import { createRequire } from 'module';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const [mode, file, out, a, b] = process.argv.slice(2);
if (!mode || !file || !out) { console.error('usage: check.mjs page|graphic|video <file.html> <outdir> [...]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const url = 'file://' + path.resolve(file);
const browser = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

// Runs in the page: text size, word count, dashes, emoji, overflow and tap targets.
function measure() {
  const vw = innerWidth, vh = innerHeight;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.right < 0 || r.top > vh || r.left > vw) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.5) return false;
    }
    return true;
  };
  let minFont = Infinity, words = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const t = n.textContent.trim(); const el = n.parentElement;
    if (!t || !el || ['SCRIPT', 'STYLE'].includes(el.tagName) || !visible(el)) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((r) => r.height > 0);
    if (!rects.length) continue;
    const css = parseFloat(getComputedStyle(el).fontSize);
    const lineCss = parseFloat(getComputedStyle(el).lineHeight) || css * 1.2;
    const scale = Math.min(...rects.map((r) => r.height)) / lineCss;   // catches transform: scale()
    minFont = Math.min(minFont, Math.round(css * Math.min(scale, 1.5)));
    words += t.split(/\s+/).length;
  }
  const txt = document.body.innerText;
  let small = 0;
  for (const el of document.querySelectorAll('a,button,summary,input,select,textarea')) {
    const r = el.getBoundingClientRect(); if (r.width && (r.width < 24 || r.height < 24)) small++;
  }
  return {
    minFontPx: minFont === Infinity ? null : minFont, visibleWords: words,
    dashes: (txt.match(/[\u2014\u2013]/g) || []).length,
    emoji: (txt.match(/\p{Extended_Pictographic}/gu) || []).length,
    overflowX: document.documentElement.scrollWidth > vw, smallTargets: small,
  };
}

async function open(w, h) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  return { p, errors };
}

const report = {};
if (mode === 'page' || mode === 'graphic') {
  const sizes = mode === 'page' ? [[390, 844], [1280, 800]] : [[+a || 1600, +b || 900]];
  for (const [w, h] of sizes) {
    const { p, errors } = await open(w, h);
    await p.goto(url); await p.waitForTimeout(3000);
    report[`${w}`] = { ...(await p.evaluate(measure)), errors };
    await p.screenshot({ path: `${out}/${w}.png`, fullPage: mode === 'page' });
    await p.close();
  }
} else if (mode === 'video') {
  const dur = +a || 20;
  const times = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 0.999].map((f) => +(f * dur).toFixed(2));
  const { p, errors } = await open(1920, 1080);
  const t0 = Date.now(); await p.goto(url);
  const seekable = await p.evaluate(() => typeof window.seek === 'function');
  for (const t of times) {
    // ?t= renders one instant with the play loop off; seek() alone races the live clock.
    if (seekable) { await p.goto(`${url}?t=${t}`); await p.waitForTimeout(300); await p.evaluate((t) => window.seek(t), t); }
    else { const wait = t * 1000 - (Date.now() - t0); if (wait > 0) await p.waitForTimeout(wait); }
    report[`t${t}`] = await p.evaluate(measure);
    await p.screenshot({ path: `${out}/t${String(t).padStart(5, '0')}.png` });
  }
  // Empty frames: every 0.25 s, no visible words and pictures covering under 2% of the stage.
  if (seekable) {
    report.emptyFrames = [];
    for (let t = 0.25; t < dur; t += 0.25) {
      await p.goto(`${url}?t=${t}`); await p.waitForTimeout(150); await p.evaluate((t) => window.seek(t), t);
      const { words, pic } = await p.evaluate(() => {
        const vw = innerWidth, vh = innerHeight;
        const shown = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < 0.5) return false; } return true; };
        let words = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) { const el = n.parentElement; const t = n.textContent.trim(); if (t && el && !['SCRIPT', 'STYLE'].includes(el.tagName) && el.getBoundingClientRect().width && shown(el)) words += t.split(/\s+/).length; }
        let pic = 0;
        for (const el of document.querySelectorAll('svg > *, img, canvas')) {
          const r = el.getBoundingClientRect(); if (!r.width || r.width > vw * 0.95 || !shown(el)) continue;
          pic += Math.min(r.width, vw) * Math.min(r.height, vh);
        }
        return { words, pic: pic / (vw * vh) };
      });
      if (words === 0 && pic < 0.02) report.emptyFrames.push(+t.toFixed(2));
    }
  }
  report.seekable = seekable; report.errors = errors;
  const frames = Object.values(report).filter((v) => v && v.visibleWords !== undefined);
  report.worst = {
    minFontPx: Math.min(...frames.map((f) => f.minFontPx ?? Infinity)),
    maxWords: Math.max(...frames.map((f) => f.visibleWords)),
    dashes: Math.max(...frames.map((f) => f.dashes)),
  };
  await p.close();
}
fs.writeFileSync(`${out}/metrics.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(mode === 'video' ? { seekable: report.seekable, worst: report.worst, emptyFrames: report.emptyFrames, errors: report.errors } : report));
await browser.close();
