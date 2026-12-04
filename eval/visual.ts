#!/usr/bin/env node
/**
 * Blind A/B judging of two rendered results (a page sheet, video frames, a logo sheet).
 *
 * Usage:
 *   node eval/visual.ts <dir_x> <dir_y> <keys.json>
 *
 * Each dir holds one image per scenario, named <id>.jpg or <id>.png, or a numbered
 * set <id>-1.jpg, <id>-2.jpg, ... when one image would be too small to read. Every judge
 * sees each pair twice (xy and yx) as A and B in a fresh folder that holds only
 * the two images, so file names and paths give nothing away. Judges must be able
 * to open image files: set JUDGES (separated by ';;') to commands that can.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type JudgeResult, mapSwappedVerdict, runJudgeCommand, runPool, splitCommand } from "./judge.ts";

const DEFAULT_JUDGES =
  'claude -p --model opus --tools Read --allowedTools Read --setting-sources "";;cursor-agent -p --trust --mode ask --model grok-4.7-medium -';

const RUBRIC = `You are grading two results made for the same request. Result A is the image file or files {a} and result B is {b}, all in the current folder. Open every file and look at all of them before you answer. The files show one result as rendered: a web page at desktop width from top to bottom and then at phone width, or frames of a video in time order.

The request:
{prompt}

What a strong result has:
{key}

Score each result 1 to 10 on: doing what the request asked, correct facts and nothing invented, text a person can read at the size shown, layout with nothing cut off or overlapping, and craft a careful designer would sign. Judge only what the images show. Reply with only one JSON object: {"A": <overall 1-10>, "B": <overall 1-10>, "winner": "A"|"B"|"tie", "why": "<two sentences>"}`;

/** The images for one scenario: `<id>.jpg|png`, or the numbered set `<id>-1.jpg`, `<id>-2.jpg`, ... in order. */
export function findImages(dir: string, id: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const single = ["jpg", "png"].map((ext) => path.join(dir, `${id}.${ext}`)).find((f) => fs.existsSync(f));
  if (single) return [single];
  const part = new RegExp(`^${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)\\.(jpg|png)$`);
  return fs
    .readdirSync(dir)
    .map((name) => ({ name, m: part.exec(name) }))
    .filter((f): f is { name: string; m: RegExpExecArray } => f.m !== null)
    .sort((p, q) => Number(p.m[1]) - Number(q.m[1]))
    .map((f) => path.join(dir, f.name));
}

/** One error row per scenario that has no image on one side, so a failed render is counted, never dropped. */
export function missingImageRows(ids: readonly string[], dirX: string, dirY: string): JudgeResult[] {
  return ids.flatMap((id) =>
    [dirX, dirY]
      .filter((dir) => findImages(dir, id).length === 0)
      .map((dir): JudgeResult => ({ id, judge: "none", order: "xy", error: `no image for ${id} in ${dir}` })),
  );
}

export function fillVisualRubric(slots: Record<"prompt" | "key" | "a" | "b", string>): string {
  return RUBRIC.replace(/\{(prompt|key|a|b)\}/g, (_, name: keyof typeof slots) => slots[name]);
}

async function main(argv: string[]): Promise<number> {
  const [dirX, dirY, keysPath] = argv;
  if (!dirX || !dirY || !keysPath) {
    console.error("usage: node eval/visual.ts <dir_x> <dir_y> <keys.json>");
    return 2;
  }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const keys = JSON.parse(fs.readFileSync(keysPath, "utf8")) as { id: string; key: string; prompt?: string }[];
  const judges = (process.env.JUDGES ?? DEFAULT_JUDGES).split(";;").map((s) => s.trim()).filter(Boolean);
  const scratch = fs.mkdtempSync(path.join(process.env.TMPDIR ?? os.tmpdir(), "visual-"));

  const jobs: { id: string; judgeCmd: string; order: "xy" | "yx"; dir: string; promptText: string }[] = [];
  for (const k of keys) {
    const x = findImages(dirX, k.id);
    const y = findImages(dirY, k.id);
    if (!x.length || !y.length) continue;
    const prompt = k.prompt ?? fs.readFileSync(path.join(here, "prompts", `${k.id}.txt`), "utf8");
    for (const judgeCmd of judges) {
      for (const order of ["xy", "yx"] as const) {
        const dir = fs.mkdtempSync(path.join(scratch, "pair-"));
        const [first, second] = order === "xy" ? [x, y] : [y, x];
        const place = (files: string[], letter: string) =>
          files.map((file, i) => {
            const name = `${letter}${files.length > 1 ? `-${i + 1}` : ""}${path.extname(file)}`;
            fs.copyFileSync(file, path.join(dir, name));
            return name;
          });
        const a = place(first, "A").join(", ");
        const b = place(second, "B").join(", ");
        jobs.push({ id: k.id, judgeCmd, order, dir, promptText: fillVisualRubric({ prompt, key: k.key, a, b }) });
      }
    }
  }

  const judged = await runPool(jobs, Math.max(1, Number(process.env.THREADS ?? "4")), async (job): Promise<JudgeResult> => {
    const res = await runJudgeCommand(job.judgeCmd, job.promptText, job.dir);
    const judge = splitCommand(job.judgeCmd)[0] ?? "judge";
    return "error" in res
      ? { id: job.id, judge, order: job.order, error: res.error }
      : { id: job.id, judge, order: job.order, ...mapSwappedVerdict(res, job.order) };
  });
  fs.rmSync(scratch, { recursive: true, force: true });
  const out = [...missingImageRows(keys.map((k) => k.id), dirX, dirY), ...judged];
  out.sort((p, q) => `${p.id}:${p.judge}:${p.order}`.localeCompare(`${q.id}:${q.judge}:${q.order}`));

  const outPath = path.join(
    path.dirname(path.resolve(dirY)),
    `visual-${path.basename(path.resolve(dirY))}-vs-${path.basename(path.resolve(dirX))}.json`,
  );
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  const count = (w: string) => out.filter((r) => r.winner === w).length;
  console.log(`${dirY} wins ${count("after")}, ${dirX} wins ${count("before")}, ties ${count("tie")}, errors ${out.filter((r) => r.error).length}`);
  console.log(`wrote ${outPath}`);
  return out.some((r) => r.error) ? 1 : 0;
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  process.exit(await main(process.argv.slice(2)));
}
