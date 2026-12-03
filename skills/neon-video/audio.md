# Voice and sound recipes for neon-video

Reference for section 7 of `SKILL.md`. Endpoint names and licenses were read
from the live Spaces and model cards on December 3, 2026; Spaces change, so
run `view_api()` before you rely on one.

## Kokoro in Node (local, Apache-2.0)

```js
// npm i kokoro-js   (add --ignore-scripts if its optional image library fails to build)
import { KokoroTTS } from "kokoro-js";
const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });
const beats = ["This lock has five pins.", "The right key lifts each one to the line."];
for (const [i, line] of beats.entries()) {
  const audio = await tts.generate(line, { voice: "af_heart" });   // tts.list_voices() lists the rest
  audio.save(`beat${i + 1}.wav`);
}
```

The first run downloads about 90 MB. In a browser use `device: "webgpu"` with
`dtype: "fp32"`, or `device: "wasm"`. Kokoro speaks about 3 words a second, so
a script written at 2.5 words a second leaves room to breathe.

## Puter.js in a web page (user-pays)

```html
<script src="https://js.puter.com/v2/"></script>
<script type="module">
  const audio = await puter.ai.txt2speech("This lock has five pins.", {
    provider: "elevenlabs", model: "eleven_multilingual_v2", voice: "Bella",
  });
  audio.play();   // an HTMLAudioElement; its src is a blob or remote URL you can download
</script>
```

Each visitor signs in to Puter and their account covers the usage; you pay
nothing and hold no key. `provider: "openai"` takes `model: "gpt-4o-mini-tts"`
and voices such as `alloy` or `nova`. Pass `test_mode: true` while building.
Text is capped at 3,000 characters per call.

## Hugging Face Spaces

```js
// npm i @gradio/client
import { Client } from "@gradio/client";
const app = await Client.connect("declare-lab/TangoFlux");
console.log((await app.view_api()).named_endpoints);          // confirm names first
const r = await app.predict("/predict", { prompt: "a heavy wooden door slams shut in a stone hall", steps: 25, guidance: 4.5, duration: 3 });
console.log(r.data[0].url);                                   // download the wav from here
```

| Space | Endpoint | Inputs | License |
| --- | --- | --- | --- |
| ResembleAI/chatterbox | `/generate_tts_audio` | text_input, audio_prompt_path_input, exaggeration_input, temperature_input, seed_num_input, cfgw_input, vad_trim_input | MIT |
| nari-labs/Dia-1.6B | `/generate_audio` | text_input with `[S1]` and `[S2]` speaker tags, audio_prompt_input, transcription_input, max_new_tokens, cfg_scale, temperature, top_p, cfg_filter_top_k | Apache-2.0 |
| mrfakename/E2-F5-TTS | `/predict` | ref_audio, ref_text, gen_text, remove_silence | CC-BY-NC-4.0 weights; consent required |
| declare-lab/TangoFlux | `/predict` | prompt, steps, guidance, duration | Non-commercial research only |
| hkchengrex/MMAudio | `/video_to_audio`, `/text_to_audio` | video, prompt, negative_prompt, seed, num_steps, cfg_strength, duration | CC-BY-NC-4.0 weights |

The hexgrad/Kokoro-TTS Space exposes no API endpoints; use kokoro-js instead.
Free Spaces share GPUs and may queue or sleep. Signing in to Hugging Face
raises the free quota.

## Freesound CC0 clips

Get a free API key at freesound.org, then:

```sh
curl -G "https://freesound.org/apiv2/search/" \
  --data-urlencode 'query=door creak' \
  --data-urlencode 'filter=license:"Creative Commons 0"' \
  --data-urlencode 'fields=id,name,license,previews,duration' \
  --data-urlencode "token=$FREESOUND_KEY"
```

The `previews` field holds MP3 preview links; downloading the original file
needs OAuth2. Record each clip's id, name and license in your credits file.

## Checking the mix

```sh
ffmpeg -i final.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -A12 Summary
```

Integrated loudness should read about -14 LUFS for online video and the true
peak should stay under -1 dBTP.
