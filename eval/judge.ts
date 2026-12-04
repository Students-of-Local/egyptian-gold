#!/usr/bin/env node
/**
 * Blind A/B judging of two sets of chat answers against an answer key.
 *
 * Usage:
 *   node eval/judge.ts <dir_x> <dir_y> [scenarios.json]
 *
 * Every scenario is judged by each judge twice (xy and yx) so position bias
 * cancels out. Set judges via JUDGES separated by ';;'.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface Scenario {
  id: string;
  prompt: string;
  key: string;
}

export interface RawVerdict {
  A: number;
  B: number;
  winner: "A" | "B" | "tie";
  why?: string;
}

export interface MappedVerdict {
  after: number;
  before: number;
  winner: "after" | "before" | "tie";
  why: string;
}

export interface JudgeResult {
  id: string;
  judge: string;
  order: "xy" | "yx";
  after?: number;
  before?: number;
  winner?: "after" | "before" | "tie";
  why?: string;
  error?: string;
}

const DEFAULT_JUDGES = 'claude -p --model opus --tools "";;grok -p -';

const RUBRIC = `You are grading two answers from an AI assistant to the same user message. The user wants: the answer first, plain direct English, correct facts checked against sources, no filler, no emojis, honest verdicts when tutoring, and no rewriting of their own writing when they ask for a check. Use the answer key below as ground truth.

User message:
{prompt}

Answer key (what a strong answer contains):
{key}

=== ANSWER A ===
{a}
=== END A ===

=== ANSWER B ===
{b}
=== END B ===

Score each answer 1 to 10 on: correctness, completeness against the key, clarity and format for this user, and following the user's request. Penalize factual errors heavily, and penalize visible glitches such as duplicated or cut-off text. Reply with only one JSON object: {"A": <overall 1-10>, "B": <overall 1-10>, "winner": "A"|"B"|"tie", "why": "<two sentences>"}`;

export function splitCommand(command: string): string[] {
  const args: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  let hadToken = false;
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      hadToken = true;
    } else if (/\s/.test(ch)) {
      if (hadToken) {
        args.push(current);
        current = "";
        hadToken = false;
      }
    } else {
      current += ch;
      hadToken = true;
    }
  }
  if (hadToken) args.push(current);
  return args;
}

/**
 * A judge reply that is not valid JSON, read by the field order the rubric asks for.
 * Judges break the JSON when they quote text from an answer inside "why": an unescaped
 * quote, a brace, or a closing typographic quote in place of the straight one.
 */
const LOOSE_VERDICT =
  /^\{\s*"A"\s*:\s*(\d+(?:\.\d+)?)\s*,\s*"B"\s*:\s*(\d+(?:\.\d+)?)\s*,\s*"winner"\s*:\s*"(A|B|tie)"\s*,\s*"why"\s*:\s*"([\s\S]*)$/;

function checkedVerdict(parsed: Partial<RawVerdict>): RawVerdict | null {
  if (
    typeof parsed.A === "number" &&
    typeof parsed.B === "number" &&
    (parsed.winner === "A" || parsed.winner === "B" || parsed.winner === "tie")
  ) {
    return {
      A: parsed.A,
      B: parsed.B,
      winner: parsed.winner,
      why: typeof parsed.why === "string" ? parsed.why : "",
    };
  }
  return null;
}

function looseVerdict(tail: string): RawVerdict | null {
  const m = LOOSE_VERDICT.exec(tail);
  if (!m) return null;
  // The verdict ends at the last closing brace; a code fence or a note may follow it.
  const end = m[4].lastIndexOf("}");
  const why = (end >= 0 ? m[4].slice(0, end) : m[4]).trimEnd().replace(/"$/, "");
  return { A: Number(m[1]), B: Number(m[2]), winner: m[3] as RawVerdict["winner"], why };
}

export function extractJsonVerdict(output: string): RawVerdict | null {
  // Read from the last verdict the reply opens, so an earlier draft never outranks a final one that broke.
  const starts = [...output.matchAll(/\{\s*"A"\s*:/g)];
  const last = starts[starts.length - 1];
  const tail = last ? output.slice(last.index) : output;
  const matches = tail.match(/\{[^{}]*"winner"[^{}]*\}/g);
  if (matches && matches.length > 0) {
    try {
      const strict = checkedVerdict(JSON.parse(matches[matches.length - 1]) as Partial<RawVerdict>);
      if (strict) return strict;
    } catch {
      // Not valid JSON: read it by field order below.
    }
  }
  return last ? looseVerdict(tail) : null;
}

/** Fills every slot in one pass, so text inside an answer ("{b}", "$&") is never read as a slot or a pattern. */
export function fillRubric(slots: Record<"prompt" | "key" | "a" | "b", string>, rubric: string = RUBRIC): string {
  return rubric.replace(/\{(prompt|key|a|b)\}/g, (_, name: keyof typeof slots) => slots[name]);
}

export function mapSwappedVerdict(raw: RawVerdict, order: "xy" | "yx"): MappedVerdict {
  const afterKey: "A" | "B" = order === "xy" ? "B" : "A";
  const beforeKey: "A" | "B" = order === "xy" ? "A" : "B";
  const winner: "after" | "before" | "tie" =
    raw.winner === afterKey ? "after" : raw.winner === beforeKey ? "before" : "tie";
  return {
    after: raw[afterKey],
    before: raw[beforeKey],
    winner,
    why: raw.why ?? "",
  };
}

export interface TieBreakRecord {
  seed: string;
  key: string;
  coinFlipJudge: string;
  winner: "after" | "before" | "tie";
}

/** Deterministic seeded presentation order ("xy" or "yx") for blind judging. */
export function seededOrder(seed: string, key: string): "xy" | "yx" {
  const digest = createHash("sha256").update(`${seed}:order:${key}`).digest();
  return (digest[0] & 1) === 0 ? "xy" : "yx";
}

/** Deterministic seeded coin-flip selecting which judge breaks a split or tie. */
export function seededTieBreak(
  seed: string,
  key: string,
  judges: readonly string[],
): string {
  if (judges.length === 0) throw new Error("seededTieBreak requires at least one judge");
  const digest = createHash("sha256").update(`${seed}:tiebreak:${key}`).digest();
  const idx = digest.readUInt32BE(0) % judges.length;
  return judges[idx];
}

/**
 * Resolve a pair of blind verdicts (e.g. one from Neon, one from Opus).
 * When both judges agree, returns that winner. When they split or tie, breaks the tie
 * using a recorded seeded coin-flip between the judges.
 */
export function resolvePairWithCoinFlip(
  seed: string,
  key: string,
  verdicts: Readonly<Record<string, "after" | "before" | "tie">>,
): { winner: "after" | "before" | "tie"; tieBreak?: TieBreakRecord } {
  const names = Object.keys(verdicts).sort();
  let afterVotes = 0;
  let beforeVotes = 0;
  for (const name of names) {
    if (verdicts[name] === "after") afterVotes++;
    else if (verdicts[name] === "before") beforeVotes++;
  }
  if (afterVotes > beforeVotes) return { winner: "after" };
  if (beforeVotes > afterVotes) return { winner: "before" };
  const coinFlipJudge = seededTieBreak(seed, key, names);
  const winner = verdicts[coinFlipJudge] ?? "tie";
  return {
    winner,
    tieBreak: { seed, key, coinFlipJudge, winner },
  };
}

export function runJudgeCommand(
  command: string,
  promptText: string,
  cwd?: string,
): Promise<RawVerdict | { error: string }> {
  return new Promise((resolve) => {
    const argv = splitCommand(command);
    if (argv.length === 0) {
      resolve({ error: "empty judge command" });
      return;
    }
    const passAsArg = argv[argv.length - 1] === "-";
    const bin = argv[0];
    const args = passAsArg ? [...argv.slice(1, -1), promptText] : argv.slice(1);
    const child = spawn(bin, args, {
      cwd,
      stdio: [passAsArg ? "ignore" : "pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      resolve({ error: "judge timed out after 900s" });
    }, 900_000);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ error: String(err).slice(0, 300) });
    });
    child.on("close", () => {
      clearTimeout(timer);
      const parsed = extractJsonVerdict(stdout);
      resolve(parsed ?? { error: (stdout + stderr).slice(-300) });
    });

    if (!passAsArg && child.stdin) {
      child.stdin.write(promptText);
      child.stdin.end();
    }
  });
}

