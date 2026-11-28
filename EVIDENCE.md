# Evidence

What was measured, how, and what came out, including where Opus wins.
All runs are from November 2026. Neon means Gemini 4 Neon; Opus means Claude
Opus 5.5.

## Result

On 18 prompts written after the skills were frozen, Neon with these skills
won 71 blind verdicts to Opus's 47, with 2 ties. It won the chat prompts
clearly (58 to 36, 2 ties) and split design, video and art evenly (13 to 11).
The skills as shipped, tested alone on the second fresh set, won 37 to 21
with 2 ties.

The two judges did not agree on how large the gap is. Grok preferred Neon 39
to 19 with 2 ties. Opus as judge preferred Neon only narrowly, 32 to 28.

On the prompts used to build the skills, Neon won 27 to 4 (1 tie) on design,
video and art and 60 to 30 (6 ties) on chat. Those prompts shaped the skills,
so they show fit, not how the skills do on new work.

Where Opus still wins on new prompts: one code video, one picture book cover
prompt and one historical fact-check. Section 1 lists every prompt.

## Method

- **Two judges, both orders.** Claude Opus 5.5 and Grok each grade every pair
  twice, with the answers swapped the second time, so a judge that favors the
  first answer cancels out. That is 4 verdicts per comparison. Each judge
  scores both answers 1 to 10 and names a winner or a tie.
- **Blind.** Judges see "Answer A" and "Answer B" with no model names. Opus
  judging its own answers may still favor its style, so both judges'
  verdicts are listed separately in every table.
- **Answer keys.** Each chat and art prompt has a written key: the facts and
  qualities a strong answer has. Judges grade against it. The rubric is in
  [`eval/judge.ts`](eval/judge.ts).
- **Fresh held-out sets.** Section 1 uses two sets of nine prompts (six chat,
  one page, one code video, one art prompt). Each set was written and frozen,
  with its answer keys, before Neon or Opus saw it, and run on skills that
  were frozen first. The first set found three failures; the skills were
  fixed for them, which made that set tuned, so a second new set tested the
  fixed skills. The prompts and keys are in
  [`eval/chat/fresh.json`](eval/chat/fresh.json) and
  [`eval/prompts/`](eval/prompts), and every verdict with the judge's reason
  is in [`eval/results/fresh-verdicts.json`](eval/results/fresh-verdicts.json).
- **Two samples.** Each chat prompt was run twice on Neon and twice on Opus,
  and each Neon sample was judged against a different Opus answer.
- **Settings.** Neon ran in the Antigravity CLI (`agy`) with the matching
  skill pasted into the prompt: `gemini-4-neon-xhigh` for chat,
  `gemini-4-neon-high` for design, video and art. For chat, Opus ran in
  Claude Code with web search and fetch and a general preferences prompt
  (answer first, plain English, primary sources, label fact and inference, no
  dashes). For design, video and art, Opus got the bare prompt. Opus did not
  get these skills.
- **Renders.** Pages and videos were rendered in headless Chrome and measured
  with [`eval/check.ts`](eval/check.ts): smallest text, words on screen, text
  cut off by its container, dashes, emoji, sideways scroll and small tap
  targets. Judges saw the screenshots: phone and desktop for pages, six frames
  for videos, taken at the same times for both models. Art was judged as
  prompts; no images were generated.
- **Text checks.** [`eval/lint.ts`](eval/lint.ts) flags dashes, search
  redirect links, bracket placeholders, padding lines, emoji and stock
  phrases. The 24 Neon chat answers in the fresh sets had 0 findings; the
  Opus answers had 1.

### Disclosures

- **A name and footer, removed.** The machine that ran Neon has a global
  `~/.gemini/AGENTS.md` that tells every agent to greet its owner by name and
  end with a session-status footer. `agy` always loads that file, so those
  lines leaked into Neon's answers. Before judging, a script removed the name
  and that footer line and nothing else. An early version of the script left
  one sentence starting in lowercase, and judges marked Neon down for it; that
  answer (an s1 sample in the tuned set) was judged again after the fix and
  went from 4 losses to 2 wins and 2 ties. With a clean `~/.gemini`, none of
  this applies.
