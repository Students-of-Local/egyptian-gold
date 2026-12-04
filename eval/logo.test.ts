import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  analyzeSvg,
  computeConnectedComponents,
  computeEdgeContrast,
  computeGroundContrast,
  computeSsim,
  evaluateLogoFile,
  evaluateLogoSource,
  extractLogoSvgs,
  hasRsvgConvert,
  wcagContrastRatio,
  type RgbaImage,
} from "./logo.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(here, "fixtures", "logo");

function makeRgba(width: number, height: number, fill: [number, number, number, number]): RgbaImage {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return { width, height, data };
}

function paintRect(
  img: RgbaImage,
  x0: number,
  y0: number,
  w: number,
  h: number,
  rgba: [number, number, number, number],
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const o = (y * img.width + x) * 4;
      img.data[o] = rgba[0];
      img.data[o + 1] = rgba[1];
      img.data[o + 2] = rgba[2];
      img.data[o + 3] = rgba[3];
    }
  }
}

test("analyzeSvg validates clean SVG geometry, caps, stroke weights, and mono ink", () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <circle cx="32" cy="32" r="22" fill="none" stroke="#111111" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M22 32 L42 32" fill="none" stroke="#111111" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  const m = analyzeSvg(svg);
  assert.equal(m.parses, true);
  assert.equal(m.isSquare, true);
  assert.equal(m.filters, 0);
  assert.equal(m.gradients, 0);
  assert.equal(m.textElements, 0);
  assert.equal(m.externalRefs, 0);
  assert.equal(m.pathCount, 2);
  assert.deepEqual(m.strokeWeights, [4, 6]);
  assert.equal(m.consistentCaps, true);
  assert.equal(m.isSingleInk, true);
});

test("analyzeSvg catches malformed XML, missing viewBox, filters, gradients, text, and external refs", () => {
  const broken = `<svg viewBox="0 0 64 64"><g><circle cx="10" cy="10" r="5"/></svg>`;
  assert.equal(analyzeSvg(broken).parses, false);

  const noVb = `<svg><rect x="0" y="0" width="10" height="10"/></svg>`;
  assert.equal(analyzeSvg(noVb).parses, false);

  const dirty = fs.readFileSync(path.join(fixturesDir, "dirty-kit.html"), "utf8");
  const extracted = extractLogoSvgs(dirty);
  assert.ok(extracted.primary);
  const m = analyzeSvg(extracted.primary);
  assert.ok(m.filters > 0);
  assert.ok(m.gradients > 0);
  assert.ok(m.textElements > 0);
  assert.ok(m.externalRefs > 0);
  assert.equal(m.consistentCaps, false);
});

test("extractLogoSvgs unwraps markdown html fences and finds all four logo IDs", () => {
  const html = fs.readFileSync(path.join(fixturesDir, "clean-kit.html"), "utf8");
  const md = `Some notes.\n\n\`\`\`html\n${html}\n\`\`\`\n`;
  const extracted = extractLogoSvgs(md);
  assert.ok(extracted.primary);
  assert.ok(extracted.mono);
  assert.ok(extracted.favicon);
  assert.ok(extracted.appleTouch);
});

test("pixel legibility helpers compute SSIM, Sobel edge contrast, connected components, and WCAG contrast", () => {
  // SSIM: identical buffers score 1, degraded flat buffer scores lower
  const a = new Float64Array(16 * 16).fill(255);
  const b = new Float64Array(16 * 16).fill(255);
  for (let y = 4; y < 12; y++) {
    for (let x = 4; x < 12; x++) {
      a[y * 16 + x] = 20;
      b[y * 16 + x] = 200;
    }
  }
  assert.equal(computeSsim(a, a, 16, 16), 1);
  assert.ok(computeSsim(a, b, 16, 16) < 0.85);

  // Edge contrast: crisp dark square > faded gray square
  assert.ok(computeEdgeContrast(a, 16, 16) > computeEdgeContrast(b, 16, 16));

  // Connected components: two separate dark blocks on transparent ground
  const img = makeRgba(16, 16, [0, 0, 0, 0]);
  paintRect(img, 2, 2, 4, 4, [17, 17, 17, 255]);
  paintRect(img, 10, 10, 4, 4, [17, 17, 17, 255]);
  const cc = computeConnectedComponents(img, [255, 255, 255]);
  assert.equal(cc.components, 2);
  assert.equal(cc.coverage, 32 / 256);

  // WCAG contrast: black on white is 21:1, pale gray fails 3:1
  assert.equal(Math.round(wcagContrastRatio([0, 0, 0], [255, 255, 255])), 21);
  const lightGood = computeGroundContrast(img, [255, 255, 255]);
  assert.equal(lightGood.passesWcag, true);
  assert.ok(lightGood.ratio > 15);

  const faintImg = makeRgba(16, 16, [0, 0, 0, 0]);
  paintRect(faintImg, 4, 4, 8, 8, [220, 220, 220, 255]);
  const lightBad = computeGroundContrast(faintImg, [255, 255, 255]);
  assert.equal(lightBad.passesWcag, false);
});

