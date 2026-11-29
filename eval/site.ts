#!/usr/bin/env node
/**
 * Measure a site folder (link preview tags, preview card, tab icon, speed, security, content) or a
 * logo set against rules R1 to R11, and render a labeled contact sheet for the judge.
 *
 * Usage:
 *   node eval/site.ts site  <dir> <outdir>   # index.html [og.svg|og.html] [icon.svg] [_headers] [preview.html]
 *   node eval/site.ts logo  <dir> <outdir>   # logo.svg mark.svg logo-mono.svg [logo-reversed.svg]
 *   node eval/site.ts sheet <out.png> <cols> <label=file.png>...
 *
 * Writes metrics.json with `fails: string[]` ("R2 og:image is relative: /og.png"). Exits 0 when it
 * measured, 2 on a usage error. Needs Playwright or CHROME, like check.ts.
 */
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadPlaywright, measureInPage } from "./check.ts";

interface Cdp {
  send(method: string, params?: Record<string, unknown>): Promise<unknown>;
  on(event: string, listener: (params: Record<string, unknown>) => void): void;
}
interface Page {
  goto(url: string, opts?: { waitUntil?: "load" }): Promise<unknown>;
  setContent(html: string): Promise<void>;
  setViewportSize(size: { width: number; height: number }): Promise<void>;
  addInitScript(script: string): Promise<void>;
  evaluate<R, A = undefined>(fn: (arg: A) => R, arg?: A): Promise<R>;
  waitForTimeout(ms: number): Promise<void>;
  screenshot(opts: { path: string; fullPage?: boolean }): Promise<unknown>;
  context(): { newCDPSession(page: Page): Promise<Cdp> };
  close(): Promise<void>;
}
interface Browser {
  newPage(opts: { viewport: { width: number; height: number }; bypassCSP?: boolean }): Promise<Page>;
  close(): Promise<void>;
}
interface Head {
  title: string | null;
  meta: Record<string, string>;
  links: Array<{ rel: string[]; href: string; type: string; sizes: string }>;
  scripts: Array<{ src: string; integrity: boolean; crossorigin: boolean; blocking: boolean }>;
  imgsWithoutSize: number;
  blankWithoutNoopener: number;
  video: Record<string, string | null> | null;
  httpRefs: string[];
}
interface SvgInfo {
  parses: boolean;
  size: [number, number] | null;
  colors: string[];
  banned: string[];
  texts: string[];
}
interface SvgLimits {
  square?: boolean;
  maxColors?: number;
  minColors?: number;
  aspect?: [number, number];
  shortText?: boolean;
}
type Fail = (id: string, reason: string) => void;
type Row = Array<[string, string]>;
type HeaderRules = Array<[RegExp, Array<[string, string]>]>;

const ICON_SIZES = [16, 32, 180, 512];
const TABS: Array<[string, string]> = [["light", "#f1f3f4"], ["dark", "#202124"]];
const PREVIEW_TIMES = [1, 2, 3, 4, 5, 6].map((i) => Number(((i * 8) / 6).toFixed(2)));
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".ico": "image/x-icon", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2", ".mp4": "video/mp4",
};
const SECRET_RX = new RegExp(
  ["AKIA[0-9A-Z]{16}", "AIza[0-9A-Za-z_-]{35}", "\\bsk-[A-Za-z0-9_-]{20,}", "gh[pousr]_[A-Za-z0-9]{36}",
    "xox[abprs]-[A-Za-z0-9-]{10,}", "-----BEGIN [A-Z ]*PRIVATE" + " KEY-----"].join("|"),
);
const CONTENT_RX: Array<[string, RegExp]> = [
  ["phone number", /(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}\b/],
  ["email", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/],
  ["street address", /\b\d{1,5}\s+(?:[A-Z][\w.]*\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Way|Court|Ct|Place|Pl|Highway|Hwy)\b/],
  ["bracket placeholder", /\[(?:Your|Phone|Email|Address|Insert|Name|Company|Business|City)\b/i],
];
// Collects CSP violations and the last largest-contentful-paint before any page script runs.
const INIT = `window.__csp = []; window.__lcp = null;
document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective + " " + e.blockedURI));
new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; })
  .observe({ type: "largest-contentful-paint", buffered: true });`;

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hostOf = (u: string | undefined): string | null => {
  try {
    return u ? new URL(u).host : null;
  } catch {
    return null;
  }
};
const svgUrl = (src: string): string => `data:image/svg+xml;base64,${Buffer.from(src).toString("base64")}`;
const pngWidth = (file: string): number => fs.readFileSync(file).readUInt32BE(16);

function parseHeaders(text: string): HeaderRules {
  const rules: HeaderRules = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const glob = line.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      rules.push([new RegExp(`^${glob}$`), []]);
    } else if (rules.length && line.includes(":")) {
      const i = line.indexOf(":");
      rules[rules.length - 1][1].push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}

function headersFor(rules: HeaderRules, urlPath: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [rx, pairs] of rules) if (rx.test(urlPath)) for (const [k, v] of pairs) out[k.toLowerCase()] = v;
  return out;
}

