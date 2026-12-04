# Evidence

What was measured, how, and what came out, including where Opus wins.
Runs are from November 2026 unless a section gives another date. Neon means
Gemini 4 Neon; Opus means Claude Opus 5.5.

## Result

The latest test, Set N (December 3, 2026), ran eight new prompts on three
models, each with this release's skills and with no skill, against Opus with
no instructions. Neon with the skills won 22 verdicts to Opus's 9, with 1
tie. Neon with no skill won 26 to 5 with 1 tie, so on this set the skills
did not add to what Neon already does. What they did was undo a loss: the
first pass of this release's edits, which kept the last release's art and
design skills, lost 11 to 21. Sonnet 5.5 beat Opus with the skills (24 to 8)
and without them (25 to 7). Hydrogen was about even with the skills (14 to
16, 2 ties) and behind without them (12 to 19, 1 tie). Section 1 has every
prompt.

The earlier sets tested Neon only, and only with the skills. On 18 prompts
written after the skills were frozen, Neon with these skills
won 76 blind verdicts to Opus's 40, with 4 ties. It won the chat prompts
clearly (63 to 29, 4 ties) and split design, video and art about evenly (13
to 11). The second set tested the skills as shipped, before two later edits
to the study-plan rules: 35 to 23 with 2 ties.

Both judges preferred Neon: Grok 37 to 19 with 4 ties, Opus as judge 39 to
21.

On the prompts used to build the skills, Neon won 27 to 4 (1 tie) on design,
video and art and 60 to 30 (6 ties) on chat. Those prompts shaped the skills,
and the Opus chat answers there had a preferences prompt with older rules
(see Disclosures), so they show fit, not how the skills do on new work.

Opus won six of the 18 new prompts: a pull request description, a page, a
fact-check, a study plan, a code video and a picture book cover prompt.
Section 1 lists every prompt.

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
  Every answer the judges read is in [`eval/answers/`](eval/answers), so any
  verdict can be checked or judged again.
- **Two samples.** Each chat prompt was run twice on Neon and twice on Opus,
  and each Neon sample was judged against a different Opus answer.
- **Settings.** Neon ran in the Antigravity CLI (`agy`) with the matching
  skill pasted into the prompt: `gemini-4-neon-xhigh` for chat,
  `gemini-4-neon-high` for design, video and art. For chat, Opus ran in
  Claude Code with web search and fetch and no other instructions:
  `--setting-sources ""`, no MCP servers, no CLAUDE.md and no skills
  ([`eval/opus.ts`](eval/opus.ts); a test fails if instructions are added). For
  design, video and art, Opus got the bare prompt with no tools.
- **Renders.** Pages and videos were rendered in headless Chrome and measured
  with [`eval/check.ts`](eval/check.ts): smallest text, words on screen, text
  cut off by its container, dashes, emoji, sideways scroll and small tap
  targets. Judges saw the screenshots: phone and desktop for pages, six frames
  for videos, taken at the same times for both models. Art was judged as
  prompts; no images were generated.
- **Text checks.** [`eval/lint.ts`](eval/lint.ts) flags dashes, search
  redirect links, bracket placeholders, padding lines, emoji and stock
  phrases. The 24 Neon chat answers in the fresh sets had 0 findings; the 24
  Opus answers had 11, all dashes. The judges were not told to count dashes.

### Disclosures

- **The first Opus chat runs, replaced.** At first the Opus chat answers got
  a saved-preferences prompt that one user had written for Gemini. It carried
  older versions of rules these skills later changed: open a tutoring verdict
  with "Not yet", leave the study plan's reference table blank for the
  learner, and open media work with a "who it's for" brief. A review caught
  that the judges were marking Opus down for those habits. Neon, meanwhile,
  got only the skill text. Both fresh sets' Opus chat answers were run again
  with no instructions and judged again against the same Neon answers, and
  only those verdicts are counted. With the old prompt, Neon had won the
  fresh chat prompts 58 to 36 with 2 ties; bare Opus did worse, 63 to 29 with
  4 ties. The tuned chat rounds in sections 2 and 3 used the old prompt and
  were not rerun.

- **A name and footer, removed.** The machine that ran Neon has a global
  `~/.gemini/AGENTS.md` that tells every agent to greet its owner by name and
  end with a session-status footer. `agy` always loads that file, so those
  lines leaked into Neon's answers. Before judging, a script removed the name
  and that footer line and nothing else. An early version of the script left
  one sentence starting in lowercase, and judges marked Neon down for it; that
  answer (an s1 sample in the tuned set) was judged again after the fix and
  went from 4 losses to 2 wins and 2 ties. With a clean `~/.gemini`, none of
  this applies.
- **Neon's own global rules.** `agy` loads `~/.gemini/GEMINI.md`,
  `~/.gemini/AGENTS.md` and every skill in `~/.gemini/config/skills/` on
  every run. On the test machine those held developer workflow notes and
  unrelated browser and desktop skills, not these skills.