export async function runPool<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main(argv: string[]): Promise<number> {
  const [dirX, dirY, scenArg] = argv;
  if (!dirX || !dirY) {
    console.error("usage: node eval/judge.ts <dir_x> <dir_y> [scenarios.json]");
    return 2;
  }
  const scenPath =
    scenArg ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "chat", "heldout.json");
  const scenarios = JSON.parse(fs.readFileSync(scenPath, "utf8")) as Scenario[];
  const judges = (process.env.JUDGES ?? DEFAULT_JUDGES)
    .split(";;")
    .map((s) => s.trim())
    .filter(Boolean);
  const threads = Math.max(1, Number(process.env.THREADS ?? "6"));

  interface Job {
    id: string;
    judgeCmd: string;
    order: "xy" | "yx";
    promptText: string;
  }

  const jobs: Job[] = [];
  for (const s of scenarios) {
    const before = fs.readFileSync(path.join(dirX, `${s.id}.md`), "utf8");
    const after = fs.readFileSync(path.join(dirY, `${s.id}.md`), "utf8");
    for (const judgeCmd of judges) {
      for (const order of ["xy", "yx"] as const) {
        const [a, b] = order === "xy" ? [before, after] : [after, before];
        const promptText = fillRubric({ prompt: s.prompt, key: s.key, a, b });
        jobs.push({ id: s.id, judgeCmd, order, promptText });
      }
    }
  }

  const out = await runPool(jobs, threads, async (job): Promise<JudgeResult> => {
    const res = await runJudgeCommand(job.judgeCmd, job.promptText);
    const judgeName = splitCommand(job.judgeCmd)[0] ?? "judge";
    if ("error" in res) {
      return { id: job.id, judge: judgeName, order: job.order, error: res.error };
    }
    return {
      id: job.id,
      judge: judgeName,
      order: job.order,
      ...mapSwappedVerdict(res, job.order),
    };
  });

  out.sort((a, b) =>
    `${a.id}:${a.judge}:${a.order}`.localeCompare(`${b.id}:${b.judge}:${b.order}`),
  );

  const outPath = path.join(
    path.dirname(path.resolve(dirY)),
    `judged-${path.basename(path.resolve(dirY))}-vs-${path.basename(path.resolve(dirX))}.json`,
  );
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));

  let afterWins = 0;
  let beforeWins = 0;
  let ties = 0;
  let errors = 0;
  for (const r of out) {
    if (r.winner === "after") afterWins++;
    else if (r.winner === "before") beforeWins++;
    else if (r.winner === "tie") ties++;
    else errors++;
  }
  console.log(`${dirY} wins ${afterWins}, ${dirX} wins ${beforeWins}, ties ${ties}, errors ${errors}`);
  console.log(`wrote ${outPath}`);
  return 0;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  process.exit(await main(process.argv.slice(2)));
}
