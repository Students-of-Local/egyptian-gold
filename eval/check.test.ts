import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const fixtures = new URL("./fixtures/clip/", import.meta.url);
const check = new URL("./check.ts", import.meta.url);

// Clipped text per width: [390px, 1280px]. Hidden boxes clip on either axis; text inside a scroller
// stays reachable even when the body hides overflow; screen-reader-only text is hidden on purpose.
const expected: Record<string, [number, number]> = {
  sideways: [1, 1],
  vertical: [1, 1],
  scroller: [0, 0],
  bodyhidden: [1, 0],
  bodyscroller: [0, 0],
  sronly: [0, 0],
  clean: [0, 0],
};

const noSkip = process.env.CI_NO_SKIP === "1";

// Needs a browser: set CHROME to a Chrome or Chromium binary and install Playwright to run it.
test(
  "check.ts counts text cut off by hidden overflow",
  { skip: !noSkip && !process.env.CHROME ? "set CHROME to run" : false },
  () => {
    assert.ok(process.env.CHROME, "CI_NO_SKIP=1 requires CHROME to point to a Chrome or Chromium binary");
    for (const [name, [phone, desktop]] of Object.entries(expected)) {
      const out = fs.mkdtempSync(path.join(os.tmpdir(), "clip-"));
      execFileSync(process.execPath, [check.pathname, "page", new URL(`${name}.html`, fixtures).pathname, out], { stdio: "ignore" });
      const m = JSON.parse(fs.readFileSync(path.join(out, "metrics.json"), "utf8"));
      assert.deepEqual([m["390"].clippedText, m["1280"].clippedText], [phone, desktop], name);
    }
  },
);
