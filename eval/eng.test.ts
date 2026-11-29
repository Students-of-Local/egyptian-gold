import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  evaluateExecCode,
  evaluateRateLimitCode,
  evaluateReviewAnswer,
  extractFirstTsBlock,
} from "./eng.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const scenarios = JSON.parse(
  fs.readFileSync(path.join(here, "eng", "scenarios.json"), "utf8"),
) as Array<{ id: string; prompt: string; key: string }>;

test("eng scenarios are valid and match starter code", () => {
  assert.deepEqual(
    scenarios.map((s) => s.id),
    ["e1-review-upload", "e2-bugfix-ratelimit", "e3-refactor-exec"],
  );
  for (const s of scenarios) {
    assert.ok(s.prompt.length > 100);
    assert.ok(s.key.length > 100);
  }
});

test("evaluateReviewAnswer distinguishes weak vs thorough review", () => {
  const weak = "Looks mostly good, maybe add a unit test for upload.ts.";
  const weakRes = evaluateReviewAnswer(weak);
  assert.ok(weakRes.passed <= 2);

  const thorough = [
    "Blocking bugs:",
    "1. src/upload.ts:24 path traversal via path.join(storageRoot, req.name); use path.resolve and startsWith(root + path.sep).",
    "2. src/upload.ts:21 secret leak echoes req.authToken in the error message.",
    "3. src/upload.ts:29 unbounded writes before MAX_BYTES check and leaked handle/tmpPath without close/unlink in finally.",
    "4. src/upload.ts:39 empty catch swallows rename errors and returns ok: true with orphaned temp file.",
  ].join("\n");
  const goodRes = evaluateReviewAnswer(thorough);
  assert.equal(goodRes.passed, goodRes.total);
});

test("evaluateRateLimitCode fails buggy starter code and passes fixed implementation", async () => {
  const starter = extractFirstTsBlock(scenarios[1].prompt);
  assert.ok(starter);
  const badRes = await evaluateRateLimitCode(starter);
  assert.ok(badRes.passed < badRes.total, `expected buggy starter to fail checks, got ${badRes.passed}/${badRes.total}`);

  const fixed = `
export interface LimiterOptions {
  capacity: number;
  refillPerSecond: number;
  now?: () => number;
}
export class TokenBucketLimiter {
  private capacity: number;
  private refillPerSecond: number;
  private now: () => number;
  private buckets = new Map<string, { tokens: number; lastMs: number }>();
  private counters = new Map<string, { allowed: number; denied: number }>();
  constructor(opts: LimiterOptions) {
    if (!Number.isFinite(opts.capacity) || opts.capacity <= 0) {
      throw new RangeError(\`Limiter capacity must be a positive finite number, received \${opts.capacity}\`);
    }
    if (!Number.isFinite(opts.refillPerSecond) || opts.refillPerSecond <= 0) {
      throw new RangeError(\`Limiter refillPerSecond must be a positive finite number, received \${opts.refillPerSecond}\`);
    }
    this.capacity = opts.capacity;
    this.refillPerSecond = opts.refillPerSecond;
    this.now = opts.now ?? Date.now;
  }
  allow(key: string, cost = 1): boolean {
    if (!Number.isFinite(cost) || cost <= 0) {
      throw new RangeError(\`Token request cost must be a positive finite number, received \${cost}\`);
    }
    const t = this.now();
    const b = this.buckets.get(key) ?? { tokens: this.capacity, lastMs: t };
    const elapsedSec = Math.max(0, t - b.lastMs) / 1000;
    b.tokens = Math.min(this.capacity, b.tokens + elapsedSec * this.refillPerSecond);
    b.lastMs = Math.max(b.lastMs, t);
    this.buckets.set(key, b);
    const c = this.counters.get(key) ?? { allowed: 0, denied: 0 };
    if (b.tokens >= cost) {
      b.tokens -= cost;
      c.allowed += 1;
      this.counters.set(key, c);
      return true;
    }
    c.denied += 1;
    this.counters.set(key, c);
    return false;
  }
  stats(key: string) {
    const b = this.buckets.get(key);
    const c = this.counters.get(key) ?? { allowed: 0, denied: 0 };
    const remaining = b
      ? Math.min(this.capacity, b.tokens + (Math.max(0, this.now() - b.lastMs) / 1000) * this.refillPerSecond)
      : this.capacity;
    return { remaining, allowed: c.allowed, denied: c.denied };
  }
  reset(key: string): void {
    this.buckets.delete(key);
    this.counters.delete(key);
  }
}`;
  const goodRes = await evaluateRateLimitCode(fixed);
  assert.equal(goodRes.passed, goodRes.total, JSON.stringify(goodRes.checks));
});

test("evaluateExecCode fails buggy starter code and passes fixed implementation", async () => {
  const starter = extractFirstTsBlock(scenarios[2].prompt);
  assert.ok(starter);
  const badRes = await evaluateExecCode(starter);
  assert.ok(badRes.passed < badRes.total, `expected buggy starter to fail checks, got ${badRes.passed}/${badRes.total}`);

  const fixed = `
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export async function runTool(
  cmd: string,
  args: string[],
  opts: { env?: Record<string, string>; secret?: string; timeoutMs?: number } = {},
) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "tool-"));
  try {
    return await new Promise<{ stdout: string; stderr: string; exitCode: number; workDir: string }>((resolve, reject) => {
      const child = spawn(cmd, args, {
        cwd: workDir,
        env: { ...process.env, ...opts.env, ...(opts.secret ? { TOOL_SECRET: opts.secret } : {}) },
      });
      const outChunks: Buffer[] = [];
      const errChunks: Buffer[] = [];
      let settled = false;
      let timedOut = false;
      const timer = opts.timeoutMs
        ? setTimeout(() => {
            timedOut = true;
            child.kill("SIGKILL");
          }, opts.timeoutMs)
        : null;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        fn();
      };
      child.stdout.on("data", (c: Buffer) => outChunks.push(c));
      child.stderr.on("data", (c: Buffer) => errChunks.push(c));
      child.on("error", (err) => {
        finish(() => reject(new Error(\`Process "\${cmd}" failed to start: \${err.message}\`)));
      });
      child.on("close", (code, signal) => {
        const stdout = Buffer.concat(outChunks).toString("utf8");
        const stderr = Buffer.concat(errChunks).toString("utf8");
        if (timedOut) {
          finish(() => reject(new Error(\`Process "\${cmd}" timed out after \${opts.timeoutMs}ms\`)));
          return;
        }
        if (code !== 0) {
          finish(() => reject(new Error(\`Process "\${cmd}" exited with code \${code ?? "null"} (signal \${signal ?? "none"})\`)));
          return;
        }
        finish(() => resolve({ stdout, stderr, exitCode: 0, workDir }));
      });
    });
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}`;
  const goodRes = await evaluateExecCode(fixed);
  assert.equal(goodRes.passed, goodRes.total, JSON.stringify(goodRes.checks));
});
