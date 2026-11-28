import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { lintText } from "./lint.ts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
test("lintText catches dashes, redirect links, placeholders, padding, emoji, stock phrases, and length", () => {
  const dirty = [
    "Here is a robust, seamless answer\u2014check https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc.",
    "Visit [Library name] today! \u{1F389}",
    "Write this down: does that make sense?",
  ].join("\n");

  const findings = lintText(dirty, { maxWords: 10 });
  const quirks = new Set(findings.map((f) => f.quirk));

  assert.ok(quirks.has("dash"));
  assert.ok(quirks.has("redirect-link"));
  assert.ok(quirks.has("placeholder"));
  assert.ok(quirks.has("padding"));
  assert.ok(quirks.has("emoji"));
  assert.ok(quirks.has("stock-phrase"));
  assert.ok(quirks.has("length"));
});

test("lintText ignores fenced code blocks for prose quirks", () => {
  const clean = [
    "Plain answer with no filler.",
    "```md",
    "This example has an em dash \u2014 and delve inside a code block.",
    "```",
  ].join("\n");

  assert.deepEqual(lintText(clean), []);
});

test("all shipped skills have valid YAML frontmatter and zero em/en dashes", () => {
  const skillsDir = path.join(REPO_ROOT, "skills");
  const dirs = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  assert.ok(dirs.length >= 6, `expected at least 6 skills, got ${dirs.length}`);

  for (const name of dirs) {
    const skillPath = path.join(skillsDir, name, "SKILL.md");
    const content = fs.readFileSync(skillPath, "utf8");
    assert.match(content, /^---\nname:\s+\S+\ndescription:\s+.+\n---/m, `${name} missing frontmatter`);
    assert.equal(
      /[\u2013\u2014]/.test(content),
      false,
      `${name}/SKILL.md contains a literal em or en dash`,
    );
  }
});

test("docs mode flags redirect links and placeholders in prose, not in code or quotes", () => {
  const bare = "See https://vertexaisearch.cloud.google.com/grounding-api-redirect/xyz and sign as [Your name].";
  const quirks = lintText(bare, { docsMode: true }).map((f) => f.quirk).sort();
  assert.deepEqual(quirks, ["placeholder", "redirect-link"]);
  const quoted = 'Neon cites `vertexaisearch.cloud.google.com` links and writes "[Your name]".';
  assert.deepEqual(lintText(quoted, { docsMode: true }), []);
});
