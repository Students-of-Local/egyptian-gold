# Evidence

What was measured, how, and what came out, including where Opus still wins.
All runs are from November 2026. Neon means Gemini 4 Neon (high thinking).

## Method

- **Judges:** Claude Opus 5.5 and Grok, each blind to which answer is which,
  each run twice with the answers swapped (4 verdicts per comparison). A judge
  scores both answers 1 to 10 and names a winner or a tie.
- **Bias to know about:** Opus judging Opus may favor its own style. Grok is the
  check on that, and the tables show each judge's verdicts.
- **Renders:** design and video outputs are rendered in headless Chrome and
  measured with [`eval/check.mjs`](eval/check.mjs). Visual judges see the
  screenshots (phone and desktop for pages, six frames for video).
- **Chat answers** come from Gemini web with the [Saved Info](saved-info.md)
  entries, or from the `agy` command line with the matching skill pasted in.
  `agy` also loads any global `GEMINI.md`, which leaked stray lines into a few
  answers (see [QUIRKS.md](QUIRKS.md)).
- The prompts for the design, video and art tasks are in
  [`eval/prompts/`](eval/prompts). The six chat scenarios were real requests
  from one user and are described here instead of published.

| Chat scenario | What it asks |
| --- | --- |
| s1 tutor | Check a practice answer in a science course |
| s2 fact-check | Check a claim about a historical event |
| s3 humanities | Explain a historical text and how it has been read, with sources |
| s4 video plan | Plan a short generated video of a historical scene |
| s5 proofread | Check a short piece of the user's writing without rewriting it |
| s6 study plan | Build a plan for an exam |

## 1. Gemini web, before and after the Saved Info

The same six requests, answered by Gemini web with the old custom instructions
and then with the entries in [saved-info.md](saved-info.md).

| Scenario | Before | After | Verdicts for after |
| --- | --- | --- | --- |
| s1 tutor | 4.8 | 6.0 | 4 of 4 |
| s2 fact-check | 6.8 | 8.0 | 4 of 4 |
| s3 humanities | 6.0 | 8.5 | 4 of 4 |
| s4 video plan | 6.2 | 8.2 | 4 of 4 |
| s5 proofread | 8.0 | 9.0 | 4 of 4 |
| s6 study plan | 5.5 | 7.2 | 4 of 4 |
| **Mean** | **6.2** | **7.8** | **24 of 24** |

## 2. Gemini web after the Saved Info, against Opus

Opus answered the same requests with the same instructions as its system
prompt and web search allowed.

| Scenario | Opus | Gemini | Winner |
| --- | --- | --- | --- |
| s1 tutor | 9.0 | 4.2 | Opus, 4 of 4 |
| s2 fact-check | 8.8 | 7.0 | Opus, 4 of 4 |
| s3 humanities | 7.2 | 7.8 | Gemini, 3 of 4 |
| s4 video plan | 8.8 | 6.8 | Opus, 4 of 4 |
| s5 proofread | 7.8 | 9.0 | Gemini, 4 of 4 |
| s6 study plan | 8.5 | 6.0 | Opus, 4 of 4 |

What the judges held against Gemini: a "partly right" verdict where the
reasoning was wrong, a final question it had already answered, and a restarted
answer (s1); no verdict word and an embedded video (s2); no accuracy table or
copyable prompts (s4); dense ranking tables (s6). Each of those became a rule
in [`neon-research`](skills/neon-research/SKILL.md),
[`neon-video`](skills/neon-video/SKILL.md) or the Saved Info.

## 3. Neon with the skills (agy), against Opus: chat

Neon through `agy` with the matching skill pasted in. These runs used an
earlier draft of the skills; the length cap and the dash rule were added after
them.

| Scenario | Opus | Neon + skill | Verdicts |
| --- | --- | --- | --- |
| s1 tutor | 9.0 | 8.0 | Opus 4 |
| s2 fact-check | 8.5 | 7.0 | Opus 4 |
| s3 humanities | 8.2 | 7.0 | Opus 4 |
| s4 video plan | 7.5 | 7.2 | Neon 2, Opus 2 |
| s5 proofread | 8.8 | 7.8 | Opus 4 |
| s6 study plan | 8.2 | 7.0 | Opus 2, tie 2 |

Opus still wins chat: 20 of 24 verdicts, with 2 for Neon and 2 ties. The skills close most of the gap on tutoring (4.2 to 8.0 against
Opus's 9.0) but do not pass it.

## 4. Neon with the skills, against Opus: design, video and art

Rounds are successive versions of the skills.

| Task | Round | Verdicts |
| --- | --- | --- |
| Social graphic (library club, 12 to 40 students) | 1 | Opus 4 of 4 |
| Social graphic | 2 | **Neon 3 of 4** |
| Bakery landing page (phone and desktop) | 1 | **Neon 4 of 4** |
| 20-second explainer video (how a bill becomes law) | 1 | Opus 3 of 4 |
| 20-second explainer video | 3 | Split: Opus judge Neon 2 of 2, Grok Opus 2 of 2 |
| Book cover art prompt | 1 | Not judged; see below |

Measured with `check.mjs` (smallest rendered text in px, most words on screen
at once, or on the 1280 px page, em and en dashes, emoji):

| Output | Smallest text | Words | Dashes | Emoji | Notes |
| --- | --- | --- | --- | --- | --- |
| Video, Neon alone | 11 | 118 | 2 | 0 | Not seekable |
| Video, Opus | 10 | 53 | 0 | 0 | |
| Video, Neon + skill, round 2 | 32 | 17 | 0 | 0 | Seekable |
| Video, Neon + skill, round 3 | 21 | 19 | 0 | 0 | Seekable, no empty frames at 0.25 s steps |
| Graphic, Neon alone | 8 | 144 | 0 | 0 | |
| Graphic, Opus | 15 | 58 | 0 | 1 | |
| Graphic, Neon + skill, round 2 | 25 | 27 | 0 | 0 | |
| Landing page, Neon alone | 11 | 118 | 0 | 0 | No sideways scroll |
| Landing page, Opus | 9 | 71 | 6 | 1 | Sideways scroll at 390 and 1280 px; 6 small tap targets |
| Landing page, Neon + skill | 10 | 95 | 0 | 0 | No sideways scroll; 0 small tap targets |

The round 3 video's 21 px reading comes from the numerals in its step tracker,
an SVG scaled by its view box; the rule is 28 px, so this is a miss, not a
pass. Grok marked it down for merging two steps into one beat.

**Art.** With the skill, Neon's cover prompt was concrete and planned for the
model's weak spots (hands, small repeated things, lettering), but ran 792
words against Opus's 386 and included an en dash. The 80 to 130 word prompt
rule and the dash rule in [`neon-art`](skills/neon-art/SKILL.md) came from
that run and have not been rerun yet.

## 5. What this does and does not show

- The Saved Info made Gemini web better on every scenario tried, by every
  judge.
- With the skills, Neon now beats Opus on a landing page and a social graphic,
  ties it on a short explainer video, and still loses most chat answers.
- One prompt per task, two judges, four verdicts each. That is enough to catch
  a clear difference and not enough to rank close ones. Rerun
  [`eval/run.sh`](eval/run.sh) on your own prompts before you rely on a number
  here.
