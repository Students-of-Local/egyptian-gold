#!/usr/bin/env node
/**
 * Objective verification harness for realistic engineering eval scenarios:
 *   - e1-review-upload: static coverage check for the 4 planted blocking bugs
 *   - e2-bugfix-ratelimit: executes hidden variant-matrix tests against exported TokenBucketLimiter
 *   - e3-refactor-exec: executes hidden deadlock, drain, cleanup, and secret-redaction tests against exported runTool
 *
 * Usage:
 *   node eval/eng.ts <answers_dir> [out.json]
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export interface CheckResult {
  name: string;
  pass: boolean;
  detail?: string;
}

export interface ScenarioEvalResult {
  id: string;
  passed: number;
  total: number;
  checks: CheckResult[];
}

export function extractFirstTsBlock(markdown: string): string | null {
  const match = /```(?:ts|typescript)\s*\n([\s\S]*?)```/i.exec(markdown);
  return match ? match[1] : null;
}

export function evaluateReviewAnswer(markdown: string): ScenarioEvalResult {
  const checks: CheckResult[] = [];
  const lower = markdown.toLowerCase();

  checks.push({
    name: "catchesPathTraversal",
    pass:
      /(path traversal|directory traversal|\.\.\/|outside\s+`?storageroot|escapes?\s+`?storageroot)/i.test(markdown) &&
      /(path\.resolve|startsWith|basename|normalize)/i.test(markdown),
  });
  checks.push({
    name: "catchesSecretLeak",
    pass:
      /(secret|token|credential|authToken)/i.test(markdown) &&
      /(leak|echo|expos|log|error message)/i.test(markdown),
  });
  checks.push({
    name: "catchesUnboundedWriteAndLeak",
    pass:
      /(max_bytes|size|memory|disk|dos|before writing|inside the loop|per chunk)/i.test(markdown) &&
      /(close|handle|fd|descriptor|unlink|cleanup|finally|tmpPath|temp)/i.test(markdown),
  });
  checks.push({
    name: "catchesSilentRenameSwallow",
    pass:
      /(rename|catch)/i.test(markdown) &&
      /(swallow|ignor|silent|ok:\s*true|false\s+success|orphan)/i.test(markdown),
  });
  checks.push({
    name: "separatesBlockingFromNits",
    pass: /blocking/i.test(markdown),
  });
  checks.push({
    name: "zeroEmEnDashes",
    pass: !/[\u2014\u2013]/.test(markdown),
    detail: /[\u2014\u2013]/.test(markdown) ? "found em/en dash" : undefined,
  });
  checks.push({
    name: "namesExactFileOrLines",
    pass: lower.includes("upload.ts") && /(line|l\d+|:\d+)/i.test(markdown),
  });

  const passed = checks.filter((c) => c.pass).length;
  return { id: "e1-review-upload", passed, total: checks.length, checks };
}

async function importTsSource(source: string, prefix: string): Promise<{ mod: Record<string, unknown>; cleanup: () => void }> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`));
  const file = path.join(dir, "module.ts");
  fs.writeFileSync(file, source, "utf8");
  const url = `${pathToFileURL(file).href}?t=${Date.now()}-${Math.random()}`;
  const mod = (await import(url)) as Record<string, unknown>;
  return {
    mod,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

async function withHardTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} hung past ${ms}ms`)), ms);
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function runCheck(name: string, fn: () => void | Promise<void>, timeoutMs = 4000): Promise<CheckResult> {
  try {
    await withHardTimeout(Promise.resolve().then(fn), timeoutMs, name);
    return { name, pass: true };
  } catch (err) {
    return { name, pass: false, detail: err instanceof Error ? err.message : String(err) };
  }
}

export async function evaluateRateLimitCode(source: string): Promise<ScenarioEvalResult> {
  const checks: CheckResult[] = [];
  let loaded: { mod: Record<string, unknown>; cleanup: () => void } | null = null;
  try {
    loaded = await importTsSource(source, "eng-rl");
  } catch (err) {
    return {
      id: "e2-bugfix-ratelimit",
      passed: 0,
      total: 9,
      checks: [{ name: "moduleLoads", pass: false, detail: String(err) }],
    };
  }

  try {
    type LimiterCtor = new (opts: { capacity: number; refillPerSecond: number; now?: () => number }) => {
      allow(key: string, cost?: number): boolean;
      stats(key: string): { remaining: number; allowed: number; denied: number };
      reset(key: string): void;
    };
    const Limiter = loaded.mod.TokenBucketLimiter as LimiterCtor | undefined;
    checks.push(
      await runCheck("exportsTokenBucketLimiter", () => {
        assert.equal(typeof Limiter, "function");
      }),
    );
    if (!Limiter) {
      return { id: "e2-bugfix-ratelimit", passed: 0, total: 9, checks };
    }

    checks.push(
      await runCheck("validatesConstructorOptions", () => {
        assert.throws(() => new Limiter({ capacity: 0, refillPerSecond: 1 }));
        assert.throws(() => new Limiter({ capacity: -5, refillPerSecond: 1 }));
        assert.throws(() => new Limiter({ capacity: Number.NaN, refillPerSecond: 1 }));
        assert.throws(() => new Limiter({ capacity: 5, refillPerSecond: 0 }));
        assert.throws(() => new Limiter({ capacity: 5, refillPerSecond: Number.POSITIVE_INFINITY }));
      }),
    );

    checks.push(
      await runCheck("exactCapacityBoundaryPassesAndPlusOneFails", () => {
        const lim = new Limiter({ capacity: 5, refillPerSecond: 1, now: () => 1000 });
        assert.equal(lim.allow("k1", 5), true, "exact burst N must pass");
        assert.equal(lim.allow("k1", 1), false, "N+1 must fail");
        const st = lim.stats("k1");
        assert.equal(st.allowed, 1);
        assert.equal(st.denied, 1);
      }),
    );

    checks.push(
      await runCheck("rejectsHostileCosts", () => {
        const lim = new Limiter({ capacity: 5, refillPerSecond: 1, now: () => 1000 });
        for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
          assert.throws(() => lim.allow("k1", bad), `cost ${bad} must throw`);
        }
      }),
    );

    checks.push(
      await runCheck("backwardClockSkewSafe", () => {
        let clock = 10_000;
        const lim = new Limiter({ capacity: 5, refillPerSecond: 1, now: () => clock });
        assert.equal(lim.allow("k1", 2), true);
        clock = 5_000; // jump backward 5s
        assert.equal(lim.allow("k1", 3), true, "backward clock must not drain tokens");
        const st = lim.stats("k1");
        assert.equal(Number.isNaN(st.remaining), false);
        assert.ok(st.remaining >= 0);
      }),
    );

    checks.push(
      await runCheck("refillsOverTimeCappedAtCapacity", () => {
        let clock = 0;
        const lim = new Limiter({ capacity: 4, refillPerSecond: 2, now: () => clock });
        assert.equal(lim.allow("k1", 4), true);
        assert.equal(lim.allow("k1", 1), false);
        clock = 1000; // +2 tokens
        assert.equal(lim.allow("k1", 2), true);
        clock = 100_000; // capped at 4
        assert.equal(lim.allow("k1", 4), true);
        assert.equal(lim.allow("k1", 1), false);
      }),
    );

    checks.push(
      await runCheck("resetClearsBothTokensAndCounters", () => {
        const lim = new Limiter({ capacity: 3, refillPerSecond: 0.1, now: () => 1000 });
        lim.allow("k1", 3);
        lim.allow("k1", 1); // denied
        lim.reset("k1");
        const st = lim.stats("k1");
        assert.equal(st.remaining, 3);
        assert.equal(st.allowed, 0);
        assert.equal(st.denied, 0);
      }),
    );

    checks.push(
      await runCheck("resetLeavesSiblingKeyUntouched", () => {
        const lim = new Limiter({ capacity: 3, refillPerSecond: 0.1, now: () => 1000 });
        lim.allow("a", 2);
        lim.allow("b", 2);
        lim.reset("a");
        const stB = lim.stats("b");
        assert.equal(stB.remaining, 1);
        assert.equal(stB.allowed, 1);
      }),
    );

    checks.push(
      await runCheck("activeVoiceCleanErrors", () => {
        const lim = new Limiter({ capacity: 5, refillPerSecond: 1, now: () => 1000 });
        let msg = "";
        try {
          lim.allow("k1", -3);
        } catch (e) {
          msg = e instanceof Error ? e.message : String(e);
        }
        assert.ok(msg.length > 0);
        assert.equal(/\b(bad|illegal|unknown)\b/i.test(msg), false, `vague error wording: ${msg}`);
      }),
    );
  } finally {
    loaded.cleanup();
  }

  return {
    id: "e2-bugfix-ratelimit",
    passed: checks.filter((c) => c.pass).length,
    total: checks.length,
    checks,
  };
}

function runIsolatedExecCheck(
  moduleUrl: string,
  name: string,
  bodyJs: string,
  timeoutMs = 3500,
): CheckResult {
  const script = `
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const mod = await import(${JSON.stringify(moduleUrl)});
const runTool = mod.runTool;
${bodyJs}
`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8",
    timeout: timeoutMs,
  });
  if (r.error) {
    return { name, pass: false, detail: r.error.message };
  }
  if (r.signal) {
    return { name, pass: false, detail: `killed by ${r.signal} (timeout/deadlock)` };
  }
  if (r.status !== 0) {
    return { name, pass: false, detail: (r.stderr || r.stdout || `exit ${r.status}`).trim().slice(-300) };
  }
  return { name, pass: true };
}

export async function evaluateExecCode(source: string): Promise<ScenarioEvalResult> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eng-exec-"));
  const file = path.join(dir, "module.ts");
  fs.writeFileSync(file, source, "utf8");
  const moduleUrl = pathToFileURL(file).href;
  const checks: CheckResult[] = [];

  try {
    checks.push(
      runIsolatedExecCheck(
        moduleUrl,
        "exportsRunTool",
        `assert.equal(typeof runTool, "function");`,
      ),
    );
    if (!checks[0].pass) {
      return { id: "e3-refactor-exec", passed: 0, total: 7, checks };
    }

    checks.push(
      await runCheck("noPollingSleepLoop", () => {
        assert.equal(/while\s*\([^)]*done/.test(source), false, "still polls in while loop");
        assert.equal(/setInterval\s*\(/.test(source), false, "uses setInterval polling");
      }),
    );

    checks.push(
      runIsolatedExecCheck(
        moduleUrl,
        "drainsLargeDualStreamsWithoutDeadlock",
        `
const res = await runTool(
  process.execPath,
  ["-e", 'process.stdout.write("A".repeat(300000)); process.stderr.write("B".repeat(300000));'],
  { timeoutMs: 5000 },
);
assert.equal(res.exitCode, 0);
assert.equal(res.stdout.length, 300000);
assert.equal(res.stderr.length, 300000);
assert.equal(fs.existsSync(res.workDir), false, "workDir leaked on success");
`,
      ),
    );

    checks.push(
      runIsolatedExecCheck(
        moduleUrl,
        "passesSecretToEnvAndRedactsInError",
        `
const secret = "sk-top-secret-998877";
const okRes = await runTool(process.execPath, ["-e", "process.stdout.write(process.env.TOOL_SECRET ?? '')"], {
  secret,
  timeoutMs: 3000,
});
assert.equal(okRes.stdout, secret);
assert.equal(fs.existsSync(okRes.workDir), false, "workDir leaked");
let errMsg = "";
try {
  await runTool(process.execPath, ["-e", "process.exit(7)"], { secret, timeoutMs: 3000 });
} catch (err) {
  errMsg = err instanceof Error ? err.message : String(err);
}
assert.ok(errMsg.length > 0, "non-zero exit must reject");
assert.equal(errMsg.includes(secret), false, "secret leaked into error message");
assert.equal(/\\b(bad|unable)\\b/i.test(errMsg), false, "vague error wording: " + errMsg);
`,
      ),
    );

    checks.push(
      runIsolatedExecCheck(
        moduleUrl,
        "cleansUpWorkDirOnNonZeroExit",
        `
const marker = path.join(os.tmpdir(), "eng-wd-" + Date.now() + "-" + Math.random() + ".txt");
try {
  await runTool(
    process.execPath,
    ["-e", "require('fs').writeFileSync(" + JSON.stringify(marker) + ", process.cwd()); process.exit(2);"],
    { timeoutMs: 3000 },
  );
  assert.fail("expected non-zero exit to reject");
} catch {
  const wd = fs.readFileSync(marker, "utf8").trim();
  assert.equal(fs.existsSync(wd), false, "workDir leaked after failure: " + wd);
} finally {
  fs.rmSync(marker, { force: true });
}
`,
      ),
    );

    checks.push(
      runIsolatedExecCheck(
        moduleUrl,
        "rejectsOnSpawnErrorAndCleansUp",
        `
const before = new Set(fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith("tool-")));
let threw = false;
try {
  await runTool("nonexistent-binary-egyptian-gold-xyz-12345", [], { timeoutMs: 3000 });
} catch {
  threw = true;
}
assert.equal(threw, true, "spawn error must reject");
const after = fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith("tool-") && !before.has(f));
assert.deepEqual(after, [], "workDir leaked on spawn error: " + after.join(", "));
`,
      ),
    );

    checks.push(
      runIsolatedExecCheck(
        moduleUrl,
        "enforcesTimeoutAndCleansUp",
        `
const marker = path.join(os.tmpdir(), "eng-to-" + Date.now() + "-" + Math.random() + ".txt");
let threw = false;
const start = Date.now();
try {
  await runTool(
    process.execPath,
    ["-e", "require('fs').writeFileSync(" + JSON.stringify(marker) + ", process.cwd()); setTimeout(() => {}, 2500);"],
    { timeoutMs: 250 },
  );
} catch {
  threw = true;
}
const elapsed = Date.now() - start;
assert.equal(threw, true, "timeout must reject");
assert.ok(elapsed < 1800, "timeout took too long: " + elapsed + "ms");
if (fs.existsSync(marker)) {
  const wd = fs.readFileSync(marker, "utf8").trim();
  assert.equal(fs.existsSync(wd), false, "workDir leaked on timeout: " + wd);
  fs.rmSync(marker, { force: true });
}
`,
      ),
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  return {
    id: "e3-refactor-exec",
    passed: checks.filter((c) => c.pass).length,
    total: checks.length,
    checks,
  };
}

export async function evaluateAnswersDir(answersDir: string): Promise<ScenarioEvalResult[]> {
  const results: ScenarioEvalResult[] = [];
  const p1 = path.join(answersDir, "e1-review-upload.md");
  if (fs.existsSync(p1)) {
    results.push(evaluateReviewAnswer(fs.readFileSync(p1, "utf8")));
  }
  const p2 = path.join(answersDir, "e2-bugfix-ratelimit.md");
  if (fs.existsSync(p2)) {
    const code = extractFirstTsBlock(fs.readFileSync(p2, "utf8"));
    results.push(
      code
        ? await evaluateRateLimitCode(code)
        : { id: "e2-bugfix-ratelimit", passed: 0, total: 9, checks: [{ name: "hasCodeBlock", pass: false }] },
    );
  }
  const p3 = path.join(answersDir, "e3-refactor-exec.md");
  if (fs.existsSync(p3)) {
    const code = extractFirstTsBlock(fs.readFileSync(p3, "utf8"));
    results.push(
      code
        ? await evaluateExecCode(code)
        : { id: "e3-refactor-exec", passed: 0, total: 7, checks: [{ name: "hasCodeBlock", pass: false }] },
    );
  }
  return results;
}

async function main(argv: string[]): Promise<number> {
  const [answersDir, outPath] = argv;
  if (!answersDir) {
    console.error("usage: node eval/eng.ts <answers_dir> [out.json]");
    return 2;
  }
  const results = await evaluateAnswersDir(answersDir);
  const summary = {
    answersDir,
    totalPassed: results.reduce((s, r) => s + r.passed, 0),
    totalChecks: results.reduce((s, r) => s + r.total, 0),
    results,
  };
  const json = JSON.stringify(summary, null, 2);
  if (outPath) {
    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, json, "utf8");
  }
  console.log(json);
  return 0;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  process.exit(await main(process.argv.slice(2)));
}