- **Examples taken from test prompts, removed.** A review found that the
  research and video skills used in the tuned rounds carried examples close to
  three answer keys (s2, s4 and h4). They were replaced with unrelated
  examples before either fresh set ran. The tuned results for s2, s4 and h4
  came from the older text; s2 lost anyway.
- **Edits after the second set.** The second set's study-plan loss had
  general causes, and the research skill was changed for them afterward: one
  ordering rule instead of two that conflicted, the timed test on the last day
  for plans under 4 days, spaced review of earlier topics, and no asking for
  facts the request already gives. No fresh set has tested those edits.
- **One video judging, discarded.** In the first fresh set, the first frame
  capture recorded each video's opening frame six times. That judging was
  thrown out and the videos were judged again on frames taken at 1, 4, 7, 10,
  13 and 19 seconds. Only the second judging is counted.
- **Site, link preview and logo judging (Set K).** The three held-out Set K
  prompts in [`eval/results/site-verdicts.json`](eval/results/site-verdicts.json)
  used Gemini 4 Neon and Claude Opus 5.5 as blind judges (both orders, shuffled
  with recorded seeds, and a random Opus-or-Neon tiebreak on disagreement; 0
  tiebreaks were needed). Because Neon judged its own outputs as one of two
  judges, Opus-only verdicts are reported separately and Neon-only or
  tiebreak-Neon wins are never treated as decisive on their own.
- **Unknown-domain head note after Set K.** After Set K ran on the frozen
  skills, one review edit to `skills/neon-design/SKILL.md` added an explicit
  fallback when a prompt gives no domain (omit domain-bound URLs and list the
  domain for the owner instead of shipping `example.com`). Both Set K site
  prompts named their domains explicitly, so that edit did not affect Set K.

- **Set M: judges, harnesses and one sample.** The second judge on Set M is
  Grok 4.7 run through the Cursor CLI. Each arm ran each prompt once, so one
  prompt's result is one sample. The harness differs by model: Opus and
  Sonnet ran in Claude Code with web search and fetch and nothing else, and
  Neon and Hydrogen ran in the `agy` sandbox with the matching skill pasted
  into the prompt (`gemini-4-neon-xhigh` for the fact-check, `-high` for the
  rest). The `plain` arms got the bare prompt.
- **Set M: one judge reply, run again.** Grok's reply for one of the 280
  verdicts (the page, `neon-pass1` against `opus`, Opus shown first) was not
  valid JSON. That one verdict was judged again; it went to Opus, 9 to 8.
- **Set M: local paths, removed.** Before judging, a script cut the run
  folder's own path out of each answer and kept the file name, so no answer
  names the machine it ran on. Nothing else was changed.
- **Set M: the judged images are not in the repo.** For the page and the
  video the judges read a set of JPEGs: the 1280px and 390px screenshots cut
  into parts, or eight frames of the video. Those sets are about 2 MB an arm,
  so the repo holds each arm's HTML and the script that builds the same
  images from it, [`eval/judge-images.py`](eval/judge-images.py).

- **Set N: one run per arm, and what each arm loaded.** Each arm answered
  each prompt once, on December 3, 2026, in the harness Set M used for that
  model. A skills arm got the one `SKILL.md` for the task and nothing else, so
  `GEMINI.md` and `saved-info.md` were not part of this test. The SHA-256 of
  every skill file those arms loaded is in
  [`eval/results/setn-verdicts.json`](eval/results/setn-verdicts.json) under
  `skills_sha256`; if `skills/` no longer matches, the text has changed since.
- **Set N: when the skills were frozen.** No skill was edited after an answer
  to one of its Set N prompts was read. The video skill was frozen last. Neon
  and Sonnet had already made both videos with an earlier draft of it; those
  files were set aside and never judged, the skill was edited against Set M's
  video only, and both videos were made again. The last of those edits, the
  rule that a state word describes the current frame, had no check of its own.
- **Set N: a prompt replaced.** The first fact-check asked whether Napoleon
  was short, which an earlier set had asked. It was replaced with the Marie
  Antoinette question before any answer to either was read.
- **Set N: seven judge replies run again.** Seven of the 112 rendered
  verdicts came back as text that was not valid JSON, all on the taco truck
  page (`n5-page`), where the judges quoted an address the Opus page breaks in
  two. Each of those seven judge calls was run again and the second reply is
  the one counted: three for the first arm, one for Opus and one tie replaced
  five errors on the skills arms; one win for the first arm and one tie
  replaced two on the plain arms.
- **Set N: one overlap.** The art skill carried a bakery logo example before
  the bakery banner prompt (`n3-art`) was written. The prompt asks for a
  photograph, not a logo.

## 1. New prompts, written after the skills were frozen

### Set N: the skills as shipped, 8 new prompts

Set N asks whether this release's skills hold up on prompts none of them was
tuned on, on three models, and what the skills add to each model. Eight
prompts were written and frozen, with their answer keys, before the skills
they test were edited for the last time: a fact-check, a code review, two
image prompts, two pages and two code videos. The prompts and keys are in
[`eval/chat/setn.json`](eval/chat/setn.json),
[`eval/eng/setn.json`](eval/eng/setn.json),
[`eval/chat/setn-craft-keys.json`](eval/chat/setn-craft-keys.json) and
[`eval/prompts/`](eval/prompts).

