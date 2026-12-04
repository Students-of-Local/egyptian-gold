#!/usr/bin/env node
/**
 * Hidden executable checks for the Set M engineering scenarios:
 *   - m11-fix: 12 checks on the fixed `TtlLruCache` (validation, capacity, recency, expiry on every path)
 *   - m12-build: 12 checks on `parseDuration`, `formatDuration` and `DurationError`
 *
 * Every check runs in its own Node process against the candidate's first ts block and is
 * deterministic: clocks are injected and nothing sleeps. Each check follows from the prompt
 * text in eval/eng/setm.json alone.
 *
 * (Review scenario m10-review is graded blind via eval/judge.ts against eval/eng/setm.json.)
 *
 * Usage:
 *   node eval/engm.ts <answers_dir> [out.json]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractFirstTsBlock, runIsolatedCheck, transpileCandidateToMjs } from "./eng.ts";
import type { CheckResult, ScenarioEvalResult } from "./eng.ts";

interface HiddenCheck {
  name: string;
  body: string;
}

const M11_ID = "m11-fix";
const M12_ID = "m12-build";

const M11_EXPORT_CHECK: HiddenCheck = {
  name: "exportsTtlLruCache",
  body: `assert.equal(typeof mod.TtlLruCache, "function");`,
};

const M11_CHECKS: HiddenCheck[] = [
  {
    name: "rejectsBadMaxEntries",
    body: `
const C = mod.TtlLruCache;
for (const bad of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
  assert.throws(() => new C({ maxEntries: bad, ttlMs: 1000 }), RangeError, "maxEntries " + bad + " must throw RangeError");
}
const ok = new C({ maxEntries: 1, ttlMs: 1000, now: () => 0 });
ok.set("a", 1);
assert.equal(ok.get("a"), 1);
`,
  },
  {
    name: "rejectsBadDefaultTtl",
    body: `
const C = mod.TtlLruCache;
for (const bad of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
  assert.throws(() => new C({ maxEntries: 2, ttlMs: bad }), RangeError, "default ttlMs " + bad + " must throw RangeError");
}
`,
  },
  {
    name: "rejectsBadPerCallTtlAndLeavesCacheUnchanged",
    body: `
let clock = 0;
const c = new mod.TtlLruCache({ maxEntries: 2, ttlMs: 1000, now: () => clock });
for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
  assert.throws(() => c.set("a", 1, bad), RangeError, "per-call ttlMs " + bad + " must throw RangeError");
}
assert.equal(c.size, 0, "a rejected set must not insert");
assert.equal(c.has("a"), false);
c.set("a", "old");
assert.throws(() => c.set("a", "new", -1), RangeError);
assert.equal(c.peek("a"), "old", "a rejected overwrite must keep the old value");
assert.equal(c.size, 1);
c.set("b", 2, 50);
clock = 49;
assert.equal(c.peek("b"), 2, "a valid per-call ttl still works");
`,
  },
  {
    name: "neverHoldsMoreThanMaxEntries",
    body: `
const C = mod.TtlLruCache;
const c = new C({ maxEntries: 3, ttlMs: 60000, now: () => 0 });
for (const k of ["a", "b", "c"]) c.set(k, k.toUpperCase());
assert.equal(c.size, 3);
assert.equal(c.stats().evictions, 0);
c.set("d", "D");
assert.equal(c.size, 3, "size must never exceed maxEntries");
assert.deepEqual(c.keys(), ["b", "c", "d"]);
assert.equal(c.has("a"), false, "the least recently used entry is the one evicted");
assert.equal(c.stats().evictions, 1);
c.set("e", "E");
c.set("f", "F");
assert.deepEqual(c.keys(), ["d", "e", "f"]);
assert.equal(c.stats().evictions, 3);
const one = new C({ maxEntries: 1, ttlMs: 60000, now: () => 0 });
one.set("x", 1);
one.set("y", 2);
assert.deepEqual(one.keys(), ["y"]);
assert.equal(one.size, 1);
`,
  },
  {
    name: "rewriteMakesKeyMostRecentlyUsed",
    body: `
const c = new mod.TtlLruCache({ maxEntries: 2, ttlMs: 60000, now: () => 0 });
c.set("a", 1);
c.set("b", 2);
c.set("a", 10);
assert.deepEqual(c.keys(), ["b", "a"], "a rewritten key becomes the most recently used");
c.set("c", 3);
assert.equal(c.has("a"), true, "the rewritten key must survive the next eviction");
assert.equal(c.has("b"), false);
assert.equal(c.peek("a"), 10);
assert.deepEqual(c.keys(), ["a", "c"]);
assert.equal(c.stats().evictions, 1);
`,
  },
  {
    name: "rewriteInFullCacheEvictsNothing",
    body: `
const c = new mod.TtlLruCache({ maxEntries: 2, ttlMs: 60000, now: () => 0 });
c.set("a", 1);
c.set("b", 2);
c.set("b", 20);
c.set("a", 11);
c.set("a", 12);
assert.equal(c.size, 2);
assert.equal(c.stats().evictions, 0, "rewriting an existing key adds no entry, so nothing is evicted");
assert.equal(c.peek("a"), 12);
assert.equal(c.peek("b"), 20);
`,
  },
  {
    name: "getExpiresAtExactInstant",
    body: `
let clock = 1000;
const c = new mod.TtlLruCache({ maxEntries: 5, ttlMs: 500, now: () => clock });
c.set("a", "v");
clock = 1499;
assert.equal(c.get("a"), "v", "still live one millisecond before expiry");
clock = 1500;
assert.equal(c.get("a"), undefined, "expired at exactly t + ttl");
clock = 5000;
assert.equal(c.get("a"), undefined);
const st = c.stats();
assert.equal(st.hits, 1);
assert.equal(st.misses, 2);
c.set("b", "w", 10);
clock = 5009;
assert.equal(c.get("b"), "w");
clock = 5010;
assert.equal(c.get("b"), undefined, "a per-call ttl expires at exactly t + ttl too");
`,
  },
  {
    name: "expiredEntryHiddenFromPeekAndHas",
    body: `
let clock = 0;
const c = new mod.TtlLruCache({ maxEntries: 5, ttlMs: 100, now: () => clock });
c.set("a", 1);
c.set("b", 2, 300);
clock = 99;
assert.equal(c.peek("a"), 1);
assert.equal(c.has("a"), true);
clock = 100;
assert.equal(c.peek("a"), undefined, "peek must not return an expired entry");
assert.equal(c.has("a"), false, "has must not report an expired entry");
assert.equal(c.peek("b"), 2);
assert.equal(c.has("b"), true);
clock = 300;
assert.equal(c.has("b"), false);
assert.equal(c.peek("b"), undefined);
const st = c.stats();
assert.equal(st.hits, 0, "peek and has do not touch the counters");
assert.equal(st.misses, 0, "peek and has do not touch the counters");
`,
  },
  {
    name: "expiredEntryNotCountedListedOrDeletable",
    body: `
let clock = 0;
const c = new mod.TtlLruCache({ maxEntries: 5, ttlMs: 100, now: () => clock });
c.set("a", 1);
c.set("b", 2, 1000);
c.set("c", 3);
clock = 100;
assert.equal(c.size, 1, "size counts live entries only");
assert.deepEqual(c.keys(), ["b"], "keys lists live entries only");
assert.equal(c.delete("a"), false, "an expired entry is already gone, so delete removes nothing");
assert.equal(c.delete("b"), true);
assert.equal(c.size, 0);
assert.deepEqual(c.keys(), []);
assert.equal(c.stats().evictions, 0);
`,
  },
  {
    name: "expiredEntryFreesItsSlotWithoutEviction",
    body: `
let clock = 0;
const c = new mod.TtlLruCache({ maxEntries: 2, ttlMs: 1000, now: () => clock });
c.set("b", "B");
c.set("a", "A", 100);
clock = 500;
c.set("c", "C");
assert.equal(c.has("b"), true, "a live entry must not be evicted while an expired one holds a slot");
assert.equal(c.has("c"), true);
assert.deepEqual(c.keys(), ["b", "c"]);
assert.equal(c.size, 2);
assert.equal(c.stats().evictions, 0, "discarding an expired entry is not an eviction");
c.set("d", "D");
assert.deepEqual(c.keys(), ["c", "d"]);
assert.equal(c.stats().evictions, 1);
`,
  },
  {
    name: "keepsRecencyCountersAndTtlContract",
    body: `
let clock = 0;
const c = new mod.TtlLruCache({ maxEntries: 10, ttlMs: 1000, now: () => clock });
c.set("a", 1);
c.set("b", 2);
c.set("c", 3);
assert.deepEqual(c.keys(), ["a", "b", "c"]);
assert.equal(c.get("a"), 1);
assert.deepEqual(c.keys(), ["b", "c", "a"], "get makes the entry most recently used");
assert.equal(c.peek("b"), 2);
assert.equal(c.has("b"), true);
assert.deepEqual(c.keys(), ["b", "c", "a"], "peek and has must not change recency");
assert.equal(c.get("zz"), undefined);
let st = c.stats();
assert.equal(st.hits, 1);
assert.equal(st.misses, 1);
assert.equal(st.evictions, 0);
clock = 900;
c.set("a", 100);
clock = 1500;
assert.equal(c.get("a"), 100, "a rewrite restarts the TTL");
assert.equal(c.get("b"), undefined, "b was never rewritten and expired at 1000");
c.set("s", "short", 50);
clock = 1549;
assert.equal(c.get("s"), "short");
clock = 1551;
assert.equal(c.get("s"), undefined);
assert.equal(c.delete("a"), true);
assert.equal(c.delete("a"), false);
assert.equal(c.delete("never"), false);
st = c.stats();
assert.equal(st.hits, 3);
assert.equal(st.misses, 3);
assert.equal(st.evictions, 0);
`,
  },
];

const M12_EXPORT_CHECK: HiddenCheck = {
  name: "exportsParseFormatAndDurationError",
  body: `
assert.equal(typeof mod.parseDuration, "function");
assert.equal(typeof mod.formatDuration, "function");
assert.equal(typeof mod.DurationError, "function");
`,
};

const M12_GRAB = `
function grab(fn, label) {
  try {
    fn();
  } catch (err) {
    return err;
  }
  assert.fail("expected a throw for " + label);
}
`;

const M12_CHECKS: HiddenCheck[] = [
  {
    name: "parsesUnitsCompoundTermsAndSpaces",
    body: `
const cases = [
  ["1w", 604800000], ["1d", 86400000], ["1h", 3600000], ["1m", 60000], ["1s", 1000], ["1ms", 1],
  ["5ms", 5], ["90s", 90000], ["007s", 7000], ["0s", 0], ["0h0m", 0],
  ["1h30m", 5400000], ["1m30ms", 60030], ["10m5ms", 600005], ["1d1ms", 86400001],
  ["1w2d3h4m5s6ms", 788645006],
  ["2h 30m", 9000000], ["1h   30m  15s", 5415000], ["  45s  ", 45000], [" 1h30m", 5400000],
];
for (const [input, want] of cases) {
  assert.equal(mod.parseDuration(input), want, JSON.stringify(input));
}
`,
  },
  {
    name: "parsesFractionsAndRoundsOnceAtEnd",
    body: `
const cases = [
  ["1.5h", 5400000], ["0.25s", 250], ["1.75m", 105000], ["0.5d", 43200000], ["1.0s", 1000], ["00.5s", 500],
  ["0.5ms", 1], ["1.4ms", 1], ["2.6ms", 3], ["2.5ms", 3], ["0.4ms", 0],
  ["1.5s0.4ms", 1500],
  ["0.0004s0.4ms", 1],
];
for (const [input, want] of cases) {
  assert.equal(mod.parseDuration(input), want, JSON.stringify(input));
}
`,
  },
  {
    name: "rejectsMalformedNumbers",
    body: `
for (const input of ["", "   ", ".5h", "1.h", "-5m", "+5m", "1e3s", "1,5h", "h", "ms", "90", "1.5", "1..5h", "1.5.5h"]) {
  assert.throws(() => mod.parseDuration(input), mod.DurationError, JSON.stringify(input) + " must throw DurationError");
}
`,
  },
  {
    name: "rejectsUnknownUnitsAndBadSpacing",
    body: `
const bad = ["5y", "5min", "5sec", "5M", "5H", "5MS", "5 m", "5 ms", "1h,30m", "1h30", "1h\\t30m", "1h\\n", "1h and 30m", "5m!", "1h-30m"];
for (const input of bad) {
  assert.throws(() => mod.parseDuration(input), mod.DurationError, JSON.stringify(input) + " must throw DurationError");
}
`,
  },
  {
    name: "rejectsWrongOrderAndRepeatedUnits",
    body: `
for (const input of ["30m1h", "1h1h", "1s1m", "5ms1s", "1d1w", "1m1m", "1ms1ms", "1h30m15m", "1s 1h"]) {
  assert.throws(() => mod.parseDuration(input), mod.DurationError, JSON.stringify(input) + " must throw DurationError");
}
assert.equal(mod.parseDuration("1w1d1h1m1s1ms"), 694861001);
`,
  },
  {
    name: "errorClassNameAndExactMessage",
    body: `
${M12_GRAB}
for (const input of ["30m1h", " 5 m ", "", "   ", "1.h", "abc", "  1h30  "]) {
  const err = grab(() => mod.parseDuration(input), JSON.stringify(input));
  assert.ok(err instanceof mod.DurationError, "must be a DurationError");
  assert.ok(err instanceof Error, "must be an Error");
  assert.equal(err.name, "DurationError");
  assert.equal(err.message, 'invalid duration: "' + input + '"');
}
`,
  },
  {
    name: "nonStringInputThrowsTypeError",
    body: `
${M12_GRAB}
for (const bad of [5, null, undefined, {}, ["1h"], true]) {
  const err = grab(() => mod.parseDuration(bad), String(bad));
  assert.ok(err instanceof TypeError, "non-string input must throw TypeError, got " + (err && err.name));
  assert.equal(err instanceof mod.DurationError, false);
}
`,
  },
  {
    name: "rejectsTotalsAboveMaxSafeInteger",
    body: `
${M12_GRAB}
assert.equal(mod.parseDuration("9007199254740991ms"), 9007199254740991);
for (const input of ["9007199254740992ms", "9007199254741s", "99999999999w"]) {
  const err = grab(() => mod.parseDuration(input), input);
  assert.ok(err instanceof mod.DurationError, input + " must throw DurationError");
  assert.equal(err.name, "DurationError");
  assert.equal(err.message, "duration out of range");
}
`,
  },
  {
    name: "formatsLargestFirstAndOmitsZeroUnits",
    body: `
const cases = [
  [0, "0ms"], [1, "1ms"], [999, "999ms"], [1000, "1s"], [1001, "1s1ms"], [59999, "59s999ms"],
  [60000, "1m"], [3600000, "1h"], [5400000, "1h30m"], [86400000, "1d"], [90061001, "1d1h1m1s1ms"],
  [604800000, "1w"], [604800001, "1w1ms"], [694861001, "1w1d1h1m1s1ms"], [1209600000, "2w"],
  [9007199254740991, "14892855w6d8h59m991ms"],
];
for (const [ms, want] of cases) {
  assert.equal(mod.formatDuration(ms), want, String(ms));
}
`,
  },
  {
    name: "formatRejectsInvalidMsWithExactMessage",
    body: `
${M12_GRAB}
for (const bad of [-1, -0.5, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 2 ** 53, Number.MAX_VALUE]) {
  const err = grab(() => mod.formatDuration(bad), String(bad));
  assert.ok(err instanceof RangeError, String(bad) + " must throw RangeError");
  assert.equal(err.message, "ms must be a non-negative safe integer");
}
`,
  },
  {
    name: "roundTripsFormatThenParse",
    body: `
let seed = 0x9e3779b9;
const rnd = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed >>> 0;
};
const values = [0, 1, 999, 1000, 59999, 60000, 3599999, 3600000, 86399999, 86400000, 604799999, 604800000, 9007199254740991];
for (let i = 0; i < 150; i++) values.push(rnd());
for (let i = 0; i < 150; i++) values.push(rnd() * 1000 + (rnd() % 1000));
for (const n of values) {
  const text = mod.formatDuration(n);
  assert.match(text, /^(?=.)(\\d+w)?(\\d+d)?(\\d+h)?(\\d+m)?(\\d+s)?(\\d+ms)?$/, "unexpected format " + text);
  assert.equal(mod.parseDuration(text), n, text);
}
`,
  },
];

export const M11_TOTAL = 1 + M11_CHECKS.length;
export const M12_TOTAL = 1 + M12_CHECKS.length;

async function evaluateWithChecks(
  id: string,
  source: string,
  exportCheck: HiddenCheck,
  hidden: HiddenCheck[],
): Promise<ScenarioEvalResult> {
  const total = 1 + hidden.length;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "engm-"));
  const checks: CheckResult[] = [];
  try {
    const compiled = transpileCandidateToMjs(source, dir);
    if (compiled.error) {
      return { id, passed: 0, total, checks: [{ name: "compilesCleanly", pass: false, detail: compiled.error }] };
    }
    const loadCheck = await runIsolatedCheck(compiled.moduleUrl, exportCheck.name, exportCheck.body);
    checks.push(loadCheck);
    if (!loadCheck.pass) {
      return { id, passed: 0, total, checks };
    }
    for (const check of hidden) {
      checks.push(await runIsolatedCheck(compiled.moduleUrl, check.name, check.body));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return { id, passed: checks.filter((c) => c.pass).length, total, checks };
}

export function evaluateM11(source: string): Promise<ScenarioEvalResult> {
  return evaluateWithChecks(M11_ID, source, M11_EXPORT_CHECK, M11_CHECKS);
}

export function evaluateM12(source: string): Promise<ScenarioEvalResult> {
  return evaluateWithChecks(M12_ID, source, M12_EXPORT_CHECK, M12_CHECKS);
}

export async function evaluateSetMDir(answersDir: string): Promise<ScenarioEvalResult[]> {
  if (!fs.existsSync(answersDir) || !fs.statSync(answersDir).isDirectory()) {
    throw new Error(`Answers directory does not exist: ${answersDir}`);
  }
  const scenarios: Array<{ id: string; total: number; evaluate: (source: string) => Promise<ScenarioEvalResult> }> = [
    { id: M11_ID, total: M11_TOTAL, evaluate: evaluateM11 },
    { id: M12_ID, total: M12_TOTAL, evaluate: evaluateM12 },
  ];
  const results: ScenarioEvalResult[] = [];
  for (const scenario of scenarios) {
    const file = path.join(answersDir, `${scenario.id}.md`);
    if (!fs.existsSync(file)) {
      results.push({
        id: scenario.id,
        passed: 0,
        total: scenario.total,
        checks: [{ name: "fileExists", pass: false, detail: `missing ${file}` }],
      });
      continue;
    }
    const code = extractFirstTsBlock(fs.readFileSync(file, "utf8"));
    results.push(
      code
        ? await scenario.evaluate(code)
        : { id: scenario.id, passed: 0, total: scenario.total, checks: [{ name: "hasCodeBlock", pass: false }] },
    );
  }
  return results;
}

async function main(argv: string[]): Promise<number> {
  const [answersDir, outPath] = argv;
  if (!answersDir) {
    console.error("usage: node eval/engm.ts <answers_dir> [out.json]");
    return 2;
  }
  let results: ScenarioEvalResult[];
  try {
    results = await evaluateSetMDir(answersDir);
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
