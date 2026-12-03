#!/bin/sh
# Run one eval prompt through a model in the Antigravity CLI, with or without a skill.
#   eval/run.sh <prompt-id> [skill-name]      e.g. eval/run.sh v1-video neon-video
# The prompt is eval/prompts/<id>.txt, or the scenario with that id in
# eval/chat/*.json or eval/eng/*.json.
#   EVAL_MODEL       model to run (default gemini-4-neon-high). `agy models` lists
#                    them: EVAL_MODEL=claude-sonnet-5-5-high runs the same skill on
#                    Sonnet. NEON_MODEL still works.
#   EVAL_SKILLS_DIR  another copy of skills/ (an older commit, a candidate).
#   EVAL_OUT_DIR     where the reply lands (default eval/out/<arm>/<prompt-id>/).
# Runs in a throwaway folder and an isolated temporary HOME so global
# skills/GEMINI.md/AGENTS.md never leak across arms.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
id=$1; skill=${2:-}
skills_dir=$(cd "${EVAL_SKILLS_DIR:-$here/../skills}" && pwd)
if [ -f "$here/prompts/$id.txt" ]; then
  prompt=$(cat "$here/prompts/$id.txt")
else
  prompt=$(node -e '
    const fs = require("fs"), path = require("path");
    const [root, id] = process.argv.slice(1);
    for (const dir of ["chat", "eng"]) {
      for (const f of fs.readdirSync(path.join(root, dir)).filter((n) => n.endsWith(".json")).sort()) {
        const hit = JSON.parse(fs.readFileSync(path.join(root, dir, f), "utf8")).find((s) => s.id === id && s.prompt);
        if (hit) { process.stdout.write(hit.prompt); process.exit(0); }
      }
    }
    console.error("no prompt with id " + id); process.exit(1);
  ' "$here" "$id")
fi
arm=${skill:-plain}
out="${EVAL_OUT_DIR:-$here/out/$arm/$id}"; rm -rf "$out"; mkdir -p "$out"; cd "$out"
if [ -n "$skill" ]; then
  prompt="Follow this skill exactly:
$(cat "$skills_dir/$skill/SKILL.md")

Task:
$prompt"
fi
orig_home="${HOME}"
iso_home=$(mktemp -d "${TMPDIR:-/tmp}/agy-iso-XXXXXX")
trap 'rm -rf "$iso_home"' EXIT INT TERM
mkdir -p "$iso_home/.gemini/config/skills"
if [ -d "$orig_home/.gemini/antigravity-cli" ]; then
  ln -s "$orig_home/.gemini/antigravity-cli" "$iso_home/.gemini/antigravity-cli"
fi
HOME="$iso_home" agy --sandbox --dangerously-skip-permissions --add-dir "$out" \
  --model "${EVAL_MODEL:-${NEON_MODEL:-gemini-4-neon-high}}" --disable-slash-commands \
  --print-timeout 900s -p="$prompt" > reply.md 2> agy.err
echo "$arm $id: $(ls "$out")"
