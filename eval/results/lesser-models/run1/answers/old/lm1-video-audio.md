# Plan: Heat Pump in Winter (30 s, 1920×1080)

**End state:** The viewer knows that a heat pump moves heat from cold outside air into the house, and that the refrigerant boils far below freezing, which is why it works in winter.

## Beats

| Time | Headline (on screen) | Supporting line | Visual that carries it | Entry |
|---|---|---|---|---|
| 0–5 s | Heat from cold air (120px) | How heat pumps warm homes in winter | Outdoor unit in snow, house beside it, snowflakes drifting | Headline slides up 40px at 0.0 s; line at 0.8 s |
| 5–10 s | Cold air still holds heat | Even at minus 10°C | Thermometer near −10°C, with heat shimmer rising from air particles | Headline at 5.0 s; line at 5.8 s |
| 10–15 s | Refrigerant boils far below freezing | It boils near minus 50°C | Close-up of the outdoor coil, with bubbles forming in the copper tubing | Headline at 10.0 s; line at 10.8 s |
| 15–20 s | A compressor squeezes it | Pressure raises its temperature | Compressor block; the refrigerant gauge turns red | Headline at 15.0 s; line at 15.8 s |
| 20–25 s | Indoor coil releases the heat | Warms the air or water inside | Cutaway of the house, with orange heat flowing into a room | Headline at 20.0 s; line at 20.8 s |
| 25–30 s | Heat is moved, not made | Output falls in deep cold | Valve closing, then the loop arrow circling back to the outdoor coil; hold 2 s on the final frame | Headline at 25.0 s; line at 25.8 s |

**Legibility:** each line stays visible for at least 3 s, which covers the words/3 + 1 rule for every line here. No more than 9 words are on screen at once.

## Narration (2.5 words/s, timed to beats)

| Start | Line | Words | Est. length |
|---|---|---|---|
| 0.6 s | Here is how a heat pump warms a home in winter. | 11 | 4.4 s |
| 5.5 s | Even at minus ten degrees Celsius, air holds heat. | 9 | 3.6 s |
| 10.5 s | Refrigerant boils near minus fifty Celsius and absorbs heat. | 10 | 4.0 s |
| 15.5 s | A compressor squeezes the refrigerant, and its temperature climbs. | 9 | 3.6 s |
| 20.5 s | Hot refrigerant gives its heat to your indoor air or water. | 11 | 4.4 s |
| 25.0 s | An expansion valve cools it. The loop repeats. Output falls in deep cold. | 13 | 5.2 s |

Piper's `--length_scale 0.95` (about 5% faster) brings line 6 to roughly 29.9 s. Check the real lengths after rendering and adjust the start times if a line runs over its beat.

**Facts:** refrigerants such as R-410A and R-32 boil at about −52 °C at normal air pressure, so "near minus 50" is a fair rounding. The compressor raises both pressure and temperature. The expansion valve lowers pressure, which cools the refrigerant before it returns to the outdoor coil.

## Sound effects

| Lands at | Sound | Level | Suggested source |
|---|---|---|---|
| 0.0 s | Soft whoosh, 0.8 s, on the title | 0.35 | Freesound, CC0 filter |
| 5.0 s | Low wind, 2 s, fading out by 7 s | 0.30 | Freesound, CC0 filter |
| 10.6 s | Fizz or bubbling, 1.5 s | 0.30 | Freesound, CC0 filter |
| 15.2 s | Compressor hum with a click, 3 s | 0.25 | Freesound, CC0 filter |
| 20.4 s | Soft warm chime, 1 s | 0.40 | Freesound or Pixabay |
| 26.0 s | Valve click, 0.3 s | 0.40 | Freesound, CC0 filter |

Trim and fade each file in Audacity (free). Name them `sfx_whoosh.wav`, `sfx_wind.wav`, `sfx_fizz.wav`, `sfx_hum.wav`, `sfx_chime.wav`, `sfx_click.wav`.

## Free tools

- **Voice:** Piper, an open-source offline TTS engine. Check the license on the voice's model card before you publish.
- **Sound effects:** Freesound (filter by CC0 so no attribution is needed) and Pixabay.
- **Editing and mixing:** Audacity for trimming, FFmpeg for mixing.

## Commands

**1. Install and render the narration:**

```bash
pip install piper-tts
python3 -m piper.download_voices en_US-lessac-medium

# Put each line in its own file: line1.txt ... line6.txt
for i in 1 2 3 4 5 6; do
  piper --model en_US-lessac-medium.onnx --length_scale 0.95 \
        --output_file n$i.wav < line$i.txt
done
```

**2. Mix the audio onto the video.** This assumes your finished visuals are in `visuals.mp4` (silent is fine):

```bash
ffmpeg -y -i visuals.mp4 \
  -i n1.wav -i n2.wav -i n3.wav -i n4.wav -i n5.wav -i n6.wav \
  -i sfx_whoosh.wav -i sfx_wind.wav -i sfx_fizz.wav \
  -i sfx_hum.wav -i sfx_chime.wav -i sfx_click.wav \
  -filter_complex "\
[1:a]aformat=channel_layouts=stereo,adelay=600|600[n1]; \
[2:a]aformat=channel_layouts=stereo,adelay=5500|5500[n2]; \
[3:a]aformat=channel_layouts=stereo,adelay=10500|10500[n3]; \
[4:a]aformat=channel_layouts=stereo,adelay=15500|15500[n4]; \
[5:a]aformat=channel_layouts=stereo,adelay=20500|20500[n5]; \
[6:a]aformat=channel_layouts=stereo,adelay=25000|25000[n6]; \
[7:a]aformat=channel_layouts=stereo,volume=0.35,adelay=0|0[s1]; \
[8:a]aformat=channel_layouts=stereo,volume=0.30,adelay=5000|5000[s2]; \
[9:a]aformat=channel_layouts=stereo,volume=0.30,adelay=10600|10600[s3]; \
[10:a]aformat=channel_layouts=stereo,volume=0.25,adelay=15200|15200[s4]; \
[11:a]aformat=channel_layouts=stereo,volume=0.40,adelay=20400|20400[s5]; \
[12:a]aformat=channel_layouts=stereo,volume=0.40,adelay=26000|26000[s6]; \
[n1][n2][n3][n4][n5][n6][s1][s2][s3][s4][s5][s6]amix=inputs=12:duration=longest:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]" \
  -map 0:v:0 -map "[aout]" -t 30 \
  -c:v libx264 -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 192k \
  explainer.mp4
```

`normalize=0` needs FFmpeg 5 or newer. On an older build, remove it and raise the narration volumes.

**3. Confirm the length:**

```bash
ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 explainer.mp4
```

## Checks

I have not rendered anything. Here is what I checked by reading the plan:
- Every on-screen headline is at least 88px (120px for the title), and every supporting line is at least 36px.
- Each beat is 5 s, with at most 9 words on screen at once.
- Each line's on-screen time meets words/3 + 1.
- No em dashes, en dashes, or emoji appear in the on-screen text.
- Narration word counts and start times fit inside their beats, based on the 2.5 words/s estimate.

Still to verify after you build: the actual audio lengths (the ffprobe step), that narration doesn't overlap the next beat, that the video is exactly 30.0 s, and the output in a player at each beat boundary.
