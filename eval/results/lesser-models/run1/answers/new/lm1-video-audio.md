# Plan: 30-second air source heat pump explainer (1920x1080)

**The one sentence:** A heat pump moves heat from cold outdoor air into the house, so it keeps warming the house on a freezing day.

## Beats

Six beats of 5 seconds each. The last beat holds for 2 seconds.

| Time | Headline (88px, title 120px) | Supporting line (36px) | Picture | Fact |
|---|---|---|---|---|
| 0.0 to 5.0 s | **Heat from cold air** (120px) | How an air source heat pump warms a house in winter | Outdoor unit beside a snowy house, a thermometer at freezing, heat arrows rising from the air | Outside air at freezing still holds heat |
| 5.0 to 10.0 s | **1. Outdoor coil absorbs heat** | Refrigerant boils far below freezing | Fan pulling air across a copper coil, refrigerant bubbling inside | Refrigerant boils at temperatures well below 0 °C, so it takes heat from cold air |
| 10.0 to 15.0 s | **2. Compressor squeezes the gas** | Squeezing makes it much hotter | Compressor box, pressure gauge needle climbing, gas turning red | Compression raises the gas temperature; this is the step that uses electricity |
| 15.0 to 20.0 s | **3. Indoor coil gives up heat** | Warms your home's water or air | Indoor unit or radiator, heat arrows spreading into rooms | Hot refrigerant releases its heat indoors |
| 20.0 to 25.0 s | **4. Cooled liquid goes back out** | Valve drops pressure, then the loop repeats | Loop diagram: outside coil, compressor, indoor coil, valve, back | An expansion valve lowers the pressure so the refrigerant can boil again outside |
| 25.0 to 30.0 s | **It moves heat, it doesn't make it** | Often 2 to 4 kWh of heat per kWh of electricity | Small power meter, warm house, held frame | Heat pumps often deliver 2 to 4 units of heat per unit of electricity, depending on conditions |

Every on-screen line is under 20 words per beat, and no text uses dashes or emoji.

## Narration script

Each line starts 0.3 s after its beat begins, at no more than 2.5 words per second.

| Beat | Starts (narration) | Text | Words | Ends |
|---|---|---|---|---|
| 1 | 0.3 s | Even on a freezing day, the air outside holds heat. | 10 | about 4.3 s |
| 2 | 5.3 s | Fan draws air over the coil. Refrigerant boils, absorbing heat. | 10 | about 9.3 s |
| 3 | 10.3 s | The compressor squeezes the gas, so it gets much hotter. | 10 | about 14.3 s |
| 4 | 15.3 s | Indoors, hot gas gives its heat to your home. | 9 | about 18.9 s |
| 5 | 20.3 s | Cooled liquid passes a valve, then returns outside. | 8 | about 23.5 s |
| 6 | 25.3 s | It moves heat rather than making it, so it saves power. | 9 | about 28.9 s |

## Sound effects

Four effects, one per moment on screen, kept under the voice.

| Lands at | Effect | Length | Where it lands |
|---|---|---|---|
| 4.8 s | Fan spin-up whir | about 1.2 s | Just before beat 2 starts |
| 10.0 s | Compressor thunk | about 0.6 s | Beat 3 entrance |
| 19.2 s | Water flowing through a pipe | about 1.0 s | Beat 4 settles, after its narration |
| 25.0 s | Soft chime | about 1.5 s | Beat 6 headline lands |

No music, to keep the budget at zero and the mix simple. If you want a bed later, add it as a CC0 track and replace the silent input.

## Free tools

- **Voice:** kokoro-js (Apache-2.0), local, no account. Use the `af_heart` voice.
- **Effects:** Freesound with the CC0 filter (free API key). Search `fan whirr`, `compressor thunk`, `water flow pipe`, `soft chime`, and check each clip's license before you download it.
- **Credits:** keep a credits file listing each effect's source and license. Say in the description that the narration is an AI voice.

## Build the audio

**1. Generate one clip per beat (Node):**

```js
import { KokoroTTS } from "kokoro-js";
const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });
const lines = [
  "Even on a freezing day, the air outside holds heat.",
  "Fan draws air over the coil. Refrigerant boils, absorbing heat.",
  "The compressor squeezes the gas, so it gets much hotter.",
  "Indoors, hot gas gives its heat to your home.",
  "Cooled liquid passes a valve, then returns outside.",
  "It moves heat rather than making it, so it saves power.",
];
for (let i = 0; i < lines.length; i++) {
  const audio = await tts.generate(lines[i], { voice: "af_heart" });
  await audio.save(`beat${i + 1}.wav`);
}
```

Run `ffprobe` on each clip. If a clip runs past its quiet window, shorten the line. Do not speed up the voice.

**2. Place each clip on the timeline and join them into a 30-second voice track:**

```sh
ffmpeg -i beat1.wav -af "adelay=300:all=1" -ac 2 -ar 48000 v1.wav
ffmpeg -i beat2.wav -af "adelay=5300:all=1" -ac 2 -ar 48000 v2.wav
ffmpeg -i beat3.wav -af "adelay=10300:all=1" -ac 2 -ar 48000 v3.wav
ffmpeg -i beat4.wav -af "adelay=15300:all=1" -ac 2 -ar 48000 v4.wav
ffmpeg -i beat5.wav -af "adelay=20300:all=1" -ac 2 -ar 48000 v5.wav
ffmpeg -i beat6.wav -af "adelay=25300:all=1" -ac 2 -ar 48000 v6.wav
ffmpeg -i v1.wav -i v2.wav -i v3.wav -i v4.wav -i v5.wav -i v6.wav \
  -filter_complex "amix=inputs=6:duration=longest:normalize=0" -t 30 voice.wav
```

**3. Mix voice and effects, duck the silent bed, and normalize to -14 LUFS:**

```sh
ffmpeg -i voice.wav -f lavfi -t 30 -i anullsrc=r=48000:cl=stereo -i fan.wav -i thunk.wav -i water.wav -i chime.wav -filter_complex "\
[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[vo][key];\
[1:a]aformat=sample_rates=48000:channel_layouts=stereo[bed];\
[bed][key]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=300[ducked];\
[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-8dB,adelay=4800:all=1[sfx1];\
[3:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-10dB,adelay=10000:all=1[sfx2];\
[4:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-10dB,adelay=19200:all=1[sfx3];\
[5:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-10dB,adelay=25000:all=1[sfx4];\
[vo][ducked][sfx1][sfx2][sfx3][sfx4]amix=inputs=6:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[mix]" \
  -map "[mix]" mix.wav
```

**4. Put the mix on the finished video:**

```sh
ffmpeg -i video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest final.mp4
```

**5. Confirm the loudness:** `ffmpeg -i mix.wav -af ebur128 -f null -` should report about -14 LUFS integrated.

## Checks

I wrote this plan by reading it, so I have not rendered or listened to anything. I checked the word counts, the narration windows (each line ends at least 0.5 s before the next beat), the on-screen word counts, and the line-visibility times by hand. Before you build, confirm the Freesound clips exist and fit their slots, and listen to the first render to check the voice pacing.

Choices I made that you can change: six 5-second beats, no music, the `af_heart` voice, and effects placed on the picture entrances.