- **Examples taken from test prompts, removed.** A review found that the
  research and video skills used in the tuned rounds carried examples close to
  three answer keys (s2, s4 and h4). They were replaced with unrelated
  examples before either fresh set ran. The tuned results for s2, s4 and h4
  came from the older text; s2 lost anyway.
- **One video judging, discarded.** In the first fresh set, the first frame
  capture recorded each video's opening frame six times. That judging was
  thrown out and the videos were judged again on frames taken at 1, 4, 7, 10,
  13 and 19 seconds. Only the second judging is counted.

## 1. New prompts, written after the skills were frozen

"Opus judge" and "Grok judge" give each judge's own count as Neon to Opus,
with ties last when there were any.

### Second fresh set: the skills as shipped

| Prompt | Neon | Opus | Tie | Opus judge | Grok judge |
| --- | --- | --- | --- | --- | --- |
| Calculus tutor: is the derivative of x^x equal to x times x^(x-1)? | **7** | 1 | 0 | 3 to 1 | 4 to 0 |
| Fact-check: did medieval people think the Earth was flat? | 1 | **6** | 1 | 0 to 4 | 1 to 2, 1 tie |
| Kierkegaard's teleological suspension of the ethical, short | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| Veo prompts: the first step on the Moon, 24 s | **5** | 3 | 0 | 2 to 2 | 3 to 1 |
| Proofread a cover letter paragraph without rewriting it | **5** | 2 | 1 | 2 to 2 | 3 to 0, 1 tie |
| Study plan: Spanish 2 final in 3 days | **6** | 2 | 0 | 4 to 0 | 2 to 2 |
| Lawn care business page, phone and desktop | **4** | 0 | 0 | 2 to 0 | 2 to 0 |
| 20 s code video: how a vaccine trains the immune system | 0 | **4** | 0 | 0 to 2 | 0 to 2 |
| Picture book cover art prompt | 1 | **3** | 0 | 0 to 2 | 1 to 1 |
| **Total** | **37** | 21 | 2 | 17 to 13 | 20 to 8, 2 ties |

- The page: Neon's smallest text was 13px with 0 dashes and 0 small tap
  targets; Opus's was 11px with 2 dashes and 11 tap targets too small for a
  thumb.
- The video: judges preferred Opus's more cinematic film. Neon's showed step
  3 twice and skipped step 4. Neon's text never fell below 29px; Opus's video
  had 2 em dashes on screen.
- The fact-check: both answers were accurate and Neon's cited primary sources
  more closely, but it left out points in the key (the royal orb, Dante, the
  Columbus dispute being about size, not shape) and ran long.
- The cover prompt: close, but Neon's left out the season and the bird the
  key asks for.

### First fresh set: the skills before three fixes

| Prompt | Neon | Opus | Tie | Opus judge | Grok judge |
| --- | --- | --- | --- | --- | --- |
| Biology tutor: do enzymes make products more stable? | **6** | 2 | 0 | 2 to 2 | 4 to 0 |
| Fact-check: was Napoleon short? | **6** | 2 | 0 | 2 to 2 | 4 to 0 |
| Boethius and Fortune's wheel, short | 2 | **6** | 0 | 2 to 2 | 0 to 4 |
| Veo prompts: the Wright brothers' first flight, 24 s | 4 | 4 | 0 | 1 to 3 | 3 to 1 |
| Pull request description for a login timeout | 0 | **8** | 0 | 0 to 4 | 0 to 4 |
| Study plan: statistics final in 5 days | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| Tool library page, phone and desktop | 1 | **3** | 0 | 0 to 2 | 1 to 1 |
| 20 s code video: how a heat pump cools a house | **4** | 0 | 0 | 2 to 0 | 2 to 0 |
| Harvest festival poster art prompt | **3** | 1 | 0 | 2 to 0 | 1 to 1 |
| **Total** | **34** | 26 | 0 | 15 to 15 | 19 to 11 |

The three losses had general causes, and each became a fix in the shipped
skills:

- **Pull request.** The writing skill's PR template made Neon leave a stub
  test line ("not run here") and no way to test by hand. The template now asks
  for the tests the author named, steps to check by hand and a risk line,
  and forbids stub lines.
