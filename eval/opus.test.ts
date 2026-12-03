import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { opusArgs, skillFor, withSkill } from "./opus.ts";

// The Opus side must get the bare prompt: any added instructions skew the comparison.
test("the Opus run adds no instructions", () => {
  for (const flag of ["--system-prompt", "--append-system-prompt", "--system-prompt-file", "--append-system-prompt-file", "--add-dir", "--plugin-dir"]) {
    assert.ok(!opusArgs.includes(flag), `${flag} must not be passed`);
  }
  const i = opusArgs.indexOf("--setting-sources");
  assert.ok(i >= 0 && opusArgs[i + 1] === "", "settings, CLAUDE.md and skills must be off");
  assert.ok(opusArgs.includes("--strict-mcp-config"));
});

test("each prompt id maps to the skill it is run with", () => {
  const cases: [string, string | null][] = [
    ["m1-tutor", "neon-research"],
    ["m2-factcheck", "neon-research"],
    ["m3-humanities", "neon-research"],
    ["m6-studyplan", "neon-research"],
    ["m5-writing", "neon-writing"],
    ["g5-proofread", "neon-writing"],
    ["m4-video", "neon-video"],
    ["m7-page", "neon-design"],
    ["m9-art", "neon-art"],
    ["l3-logo-lab", "neon-logo"],
    ["m10-review", "neon-engineering"],
    ["e2-bugfix-ratelimit", "neon-engineering"],
    ["e3-refactor-exec", "neon-engineering"],
    ["x1-unknown", null],
    ["e4-restart-worker", null],
    ["e5-fix-chart", "neon-engineering"],
  ];
  for (const [id, skill] of cases) assert.equal(skillFor(id), skill, id);
});

test("the skill wrapper matches eval/run.sh", () => {
  assert.equal(withSkill("Do it.", "RULES"), "Follow this skill exactly:\nRULES\n\nTask:\nDo it.");
  const sh = fs.readFileSync(new URL("./run.sh", import.meta.url), "utf8");
  assert.ok(sh.includes("Follow this skill exactly:"), "run.sh must use the same first line");
  assert.ok(sh.includes("\nTask:\n"), "run.sh must use the same task line");
});
