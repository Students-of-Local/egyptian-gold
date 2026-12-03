#!/usr/bin/env python3
"""Build the image set a visual judge reads, from the screenshots eval/check.ts wrote.

Usage:
  node eval/check.ts page  page.html  work/          # or: video video.html work/ 20
  python3 eval/judge-images.py page|video work/ out/<id>

Writes out/<id>-1.jpg, out/<id>-2.jpg, ... at close to full scale, so a vision model can
read the text. eval/visual.ts picks the numbered set up by its id.
page:  the 1280px screenshot cut into 1500px parts, then the 390px screenshot, three parts per image.
video: the frames at 1, 4, 7, 10, 13, 16 and 19 s and the last frame, two per image.
"""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont

if len(sys.argv) != 4 or sys.argv[1] not in ("page", "video"):
    sys.exit(__doc__)
kind, work, prefix = sys.argv[1:4]
FONTS = [
    "/usr/share/fonts/noto/NotoSans-Regular.ttf",
    "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
    "/usr/share/fonts/TTF/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]
FONT = next((ImageFont.truetype(f, 26) for f in FONTS if os.path.exists(f)), None) or ImageFont.load_default()
BAR, PART = 40, 1500
for old in glob.glob(prefix + "-*.jpg"):
    os.remove(old)
n = 0

def save(tiles, label, gap=12, vertical=False):
    """tiles: list of images laid left to right (or top to bottom) under one label bar."""
    global n
    if vertical:
        w = max(t.width for t in tiles); h = sum(t.height for t in tiles) + gap * (len(tiles) - 1)
    else:
        w = sum(t.width for t in tiles) + gap * (len(tiles) - 1); h = max(t.height for t in tiles)
    sheet = Image.new("RGB", (w, h + BAR), "#202020")
    ImageDraw.Draw(sheet).text((10, 4), label, fill="white", font=FONT)
    at = 0
    for t in tiles:
        sheet.paste(t, (0, BAR + at) if vertical else (at, BAR))
        at += (t.height if vertical else t.width) + gap
    n += 1
    sheet.save(f"{prefix}-{n}.jpg", quality=88)

def parts(path, cap):
    img = Image.open(path).convert("RGB")
    out = [img.crop((0, y, img.width, min(y + PART, img.height))) for y in range(0, img.height, PART)]
    return out[:cap], len(out)

if kind == "page":
    desk, total = parts(os.path.join(work, "1280.png"), 6)
    for i, p in enumerate(desk):
        cut = "" if total <= len(desk) else f" (page continues, {total} parts in all)"
        save([p], f"desktop, 1280px wide: part {i + 1} of {len(desk)}, top to bottom{cut}")
    phone, total = parts(os.path.join(work, "390.png"), 9)
    for i in range(0, len(phone), 3):
        group = phone[i:i + 3]
        cut = "" if total <= len(phone) else f" (page continues, {total} parts in all)"
        save(group, f"phone, 390px wide: parts {i + 1} to {i + len(group)} of {len(phone)}, left to right{cut}")
else:
    frames = [(f"{s} s", os.path.join(work, f"t{s:05d}.png")) for s in (1, 4, 7, 10, 13, 16, 19)]
    last = sorted(glob.glob(os.path.join(work, "t[0-9]*.[0-9]*.png")))
    if last:
        frames.append(("last frame", last[-1]))
    frames = [(label, Image.open(f).convert("RGB")) for label, f in frames if os.path.exists(f)]
    for i in range(0, len(frames), 2):
        pair = frames[i:i + 2]
        save([im.resize((1440, round(im.height * 1440 / im.width))) for _, im in pair],
             "video frames, top then bottom: " + " and ".join(label for label, _ in pair), vertical=True)
print(n)