`skills` is this release; `pass1` is the first pass that Set M tested, which
changed the engineering, research and video skills and kept the last
release's art and design skills; `plain` is no skill. Every answer is in
[`eval/answers/setn/`](eval/answers/setn) and every verdict with the judge's
reason is in
[`eval/results/setn-verdicts.json`](eval/results/setn-verdicts.json). The
counts are verdicts won, lost and tied by the first arm against bare Opus: 16
text verdicts and 16 rendered verdicts (pages and videos) per pair.

| Pair | Text won | Text lost | Text tied | Rendered won | Rendered lost | Rendered tied |
| --- | --- | --- | --- | --- | --- | --- |
| `neon-skills` vs `opus` | 10 | 5 | 1 | 12 | 4 | 0 |
| `neon-plain` vs `opus` | 14 | 2 | 0 | 12 | 3 | 1 |
| `neon-pass1` vs `opus` | 3 | 13 | 0 | 8 | 8 | 0 |
| `sonnet-skills` vs `opus` | 16 | 0 | 0 | 8 | 8 | 0 |
| `sonnet-plain` vs `opus` | 14 | 2 | 0 | 11 | 5 | 0 |
| `hydrogen-skills` vs `opus` | 9 | 6 | 1 | 5 | 10 | 1 |
| `hydrogen-plain` vs `opus` | 5 | 10 | 1 | 7 | 9 | 0 |

Each prompt, as verdicts won, lost and tied against Opus:

| Prompt | Neon, skills | Neon, plain | Neon, pass1 | Sonnet, skills | Sonnet, plain | Hydrogen, skills | Hydrogen, plain |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Fact-check (`n1`) | 2-1-1 | 4-0-0 | 2-2-0 | 4-0-0 | 4-0-0 | 4-0-0 | 0-4-0 |
| Code review (`n2`) | 2-2-0 | 2-2-0 | 1-3-0 | 4-0-0 | 4-0-0 | 3-1-0 | 0-4-0 |
| Image prompt, bakery banner (`n3`) | 2-2-0 | 4-0-0 | 0-4-0 | 4-0-0 | 2-2-0 | 1-2-1 | 2-1-1 |
| Image prompt, fox invitation (`n4`) | 4-0-0 | 4-0-0 | 0-4-0 | 4-0-0 | 4-0-0 | 1-3-0 | 3-1-0 |
| Page, taco truck (`n5`) | 4-0-0 | 2-1-1 | 1-3-0 | 0-4-0 | 1-3-0 | 3-0-1 | 4-0-0 |
| Page, observatory evening (`n6`) | 4-0-0 | 4-0-0 | 4-0-0 | 3-1-0 | 4-0-0 | 2-2-0 | 2-2-0 |
| Video, refrigerator (`n7`) | 4-0-0 | 4-0-0 | 1-3-0 | 3-1-0 | 4-0-0 | 0-4-0 | 1-3-0 |
| Video, compound interest (`n8`) | 0-4-0 | 2-2-0 | 2-2-0 | 2-2-0 | 2-2-0 | 0-4-0 | 0-4-0 |

- **Neon with the skills beat Opus, 22 to 9 with 1 tie.** It won five
  prompts, split two and lost one. Both judges agreed: Opus as judge 10 to
  6, Grok 12 to 3 with 1 tie.
- **Neon with no skill did at least as well, 26 to 5 with 1 tie.** The
  skills arm was ahead on one prompt (the taco truck page), level on four and
  behind on three: the fact-check, the bakery banner and the interest video.
  The two arms were each judged against Opus, never against each other, and
  each ran once, so a gap of that size is not a measured difference. Still,
  nothing here shows the skills adding to Neon at high thinking.
- **The skills as they were hurt.** The first pass lost 11 to 21 where
  plain Neon won 26 to 5. Its art answers printed a brief and two
  variations around the prompt and lost both image prompts 0 to 4; the art
  skill it used is the last release's. The art, design, research and video
  edits in this release took that back to 22 to 9.
- **The interest video is the open loss.** Neon with the video skill lost it
  0 to 4: a frame marked year 30 showed $7,500 beside a final balance of
  $7,612, and callouts sat on the lines. The skill has rules for mechanisms
  and none for a chart whose numbers change over time.
- **Sonnet did not need the skills,** 24 to 8 with them and 25 to 7
  without. With them it won every text verdict, 16 to 0, and it lost the taco
  truck page 0 to 4; both judges cited a "what to send" list it added that
  the facts did not give.
- **Hydrogen gained on text and lost on art.** The skills turned the
  fact-check and the code review from 0 to 4 each into 4 to 0 and 3 to 1.
  The two image prompts went the other way, from 5 won and 2 lost to 2 won
  and 5 lost, and it lost both videos with and without the skill. Overall 14
  to 16 with 2 ties against 12 to 19 with 1 tie.

