#!/usr/bin/env node
/**
 * Runs the Claude side of a chat comparison: Claude Code with web search and
 * fetch and no other instructions (no CLAUDE.md, settings, MCP servers or
 * skills). Usage: node eval/opus.ts <scenarios.json> <out_dir> [skills]
 *
 * With no third argument this is the bare Opus reference. Pass `skills` to
 * prefix each prompt with its matching skill the way eval/run.sh does, and set
 * EVAL_MODEL to run another Claude model the same way. It takes a Claude Code
 * model name (`sonnet`), not the agy name eval/run.sh takes.
 * EVAL_SKILLS_DIR points at another copy of skills/.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const opusArgs: readonly string[] = [
  "-p", "--model", "opus",
  "--tools", "WebSearch,WebFetch", "--allowedTools", "WebSearch,WebFetch",
  "--setting-sources", "", "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}',
  "--no-session-persistence",
];

const SKILL_BY_KIND: readonly [string[], string][] = [
  [["tutor", "factcheck", "humanities", "studyplan"], "neon-research"],
  [["writing", "proofread"], "neon-writing"],
  [["video"], "neon-video"],
  [["page", "site", "social", "landing", "pricing"], "neon-design"],
  [["logo"], "neon-logo"],
  [["art"], "neon-art"],
  [["review", "fix", "bugfix", "build", "refactor"], "neon-engineering"],
];

/** The skill a prompt id is run with, from the first word of its kind ("m2-factcheck", "e2-bugfix-ratelimit"). */
export function skillFor(id: string): string | null {
  const kind = id.replace(/^[a-z]+\d+-/, "").split("-")[0] ?? "";
  return SKILL_BY_KIND.find(([kinds]) => kinds.includes(kind))?.[1] ?? null;
}

/** The same wrapper eval/run.sh puts around a prompt. */
export function withSkill(prompt: string, skillText: string): string {
  return `Follow this skill exactly:\n${skillText}\n\nTask:\n${prompt}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [scenarios, out, mode] = process.argv.slice(2);
  if (mode === "skill-for") {
    // node eval/opus.ts <id> - skill-for  prints the skill name for a prompt id
    process.stdout.write(skillFor(scenarios) ?? "");
    process.exit(0);
  }
  fs.mkdirSync(out, { recursive: true });
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY; // use the signed-in plan, never API billing
  const here = path.dirname(fileURLToPath(import.meta.url));
  const skillsDir = process.env.EVAL_SKILLS_DIR ?? path.join(here, "..", "skills");
  const args = [...opusArgs];
  if (process.env.EVAL_MODEL) args[args.indexOf("--model") + 1] = process.env.EVAL_MODEL;
  for (const s of JSON.parse(fs.readFileSync(scenarios, "utf8")) as { id: string; prompt: string }[]) {
    const dest = path.join(out, `${s.id}.md`);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 0) continue;
    const skill = mode === "skills" ? skillFor(s.id) : null;
    if (mode === "skills" && !skill) throw new Error(`no skill is mapped to ${s.id}: add its kind to SKILL_BY_KIND`);
    const input = skill ? withSkill(s.prompt, fs.readFileSync(path.join(skillsDir, skill, "SKILL.md"), "utf8").trimEnd()) : s.prompt;
    const r = spawnSync("claude", args, { input, env, encoding: "utf8", cwd: fs.mkdtempSync(path.join(process.env.TMPDIR ?? "/tmp", "opus-")) });
    fs.writeFileSync(dest, r.stdout);
  }
}
