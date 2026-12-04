# Gemini Neon quirks

What we hit while using Gemini 4 Neon in the Gemini web app and in the
Antigravity CLI (`agy`) in November 2026, and what works around each one.
Each entry says how we saw it, so you can check it still holds.

## In the Gemini web app

| Quirk | What you see | Workaround |
| --- | --- | --- |
| Recitation filter | The whole answer is replaced with "I don't seem to have access to that content" after Neon quotes a long passage from a copyrighted text (a modern Bible translation, a book, lyrics). | Ask for references plus short quotes under 15 words, and paraphrase the rest. Put that rule in Saved Info so it applies to every chat. Public-domain texts quote fine. |
| Restarted answers | A cut-off draft appears, then a second, complete answer below it in the same reply. | Read the last complete version. If the answer matters, regenerate once. |
| Generic error or hang | "I seem to be encountering an error", or the page stays on a blank reply. | Retry once. If it fails twice, start a new chat; long chats fail more. |
| Slow thinking | Hard prompts take 1 to 4 minutes before text appears. | Normal for Neon. Don't resend; a second message cancels the first. |
| Padding | "Write This Down" boxes, "explore further" links, embedded videos, emoji. | Saved Info entry 2 in [saved-info.md](saved-info.md), plus the skills. |
| Saved Info edits that don't stick | Text pasted into an edit box by a script or extension appears but is not saved. | Type the text, or paste with the keyboard, then press the save button. Reload the page to confirm. |
| Saved Info rewrites on save | Gemini rewords an entry when you save it, and can flip its meaning: "work the problem yourself first" was saved as "work the problem myself first". A 1,366-character entry failed to save with no error; a 1,041-character one saved. | Name the actor ("Gemini solves the problem first"), keep each entry near 1,000 characters or less, and read every entry back after saving. |
| Long thinking ends in an error | In AI Studio, a hard prompt thinks for several minutes, then shows "An internal error has occurred". Reported on the [Google AI forum](https://discuss.ai.google.dev/t/gemini-4-neon-thinks-for-7-minutes-then-an-internal-error-has-occurred-ai-studio-paying-pro-subscriber-hydrogen-succeeds-under-same-conditions/203933), November 2026. | Google staff suggested a lower thinking level or turning off grounding. The poster later said it seemed fixed. |
| Long, token-heavy answers | Neon writes more than other frontier models. [Artificial Analysis counted](https://www.eesel.ai/blog/gemini-4-neon-review) 283M output tokens for its index at xhigh, against 60.9M for GPT-6.2 Sol. | Say the length you want. The skills set a default length and let your request override it. Use medium effort for routine work. |
| Says "I don't know" more | Neon's hallucination rate on AA-Omniscience is low (14%), but it also answers fewer questions ([eesel review](https://www.eesel.ai/blog/gemini-4-neon-review)). | Good for fact-checks. When you need an answer, ask it to search and cite. |
| Skills | Neon names the skill it loaded under its answer ("Skills: neon-design"). If none shows, it didn't use one. | Name the skill in your request ("use neon-video"). Keep each skill's description specific about when to use it. |
| Skill upload limits | A skill takes at most 10 files and no zip archives. | One `SKILL.md` per skill is enough. Put long references in one extra file. |

## In Neon's answers (any app)

Seen in our runs with Neon at high and xhigh thinking. Each skill rule named
here was added for that quirk and rerun; [EVIDENCE.md](EVIDENCE.md) has the
before and after. [`eval/lint.ts`](eval/lint.ts) checks the ones a script can
see.

| Quirk | What you see | Fix |
| --- | --- | --- |
| Search redirect links | Sources cited as `vertexaisearch.cloud.google.com/grounding-api-redirect/...` links, which expire and name nothing. 34 of them in two research answers from one run. | `neon-research` rule 10: open the redirect and cite the page it lands on. `lint.ts` flags any left. |
| Small details recalled wrong | A Latin verb misquoted (*affecit* for *affixit*), a historian put on the wrong side of a debate, a year off. | `neon-research` rule 8: copy quotes, dates, numbers and who-argued-what from a source opened in the session, or leave them out. |
| Over-cautious verdicts | "Unproven" for a claim most specialists call likely, and answers that end on a hedge. | `neon-research` rule 1: weigh the evidence; silence in a source is weak evidence. |
| Too long for "short" | 399 words for "give me a short answer"; a 1,407-word study plan. | Lengths as numbers in `neon-research` rule 2 and the study-plan section. |
| Outlines where prose fits | A short answer turned into bold-labeled bullets and a word study. | `neon-research` rules 2 and 3. |
| Facts invented to fill a design | A chart labeled "40 student laptops" when the request said students; "[Library name]" placeholders left in a finished graphic. | `neon-design` section 3. |
| Wrong numbers on screen | A video showed a House majority as 215 of 435 and a Senate majority as 49 of 100. | `neon-video` plan item 4 and check 6. |
| Constraints left out of the image prompt | Aspect ratio, title space and "no lettering" written in the brief but not in the prompt the image model sees. | `neon-art` section 2. |
| Quiet social graphics | Tidy, muted feed graphics that a scroller passes. | `neon-design` section 3: match the energy to the news. |
| Process lines in the answer | Status footers about what was checked. Some came from a global `AGENTS.md` that asked for them (see below). | The skills' checks run silently. |
| A brief and variations around an image prompt | Asked for one prompt, Neon printed its brief, the prompt and two variations, and added props the request never named. Judges preferred the answer that was just the prompt. | `neon-art` sections 1 and 2: the brief stays private, the answer opens with the prompt, and specifics go only on things the request names. |
| A phone timetable as a grid | A day's schedule shown at 390px as a two-column grid with one shared booking link. | `neon-design` section 2: a list grouped by its first column, each item with its own action. |
| Reviews padded with guesses | A code review that called unseen callers broken and ranked a nit as a blocking bug. | `neon-engineering` section 5: a finding blocks only when it is traced in the lines shown; unseen code goes in a Verify list. |
| Videos that look good and explain nothing | An engine video where the valve never visibly opened and the spark lasted three frames. | `neon-video` section 2: a label on each named part, a state word per working part, the key instant held with the motion paused. |
| Chart numbers that disagree | In a compound interest video, a frame marked year 30 showed $7,500 beside a final balance of $7,612, and callouts sat on the lines. | Not fixed. This video lost 0 to 4 on Set N; `neon-video` has no rule yet for a chart whose numbers change over time. |

## In the Antigravity CLI (`agy`)

| Quirk | What you see | Workaround |
| --- | --- | --- |
| Prompt flag | `-p "text" --model x` treats `--model` as the prompt. | Attach it: `-p="your prompt"`, or put `-p` last. |
| Headless file writes denied | Running with `-p`, Neon's attempts to write files fail with permission errors. | Run in a throwaway folder with `--sandbox --dangerously-skip-permissions --add-dir "$PWD"`. Never use those flags in a folder that holds anything you care about. |
| Writes files instead of answering | Asked to reply with a code block, Neon writes `index.html` and replies with a summary. | Ask for the file by name ("save it as page.html") and read the file. |
| Global rules leak in | `agy` reads `~/.gemini/GEMINI.md` and `AGENTS.md` and every skill in `~/.gemini/config/skills/` on each run, including stale ones, and obeys them in every answer. A stale global `AGENTS.md` that asks for personal sign-offs or status footers will inject them into unrelated answers. | Keep those files short and current. Remove skills you no longer use. |
| T3 Code skills | T3 Code's Antigravity provider loads skills from its own folder, `~/.t3/userdata/providers/antigravity/<id>/config/skills`, not `~/.gemini/config/skills`. | Link that folder to `~/.gemini/config/skills`, or copy the skills into both. |
| Conflicting rules | Long rule lists, bans and few-shot examples make Neon spend thinking resolving them, and it can follow an old rule over your current request ([Philipp Schmid, Google DeepMind](https://x.com/_philschmid/status/2125579472594223340), November 25, 2026). | Keep `GEMINI.md` to one screen. Put task rules in skills as short judgment cues, and say that your request wins. |
| Headless runs that hang | `agy -p` sometimes never returns ([antigravity-cli #594](https://github.com/google-antigravity/antigravity-cli/issues/594), reported on earlier Gemini models). | Always pass `--print-timeout 900s`. |
| "Thinking level is unsupported: XHIGH" | Older Antigravity builds reject `gemini-4-neon-xhigh` ([forum](https://discuss.ai.google.dev/t/gemini-4-neon-and-orchestrator-neon-are-now-available-in-google-antigravity/202301)). | Update, then sign out and back in. |
| Model names | `gemini-4-neon-high`, `-xhigh`, `-medium`, `-low`. | `-high` is the best value for design and code. Use `-xhigh` for hard reasoning. |

## Where Neon is strong

Measured against Claude Opus 5.5 on the same prompts (see
[EVIDENCE.md](EVIDENCE.md)):

- Clean layouts with no overflow, no dashes and correct tap targets on a
  landing page, where Opus overflowed sideways at 390px.
- Rich illustrated scenes in code video.
- Concrete, model-aware image prompts (it plans around hands, bee counts and
  title space when the skill asks it to).

The skills keep those strengths and fix the losses.
