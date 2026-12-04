Here is a ready-to-use prompt for your bakery website banner:

```text
Wide panoramic editorial food photography for a bakery website hero banner, 3:1 horizontal aspect ratio. Positioned on the left third of the frame is a single freshly baked artisan sourdough loaf with a golden-brown blistered crust scored in a crisp wheat-stalk pattern, resting on a dark rustic wooden table lightly dusted with white flour. Soft, low-angle early morning sunlight streams in from an off-camera window on the far left, illuminating the flour particles, crusty ridges, and warm wood grain while casting long gentle shadows to the right. The entire right half of the frame falls into deep, even, uncluttered shadow with a plain dark background and dark shadowed tabletop, leaving smooth dark negative space for white headline text. Shallow depth of field, natural filmic grain, realistic lighting, crisp focus on the sourdough loaf. No people, no hands, no extra loaves, no props on the right side, no text, no watermarks.
```

Notes for your image model settings:
- **Aspect ratio:** Most image models ignore aspect ratios written only in the prompt text. Set the output ratio in your tool settings to **3:1** (or custom dimensions such as **3072x1024** or **2400x800**). If your model only supports presets, use the widest landscape ratio available and extend or crop to 3:1 on the right dark edge.
- **Negative prompt (if the model has a separate field):** `people, hands, fingers, multiple loaves, bright background, clutter on right side, props, utensils, text, watermark, logo`
- **Midjourney suffix (if using Midjourney):** Add `--ar 3:1 --no people, hands, text, clutter` at the end of the prompt.
