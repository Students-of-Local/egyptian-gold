---
name: neon-video
description: Use when asked to make or plan a video, animation, animated explainer, motion graphic, lyric video, title sequence or slideshow in code (HTML, Canvas, SVG, CSS, GSAP, Remotion, fframes, FFmpeg), to add narration, a voiceover, music or sound effects to a video, or to plan a generated video with Veo or another video model, even a 10-second one. For a still image use neon-art; for a web page use neon-design.
---

# Video with Gemini Neon

## Quick path

If you read nothing else, do these seven steps. The person's request (length,
size, tool, format) wins over every default here.

1. **Route.** A generated video (Veo, Sora, Kling) goes to section 5. Anything
   else is built in code: one HTML file at 1920 by 1080, 30 fps, 20 seconds,
   unless the request says otherwise.
2. **Plan first, in the answer.** One sentence on what the viewer knows at the
   end, then a beat table: time range, headline, at most one supporting line,
   the picture, one true fact. Each beat at least 3 seconds; a 20 second video
   has at most 6 beats.
3. **Text sizes.** Headline 88px or more, every other word 28px or more, at
   most 20 words on screen at once, each line visible for words / 3 + 1
   seconds, 96px clear at every edge. No dashes or emoji on screen.
4. **Motion.** Entrances 400 to 700 ms ease-out, never an empty frame, each
   beat holds still for 1 second before it changes, the last beat for 2.
5. **Sound, when asked or when the video has a narrator.** Write the narration
   per beat at 2.5 words per second of the beat, make the voice with
   kokoro-js (free, local), take effects from Freesound's CC0 clips, and mix
   with the section 7 command to -14 LUFS. Never clone a voice without its
   owner's written consent.
6. **Build** on one clock, `render(t)`, seekable with `?t=` (section 4). Use
   fframes or Remotion only when section 4's route table says so.
7. **Check** every number on screen against its definition, then the sizes
   and timings above; say which checks you ran and which you only read for.

Neon builds handsome scenes and then fills them with small text nobody can read
while it moves. A video is read once, at the speed it plays, often on a phone.
Every rule below serves that reader.

## 1. Plan before code

When the person asks for something different (a length, a format, a tool), the
request wins over every default here. For a video built in code, write the plan
first and show it in your answer:

1. **One sentence:** what the viewer knows or feels at the end.
2. **Beats:** one idea per beat, each at least 3 seconds (a 20-second video
   has at most 6). Cover every step the topic needs and open with a short title
   beat. Group steps only when there are more than fit.
3. **Per beat:** time range, the one headline, at most one supporting line, the
   visual that carries the idea, and how it enters.
4. **Real facts, not a poster.** Each beat teaches one specific, true thing:
   the name of the step, the count, the deadline (a bill goes in the hopper; a
   committee marks it up; the President has 10 days; an override takes two
   thirds of each chamber). Check each number against its definition before
   you put it on screen: a majority is more than half, so 218 of 435 House
   seats and 51 of 100 senators.

## 2. Legibility rules (1920 by 1080)

These are the numbers that decide whether the video works. Neon breaks them
when left alone.

| Element | Minimum |
| --- | --- |
| Headline | 88px (title beat 120px) |
| Supporting line, labels, numbers in a diagram | 36px |
| Anything at all on screen | 28px |
| Words on screen at one time | 20 |
| Time a line stays fully visible | words / 3 + 1 seconds |

- Scale the numbers with the canvas: at 1080 by 1920 (vertical) use the same
  pixel sizes; at 1280 by 720 multiply by 0.67.
- No paragraphs, no card with a title plus a description plus a tag. One line
  of text beside a picture beats three cards.
- Text sits on a flat area with 4.5:1 contrast, never on top of moving shapes.
- Keep 96px clear at every edge. Players and phones crop.
- Fill the stage as one continuous visual world, not a static slide deck. Keep a
  persistent environment where objects transform, travel, or assemble across
  beats instead of swapping isolated cards in empty space. The picture that
  carries each beat spans at least half the stage's width or height, drawn with
  recognizable, domain-accurate geometry (Y-shaped antibodies, a dome with
  columns, a document with a seal), never generic blobs or gray placeholder
  lines.
- No em or en dashes and no emoji in on-screen text.
- A progress bar or step tracker is fine if its labels are 28px or larger;
  otherwise use numbers only, or leave it out.

## 3. Motion rules

- Entrances 400 to 700 ms with ease-out (`cubic-bezier(.2,.8,.2,1)`); exits
  250 to 400 ms with ease-in. Never linear, except for a progress bar.
- No empty frames. Overlap each transition: the next beat starts entering
  before the last one has fully left, or the background and frame stay put
  while only the content changes. Sample every 0.25 s across each transition
  and confirm text or a picture is always on screen.
- Stagger items in a group by 80 to 150 ms. Move text and UI entrances 24 to
  60px, not across the screen (subject objects in the scene may travel across
  the stage when the explanation calls for it).
- Only one thing moves while the viewer reads. Idle loops (floating, pulsing,
  particles) stop or slow to near zero during reading time.
