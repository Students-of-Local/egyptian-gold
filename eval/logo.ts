#!/usr/bin/env node
/**
 * Static and rendered SVG logo checker for Egyptian Gold.
 *
 * Usage:
 *   node eval/logo.ts <file.html|file.svg> [outdir]
 *
 * Checks SVG parsing, disallowed tags (filters, blur, gradients, text, external refs),
 * path count, stroke weights and caps, mono single-ink compliance, light/dark WCAG
 * non-text contrast (>= 3:1), and downscaled legibility at 16, 32, 48, 64 px against
 * a 512 px render (SSIM, edge contrast, connected components, coverage).
 *
 * Rasterization uses `rsvg-convert` (librsvg).
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StaticSvgMetrics {
  parses: boolean;
  parseError?: string;
  viewBox: ViewBox | null;
  isSquare: boolean;
  filters: number;
  gradients: number;
  textElements: number;
  externalRefs: number;
  pathCount: number;
  strokeWeights: number[];
  strokeWeightCount: number;
  linecaps: string[];
  linejoins: string[];
  consistentCaps: boolean;
  colors: string[];
  isSingleInk: boolean;
}

export interface SizeMetrics {
  size: number;
  ssim: number;
  edgeContrast: number;
  components: number;
  coverage: number;
}

export interface ContrastMetrics {
  ratio: number;
  coverage: number;
  passesWcag: boolean;
}

export interface RenderedSvgMetrics {
  sizes: Record<string, SizeMetrics>;
  components512: number;
  coverage512: number;
  lightContrast: ContrastMetrics;
  darkContrast: ContrastMetrics;
  monoInvertedDarkContrast?: ContrastMetrics;
}

export interface MarkReport {
  present: boolean;
  static: StaticSvgMetrics;
  rendered?: RenderedSvgMetrics;
  renderError?: string;
}

export interface LogoChecks {
  allFourPresent: boolean;
  allParse: boolean;
  noFiltersOrBlur: boolean;
  noGradientsInPrimary: boolean;
  noTextElements: boolean;
  noExternalRefs: boolean;
  primaryPathBudget: boolean;
  faviconPathBudget: boolean;
  faviconDistinct: boolean;
  consistentCaps: boolean;
  monoSingleInk: boolean;
  lightContrastPass: boolean;
  darkContrastPass: boolean;
  legibleAt16: boolean;
  passedCount: number;
  totalChecks: number;
}

export interface LogoKitReport {
  file: string;
  marks: {
    primary: MarkReport;
    mono: MarkReport;
    favicon: MarkReport;
    appleTouch: MarkReport;
  };
  checks: LogoChecks;
}

export interface ExtractedLogos {
  primary: string | null;
  mono: string | null;
  favicon: string | null;
  appleTouch: string | null;
}

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

const VOID_OR_DRAWABLE_TAGS = new Set([
  "path",
  "circle",
  "rect",
  "polygon",
  "polyline",
  "ellipse",
  "line",
]);

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Extract HTML code block if input is Markdown, otherwise return as-is. */
export function unwrapHtmlSource(raw: string): string {
  const htmlMatch = raw.match(/```html\s*\n([\s\S]*?)```/i);
  if (htmlMatch && htmlMatch[1]) return htmlMatch[1].trim();
  const docMatch = raw.match(/(<!doctype\s+html[\s\S]*<\/html>|<html[\s\S]*<\/html>)/i);
  if (docMatch && docMatch[1]) return docMatch[1].trim();
  return raw.trim();
}

/** Extract all top-level <svg ...>...</svg> blocks from HTML/SVG text. */
export function extractAllSvgs(source: string): string[] {
  const svgs: string[] = [];
  const rx = /<svg\b[^>]*>[\s\S]*?<\/svg>/gi;
  for (const m of source.matchAll(rx)) {
    svgs.push(m[0]);
  }
  return svgs;
}

function getAttr(tag: string, name: string): string | null {
  const rx = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = rx.exec(tag);
  return m ? (m[1] ?? m[2] ?? null) : null;
}

function openTagOf(svg: string): string {
  const end = svg.indexOf(">");
  return end >= 0 ? svg.slice(0, end + 1) : svg;
}

