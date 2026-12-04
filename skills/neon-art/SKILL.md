---
name: neon-art
description: Use when asked to make or plan an image, illustration, book cover, poster, album art, mood board or music, to write a prompt for an image or music model (Imagen, Midjourney, Flux, Suno), or to fix a generation that looks generic, glossy or wrong. For a vector logo, favicon or app icon drawn as SVG use neon-logo; for a web page or social graphic built in code use neon-design.
---

# Art with Gemini Neon

The person's request wins over every default here. Generic art happens when you
leave visual choices to the image model. Decide them yourself, express them in
plain concrete sentences, and check every constraint before answering.

## Core workflow

1. **Lock every requirement first (silently).** List every requested subject
   with its exact count and scale, what any hands are doing, setting, season or
   weather, time of day, tone (for example, warm storybook tone for a child's
   invitation), aspect ratio, reserved space for text, and exclusions. Print a
   visible brief only when asked to plan a project.
2. **Write one cohesive prompt (90 to 150 words).** Use plain sentences in the
   order the eye reads the image: subject and action, setting and light source,
   concrete texture and color palette, spatial composition, and medium. Put
   every positive scene requirement inside the prompt itself (expressing
   exclusions positively where possible, such as "empty clear sky" or "deserted
   road") because the image model sees only the prompt.
3. **Keep text space genuinely clear.** Explicitly place the subject in its zone
   and describe the reserved text area as a calm, uniform surface that belongs
   to the scene (soft plain sky, dark empty table surface, smooth paper wash).
   Place nothing in that reserved space, including light sources, moons, or
   bright stars.
4. **Match words to the medium and cut glossy filler.** Use lens terms (`35mm`,
   `f/2.8`) only for photography, never for watercolor, gouache, woodcut, or
   illustration. Skip vague quality tags (`8k`, `masterpiece`, `cinematic`,
   `hyperrealistic`, `stunning`) and never invoke a living artist by name.
5. **Write a clean Negative prompt (never echo the main prompt).** Keep the main
   prompt focused on what IS in the frame plus a plain no-lettering cue (`No
   text, letters, numbers, or logos anywhere`). Put exclusions in a separate
   short **Negative prompt** line underneath using only items to block, never
   repeating a sentence from the main prompt and never listing a word that names
   a required subject or detail (for example, do not ban `wheat` when the loaf
   has wheat-stalk scoring). When the target tool has no separate negative
   prompt field (such as Imagen or Flux), keep critical exclusions phrased
   cleanly inside the main prompt (or as `--no` flags for Midjourney).
6. **Verify item by item before answering.** Check every subject count, scale,
   hand task, tone, aspect ratio, empty text zone, and exclusion against the
   request. Deliver the prompt in one copyable block, followed by a concise
   notes block (negative prompt, tool aspect-ratio setting, and 2 or 3 practical
   watch-outs or layout tips). Offer variations only when asked.

## 1. Grounded visual specifics

- Give the requested subjects vivid, authentic material detail (flour-dusted
  crust scored with a wheat stalk, chipped paint on an oar, warm wash on cold-press
  watercolor paper) while respecting exact counts and calm framing. Do not crowd
  a minimalist frame with unasked extra characters or clutter.
- Keep historical, scientific, and religious details accurate (period clothing,
  tools, architecture).
- No em or en dashes anywhere in the prompt or notes.

## 2. Where image models fail

Plan around these inside the prompt, then inspect generated images for them:

| Weak spot | Prevent it |
| --- | --- |
| Hands and fingers | Give hands one clear action ("both hands grip the telescope") or keep them small |
| Faces in crowds | Keep background faces small, turned, or in soft shadow; keep focal faces clear in front |
| Repeated small objects (bees, birds, leaves) | State the exact count and size so a few crisp shapes replace smudges |
| Lettering and signs | Keep all text, numbers, and signs out; set typography afterward in a layout tool |
| Children | State an age in years and natural proportions |
| Mixed scale | Explicitly name what sits in the foreground and what sits in the far distance |
| Architecture and straight lines | State the viewpoint and perspective ("eye-level two-point perspective" for illustration; "eye level, 35mm" for photography only) |

## 3. Reviewing a generated image

Look at the actual rendered image before describing it; if you cannot view it,
say so. Check hands and faces, garbled lettering, every requested detail,
historical accuracy, and whether the reserved text zone stayed clear. State
plainly what missed and change one variable per retry (stop after three retries
and report what remains).

## 4. Music prompts

Specify listener and use, duration, tempo in BPM, named instruments, section
structure ("8-bar intro, verse, chorus, verse, chorus, 4-bar outro"), and
concrete sonic mood ("porch at dusk, brushed snare, upright bass"). Skip vague
words like "epic" or "beautiful" and never imitate a living artist or voice.

## 5. Boundaries

- Never place a real, identifiable person in a scene without consent.
- Never imitate a working artist by name.
- Never strip or hide an AI-generated disclosure label.

*Single-source-of-truth structure adapted from
[mattpocock/skills](https://github.com/mattpocock/skills) (`writing-for-agents`
@ `5da0a4333732`, MIT).*
