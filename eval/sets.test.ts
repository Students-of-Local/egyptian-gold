import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { isRendered, isText, readSet, tally, type SetVerdict } from "./sets.ts";

const root = new URL("../", import.meta.url);
const evidence = fs.readFileSync(new URL("EVIDENCE.md", root), "utf8");
const readme = fs.readFileSync(new URL("README.md", root), "utf8");

const SETS = { setm: { prompts: 10, pairs: 7 }, setn: { prompts: 8, pairs: 7 } } as const;

for (const [set, shape] of Object.entries(SETS) as [keyof typeof SETS, { prompts: number; pairs: number }][]) {
  const file = readSet(set);

  test(`${set}: every pair has each prompt judged by both judges in both orders`, () => {
    const groups = new Map<string, SetVerdict[]>();
    for (const v of file.verdicts) {
      assert.ok(file.arms[v.arm] && file.arms[v.against], `${v.arm} vs ${v.against}: arm not described`);
      assert.ok([v.arm, v.against, "tie"].includes(v.winner), `${v.prompt}: winner ${v.winner}`);
      const key = `${v.arm}|${v.against}|${v.prompt}`;
      groups.set(key, [...(groups.get(key) ?? []), v]);
    }
    for (const [key, rows] of groups) {
      const [arm, against] = key.split("|") as [string, string, string];
      assert.deepEqual(
        rows.map((v) => `${v.judge}:${v.shown_first}`).sort(),
        [`grok:${against}`, `grok:${arm}`, `opus:${against}`, `opus:${arm}`].sort(),
        key,
      );
    }
    assert.equal(groups.size, shape.prompts * shape.pairs);
    assert.equal(file.verdicts.length, shape.prompts * shape.pairs * 4);
  });
}

// Table rows under a heading, keyed by the two backticked arm names in the first cell ("`a` vs `b`").
function tableRows(doc: string, docName: string, heading: string): Map<string, number[]> {
  const lines = doc.split("\n");
  const start = lines.findIndex((line) => line.trim() === heading);
  assert.ok(start >= 0, `${docName} has no "${heading}" section`);
  const rows = new Map<string, number[]>();
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("#")) break;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim().replace(/\*\*/g, ""));
    const names = [...(cells[0] ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    const nums = cells.slice(-6);
    if (names.length === 2 && nums.length === 6 && nums.every((c) => /^\d+$/.test(c))) rows.set(names.join("|"), nums.map(Number));
  }
  return rows;
}

// Every row of the Set M and Set N tables must equal the count from the published verdicts.
for (const [set, docName, doc, heading] of [
  ["setn", "EVIDENCE.md", evidence, "### Set N: the skills as shipped, 8 new prompts"],
  ["setn", "README.md", readme, "### Any model: 8 new prompts (Set N)"],
  ["setm", "EVIDENCE.md", evidence, "### Set M: the first pass, 10 judged prompts"],
] as const) {
  test(`${docName} "${heading}" matches ${set}-verdicts.json`, () => {
    const file = readSet(set);
    const pairs = [...new Set(file.verdicts.map((v) => `${v.arm}|${v.against}`))];
    const rows = tableRows(doc, docName, heading);
    assert.deepEqual([...rows.keys()].sort(), [...pairs].sort(), "one row per judged pair");
    for (const pair of pairs) {
      const [arm, against] = pair.split("|") as [string, string];
      assert.deepEqual(rows.get(pair), [...tally(file, arm, against, isText), ...tally(file, arm, against, isRendered)], pair);
    }
  });
}

test("EVIDENCE.md reports the Set M hidden-check totals", () => {
  const hidden = readSet("setm").hidden_checks ?? [];
  assert.ok(hidden.length > 0);
  const arms = [...new Set(hidden.map((h) => h.arm))];
  const perfect = arms.filter((arm) => hidden.filter((h) => h.arm === arm).every((h) => h.passed === h.total));
  assert.match(evidence.replace(/\s+/g, " "), new RegExp(`${perfect.length} of ${arms.length} arms passed every hidden check`));
});
