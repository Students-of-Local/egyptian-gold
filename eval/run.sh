#!/bin/sh
# Run one eval prompt through Neon in the Antigravity CLI, with or without a skill.
#   eval/run.sh <prompt-id> [skill-name]      e.g. eval/run.sh v1-video neon-video
# Output lands in eval/out/<arm>/<prompt-id>/. Runs in a throwaway folder because
# headless agy needs permission bypass flags to write files (see QUIRKS.md).
set -eu
here=$(cd "$(dirname "$0")" && pwd)
id=$1; skill=${2:-}
prompt=$(cat "$here/prompts/$id.txt")
arm=${skill:-plain}
out="$here/out/$arm/$id"; rm -rf "$out"; mkdir -p "$out"; cd "$out"
if [ -n "$skill" ]; then
  prompt="Follow this skill exactly:
$(cat "$here/../skills/$skill/SKILL.md")

Task:
$prompt"
fi
agy --sandbox --dangerously-skip-permissions --add-dir "$out" \
  --model "${NEON_MODEL:-gemini-4-neon-high}" --disable-slash-commands \
  --print-timeout 900s -p="$prompt" > reply.md 2> agy.err
echo "$arm $id: $(ls "$out")"