- Each beat ends on a still frame held at least 1 second before the next
  transition. The last beat holds 2 seconds.
- Animate meaning: a vote counter fills, a document moves from one desk to the
  next, a stamp lands. Decoration that moves teaches nothing.

## 4. Build: one clock, seekable

Drive the whole video from one time value so it plays the same every time and
can be rendered frame by frame:

```js
const DUR = 20;                       // seconds
let t0 = performance.now();
function render(t) { /* set every element's style from t alone */ }
function frame(now) { const t = Math.min((now - t0) / 1000, DUR); render(t); if (t < DUR) requestAnimationFrame(frame); }
window.seek = (t) => { render(t); };  // lets a recorder capture any instant
const q = new URLSearchParams(location.search).get('t');
q ? render(+q) : requestAnimationFrame(frame);
```

- `render(t)` computes positions and opacity from `t` with small easing
  helpers. Avoid CSS animations and `setTimeout` chains: they drift and
  can't be seeked.
- Fix the stage at 1920 by 1080 and scale it to the window with one
  `transform: scale()` so every pixel size above stays true.
- One file, no network: inline SVG for art, system fonts or one embedded font.
- Remotion: same rules; use `useCurrentFrame()` and `interpolate()` with
  `extrapolateRight: 'clamp'`, `fps` 30, sizes in the table above.
- FFmpeg captions: `fontsize` 48 or more at 1080p, `borderw=3`, bottom margin 96.

**Pick the route.** Every route follows the same legibility and motion rules.

| Route | Choose it when |
| --- | --- |
| One HTML file (default) | The person wants to watch it in a browser now, or nothing can be installed. Record frames with a headless browser through `?t=`. |
| Remotion | The project is already React and Node. |
| fframes (Rust, MIT) | Rust is available and the video needs fast, repeatable renders, many variants (one per talk, per product), or its audio built into the project. |
| FFmpeg alone | Captions or a slideshow over footage that already exists. |

fframes draws every frame as an SVG tree: implement its `Video` trait (`FPS`,
`WIDTH`, `HEIGHT`, `duration()`, `audio()` returning an `AudioMap`, and
`render_frame(frame, ctx)` returning `svgr!` markup). The commands, from the
fframes repository:

```sh
cargo install --locked cargo-fframes
cargo fframes new my-video --format landscape   # add --backend cpu on a machine with no GPU
cd my-video
cargo run --release -- frame 1s,50%,end   # PNGs in frames/ plus problems found in them
cargo run --release -- inspect            # missing media or fonts, clipped text, panics
cargo run --release -- audio analyze      # loudness (LUFS), peaks, silence per scene
cargo run --release -- render             # the final video, out.mp4
```

The first build downloads prebuilt Skia and ffmpeg on macOS and Linux; other
systems compile them from source, which can take 20 minutes. fframes also
ships an agent skill at fframes.studio; read it before installing, and install it only when the person asks.

## 5. Generated video (Veo and other models)

Open with the shot list itself; a generated-video plan needs no goal statement
or plan section. Write each shot once: the prompt block carries it, with no
second summary of the same shots.

1. A numbered shot list first: length, shot size and camera, one action,
   light, sound. Use only clip lengths the model offers and name them (Veo
   3.1 makes 4, 6 or 8 second clips; a shot that uses reference images,
   extension, 1080p or 4k must be 8 seconds), and make the shots add up to
   the length asked for. The story's central object (the thing hidden, sought or
   taken) is on screen in at least one shot.
