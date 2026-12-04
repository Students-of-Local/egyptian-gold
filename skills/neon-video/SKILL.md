---
name: neon-video
description: Use when asked to make or plan a video, animation, animated explainer, motion graphic, lyric video, title sequence or slideshow in code (HTML, Canvas, SVG, CSS, GSAP, Remotion, fframes, FFmpeg), to add narration, a voiceover, music or sound effects to a video, or to plan a generated video with Veo or another video model, even a 10-second one. For a still image use neon-art; for a web page use neon-design.
---

# Video with Gemini Neon

The person's request (length, dimensions, tool, format) wins over every default
here. Viewers watch once on a phone and scrub or pause frames: every frame must
read clearly at speed and while paused.

## Core workflow

1. **Route cleanly.** Generated video prompts (Veo, Sora, Kling) follow section
   3. Code-built videos default to one self-contained HTML file at `1920x1080`,
   30 fps, 20 seconds, driven by one pure `render(t)` clock seekable with `?t=`.
   Use Remotion or fframes only when the project or request calls for them.
2. **Plan beats before code.** Define one takeaway sentence and 4 to 5 beats by
   default for a 20-second explainer (up to 6 on longer runtimes, each held at
   least `max(3, words / 3 + 1)` seconds): opening title beat, each conceptual
   step in exact order, and a closing payoff frame held for at least 2 seconds
   with the key numbers visible. When asked for the HTML file only, keep the
   plan silent.
3. **Hold one unified legibility standard (1920x1080):**
   - Title headline: `>= 110px`
   - Beat caption (one clear 6 to 14 word sentence in a dedicated bottom band
     with `>= 4.5:1` contrast): `>= 52px`, at most 20 words in the caption band
     (short scene labels, axis units, and state readouts counted separately)
   - Scene labels, data readouts, and axis titles: `>= 38px`
   - Minimum text anywhere on screen: `>= 34px` (scale by `0.67` at `1280x720`;
     keep full sizes at `1080x1920` vertical)
   - Safe margin: `96px` clear on all four edges; zero em/en dashes or emoji.
4. **Keep one continuous, collision-free stage.** Fill the whole stage with one
   cohesive visual world (no split slide-deck boxes or floating cards colliding
   with the diagram). Keep the main mechanism or chart spanning at least half
   the stage, hide scene labels during the opening title card, and verify no
   label, readout, or moving part ever overlaps another label or the caption
   band at any instant `t`.
5. **Make mechanisms and charts true to physics and math.**
   - **Mechanisms / processes:** draw recognizable shapes (not generic blobs),
     animate invisible flows (heat, fluid, current, signal) with directional
     arrows or particles, show live state changes cleanly (`OPEN`/`CLOSED`,
     temperature, pressure, phase) matching the caption for the entire beat, and
     hold key moments for at least 1 second.
   - **Charts / math:** plot curves along their true mathematical path from
     start to finish (never draw a straight placeholder where data curves),
     compute `t = 0` values accurately (no off-by-one or negative glitch at year
     0), label BOTH axes with titles and units, and hold exact waypoint and end
     totals clearly on the final frame.
6. **Verify `render(t)` across key frames.** Sample `t = 0`, beat starts,
   midpoints, transitions (every 0.25s so no frame goes blank), and the final
   held frame. Confirm zero console errors, zero text overlap, accurate numbers,
   and clean seekability via `?t=`.

## 1. Motion and deterministic clock

- Entrances: 400 to 700 ms ease-out (`cubic-bezier(.2,.8,.2,1)`); exits: 250 to
  400 ms ease-in. Use linear motion only for continuous progress bars or steady
  flow loops.
- Drive every animated position, opacity, and readout strictly from `render(t)`
  in seconds (`0 <= t <= duration`), pausing `requestAnimationFrame` when `?t=`
  is present so frame-by-frame inspection is deterministic.
- Never show an empty frame: overlap beat transitions or keep the persistent
  stage anchored while elements transition.

## 2. Audio (narration, SFX, music)

When narration or sound is requested, see [`audio.md`](audio.md) for local TTS
(`kokoro-js`), CC0 sound effects, padding voice to full video length so trailing
effects survive, and `-14 LUFS` FFmpeg mixing. Never clone a voice without
explicit written consent.

## 3. Generated video prompts (Veo, Sora, Kling)

Write one shot per prompt (4 to 8 seconds) with subject, action, camera
movement, lighting, sound cue, and aspect ratio. Keep one primary camera move
per shot, specify exact physical motion rather than vague buzzwords, and avoid
asking video models to render legible fine text.

*Single-source-of-truth structure and deterministic verification patterns adapted
from [mattpocock/skills](https://github.com/mattpocock/skills)
(`writing-for-agents` @ `5da0a4333732`, MIT) and
[t3dotgg/tstack](https://github.com/t3dotgg/tstack) (`full-send` @
`680a65b15182`, MIT).*
