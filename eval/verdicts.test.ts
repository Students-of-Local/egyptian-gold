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

interface SiteVerdict {
  id: string;
  judge: "neon" | "opus";
  order: string;
  winner: "neon" | "opus" | "tie";
}

interface SiteItem {
  id: string;
  checker_fails: { neon: number; opus: number };
  verdicts: SiteVerdict[];
}

interface SiteVerdictsFile {
  items: SiteItem[];
}

interface SiteRow {
  neon: number;
  opus: number;
  tie: number;
  opusJudge: [number, number];
  neonJudge: [number, number];
  checkerFails: [number, number];
}

function sectionOf(doc: string, docName: string, heading: string): string {
  const lines = doc.split("\n");
  const start = lines.findIndex((line) => line.trim() === heading);
  assert.ok(start >= 0, `${docName} has no "${heading}" section`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("#"));
  return (end >= 0 ? rest.slice(0, end) : rest).join("\n");
}

function tallySiteItem(item: SiteItem): SiteRow {
  const row: SiteRow = {
    neon: 0,
    opus: 0,
    tie: 0,
    opusJudge: [0, 0],
    neonJudge: [0, 0],
    checkerFails: [item.checker_fails.neon, item.checker_fails.opus],
  };
  for (const v of item.verdicts) {
    row[v.winner]++;
    if (v.judge === "opus") {
      if (v.winner === "neon") row.opusJudge[0]++;
      else if (v.winner === "opus") row.opusJudge[1]++;
    } else if (v.judge === "neon") {
      if (v.winner === "neon") row.neonJudge[0]++;
      else if (v.winner === "opus") row.neonJudge[1]++;
    }
  }
  return row;
}

function parseSiteTable(section: string, docName: string): Map<string, SiteRow> {
  const rows = new Map<string, SiteRow>();
  for (const line of section.split("\n")) {
    const cells = line.split("|").slice(1, -1).map((c) => c.trim().replace(/\*\*/g, ""));
    if (cells.length !== 7 || !/^\d+$/.test(cells[1] ?? "")) continue;
    const label = cells[0] ?? "";
    const idMatch = label.match(/`([^`]+)`/);
    const key = idMatch ? idMatch[1] : label;
    const opusMatch = (cells[4] ?? "").match(/^(\d+)\s+to\s+(\d+)$/);
    const neonMatch = (cells[5] ?? "").match(/^(\d+)\s+to\s+(\d+)$/);
    const failMatch = (cells[6] ?? "").match(/^(\d+)\s*\/\s*(\d+)$/);
    assert.ok(opusMatch, `${docName} ${key}: invalid Opus judge cell "${cells[4]}"`);
    assert.ok(neonMatch, `${docName} ${key}: invalid Neon judge cell "${cells[5]}"`);
    assert.ok(failMatch, `${docName} ${key}: invalid checker fails cell "${cells[6]}"`);
    rows.set(key, {
      neon: Number(cells[1]),
      opus: Number(cells[2]),
      tie: Number(cells[3]),
      opusJudge: [Number(opusMatch[1]), Number(opusMatch[2])],
      neonJudge: [Number(neonMatch[1]), Number(neonMatch[2])],
      checkerFails: [Number(failMatch[1]), Number(failMatch[2])],
    });
  }
  return rows;
}

test("the site Set K tables match site-verdicts.json", () => {
  const siteData = JSON.parse(
    fs.readFileSync(new URL("eval/results/site-verdicts.json", root), "utf8"),
  ) as SiteVerdictsFile;

  const expectedIds = ["k1-site", "k2-video", "k3-logo"] as const;
  const byId = new Map(siteData.items.map((item) => [item.id, item]));
  assert.deepEqual(
    siteData.items.map((item) => item.id),
    [...expectedIds],
    "site-verdicts.json items should match Set K ids",
  );

  const expected = new Map<string, SiteRow>();
  const total: SiteRow = {
    neon: 0,
    opus: 0,
    tie: 0,
    opusJudge: [0, 0],
    neonJudge: [0, 0],
    checkerFails: [0, 0],
  };

  for (const id of expectedIds) {
    const item = byId.get(id);
    assert.ok(item, `site-verdicts.json missing ${id}`);
    const row = tallySiteItem(item);
    expected.set(id, row);
    total.neon += row.neon;
    total.opus += row.opus;
    total.tie += row.tie;
    total.opusJudge[0] += row.opusJudge[0];
    total.opusJudge[1] += row.opusJudge[1];
    total.neonJudge[0] += row.neonJudge[0];
    total.neonJudge[1] += row.neonJudge[1];
    total.checkerFails[0] += row.checkerFails[0];
    total.checkerFails[1] += row.checkerFails[1];
  }
  expected.set("Total", total);

  for (const [docName, doc, heading] of [
    ["README.md", readme, "### Sites, link previews and logos: 3 new prompts"],
    ["EVIDENCE.md", evidence, "### Sites, link previews and logos: 3 new prompts (Set K)"],
  ] as const) {
    const section = sectionOf(doc, docName, heading);
    const rows = parseSiteTable(section, docName);
    assert.equal(rows.size, expected.size, `${docName}: expected ${expected.size} Set K rows`);
    for (const [key, want] of expected) {
      assert.deepEqual(rows.get(key), want, `${docName} Set K row ${key}`);
    }
    assert.match(section, /Opus-only verdicts/, `${docName}: missing Opus-only verdicts caveat`);
    assert.match(section, /Neon-only/, `${docName}: missing Neon-only caveat`);
  }
});
