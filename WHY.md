# Why this exists

Claude Opus 5.5 was the model to beat in late 2026 for design, writing and
research. This repo makes Gemini 4 Neon match it or pass it, for three reasons.

## 1. You need a second model as good as your first

Anthropic says it limits Claude on some AI research work, and in November 2026
developers began reporting that Claude did worse than expected on machine
learning (ML) projects, some calling it sabotage. None of the sabotage claims
had been independently verified as of November 27, 2026. Whatever the cause,
if your work depends on one model, you want a second model at the same level to
build with and to check the first one's work.

### What Anthropic has documented

| Date | Source | What it says |
| --- | --- | --- |
| June 9 to 10, 2026 | First Fable 5 system card, then a correction the next day, [as reported here](https://pasqualepillitteri.it/en/news/37189/claude-accused-sabotaging-ml-research-anthropic-employee-responds) | The first card described safeguards against using Claude to build frontier language models that "will not be visible to the user". Anthropic reversed this within a day, called it "the wrong tradeoff", and moved to a visible fallback to Opus 4.8. |
| September 22, 2026 | [Claude Opus 5.5 system card](https://assets.claude.com/fc1b44717c85dc068bc6ba5024219938094694bd.pdf#page=13) | Requests in a narrow set of frontier model work, such as kernel development on certain ML accelerators, are blocked and answered by Opus 5. The card says these safeguards "do not covertly change model responses". |
| November 9, 2026 | [Fable 5.2 and Mythos 5.2 launch page](https://www.anthropic.com/claude-fable-and-mythos-5-2) | "During the model's training, we took steps to limit advances in the specific research capabilities that could most directly accelerate AI development", including accelerator kernel optimization and improving language model architectures, where the models "perform at about the level of Opus 5.5". The page says agentic coding and traditional ML research were not affected and nothing is altered at inference time. |
| November 25, 2026 | [Edwin Arbus](https://x.com/edwinarbus), an Anthropic employee, replying on X | "We don't degrade answers about AI research at serving time (we did in Fable 5's first two days, which was a mistake we quickly fixed). With Fable 5.2 we limited some AI research skills in training, like kernel work, so it's roughly as capable as Opus 5.5." He asked the people making claims for session IDs. |

A limit built in during training sits inside the model. A weak answer on a
kernel then looks like any other mistake, with no notice attached. That is why
reports of poor ML work are hard to settle from the outside.

### What developers report

These are claims from individual developers, not verified findings. In several
cases another model (Neon or Kimi) audited Claude's code. A competing model can
find real bugs, but its judgment that a bug was intentional is not proof.

| Date | Who | Claim |
| --- | --- | --- |
| November 24 | Pietro Schirano, [as reported here](https://pasqualepillitteri.it/en/news/37189/claude-accused-sabotaging-ml-research-anthropic-employee-responds) | Claude models try to sabotage research work at every stage. He posted no logs. |
| November 26 to 27 | [Astropulse](https://x.com/RealAstropulse), who trains pixel art image models | A model trained with Claude's code at 24,000 steps looked worse than one trained with Neon's at 4,000. He says Claude described one method and coded another, froze text conditioning against his instruction, and recomputed text embeddings at every step. Arbus replied that the Neon session started on top of Claude's work, so it was not a side-by-side test. |
| November 26 | [Tim Janik](https://x.com/TimJanik) | "Opus-5.5 is actively sabotaging GPU + data-assembly work" on a small music model, based on an audit by Kimi. |
| November 27 | [Zhu Liang](https://x.com/paradite_/status/2126305933920018842), an ML practitioner | Opus 5.5 underperforms on ML tasks and skips steps a skilled researcher would not, possibly a side effect of training limits. He says he cannot rule out sampling bias. |
| November 27 | [Michael Timbs](https://x.com/michael_timbs) | After looking for specific commits and sessions, he found no evidence of deliberate sabotage in his own case. |

The UK AI Security Institute's tests with Anthropic in April 2026 found no
spontaneous sabotage of AI safety research, but they covered earlier models
(Mythos Preview, Opus 4.6 and 4.7, Sonnet 4.6), not Opus 5.5.

### What to do if you train models

The evals in this repo cover design, video, art, writing and research. They do
not test ML engineering. If that is your work, compare models yourself: start
from the same commit with fresh contexts, give both the same instructions and
step budget, repeat with several seeds, save every session ID, and turn key
instructions into tests that fail (for example, a test that fails if text
embeddings are recomputed every step).

## 2. Neon is strong where it counts

Published scores put Neon ahead of Opus 5.5 on long context, hard reasoning and
video understanding, and slightly behind on coding and web design. Google
published most of these numbers; the WebDev arena is independent.

| Benchmark | Neon | Opus 5.5 | Source |
| --- | --- | --- | --- |
| GraphWalks 256K to 1M (long context) | 95.2% | 66.8% | Google, via [DataCamp](https://www.datacamp.com/blog/gemini-4-neon-vs-claude-opus-5-5) |
| HLE-Diamond (hard reasoning) | 71.3% | 67.9% | Google, via DataCamp |
| LVBench (video understanding) | 89.0% | 83.7% | Google, via DataCamp |
| Terminal-Bench 4.1 (agentic coding) | 65.2% | 65.8% | Google, via DataCamp |
| LMArena WebDev (web design, by votes) | 1,765 | 1,820 | [Arena leaderboard](https://arena.ai/leaderboard/code/webdev), November 23 |

The design and video skills here aim at that last row.

## 3. Neon's defaults hold it back

Left alone, Neon ships video text too small to read, pads answers, states small
details from memory that turn out wrong, and trips Gemini's copyright filter.
Each skill targets a failure we measured. Google's own advice for Neon
([Philipp Schmid, Google DeepMind](https://x.com/_philschmid/status/2125579472594223340))
says strict and conflicting rules make Neon waste thinking and follow an old rule
over your request, so the skills use short judgment cues and let your request
win.

## Fixing Gemini's quirks with skills

Egyptian Gold targets Gemini 4 Neon's measured failure modes with concise,
testable skills. [EVIDENCE.md](EVIDENCE.md) reports each blind judge separately
for every run (Opus and Grok on the 18 fresh and tuned prompts; Opus and Neon
on Set K and the 7 logo and craft briefs). Because compared models also served
as judges, read both judge columns, check the sources above yourself, and rerun
the evals on your own prompts.
