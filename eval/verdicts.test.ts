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
  assert.match(evidence, /\*\*35\*\* \| 23 \| 2 \|/);
  assert.match(evidence, /\*\*41\*\* \| 17 \| 2 \|/);
  assert.match(evidence, /won 76 blind verdicts to Opus's 40, with 4 ties/);
  assert.match(evidence, /Grok 37 to 19 with 4 ties, Opus as judge 39 to\s+21/);
  const first = (t: Task) => count((v) => v.set.startsWith("fresh-1") && taskOf(v) === t);
  assert.match(readme, new RegExp(`code\\s+video won ${first("video")[0]} to ${first("video")[1]} and its art prompt ${first("art")[0]} to ${first("art")[1]}\\.`));
  const shippedCraft = count((v) => v.set.startsWith("fresh-2") && !v.kind.startsWith("chat"));
  assert.match(evidence, new RegExp(`design, video and art went ${shippedCraft[0]} to ${shippedCraft[1]}:`));
});

type Task = "chat" | "page" | "video" | "art";

function taskOf(v: Verdict): Task {
  if (v.kind.startsWith("chat")) return "chat";
  if (v.kind === "art prompt") return "art";
  return v.prompt.endsWith("-page") ? "page" : "video";
}

// Rows of the first table under a README heading, keyed by label, as [neon, opus, tie].
function table(heading: string): Map<string, number[]> {
  const at = readme.indexOf(`### ${heading}`);
  assert.ok(at >= 0, `README has no "### ${heading}" section`);
  const rows = new Map<string, number[]>();
  for (const line of readme.slice(at).split("\n").slice(1)) {
    if (line.startsWith("#")) break;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim().replace(/\*\*/g, ""));
    if (cells.length === 4 && /^\d+$/.test(cells[1] ?? "")) rows.set(cells[0] as string, cells.slice(1).map(Number));
  }
  return rows;
}

// Each README scoreboard row must equal the count from the verdicts, row by row.
test("the README scoreboards match the verdicts", () => {
  const labels: Array<[string, Task | "total"]> = [
    ["Chat", "chat"],
    ["Web page", "page"],
    ["20 second code video", "video"],
    ["Image prompt", "art"],
    ["Total", "total"],
  ];
  for (const [heading, inSet] of [
    ["The skills as shipped", (v: Verdict) => v.set.startsWith("fresh-2")],
    ["Both rounds", () => true],
  ] as const) {
    const rows = table(heading);
    assert.equal(rows.size, labels.length, `${heading}: expected ${labels.length} rows`);
    for (const [prefix, task] of labels) {
      const row = [...rows].find(([label]) => label.startsWith(prefix));
      assert.ok(row, `${heading}: no row starting "${prefix}"`);
      const want = count((v) => inSet(v) && (task === "total" || taskOf(v) === task));
      assert.deepEqual(row[1], want, `${heading}: ${row[0]}`);
    }
  }
});
