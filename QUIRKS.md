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
| Skills | Neon names the skill it loaded under its answer ("Skills: neon-design"). If none shows, it didn't use one. | Name the skill in your request ("use neon-video"). Keep each skill's description specific about when to use it. |
| Skill upload limits | A skill takes at most 10 files and no zip archives. | One `SKILL.md` per skill is enough. Put long references in one extra file. |

## In the Antigravity CLI (`agy`)

| Quirk | What you see | Workaround |
| --- | --- | --- |
| Prompt flag | `-p "text" --model x` treats `--model` as the prompt. | Attach it: `-p="your prompt"`, or put `-p` last. |
| Headless file writes denied | Running with `-p`, Neon's attempts to write files fail with permission errors. | Run in a throwaway folder with `--sandbox --dangerously-skip-permissions --add-dir "$PWD"`. Never use those flags in a folder that holds anything you care about. |
| Writes files instead of answering | Asked to reply with a code block, Neon writes `index.html` and replies with a summary. | Ask for the file by name ("save it as page.html") and read the file. |
| Global rules leak in | `agy` reads `~/.gemini/GEMINI.md` and `AGENTS.md` and every skill in `~/.gemini/config/skills/` on each run, including stale ones. | Keep those files short and current. Remove skills you no longer use. |
| T3 Code skills | T3 Code's Antigravity provider loads skills from its own folder, `~/.t3/userdata/providers/antigravity/<id>/config/skills`, not `~/.gemini/config/skills`. | Link that folder to `~/.gemini/config/skills`, or copy the skills into both. |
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
