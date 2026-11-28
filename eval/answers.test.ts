import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "answers");
const verdicts: { prompt: string; kind: string }[] = JSON.parse(
  fs.readFileSync(path.join(here, "results", "fresh-verdicts.json"), "utf8"),
);

// Rendered pages and videos are published in follow-up PRs, each removing its ids from this set.
const renderedPending = new Set(["f7-page", "g7-page", "f8-video", "g8-video"]);

// The files a verdict was judged on, relative to eval/answers.
function judgedFiles(v: { prompt: string; kind: string }): string[] {
  const sample = /^chat, sample (\d)$/.exec(v.kind);
  if (sample) return ["neon", "opus"].map((who) => `chat/${who}-${sample[1]}/${v.prompt}.md`);
  if (v.kind === "art prompt") return ["neon", "opus"].map((who) => `craft/${v.prompt}/${who}.md`);
  if (v.kind.startsWith("rendered")) {
    if (renderedPending.has(v.prompt)) return [];
    return ["neon", "opus"].flatMap((who) => [`craft/${v.prompt}/${who}.html`, `craft/${v.prompt}/${who}-judged.jpg`]);
  }
  throw new Error(`unknown verdict kind: ${v.kind}`);
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.relative(root, path.join(dir, e.name))],
  );
}

const onDisk = walk(root).filter((f) => f !== "README.md");
const needed = new Set(verdicts.flatMap(judgedFiles));

test("every verdict's answers are published", () => {
  const missing = [...needed].filter((f) => !onDisk.includes(f));
  assert.deepEqual(missing, []);
});

test("every published answer belongs to a verdict", () => {
  assert.deepEqual(onDisk.filter((f) => !needed.has(f)), []);
});

test("no published answer names a local path", () => {
  const leaks = onDisk
    .filter((f) => /\.(md|html)$/.test(f))
    .filter((f) => /file:\/\/|\/Users\/|\/private\/|\/home\//.test(fs.readFileSync(path.join(root, f), "utf8")));
  assert.deepEqual(leaks, []);
});
