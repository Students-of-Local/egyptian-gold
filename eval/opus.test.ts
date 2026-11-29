import { test } from "node:test";
import assert from "node:assert/strict";
import { opusArgs } from "./opus.ts";

// The Opus side must get the bare prompt: any added instructions skew the comparison.
test("the Opus run adds no instructions", () => {
  for (const flag of ["--system-prompt", "--append-system-prompt", "--system-prompt-file", "--append-system-prompt-file", "--add-dir", "--plugin-dir"]) {
    assert.ok(!opusArgs.includes(flag), `${flag} must not be passed`);
  }
  const i = opusArgs.indexOf("--setting-sources");
  assert.ok(i >= 0 && opusArgs[i + 1] === "", "settings, CLAUDE.md and skills must be off");
  assert.ok(opusArgs.includes("--strict-mcp-config"));
});