### Set M: the first pass, 10 judged prompts

Set M asks two things the earlier sets did not: do the skills help models
other than Neon, and did the first pass of this release's skill edits beat
the release before it. Twelve prompts were written and frozen, with their
answer keys, before any arm saw them: eight text prompts (tutor, fact-check,
humanities, Veo prompts, pull request description, study plan, art prompt,
code review), one page, one code video, and two code tasks graded by hidden
checks. The prompts and keys are in [`eval/chat/setm.json`](eval/chat/setm.json),
[`eval/eng/setm.json`](eval/eng/setm.json) and [`eval/prompts/`](eval/prompts).

An arm is a model, the harness it ran in and a skills version; each arm ran
every prompt once, on December 3, 2026. `pass1` is the first pass of this
release's skills, which changed the engineering, research and video skills;
`before` is the release before it; `plain` is no skill at all. Every
answer is in [`eval/answers/setm/`](eval/answers/setm) and every verdict with
the judge's reason is in
[`eval/results/setm-verdicts.json`](eval/results/setm-verdicts.json). The
counts are verdicts won, lost and tied by the first arm: 32 text verdicts and
8 rendered verdicts (page and video) per pair.

| Pair | Text won | Text lost | Text tied | Rendered won | Rendered lost | Rendered tied |
| --- | --- | --- | --- | --- | --- | --- |
| `neon-pass1` vs `opus` | 24 | 8 | 0 | 0 | 8 | 0 |
| `neon-before` vs `opus` | 22 | 8 | 2 | 0 | 8 | 0 |
| `neon-pass1` vs `neon-before` | 14 | 11 | 7 | 6 | 1 | 1 |
| `sonnet-pass1` vs `opus` | 22 | 10 | 0 | 0 | 8 | 0 |
| `sonnet-plain` vs `opus` | 26 | 4 | 2 | 0 | 8 | 0 |
| `hydrogen-pass1` vs `opus` | 16 | 15 | 1 | 0 | 8 | 0 |
| `hydrogen-plain` vs `opus` | 17 | 15 | 0 | 2 | 6 | 0 |

- **Rendered work lost everywhere.** No arm with a skill won one verdict on
  the page or the video against bare Opus: 0 of 32. The only rendered wins
  against Opus were two video verdicts for Hydrogen with no skill. Judges
  preferred Opus's fuller pages and its video, which labeled every part and
  kept a readable explanation beside the drawing.
- **The first pass beat the release before it on Neon,** 20 verdicts to 12
  with 8 ties. It won the pull request description, the code review and the
  video 4 to 0 each, and lost the Veo prompts 1 to 3.
- **The skills hurt the other models on art and code review.** Sonnet with
  no skill won the art prompt 3 to 0 with 1 tie and the code review 3 to 0
  with 1 tie; with the skills it lost them 1 to 3 and 0 to 4. Hydrogen with
  no skill won the art prompt 4 to 0; with the skill it lost 0 to 4, and
  Neon lost it 0 to 4 as well. The art skill was the same in both releases,
  so that loss is older than the first pass. The code review rules were
  new: they took Neon from 0 to 4 to 4 to 0 and cost Sonnet the prompt.
- **The fact-check lost on the smaller models.** Hydrogen lost it 0 to 4 with
  and without the skill and Sonnet 1 to 3; Neon split it 2 to 2.
- **The hidden checks did not separate the arms.** 9 of 9 arms passed every
  hidden check: 12 of 12 on the cache fix and 12 of 12 on the duration parser.
  Two of those arms ran only these tasks: Opus inside `agy`, to compare the
  harnesses, and Neon with no skill.

Set M then became a tuning set. The art, design, video, research and
engineering skills were edited for the losses above, so Set M says nothing
about the skills as shipped.

### Sites, link previews and logos: 3 new prompts (Set K)

Three held-out prompts written and frozen before any run tested the link
preview, tab icon, speed, security header, contact-sheet climb and vector logo
additions to `neon-design` and `neon-art`. Both arms ran once and were measured
with `eval/site.ts` before blind judging on the rendered contact sheets. Every
delivered file and judged sheet is hash-locked in
[`eval/answers/site/`](eval/answers/site) and every verdict with its PRNG seed
is in [`eval/results/site-verdicts.json`](eval/results/site-verdicts.json).

| Prompt | Neon | Opus | Tie | Opus judge | Neon judge | Checker fails (Neon / Opus) |
| --- | --- | --- | --- | --- | --- | --- |
| Second Story Books site (`k1-site`) | **4** | 0 | 0 | 2 to 0 | 2 to 0 | 0 / 10 |
| Fieldnote launch page + preview video (`k2-video`) | **4** | 0 | 0 | 2 to 0 | 2 to 0 | 0 / 9 |
| Keystone Land Surveying logo set (`k3-logo`) | **4** | 0 | 0 | 2 to 0 | 2 to 0 | 0 / 1 |
| **Total** | **12** | 0 | 0 | **6 to 0** | **6 to 0** | **0 / 20** |