test("evaluateLogoSource distinguishes clean vs dirty fixtures statically", () => {
  const cleanHtml = fs.readFileSync(path.join(fixturesDir, "clean-kit.html"), "utf8");
  const dirtyHtml = fs.readFileSync(path.join(fixturesDir, "dirty-kit.html"), "utf8");

  const clean = evaluateLogoSource(cleanHtml, "clean-kit.html", { render: false });
  const dirty = evaluateLogoSource(dirtyHtml, "dirty-kit.html", { render: false });

  assert.equal(clean.checks.allFourPresent, true);
  assert.equal(clean.checks.allParse, true);
  assert.equal(clean.checks.noFiltersOrBlur, true);
  assert.equal(clean.checks.noGradientsInPrimary, true);
  assert.equal(clean.checks.noTextElements, true);
  assert.equal(clean.checks.noExternalRefs, true);
  assert.equal(clean.checks.faviconDistinct, true);
  assert.equal(clean.checks.monoSingleInk, true);

  assert.equal(dirty.checks.allFourPresent, false);
  assert.equal(dirty.checks.noFiltersOrBlur, false);
  assert.equal(dirty.checks.noGradientsInPrimary, false);
  assert.equal(dirty.checks.noTextElements, false);
  assert.equal(dirty.checks.noExternalRefs, false);
  assert.equal(dirty.checks.faviconDistinct, false);
  assert.equal(dirty.checks.monoSingleInk, false);
});

const noSkip = process.env.CI_NO_SKIP === "1";

test(
  "evaluateLogoFile renders clean and dirty fixtures with rsvg-convert",
  { skip: !noSkip && !hasRsvgConvert() ? "rsvg-convert not installed" : false },
  () => {
    assert.ok(hasRsvgConvert(), "CI_NO_SKIP=1 requires rsvg-convert (librsvg) to be installed");
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "logo-check-"));
    const clean = evaluateLogoFile(path.join(fixturesDir, "clean-kit.html"), out);
    assert.equal(clean.checks.passedCount, clean.checks.totalChecks);
    assert.equal(clean.checks.lightContrastPass, true);
    assert.equal(clean.checks.darkContrastPass, true);
    assert.equal(clean.checks.legibleAt16, true);
    assert.ok(fs.existsSync(path.join(out, "metrics.json")));
    assert.ok(fs.existsSync(path.join(out, "favicon-16.png")));

    const dirty = evaluateLogoFile(path.join(fixturesDir, "dirty-kit.html"));
    assert.ok(dirty.checks.passedCount < 5);
  },
);

test("published logo outputs, metrics, and blind verdicts are complete and leak-free", () => {
  const resultsDir = path.join(here, "results");
  const metrics = JSON.parse(fs.readFileSync(path.join(resultsDir, "logo-metrics.json"), "utf8"));
  const verdictsDoc = JSON.parse(fs.readFileSync(path.join(resultsDir, "logo-verdicts.json"), "utf8"));
  const briefs = ["l1-logo-tools", "l2-logo-bakery", "l3-logo-lab", "l4-logo-dial90"];

  for (const b of briefs) {
    assert.ok(metrics.logos[b], `missing metrics for ${b}`);
    assert.equal(metrics.logos[b]["neon-logo"].passedCount, 14);
    assert.ok(fs.existsSync(path.join(here, "logo-outputs", "sheets", `${b}.png`)));
    for (const arm of ["plain", "neon-logo", "opus"]) {
      const htmlPath = path.join(here, "logo-outputs", b, `${arm}.html`);
      assert.ok(fs.existsSync(htmlPath), `missing ${htmlPath}`);
      const content = fs.readFileSync(htmlPath, "utf8");
      assert.equal(/file:\/\/|\/Users\/|\/home\//.test(content), false, `local path leak in ${htmlPath}`);
    }
  }
  assert.ok(Array.isArray(verdictsDoc.verdicts) && verdictsDoc.verdicts.length >= 16);
});