2. For a historical, scientific or technical subject, add an accuracy table
   before the prompts: detail, choice, why (with the dated fact behind it, such
   as a law in force, the year a symbol came into use, the period's armor). Every
   choice in the table then appears in the prompts. Call something an
   anachronism only when you can name the date that makes it one, and give a
   year only when a source you opened states it; otherwise describe the
   period ("by about 1500") without a precise year. Keep what a primary
   source says apart from how historians read it ("the letter is dated 1520;
   most historians read it as"), and credit a claim only to a source you opened that
   makes it. Keep the table to details
   that appear on screen, four to six rows, and make no claims about other
   periods, places or people.
3. A continuity line for each recurring person, place and light ("a gray-haired
   man in a brown canvas jacket, left hand bandaged"), pasted word for word into
   every shot that shows them, never "same as above". Paste it as its own
   sentence and start the action in the next one ("A gray-haired man in a
   brown canvas jacket, left hand bandaged. He kneels by the door."), so the
   prompt still reads as plain English. Counts stay the same in every shot
   (one cart, three riders). If the tool takes
   reference images (Veo's Ingredients to Video), say to make one image of
   each recurring person and place first and attach it to every shot.
4. Vary shot size between cuts (wide, medium, close). One action per shot.
5. Describe what is in frame in plain sentences; no quality words ("cinematic",
   "8k", "epic"). Name the light source and the palette. Say what is there,
   not what isn't ("a dirt road and wooden carts", not "no cars"); the one
   exception is a "no text or lettering" line. Keep each prompt to 60 to 110
   words.
6. No text inside generated video. Add titles in an edit.
7. Put each shot's prompt in its own code block so it copies cleanly. The
   prompts carry the detail; keep table cells under 15 words and the whole
   answer under 1,400 words.
8. End with what to check in each take (hands, faces, continuity,
   anachronisms, stray lettering), and say plainly that you have not seen the
   results until the user shares them. Check the length and table rules
   yourself; the answer does not mention them.

## 6. Check before you return it

If you can run code, render frames at the start, middle and end of each beat
(`?t=` makes this exact) and look at them. If you can't, read your own source
for these:

1. Search the file for `font-size`: no value under 28px on the 1920 stage.
2. Count the words visible in each beat: 20 or fewer.
3. Every line stays fully visible for words / 3 + 1 seconds.
4. No em dash (U+2014), en dash (U+2013) or emoji in visible text.
5. The video plays from `t = 0` to the end with no console errors and ends on a
   held frame.
6. Every fact on screen is right (dates, counts, names, the order of steps) and
   avoids sweeping overgeneralizations when a mechanism has variants. Step
   numbers run strictly in sequence (1, 2, 3, ...) with every required step
   appearing exactly once, none repeated or skipped, and every symbol renders as
   written: "2/3" shows as 2/3, not as a percent sign or a box.

For a video in code, say in your answer which checks you ran and which you
could only read for.

## 7. Narration and sound effects (free sources)

When the person asks for a narrator, a voiceover or sound, plan it with the
beats and show it in the plan.

**Script.** Write the narration beat by beat, at most 2.5 words per second of
the beat (a 5 second beat holds 12 words). The narrator says the idea in a
full sentence; the screen shows its keyword, not the same sentence. Start each
line about 0.3 seconds after its picture enters and leave 0.5 seconds of quiet
before the next beat. Make one clip per beat, measure it (`ffprobe`), and
stretch the beat to fit the clip; never speed up the voice.

**Voice, free.** Check each model's license before commercial use.

| Source | Use it for |
| --- | --- |
| kokoro-js (Apache-2.0, default) | Local, no account, Node or browser. `KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {dtype: "q8", device: "cpu"})`, then `generate(text, {voice: "af_heart"})` and `.save("beat1.wav")`. |
| Puter.js `puter.ai.txt2speech` | ElevenLabs or OpenAI voices in a web page, paid by each user's own Puter account, free to you and with no API key. Browser only, from `https://js.puter.com/v2/`; 3,000 characters per call. |
| Hugging Face Spaces via `@gradio/client` | ResembleAI/chatterbox `/generate_tts_audio` (MIT), nari-labs/Dia-1.6B `/generate_audio` for two speakers (Apache-2.0). Run `view_api()` first: Spaces rename endpoints and sleep. |
| Voice cloning | mrfakename/E2-F5-TTS `/predict` (weights CC-BY-NC-4.0, non-commercial), only with consent (below). |
| Piper (GPL-3.0), edge-tts | Piper runs locally. edge-tts calls Microsoft's online service; name that terms risk if you suggest it. |

**Sound effects, free.** Freesound clips filtered to CC0 (free API key:
`/apiv2/search/?query=whoosh&filter=license:"Creative Commons 0"`) are safe
for any use. Generated effects: the declare-lab/TangoFlux Space `/predict`
(prompt, steps, guidance, duration; non-commercial research only) and the
hkchengrex/MMAudio Space, which makes foley to match a clip with
`/video_to_audio` or from text with `/text_to_audio` (weights CC-BY-NC-4.0).
Use few effects, each tied to a moment on screen (a stamp lands, a door
shuts), with its time in the plan.

**Levels.** Online video: -14 LUFS integrated, true peak -1.5 dBTP (podcast
audio: -16 LUFS). Music sits about 18 dB under the voice and ducks further
while the narrator speaks; effects peak below the voice. One command mixes,
ducks, places effects (`adelay` in ms) and normalizes:

```sh
ffmpeg -i voice.wav -i music.wav -i whoosh.wav -i click.wav -filter_complex "\
[0:a]aformat=sample_rates=48000:channel_layouts=stereo,apad=whole_dur=30,asplit=2[vo][key];\
[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-18dB[bed];\
[bed][key]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=300[ducked];\
[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-8dB,adelay=4200:all=1[sfx1];\
[3:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-10dB,adelay=9000:all=1[sfx2];\
[vo][ducked][sfx1][sfx2]amix=inputs=4:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[mix]" \
  -map "[mix]" mix.wav
ffmpeg -i video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -af apad -shortest final.mp4
```

Set `whole_dur=30` to the video's length in seconds, so effects and the last beat's hold after the final line are kept; `apad` in the second command keeps the picture from being trimmed. Join the per-beat voice clips into `voice.wav` first (each padded to its
beat's start with `adelay`, or with the `concat` demuxer). With no music,
replace `-i music.wav` with `-f lavfi -t 1 -i anullsrc=r=48000:cl=stereo` and
keep the rest.

**Consent and labels.** Clone only the person's own voice or a voice whose
owner gave written consent; never a public figure. Say in the credits or
description that the narration is an AI voice, and keep a credits file with
each clip's source and license. Code and API examples for every source are in
`audio.md` beside this file.