Caveat: Gemini 4 Neon judged its own outputs as one of the two judges, so
Opus-only verdicts (6 to 0) are reported separately and Neon-only or
tiebreak-Neon wins are not treated as decisive on their own.

"Opus judge" and "Grok judge" give each judge's own count as Neon to Opus,
with ties last when there were any.

### Second fresh set: the skills as shipped

| Prompt | Neon | Opus | Tie | Opus judge | Grok judge |
| --- | --- | --- | --- | --- | --- |
| Calculus tutor: is the derivative of x^x equal to x times x^(x-1)? | 4 | 3 | 1 | 2 to 2 | 2 to 1, 1 tie |
| Fact-check: did medieval people think the Earth was flat? | 3 | **5** | 0 | 3 to 1 | 0 to 4 |
| Kierkegaard's teleological suspension of the ethical, short | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| Veo prompts: the first step on the Moon, 24 s | **7** | 1 | 0 | 3 to 1 | 4 to 0 |
| Proofread a cover letter paragraph without rewriting it | **7** | 1 | 0 | 4 to 0 | 3 to 1 |
| Study plan: Spanish 2 final in 3 days | 1 | **6** | 1 | 1 to 3 | 0 to 3, 1 tie |
| Lawn care business page, phone and desktop | **4** | 0 | 0 | 2 to 0 | 2 to 0 |
| 20 s code video: how a vaccine trains the immune system | 0 | **4** | 0 | 0 to 2 | 0 to 2 |
| Picture book cover art prompt | 1 | **3** | 0 | 0 to 2 | 1 to 1 |
| **Total** | **35** | 23 | 2 | 19 to 11 | 16 to 12, 2 ties |

- The study plan: judges preferred Opus's plan, which spread vocabulary over
  all three days and put the timed test with its error review on day 3.
  Neon's put both grammar topics on day 1, the timed test on day 2, and asked
  for an exam date the request already gave. The research skill was changed
  for each of these afterward (see Disclosures).
- The fact-check: Neon cited primary sources more closely, but it left out
  points in the key (the royal orb, Dante, the Columbus dispute being about
  size, not shape). Grok gave all four verdicts to Opus; Opus as judge gave
  three of four to Neon.
- The tutor: both answers were correct. Opus's covered more of the key (the
  student's expression simplifies to x^x, and what the student got right).
- The page: Neon's smallest text was 13px with 0 dashes and 0 small tap
  targets; Opus's was 11px with 2 dashes and 11 tap targets too small for a
  thumb.
- The video: judges preferred Opus's more cinematic film. Neon's showed step
  3 twice and skipped step 4. Neon's text never fell below 29px; Opus's video
  had 2 em dashes on screen.
- The cover prompt: close, but Neon's left out the season and the bird the
  key asks for.

### First fresh set: the skills before three fixes

| Prompt | Neon | Opus | Tie | Opus judge | Grok judge |
| --- | --- | --- | --- | --- | --- |
| Biology tutor: do enzymes make products more stable? | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| Fact-check: was Napoleon short? | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| Boethius and Fortune's wheel, short | **5** | 1 | 2 | 3 to 1 | 2 to 0, 2 ties |
| Veo prompts: the Wright brothers' first flight, 24 s | 4 | 4 | 0 | 1 to 3 | 3 to 1 |
| Pull request description for a login timeout | 0 | **8** | 0 | 0 to 4 | 0 to 4 |
| Study plan: statistics final in 5 days | **8** | 0 | 0 | 4 to 0 | 4 to 0 |
| Tool library page, phone and desktop | 1 | **3** | 0 | 0 to 2 | 1 to 1 |
| 20 s code video: how a heat pump cools a house | **4** | 0 | 0 | 2 to 0 | 2 to 0 |
| Harvest festival poster art prompt | **3** | 1 | 0 | 2 to 0 | 1 to 1 |
| **Total** | **41** | 17 | 2 | 20 to 10 | 21 to 7, 2 ties |

This set found three general failures, and each became a fix in the shipped
skills:

- **Pull request.** The writing skill's PR template made Neon leave a stub
  test line ("not run here") and no way to test by hand. The template now asks
  for the tests the author named, steps to check by hand and a risk line,
  and forbids stub lines.
- **Boethius.** Both samples ended the argument at virtue instead of where
  Boethius ends it, at God; judges who scored it a tie named that gap. The
  research skill now says to follow an argument to the author's own
  conclusion. In the second set, Kierkegaard won 8 to 0.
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

Each row is a blind comparison against Opus on chat prompts. Every row but
the last two used the Opus preferences prompt described in Disclosures.