- **Boethius.** Both samples ended the argument at virtue instead of where
  Boethius ends it, at God. The research skill now says to follow an argument
  to the author's own conclusion. In the second set, Kierkegaard won 8 to 0.
- **The page.** Judges called the bracketed "[Street address]" tokens
  unfinished. The design skill now leaves unknown facts off the page, lists
  them for the owner, and turns given facts into features (hours into a
  today's-hours line). In the second set, the page won 4 to 0.

## 2. The prompts used to build the skills

These prompts shaped the skills, so they show how well the skills fit the
problems they were written for. "Tuned" prompts were used from the start.
"Held out, then tuned" prompts were first run after a freeze (the frozen
round in section 3 scored 12 to 12 on the six chat ones), and later rounds
changed the skills in response to them.

### Design, video and art

| Task | Prompt | Neon | Opus | Tie | Opus judge | Grok judge |
| --- | --- | --- | --- | --- | --- | --- |
| Bakery landing page, 2 samples | tuned | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| Coding club social graphic | tuned | **4** | 0 | 0 | 2 to 0 | 2 to 0 |
| How a bill becomes law, 20 s video | tuned | **3** | 1 | 0 | 1 to 1 | 2 to 0 |
| Book cover art prompt | tuned | **4** | 0 | 0 | 2 to 0 | 2 to 0 |
| Tidy pricing page | held out, then tuned | **3** | 1 | 0 | 1 to 1 | 2 to 0 |
| Pin tumbler lock, 20 s video | held out, then tuned | **3** | 1 | 0 | 2 to 0 | 1 to 1 |
| Concert poster art prompt | held out, then tuned | **2** | 1 | 1 | 1 to 1 | 1 to 0, 1 tie |
| **Total** | | **27** | 4 | 1 | 13 to 3 | 14 to 1, 1 tie |

- Each row is the last round that task was run in, so the rows come from
  slightly different versions of the skills.
- The pricing page is the second Neon attempt. The first lost 0 to 4 because
  17 pieces of text were cut off at phone width, and the skill's phone-layout
  rule came from that. Neon also invented plan limits the prompt never gave.
- Measured: the landing page by Opus scrolled sideways at both widths and its
  cart bar covered a heading. The bill video by Neon kept text at 23px or
  larger with at most 20 words on screen; Opus's dropped to 10px with up to 53
  words.

### Chat, round 5

12 prompts, 2 Neon samples each, 4 verdicts per sample: 96 verdicts.

| Prompt | What it asks | Neon | Opus | Tie | Opus judge | Grok judge |
| --- | --- | --- | --- | --- | --- | --- |
| s1 tutor | Check a practice answer in organic chemistry | **3** | 1 | 4 | 3 to 1 | 0 to 0, 4 ties |
| s2 fact-check | Check a famous story about a historical event | 1 | **7** | 0 | 0 to 4 | 1 to 3 |
| s3 theology | Compare a philosopher's god with the Christian God, short, with Scripture | 4 | 4 | 0 | 3 to 1 | 1 to 3 |
| s4 video plan | Veo prompts for a 30 s historical film | 3 | **5** | 0 | 1 to 3 | 2 to 2 |
| s5 proofread | Find the errors in a paragraph without rewriting it | **6** | 2 | 0 | 4 to 0 | 2 to 2 |
| s6 study plan | 4-day plan for a chemistry exam | **7** | 1 | 0 | 4 to 0 | 3 to 1 |
| h1 tutor | Physics: is acceleration zero at the top of a throw? | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| h2 fact-check | Did Einstein fail math? | 4 | 4 | 0 | 0 to 4 | 4 to 0 |
| h3 humanities | Augustine's "restless heart", short, with the source | **7** | 1 | 0 | 3 to 1 | 4 to 0 |
| h4 video plan | Veo prompts for a 24 s film of the Lindisfarne raid | 3 | **4** | 1 | 2 to 2 | 1 to 2, 1 tie |
| h5 writing | README section for a small CLI tool | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| h6 study plan | 6-day plan for a US history final, 1865 to 1945 | **6** | 1 | 1 | 3 to 1 | 3 to 0, 1 tie |
| **Total** | | **60** | 30 | 6 | 31 to 17 | 29 to 13, 6 ties |

s1 to s6 came from one person's real requests and are described instead of
published; h1 to h6 are in [`eval/chat/heldout.json`](eval/chat/heldout.json).
Where Opus won:

- **s2, the historical fact-check.** In both samples Neon led with
  "unlikely", while the key and most historians say "likely, though the famous
  scene is a later telling". Its sources and details were otherwise accurate.
- **s4 and h4, Veo plans.** Judges marked Neon down for long prompts written
  as negations, a shot that stacked several actions, continuity lines spliced
  into sentences, one misread Veo clip rule, and a disputed claim stated as
  fact. The video skill was reworded after round 5 and these two prompts were
  run again (round 6 in section 3): 7 to 7 with 2 ties.
- **s3, theology.** One Neon sample misread a line of Plato's *Apology* as
  Socrates' own creed; the other won 3 to 1.
- **h2, Einstein.** Neon was accurate but longer and labeled a commonly
  repeated detail as fact.

## 3. How the chat score moved

Each row is a blind comparison against Opus on chat prompts.

| Round | What changed | Neon | Opus | Tie |
| --- | --- | --- | --- | --- |
| Early skills, 6 tuned prompts | First drafts | 2 | 20 | 2 |
| Revised skills, 6 tuned prompts | Verdict words, lengths, accuracy tables | 7 | 16 | 1 |
| Shorter skills at xhigh, 6 tuned prompts | Judgment cues instead of rule lists | 9 | 13 | 1 |
| Frozen skills, 6 held-out prompts | First held-out test | 12 | 12 | 0 |
| Round 4, all 12 prompts, 2 samples | Redirect links, recalled details, short-answer form | 57 | 35 | 4 |
| Round 5, all 12 prompts, 2 samples | Verdict on the documented core, Veo clip lengths, study-plan order | 60 | 30 | 6 |
| Round 6, s4 and h4 only, 2 samples | Veo wording: say what is there, one action per shot | 7 | 7 | 2 |
| Fresh set 1, 6 new prompts, 2 samples | First test on prompts never seen | 26 | 22 | 0 |
| Fresh set 2, 6 new prompts, 2 samples | PR template, author's conclusion | **32** | 14 | 2 |

## 4. Skills against plain Neon

The same Neon model with and without a skill, judged the same way. These runs
used earlier versions of the skills.

| Set | With skill | Plain Neon | Tie |
| --- | --- | --- | --- |
| 6 tuned chat prompts | **18** | 6 | 0 |
| 6 held-out chat prompts | **17** | 4 | 3 |

Plain Neon won one prompt outright in each set: the short humanities answers
(s3 and h3), where the skill's early length and format rules hurt. Those rules
were rewritten afterward.

## 5. Gemini web with the Saved Info

The same six tuned requests in the Gemini web app, with the old custom
instructions and then with [saved-info.md](saved-info.md): the new entries won
all 24 verdicts, and the mean score rose from 6.2 to 7.8.

Against Opus, the web app with the Saved Info still lost. Opus won four of the
six requests 4 to 0 each (tutoring, the fact-check, the video plan and the
study plan); Gemini won proofreading 4 to 0 and the humanities answer 3 of 4.
The skills above were built after that comparison, and the web app was not
tested against Opus again.

## 6. What this does and does not show

- On new prompts, Neon with the skills beats Opus 5.5 on chat work (tutoring,
  study plans, humanities, proofreading, writing) and is about even on design,
  video and art.
- The judges disagree on the size of the gap. Opus as judge was close to even
  on the new prompts (32 to 28); Grok was not (39 to 19). Opus is a contestant,
  the judge, and the model that wrote the skills, so read both columns.
- Nine prompts per set and 4 to 8 verdicts per prompt catch a clear
  difference, not a close one. A 4 to 4 split is a tie.
- It does not cover coding or ML work. The `neon-engineering` skill is new and
  has not been measured here.
- The Gemini web app with the Saved Info alone lost to Opus (section 5).

Rerun it yourself: [`eval/run.sh`](eval/run.sh) runs a prompt through Neon,
`eval/check.ts` measures what it made, and `eval/judge.ts` judges two folders
of answers blind.