/** Extract the four logo slots (primary, mono, favicon, appleTouch) from an HTML/MD/SVG document. */
export function extractLogoSvgs(rawInput: string): ExtractedLogos {
  const source = unwrapHtmlSource(rawInput);
  const all = extractAllSvgs(source);
  if (all.length === 0) {
    return { primary: null, mono: null, favicon: null, appleTouch: null };
  }
  // Standalone single SVG file
  if (all.length === 1 && /^\s*(?:<\?xml[\s\S]*?\?>\s*)?<svg\b/i.test(source)) {
    return { primary: all[0], mono: null, favicon: null, appleTouch: null };
  }

  const byId = new Map<string, string>();
  for (const svg of all) {
    const id = getAttr(openTagOf(svg), "id")?.toLowerCase();
    if (id && !byId.has(id)) byId.set(id, svg);
  }

  const pick = (candidates: string[]): string | null => {
    for (const c of candidates) {
      const hit = byId.get(c);
      if (hit) return hit;
    }
    for (const [id, svg] of byId.entries()) {
      if (candidates.some((c) => id.includes(c))) return svg;
    }
    return null;
  };

  let primary = pick(["logo-primary", "primary-logo", "primary-mark", "primary"]);
  let mono = pick(["logo-mono", "mono-logo", "mono-mark", "monochrome", "mono"]);
  let favicon = pick(["logo-favicon", "favicon-logo", "favicon-mark", "favicon"]);
  let appleTouch = pick(["logo-apple-touch", "apple-touch-icon", "apple-touch", "appletouch"]);

  // Fallback for unlabeled multi-SVG sheets: take first unique SVGs in order.
  const used = new Set([primary, mono, favicon, appleTouch].filter((x): x is string => x !== null));
  const remaining = all.filter((s) => !used.has(s));
  if (!primary && remaining.length > 0) primary = remaining.shift() ?? null;
  if (!mono && remaining.length > 0) mono = remaining.shift() ?? null;
  if (!favicon && remaining.length > 0) favicon = remaining.shift() ?? null;
  if (!appleTouch && remaining.length > 0) appleTouch = remaining.shift() ?? null;

  return { primary, mono, favicon, appleTouch };
}

