import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  evaluateAnswersDir,
  evaluateExecCode,
  evaluateRateLimitCode,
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

test("evaluateAnswersDir rejects missing directory", async () => {
  await assert.rejects(() => evaluateAnswersDir(path.join(here, "does-not-exist-xyz")), /does not exist/);
});

test("evaluateRateLimitCode fails buggy starter and subtle skew/crash bugs, passes fixed code", async () => {
  const starter = extractFirstTsBlock(scenarios[1].prompt);
  assert.ok(starter);
  const badRes = await evaluateRateLimitCode(starter);
  assert.ok(badRes.passed < badRes.total, `expected buggy starter to fail checks, got ${badRes.passed}/${badRes.total}`);

  // Candidate that calls process.exit(0) must be isolated and fail cleanly rather than exiting the test runner
  const killer = await evaluateRateLimitCode(`process.exit(0); export class TokenBucketLimiter {}`);
  assert.equal(killer.passed, 0);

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

test("evaluateExecCode catches non-rejecting exit, unkilled timeout, and starter bugs, passes fixed code", async () => {
  const starter = extractFirstTsBlock(scenarios[2].prompt);
  assert.ok(starter);
  const badRes = await evaluateExecCode(starter);
  assert.ok(badRes.passed < badRes.total, `expected buggy starter to fail checks, got ${badRes.passed}/${badRes.total}`);

  // Candidate that resolves exitCode: 2 instead of rejecting must FAIL cleansUpWorkDirOnNonZeroExit
  const resolvingNonZero = await evaluateExecCode(`
export async function runTool() {
  return { stdout: "", stderr: "", exitCode: 2, workDir: "/nonexistent" };
}`);
  const nzCheck = resolvingNonZero.checks.find((c) => c.name === "cleansUpWorkDirOnNonZeroExit");
  assert.equal(nzCheck?.pass, false);

  // Candidate that throws immediately without spawning must FAIL enforcesTimeoutKillsChildAndCleansUp
  const immediateThrow = await evaluateExecCode(`
export async function runTool() {
  throw new Error("boom before spawn");
}`);
  const toCheck = immediateThrow.checks.find((c) => c.name === "enforcesTimeoutKillsChildAndCleansUp");
  assert.equal(toCheck?.pass, false);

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