| Round | What changed | Neon | Opus | Tie |
| --- | --- | --- | --- | --- |
| Early skills, 6 tuned prompts | First drafts | 2 | 20 | 2 |
| Revised skills, 6 tuned prompts | Verdict words, lengths, accuracy tables | 7 | 16 | 1 |
| Shorter skills at xhigh, 6 tuned prompts | Judgment cues instead of rule lists | 9 | 13 | 1 |
| Frozen skills, 6 held-out prompts | First held-out test | 12 | 12 | 0 |
| Round 4, all 12 prompts, 2 samples | Redirect links, recalled details, short-answer form | 57 | 35 | 4 |
| Round 5, all 12 prompts, 2 samples | Verdict on the documented core, Veo clip lengths, study-plan order | 60 | 30 | 6 |
| Round 6, s4 and h4 only, 2 samples | Veo wording: say what is there, one action per shot | 7 | 7 | 2 |
| Fresh set 1, 6 new prompts, 2 samples, bare Opus | First test on prompts never seen | **33** | 13 | 2 |
| Fresh set 2, 6 new prompts, 2 samples, bare Opus | PR template, author's conclusion | **30** | 16 | 2 |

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

- On new prompts, Neon with the skills beats Opus 5.5 on chat work overall
  (63 to 29) and is about even on design, video and art (13 to 11). It won
  both humanities prompts, both tutoring prompts, the proofreading and one
  Veo plan, and tied the other; it lost the PR description, one fact-check
  and one study plan.
- On the skills as shipped alone, design, video and art went 5 to 7: the
  page won 4 to 0, the code video lost 0 to 4 and the art prompt lost 1 to 3.
  Video and art are where Opus still leads.
- Both judges preferred Neon on the new prompts: Opus 39 to 21, Grok 37 to
  19 with 4 ties. Opus is both a contestant and one of the two judges, so read
  both columns.
- Opus here is Opus 5.5 with no instructions. A user's own CLAUDE.md or
  preferences can move its answers either way.
- Nine prompts per set and 4 to 8 verdicts per prompt catch a clear
  difference, not a close one. A 4 to 4 split is a tie.
- Coding is covered thinly: two code review prompts and two code tasks with
  hidden checks (Sets M and N). Every arm passed every hidden check, and
  Neon split the Set N review with Opus 2 to 2, with and without the
  `neon-engineering` skill. ML work is not covered.
- Set N is the only set with a no-skill arm for every model, and on it the
  skills did not beat plain Neon or plain Sonnet. The 18 earlier prompts
  compared Neon with the skills against Opus and say nothing about plain
  Neon. Section 4 judged the two against each other on twelve chat prompts,
  with earlier versions of the skills, and the skill won there.
- The Gemini web app with the Saved Info alone lost to Opus (section 5).

Rerun it yourself: [`eval/run.sh`](eval/run.sh) runs a prompt through Neon,
`eval/check.ts` measures what it made, and `eval/judge.ts` judges two folders
of answers blind.

## 7. Logo design and craft refresh (November 28, 2026)

To add vector logo design (`skills/neon-logo`) and measure updates adapted from
[google-gemini/demolab](https://github.com/google-gemini/demolab) (Apache
License 2.0) and a divergence ablation from
[move-37](https://github.com/DannyMac180/skills/tree/main/move-37) (MIT
License, Copyright (c) 2026 Dan McAteer), we ran seven new generic public
briefs (`n = 1` run per brief per arm): four logo briefs (`l1-logo-tools`,
`l2-logo-bakery`, `l3-logo-lab`, `l4-logo-dial90`) and three craft briefs
(`h7-page-civic`, `h8-video-tide`, `h9-art-poster`).

### Method and isolation

- **Isolated Neon runs:** Both plain Neon and Neon with skills ran on
  `gemini-4-neon-high` through [`eval/run.sh`](eval/run.sh) with identical
  flags and an isolated temporary `HOME` containing an empty skills directory
  and no `GEMINI.md` or `AGENTS.md`.
- **One-shot Opus 5.5 reference:** Each of the seven briefs ran exactly once on
  Claude Opus 5.5 with no skills and no tools.
- **Objective checks first:** Every logo kit was measured with
  [`eval/logo.ts`](eval/logo.ts) (14 checks: all 4 deliverables present, valid
  SVG parse + `viewBox`, zero filters/blur, zero gradients in primary/mono/favicon,
  zero `<text>` elements, zero external URLs, primary <= 14 paths, favicon <= 6
  paths and distinct from primary, consistent stroke caps/joins, single-ink
  mono, WCAG >= 3:1 contrast on `#ffffff` and `#111111`, and 16px raster
  legibility via SSIM, Sobel edge contrast, connected components, and coverage).
  Web pages and code videos were measured in headless Chromium with
  [`eval/check.ts`](eval/check.ts). Full metrics:
  [`eval/results/logo-metrics.json`](eval/results/logo-metrics.json).
- **Blind judging (secondary to objective checks):** Gemini 4 Neon and Claude
  Opus 5.5 judged rendered blind contact sheets (and prompt text for `h9`) as
  `Option A` vs `Option B` with order shuffled by deterministic SHA-256 seed
  (`eval/judge.ts` `seededOrder`). Any split between the two judges is broken
  by a recorded seeded coin-flip (`resolvePairWithCoinFlip`). Opus-only
  verdicts are listed separately with the caveat that Opus is also a contestant
  in the Opus pairs. Every verdict and rationale is in
  [`eval/results/logo-verdicts.json`](eval/results/logo-verdicts.json).
