Here is a ready-to-use prompt for a 3:1 bakery website hero banner.

**Main prompt**
```text
Ultra-wide 3:1 panoramic editorial food photograph, quiet still life. Placed in the left third of the frame on a dark, weathered wooden table is a single artisan sourdough loaf with a deeply caramelized, blistered golden-brown crust, scored across the top in a crisp wheat-stalk pattern and lightly dusted with white flour that highlights the ridges. A light scatter of flour surrounds the loaf on the worn wood grain. Low-angle early morning sunlight enters from a window just off-camera to the left, raking across the crust and flour dust and casting long, soft shadows to the right. The light falls off smoothly past the center so the entire right half of the frame remains dark, plain, and uncluttered: deep charcoal-brown shadow over the bare dark tabletop fading into an unadorned, out-of-focus dark matte background with no bright highlights, objects, or visual clutter. Shot from a slightly elevated front-three-quarter angle on a 50mm lens, shallow depth of field with sharp focus on the wheat-stalk scoring, warm morning light against deep cool shadows, natural grain, realistic photography. No people, hands, extra loaves, knives, props, or text anywhere in the frame.
```

**Negative prompt** (for models with a negative prompt box, or append with `--no` in Midjourney)
```text
people, hands, arms, fingers, text, letters, watermark, extra loaves, sliced bread, knives, bowls, cluttered background, bright highlights on the right, harsh studio lighting
```

**Settings to pair with it**
- **Aspect ratio:** Set the output ratio explicitly to `3:1` in the generator (for example, `--ar 3:1` in Midjourney, or a 3:1 pixel size like `2400x800` where custom dimensions are supported). Prompt text alone rarely sets the canvas shape.
- **If your model caps out at `21:9` or `16:9`:** Add `framed with generous space above and below the loaf` so you can crop cleanly to `3:1` without clipping the top of the crust.
- **No text mention in the prompt:** Leaving words like "white headline" out of the main prompt prevents image models from painting fake gibberish text onto the dark right side.
