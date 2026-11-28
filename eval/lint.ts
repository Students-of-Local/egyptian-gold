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

export interface LintOptions {
  maxWords?: number;
  docsMode?: boolean;
}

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
  for (const file of files) {
    const resolved = path.resolve(file);
    const findings = lintFile(resolved, { maxWords, docsMode });
    for (const finding of findings) {
      console.log(`${file}: ${finding.quirk}: ${finding.detail}`);
      totalFindings++;
    }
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
