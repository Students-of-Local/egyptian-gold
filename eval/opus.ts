#!/usr/bin/env node
/**
 * Runs the Opus side of a chat comparison: Claude Code with web search and
 * fetch and no other instructions (no CLAUDE.md, settings, MCP servers or
 * skills). Usage: node eval/opus.ts <scenarios.json> <out_dir>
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [scenarios, out] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY; // use the signed-in plan, never API billing
  for (const s of JSON.parse(fs.readFileSync(scenarios, "utf8")) as { id: string; prompt: string }[]) {
    const r = spawnSync("claude", [...opusArgs], { input: s.prompt, env, encoding: "utf8", cwd: fs.mkdtempSync(path.join(process.env.TMPDIR ?? "/tmp", "opus-")) });
    fs.writeFileSync(path.join(out, `${s.id}.md`), r.stdout);
  }
}
