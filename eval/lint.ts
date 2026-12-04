#!/usr/bin/env node
/**
 * Check a Neon answer (or repo doc) for the text quirks the skills fix.
 *
 * Usage:
 *   node eval/lint.ts <file.md> [more.md ...] [--max-words N] [--docs]
 *
 * Exits 1 if any file has a finding. Each finding prints as:
 *   <file>: <quirk>: <detail>
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface LintFinding {
  quirk: string;
  detail: string;
}

export interface FileLintFinding extends LintFinding {
  file: string;
}

export interface LintOptions {
  maxWords?: number;
  docsMode?: boolean;
}

export interface SkillFrontmatter {
  name: string;
  description: string;
}

export const MAX_SKILL_DESCRIPTION_CHARS = 1024;
export const MAX_CATALOG_DESCRIPTION_CHARS = 4096;

const STOCK_PHRASES: readonly string[] = [
  "delve",
  "leverage",
  "robust",
  "seamless",
  "seamlessly",
  "effortless",
  "effortlessly",
  "tapestry",
  "it's worth noting",
  "in today's world",
  "let's dive in",
  "game-changer",
  "unlock the power",
];

const EMOJI_RX = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B50\u2705]/gu;
const DASH_RX = /[\u2013\u2014]/g;
const REDIRECT_RX = /vertexaisearch\.cloud\.google\.com|grounding-api-redirect/g;
const PLACEHOLDER_RX =
  /(?<![\]!])\[(?:Your |Insert |Library |Company |Name|Street|Price|@)[^\]\n]{0,40}\](?!\()/g;
const PADDING_RX =
  /write this down|explore further|want to learn more\?|does that make sense\?/gi;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripFencedCode(text: string): string {
  return text.replace(/```[\s\S]*?```/g, "");
}

function stripInlineCodeAndQuotes(text: string): string {
  return text.replace(/`[^`\n]+`/g, "").replace(/"[^"\n]+"/g, "");
}

export function lintText(text: string, options: LintOptions = {}): LintFinding[] {
  const { maxWords = 0, docsMode = false } = options;
  const prose = stripFencedCode(text);
  const proseForDocs = docsMode ? stripInlineCodeAndQuotes(prose) : prose;
  const findings: LintFinding[] = [];

  const dashHits = (docsMode ? prose : prose).match(DASH_RX);
  if (dashHits && dashHits.length > 0) {
    findings.push({
      quirk: "dash",
      detail: `${dashHits.length} x em or en dash`,
    });
  }

  // Docs may quote these patterns in code or quotation marks on purpose, so docs mode checks prose only.
  const redirectHits = (docsMode ? proseForDocs : text).match(REDIRECT_RX);
  if (redirectHits && redirectHits.length > 0) {
    findings.push({
      quirk: "redirect-link",
      detail: `${redirectHits.length} x search redirect link in place of the real page`,
    });
  }

  const placeholderHits = (docsMode ? proseForDocs : text).match(PLACEHOLDER_RX);
  if (placeholderHits && placeholderHits.length > 0) {
    findings.push({
      quirk: "placeholder",
      detail: `${placeholderHits.length} x bracket placeholder left in the answer`,
    });
  }

  if (!docsMode) {
    const paddingHits = prose.match(PADDING_RX);
    if (paddingHits && paddingHits.length > 0) {
      findings.push({
        quirk: "padding",
        detail: `${paddingHits.length} x padding line`,
      });
    }
  }

  const emojiHits = proseForDocs.match(EMOJI_RX);
  if (emojiHits && emojiHits.length > 0) {
    findings.push({
      quirk: "emoji",
      detail: `${emojiHits.length} emoji`,
    });
  }

  const lowered = proseForDocs.toLowerCase();
  const stockHits = STOCK_PHRASES.filter((phrase) =>
    new RegExp(`\\b${escapeRegex(phrase)}\\b`, "i").test(lowered),
  );
  if (stockHits.length > 0) {
    findings.push({
      quirk: "stock-phrase",
      detail: stockHits.join(", "),
    });
  }

  const wordCount = prose.trim() ? prose.trim().split(/\s+/).length : 0;
  if (maxWords > 0 && wordCount > maxWords) {
    findings.push({
      quirk: "length",
      detail: `${wordCount} words, limit ${maxWords}`,
    });
  }

  return findings;
}

export function lintFile(filePath: string, options: LintOptions = {}): LintFinding[] {
  const content = fs.readFileSync(filePath, "utf8");
  return lintText(content, options);
}

export function parseSkillFrontmatter(content: string): SkillFrontmatter | null {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return null;
  const lines = match[1].split(/\r?\n/);
  const fields: Record<string, string> = {};
  for (let i = 0; i < lines.length; i++) {
    const keyMatch = lines[i].match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!keyMatch) continue;
    const key = keyMatch[1];
    let value = keyMatch[2].trim();
    if (value === ">" || value === ">-" || value === "|" || value === "|-") {
      const folded = value.startsWith(">");
      const blockLines: string[] = [];
      while (i + 1 < lines.length && (/^\s+/.test(lines[i + 1]) || lines[i + 1].trim() === "")) {
        i++;
        blockLines.push(lines[i].trim());
      }
      value = blockLines.filter((line) => line.length > 0).join(folded ? " " : "\n");
    } else if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    fields[key] = value;
  }
  if (!fields.name || !fields.description) return null;
  return { name: fields.name, description: fields.description };
}

export function extractNumberedSections(markdown: string): Set<number> {
  const prose = stripFencedCode(markdown);
  const sections = new Set<number>();
  for (const match of prose.matchAll(/^#{1,6}\s+(\d+)\.\s+/gm)) {
    sections.add(Number(match[1]));
  }
  return sections;
}

function isSkillFile(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  if (!resolved.endsWith(".md")) return false;
  const parts = resolved.split(path.sep);
  const idx = parts.lastIndexOf("skills");
  // Must live at least two segments below "skills" (skills/<skill-name>/<file>.md or deeper)
  return idx >= 0 && parts.length >= idx + 3;
}

function collectMarkdownFiles(dirPath: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectMarkdownFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      results.push(full);
    }
  }
  return results.sort();
}

function normalizeRelativeLinkTarget(rawTarget: string): string | null {
  let target = rawTarget.trim();
  if (!target) return null;
  if (target.startsWith("<") && target.endsWith(">")) {
    target = target.slice(1, -1).trim();
  } else {
    target = target.split(/\s+/)[0] ?? "";
  }
  if (
    !target ||
    target.startsWith("#") ||
    /^(?:https?:|mailto:|tel:|data:)/i.test(target)
  ) {
    return null;
  }
  const clean = target.split("#")[0]?.split("?")[0] ?? "";
  return clean || null;
}

export function lintSkillMarkdown(filePath: string, content?: string): LintFinding[] {
  const resolved = path.resolve(filePath);
  const raw = content ?? fs.readFileSync(resolved, "utf8");
  const dir = path.dirname(resolved);
  const base = path.basename(resolved);
  const skillDirName = path.basename(dir);
  const findings: LintFinding[] = [];

  if (base === "SKILL.md") {
    const fm = parseSkillFrontmatter(raw);
    if (!fm) {
      findings.push({
        quirk: "frontmatter",
        detail: "missing or invalid YAML frontmatter (name and description required)",
      });
    } else {
      if (fm.name !== skillDirName) {
        findings.push({
          quirk: "frontmatter-name",
          detail: `frontmatter name "${fm.name}" does not match directory "${skillDirName}"`,
        });
      }
      if (fm.description.length > MAX_SKILL_DESCRIPTION_CHARS) {
        findings.push({
          quirk: "description-length",
          detail: `description is ${fm.description.length} chars, limit ${MAX_SKILL_DESCRIPTION_CHARS}`,
        });
      }
    }
  }

  const prose = stripFencedCode(raw);
  const proseNoInlineCode = prose.replace(/`[^`\n]+`/g, "");
  for (const match of proseNoInlineCode.matchAll(/!?\[[^\]]*\]\(([^)\n]+)\)/g)) {
    const rel = normalizeRelativeLinkTarget(match[1]);
    if (!rel) continue;
    const targetPath = path.resolve(dir, rel);
    if (!fs.existsSync(targetPath)) {
      findings.push({
        quirk: "broken-link",
        detail: `missing relative link target "${rel}"`,
      });
    }
  }

  for (const match of prose.matchAll(/\bsection\s+(\d+)\s+of\s+`?([A-Za-z0-9._/-]+\.md)`?/gi)) {
    const num = Number(match[1]);
    const refFile = match[2];
    const targetPath = path.resolve(dir, refFile);
    if (!fs.existsSync(targetPath)) {
      findings.push({
        quirk: "broken-section-ref",
        detail: `section ${num} of ${refFile}: target file does not exist`,
      });
    } else {
      const targetSections = extractNumberedSections(fs.readFileSync(targetPath, "utf8"));
      if (!targetSections.has(num)) {
        findings.push({
          quirk: "broken-section-ref",
          detail: `section ${num} not found in ${refFile}`,
        });
      }
    }
  }

  if (base === "SKILL.md") {
    const ownSections = extractNumberedSections(raw);
    for (const match of prose.matchAll(/\bsection\s+(\d+)\b(?!\s+of\b)/gi)) {
      const num = Number(match[1]);
      if (!ownSections.has(num)) {
        findings.push({
          quirk: "broken-section-ref",
          detail: `section ${num} not found in ${base}`,
        });
      }
    }
  }

  return findings;
}

export function lintSkillsDirectory(skillsDir: string): FileLintFinding[] {
  const root = path.resolve(skillsDir);
  const findings: FileLintFinding[] = [];
  const dirs = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  let totalDescriptionChars = 0;

  for (const dirName of dirs) {
    const skillDir = path.join(root, dirName);
    const skillPath = path.join(skillDir, "SKILL.md");
    if (!fs.existsSync(skillPath)) {
      findings.push({
        file: path.relative(root, skillPath),
        quirk: "missing-skill",
        detail: `missing SKILL.md in ${dirName}`,
      });
      continue;
    }

    const fm = parseSkillFrontmatter(fs.readFileSync(skillPath, "utf8"));
    if (fm) totalDescriptionChars += fm.description.length;

    const mdFiles = collectMarkdownFiles(skillDir);

    for (const fullPath of mdFiles) {
      for (const finding of lintSkillMarkdown(fullPath)) {
        findings.push({
          file: path.relative(root, fullPath),
          ...finding,
        });
      }
    }
  }

  if (totalDescriptionChars > MAX_CATALOG_DESCRIPTION_CHARS) {
    findings.push({
      file: "skills",
      quirk: "catalog-description-budget",
      detail: `total skill descriptions are ${totalDescriptionChars} chars, limit ${MAX_CATALOG_DESCRIPTION_CHARS}`,
    });
  }

  return findings;
}

function main(argv: string[]): number {
  let maxWords = 0;
  let docsMode = false;
  const files: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--max-words") {
      const next = argv[++i];
      if (!next || Number.isNaN(Number(next))) {
        console.error("--max-words requires a number");
        return 2;
      }
      maxWords = Number(next);
    } else if (arg === "--docs") {
      docsMode = true;
    } else if (arg.startsWith("-")) {
      console.error(`unknown flag: ${arg}`);
      return 2;
    } else {
      files.push(arg);
    }
  }

  if (files.length === 0) {
    console.error("usage: node eval/lint.ts <file.md> [...] [--max-words N] [--docs]");
    return 2;
  }

  let totalFindings = 0;
  let totalSkillDescChars = 0;
  for (const file of files) {
    const resolved = path.resolve(file);
    const findings = lintFile(resolved, { maxWords, docsMode });
    if (docsMode && isSkillFile(resolved)) {
      findings.push(...lintSkillMarkdown(resolved));
      if (path.basename(resolved) === "SKILL.md") {
        const fm = parseSkillFrontmatter(fs.readFileSync(resolved, "utf8"));
        if (fm) totalSkillDescChars += fm.description.length;
      }
    }
    for (const finding of findings) {
      console.log(`${file}: ${finding.quirk}: ${finding.detail}`);
      totalFindings++;
    }
  }
  if (docsMode && totalSkillDescChars > MAX_CATALOG_DESCRIPTION_CHARS) {
    console.log(
      `skills: catalog-description-budget: total skill descriptions are ${totalSkillDescChars} chars, limit ${MAX_CATALOG_DESCRIPTION_CHARS}`,
    );
    totalFindings++;
  }
  console.log(`${files.length} file(s), ${totalFindings} finding(s)`);
  return totalFindings > 0 ? 1 : 0;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  process.exit(main(process.argv.slice(2)));
}
