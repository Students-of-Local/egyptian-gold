# gemini-neon

Skills, Saved Info and rules that bring Gemini 4 Neon's design, video, art,
writing and research up to Claude Opus 5.5 or past it, with the measurements
that show where each rule came from.

Neon is strong at layout and code. Left alone it ships video text too small to
read, landing pages with no visual identity, padded answers with callout boxes,
and long quotes that trip Gemini's recitation filter. Each skill here targets
failures we measured, with numbers Neon can check itself against.

## What's here

| Path | What it is |
| --- | --- |
| [`skills/neon-design`](skills/neon-design/SKILL.md) | Web pages, landing pages, dashboards, social graphics: identity first, then detail rules with numbers |
| [`skills/neon-video`](skills/neon-video/SKILL.md) | Code video (HTML, Canvas, Remotion, FFmpeg) with legibility and motion rules, plus Veo shot lists |
| [`skills/neon-art`](skills/neon-art/SKILL.md) | Image and music prompts: brief, prompt, where image models fail, review |
| [`skills/neon-writing`](skills/neon-writing/SKILL.md) | Prose, pull requests and commits; checking someone's writing without rewriting it |
| [`skills/neon-research`](skills/neon-research/SKILL.md) | Research, fact-checks, news, tutoring and study plans; quoting without getting blocked |
| [`saved-info.md`](saved-info.md) | Nine Saved Info entries for the Gemini web app |
| [`GEMINI.md`](GEMINI.md) | Global rules for the Antigravity CLI and Gemini CLI |
| [`QUIRKS.md`](QUIRKS.md) | Neon's quirks in the web app and CLI, with workarounds |
| [`EVIDENCE.md`](EVIDENCE.md) | Before and after scores, Neon against Opus |
| [`eval/`](eval) | The prompts and the render-and-measure script, so you can rerun it |

## Set up in 60 seconds

### Gemini web app

1. Open [gemini.google.com/saved-info](https://gemini.google.com/saved-info)
   and add each entry from [saved-info.md](saved-info.md) as its own item.
   Edit entry 1 to describe you.
2. Open Settings, then Skills, and upload each folder under `skills/`. Each
   needs only its `SKILL.md`.
3. Pick Neon in the model menu. Ask for something, and check that the skill
   name shows under the answer ("Skills: neon-video").

### Antigravity CLI (`agy`) or Gemini CLI

```sh
git clone https://github.com/Students-of-Local/gemini-neon
mkdir -p ~/.gemini/config/skills
cp -R gemini-neon/skills/* ~/.gemini/config/skills/
cp gemini-neon/GEMINI.md ~/.gemini/GEMINI.md    # or merge it into yours
agy --model gemini-4-neon-high
```

`agy` loads every skill in `~/.gemini/config/skills/` and both
`~/.gemini/GEMINI.md` and `~/.gemini/AGENTS.md` on every run, so remove stale
ones there. See [QUIRKS.md](QUIRKS.md) for headless flags.

### T3 Code

T3 Code runs Antigravity with its own config folder and loads skills from
`~/.t3/userdata/providers/antigravity/<id>/config/skills`. If the skills
don't appear there, link that folder to `~/.gemini/config/skills`.

### Other agents

Any agent that reads skill folders (Claude Code, Codex, T3 Code, Local Studio)
can load `skills/` as written. The rules are model-neutral; the measured
failures are Neon's.

## Check Neon's output yourself

```sh
npm i -g playwright && npx playwright install chromium
node eval/check.mjs page    page.html   out/page          # 390 and 1280 screenshots + metrics
node eval/check.mjs graphic social.html out/social 1600 900
node eval/check.mjs video   video.html  out/video 20      # frames + smallest text + words on screen
```

The metrics match the skills' checklists: smallest rendered text, words on
screen, dashes, emoji, sideways overflow and small tap targets.

## How the skills were made

1. Ran the same prompts on Neon and on Claude Opus 5.5, rendered every result,
   and measured it.
2. Wrote a rule only for a failure that showed up, with the number that
   separates good from bad.
3. Reran Neon with the skill and measured again. A rule stays only if the
   numbers improved and a blind judge agreed.

Details and scores are in [EVIDENCE.md](EVIDENCE.md).

## License

MIT. Use, change and share these freely.
