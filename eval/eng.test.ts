import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  evaluateAnswersDir,
  evaluateExecCode,
  evaluateRateLimitCode,
  extractFirstTsBlock,
  hasPollingLoopAst,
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

test("extractFirstTsBlock handles info-string titles and mts fences", () => {
  const md = 'Intro\n```ts title="ratelimit.ts"\nexport const x = 1;\n```\n```ts\nexport const y = 2;\n```';
  assert.equal(extractFirstTsBlock(md), "export const x = 1;\n");
  const mts = "```mts\nexport const z = 3;\n```";
  assert.equal(extractFirstTsBlock(mts), "export const z = 3;\n");
});

test("evaluateAnswersDir rejects missing directory and reports missing or fence-less files", async () => {
  await assert.rejects(() => evaluateAnswersDir(path.join(here, "does-not-exist-xyz")), /does not exist/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eng-dir-"));
  try {
    fs.writeFileSync(path.join(dir, "e2-bugfix-ratelimit.md"), "No code fence here", "utf8");
    const res = await evaluateAnswersDir(dir);
    assert.equal(res.length, 2);
    assert.equal(res[0].passed, 0);
    assert.equal(res[0].checks[0].name, "hasCodeBlock");
    assert.equal(res[1].passed, 0);
    assert.equal(res[1].checks[0].name, "fileExists");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("hasPollingLoopAst allows non-polling while loops before setTimeout and catches polling loops", () => {
  const validWithWhile = `
function redact(msg: string, secret: string) {
  while (msg.includes(secret)) { msg = msg.replace(secret, "[REDACTED]"); }
  return msg;
}
export function runTool() {
  const t = setTimeout(() => {}, 100);
  return { t, redact };
}`;
  assert.equal(hasPollingLoopAst(validWithWhile), false);
  assert.equal(hasPollingLoopAst(`while (!done) { await new Promise((r) => setTimeout(r, 50)); }`), true);
  assert.equal(hasPollingLoopAst(`do { await new Promise((r) => setTimeout(r, 10)); } while (!done);`), true);
  assert.equal(hasPollingLoopAst(`const iv = setInterval(() => {}, 50);`), true);
});

test("evaluateRateLimitCode terminates SIGTERM-trapping hanging candidate cleanly via SIGKILL", async () => {
  const start = Date.now();
  const res = await evaluateRateLimitCode(`
process.on("SIGTERM", () => {});
setTimeout(() => {}, 60000);
export class TokenBucketLimiter {}
`);
  assert.equal(res.passed, 0);
  assert.ok(Date.now() - start < 8000, "SIGTERM-trapping candidate should be SIGKILLed promptly");
});

test("evaluateRateLimitCode fails starter, process.exit(0), and skew regressions; passes idiomatic TS", async () => {
  const starter = extractFirstTsBlock(scenarios[1].prompt);
  assert.ok(starter);
  const badRes = await evaluateRateLimitCode(starter);
  const badNames = new Set(badRes.checks.filter((c) => !c.pass).map((c) => c.name));
  for (const expectedFail of [
    "validatesConstructorOptions",
    "exactCapacityBoundaryPassesAndPlusOneFails",
    "rejectsHostileCosts",
    "backwardClockSkewAndRecoverySafe",
    "resetClearsBothTokensAndCounters",
  ]) {
    assert.ok(badNames.has(expectedFail), `expected starter to fail ${expectedFail}`);
  }

  const killer = await evaluateRateLimitCode(`process.exit(0); export class TokenBucketLimiter {}`);
  assert.equal(killer.passed, 0);

  // Uses parameter properties and non-type-only style TS features (transpiled cleanly)
  const fixed = `
export interface LimiterOptions {
  capacity: number;
  refillPerSecond: number;
  now?: () => number;
}
export class TokenBucketLimiter {
  private buckets = new Map<string, { tokens: number; lastMs: number }>();
  private counters = new Map<string, { allowed: number; denied: number }>();
  private capacity: number;
  private refillPerSecond: number;
  private now: () => number;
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

test("evaluateExecCode catches starter, non-rejecting exit, unkilled timeout, and pre-spawn throw; passes fixed TS", async () => {
  const starter = extractFirstTsBlock(scenarios[2].prompt);
  assert.ok(starter);
  const badRes = await evaluateExecCode(starter);
  const badNames = new Set(badRes.checks.filter((c) => !c.pass).map((c) => c.name));
  for (const expectedFail of [
    "noPollingSleepLoop",
    "drainsLargeDualStreamsWithoutDeadlock",
    "passesSecretToEnvAndRedactsInError",
    "enforcesTimeoutKillsChildAndCleansUp",
  ]) {
    assert.ok(badNames.has(expectedFail), `expected starter to fail ${expectedFail}`);
  }

  const resolvingNonZero = await evaluateExecCode(`
export async function runTool() {
  return { stdout: "", stderr: "", exitCode: 2, workDir: "/nonexistent" };
}`);
  assert.equal(resolvingNonZero.checks.find((c) => c.name === "cleansUpWorkDirOnNonZeroExit")?.pass, false);

  const immediateThrow = await evaluateExecCode(`
export async function runTool() {
  throw new Error("boom before spawn");
}`);
  assert.equal(immediateThrow.checks.find((c) => c.name === "enforcesTimeoutKillsChildAndCleansUp")?.pass, false);

  // Rejects on timeout without killing child must FAIL enforcesTimeoutKillsChildAndCleansUp
  const unkilledTimeout = await evaluateExecCode(`
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
export async function runTool(cmd: string, args: string[], opts: { timeoutMs?: number } = {}) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "tool-"));
  const child = spawn(cmd, args, { cwd: workDir, stdio: "ignore" });
  child.unref();
  return await new Promise((_resolve, reject) => {
    setTimeout(() => {
      fs.rmSync(workDir, { recursive: true, force: true });
      reject(new Error("timed out without kill"));
    }, opts.timeoutMs ?? 500);
  });
}`);
  assert.equal(unkilledTimeout.checks.find((c) => c.name === "enforcesTimeoutKillsChildAndCleansUp")?.pass, false);

  // Idiomatic TS with non-`type` SpawnOptions import and explanatory comment mentioning while (!done)
  const fixed = `
import { spawn, SpawnOptions } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Replaced while (!done) polling and setInterval() with close event draining
export async function runTool(
  cmd: string,
  args: string[],
  opts: { env?: Record<string, string>; secret?: string; timeoutMs?: number } = {},
) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "tool-"));
  const spawnOpts: SpawnOptions = {
    cwd: workDir,
    env: { ...process.env, ...opts.env, ...(opts.secret ? { TOOL_SECRET: opts.secret } : {}) },
  };
  try {
    return await new Promise<{ stdout: string; stderr: string; exitCode: number; workDir: string }>((resolve, reject) => {
      const child = spawn(cmd, args, spawnOpts);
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
      child.stdout?.on("data", (c: Buffer) => outChunks.push(c));
      child.stderr?.on("data", (c: Buffer) => errChunks.push(c));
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
