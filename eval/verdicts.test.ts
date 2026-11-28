import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

interface Verdict {
  set: string;
  prompt: string;
  kind: string;
  judge: "opus" | "grok";
  order: string;
  winner: "neon" | "opus" | "tie";
}

const root = new URL("../", import.meta.url);
const verdicts = JSON.parse(fs.readFileSync(new URL("eval/results/fresh-verdicts.json", root), "utf8")) as Verdict[];
const readme = fs.readFileSync(new URL("README.md", root), "utf8");
const evidence = fs.readFileSync(new URL("EVIDENCE.md", root), "utf8");

function count(keep: (v: Verdict) => boolean): [number, number, number] {
  const c = { neon: 0, opus: 0, tie: 0 };
  for (const v of verdicts.filter(keep)) c[v.winner]++;
  return [c.neon, c.opus, c.tie];
}

test("every verdict is unique and complete", () => {
  const keys = verdicts.map((v) => [v.set, v.prompt, v.kind, v.judge, v.order].join("|"));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(verdicts.length, 120);
});

// The totals the docs print must be the totals the published verdicts give.
test("the docs report the published counts", () => {
  assert.deepEqual(count(() => true), [76, 40, 4]);
  assert.deepEqual(count((v) => v.kind.startsWith("chat")), [63, 29, 4]);
  assert.deepEqual(count((v) => v.set.startsWith("fresh-2")), [35, 23, 2]);
  assert.deepEqual(count((v) => v.set.startsWith("fresh-1")), [41, 17, 2]);
  assert.deepEqual(count((v) => v.judge === "grok"), [37, 19, 4]);
  assert.deepEqual(count((v) => v.judge === "opus"), [39, 21, 0]);
  assert.match(readme, /\*\*76\*\* \| 40 \| 4 \|/);
  assert.match(readme, /\*\*35\*\* \| 23 \| 2 \|/);
  assert.match(evidence, /\*\*35\*\* \| 23 \| 2 \|/);
  assert.match(evidence, /\*\*41\*\* \| 17 \| 2 \|/);
  assert.match(evidence, /won 76 blind verdicts to Opus's 40, with 4 ties/);
  assert.match(evidence, /Grok 37 to 19 with 4 ties, Opus as judge 39 to\s+21/);
  const shippedCraft = count((v) => v.set.startsWith("fresh-2") && !v.kind.startsWith("chat"));
  assert.match(evidence, new RegExp(`design, video and art went ${shippedCraft[0]} to ${shippedCraft[1]}:`));
});
