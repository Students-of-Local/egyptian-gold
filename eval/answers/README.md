# The judged answers

Every answer behind the 120 verdicts in [`../results/fresh-verdicts.json`](../results/fresh-verdicts.json) and the 12 held-out Set K verdicts in [`../results/site-verdicts.json`](../results/site-verdicts.json), exactly as the judges saw it. Read any pair and decide for yourself, or judge them again.

## Chat: 12 prompts, two samples from each model

| Folder | What it holds |
| --- | --- |
| `chat/neon-1/`, `chat/neon-2/` | Gemini 4 Neon with the skills, two independent runs |
| `chat/opus-1/`, `chat/opus-2/` | Claude Opus 5.5 with web search and nothing else, two independent runs |

Each file is named for its prompt: `f1-tutor.md` answers `f1-tutor` in [`../chat/fresh.json`](../chat/fresh.json), which also holds the answer key the judges graded against. Sample 1 of each model was judged against sample 1 of the other, and sample 2 against sample 2. Prompts starting with `f` are the first held-out set; prompts starting with `g` are the second, run on the skills as shipped.

To judge them again on your own sign-in:

```sh
node eval/judge.ts eval/answers/chat/opus-1 eval/answers/chat/neon-1 eval/chat/fresh.json
```

## Pages, videos and art: 6 prompts, one run from each model

| File | What it is |
| --- | --- |
| `craft/<id>/neon.html`, `opus.html` | The page or code video each model built. Open it in a browser. |
| `craft/<id>/neon-judged.jpg`, `opus-judged.jpg` | A JPEG copy of the image the judges saw: the page at 1280px and 390px side by side, or six frames of the video |
| `craft/<id>/neon.md`, `opus.md` | For art, the image prompt each model wrote |

The prompts are in [`../prompts/`](../prompts/), under the same ids.

No answer was edited after the judges saw it. [`SHA256SUMS`](SHA256SUMS) locks every file, and the tests fail if one changes; `shasum -a 256 -c SHA256SUMS` in this folder checks them by hand.

## Sites, link previews and logos: 3 held-out prompts (Set K)

| File | What it is |
| --- | --- |
| `site/<id>/neon/`, `site/<id>/opus/` | The HTML, SVG, preview animation and `_headers` files each model delivered |
| `site/<id>/neon-judged.jpg`, `opus-judged.jpg` | A JPEG copy of the contact sheet `eval/site.ts` rendered and the judges graded |

Each `site/<id>/neon/` folder holds the exact output from Gemini 4 Neon on the frozen `neon-design` and `neon-art` skills, and `site/<id>/opus/` holds bare Claude Opus 5.5. Re-render and measure any folder with `node eval/site.ts site eval/answers/site/k1-site/neon out/` (or `logo` for `k3-logo`). Verdicts are in [`../results/site-verdicts.json`](../results/site-verdicts.json): Gemini 4 Neon and Claude Opus 5.5 judged each pair blind in both orders with recorded seeds (random tiebreak on disagreement; none were needed). `final_winner` includes Neon's self-judgments; `opus_only_outcome` and `decisive_without_neon` give the non-self Opus-only results.

## Set M: 12 prompts, one run per arm

| File | What it is |
| --- | --- |
| `setm/<arm>/<id>.md` | The arm's answer to a text prompt, or to one of the two code tasks graded by hidden checks (`m11-fix`, `m12-build`) |
| `setm/<arm>/<id>.html` | The page (`m7-page`) or code video (`m8-video`) the arm built. Open it in a browser. |

An arm is a model, a harness and a skills version: `neon-pass1` is Gemini 4 Neon with the first pass of this release's skills, `neon-before` is Neon with the release before it, and `sonnet-plain` is Claude Sonnet 5.5 with no skill. [`../results/setm-verdicts.json`](../results/setm-verdicts.json) describes every arm and holds every verdict and hidden-check result. The prompts and keys are in [`../chat/setm.json`](../chat/setm.json), [`../eng/setm.json`](../eng/setm.json) and [`../prompts/`](../prompts/).

For a page or a video the judges read a set of JPEGs, not the HTML. They are not stored here. To build the same set from an answer:

```sh
node eval/check.ts page eval/answers/setm/opus/m7-page.html work/
python3 eval/judge-images.py page work/ out/m7-page
```

## Set N: 8 prompts, one run per arm

| File | What it is |
| --- | --- |
| `setn/<arm>/<id>.md` | The arm's answer to a text prompt: a fact-check, a code review and two image prompts |
| `setn/<arm>/<id>.html` | The page (`n5-page`, `n6-page`) or code video (`n7-video`, `n8-video`) the arm built. Open it in a browser. |

`neon-skills`, `sonnet-skills` and `hydrogen-skills` ran this release's skills; `neon-pass1` ran the first pass that Set M tested; the `plain` arms and `opus` ran no skill. [`../results/setn-verdicts.json`](../results/setn-verdicts.json) describes every arm, holds every verdict with the judge's reason, and lists the SHA-256 of each skill file the `skills` arms loaded. The prompts and keys are in [`../chat/setn.json`](../chat/setn.json), [`../eng/setn.json`](../eng/setn.json), [`../chat/setn-craft-keys.json`](../chat/setn-craft-keys.json) and [`../prompts/`](../prompts/). The judge images are rebuilt the same way as for Set M.
