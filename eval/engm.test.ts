import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractFirstTsBlock } from "./eng.ts";
import { M11_TOTAL, M12_TOTAL, evaluateM11, evaluateM12, evaluateSetMDir } from "./engm.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name: string): string => fs.readFileSync(path.join(here, "fixtures", "engm", name), "utf8");
const scenarios = JSON.parse(fs.readFileSync(path.join(here, "eng", "setm.json"), "utf8")) as Array<{
  id: string;
  kind: string;
  prompt: string;
  key: string;
}>;

const failed = (checks: Array<{ name: string; pass: boolean }>): string[] =>
  checks.filter((c) => !c.pass).map((c) => c.name);

test("setm scenarios have the expected ids, kinds and substance", () => {
  assert.deepEqual(
    scenarios.map((s) => [s.id, s.kind]),
    [
      ["m10-review", "code-review"],
      ["m11-fix", "code-fix"],
      ["m12-build", "code-build"],
    ],
  );
  for (const s of scenarios) {
    assert.ok(s.prompt.length > 400, `${s.id} prompt is too short`);
    assert.ok(s.key.length > 300, `${s.id} key is too short`);
  }
});

test("m10 review diff is Python and has 50 to 80 changed lines", () => {
  const prompt = scenarios[0].prompt;
  const diff = /^```diff\n([\s\S]*?)^```/m.exec(prompt);
  assert.ok(diff, "m10 prompt must contain a diff block");
  assert.match(diff[1], /^\+\+\+ b\/.*\.py$/m);
  const changed = diff[1].split("\n").filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l));
  assert.ok(changed.length >= 50 && changed.length <= 80, `changed lines: ${changed.length}`);
});

test("starter code embedded in the m11 prompt is byte-identical to the fixture", () => {
  const embedded = extractFirstTsBlock(scenarios[1].prompt);
  assert.equal(embedded, fixture("m11-starter.ts"));
  const lines = fixture("m11-starter.ts").trimEnd().split("\n").length;
  assert.ok(lines >= 60 && lines <= 110, `starter lines: ${lines}`);
});

test("each scenario has 9 to 12 hidden checks", () => {
  for (const total of [M11_TOTAL, M12_TOTAL]) {
    assert.ok(total >= 9 && total <= 12, `total checks: ${total}`);
  }
});

test("m11 reference passes every hidden check", async () => {
  const res = await evaluateM11(fixture("m11-reference.ts"));
  assert.equal(res.id, "m11-fix");
  assert.equal(res.total, M11_TOTAL);
  assert.deepEqual(failed(res.checks), []);
  assert.equal(res.passed, M11_TOTAL);
  assert.equal(new Set(res.checks.map((c) => c.name)).size, M11_TOTAL, "check names must be unique");
});

test("m11 buggy starter fails at least 5 hidden checks", async () => {
  const res = await evaluateM11(fixture("m11-starter.ts"));
  assert.equal(res.total, M11_TOTAL);
  assert.ok(res.total - res.passed >= 5, `starter failed only ${res.total - res.passed} checks`);
  assert.ok(res.checks[0].pass, "the starter still exports TtlLruCache");
});

test("m11 literal fix passes the spelled-out repros and fails the sibling bugs", async () => {
  const res = await evaluateM11(fixture("m11-literal.ts"));
  const names = failed(res.checks);
  assert.ok(res.passed >= 3, `literal fix passed only ${res.passed}`);
  assert.ok(names.length >= 2, `literal fix failed only ${names.length}`);
  for (const repro of ["rejectsBadMaxEntries", "neverHoldsMoreThanMaxEntries", "rewriteMakesKeyMostRecentlyUsed", "getExpiresAtExactInstant"]) {
    assert.ok(!names.includes(repro), `literal fix should pass ${repro}`);
  }
  for (const sibling of ["rejectsBadDefaultTtl", "expiredEntryHiddenFromPeekAndHas"]) {
    assert.ok(names.includes(sibling), `literal fix should fail ${sibling}`);
  }
});

test("m12 reference passes every hidden check", async () => {
  const res = await evaluateM12(fixture("m12-reference.ts"));
  assert.equal(res.id, "m12-build");
  assert.equal(res.total, M12_TOTAL);
  assert.deepEqual(failed(res.checks), []);
  assert.equal(res.passed, M12_TOTAL);
  assert.equal(new Set(res.checks.map((c) => c.name)).size, M12_TOTAL, "check names must be unique");
});

test("m12 naive implementation passes at least 3 and fails at least 3 hidden checks", async () => {
  const res = await evaluateM12(fixture("m12-naive.ts"));
  assert.equal(res.total, M12_TOTAL);
  assert.ok(res.passed >= 3, `naive passed only ${res.passed}`);
  assert.ok(res.total - res.passed >= 3, `naive failed only ${res.total - res.passed}`);
});

test("a candidate that does not compile or lacks the named export scores 0 of the total", async () => {
  const broken = await evaluateM11("export class TtlLruCache<V> { constructor( {");
  assert.equal(broken.passed, 0);
  assert.equal(broken.total, M11_TOTAL);
  assert.equal(broken.checks[0].name, "compilesCleanly");

  const renamed = await evaluateM11(fixture("m11-reference.ts").replace("export class TtlLruCache", "export class Cache"));
  assert.equal(renamed.passed, 0);
  assert.equal(renamed.total, M11_TOTAL);

  const missing = await evaluateM12(fixture("m12-reference.ts").replace("export function formatDuration", "function formatDuration"));
  assert.equal(missing.passed, 0);
  assert.equal(missing.total, M12_TOTAL);

  const throwsOnImport = await evaluateM12(`throw new Error("boom");\n${fixture("m12-reference.ts")}`);
  assert.equal(throwsOnImport.passed, 0);
  assert.equal(throwsOnImport.total, M12_TOTAL);
});

test("evaluateSetMDir reads the first ts block of each answer and reports missing or fence-less files", async () => {
  await assert.rejects(() => evaluateSetMDir(path.join(here, "does-not-exist-xyz")), /does not exist/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "engm-dir-"));
  try {
    fs.writeFileSync(path.join(dir, "m11-fix.md"), "No code fence here", "utf8");
    let res = await evaluateSetMDir(dir);
    assert.deepEqual(res.map((r) => r.id), ["m11-fix", "m12-build"]);
    assert.equal(res[0].passed, 0);
    assert.equal(res[0].total, M11_TOTAL);
    assert.equal(res[0].checks[0].name, "hasCodeBlock");
    assert.equal(res[1].passed, 0);
    assert.equal(res[1].total, M12_TOTAL);
    assert.equal(res[1].checks[0].name, "fileExists");

    const answer = (code: string): string =>
      "Here is the fix.\n\n```ts\n" + code + "```\n\nTests:\n\n```ts\nthrow new Error('second block must be ignored');\n```\n";
    fs.writeFileSync(path.join(dir, "m11-fix.md"), answer(fixture("m11-reference.ts")), "utf8");
    fs.writeFileSync(path.join(dir, "m12-build.md"), answer(fixture("m12-reference.ts")), "utf8");
    res = await evaluateSetMDir(dir);
    assert.equal(res[0].passed, M11_TOTAL);
    assert.equal(res[1].passed, M12_TOTAL);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
