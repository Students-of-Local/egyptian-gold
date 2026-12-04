# Egyptian Gold

[![CI](https://github.com/Students-of-Local/egyptian-gold/actions/workflows/ci.yml/badge.svg)](https://github.com/Students-of-Local/egyptian-gold/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-d9ab4f.svg)](LICENSE)
[![Verdicts published](https://img.shields.io/badge/verdicts-120%20published-d9ab4f.svg)](eval/results/fresh-verdicts.json)

![Egyptian Gold. Blind-tested skills for Gemini 4 Neon against Claude Opus 5.5: 76 to 40 across 18 unseen prompts, 12 to 0 on Set K sites and logos, and 6 of 7 on the logo and craft sweep.](assets/hero.png)

Skills and rules for Gemini 4 Neon's design, logos, video, art, writing and
research, judged blind against Claude Opus 5.5 on prompts written after the
skills were frozen (plus a new `neon-engineering` skill). Every verdict and
both answers it judged are published, losses included.

**[Set up in 60 seconds](#set-up-in-60-seconds)** ·
**[The evidence](EVIDENCE.md)** · **[Every answer](eval/answers)** ·
**[Neon's quirks and fixes](QUIRKS.md)** · **[Why this exists](WHY.md)**

## The scoreboard

Neon with these skills against Opus 5.5 with no instructions. Two blind
judges, Opus and Grok, graded every pair in both answer orders.

### Any model: 8 new prompts (Set N)

The latest test, on December 3, 2026: three models with this release's skills
and with no skill, each against Opus 5.5 with no instructions. Counts are
verdicts won, lost and tied by the first arm, on four text prompts and on two
pages and two code videos.

| Pair | Text won | Text lost | Text tied | Rendered won | Rendered lost | Rendered tied |
| --- | --- | --- | --- | --- | --- | --- |
| Neon with the skills (`neon-skills` vs `opus`) | 10 | 5 | 1 | 12 | 4 | 0 |
| Neon, no skill (`neon-plain` vs `opus`) | 14 | 2 | 0 | 12 | 3 | 1 |
| Neon, first pass of the edits (`neon-pass1` vs `opus`) | 3 | 13 | 0 | 8 | 8 | 0 |
| Sonnet 5.5 with the skills (`sonnet-skills` vs `opus`) | 16 | 0 | 0 | 8 | 8 | 0 |
| Sonnet 5.5, no skill (`sonnet-plain` vs `opus`) | 14 | 2 | 0 | 11 | 5 | 0 |
| Hydrogen with the skills (`hydrogen-skills` vs `opus`) | 9 | 6 | 1 | 5 | 10 | 1 |
| Hydrogen, no skill (`hydrogen-plain` vs `opus`) | 5 | 10 | 1 | 7 | 9 | 0 |

Neon with the skills beat Opus 22 to 9, and Neon with no skill beat it 26 to
5, so this set does not show the skills adding to Neon. It shows them no
longer costing it: the first pass of the edits, with the last release's art
and design skills, lost 11 to 21. Sonnet beat Opus either way. Hydrogen
gained on the fact-check and the code review and lost on image prompts. One
run per arm; every prompt is in
[EVIDENCE.md](EVIDENCE.md#set-n-the-skills-as-shipped-8-new-prompts).

The sections below are earlier sets, which ran Neon with the skills only.

### The skills as shipped: 9 new prompts

| Task | Neon | Opus | Tie |
| --- | --- | --- | --- |
| Chat, 6 prompts: a calculus tutor, a fact-check, Kierkegaard, Veo prompts, proofreading, a study plan | **30** | 16 | 2 |
| Web page, phone and desktop | **4** | 0 | 0 |
| 20 second code video | 0 | **4** | 0 |
| Image prompt for a book cover | 1 | **3** | 0 |
| **Total** | **35** | 23 | 2 |

### Both rounds: 18 new prompts

The first round of nine ran on an earlier version. Its three failures, a pull
request description, a philosophy answer that stopped short of the author's
conclusion and a page with placeholder text, were fixed in the shipped skills,
and the second round tested the fixes. The rounds used different prompts, so
they don't compare one to one: on the earlier skills, the first round's code
video won 4 to 0 and its art prompt 3 to 1.

| Task | Neon | Opus | Tie |
| --- | --- | --- | --- |
| Chat, 12 prompts | **63** | 29 | 4 |
| Web pages, 2 prompts | **5** | 3 | 0 |
| 20 second code videos, 2 prompts | 4 | 4 | 0 |
| Image prompts, 2 prompts | 4 | 4 | 0 |
| **Total** | **76** | 40 | 4 |

Both judges preferred Neon over both rounds: Grok 37 to 19 with 4 ties, Opus
as judge 39 to 21.

Opus won six of the 18: a pull request description, a page, a flat-Earth
fact-check, a 3-day study plan, a vaccine code video and a picture book
cover prompt. Each loss and its cause is in [EVIDENCE.md](EVIDENCE.md).

### Sites, link previews and logos: 3 new prompts

Tested the updated `neon-design` and `neon-art` skills on three held-out prompts
(Set K) frozen before any run. Every site and logo folder was rendered and
checked with `eval/site.ts`, then judged blind by Claude Opus 5.5 and Gemini 4
Neon in both orders with recorded seeds (random tiebreak on disagreement; 0
needed). Every delivered file, judged contact sheet and verdict is in
[`eval/answers/site/`](eval/answers/site) and
[`eval/results/site-verdicts.json`](eval/results/site-verdicts.json).

| Prompt | Neon | Opus | Tie | Opus judge | Neon judge | Checker fails (Neon / Opus) |
| --- | --- | --- | --- | --- | --- | --- |
| Second Story Books site (`k1-site`) | **4** | 0 | 0 | 2 to 0 | 2 to 0 | 0 / 10 |
| Fieldnote launch page + preview video (`k2-video`) | **4** | 0 | 0 | 2 to 0 | 2 to 0 | 0 / 9 |
| Keystone Land Surveying logo set (`k3-logo`) | **4** | 0 | 0 | 2 to 0 | 2 to 0 | 0 / 1 |
| **Total** | **12** | 0 | 0 | **6 to 0** | **6 to 0** | **0 / 20** |

Caveat: Gemini 4 Neon judged its own outputs as one of the two judges, so
Opus-only verdicts (6 to 0) are reported separately and Neon-only or
tiebreak-Neon wins are not treated as decisive on their own.

### Logo design and craft refresh: 7 new briefs

A November 28, 2026 evaluation added [`skills/neon-logo`](skills/neon-logo/SKILL.md)
and [`eval/logo.ts`](eval/logo.ts), plus updates adapted from
[google-gemini/demolab](https://github.com/google-gemini/demolab) (Apache-2.0)
for web design and research. Tested across four generic logo briefs and three
fresh craft briefs (`n = 1` per arm), measured with objective checkers first
and then judged blind by Gemini 4 Neon and Opus 5.5 in seeded shuffled order:

| Task | Objective checks | Neon judge | Opus judge (self-judging caveat) | Combined |
| --- | --- | --- | --- | --- |
| Logos vs Opus 5.5, 4 briefs (`l1` to `l4`) | **56/56** vs 52/56 | **4 to 0** | **4 to 0** | **4 to 0** |
| Logos vs plain Neon, 4 briefs (`l1` to `l4`) | **56/56** vs 55/56 | 2 to 2 | 0 to 4 | 1 to 3 (2 coin-flips) |
| Web page vs Opus 5.5 (`h7-page-civic`) | 0 vs 5 small targets | 0 to 1 | 0 to 1 | 0 to 1 |
| 20 s code video vs Opus 5.5 (`h8-video-tide`) | **34px / 19 words** vs 14px / 91 | **1 to 0** | **1 to 0** | **1 to 0** |
| Image prompt vs Opus 5.5 (`h9-art-poster`) | 0 vs 0 lint findings | **1 to 0** | **1 to 0** | **1 to 0** |

Neon with skills won **6 of 7** fresh briefs against Opus 5.5 unanimously
(including 4 to 0 on logos and flipping both code video and image prompts).
Against plain Neon on logos, `neon-logo` leads on objective craft (56/56 vs
55/56, tighter 2 to 5 path favicons, flat Apple touch icons) while plain Neon
edged blind visual preference on `l2` and `l4`. A Move-37 divergence ablation
did not improve overall scores and was left out; full numbers and every SVG
output are in [EVIDENCE.md](EVIDENCE.md#7-logo-design-and-craft-refresh-november-28-2026)
and [`eval/logo-outputs/`](eval/logo-outputs/).

### See for yourself

Each image puts Neon with the skills on the left or top and Opus 5.5 on the
right or bottom, rendered from the code each model returned. These come from
the prompts used to build the skills.

**Explainer video** (six frames). Neon's smallest text is 23px with at most
20 words on screen; Opus's drops to 10px with up to 53 words.

![How a bill becomes law, Neon against Opus](assets/video-bill.jpg)

**Explainer video**: how a pin tumbler lock opens. Neon's smallest
text is 34px and the video can be checked frame by frame; Opus's can't be
seeked, so its text couldn't be measured, and it has an em dash on screen.

![Pin tumbler lock video, Neon against Opus](assets/video-lock.jpg)

**Social graphic.** One claim a scroller feels, the exact count drawn.

![Coding club graphic, Neon against Opus](assets/social-graphic.jpg)

**Pricing page** at 1280px and 390px. Neon turns each comparison
table into stacked cards on a phone, with no text cut off. Opus's smallest
text is 8px, with 5 dashes and 5 tap targets too small for a thumb.

![Pricing page, Neon against Opus](assets/pricing-page.jpg)

**Landing page** at 1280px and 390px. This earlier Neon page shows bracketed
fields such as "[Price]" for facts the prompt didn't give; the design skill
now leaves those off the page and lists them for the owner instead. Opus's
page scrolls sideways at both widths, and its floating cart bar covers a
heading.

![Bakery landing page, Neon against Opus](assets/landing-page.jpg)

**Vector logo systems** (`16, 32, 64, 256 px` on light and dark, mono light/dark,
and Apple touch). Plain Neon on the left, Neon with `neon-logo` in the middle
(14/14 checks on all four briefs), Opus 5.5 with no skills on the right.

![Cedar Bench Tool Library logo contact sheet](assets/l1-logo-tools.jpg)

![Dial 90 Benchmark logo contact sheet](assets/l4-logo-dial90.jpg)

**Canal lock explainer video** (six frames). Neon's smallest text is 34px with
at most 19 words on screen; Opus's drops to 14px with up to 91 words.

![Canal lock explainer video, Neon against Opus](assets/video-lock-canal.jpg)

## Why this exists

Anthropic limits Claude on some AI research work, developers report worse ML
results from Opus 5.5, and Neon leads it on several benchmarks. If your work
depends on one model, you want a second one at the same level. Sources and the
claims that remain unverified: [WHY.md](WHY.md).

## What's here

| Path | What it is |
| --- | --- |
| [`skills/neon-design`](skills/neon-design/SKILL.md) | Web pages, landing pages, dashboards, social graphics: identity first, then rules with numbers |
| [`skills/neon-logo`](skills/neon-logo/SKILL.md) | Vector logos, monograms, favicons and app icons: reference-first exploration, flat inline SVG craft, optical-size 16px marks |
| [`skills/neon-video`](skills/neon-video/SKILL.md) | Code video (HTML, Canvas, Remotion, FFmpeg) and Veo shot lists |
| [`skills/neon-art`](skills/neon-art/SKILL.md) | Image and music prompts: brief, prompt, where image models fail, review |
| [`skills/neon-writing`](skills/neon-writing/SKILL.md) | Prose, READMEs, pull requests; checking someone's writing without rewriting it |
| [`skills/neon-research`](skills/neon-research/SKILL.md) | Research, fact-checks, tutoring and study plans; quoting without getting blocked |
| [`skills/neon-engineering`](skills/neon-engineering/SKILL.md) | Coding, debugging and code review habits. Measured on two code review prompts and two hidden-check code tasks (Sets M and N) |
| [`saved-info.md`](saved-info.md) | Nine Saved Info entries for the Gemini web app |
| [`GEMINI.md`](GEMINI.md) | Global rules for the Antigravity CLI and Gemini CLI |
| [`QUIRKS.md`](QUIRKS.md) | Neon's quirks and the fix for each |
| [`EVIDENCE.md`](EVIDENCE.md) | Method and every result |
| [`WHY.md`](WHY.md) | Documented Claude limits, developer reports, benchmarks |
| [`eval/`](eval) | Prompts, the render-and-measure checker, the text linter and the blind judge, in TypeScript with tests |
| [`assets/logo/`](assets/logo) | Egyptian Gold brand identity system: primary, reversed, monochrome, optical favicon, and Apple touch SVGs |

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
git clone https://github.com/Students-of-Local/egyptian-gold
mkdir -p ~/.gemini/config/skills
cp -R egyptian-gold/skills/* ~/.gemini/config/skills/
cp egyptian-gold/GEMINI.md ~/.gemini/GEMINI.md    # or merge it into yours
agy --model gemini-4-neon-xhigh    # research, tutoring and writing
agy --model gemini-4-neon-high     # design, logos, video and art
```

The results above used `xhigh` thinking for chat and `high` for design, logos, video
and art. `agy` loads every skill in `~/.gemini/config/skills/` and both
`~/.gemini/GEMINI.md` and `~/.gemini/AGENTS.md` on every run, so remove stale
ones there. See [QUIRKS.md](QUIRKS.md) for headless flags.

### T3 Code

T3 Code runs Antigravity with its own config folder and loads skills from
`~/.t3/userdata/providers/antigravity/<id>/config/skills`. If the skills
don't appear there, link that folder to `~/.gemini/config/skills`.

### Other agents

Any agent that reads skill folders (Claude Code, Codex, Local Studio) can load
`skills/` as written. The rules are model-neutral; the measured failures are
Neon's. On Set N, Sonnet 5.5 beat Opus 5.5 with and without the skills, and
Gemini 4 Hydrogen gained on fact-checks and code review and lost on image
prompts ([scoreboard](#any-model-8-new-prompts-set-n)).

## Check the results yourself

The tools are TypeScript and run on Node 22.18 or newer with no build step.

```sh
npm ci && npm i -g playwright && npx playwright install chromium
node eval/check.ts page    page.html   out/page          # 390 and 1280 screenshots + metrics
node eval/check.ts graphic social.html out/social 1600 900
node eval/check.ts video   video.html  out/video 20      # frames + smallest text + words on screen
node eval/logo.ts          logo.html   out/logo          # SVG craft, 16-64px SSIM, contrast, mono
node eval/site.ts site     site/       out/site          # link preview, card, icon, speed, CSP: metrics.json + sheet.png
node eval/site.ts logo     logo/       out/logo          # logo.svg, mark.svg, logo-mono.svg at every size + sheet.png
node eval/site.ts sheet    out/s.png 3 a=a.png b=b.png   # labeled contact sheet of any renders
node eval/lint.ts answer.md --max-words 450               # dashes, redirect links, placeholders, padding
node eval/judge.ts opus_answers/ neon_answers/            # blind A/B on eval/chat/heldout.json
npm run typecheck && npm test && npm run lint:docs        # what CI runs on every push
```

`check.ts` measures the smallest rendered text, words on screen, text cut
off by its container, dashes, emoji, sideways scroll and small tap targets.
`site.ts site` serves a site folder with its `_headers` applied and checks the
link preview tags, the 1200x630 card, the tab icon, load speed on a throttled
phone, the CSP and invented contact details; `site.ts logo` checks a logo set.
`metrics.json` lists each failed rule in `fails`; `sheet.png` shows every render.
Rerun the judge on your own prompts before you rely on a number here.

## How the skills were made

1. Ran the same prompts on Neon and on Opus 5.5, rendered every result, and
   measured it.
2. Wrote a rule only for a failure that showed up, as a short judgment cue with
   the number that separates good from bad. Google's own guidance says strict
   rule lists make Neon follow an old rule over your request, so every skill
   lets the request win.
3. Reran Neon with the skill. A rule stayed only if the numbers improved and
   the blind judges agreed.
4. Froze the skills and tested them on nine new prompts written after the
   freeze. That test found three failures; after fixing them, a second set of
   nine new prompts tested the fixed skills.
5. Ran the skills on Sonnet 5.5 and Gemini 4 Hydrogen as well as Neon (Set M),
   fixed what lost, froze the skills again and tested them on eight more new
   prompts (Set N).

## Fixing Gemini's quirks with skills

Egyptian Gold exists to fix Gemini 4 Neon's measured quirks with portable,
testable skills. Each judge's count is reported separately in
[EVIDENCE.md](EVIDENCE.md): Opus 5.5 and Grok graded the 18 fresh prompts
(and earlier tuned runs) blind in both answer orders
([`eval/results/fresh-verdicts.json`](eval/results/fresh-verdicts.json)), while
Opus 5.5 and Gemini 4 Neon graded Set K in both orders
([`eval/results/site-verdicts.json`](eval/results/site-verdicts.json)) and the
7 logo and craft briefs in single seeded shuffled order
([`eval/results/logo-verdicts.json`](eval/results/logo-verdicts.json)), with
Opus-only verdicts listed separately. Every verdict and the answers they judged
are published in [`eval/answers/`](eval/answers) and
[`eval/logo-outputs/`](eval/logo-outputs/) so you can inspect both sides
yourself.

## License

MIT. Use, change and share these freely.

Third-party attributions:
- Opening-format, typography-scale, anti-clutter, motion, and multi-angle
  research patterns in `skills/neon-design` and `skills/neon-research` adapt
  ideas from [google-gemini/demolab](https://github.com/google-gemini/demolab)
  (Apache License 2.0).
- The Move-37 divergence ablation documented in [EVIDENCE.md](EVIDENCE.md)
  tested ideas from
  [DannyMac180/skills `move-37`](https://github.com/DannyMac180/skills/tree/main/move-37)
  (MIT License, Copyright (c) 2026 Dan McAteer).