/** Validate balanced XML tags inside an SVG fragment. */
function checkXmlBalance(svg: string): { ok: boolean; error?: string } {
  const trimmed = svg.trim();
  if (!/^<svg\b/i.test(trimmed) || !/<\/svg>\s*$/i.test(trimmed)) {
    return { ok: false, error: "root element is not <svg>...</svg>" };
  }
  const stripped = trimmed
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");

  const stack: string[] = [];
  const tagRx = /<\/?([a-zA-Z_][\w:.-]*)(?:[^"'<>]|"[^"]*"|'[^']*')*>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRx.exec(stripped)) !== null) {
    const full = match[0];
    const name = match[1].toLowerCase();
    const selfClose = /\/\s*>$/.test(full);
    if (full.startsWith("</")) {
      if (stack.length === 0 || stack[stack.length - 1] !== name) {
        return { ok: false, error: `mismatched closing tag </${name}>` };
      }
      stack.pop();
    } else if (!selfClose) {
      stack.push(name);
    }
  }
  if (stack.length > 0) {
    return { ok: false, error: `unclosed tag <${stack[stack.length - 1]}>` };
  }
  return { ok: true };
}

function normalizeColor(raw: string): string | null {
  const c = raw.trim().toLowerCase();
  if (!c || c === "none" || c === "transparent" || c === "inherit" || c.startsWith("url(")) {
    return null;
  }
  if (/^#[0-9a-f]{3}$/.test(c)) {
    return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  }
  if (c === "black") return "#000000";
  if (c === "white") return "#ffffff";
  return c;
}

/** Static analysis of a single inline SVG string. */
export function analyzeSvg(svg: string): StaticSvgMetrics {
  const balance = checkXmlBalance(svg);
  const open = openTagOf(svg);
  const vbRaw = getAttr(open, "viewBox");
  let viewBox: ViewBox | null = null;
  if (vbRaw) {
    const parts = vbRaw.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n)) && parts[2] > 0 && parts[3] > 0) {
      viewBox = { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
    }
  }

  const parses = balance.ok && viewBox !== null;
  const parseError = !balance.ok
    ? balance.error
    : viewBox === null
      ? "missing or invalid viewBox"
      : undefined;

  const isSquare =
    viewBox !== null &&
    Math.abs(viewBox.width - viewBox.height) / Math.max(viewBox.width, viewBox.height) < 0.01;

  const filters =
    (svg.match(/<filter\b|\bfilter\s*=|feGaussianBlur|feDropShadow|\bblur\s*\(|drop-shadow\s*\(/gi) ?? [])
      .length;
  const gradients = (svg.match(/<(?:linearGradient|radialGradient)\b/gi) ?? []).length;
  const textElements = (svg.match(/<(?:text|tspan)\b/gi) ?? []).length;

  // External references: strip standard SVG XML namespace declarations before scanning for http(s)://
  const withoutXmlns = svg.replace(/\bxmlns(?::\w+)?\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");
  const externalRefs =
    (withoutXmlns.match(/https?:\/\/|<image\b|@import\b|data:image\//gi) ?? []).length;

  // Drawable primitives
  let pathCount = 0;
  for (const m of svg.matchAll(/<([a-zA-Z_][\w:.-]*)\b/g)) {
    if (VOID_OR_DRAWABLE_TAGS.has(m[1].toLowerCase())) pathCount++;
  }

  // Stroke weights
  const strokeWeightSet = new Set<number>();
  for (const m of svg.matchAll(/\bstroke-width\s*(?:=\s*["']?|:\s*)([0-9]*\.?[0-9]+)/gi)) {
    const v = Number(m[1]);
    if (Number.isFinite(v) && v > 0) strokeWeightSet.add(round3(v));
  }
  const strokeWeights = [...strokeWeightSet].sort((a, b) => a - b);

  // Caps and joins
  const capSet = new Set<string>();
  for (const m of svg.matchAll(/\bstroke-linecap\s*(?:=\s*["']?|:\s*)(butt|round|square)\b/gi)) {
    capSet.add(m[1].toLowerCase());
  }
  const joinSet = new Set<string>();
  for (const m of svg.matchAll(/\bstroke-linejoin\s*(?:=\s*["']?|:\s*)(miter|round|bevel)\b/gi)) {
    joinSet.add(m[1].toLowerCase());
  }
  const linecaps = [...capSet].sort();
  const linejoins = [...joinSet].sort();
  const consistentCaps = linecaps.length <= 1 && linejoins.length <= 1;

  // Collect ink colors from fill/stroke attributes and inline styles
  const colorSet = new Set<string>();
  for (const m of svg.matchAll(/\b(?:fill|stroke)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const norm = normalizeColor(m[1] ?? m[2] ?? "");
    if (norm) colorSet.add(norm);
  }
  for (const m of svg.matchAll(/\b(?:fill|stroke)\s*:\s*([^;"'\s}]+)/gi)) {
    const norm = normalizeColor(m[1] ?? "");
    if (norm) colorSet.add(norm);
  }
  // If an SVG has drawable shapes without explicit fill/stroke, SVG default fill is black
  if (colorSet.size === 0 && pathCount > 0) {
    colorSet.add("#000000");
  }
  const colors = [...colorSet].sort();

  return {
    parses,
    ...(parseError ? { parseError } : {}),
    viewBox,
    isSquare,
    filters,
    gradients,
    textElements,
    externalRefs,
    pathCount,
    strokeWeights,
    strokeWeightCount: strokeWeights.length,
    linecaps,
    linejoins,
    consistentCaps,
    colors,
    isSingleInk: colors.length === 1,
  };
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Pure-Node PNG decoder supporting 8-bit color types 0, 2, 3, 4, 6. */
export function decodePngRgba(buf: Buffer): RgbaImage {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== sig[i]) throw new Error("invalid PNG signature");
  }
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let palette: Uint8Array | null = null;
  let trns: Uint8Array | null = null;
  const idatChunks: Buffer[] = [];

  let offset = 8;
  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const chunk = buf.subarray(dataStart, dataEnd);
    if (type === "IHDR") {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
    } else if (type === "PLTE") {
      palette = new Uint8Array(chunk);
    } else if (type === "tRNS") {
      trns = new Uint8Array(chunk);
    } else if (type === "IDAT") {
      idatChunks.push(chunk);
    } else if (type === "IEND") {
      break;
    }
    offset = dataEnd + 4;
  }

  if (bitDepth !== 8) {
    throw new Error(`unsupported PNG bit depth: ${bitDepth}`);
  }
  const channels =
    colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 || colorType === 3 ? 1 : 0;
  if (channels === 0) throw new Error(`unsupported PNG color type: ${colorType}`);

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = channels;
  const stride = width * bpp;
  const recon = new Uint8Array(height * stride);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const outRow = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + 1 + x];
      const a = x >= bpp ? recon[outRow + x - bpp] : 0;
      const b = y > 0 ? recon[outRow - stride + x] : 0;
      const c = x >= bpp && y > 0 ? recon[outRow - stride + x - bpp] : 0;
      let u = val;
      if (filter === 1) u = (val + a) & 0xff;
      else if (filter === 2) u = (val + b) & 0xff;
      else if (filter === 3) u = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) u = (val + paethPredictor(a, b, c)) & 0xff;
      recon[outRow + x] = u;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    if (colorType === 6) {
      rgba[o] = recon[i * 4];
      rgba[o + 1] = recon[i * 4 + 1];
      rgba[o + 2] = recon[i * 4 + 2];
      rgba[o + 3] = recon[i * 4 + 3];
    } else if (colorType === 2) {
      rgba[o] = recon[i * 3];
      rgba[o + 1] = recon[i * 3 + 1];
      rgba[o + 2] = recon[i * 3 + 2];
      rgba[o + 3] = 255;
    } else if (colorType === 4) {
      const g = recon[i * 2];
      rgba[o] = g;
      rgba[o + 1] = g;
      rgba[o + 2] = g;
      rgba[o + 3] = recon[i * 2 + 1];
    } else if (colorType === 0) {
      const g = recon[i];
      rgba[o] = g;
      rgba[o + 1] = g;
      rgba[o + 2] = g;
      rgba[o + 3] = 255;
    } else if (colorType === 3 && palette) {
      const idx = recon[i];
      rgba[o] = palette[idx * 3] ?? 0;
      rgba[o + 1] = palette[idx * 3 + 1] ?? 0;
      rgba[o + 2] = palette[idx * 3 + 2] ?? 0;
      rgba[o + 3] = trns && idx < trns.length ? trns[idx] : 255;
    }
  }
  return { width, height, data: rgba };
}

/** Alpha-composite RGBA onto a solid RGB ground and return grayscale luminance [0..255]. */
export function compositeGray(img: RgbaImage, bg: [number, number, number]): Float64Array {
  const n = img.width * img.height;
  const gray = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const a = img.data[o + 3] / 255;
    const r = img.data[o] * a + bg[0] * (1 - a);
    const g = img.data[o + 1] * a + bg[1] * (1 - a);
    const b = img.data[o + 2] * a + bg[2] * (1 - a);
    gray[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return gray;
}

/** Bilinear resize for single-channel grayscale image. */
export function resizeBilinear(
  src: Float64Array,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): Float64Array {
  if (sw === dw && sh === dh) return new Float64Array(src);
  const dst = new Float64Array(dw * dh);
  const xRatio = sw / dw;
  const yRatio = sh / dh;
  for (let y = 0; y < dh; y++) {
    const sy = (y + 0.5) * yRatio - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(sh - 1, y0 + 1));
    const wy = Math.max(0, Math.min(1, sy - y0));
    for (let x = 0; x < dw; x++) {
      const sx = (x + 0.5) * xRatio - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(sw - 1, x0 + 1));
      const wx = Math.max(0, Math.min(1, sx - x0));
      const v00 = src[y0 * sw + x0];
      const v10 = src[y0 * sw + x1];
      const v01 = src[y1 * sw + x0];
      const v11 = src[y1 * sw + x1];
      dst[y * dw + x] =
        v00 * (1 - wx) * (1 - wy) +
        v10 * wx * (1 - wy) +
        v01 * (1 - wx) * wy +
        v11 * wx * wy;
    }
  }
  return dst;
}

/** Structural Similarity Index (SSIM) over 8x8 windows on [0..255] grayscale buffers. */
export function computeSsim(a: Float64Array, b: Float64Array, width: number, height: number): number {
  const c1 = (0.01 * 255) ** 2;
  const c2 = (0.03 * 255) ** 2;
  const win = Math.min(8, width, height);
  const step = Math.max(1, Math.floor(win / 2));
  let sum = 0;
  let count = 0;

  for (let y = 0; y <= height - win; y += step) {
    for (let x = 0; x <= width - win; x += step) {
      let muA = 0;
      let muB = 0;
      const n = win * win;
      for (let wy = 0; wy < win; wy++) {
        const row = (y + wy) * width + x;
        for (let wx = 0; wx < win; wx++) {
          muA += a[row + wx];
          muB += b[row + wx];
        }
      }
      muA /= n;
      muB /= n;

      let varA = 0;
      let varB = 0;
      let cov = 0;
      for (let wy = 0; wy < win; wy++) {
        const row = (y + wy) * width + x;
        for (let wx = 0; wx < win; wx++) {
          const da = a[row + wx] - muA;
          const db = b[row + wx] - muB;
          varA += da * da;
          varB += db * db;
          cov += da * db;
        }
      }
      varA /= n;
      varB /= n;
      cov /= n;

      const num = (2 * muA * muB + c1) * (2 * cov + c2);
      const den = (muA * muA + muB * muB + c1) * (varA + varB + c2);
      sum += den > 0 ? num / den : 1;
      count++;
    }
  }
  return count > 0 ? round3(sum / count) : 0;
}

/** Mean Sobel edge contrast over active silhouette boundaries, normalized to [0..1]. */
export function computeEdgeContrast(gray: Float64Array, width: number, height: number): number {
  if (width < 3 || height < 3) return 0;
  const mags: number[] = [];
  let maxMag = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const gx =
        -gray[i - width - 1] +
        gray[i - width + 1] -
        2 * gray[i - 1] +
        2 * gray[i + 1] -
        gray[i + width - 1] +
        gray[i + width + 1];
      const gy =
        -gray[i - width - 1] -
        2 * gray[i - width] -
        gray[i - width + 1] +
        gray[i + width - 1] +
        2 * gray[i + width] +
        gray[i + width + 1];
      const mag = Math.hypot(gx, gy) / (255 * 4);
      mags.push(mag);
      if (mag > maxMag) maxMag = mag;
    }
  }
  if (maxMag < 0.01) return 0;
  const threshold = Math.max(0.05, maxMag * 0.25);
  let sum = 0;
  let count = 0;
  for (const m of mags) {
    if (m >= threshold) {
      sum += m;
      count++;
    }
  }
  return count > 0 ? round3(Math.min(1, sum / count)) : 0;
}

/** 4-connected foreground components and ink coverage fraction. */
export function computeConnectedComponents(
  img: RgbaImage,
  bg: [number, number, number] = [255, 255, 255],
): { components: number; coverage: number } {
  const { width, height, data } = img;
  const n = width * height;
  const bgLum = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2];
  const mask = new Uint8Array(n);
  let fgPixels = 0;

  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const a = data[o + 3] / 255;
    if (a < 0.25) continue;
    const r = data[o] * a + bg[0] * (1 - a);
    const g = data[o + 1] * a + bg[1] * (1 - a);
    const b = data[o + 2] * a + bg[2] * (1 - a);
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (Math.abs(lum - bgLum) >= 18) {
      mask[i] = 1;
      fgPixels++;
    }
  }

  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  const minArea = width >= 256 ? Math.max(4, Math.floor(n * 0.0001)) : 1;
  let components = 0;

  for (let i = 0; i < n; i++) {
    if (!mask[i] || visited[i]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;
    let area = 0;
    while (head < tail) {
      const cur = queue[head++];
      area++;
      const cx = cur % width;
      const cy = (cur - cx) / width;
      if (cx > 0) {
        const nb = cur - 1;
        if (mask[nb] && !visited[nb]) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
      if (cx + 1 < width) {
        const nb = cur + 1;
        if (mask[nb] && !visited[nb]) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
      if (cy > 0) {
        const nb = cur - width;
        if (mask[nb] && !visited[nb]) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
      if (cy + 1 < height) {
        const nb = cur + width;
        if (mask[nb] && !visited[nb]) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
    }
    if (area >= minArea) components++;
  }

  return { components, coverage: round3(fgPixels / n) };
}

function srgbChannelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: [number, number, number]): number {
  return (
    0.2126 * srgbChannelToLinear(rgb[0]) +
    0.7152 * srgbChannelToLinear(rgb[1]) +
    0.0722 * srgbChannelToLinear(rgb[2])
  );
}

export function wcagContrastRatio(rgbA: [number, number, number], rgbB: [number, number, number]): number {
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/** Median WCAG 2.1 non-text contrast ratio of opaque foreground pixels against a background. */
export function computeGroundContrast(img: RgbaImage, bg: [number, number, number]): ContrastMetrics {
  const n = img.width * img.height;
  const bgLum = relativeLuminance(bg);
  const ratios: number[] = [];

  for (let pass = 0; pass < 2 && ratios.length === 0; pass++) {
    const minAlpha = pass === 0 ? 200 : 64;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const alpha = img.data[o + 3];
      if (alpha < minAlpha) continue;
      const a = alpha / 255;
      const r = img.data[o] * a + bg[0] * (1 - a);
      const g = img.data[o + 1] * a + bg[1] * (1 - a);
      const b = img.data[o + 2] * a + bg[2] * (1 - a);
      const fgLum = relativeLuminance([r, g, b]);
      const ratio = (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);
      ratios.push(ratio);
    }
  }

  if (ratios.length === 0) {
    return { ratio: 1, coverage: 0, passesWcag: false };
  }
  ratios.sort((x, y) => x - y);
  // Use 60th percentile so solid brand ink drives contrast without thin AA edges dragging it down
  const pick = ratios[Math.min(ratios.length - 1, Math.floor(ratios.length * 0.6))];
  const ratio = round2(pick);
  return {
    ratio,
    coverage: round3(ratios.length / n),
    passesWcag: ratio >= 3.0,
  };
}

function ensureXmlns(svg: string): string {
  if (/\bxmlns\s*=/i.test(openTagOf(svg))) return svg;
  return svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
}

function substituteCurrentColor(svg: string, hex: string): string {
  return svg.replace(/\bcurrentColor\b/gi, hex);
}

/** Replace the primary ink color in a single-ink mono SVG with a new color (e.g. #ffffff for dark mode). */
function recolorMonoSvg(svg: string, staticMetrics: StaticSvgMetrics, targetHex: string): string {
  let out = substituteCurrentColor(svg, targetHex);
  for (const color of staticMetrics.colors) {
    if (color === "currentcolor") continue;
    const escaped = color.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), targetHex);
    // Also match 3-char hex shorthand if color was normalized from 3-char
    if (/^#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3$/i.test(color)) {
      const shortHex = `#${color[1]}${color[3]}${color[5]}`;
      const escShort = shortHex.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(escShort, "gi"), targetHex);
    }
  }
  if (!/\b(?:fill|stroke)\s*=/i.test(out)) {
    out = out.replace(/<svg\b/i, `<svg fill="${targetHex}"`);
  }
  return out;
}

export function hasRsvgConvert(): boolean {
  try {
    execFileSync("rsvg-convert", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export function renderSvgToPng(svg: string, size: number): Buffer {
  const prepared = ensureXmlns(svg);
  return execFileSync("rsvg-convert", ["-w", String(size), "-h", String(size), "-f", "png"], {
    input: prepared,
    maxBuffer: 16 * 1024 * 1024,
  });
}

const EVAL_SIZES = [16, 32, 48, 64] as const;

export function measureRenderedMark(
  svg: string,
  staticMetrics: StaticSvgMetrics,
  options: { isMono?: boolean; outDir?: string; prefix?: string } = {},
): RenderedSvgMetrics {
  const lightSvg = substituteCurrentColor(svg, "#111111");
  const darkSvg = substituteCurrentColor(svg, "#ffffff");

  const refPng = renderSvgToPng(lightSvg, 512);
  if (options.outDir && options.prefix) {
    fs.writeFileSync(path.join(options.outDir, `${options.prefix}-512.png`), refPng);
  }
  const refImg = decodePngRgba(refPng);
  const refGray512 = compositeGray(refImg, [255, 255, 255]);
  const refGray128 = resizeBilinear(refGray512, 512, 512, 128, 128);
  const refCc = computeConnectedComponents(refImg, [255, 255, 255]);

  const sizes: Record<string, SizeMetrics> = {};
  for (const size of EVAL_SIZES) {
    const png = renderSvgToPng(lightSvg, size);
    if (options.outDir && options.prefix) {
      fs.writeFileSync(path.join(options.outDir, `${options.prefix}-${size}.png`), png);
    }
    const img = decodePngRgba(png);
    const gray = compositeGray(img, [255, 255, 255]);
    const up128 = resizeBilinear(gray, size, size, 128, 128);
    const ssim = computeSsim(refGray128, up128, 128, 128);
    const edgeContrast = computeEdgeContrast(gray, size, size);
    const cc = computeConnectedComponents(img, [255, 255, 255]);
    sizes[String(size)] = {
      size,
      ssim,
      edgeContrast,
      components: cc.components,
      coverage: cc.coverage,
    };
  }

  const lightContrast = computeGroundContrast(refImg, [255, 255, 255]);

  const darkRefImg =
    darkSvg === lightSvg ? refImg : decodePngRgba(renderSvgToPng(darkSvg, 512));
  const darkContrast = computeGroundContrast(darkRefImg, [17, 17, 17]);

  let monoInvertedDarkContrast: ContrastMetrics | undefined;
  if (options.isMono) {
    const inverted = recolorMonoSvg(svg, staticMetrics, "#ffffff");
    const invImg = decodePngRgba(renderSvgToPng(inverted, 512));
    monoInvertedDarkContrast = computeGroundContrast(invImg, [17, 17, 17]);
  }

  return {
    sizes,
    components512: refCc.components,
    coverage512: refCc.coverage,
    lightContrast,
    darkContrast,
    ...(monoInvertedDarkContrast ? { monoInvertedDarkContrast } : {}),
  };
}

function emptyStatic(): StaticSvgMetrics {
  return {
    parses: false,
    parseError: "missing SVG",
    viewBox: null,
    isSquare: false,
    filters: 0,
    gradients: 0,
    textElements: 0,
    externalRefs: 0,
    pathCount: 0,
    strokeWeights: [],
    strokeWeightCount: 0,
    linecaps: [],
    linejoins: [],
    consistentCaps: true,
    colors: [],
    isSingleInk: false,
  };
}

function canonicalSvgBody(svg: string): string {
  return svg
    .replace(/\bid\s*=\s*(?:"[^"]*"|'[^']*')/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function evaluateLogoSource(
  rawSource: string,
  fileName: string,
  options: { render?: boolean; outDir?: string } = {},
): LogoKitReport {
  const shouldRender = options.render ?? hasRsvgConvert();
  if (options.outDir) fs.mkdirSync(options.outDir, { recursive: true });
  const extracted = extractLogoSvgs(rawSource);

  const buildMark = (
    svg: string | null,
    prefix: string,
    isMono = false,
  ): MarkReport => {
    if (!svg) return { present: false, static: emptyStatic() };
    const stat = analyzeSvg(svg);
    if (!shouldRender || !stat.parses) {
      return { present: true, static: stat };
    }
    try {
      const rendered = measureRenderedMark(svg, stat, {
        isMono,
        outDir: options.outDir,
        prefix,
      });
      return { present: true, static: stat, rendered };
    } catch (err) {
      return { present: true, static: stat, renderError: String(err).slice(0, 200) };
    }
  };

  const primary = buildMark(extracted.primary, "primary", false);
  const mono = buildMark(extracted.mono, "mono", true);
  const favicon = buildMark(extracted.favicon, "favicon", false);
  const appleTouch = buildMark(extracted.appleTouch, "apple-touch", false);

  const presentMarks = [primary, mono, favicon, appleTouch].filter((m) => m.present);
  const allFourPresent = primary.present && mono.present && favicon.present && appleTouch.present;
  const allParse = presentMarks.length > 0 && presentMarks.every((m) => m.static.parses);
  const noFiltersOrBlur = presentMarks.every((m) => m.static.filters === 0);
  const noGradientsInPrimary =
    primary.present &&
    primary.static.gradients === 0 &&
    (!mono.present || mono.static.gradients === 0) &&
    (!favicon.present || favicon.static.gradients === 0);
  const noTextElements = presentMarks.every((m) => m.static.textElements === 0);
  const noExternalRefs = presentMarks.every((m) => m.static.externalRefs === 0);
  const primaryPathBudget =
    primary.present && primary.static.pathCount >= 1 && primary.static.pathCount <= 14;
  const faviconPathBudget =
    favicon.present && favicon.static.pathCount >= 1 && favicon.static.pathCount <= 6;
  const faviconDistinct =
    Boolean(extracted.primary && extracted.favicon) &&
    canonicalSvgBody(extracted.primary!) !== canonicalSvgBody(extracted.favicon!);
  const consistentCaps = presentMarks.every((m) => m.static.consistentCaps);
  const monoSingleInk = mono.present && mono.static.isSingleInk;

  const lightContrastPass =
    primary.rendered !== undefined
      ? primary.rendered.lightContrast.passesWcag &&
        (mono.rendered ? mono.rendered.lightContrast.passesWcag : true)
      : false;
  const darkContrastPass =
    primary.rendered !== undefined
      ? primary.rendered.darkContrast.passesWcag &&
        (mono.rendered?.monoInvertedDarkContrast?.passesWcag ?? true)
      : false;

  const fav16 = favicon.rendered?.sizes["16"] ?? primary.rendered?.sizes["16"];
  const legibleAt16 =
    fav16 !== undefined &&
    fav16.ssim >= 0.45 &&
    fav16.edgeContrast >= 0.25 &&
    fav16.components >= 1 &&
    fav16.coverage >= 0.08 &&
    fav16.coverage <= 0.85;

  const bools: boolean[] = [
    allFourPresent,
    allParse,
    noFiltersOrBlur,
    noGradientsInPrimary,
    noTextElements,
    noExternalRefs,
    primaryPathBudget,
    faviconPathBudget,
    faviconDistinct,
    consistentCaps,
    monoSingleInk,
    lightContrastPass,
    darkContrastPass,
    legibleAt16,
  ];
  const passedCount = bools.filter(Boolean).length;

  return {
    file: fileName,
    marks: { primary, mono, favicon, appleTouch },
    checks: {
      allFourPresent,
      allParse,
      noFiltersOrBlur,
      noGradientsInPrimary,
      noTextElements,
      noExternalRefs,
      primaryPathBudget,
      faviconPathBudget,
      faviconDistinct,
      consistentCaps,
      monoSingleInk,
      lightContrastPass,
      darkContrastPass,
      legibleAt16,
      passedCount,
      totalChecks: bools.length,
    },
  };
}

export function evaluateLogoFile(filePath: string, outDir?: string): LogoKitReport {
  const raw = fs.readFileSync(filePath, "utf8");
  const report = evaluateLogoSource(raw, path.basename(filePath), { outDir });
  if (outDir) {
    fs.writeFileSync(path.join(outDir, "metrics.json"), JSON.stringify(report, null, 2));
  }
  return report;
}

function main(argv: string[]): number {
  const [file, outDir] = argv;
  if (!file) {
    console.error("usage: node eval/logo.ts <file.html|file.svg> [outdir]");
    return 2;
  }
  const report = evaluateLogoFile(file, outDir);
  console.log(JSON.stringify(report, null, 2));
  return 0;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  process.exit(main(process.argv.slice(2)));
}