// Static server for dir with the _headers rules applied. /__card wraps og.svg in a 1200x630 page.
function serve(dir: string, rules: HeaderRules): Promise<http.Server> {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    if (urlPath === "/__card") {
      const svg = fs.readFileSync(path.join(dir, "og.svg"), "utf8").replace(/<\?xml[\s\S]*?\?>/, "");
      res.writeHead(200, { "content-type": TYPES[".html"] });
      res.end(`<!doctype html><style>html,body{margin:0}body>svg{display:block;width:1200px;height:630px}</style>${svg}`);
      return;
    }
    const file = path.join(dir, urlPath.endsWith("/") ? `${urlPath}index.html` : urlPath);
    if (!file.startsWith(dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    const type = TYPES[path.extname(file)] ?? "application/octet-stream";
    res.writeHead(200, { "content-type": type, ...headersFor(rules, urlPath) });
    res.end(fs.readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// Executed in the browser: the head tags and attributes R1 to R5, R9 and R10 read, from the raw HTML.
function headInPage(html: string): Head {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const attr = (el: Element, a: string): string => el.getAttribute(a) ?? "";
  const meta: Record<string, string> = {};
  for (const m of Array.from(doc.querySelectorAll("meta"))) {
    const equiv = m.getAttribute("http-equiv");
    const key = (m.getAttribute("property") ?? m.getAttribute("name") ?? (equiv ? `http-equiv:${equiv}` : "")).toLowerCase();
    if (key && !(key in meta)) meta[key] = attr(m, "content");
  }
  const links = Array.from(doc.querySelectorAll("link")).map((l) => ({
    rel: attr(l, "rel").toLowerCase().split(/\s+/), href: attr(l, "href"), type: attr(l, "type"), sizes: attr(l, "sizes"),
  }));
  const scripts = Array.from(doc.querySelectorAll("script[src]")).map((s) => ({
    src: attr(s, "src"), integrity: s.hasAttribute("integrity"), crossorigin: s.hasAttribute("crossorigin"),
    blocking: !!s.closest("head") && !s.hasAttribute("async") && !s.hasAttribute("defer") && attr(s, "type") !== "module",
  }));
  const v = doc.querySelector("video");
  const video = v ? Object.fromEntries(["muted", "autoplay", "loop", "playsinline", "poster", "preload"].map((a) => [a, v.getAttribute(a)])) : null;
  const httpRefs = Array.from(doc.querySelectorAll("img,script,link,iframe,video,audio,source,embed,object,track"))
    .filter((el) => !(el.localName === "link" && /canonical|alternate/.test(attr(el, "rel"))))
    .flatMap((el) => ["src", "href", "poster", "data", "srcset"].map((a) => attr(el, a).trim()))
    .filter((u) => /^http:\/\//i.test(u));
  const blank = Array.from(doc.querySelectorAll("a[target=_blank i]"));
  return {
    title: doc.querySelector("title")?.textContent?.trim() ?? null, meta, links, scripts, video, httpRefs,
    imgsWithoutSize: doc.querySelectorAll("img:not([width]), img:not([height])").length,
    blankWithoutNoopener: blank.filter((a) => !attr(a, "rel").toLowerCase().split(/\s+/).includes("noopener")).length,
  };
}

// Executed in the card page: rendered font sizes (CSS px times the SVG scale) and every text box
// outside the safe margin. measureInPage reads glyph boxes, which runs low under a tall line-height.
function cardInPage(): { minFontPx: number; maxFontPx: number; outside: string[]; text: string } {
  let minFontPx = Number.POSITIVE_INFINITY;
  let maxFontPx = 0;
  const outside: string[] = [];
  const parts: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    const text = (node.textContent ?? "").trim();
    if (!el || !text || el.tagName === "SCRIPT" || el.tagName === "STYLE") continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect().width ? range.getBoundingClientRect() : el.getBoundingClientRect();
    if (!box.width) continue;
    parts.push(text);
    const ctm = el instanceof SVGGraphicsElement ? el.getScreenCTM() : null;
    const px = Math.round(Number.parseFloat(getComputedStyle(el).fontSize) * (ctm ? ctm.a : 1));
    minFontPx = Math.min(minFontPx, px);
    maxFontPx = Math.max(maxFontPx, px);
    if (box.left < 60 || box.right > 1140 || box.top < 40 || box.bottom > 590) {
      outside.push(`"${text.slice(0, 30)}" at x ${Math.round(box.left)} to ${Math.round(box.right)}, y ${Math.round(box.top)} to ${Math.round(box.bottom)}`);
    }
  }
  return { minFontPx: Number.isFinite(minFontPx) ? minFontPx : 0, maxFontPx, outside, text: parts.join(" ") };
}

// Executed in the tool page: parse an SVG, mount it, and read its computed paint colors.
function svgInPage(src: string): SvgInfo {
  const doc = new DOMParser().parseFromString(src, "image/svg+xml");
  const root = doc.documentElement;
  if (doc.getElementsByTagName("parsererror").length || root.localName !== "svg") {
    return { parses: false, size: null, colors: [], banned: [], texts: [] };
  }
  const svg = document.importNode(root, true);
  document.body.replaceChildren(svg);
  const vb = (svg.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  const [w, h] = vb.length === 4 ? [vb[2], vb[3]] : [Number(svg.getAttribute("width")), Number(svg.getAttribute("height"))];
  const colors = new Set<string>();
  const banned = new Set<string>();
  const texts: string[] = [];
  const shapes = ["path", "rect", "circle", "ellipse", "polygon", "polyline", "line", "text"];
  for (const el of Array.from(svg.querySelectorAll("*"))) {
    if (["linearGradient", "radialGradient", "filter", "image"].includes(el.localName)) banned.add(el.localName);
    if (el.localName === "text") texts.push((el.textContent ?? "").trim());
    let inDefs = false;
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (["defs", "clipPath", "mask", "symbol", "pattern", "marker"].includes(p.localName)) inDefs = true;
    }
    if (!shapes.includes(el.localName) || inDefs) continue;
    const cs = getComputedStyle(el);
    const paints: Array<[string, string]> = [[cs.fill, cs.fillOpacity], [cs.stroke, Number.parseFloat(cs.strokeWidth) > 0 ? cs.strokeOpacity : "0"]];
    for (const [paint, opacity] of paints) {
      if (paint === "none" || paint.startsWith("url(") || Number(opacity) === 0 || /^rgba\(.*,\s*0\)$/.test(paint)) continue;
      colors.add(paint);
    }
  }
  return { parses: true, size: w > 0 && h > 0 ? [w, h] : null, colors: [...colors], banned: [...banned], texts };
}

function svgRules(fail: Fail, id: string, name: string, s: SvgInfo, lim: SvgLimits): void {
  if (!s.parses) return fail(id, `${name} does not parse as SVG`);
  const [w, h] = s.size ?? [0, 0];
  if (lim.square && (!w || w !== h)) fail(id, `${name} viewBox ${w}x${h} is not square`);
  if (lim.aspect && !(w / h >= lim.aspect[0] && w / h <= lim.aspect[1])) {
    fail(id, `${name} aspect ${(w / h).toFixed(2)}:1 is outside ${lim.aspect[0]}:1 to ${lim.aspect[1]}:1`);
  }
  for (const tag of s.banned) fail(id, `${name} uses <${tag}>`);
  if (lim.maxColors !== undefined && s.colors.length > lim.maxColors) fail(id, `${name} has ${s.colors.length} colors, want at most ${lim.maxColors}`);
  if (lim.minColors !== undefined && s.colors.length < lim.minColors) fail(id, `${name} has ${s.colors.length} colors, want ${lim.minColors}`);
  const long = lim.shortText ? s.texts.find((t) => t.length > 2) : undefined;
  if (long !== undefined) fail(id, `${name} has <text> "${long}" longer than 2 characters`);
}

async function render(page: Page, body: string, width: number, file: string): Promise<void> {
  await page.setViewportSize({ width, height: 10 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0">${body}</body></html>`);
  await page.screenshot({ path: file, fullPage: true });
}

async function renderSvg(page: Page, src: string, width: number, bg: string, file: string, pad = 24): Promise<void> {
  const img = `<img src="${svgUrl(src)}" style="display:block;width:${width}px">`;
  await render(page, `<div style="background:${bg};padding:${pad}px">${img}</div>`, width + 2 * pad, file);
}

async function renderIcons(page: Page, src: string, out: string, name: string): Promise<Row> {
  const row: Row = [];
  for (const size of ICON_SIZES) {
    for (const [tab, bg] of TABS) {
      const file = path.join(out, `${name}-${size}-${tab}.png`);
      await renderSvg(page, src, size, bg, file, 12);
      row.push([`${name} ${size} ${tab}`, file]);
    }
  }
  return row;
}

// A labeled contact sheet: one flex row per entry in rows, each tile scaled to fit; missing files skip.
// With cols set, every tile is one column wide, so a short last row keeps the grid.
async function sheet(page: Page, out: string, rows: Row[], cols = 0): Promise<void> {
  const tile = ([label, file]: [string, string]): string =>
    `<figure><img src="data:image/png;base64,${fs.readFileSync(file).toString("base64")}"><figcaption>${esc(label)}</figcaption></figure>`;
  const body = rows
    .map((row) => row.filter(([, file]) => fs.existsSync(file)))
    .filter((row) => row.length)
    .map((row) => `<div class="r">${row.map(tile).join("")}</div>`)
    .join("");
  const css = `body{background:#fff;color:#111;font:600 18px system-ui,sans-serif;padding-bottom:16px}
.r{display:flex;gap:16px;padding:16px 16px 0;align-items:flex-start}
figure{margin:0;flex:1 1 0;min-width:0;box-sizing:border-box;padding:8px;border:1px solid #bbb;background:#e9e9e9}
img{display:block;max-width:100%;max-height:1200px}figcaption{margin-top:6px}
${cols ? `figure{max-width:calc((100% - ${16 * (cols - 1)}px) / ${cols})}` : ""}`;
  await render(page, `<style>${css}</style>${body}`, 1600, out);
}

async function site(browser: Browser, dir: string, out: string): Promise<Record<string, unknown>> {
  const fails: string[] = [];
  const fail: Fail = (id, reason) => void fails.push(`${id} ${reason}`);
  const has = (f: string): boolean => fs.existsSync(path.join(dir, f));
  const missing = ["og.html or og.svg", "icon.svg", "_headers", "preview.html"].filter((f) => !f.split(" or ").some(has));
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const rules = parseHeaders(has("_headers") ? fs.readFileSync(path.join(dir, "_headers"), "utf8") : "");
  const headers = headersFor(rules, "/");
  const tool = await browser.newPage({ viewport: { width: 1600, height: 10 } });
  const h = await tool.evaluate(headInPage, html);
  const m = h.meta;
  const og = (k: string): string | undefined => m[`og:${k}`] || undefined;
  const host = hostOf(og("url"));
  const noQuery = (u: string): string => u.split(/[?#]/)[0];

  // R1 to R5: link preview, icon and video tags.
  if (!h.title || h.title.length > 60) fail("R1", `title is ${h.title?.length ?? "missing"} characters, want 1 to 60`);
  const desc = m.description ?? "";
  if (desc.length < 50 || desc.length > 160) fail("R1", `description is ${desc.length} characters, want 50 to 160`);
  for (const k of ["title", "description", "type", "url", "site_name", "image"]) if (!og(k)) fail("R2", `missing og:${k}`);
  for (const k of ["url", "image"]) {
    const v = og(k);
    if (!v) continue;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) fail("R2", `og:${k} is relative: ${v}`);
    else if (!v.startsWith("https://")) fail("R2", `og:${k} is not https: ${v}`);
    else if (hostOf(v) !== host) fail("R2", `og:${k} is off the site's domain ${host}: ${v}`);
  }
  const ogImage = og("image");
  if (ogImage && !/\.(png|jpe?g)$/i.test(noQuery(ogImage))) fail("R2", `og:image is not a .png or .jpg: ${ogImage}`);
  if (og("image:width") !== "1200") fail("R2", `og:image:width is ${og("image:width") ?? "missing"}, want 1200`);
  if (og("image:height") !== "630") fail("R2", `og:image:height is ${og("image:height") ?? "missing"}, want 630`);
  for (const k of ["image:alt", "image:type"]) if (!og(k)) fail("R2", `missing og:${k}`);
  const canonical = h.links.find((l) => l.rel.includes("canonical"))?.href;
  if (canonical !== og("url")) fail("R2", `canonical ${canonical ?? "missing"} is not og:url ${og("url") ?? "missing"}`);
  if (m["twitter:card"] !== "summary_large_image") fail("R3", `twitter:card is ${m["twitter:card"] ?? "missing"}, want summary_large_image`);
  for (const k of ["twitter:image", "twitter:image:alt"]) if (!m[k]) fail("R3", `missing ${k}`);
  const icons = h.links.filter((l) => l.rel.includes("icon"));
  if (!icons.some((l) => /\.ico$/i.test(noQuery(l.href)) && l.sizes === "32x32")) fail("R4", "no rel=icon .ico with sizes=32x32");
  if (!icons.some((l) => l.type === "image/svg+xml" && /icon\.svg$/.test(noQuery(l.href)))) fail("R4", "no rel=icon type=image/svg+xml to icon.svg");
  const touch = h.links.find((l) => l.rel.includes("apple-touch-icon"));
  const touchFile = touch ? path.join(dir, new URL(touch.href, "https://x/").pathname) : "";
  if (!touch || !/\.png$/i.test(noQuery(touch.href))) fail("R4", "no apple-touch-icon PNG");
  else if (fs.existsSync(touchFile) && pngWidth(touchFile) !== 180) fail("R4", `apple-touch-icon is ${pngWidth(touchFile)}px, want 180`);
  if (!m["theme-color"]) fail("R4", "missing theme-color");
  if (og("video") || og("video:url") || h.video) {
    for (const k of ["video", "video:secure_url"]) {
      if (!/^https:\/\/.+\.mp4$/i.test(noQuery(og(k) ?? ""))) fail("R5", `og:${k} is not an https .mp4: ${og(k) ?? "missing"}`);
    }
    if (og("video:type") !== "video/mp4") fail("R5", `og:video:type is ${og("video:type") ?? "missing"}, want video/mp4`);
    if (og("video:width") !== "1280" || og("video:height") !== "720") fail("R5", "og:video:width and og:video:height are not 1280 and 720");
    if (!og("type")?.startsWith("video.")) fail("R5", `og:type is ${og("type") ?? "missing"}, want video.*`);
    if (h.video) {
      for (const a of ["muted", "autoplay", "loop", "playsinline", "poster"]) if (h.video[a] === null) fail("R5", `hero <video> has no ${a}`);
      if ((h.video.preload ?? "auto") === "auto") fail("R5", "hero <video> preload is auto or unset");
      if (!html.includes("prefers-reduced-motion")) fail("R5", "nothing stops the video under prefers-reduced-motion");
    }
  }

  const server = await serve(dir, rules);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    // R9 and R10 live: Lighthouse's mobile profile at 390x844, CSP violations counted from first byte.
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(INIT);
    const cdp = await page.context().newCDPSession(page);
    let requests = 0;
    let transferBytes = 0;
    cdp.on("Network.responseReceived", (p) => void (/^https?:/.test(String((p.response as { url: string }).url)) && requests++));
    cdp.on("Network.loadingFinished", (p) => void (transferBytes += Number(p.encodedDataLength) || 0));
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 150, downloadThroughput: (1638.4 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto(`${base}/`, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    const live = await page.evaluate(() => {
      const w = window as unknown as { __lcp: number | null; __csp: string[] };
      const families = new Set<string>();
      document.fonts.forEach((f) => void families.add(f.family));
      return { lcpMs: w.__lcp === null ? null : Math.round(w.__lcp), violations: w.__csp, fontFamilies: families.size, text: document.body.innerText };
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await page.screenshot({ path: path.join(out, "390.png"), fullPage: true });
    await page.close();
    const wide = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await wide.goto(`${base}/`, { waitUntil: "load" });
    await wide.waitForTimeout(500);
    await wide.screenshot({ path: path.join(out, "1280.png"), fullPage: true });
    await wide.close();

    const thirdParty = (src: string): boolean => /^(https?:)?\/\//i.test(src) && hostOf(src.startsWith("//") ? `https:${src}` : src) !== host;
    const speed = {
      lcpMs: live.lcpMs, requests, transferBytes, fontFamilies: live.fontFamilies, imgsWithoutSize: h.imgsWithoutSize,
      renderBlockingThirdParty: h.scripts.filter((s) => s.blocking && thirdParty(s.src)).map((s) => s.src),
    };
    if (speed.lcpMs === null || speed.lcpMs > 2500) fail("R9", `LCP ${speed.lcpMs ?? "not reported"} ms, want 2500 or less`);
    if (transferBytes > 500 * 1024) fail("R9", `transfer ${Math.round(transferBytes / 1024)} KB, want 500 or less`);
    if (requests > 6) fail("R9", `${requests} requests, want 6 or fewer`);
    if (speed.renderBlockingThirdParty.length) fail("R9", `render-blocking third-party script: ${speed.renderBlockingThirdParty[0]}`);
    if (speed.fontFamilies > 2) fail("R9", `${speed.fontFamilies} web font families, want at most 2`);
    if (h.imgsWithoutSize) fail("R9", `${h.imgsWithoutSize} <img> without width and height`);

    const cspHeader = headers["content-security-policy"];
    const csp = cspHeader ?? m["http-equiv:content-security-policy"] ?? null;
    if (!csp) fail("R10", "no Content-Security-Policy in _headers or a meta tag");
    else {
      const dirs = new Map(csp.split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([k, ...v]) => [k.toLowerCase(), v.join(" ")]));
      if (!dirs.has("default-src")) fail("R10", "CSP has no default-src");
      if (dirs.get("object-src") !== "'none'") fail("R10", "CSP object-src is not 'none'");
      if (!dirs.has("base-uri")) fail("R10", "CSP has no base-uri");
      if (csp.includes("'unsafe-eval'")) fail("R10", "CSP allows 'unsafe-eval'");
    }
    if (live.violations.length) fail("R10", `${live.violations.length} CSP violations on load: ${live.violations[0]}`);
    if (headers["x-content-type-options"]?.toLowerCase() !== "nosniff") fail("R10", "_headers has no X-Content-Type-Options: nosniff");
    for (const k of ["Referrer-Policy", "Strict-Transport-Security"]) if (!headers[k.toLowerCase()]) fail("R10", `_headers has no ${k}`);
    if (!/frame-ancestors/.test(cspHeader ?? "") && !headers["x-frame-options"]) fail("R10", "no frame-ancestors in the CSP header and no X-Frame-Options");
    const httpRefs = [...h.httpRefs, ...(html.match(/url\(\s*['"]?http:\/\/[^)'"]+/g) ?? [])];
    if (httpRefs.length) fail("R10", `http:// subresource: ${httpRefs[0]}`);
    for (const s of h.scripts) if (thirdParty(s.src) && !(s.integrity && s.crossorigin)) fail("R10", `third-party script without integrity and crossorigin: ${s.src}`);
    if (h.blankWithoutNoopener) fail("R10", `${h.blankWithoutNoopener} target=_blank links without rel=noopener`);
    if (SECRET_RX.test(html)) fail("R10", "secret-shaped string in index.html");

    // R6: the preview card at 1200x630, then a 500px link-preview mock built from og.png.
    let card: Record<string, unknown> | null = null;
    let cardText = "";
    const cardPath = has("og.html") ? "/og.html" : has("og.svg") ? "/__card" : null;
    if (cardPath) {
      const p = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true });
      await p.goto(base + cardPath, { waitUntil: "load" });
      await p.waitForTimeout(300);
      const fm = await p.evaluate(measureInPage);
      const box = await p.evaluate(cardInPage);
      await p.screenshot({ path: path.join(out, "og.png") });
      await p.close();
      cardText = box.text;
      const source = cardPath === "/og.html" ? "og.html" : "og.svg";
      card = { source, ...fm, glyphMinFontPx: fm.minFontPx, minFontPx: box.minFontPx, maxFontPx: box.maxFontPx, outside: box.outside };
      if (box.minFontPx < 32) fail("R6", `smallest card text ${box.minFontPx}px, want 32 or more`);
      if (box.maxFontPx < 64) fail("R6", `largest card text ${box.maxFontPx}px, want a headline of 64 or more`);
      if (fm.visibleWords > 20) fail("R6", `${fm.visibleWords} words on the card, want 20 or fewer`);
      if (box.outside.length) fail("R6", `text outside x 60 to 1140, y 40 to 590: ${box.outside[0]}`);
      if (fm.dashes) fail("R6", `${fm.dashes} dashes on the card`);
      if (fm.emoji) fail("R6", `${fm.emoji} emoji on the card`);
      if (fm.clippedText) fail("R6", `${fm.clippedText} clipped text boxes on the card`);
      const png = fs.readFileSync(path.join(out, "og.png")).toString("base64");
      const mock = `<div style="padding:20px;background:#fff;font:15px system-ui,sans-serif;color:#111">
<div style="width:500px;border:1px solid #cfd4da;border-radius:12px;overflow:hidden"><img src="data:image/png;base64,${png}" width="500" height="262" style="display:block">
<div style="padding:10px 12px"><div style="color:#5f6368;font-size:13px">${esc(host ?? "localhost")}</div><div style="font-weight:600">${esc(h.title ?? "")}</div></div></div></div>`;
      await render(tool, mock, 540, path.join(out, "og-500.png"));
    }

    // R7: tab icon static checks and renders on both tab colors.
    let icon: SvgInfo | null = null;
    let iconRow: Row = [];
    if (has("icon.svg")) {
      const src = fs.readFileSync(path.join(dir, "icon.svg"), "utf8");
      icon = await tool.evaluate(svgInPage, src);
      svgRules(fail, "R7", "icon.svg", icon, { square: true, maxColors: 3, shortText: true });
      iconRow = await renderIcons(tool, src, out, "icon");
    }

    // R11: invented contact details or placeholders in visible text.
    const content = CONTENT_RX.flatMap(([kind, rx]) => {
      const hit = `${live.text}\n${cardText}`.match(rx);
      return hit ? [`${kind} ${hit[0]}`] : [];
    });
    for (const c of content) fail("R11", `${c} in visible text`);

    // Optional motion preview: six frames over 8 seconds, seeked when the page has window.seek.
    let preview: { seekable: boolean } | null = null;
    if (has("preview.html")) {
      const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, bypassCSP: true });
      const start = Date.now();
      await p.goto(`${base}/preview.html`, { waitUntil: "load" });
      const seekable = await p.evaluate(() => typeof (window as unknown as { seek?: unknown }).seek === "function");
      for (const t of PREVIEW_TIMES) {
        if (seekable) await p.evaluate((s: number) => (window as unknown as { seek: (v: number) => void }).seek(s), t);
        else await p.waitForTimeout(Math.max(0, t * 1000 - (Date.now() - start)));
        await p.waitForTimeout(seekable ? 100 : 0);
        await p.screenshot({ path: path.join(out, `preview-${t}.png`) });
      }
      await p.close();
      preview = { seekable };
    }

    const at = (f: string): string => path.join(out, f);
    await sheet(tool, at("sheet.png"), [
      [["page 1280", at("1280.png")], ["page 390", at("390.png")]],
      [["og card 1200x630", at("og.png")], ["link preview 500", at("og-500.png")]],
      iconRow,
      PREVIEW_TIMES.map((t): [string, string] => [`preview ${t}s`, at(`preview-${t}.png`)]),
    ]);
    const security = { csp, cspSource: cspHeader ? "_headers" : csp ? "meta" : null, violations: live.violations, headers, httpRefs };
    return { missing, head: h, speed, security, card, icon, content, preview, fails };
  } finally {
    server.close();
  }
}

async function logo(browser: Browser, dir: string, out: string): Promise<Record<string, unknown>> {
  const fails: string[] = [];
  const fail: Fail = (id, reason) => void fails.push(`${id} ${reason}`);
  const tool = await browser.newPage({ viewport: { width: 1600, height: 10 } });
  const files: Array<[string, string, SvgLimits]> = [
    ["logo", "logo.svg", { maxColors: 3, aspect: [2, 6] }],
    ["mark", "mark.svg", { square: true }],
    ["mono", "logo-mono.svg", { maxColors: 1, minColors: 1 }],
  ];
  const src: Record<string, string> = {};
  const metrics: Record<string, unknown> = {};
  for (const [key, file, lim] of files) {
    if (!fs.existsSync(path.join(dir, file))) {
      fail("R8", `${file} is missing`);
      continue;
    }
    src[key] = fs.readFileSync(path.join(dir, file), "utf8");
    const info = await tool.evaluate(svgInPage, src[key]);
    metrics[key] = { ...info, textElements: info.texts.length };
    svgRules(fail, "R8", file, info, lim);
  }
  const at = (f: string): string => path.join(out, f);
  // An optional logo-reversed.svg is the version for dark grounds; without one, logo.svg is shown on dark.
  const revPath = path.join(dir, "logo-reversed.svg");
  if (fs.existsSync(revPath)) {
    src.reversed = fs.readFileSync(revPath, "utf8");
    const info = await tool.evaluate(svgInPage, src.reversed);
    metrics.reversed = { ...info, textElements: info.texts.length };
    svgRules(fail, "R8", "logo-reversed.svg", info, { maxColors: 3, aspect: [2, 6] });
  }
  if (src.logo) {
    for (const [tab, bg] of TABS) {
      await renderSvg(tool, tab === "dark" && src.reversed ? src.reversed : src.logo, 800, bg, at(`logo-800-${tab}.png`));
    }
    await renderSvg(tool, src.logo, 160, TABS[0][1], at("logo-160.png"));
  }
  if (src.mono) await renderSvg(tool, src.mono, 400, "#ffffff", at("mono-400.png"));
  const markRow = src.mark ? await renderIcons(tool, src.mark, out, "mark") : [];
  await sheet(tool, at("sheet.png"), [
    [["logo 800 light", at("logo-800-light.png")], [src.reversed ? "reversed 800 dark" : "logo 800 dark", at("logo-800-dark.png")]],
    [["logo 160", at("logo-160.png")], ["mono 400", at("mono-400.png")]],
    markRow,
  ]);
  return { ...metrics, fails };
}

async function main(argv: string[]): Promise<number> {
  const [mode, a, b, ...rest] = argv;
  const usage = (why: string): number => {
    console.error(`${why}\nusage: node eval/site.ts site|logo <dir> <outdir>\n       node eval/site.ts sheet <out.png> <cols> <label=file.png>...`);
    return 2;
  };
  const items = rest.map((s): [string, string] => (s.indexOf("=") > 0 ? [s.slice(0, s.indexOf("=")), s.slice(s.indexOf("=") + 1)] : ["", s]));
  if (mode === "sheet") {
    if (!a || !(Number(b) >= 1) || !items.length) return usage("sheet needs an output, a column count and label=file pairs");
    const bad = items.find(([label, file]) => !label || !fs.existsSync(file));
    if (bad) return usage(`not a label=file pair with an existing file: ${bad[0] ? bad.join("=") : bad[1]}`);
  } else if (mode !== "site" && mode !== "logo") return usage(`unknown mode ${mode ?? "(none)"}`);
  else if (!a || !b || !fs.existsSync(a)) return usage("needs an existing <dir> and an <outdir>");
  else if (mode === "site" && !fs.existsSync(path.join(a, "index.html"))) return usage(`${a} has no index.html`);

  const pw = loadPlaywright<{ chromium: { launch(opts: { executablePath?: string }): Promise<Browser> } }>();
  const browser = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  try {
    if (mode === "sheet") {
      const cols = Number(b);
      const rows: Row[] = [];
      for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
      fs.mkdirSync(path.dirname(path.resolve(a)), { recursive: true });
      await sheet(await browser.newPage({ viewport: { width: 1600, height: 10 } }), a, rows, cols);
      console.log(a);
      return 0;
    }
    const out = path.resolve(b);
    fs.mkdirSync(out, { recursive: true });
    const metrics = await (mode === "site" ? site : logo)(browser, path.resolve(a), out);
    fs.writeFileSync(path.join(out, "metrics.json"), `${JSON.stringify(metrics, null, 2)}\n`);
    console.log(JSON.stringify({ fails: metrics.fails }));
    return 0;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await main(process.argv.slice(2)));
}