- **Published outputs:** Every arm's HTML sheet, all four standalone SVGs, and
  the side-by-side 3-way contact sheets (`16, 32, 64, 256 px` on light and
  dark, mono light/dark, and Apple touch) are in
  [`eval/logo-outputs/`](eval/logo-outputs/).

### Objective logo metrics (4 briefs, n = 1 per arm)

| Brief | Arm | Checks | Primary / Favicon paths | 16px SSIM | 16px edge | Light / Dark contrast | Failed checks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `l1-logo-tools` (Cedar Bench) | Plain Neon | 14/14 | 4 / 3 | 0.600 | 0.501 | 4.72 / 4.00 | none |
| `l1-logo-tools` (Cedar Bench) | **Neon + neon-logo** | **14/14** | 6 / 5 | 0.630 | 0.401 | 4.36 / 4.33 | none |
| `l1-logo-tools` (Cedar Bench) | Opus 5.5 | 13/14 | 7 / 6 | 0.694 | 0.441 | 14.87 / 3.68 | `noTextElements` |
| `l2-logo-bakery` (Hearth & Rye) | Plain Neon | 13/14 | 11 / 9 | 0.513 | 0.457 | 4.49 / 4.20 | `faviconPathBudget` |
| `l2-logo-bakery` (Hearth & Rye) | **Neon + neon-logo** | **14/14** | 9 / 5 | 0.521 | 0.429 | 4.61 / 4.10 | none |
| `l2-logo-bakery` (Hearth & Rye) | Opus 5.5 | 12/14 | 11 / 6 | 0.620 | 0.387 | 6.22 / 9.90 | `noTextElements`, `legibleAt16` |
| `l3-logo-lab` (Meridian Lab) | Plain Neon | 14/14 | 4 / 4 | 0.582 | 0.435 | 5.31 / 3.56 | none |
| `l3-logo-lab` (Meridian Lab) | **Neon + neon-logo** | **14/14** | 6 / 4 | 0.568 | 0.426 | 5.01 / 3.77 | none |
| `l3-logo-lab` (Meridian Lab) | Opus 5.5 | 14/14 | 5 / 4 | 0.486 | 0.600 | 13.23 / 4.50 | none |
| `l4-logo-dial90` (Dial 90) | Plain Neon | 14/14 | 5 / 2 | 0.566 | 0.420 | 4.67 / 4.05 | none |
| `l4-logo-dial90` (Dial 90) | **Neon + neon-logo** | **14/14** | 10 / 2 | 0.615 | 0.433 | 4.76 / 3.97 | none |
| `l4-logo-dial90` (Dial 90) | Opus 5.5 | 13/14 | 14 / 2 | 0.632 | 0.389 | 3.14 / 6.02 | `consistentCaps` |
| **Totals** | Plain Neon / **Neon + neon-logo** / Opus 5.5 | 55/56 / **56/56** / 52/56 | | | | | |

Two skill iterations shaped the shipped `skills/neon-logo/SKILL.md`:

- **Round 1 -> Round 2 (dual-ground contrast):** Visual inspection of Round 1
  contact sheets showed all four `neon-logo` primary marks vanishing on
  `#111111` dark grounds (`1.00:1` to `1.54:1` contrast) because Neon picked
  hardcoded dark ink. Requiring dual-ground mid-value colors (`>= 3:1` on both
  `#ffffff` and `#111111`) or `currentColor` lifted every Round 2 and Round 3
  mark above `3.7:1` on both grounds.
- **Round 2 -> Round 3 (structural weight and ownable form):** Both blind
  judges penalized Round 2 on `l3` and `l4` for thin rings and over-abstracted
  floating wedges (Round 2 went 3 to 1 under Opus judge and 2 to 2 under Neon
  judge against Opus). Separating bold primary craft (12% to 18% stroke weight,
  4 to 14 paths, cohesive silhouette) from radical favicon reduction (2 to 6
  paths) moved `Neon + neon-logo` vs Opus 5.5 to **4 to 0 unanimous**.

### Blind verdicts: Neon with skills vs Opus 5.5 (7 new briefs)

| Brief | Kind | Neon judge | Opus judge | Combined (coin-flip) |
| --- | --- | --- | --- | --- |
| `l1-logo-tools` | Logo (`neon-logo`) | **Neon** (9 to 4) | **Neon** (8 to 5) | **Neon** |
| `l2-logo-bakery` | Logo (`neon-logo`) | **Neon** (8 to 5) | **Neon** (8 to 6) | **Neon** |
| `l3-logo-lab` | Logo (`neon-logo`) | **Neon** (9 to 5) | **Neon** (7 to 5) | **Neon** |
| `l4-logo-dial90` | Logo (`neon-logo`) | **Neon** (8 to 7) | **Neon** (8 to 7) | **Neon** |
| `h7-page-civic` | Web page (`neon-design`) | Opus (9 to 7) | Opus (8 to 6) | Opus |
| `h8-video-tide` | 20 s code video (`neon-video`) | **Neon** (9 to 6) | **Neon** (8 to 5) | **Neon** |
| `h9-art-poster` | Image prompt (`neon-art`) | **Neon** (8 to 7) | **Neon** (8 to 7) | **Neon** |
| **Total** | **7 briefs** | **6 to 1** | **6 to 1** | **6 to 1** (0 ties) |

