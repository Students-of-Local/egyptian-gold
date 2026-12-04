import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  lintSkillMarkdown,
  lintSkillsDirectory,
  lintText,
  MAX_CATALOG_DESCRIPTION_CHARS,
  MAX_SKILL_DESCRIPTION_CHARS,
} from "./lint.ts";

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

test("all shipped skills pass frontmatter, description budget, relative link, and section ref checks", () => {
  const findings = lintSkillsDirectory(path.join(REPO_ROOT, "skills"));
  assert.deepEqual(findings, []);
});

test("skill linter catches broken relative links, mismatched names, oversized descriptions, and broken section refs", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "skill-lint-"));
  const budgetTmp = fs.mkdtempSync(path.join(os.tmpdir(), "skill-budget-"));
  try {
    const skillDir = path.join(tmp, "demo-skill");
    fs.mkdirSync(skillDir, { recursive: true });

    const badSkill = [
      "---",
      "name: wrong-name",
      `description: ${"x".repeat(MAX_SKILL_DESCRIPTION_CHARS + 1)}`,
      "---",
      "# Demo",
      "## 1. Real section",
      "See [missing](does-not-exist.md) and [ok](https://example.com) and section 9.",
    ].join("\n");
    const skillPath = path.join(skillDir, "SKILL.md");
    fs.writeFileSync(skillPath, badSkill);

    const refPath = path.join(skillDir, "extra.md");
    fs.writeFileSync(refPath, "Reference for section 7 of `SKILL.md`.\nSee [gone](./nope.md).\n");

    const skillQuirks = new Set(lintSkillMarkdown(skillPath).map((f) => f.quirk));
    assert.ok(skillQuirks.has("frontmatter-name"));
    assert.ok(skillQuirks.has("description-length"));
    assert.ok(skillQuirks.has("broken-link"));
    assert.ok(skillQuirks.has("broken-section-ref"));

    const refQuirks = new Set(lintSkillMarkdown(refPath).map((f) => f.quirk));
    assert.ok(refQuirks.has("broken-section-ref"));
    assert.ok(refQuirks.has("broken-link"));

    // Catalog description budget check
    const perSkillLen = Math.ceil((MAX_CATALOG_DESCRIPTION_CHARS + 10) / 5);
    for (let i = 1; i <= 5; i++) {
      const dir = path.join(budgetTmp, `s-${i}`);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, "SKILL.md"),
        `---\nname: s-${i}\ndescription: ${"a".repeat(perSkillLen)}\n---\n# S${i}\n## 1. First\n`,
      );
    }
    const budgetFindings = lintSkillsDirectory(budgetTmp);
    assert.ok(budgetFindings.some((f) => f.quirk === "catalog-description-budget"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(budgetTmp, { recursive: true, force: true });
  }
});

test("plugin manifests are valid JSON and expose every shipped skill", () => {
  const skillsDir = path.join(REPO_ROOT, "skills");
  const expectedSkills = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => `./skills/${d.name}`)
    .sort();

  const claudeRaw = fs.readFileSync(path.join(REPO_ROOT, ".claude-plugin", "plugin.json"), "utf8");
  const claude = JSON.parse(claudeRaw) as Record<string, unknown>;
  assert.match(String(claude.name), /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.equal(typeof claude.version, "string");
  assert.equal(typeof claude.description, "string");
  assert.equal(claude.license, "MIT");
  assert.ok(Array.isArray(claude.skills));
  const claudeSkills = (claude.skills as string[]).slice().sort();
  assert.deepEqual(claudeSkills, expectedSkills);
  for (const rel of claudeSkills) {
    assert.ok(fs.existsSync(path.join(REPO_ROOT, rel, "SKILL.md")), `missing ${rel}/SKILL.md`);
  }

  const cursorRaw = fs.readFileSync(path.join(REPO_ROOT, ".cursor-plugin", "plugin.json"), "utf8");
  const cursor = JSON.parse(cursorRaw) as Record<string, unknown>;
  assert.match(String(cursor.name), /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.equal(typeof cursor.version, "string");
  assert.equal(typeof cursor.description, "string");
  assert.equal(cursor.license, "MIT");
  assert.equal(cursor.skills, "./skills/");
  assert.ok(fs.existsSync(path.join(REPO_ROOT, String(cursor.skills))), "cursor skills path exists");
  assert.ok(fs.existsSync(path.join(REPO_ROOT, String(cursor.logo))), "cursor logo path exists");
});
