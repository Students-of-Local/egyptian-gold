import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const site = new URL("./site.ts", import.meta.url).pathname;
const fixtures = new URL("./fixtures/", import.meta.url).pathname;

// The spec's case table: [mode, fixture, rule ids in fails]. Each fixture is `good` with one thing
// changed, so the rule ids must match exactly: the change trips its own rule and nothing else.
const cases: Array<[string, string, string[]]> = [
  ["site", "good", []],
  ["site", "no-og-image", ["R2"]],
  ["site", "relative-og-image", ["R2"]],
  ["site", "svg-og-image", ["R2"]],
  ["site", "wrong-size", ["R2"]],
  ["site", "no-twitter-card", ["R3"]],
  ["site", "no-svg-icon", ["R4"]],
  ["site", "video-wrong-type", ["R5"]],
  ["site", "tiny-card-text", ["R6"]],
  ["site", "text-off-card", ["R6"]],
  ["site", "icon-gradient", ["R7"]],
  ["site", "csp-blocks-itself", ["R10"]],
  ["site", "no-csp", ["R10"]],
  ["site", "http-asset", ["R10"]],
  ["site", "invented-phone", ["R11"]],
  ["logo", "good", []],
  ["logo", "logo-gradient", ["R8"]],
  ["logo", "mono-two-colors", ["R8"]],
  ["logo", "mark-not-square", ["R8"]],
  ["logo", "mono-black", []],
  ["logo", "reversed-gradient", ["R8"]],
];

test("site.ts exits 2 on a usage error", () => {
  assert.equal(spawnSync(process.execPath, [site, "site"]).status, 2);
  assert.equal(spawnSync(process.execPath, [site, "sheet", "out.png", "2"]).status, 2);
});

const noSkip = process.env.CI_NO_SKIP === "1";

// Needs a browser: set CHROME to a Chrome or Chromium binary and install Playwright to run it.
test(
  "site.ts case table",
  { skip: !noSkip && !process.env.CHROME ? "set CHROME to run" : false, concurrency: 4 },
  async (t) => {
    assert.ok(process.env.CHROME, "CI_NO_SKIP=1 requires CHROME to point to a Chrome or Chromium binary");
    await Promise.all(
      cases.map(([mode, name, want]) =>
        t.test(`${mode} ${name}`, async () => {
          const out = fs.mkdtempSync(path.join(os.tmpdir(), `site-${mode}-${name}-`));
          await run(process.execPath, [site, mode, path.join(fixtures, mode, name), out]);
          const { fails } = JSON.parse(fs.readFileSync(path.join(out, "metrics.json"), "utf8")) as { fails: string[] };
          assert.deepEqual([...new Set(fails.map((f) => f.split(" ")[0]))], want, fails.join("; "));
          assert.ok(fs.existsSync(path.join(out, "sheet.png")), "sheet.png rendered");
        }),
      ),
    );
  },
);
