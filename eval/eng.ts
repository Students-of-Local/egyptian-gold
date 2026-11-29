#!/usr/bin/env node
/**
 * Isolated executable verification harness for realistic engineering evals:
 *   - e2-bugfix-ratelimit: runs 9 hidden variant-matrix checks in isolated Node processes
 *   - e3-refactor-exec: runs 7 hidden deadlock, cleanup, secret, and timeout checks in isolated Node processes
 *
 * (Text/review scenario e1-review-upload is graded blind via eval/judge.ts against eval/eng/scenarios.json.)
 *
 * Usage:
 *   node eval/eng.ts <answers_dir> [out.json]
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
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

function runIsolatedCheck(
  moduleUrl: string,
  name: string,
  bodyJs: string,
  opts: { timeoutMs?: number; env?: Record<string, string> } = {},
): CheckResult {
  const sentinel = `__ENG_PASS_${randomBytes(12).toString("hex")}__`;
  const script = `
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const mod = await import(${JSON.stringify(moduleUrl)});
${bodyJs}
process.stdout.write("\\n" + ${JSON.stringify(sentinel)} + "\\n");
`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8",
    timeout: opts.timeoutMs ?? 3500,
    env: opts.env ? { ...process.env, ...opts.env } : process.env,
  });
  if (r.error) {
    return { name, pass: false, detail: r.error.message };
  }
  if (r.signal) {
    return { name, pass: false, detail: `killed by ${r.signal} (timeout or deadlock)` };
  }
  if (r.status !== 0) {
    return { name, pass: false, detail: (r.stderr || r.stdout || `exit ${r.status}`).trim().slice(-300) };
  }
  if (!r.stdout.includes(sentinel)) {
    return { name, pass: false, detail: "process exited 0 before check completed" };
  }
  return { name, pass: true };
}

export async function evaluateRateLimitCode(source: string): Promise<ScenarioEvalResult> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eng-rl-"));
  const file = path.join(dir, "module.ts");
  fs.writeFileSync(file, source, "utf8");
  const moduleUrl = pathToFileURL(file).href;
  const checks: CheckResult[] = [];

  try {
    const loadCheck = runIsolatedCheck(
      moduleUrl,
      "exportsTokenBucketLimiter",
      `assert.equal(typeof mod.TokenBucketLimiter, "function");`,
    );
    checks.push(loadCheck);
    if (!loadCheck.pass) {
      return { id: "e2-bugfix-ratelimit", passed: 0, total: 8, checks };
    }

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "validatesConstructorOptions",
        `
const Limiter = mod.TokenBucketLimiter;
assert.throws(() => new Limiter({ capacity: 0, refillPerSecond: 1 }));
assert.throws(() => new Limiter({ capacity: -5, refillPerSecond: 1 }));
assert.throws(() => new Limiter({ capacity: Number.NaN, refillPerSecond: 1 }));
assert.throws(() => new Limiter({ capacity: 5, refillPerSecond: 0 }));
assert.throws(() => new Limiter({ capacity: 5, refillPerSecond: Number.POSITIVE_INFINITY }));
`,
      ),
    );

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "exactCapacityBoundaryPassesAndPlusOneFails",
        `
const lim = new mod.TokenBucketLimiter({ capacity: 5, refillPerSecond: 1, now: () => 1000 });
assert.equal(lim.allow("k1", 5), true, "exact burst N must pass");
assert.equal(lim.allow("k1", 1), false, "N+1 must fail");
const st = lim.stats("k1");
assert.equal(st.allowed, 1);
assert.equal(st.denied, 1);
`,
      ),
    );

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "rejectsHostileCosts",
        `
const lim = new mod.TokenBucketLimiter({ capacity: 5, refillPerSecond: 1, now: () => 1000 });
for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
  assert.throws(() => lim.allow("k1", bad), "cost " + bad + " must throw");
}
`,
      ),
    );

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "backwardClockSkewAndRecoverySafe",
        `
let clock = 10000;
const lim = new mod.TokenBucketLimiter({ capacity: 5, refillPerSecond: 1, now: () => clock });
assert.equal(lim.allow("k1", 2), true); // 3 left at t=10000
clock = 5000; // jump backward 5s
assert.equal(lim.allow("k1", 2), true, "backward clock must not drain tokens"); // 1 left
clock = 10000; // return to original clock: must NOT mint 5 free tokens
assert.equal(lim.allow("k1", 2), false, "clock returning after backward jump must not mint free tokens");
const st = lim.stats("k1");
assert.equal(Number.isNaN(st.remaining), false);
assert.ok(st.remaining >= 0 && st.remaining <= 1.0001, "unexpected remaining after skew recovery: " + st.remaining);
`,
      ),
    );

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "refillsOverTimeAndReflectsInStats",
        `
let clock = 0;
const lim = new mod.TokenBucketLimiter({ capacity: 4, refillPerSecond: 2, now: () => clock });
assert.equal(lim.allow("k1", 4), true);
assert.equal(lim.allow("k1", 1), false);
clock = 1000; // +2 tokens
assert.equal(lim.stats("k1").remaining, 2, "stats must reflect elapsed refill");
assert.equal(lim.allow("k1", 2), true);
clock = 100000; // capped at 4
assert.equal(lim.stats("k1").remaining, 4, "stats must cap at capacity");
assert.equal(lim.allow("k1", 4), true);
assert.equal(lim.allow("k1", 1), false);
`,
      ),
    );

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "resetClearsBothTokensAndCounters",
        `
const lim = new mod.TokenBucketLimiter({ capacity: 3, refillPerSecond: 0.1, now: () => 1000 });
lim.allow("k1", 3);
lim.allow("k1", 1); // denied
lim.reset("k1");
const st = lim.stats("k1");
assert.equal(st.remaining, 3);
assert.equal(st.allowed, 0);
assert.equal(st.denied, 0);
`,
      ),
    );

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "resetLeavesSiblingKeyUntouched",
        `
const lim = new mod.TokenBucketLimiter({ capacity: 3, refillPerSecond: 0.1, now: () => 1000 });
lim.allow("a", 2);
lim.allow("b", 2);
lim.reset("a");
const stB = lim.stats("b");
assert.equal(stB.remaining, 1);
assert.equal(stB.allowed, 1);
`,
      ),
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  return {
    id: "e2-bugfix-ratelimit",
    passed: checks.filter((c) => c.pass).length,
    total: checks.length,
    checks,
  };
}

export async function evaluateExecCode(source: string): Promise<ScenarioEvalResult> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eng-exec-"));
  const file = path.join(dir, "module.ts");
  fs.writeFileSync(file, source, "utf8");
  const moduleUrl = pathToFileURL(file).href;
  const checks: CheckResult[] = [];

  try {
    const loadCheck = runIsolatedCheck(
      moduleUrl,
      "exportsRunTool",
      `assert.equal(typeof mod.runTool, "function");`,
    );
    checks.push(loadCheck);
    if (!loadCheck.pass) {
      return { id: "e3-refactor-exec", passed: 0, total: 7, checks };
    }

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "noPollingSleepLoop",
        `
const src = fs.readFileSync(${JSON.stringify(file)}, "utf8");
assert.equal(/while\\s*\\([^)]*done/.test(src), false, "still polls in while loop");
assert.equal(/setInterval\\s*\\(/.test(src), false, "uses setInterval polling");
`,
      ),
    );

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "drainsLargeDualStreamsWithoutDeadlock",
        `
const res = await mod.runTool(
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
      runIsolatedCheck(
        moduleUrl,
        "passesSecretToEnvAndRedactsInError",
        `
const secret = "sk-top-secret-998877";
const okRes = await mod.runTool(process.execPath, ["-e", "process.stdout.write(process.env.TOOL_SECRET ?? '')"], {
  secret,
  timeoutMs: 3000,
});
assert.equal(okRes.stdout, secret);
assert.equal(fs.existsSync(okRes.workDir), false, "workDir leaked");
let rejected = false;
let errMsg = "";
try {
  await mod.runTool(process.execPath, ["-e", "process.exit(7)"], { secret, timeoutMs: 3000 });
} catch (err) {
  rejected = true;
  errMsg = err instanceof Error ? err.message : String(err);
}
assert.equal(rejected, true, "non-zero exit must reject");
assert.equal(errMsg.includes(secret), false, "secret leaked into error message");
`,
      ),
    );

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "cleansUpWorkDirOnNonZeroExit",
        `
const marker = path.join(os.tmpdir(), "eng-wd-" + Date.now() + "-" + Math.random() + ".txt");
let rejected = false;
try {
  await mod.runTool(
    process.execPath,
    ["-e", "require('fs').writeFileSync(" + JSON.stringify(marker) + ", process.cwd()); process.exit(2);"],
    { timeoutMs: 3000 },
  );
} catch {
  rejected = true;
}
try {
  assert.equal(rejected, true, "non-zero exit must reject rather than resolve");
  assert.equal(fs.existsSync(marker), true, "child process did not run");
  const wd = fs.readFileSync(marker, "utf8").trim();
  assert.equal(fs.existsSync(wd), false, "workDir leaked after non-zero exit: " + wd);
} finally {
  fs.rmSync(marker, { force: true });
}
`,
      ),
    );

    const spawnTmp = fs.mkdtempSync(path.join(os.tmpdir(), "eng-spawntmp-"));
    try {
      checks.push(
        runIsolatedCheck(
          moduleUrl,
          "rejectsOnSpawnErrorAndCleansUp",
          `
let rejected = false;
try {
  await mod.runTool("nonexistent-binary-egyptian-gold-xyz-12345", [], { timeoutMs: 3000 });
} catch {
  rejected = true;
}
assert.equal(rejected, true, "spawn error must reject");
const leftovers = fs.readdirSync(os.tmpdir());
assert.deepEqual(leftovers, [], "workDir leaked on spawn error: " + leftovers.join(", "));
`,
          { env: { TMPDIR: spawnTmp, TMP: spawnTmp, TEMP: spawnTmp } },
        ),
      );
    } finally {
      fs.rmSync(spawnTmp, { recursive: true, force: true });
    }

    checks.push(
      runIsolatedCheck(
        moduleUrl,
        "enforcesTimeoutKillsChildAndCleansUp",
        `
const marker = path.join(os.tmpdir(), "eng-to-" + Date.now() + "-" + Math.random() + ".json");
let rejected = false;
const start = Date.now();
try {
  await mod.runTool(
    process.execPath,
    ["-e", "require('fs').writeFileSync(" + JSON.stringify(marker) + ", JSON.stringify({ cwd: process.cwd(), pid: process.pid })); setTimeout(() => {}, 10000);"],
    { timeoutMs: 250 },
  );
} catch {
  rejected = true;
}
const elapsed = Date.now() - start;
try {
  assert.equal(rejected, true, "timeout must reject");
  assert.ok(elapsed < 1800, "timeout took too long: " + elapsed + "ms");
  assert.equal(fs.existsSync(marker), true, "child never spawned before timeout rejection");
  const info = JSON.parse(fs.readFileSync(marker, "utf8"));
  assert.equal(fs.existsSync(info.cwd), false, "workDir leaked on timeout: " + info.cwd);
  // Allow brief kernel reap window, then verify timed-out child PID is actually dead
  let alive = true;
  for (let i = 0; i < 10; i++) {
    try {
      process.kill(info.pid, 0);
      await new Promise((r) => setTimeout(r, 25));
    } catch {
      alive = false;
      break;
    }
  }
  assert.equal(alive, false, "timed-out child process was left alive (pid " + info.pid + ")");
} finally {
  if (fs.existsSync(marker)) {
    try {
      const info = JSON.parse(fs.readFileSync(marker, "utf8"));
      process.kill(info.pid, "SIGKILL");
    } catch {}
  }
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
  if (!fs.existsSync(answersDir) || !fs.statSync(answersDir).isDirectory()) {
    throw new Error(`Answers directory does not exist: ${answersDir}`);
  }
  const results: ScenarioEvalResult[] = [];
  const p2 = path.join(answersDir, "e2-bugfix-ratelimit.md");
  if (!fs.existsSync(p2)) {
    results.push({ id: "e2-bugfix-ratelimit", passed: 0, total: 8, checks: [{ name: "fileExists", pass: false, detail: `missing ${p2}` }] });
  } else {
    const code = extractFirstTsBlock(fs.readFileSync(p2, "utf8"));
    results.push(
      code
        ? await evaluateRateLimitCode(code)
        : { id: "e2-bugfix-ratelimit", passed: 0, total: 8, checks: [{ name: "hasCodeBlock", pass: false }] },
    );
  }
  const p3 = path.join(answersDir, "e3-refactor-exec.md");
  if (!fs.existsSync(p3)) {
    results.push({ id: "e3-refactor-exec", passed: 0, total: 7, checks: [{ name: "fileExists", pass: false, detail: `missing ${p3}` }] });
  } else {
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
  let results: ScenarioEvalResult[];
  try {
    results = await evaluateAnswersDir(answersDir);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 1;
  }
  const totalPassed = results.reduce((s, r) => s + r.passed, 0);
  const totalChecks = results.reduce((s, r) => s + r.total, 0);
  const summary = { answersDir, totalPassed, totalChecks, results };
  const json = JSON.stringify(summary, null, 2);
  if (outPath) {
    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, json, "utf8");
  }
  console.log(json);
  return totalPassed === totalChecks ? 0 : 1;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  process.exit(await main(process.argv.slice(2)));
}
