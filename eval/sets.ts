/**
 * Reads the Set M and Set N results: several arms (a model, a harness and a skills
 * version), each judged against bare Opus 5.5 or another arm by two judges in both orders.
 */
import fs from "node:fs";

export type SetName = "setm" | "setn";

export interface SetVerdict {
  prompt: string;
  kind: string;
  arm: string;
  against: string;
  judge: "opus" | "grok";
  shown_first: string;
  arm_score: number;
  against_score: number;
  winner: string;
  why: string;
}

export interface SetFile {
  arms: Record<string, { model: string; harness: string; skills: string }>;
  verdicts: SetVerdict[];
  hidden_checks?: { prompt: string; arm: string; passed: number; total: number; failed: string[] }[];
}

export function readSet(set: SetName): SetFile {
  return JSON.parse(fs.readFileSync(new URL(`results/${set}-verdicts.json`, import.meta.url), "utf8")) as SetFile;
}

export const isText = (v: SetVerdict): boolean => v.kind === "text";
export const isRendered = (v: SetVerdict): boolean => v.kind.startsWith("rendered");

/** [won, lost, tied] for one arm against another, over the verdicts a filter keeps. */
export function tally(file: SetFile, arm: string, against: string, keep: (v: SetVerdict) => boolean = () => true): number[] {
  const rows = file.verdicts.filter((v) => v.arm === arm && v.against === against && keep(v));
  return [arm, against, "tie"].map((w) => rows.filter((v) => v.winner === w).length);
}

/** The published files behind a set's verdicts and hidden checks, relative to eval/answers. */
export function publishedFiles(set: SetName, file: SetFile): string[] {
  const out = new Set<string>();
  for (const v of file.verdicts) {
    for (const arm of [v.arm, v.against]) out.add(`${set}/${arm}/${v.prompt}.${isRendered(v) ? "html" : "md"}`);
  }
  for (const h of file.hidden_checks ?? []) out.add(`${set}/${h.arm}/${h.prompt}.md`);
  return [...out];
}