- **Opus-only verdicts (self-judging caveat):** Opus 5.5 judging blind preferred
  Neon with the skills **4 to 0** on logos and **6 to 1** across all 7 briefs.
- **Craft numbers:** On `h8-video-tide`, Neon kept smallest text at `34px` with
  at most `19` words on screen and `0` empty frames, against Opus's `14px` and
  `91` words. On `h7-page-civic`, Neon beat Opus on `eval/check.ts` tap targets
  (`0` small targets vs Opus's `5`) and minimum text (`11px` vs `9px`/`10px`),
  but both blind judges picked Opus visually because Neon's schedule table
  expanded into six tall stacked cards on 390px phone screens while Opus used a
  compact 2x3 departure grid.
- **Contact sheets:**
  [`l1-logo-tools.png`](eval/logo-outputs/sheets/l1-logo-tools.png),
  [`l2-logo-bakery.png`](eval/logo-outputs/sheets/l2-logo-bakery.png),
  [`l3-logo-lab.png`](eval/logo-outputs/sheets/l3-logo-lab.png),
  [`l4-logo-dial90.png`](eval/logo-outputs/sheets/l4-logo-dial90.png).

### Blind verdicts: Neon + neon-logo vs plain Neon (honest gap)

| Brief | Objective checks (skill vs plain) | Neon judge | Opus judge | Combined (recorded coin-flip) |
| --- | --- | --- | --- | --- |
| `l1-logo-tools` | 14/14 vs 14/14 (`ssim16` 0.630 vs 0.600) | **Skill** (9 to 8) | Plain (8 to 7) | Plain (coin-flip: `opus`) |
| `l2-logo-bakery` | **14/14** vs 13/14 (favicon 5 vs 9 paths) | Plain (9 to 8) | Plain (8 to 7) | Plain |
| `l3-logo-lab` | 14/14 vs 14/14 (`darkC` 3.77 vs 3.56) | **Skill** (9 to 7) | Plain (8 to 7) | **Skill** (coin-flip: `neon`) |
| `l4-logo-dial90` | 14/14 vs 14/14 (`ssim16` 0.615 vs 0.566) | Plain (9 to 8) | Plain (8 to 7) | Plain |
| **Total** | **56/56 vs 55/56** | **2 to 2** | **0 to 4** | **1 to 3** |

Plain Neon is already strong on SVG geometry when given explicit deliverable
IDs and light/dark strip constraints in the brief itself. `neon-logo` wins on
strict objective craft (56/56 vs 55/56, tighter 2 to 5 path optical favicons,
zero radial gradients in Apple touch icons, higher 16px SSIM on 3 of 4 briefs),
and sweeps Opus 5.5 4 to 0. On blind visual preference against plain Neon,
scores were within 1 point on three briefs and judges liked two plain-Neon
touches: a filled dark oven cavity inside `l2` and a subtle 10% remainder track
arc on `l4`. We report that gap rather than hiding it.

### Move-37 divergence ablation (negative result, not adopted)

We tested a pre-build divergence step adapted from
[Move 37](https://github.com/DannyMac180/skills/tree/main/move-37) (MIT
License, Copyright (c) 2026 Dan McAteer): before building, restate the real
problem, surface 2 to 3 hidden assumptions, propose three structurally distinct
moves (Direct baseline, Upstream/Elimination, and a non-obvious Move 37) with
sharpest risk and a cheap check, and pick honestly.

| Brief | Move-37 vs Opus 5.5 (Neon / Opus judge) | Move-37 vs Neon skill alone (Neon / Opus judge) | Objective impact |
| --- | --- | --- | --- |
| `l1-logo-tools` | **Move-37** (7-4 / 7-5) | Lost **0 to 2** (`neon-logo` 9-7 / 8-6) | 14/14; dropped the cedar cue |
| `l3-logo-lab` | **Move-37** (8-5 / 6-5) | Lost **0 to 2** (`neon-logo` 9-8 / 7-6) | 14/14; over-abstracted silhouette |
| `h7-page-civic` | Lost **0 to 2** (Opus 9-8 / 8-7) | **Move-37** won **2 to 0** (8-6 / 7-6) | Regressed `smallTargets` from `0` to `10` |

Move-37 did not improve Neon's win rate against Opus 5.5 (2 to 1 on the same
three briefs, identical to the base skills' 2 to 1, with lower logo scores and
10 new small tap targets on `h7`). On logos, forcing divergence caused Neon to
discard concrete brand cues ("cedar" on `l1`, "M gauge" on `l3`). On the civic
ferry page, Move-37 did improve mobile compactness with a 2x3 departure strip,
suggesting a narrower future rule for compact timetable grids rather than a
general divergence step. Per our rule to keep only additions that improve the
numbers, Move-37 is not adopted in the shipped skills.
