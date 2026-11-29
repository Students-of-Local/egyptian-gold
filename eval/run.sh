#!/bin/sh
# Run one eval prompt through Neon in the Antigravity CLI, with or without a skill.
#   eval/run.sh <prompt-id> [skill-name]      e.g. eval/run.sh v1-video neon-video
# Output lands in eval/out/<arm>/<prompt-id>/. Runs in a throwaway folder and an
# isolated temporary HOME so global skills/GEMINI.md/AGENTS.md never leak across arms.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
id=$1; skill=${2:-}
prompt=$(cat "$here/prompts/$id.txt")
arm=${skill:-plain}
out="${EVAL_OUT_DIR:-$here/out/$arm/$id}"; rm -rf "$out"; mkdir -p "$out"; cd "$out"
if [ -n "$skill" ]; then
  prompt="Follow this skill exactly:
$(cat "$here/../skills/$skill/SKILL.md")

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
  --model "${NEON_MODEL:-gemini-4-neon-high}" --disable-slash-commands \
  --print-timeout 900s -p="$prompt" > reply.md 2> agy.err
echo "$arm $id: $(ls "$out")"
