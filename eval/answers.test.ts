import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { publishedFiles, readSet } from "./sets.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "answers");
const verdicts: { prompt: string; kind: string }[] = JSON.parse(
  fs.readFileSync(path.join(here, "results", "fresh-verdicts.json"), "utf8"),
);
interface SiteVerdict {
  id: string;
  judge: "neon" | "opus";
  order: "XY" | "YX";
  neon: number;
  opus: number;
  winner: "neon" | "opus" | "tie";
}

interface SiteTally {
  neon: number;
  opus: number;
  tie: number;
  avg_neon: number;
  avg_opus: number;
  errors: number;
}

interface SiteItem {
  id: string;
  files: { neon: string[]; opus: string[] };
  verdicts: SiteVerdict[];
  summary: {
    per_judge: Record<"neon" | "opus", SiteTally>;
    aggregate_all: SiteTally;
    aggregate_opus_only: SiteTally;
  };
}

const siteVerdicts: { items: SiteItem[] } = JSON.parse(
  fs.readFileSync(path.join(here, "results", "site-verdicts.json"), "utf8"),
);

// The files a verdict was judged on, relative to eval/answers.
function judgedFiles(v: { prompt: string; kind: string }): string[] {
  const sample = /^chat, sample (\d)$/.exec(v.kind);
  if (sample) return ["neon", "opus"].map((who) => `chat/${who}-${sample[1]}/${v.prompt}.md`);
  if (v.kind === "art prompt") return ["neon", "opus"].map((who) => `craft/${v.prompt}/${who}.md`);
  if (v.kind.startsWith("rendered")) {
    return ["neon", "opus"].flatMap((who) => [`craft/${v.prompt}/${who}.html`, `craft/${v.prompt}/${who}-judged.jpg`]);
  }
  throw new Error(`unknown verdict kind: ${v.kind}`);
}

function siteJudgedFiles(item: { id: string; files: { neon: string[]; opus: string[] } }): string[] {
  return (["neon", "opus"] as const).flatMap((who) => [
    ...item.files[who].map((f) => `site/${item.id}/${who}/${f}`),
    `site/${item.id}/${who}-judged.jpg`,
  ]);
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.relative(root, path.join(dir, e.name))],
  );
}

const onDisk = walk(root).filter((f) => f !== "README.md" && f !== "SHA256SUMS");
const needed = new Set([
  ...verdicts.flatMap(judgedFiles),
  ...siteVerdicts.items.flatMap(siteJudgedFiles),
  ...(["setm", "setn"] as const).flatMap((set) => publishedFiles(set, readSet(set))),
]);

test("every verdict's answers are published", () => {
  const missing = [...needed].filter((f) => !onDisk.includes(f));
  assert.deepEqual(missing, []);
});

test("every published answer belongs to a verdict", () => {
  assert.deepEqual(onDisk.filter((f) => !needed.has(f)), []);
});

test("no published answer names a local path", () => {
  const leaks = onDisk
    .filter((f) => /\.(md|html|svg)$/.test(f) || path.basename(f) === "_headers")
    .filter((f) => /file:\/\/|\/Users\/|\/private\/|\/home\//.test(fs.readFileSync(path.join(root, f), "utf8")));
  assert.deepEqual(leaks, []);
});

test("no published answer changed after it was locked", () => {
  const locked: Record<string, string> = {};
  for (const line of fs.readFileSync(path.join(root, "SHA256SUMS"), "utf8").trim().split("\n")) {
    const m = /^([0-9a-f]{64}) {2}(.+)$/.exec(line);
    assert.ok(m, `bad SHA256SUMS line: ${line}`);
    locked[m[2] as string] = m[1] as string;
  }
  const actual: Record<string, string> = {};
  for (const f of onDisk) actual[f] = createHash("sha256").update(fs.readFileSync(path.join(root, f))).digest("hex");
  assert.deepEqual(actual, locked);
});

function summarizeSiteVerdicts(rows: SiteVerdict[]): SiteTally {
  const counts = { neon: 0, opus: 0, tie: 0, errors: 0 };
  let sumNeon = 0;
  let sumOpus = 0;
  for (const v of rows) {
    if (v.winner === "neon" || v.winner === "opus" || v.winner === "tie") counts[v.winner]++;
    else counts.errors++;
    sumNeon += v.neon;
    sumOpus += v.opus;
  }
  return {
    ...counts,
    avg_neon: Math.round((sumNeon / rows.length) * 100) / 100,
    avg_opus: Math.round((sumOpus / rows.length) * 100) / 100,
  };
}

test("site verdicts are complete and match their summaries", () => {
  assert.ok(siteVerdicts.items.length > 0);
  for (const item of siteVerdicts.items) {
    const pairs = item.verdicts.map((v) => `${v.judge}:${v.order}`).sort();
    assert.deepEqual(pairs, ["neon:XY", "neon:YX", "opus:XY", "opus:YX"], item.id);
    const byJudge = (judge: "neon" | "opus") => item.verdicts.filter((v) => v.judge === judge);
    assert.deepEqual(
      {
        per_judge: item.summary.per_judge,
        aggregate_all: item.summary.aggregate_all,
        aggregate_opus_only: item.summary.aggregate_opus_only,
      },
      {
        per_judge: {
          neon: summarizeSiteVerdicts(byJudge("neon")),
          opus: summarizeSiteVerdicts(byJudge("opus")),
        },
        aggregate_all: summarizeSiteVerdicts(item.verdicts),
        aggregate_opus_only: summarizeSiteVerdicts(byJudge("opus")),
      },
      item.id,
    );
  }
});
