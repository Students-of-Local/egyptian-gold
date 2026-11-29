#!/usr/bin/env node
/**
 * Isolated executable verification harness for realistic engineering evals:
 *   - e2-bugfix-ratelimit: runs 8 hidden variant-matrix checks in isolated Node processes
 *   - e3-refactor-exec: runs 7 hidden deadlock, cleanup, secret, and timeout checks in isolated Node processes
 *
 * (Text/review scenario e1-review-upload is graded blind via eval/judge.ts against eval/eng/scenarios.json.)
 *
 * Usage:
 *   node eval/eng.ts <answers_dir> [out.json]
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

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
  const match = /^```(?:ts|typescript|mts)\b[^\n]*\r?\n([\s\S]*?)^```/im.exec(markdown);
  return match ? match[1] : null;
}

function isCallTo(node: ts.Node, name: string): boolean {
  if (!ts.isCallExpression(node)) return false;
  const expr = node.expression;
  if (ts.isIdentifier(expr) && expr.text === name) return true;
  if (ts.isPropertyAccessExpression(expr) && expr.name.text === name) return true;
  return false;
}

function isLoopNode(node: ts.Node): boolean {
  return (
    ts.isWhileStatement(node) ||
    ts.isDoStatement(node) ||
    ts.isForStatement(node) ||
    ts.isForInStatement(node) ||
    ts.isForOfStatement(node)
  );
}

export function hasPollingLoopAst(source: string): boolean {
  const sf = ts.createSourceFile("candidate.ts", source, ts.ScriptTarget.ES2023, true);
  let found = false;
  function visit(node: ts.Node, inLoop: boolean): void {
    if (found) return;
    if (isCallTo(node, "setInterval")) {
      found = true;
      return;
    }
    if (inLoop && isCallTo(node, "setTimeout")) {
      found = true;
      return;
    }
    if (isLoopNode(node)) {
      ts.forEachChild(node, (child) => visit(child, true));
      return;
    }
    if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) {
      ts.forEachChild(node, (child) => visit(child, false));
      return;
    }
    ts.forEachChild(node, (child) => visit(child, inLoop));
  }
  visit(sf, false);
  return found;
}

function transpileCandidateToMjs(source: string, dir: string): { moduleUrl: string; error?: string } {
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2023,
      verbatimModuleSyntax: false,
    },
    reportDiagnostics: true,
  });
  const errors = (result.diagnostics ?? []).filter((d) => d.category === ts.DiagnosticCategory.Error);
  if (errors.length > 0) {
    return {
      moduleUrl: "",
      error: errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, " ")).join("; ").slice(0, 300),
    };
  }
  const file = path.join(dir, "module.mjs");
  fs.writeFileSync(file, result.outputText, "utf8");
  return { moduleUrl: pathToFileURL(file).href };
}

function minimalIsolatedEnv(checkDir: string, extra?: Record<string, string>): Record<string, string> {
  const base: Record<string, string> = {
    TMPDIR: checkDir,
    TMP: checkDir,
    TEMP: checkDir,
  };
  for (const key of ["PATH", "HOME", "SystemRoot", "ComSpec"]) {
    const val = process.env[key];
    if (val !== undefined) base[key] = val;
  }
  return extra ? { ...base, ...extra } : base;
}

function killProcessGroup(pid: number | undefined): void {
  if (!pid || !Number.isInteger(pid) || pid <= 1) return;
  if (process.platform !== "win32") {
    try {
      process.kill(-pid, "SIGKILL");
      return;
    } catch {}
  }
  try {
    process.kill(pid, "SIGKILL");
  } catch {}
}

function runIsolatedCheck(
  moduleUrl: string,
  name: string,
  bodyJs: string,
  opts: { timeoutMs?: number; env?: Record<string, string>; markerFile?: string } = {},
): Promise<CheckResult> {
  const checkDir = fs.mkdtempSync(path.join(os.tmpdir(), "eng-chk-"));
  const markerPath = opts.markerFile ? path.join(checkDir, opts.markerFile) : null;
  const sentinel = `__ENG_PASS_${randomBytes(12).toString("hex")}__`;
  const script = `
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const CHECK_DIR = ${JSON.stringify(checkDir)};
const MARKER_PATH = ${JSON.stringify(markerPath)};
const mod = await import(${JSON.stringify(moduleUrl)});
${bodyJs}
process.stdout.write("\\n" + ${JSON.stringify(sentinel)} + "\\n");
`;
  const timeoutMs = opts.timeoutMs ?? 3500;
  return new Promise<CheckResult>((resolve) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", script], {
      cwd: checkDir,
      detached: process.platform !== "win32",
      env: minimalIsolatedEnv(checkDir, opts.env),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    let timedOut = false;

    const finish = (result: CheckResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      killProcessGroup(child.pid);
      child.stdout?.destroy();
      child.stderr?.destroy();
      fs.rmSync(checkDir, { recursive: true, force: true });
      resolve(result);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      killProcessGroup(child.pid);
      finish({ name, pass: false, detail: `killed by SIGKILL (timeout after ${timeoutMs}ms)` });
    }, timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      if (stdout.length < 64_000) stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      if (stderr.length < 64_000) stderr += chunk.toString("utf8");
    });
    child.on("error", (err) => {
      finish({ name, pass: false, detail: err.message });
    });
    child.on("exit", (code, signal) => {
      // Allow buffered stdout/stderr micro-drain, then settle even if an orphan inherited the pipe
      const drainTimer = setTimeout(() => {
        if (timedOut) return;
        if (signal) {
          finish({ name, pass: false, detail: `killed by ${signal}` });
        } else if (code !== 0) {
          finish({ name, pass: false, detail: (stderr || stdout || `exit ${code}`).trim().slice(-300) });
        } else if (!stdout.includes(sentinel)) {
          finish({ name, pass: false, detail: "process exited 0 before check completed" });
        } else {
          finish({ name, pass: true });
        }
      }, 40);
      child.once("close", () => {
        clearTimeout(drainTimer);
        if (timedOut) return;
        if (signal) {
          finish({ name, pass: false, detail: `killed by ${signal}` });
        } else if (code !== 0) {
          finish({ name, pass: false, detail: (stderr || stdout || `exit ${code}`).trim().slice(-300) });
        } else if (!stdout.includes(sentinel)) {
          finish({ name, pass: false, detail: "process exited 0 before check completed" });
        } else {
          finish({ name, pass: true });
        }
      });
    });
  });
}

export async function evaluateRateLimitCode(source: string): Promise<ScenarioEvalResult> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eng-rl-"));
  const checks: CheckResult[] = [];

  try {
    const compiled = transpileCandidateToMjs(source, dir);
    if (compiled.error) {
      return {
        id: "e2-bugfix-ratelimit",
        passed: 0,
        total: 8,
        checks: [{ name: "compilesCleanly", pass: false, detail: compiled.error }],
      };
    }
    const moduleUrl = compiled.moduleUrl;

    const loadCheck = await runIsolatedCheck(
      moduleUrl,
      "exportsTokenBucketLimiter",
      `assert.equal(typeof mod.TokenBucketLimiter, "function");`,
    );
    checks.push(loadCheck);
    if (!loadCheck.pass) {
      return { id: "e2-bugfix-ratelimit", passed: 0, total: 8, checks };
    }

    checks.push(
      await runIsolatedCheck(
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
      await runIsolatedCheck(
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
      await runIsolatedCheck(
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
      await runIsolatedCheck(
        moduleUrl,
        "backwardClockSkewAndRecoverySafe",
        `
let clock = 10000;
const lim = new mod.TokenBucketLimiter({ capacity: 5, refillPerSecond: 1, now: () => clock });
assert.equal(lim.allow("k1", 2), true);
clock = 5000;
assert.equal(lim.allow("k1", 2), true, "backward clock must not drain tokens");
clock = 10000;
assert.equal(lim.allow("k1", 2), false, "clock returning after backward jump must not mint free tokens");
const st = lim.stats("k1");
assert.equal(Number.isNaN(st.remaining), false);
assert.ok(st.remaining >= 0 && st.remaining <= 1.0001, "unexpected remaining after skew recovery: " + st.remaining);
`,
      ),
    );

    checks.push(
      await runIsolatedCheck(
        moduleUrl,
        "refillsOverTimeAndReflectsInStats",
        `
let clock = 0;
const lim = new mod.TokenBucketLimiter({ capacity: 4, refillPerSecond: 2, now: () => clock });
assert.equal(lim.allow("k1", 4), true);
assert.equal(lim.allow("k1", 1), false);
clock = 1000;
assert.equal(lim.stats("k1").remaining, 2, "stats must reflect elapsed refill");
assert.equal(lim.allow("k1", 2), true);
clock = 100000;
assert.equal(lim.stats("k1").remaining, 4, "stats must cap at capacity");
assert.equal(lim.allow("k1", 4), true);
assert.equal(lim.allow("k1", 1), false);
`,
      ),
    );

    checks.push(
      await runIsolatedCheck(
        moduleUrl,
        "resetClearsBothTokensAndCounters",
        `
const lim = new mod.TokenBucketLimiter({ capacity: 3, refillPerSecond: 0.1, now: () => 1000 });
lim.allow("k1", 3);
lim.allow("k1", 1);
lim.reset("k1");
const st = lim.stats("k1");
assert.equal(st.remaining, 3);
assert.equal(st.allowed, 0);
assert.equal(st.denied, 0);
`,
      ),
    );

    checks.push(
      await runIsolatedCheck(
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
  const checks: CheckResult[] = [];

  try {
    const compiled = transpileCandidateToMjs(source, dir);
    if (compiled.error) {
      return {
        id: "e3-refactor-exec",
        passed: 0,
        total: 7,
        checks: [{ name: "compilesCleanly", pass: false, detail: compiled.error }],
      };
    }
    const moduleUrl = compiled.moduleUrl;

    const loadCheck = await runIsolatedCheck(
      moduleUrl,
      "exportsRunTool",
      `assert.equal(typeof mod.runTool, "function");`,
    );
    checks.push(loadCheck);
    if (!loadCheck.pass) {
      return { id: "e3-refactor-exec", passed: 0, total: 7, checks };
    }

    const hasPollingLoop = hasPollingLoopAst(source);
    checks.push({
      name: "noPollingSleepLoop",
      pass: !hasPollingLoop,
      detail: hasPollingLoop ? "polling loop or setInterval detected" : undefined,
    });

    checks.push(
      await runIsolatedCheck(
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
        { timeoutMs: 7000 },
      ),
    );

    checks.push(
      await runIsolatedCheck(
        moduleUrl,
        "passesSecretToEnvAndRedactsInError",
        `
const secret = "sk-top-secret-998877";
const okRes = await mod.runTool(process.execPath, ["-e", "process.stdout.write(process.env.TOOL_SECRET ?? '')"], {
  secret,
  timeoutMs: 3000,
});
assert.equal(okRes.stdout, secret);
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
      await runIsolatedCheck(
        moduleUrl,
        "cleansUpWorkDirOnNonZeroExit",
        `
let rejected = false;
try {
  await mod.runTool(
    process.execPath,
    ["-e", "require('fs').writeFileSync(" + JSON.stringify(MARKER_PATH) + ", process.cwd()); process.exit(2);"],
    { timeoutMs: 3000 },
  );
} catch {
  rejected = true;
}
assert.equal(rejected, true, "non-zero exit must reject rather than resolve");
assert.equal(fs.existsSync(MARKER_PATH), true, "child process did not run");
const wd = fs.readFileSync(MARKER_PATH, "utf8").trim();
assert.equal(fs.existsSync(wd), false, "workDir leaked after non-zero exit: " + wd);
`,
        { markerFile: "wd-marker.txt" },
      ),
    );

    checks.push(
      await runIsolatedCheck(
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
const leftovers = fs.readdirSync(CHECK_DIR);
assert.deepEqual(leftovers, [], "workDir leaked on spawn error: " + leftovers.join(", "));
`,
      ),
    );

    checks.push(
      await runIsolatedCheck(
        moduleUrl,
        "enforcesTimeoutKillsChildAndCleansUp",
        `
const tmpMarker = MARKER_PATH + ".tmp";
let rejected = false;
const start = Date.now();
try {
  await mod.runTool(
    process.execPath,
    [
      "-e",
      "const fs=require('fs');fs.writeFileSync(" + JSON.stringify(tmpMarker) + ",JSON.stringify({cwd:process.cwd(),pid:process.pid}));fs.renameSync(" + JSON.stringify(tmpMarker) + "," + JSON.stringify(MARKER_PATH) + ");setTimeout(()=>{},10000);"
    ],
    { timeoutMs: 550 },
  );
} catch {
  rejected = true;
}
const elapsed = Date.now() - start;
assert.equal(rejected, true, "timeout must reject");
assert.ok(elapsed < 2200, "timeout took too long: " + elapsed + "ms");
assert.equal(fs.existsSync(MARKER_PATH), true, "child never spawned before timeout rejection");
const info = JSON.parse(fs.readFileSync(MARKER_PATH, "utf8"));
assert.equal(fs.existsSync(info.cwd), false, "workDir leaked on timeout: " + info.cwd);
let alive = true;
for (let i = 0; i < 12; i++) {
  try {
    process.kill(info.pid, 0);
    await new Promise((r) => setTimeout(r, 25));
  } catch {
    alive = false;
    break;
  }
}
assert.equal(alive, false, "timed-out child process was left alive (pid " + info.pid + ")");
`,
        { markerFile: "to-marker.json" },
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
    results.push({
      id: "e2-bugfix-ratelimit",
      passed: 0,
      total: 8,
      checks: [{ name: "fileExists", pass: false, detail: `missing ${p2}` }],
    });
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
    results.push({
      id: "e3-refactor-exec",
      passed: 0,
      total: 7,
      checks: [{ name: "fileExists", pass: false, detail: `missing ${p3}` }],
    });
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
