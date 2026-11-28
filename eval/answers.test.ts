import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "answers");
const verdicts: { prompt: string; kind: string }[] = JSON.parse(
  fs.readFileSync(path.join(here, "results", "fresh-verdicts.json"), "utf8"),
);
const siteVerdicts: {
  items: { id: string; files: { neon: string[]; opus: string[] } }[];
} = JSON.parse(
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
