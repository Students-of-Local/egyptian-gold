#!/usr/bin/env node
/**
 * Render and measure Neon's HTML design and video output against the skills' checklists.
 *
 * Usage:
 *   node eval/check.ts page    <file.html> <outdir>
 *   node eval/check.ts graphic <file.html> <outdir> [width] [height]
 *   node eval/check.ts video   <file.html> <outdir> [seconds]
 *   node eval/check.ts logo    <file.html|file.svg> <outdir>
 *
 * Needs Playwright (npm i -g playwright && npx playwright install chromium).
 * Set CHROME=/path/to/chrome to use an installed Chromium/Chrome binary instead.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { evaluateLogoFile } from "./logo.ts";
import { fileURLToPath } from "node:url";

export interface FrameMetrics {
  minFontPx: number | null;
  visibleWords: number;
  dashes: number;
  emoji: number;
  overflowX: boolean;
  smallTargets: number;
  clippedText: number;
  errors?: string[];
}

interface VideoReport {
  [key: string]: unknown;
  seekable?: boolean;
  errors?: string[];
  emptyFrames?: number[];
  worst?: {
    minFontPx: number;
    maxWords: number;
    dashes: number;
  };
}

interface PlaywrightPage {
  on(event: "pageerror", listener: (err: unknown) => void): void;
  goto(url: string): Promise<unknown>;
  waitForTimeout(ms: number): Promise<void>;
  evaluate<R, A = undefined>(fn: (arg: A) => R, arg?: A): Promise<R>;
  screenshot(opts: { path: string; fullPage?: boolean }): Promise<unknown>;
  close(): Promise<void>;
}

interface PlaywrightBrowser {
  newPage(opts: { viewport: { width: number; height: number } }): Promise<PlaywrightPage>;
  close(): Promise<void>;
}

interface PlaywrightModule {
  chromium: {
    launch(opts: { executablePath?: string }): Promise<PlaywrightBrowser>;
  };
}

export function loadPlaywright<M = PlaywrightModule>(): M {
  const require = createRequire(import.meta.url);
  try {
    return require("playwright") as M;
  } catch {
    const globalRoot = execSync("npm root -g", { encoding: "utf8" }).trim();
    return require(path.join(globalRoot, "playwright")) as M;
  }
}

// Executed inside the browser page context via page.evaluate.
export function measureInPage(): FrameMetrics {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isVisible = (el: Element): boolean => {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < 0 || rect.right < 0 || rect.top > vh || rect.left > vw) {
      return false;
    }
    for (let cur: Element | null = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      const style = window.getComputedStyle(cur);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) < 0.5) {
        return false;
      }
    }
    return true;
  };

  let minFont = Number.POSITIVE_INFINITY;
  let visibleWords = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? "").trim();
    const el = node.parentElement;
    if (!text || !el || el.tagName === "SCRIPT" || el.tagName === "STYLE" || !isVisible(el)) {
      continue;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = Array.from(range.getClientRects()).filter((r) => r.height > 0);
    if (rects.length === 0) continue;
    const style = window.getComputedStyle(el);
    const cssFont = Number.parseFloat(style.fontSize);
    const lineCss = Number.parseFloat(style.lineHeight) || cssFont * 1.2;
    const scale = Math.min(...rects.map((r) => r.height)) / lineCss;
    minFont = Math.min(minFont, Math.round(cssFont * Math.min(scale, 1.5)));
    visibleWords += text.split(/\s+/).length;
  }

  const bodyText = document.body.innerText;
  let smallTargets = 0;
  for (const el of Array.from(document.querySelectorAll("a,button,summary,input,select,textarea"))) {
    const rect = el.getBoundingClientRect();
    if (rect.width && (rect.width < 24 || rect.height < 24)) {
      smallTargets++;
    }
  }

  let clippedText = 0;
  const clipWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = clipWalker.nextNode(); node; node = clipWalker.nextNode()) {
    const el = node.parentElement;
    if (!(node.textContent ?? "").trim() || !el || el.tagName === "SCRIPT" || el.tagName === "STYLE") {
      continue;
    }
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (!rect.width) continue;
    // Walk from the text's own element up to <html>. Hidden and clip cut text off on the axis they
    // hide. A box that scrolls on an axis keeps its text reachable there, so boxes above it stop
    // judging that axis. A box 1px or smaller, or a clip rect, hides text on purpose (sr-only).
    let liveX = true;
    let liveY = true;
    for (let parent: Element | null = el; parent; parent = parent.parentElement) {
      const style = window.getComputedStyle(parent);
      if (style.clip !== "auto" && style.clip !== "") break;
      const hidesX = liveX && (style.overflowX === "hidden" || style.overflowX === "clip");
      const hidesY = liveY && (style.overflowY === "hidden" || style.overflowY === "clip");
      if (hidesX || hidesY) {
        const box = parent.getBoundingClientRect();
        if (box.width <= 1 || box.height <= 1) break;
        const outX = rect.right > box.right + 1 || rect.left < box.left - 1;
        const outY = rect.bottom > box.bottom + 1 || rect.top < box.top - 1;
        if ((hidesX && outX) || (hidesY && outY)) {
          clippedText++;
          break;
        }
      }
      if (style.overflowX === "auto" || style.overflowX === "scroll") liveX = false;
      if (style.overflowY === "auto" || style.overflowY === "scroll") liveY = false;
      if (!liveX && !liveY) break;
    }
  }

  return {
    minFontPx: minFont === Number.POSITIVE_INFINITY ? null : minFont,
    visibleWords,
    dashes: (bodyText.match(/[\u2014\u2013]/g) ?? []).length,
    emoji: (bodyText.match(/\p{Extended_Pictographic}/gu) ?? []).length,
    overflowX: document.documentElement.scrollWidth > vw,
    smallTargets,
    clippedText,
  };
}

function measureEmptyFrameInPage(): { words: number; pic: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const shown = (el: Element): boolean => {
    for (let cur: Element | null = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      const style = window.getComputedStyle(cur);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) < 0.5) {
        return false;
      }
    }
    return true;
  };
  let words = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    const text = (node.textContent ?? "").trim();
    if (
      text &&
      el &&
      el.tagName !== "SCRIPT" &&
      el.tagName !== "STYLE" &&
      el.getBoundingClientRect().width &&
      shown(el)
    ) {
      words += text.split(/\s+/).length;
    }
  }
  let pic = 0;
  for (const el of Array.from(document.querySelectorAll("svg > *, img, canvas"))) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || rect.width > vw * 0.95 || !shown(el)) continue;
    pic += Math.min(rect.width, vw) * Math.min(rect.height, vh);
  }
  return { words, pic: pic / (vw * vh) };
}

async function run(): Promise<void> {
  const [mode, file, outDir, argA, argB] = process.argv.slice(2);
  if (!mode || !file || !outDir || !["page", "graphic", "video", "logo"].includes(mode)) {
    console.error("usage: node eval/check.ts page|graphic|video|logo <file> <outdir> [...]");
    process.exit(2);
  }

  if (mode === "logo") {
    const report = evaluateLogoFile(file, outDir);
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  fs.mkdirSync(outDir, { recursive: true });
  const url = `file://${path.resolve(file)}`;
  const pw = loadPlaywright();
  const browser = await pw.chromium.launch(
    process.env.CHROME ? { executablePath: process.env.CHROME } : {},
  );

  const openPage = async (width: number, height: number): Promise<{ page: PlaywrightPage; errors: string[] }> => {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(String(err).slice(0, 200)));
    return { page, errors };
  };

  try {
    const report: VideoReport = {};
    if (mode === "page" || mode === "graphic") {
      const sizes: Array<[number, number]> =
        mode === "page"
          ? [
              [390, 844],
              [1280, 800],
            ]
          : [[Number(argA) || 1600, Number(argB) || 900]];

      for (const [w, h] of sizes) {
        const { page, errors } = await openPage(w, h);
        await page.goto(url);
        await page.waitForTimeout(3000);
        const metrics = await page.evaluate(measureInPage);
        report[String(w)] = { ...metrics, errors };
        await page.screenshot({ path: path.join(outDir, `${w}.png`), fullPage: mode === "page" });
        await page.close();
      }
    } else {
      const durationSec = Number(argA) || 20;
      const sampleFractions = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 0.999];
      const times = sampleFractions.map((f) => Number((f * durationSec).toFixed(2)));
      const { page, errors } = await openPage(1920, 1080);
      const startedAt = Date.now();
      await page.goto(url);
      const seekable = await page.evaluate(
        () => typeof (window as unknown as { seek?: unknown }).seek === "function",
      );

      const frames: FrameMetrics[] = [];
      for (const t of times) {
        if (seekable) {
          await page.goto(`${url}?t=${t}`);
          await page.waitForTimeout(300);
          await page.evaluate((sec: number) => {
            (window as unknown as { seek: (v: number) => void }).seek(sec);
          }, t);
        } else {
          const waitMs = t * 1000 - (Date.now() - startedAt);
          if (waitMs > 0) await page.waitForTimeout(waitMs);
        }
        const metrics = await page.evaluate(measureInPage);
        report[`t${t}`] = metrics;
        frames.push(metrics);
        await page.screenshot({ path: path.join(outDir, `t${String(t).padStart(5, "0")}.png`) });
      }

      if (seekable) {
        const emptyFrames: number[] = [];
        for (let t = 0.25; t < durationSec; t += 0.25) {
          await page.goto(`${url}?t=${t}`);
          await page.waitForTimeout(150);
          await page.evaluate((sec: number) => {
            (window as unknown as { seek: (v: number) => void }).seek(sec);
          }, t);
          const { words, pic } = await page.evaluate(measureEmptyFrameInPage);
          if (words === 0 && pic < 0.02) {
            emptyFrames.push(Number(t.toFixed(2)));
          }
        }
        report.emptyFrames = emptyFrames;
      }

      report.seekable = seekable;
      report.errors = errors;
      report.worst = {
        minFontPx: Math.min(...frames.map((f) => f.minFontPx ?? Number.POSITIVE_INFINITY)),
        maxWords: Math.max(...frames.map((f) => f.visibleWords)),
        dashes: Math.max(...frames.map((f) => f.dashes)),
      };
      await page.close();
    }

    fs.writeFileSync(path.join(outDir, "metrics.json"), JSON.stringify(report, null, 2));
    console.log(
      JSON.stringify(
        mode === "video"
          ? {
              seekable: report.seekable,
              worst: report.worst,
              emptyFrames: report.emptyFrames,
              errors: report.errors,
            }
          : report,
      ),
    );
  } finally {
    await browser.close();
  }
}

// Run only as a CLI, so site.ts can import the helpers above.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await run();
}
