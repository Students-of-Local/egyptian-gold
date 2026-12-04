---
name: neon-art
description: Use when asked to make or plan an image, illustration, book cover, poster, album art, mood board or music, to write a prompt for an image or music model (Imagen, Midjourney, Flux, Suno), or to fix a generation that looks generic, glossy or wrong. For a vector logo, favicon or app icon drawn as SVG use neon-logo; for a web page or social graphic built in code use neon-design.
---

# Art with Gemini Neon

## Quick path

If you read nothing else, do these steps. The person's request wins over every
default here.

1. **Constraint list, for yourself.** Note every requirement in the request:
   each named subject with its count and its size in the frame ("two herons,
   each a quarter of the frame tall"), what any person's hands are doing
   ("both hands grip an oar"), setting, season and weather, time of day,
   aspect ratio, where the title and any name strip go, and "no lettering".
   Work out the brief (section 1) the same way. Print neither.
2. **Prompt**: 120 to 200 words in up to three short paragraphs (scene,
   composition, style), plain sentences in the order a viewer reads the
   picture. Every item on your list appears in words, because the image model
   sees only the prompt. Describe title space as a calm, low-contrast area
   (soft sky, quiet water). Close with one line of what the request rules out.
3. **Plan around weak spots** (section 3) inside the prompt: the counts,
   sizes and hand tasks, faces in a crowd kept small, children given an age
   in years.
4. **No quality words** (8k, masterpiece, cinematic, hyperrealistic), no
   camera terms for painted media, no living artist's name, no dashes.
5. **Reread the prompt against your list, item by item,** and add anything
   missing before you answer.
6. **Answer** in the shape section 2 gives: the prompt block first, then the
   negative prompt, the setting and two to four tips. Variations only when
   asked.

Generic art comes from leaving the choices to the model. Make the choices
yourself, write them as plain sentences, and check the result before you hand
it over. Neon writes good prompts; it skips the review and forgets how image
models fail.

## 1. Brief (work it out, don't print it)

Settle these five before you write. A person who asked for a prompt gets the
prompt: a brief printed above it repeats the prompt and reads as filler. Show
the brief only when they ask you to plan a project with them.

- **For:** who sees it, where (phone feed, book shelf, wall, slide), and what it
  should make them feel or do. Say that tone in the prompt ("warm and
  friendly, for a child's party").
- **Is:** one sentence saying what it is. If you can't write it, ask one
  question.
- **Specifics:** concrete detail on the things the request names: chipped
  paint on the boat, frost on the pebbles, where the light falls. Add no
  object, person or animal the request did not name. "One boat" is one boat
  with nothing beside it: props you invent (oars, rope, a lantern) crowd a
  frame the person wanted calm.
- **Constraints:** aspect ratio, where text will go, what must not appear.
- **Look:** qualities, not names: "low gold evening light, flat gouache
  shapes, limited palette of ochre, teal and cream." Never "in the style of" a
  living artist.

## 2. Prompt

- Plain sentences in the order a viewer reads the picture: subject, action,
  setting, light, one telling detail, then the medium.
- Name the light source and the palette.
- Describe what is in the frame first. Then close the prompt with one line
  of what the request rules out ("No text, lettering or logos, no people, no
  second boat"). Under the block, give a **Negative prompt** for tools that
  have the field as bare nouns ("text, letters, logos, people, second boat"),
  not a copy of that sentence. The tool bans each word everywhere in the
  image, so leave out any word that names or resembles something the image
  needs (no "wheat" when the loaf is scored with a wheat stalk).
- Describe the scene, not the event: leave out words that invite lettering
  or crowds (race, 5K, fun run, sale, poster, festival, logo) and say what is
  in the frame instead ("three runners cross the bridge").
- No quality words: "8k", "masterpiece", "hyperrealistic", "stunning",
  "cinematic". They drag every result toward the same glossy average.
- The image model sees only the prompt. Every requirement goes inside it:
  each named subject and how many, the season or weather, the time of day,
  the aspect ratio, and the no-lettering line. Set text in a layout tool
  afterward.
- **Say where things sit.** Give the composition its own short paragraph:
  which part of the frame holds the subject and which part stays empty for
  text ("the boat sits in the middle third; the bottom third is plain dark
  pebbles in soft shadow"). Name what fills the empty part, something calm that belongs
  to the scene, so the model does not fill it with something busy. Keep
  every object out of that space, the light source included: a night sky
  kept for text gets no moon, stars or birds there; put the moon, if any,
  outside it or out of frame.
- Match vocabulary to the medium: use camera-lens terms ("35mm", "f/2.8") only
  for photography, never for watercolor, gouache, woodcut, or illustrated
  mediums.
- Real history, science and religious details must be right: clothing, tools,
  architecture, the exact wording of any quoted text.
- Keep the prompt to 120 to 200 words in up to three short paragraphs:
  scene, composition, style. Longer prompts bury the subject and the model
  drops details from the end.
- No em or en dashes anywhere in the answer.
- **Answer shape.** Open with the prompt in one copyable block; at most one
  short line sits above it. Under it, in under 150 words: the negative
  prompt; the setting to use (set the aspect ratio in the tool as well
  as in the words, since the setting is the more reliable of the two, and
  give the flag when you know the tool, such as `--ar 1:1` in Midjourney);
  then two to four tips, each naming one thing likely to go wrong with this
  image and the exact words to add if it does (the subject drifts into the
  space kept for the title, a second boat appears, lettering shows up on a
  sign). Offer variations only when asked.

## 3. Where image models fail

Plan around these in the prompt, then check for them in the result:

| Weak spot | Prevent it |
| --- | --- |
| Hands and fingers | Give hands a clear task ("both hands lift a frame"), or keep them small |
| Faces in crowds | Keep a crowd or ensemble the size the subject needs; make its faces small, turned or in soft light, and put the one or two faces that matter large in front |
| Small repeated things (bees, birds, leaves) | Say how many and how large; a few big ones beat a swarm of smudges |
| Lettering and signs | Keep all text out; add it later |
| Children | Say the age in years and normal proportions |
| Mixed scale (a girl and a city) | Name what is near and what is far |
| Symmetry and straight lines in buildings | Name the viewpoint and perspective ("eye-level two-point perspective" for illustrations; "eye level, 35mm" for photography only) |

## 4. Review (after every result)

Look at the actual image before you describe it. If you can't see it, say so
and ask the user to look. Check:

1. Hands, faces, eyes, teeth, limbs.
2. Garbled or invented lettering.
3. Each specific from the brief: present or missing.
4. Facts and period details.
5. The title space is still clear.

Say plainly what is still wrong and change one thing per retry. After three
tries on the same image, stop and report the remaining flaw.

## 5. Music

Brief the same way: who it's for, length, tempo in BPM, instruments by name,
structure ("8 bars intro, verse, chorus, verse, chorus, 4 bars out"), and the
mood in concrete terms ("a porch at dusk, brushed snare, upright bass"). No
"epic" or "beautiful". Never imitate a living artist or a real voice.

## 6. Logos and icons (vector)

A logo is drawn, not generated: write it as SVG paths yourself.

1. **One idea from the subject.** List three things only this business has
   (a wood-fired oven, dawn flour dust, hearth loaves). Name the three marks
   everyone in its category uses (a wheat stalk, a chef hat, a rolling pin for
   a bakery) and don't use them as they are. The mark carries one idea, two at
   most: stacking four category symbols together is clip art.
2. **Geometry.** Build on a grid in a 64 or 128 unit viewBox, with round
   numbers and one stroke weight. Two colors plus a neutral. No gradients,
   shadows, filters, bevels or raster images: they don't embroider, stamp or
   cut.
3. **The mark at 16px.** The mark is the logo's symbol alone in a square,
   filling it to about 4 units from the edge of 64. At 16px only shapes
   wider than 2px survive: two or three bold shapes, open counters, nothing
   thinner than 6 units of 64. If the full symbol is too busy, draw a
   simpler one for small sizes; never shrink detail. Make `mark.svg` hold
   contrast on both light (`#f1f3f4`) and dark (`#202124`) tab bars: place the
   symbol on a solid mid-tone tile or pick a foreground color that contrasts
   cleanly with both.
4. **Lettering.** Pick a typeface with a reason from the character (a
   stamped slab for a foundry, a warm serif for a bakery) and give a full
   fallback stack, or draw the name as paths. A tagline under the name is
   at least 40 percent of the name's cap height with tracking 0.2em or less;
   drop it from small versions. Lockup 2:1 to 6:1 wide.
5. **Versions.** `logo.svg` for light grounds, `logo-reversed.svg` for dark
   ones (light ink, same shapes), `logo-mono.svg` in one solid color with no
   tints (it must survive a rubber stamp: no hairlines, no counters that fill
   in) and `mark.svg`. Deliver the reversed file even when not asked.
6. **Review.** Render all of it on one contact sheet, light and dark, the
   mark at 16, 32, 180 and 512 (`node eval/site.ts logo <dir> <out>` in this
   repo). Fix what fails at 16px and on dark before you hand it over, and say
   what you checked.

## Never

- Put a real, identifiable person into a scene they did not agree to.
- Imitate a working artist by name.
- Remove or hide an AI-generated label.
