#!/usr/bin/env python3
"""Render clean, metadata-free side-by-side logo contact sheets and blind A/B strips.

Usage:
  python3 eval/logo-sheet.py <out.png> <title> <label1>=<file1> [<label2>=<file2> ...]

Each input file can be an HTML presentation sheet, Markdown reply containing an HTML
fenced block, or standalone SVG. Renders 16, 32, 64, and 256 px marks on light and dark
grounds, plus monochrome (light & dark) and 180 px Apple touch icon previews.
Strips all metadata (no EXIF, no PNG text chunks).
"""
from __future__ import annotations

import io
import re
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


def unwrap_html(raw: str) -> str:
    m = re.search(r"```html\s*\n(.*?)```", raw, re.I | re.S)
    if m:
        return m.group(1).strip()
    m = re.search(r"(<!doctype\s+html.*?</html>|<html.*?</html>)", raw, re.I | re.S)
    if m:
        return m.group(1).strip()
    return raw.strip()


def extract_svgs(raw: str) -> dict[str, str | None]:
    src = unwrap_html(raw)
    all_svgs = re.findall(r"<svg\b[^>]*>.*?</svg>", src, re.I | re.S)
    if not all_svgs:
        return {"primary": None, "mono": None, "favicon": None, "appleTouch": None}
    if len(all_svgs) == 1 and re.match(r"^\s*(?:<\?xml.*?\?>\s*)?<svg\b", src, re.I | re.S):
        return {"primary": all_svgs[0], "mono": None, "favicon": None, "appleTouch": None}

    by_id: dict[str, str] = {}
    for svg in all_svgs:
        open_tag = svg[: svg.find(">") + 1]
        m = re.search(r'\bid\s*=\s*(?:"([^"]*)"|\'([^\']*)\')', open_tag, re.I)
        if m:
            ident = (m.group(1) or m.group(2)).lower()
            by_id.setdefault(ident, svg)

    def pick(keys: list[str]) -> str | None:
        for k in keys:
            if k in by_id:
                return by_id[k]
        for ident, s in by_id.items():
            if any(k in ident for k in keys):
                return s
        return None

    primary = pick(["logo-primary", "primary-logo", "primary-mark", "primary"])
    mono = pick(["logo-mono", "mono-logo", "mono-mark", "monochrome", "mono"])
    favicon = pick(["logo-favicon", "favicon-logo", "favicon-mark", "favicon"])
    apple = pick(["logo-apple-touch", "apple-touch-icon", "apple-touch", "appletouch"])

    used = {s for s in (primary, mono, favicon, apple) if s is not None}
    rem = [s for s in all_svgs if s not in used]
    if primary is None and rem:
        primary = rem.pop(0)
    if mono is None and rem:
        mono = rem.pop(0)
    if favicon is None and rem:
        favicon = rem.pop(0)
    if apple is None and rem:
        apple = rem.pop(0)

    return {"primary": primary, "mono": mono, "favicon": favicon, "appleTouch": apple}


def ensure_xmlns(svg: str) -> str:
    open_tag = svg[: svg.find(">") + 1]
    if re.search(r"\bxmlns\s*=", open_tag, re.I):
        return svg
    return re.sub(r"<svg\b", '<svg xmlns="http://www.w3.org/2000/svg"', svg, count=1, flags=re.I)


def recolor_mono(svg: str, hex_color: str) -> str:
    out = re.sub(r"\bcurrentColor\b", hex_color, svg, flags=re.I)
    # Replace hex/named fills & strokes except none/transparent/white knockout
    def repl(m: re.Match[str]) -> str:
        attr, val = m.group(1), m.group(2).strip()
        low = val.lower()
        if low in ("none", "transparent", "inherit") or low.startswith("url("):
            return m.group(0)
        return f'{attr}="{hex_color}"'

    out = re.sub(r'\b(fill|stroke)\s*=\s*(?:"([^"]*)"|\'([^\']*)\')',
                 lambda m: repl(re.match(r"(\w+)=.(.*).", f'{m.group(1)}="{m.group(2) or m.group(3)}"') or m),
                 out, flags=re.I)
    out = re.sub(r"\b(fill|stroke)\s*:\s*([^;\"'\s}]+)",
                 lambda m: m.group(0) if m.group(2).lower() in ("none", "transparent", "inherit") else f"{m.group(1)}:{hex_color}",
                 out, flags=re.I)
    if not re.search(r"\b(?:fill|stroke)\s*=", out, re.I):
        out = re.sub(r"<svg\b", f'<svg fill="{hex_color}"', out, count=1, flags=re.I)
    return out


def render_svg(svg: str | None, size: int, current_color: str = "#111111") -> Image.Image:
    if not svg:
        img = Image.new("RGBA", (size, size), (220, 220, 220, 255))
        d = ImageDraw.Draw(img)
        d.line((0, 0, size - 1, size - 1), fill=(160, 40, 40, 255), width=max(1, size // 16))
        d.line((0, size - 1, size - 1, 0), fill=(160, 40, 40, 255), width=max(1, size // 16))
        return img
    prepared = ensure_xmlns(re.sub(r"\bcurrentColor\b", current_color, svg, flags=re.I))
    try:
        proc = subprocess.run(
            ["rsvg-convert", "-w", str(size), "-h", str(size), "-a", "-f", "png"],
            input=prepared.encode("utf-8"),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=True,
        )
        raw_im = Image.open(io.BytesIO(proc.stdout)).convert("RGBA")
        if raw_im.size == (size, size):
            return raw_im
        sq = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        sq.alpha_composite(raw_im, ((size - raw_im.width) // 2, (size - raw_im.height) // 2))
        return sq
    except Exception:
        img = Image.new("RGBA", (size, size), (245, 220, 220, 255))
        d = ImageDraw.Draw(img)
        d.rectangle((0, 0, size - 1, size - 1), outline=(180, 40, 40, 255))
        return img


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for p in (
        "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/TTF/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def paste_centered(canvas: Image.Image, tile: Image.Image, cx: int, cy: int) -> None:
    x = cx - tile.width // 2
    y = cy - tile.height // 2
    canvas.alpha_composite(tile, (x, y))


def build_contact_sheet(out_path: Path, title: str, arms: list[tuple[str, Path]]) -> None:
    col_w = 400
    pad = 24
    header_h = 64
    col_head_h = 36
    width = pad * 2 + col_w * len(arms) + pad * max(0, len(arms) - 1)
    # Sections:
    # 1. 256px primary on light (290px)
    # 2. 16, 32, 64px strip on light (116px)
    # 3. 16, 32, 64px strip on dark (116px)
    # 4. Mono light + Mono dark + Apple touch 96px (140px)
    height = header_h + col_head_h + 290 + 116 + 116 + 148 + pad * 2

    canvas = Image.new("RGBA", (width, height), (246, 245, 242, 255))
    draw = ImageDraw.Draw(canvas)
    f_title = load_font(22)
    f_col = load_font(17)
    f_lbl = load_font(12)

    draw.text((pad, 20), title, fill=(20, 20, 20, 255), font=f_title)

    for idx, (label, fpath) in enumerate(arms):
        raw = fpath.read_text(encoding="utf-8")
        svgs = extract_svgs(raw)
        x0 = pad + idx * (col_w + pad)
        y = header_h

        # Column header
        draw.rectangle((x0, y, x0 + col_w, y + col_head_h), fill=(28, 30, 34, 255))
        draw.text((x0 + 14, y + 8), label, fill=(250, 250, 250, 255), font=f_col)
        y += col_head_h

        # 1. 256px primary on light
        draw.rectangle((x0, y, x0 + col_w, y + 290), fill=(255, 255, 255, 255), outline=(220, 220, 218, 255))
        draw.text((x0 + 10, y + 6), "Primary 256px", fill=(110, 110, 110, 255), font=f_lbl)
        p256 = render_svg(svgs["primary"], 256, "#111111")
        paste_centered(canvas, p256, x0 + col_w // 2, y + 154)
        y += 290

        # 2. Light strip: 16, 32, 64 px
        draw.rectangle((x0, y, x0 + col_w, y + 116), fill=(255, 255, 255, 255), outline=(220, 220, 218, 255))
        draw.text((x0 + 10, y + 6), "Light: 16 / 32 (favicon) · 64 (primary)", fill=(110, 110, 110, 255), font=f_lbl)
        sizes_spec = [
            (16, svgs["favicon"] or svgs["primary"], x0 + 68),
            (32, svgs["favicon"] or svgs["primary"], x0 + 168),
            (64, svgs["primary"], x0 + 300),
        ]
        for sz, s_svg, cx in sizes_spec:
            tile = render_svg(s_svg, sz, "#111111")
            paste_centered(canvas, tile, cx, y + 64)
            draw.text((cx - 12, y + 98), f"{sz}px", fill=(100, 100, 100, 255), font=f_lbl)
        y += 116

        # 3. Dark strip: 16, 32, 64 px
        draw.rectangle((x0, y, x0 + col_w, y + 116), fill=(17, 17, 17, 255), outline=(45, 45, 48, 255))
        draw.text((x0 + 10, y + 6), "Dark (#111): 16 / 32 (favicon) · 64 (primary)", fill=(175, 175, 180, 255), font=f_lbl)
        for sz, s_svg, cx in sizes_spec:
            tile = render_svg(s_svg, sz, "#ffffff")
            paste_centered(canvas, tile, cx, y + 64)
            draw.text((cx - 12, y + 98), f"{sz}px", fill=(185, 185, 190, 255), font=f_lbl)
        y += 116

        # 4. Bottom strip: Mono Light (96), Mono Dark (96), Apple Touch (96)
        third = col_w // 3
        # Mono light
        draw.rectangle((x0, y, x0 + third, y + 148), fill=(255, 255, 255, 255), outline=(220, 220, 218, 255))
        draw.text((x0 + 10, y + 8), "Mono light", fill=(100, 100, 100, 255), font=f_lbl)
        mono_l = render_svg(svgs["mono"], 88, "#111111")
        paste_centered(canvas, mono_l, x0 + third // 2, y + 84)

        # Mono dark (inverted to white)
        draw.rectangle((x0 + third, y, x0 + third * 2, y + 148), fill=(17, 17, 17, 255), outline=(45, 45, 48, 255))
        draw.text((x0 + third + 10, y + 8), "Mono dark", fill=(180, 180, 185, 255), font=f_lbl)
        mono_inv_svg = recolor_mono(svgs["mono"], "#ffffff") if svgs["mono"] else None
        mono_d = render_svg(mono_inv_svg, 88, "#ffffff")
        paste_centered(canvas, mono_d, x0 + third + third // 2, y + 84)

        # Apple touch
        draw.rectangle((x0 + third * 2, y, x0 + col_w, y + 148), fill=(238, 237, 233, 255), outline=(220, 220, 218, 255))
        draw.text((x0 + third * 2 + 10, y + 8), "Apple touch", fill=(90, 90, 90, 255), font=f_lbl)
        apple_im = render_svg(svgs["appleTouch"], 96, "#111111")
        paste_centered(canvas, apple_im, x0 + third * 2 + (col_w - third * 2) // 2, y + 84)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    # Save RGB with zero metadata chunks
    rgb = canvas.convert("RGB")
    if out_path.suffix.lower() in (".jpg", ".jpeg"):
        rgb.save(out_path, format="JPEG", quality=92, optimize=True)
    else:
        rgb.save(out_path, format="PNG", optimize=True)


def main(argv: list[str]) -> int:
    if len(argv) < 3:
        print("usage: python3 eval/logo-sheet.py <out.png> <title> <label>=<file> [...]", file=sys.stderr)
        return 2
    out_path = Path(argv[0])
    title = argv[1]
    arms: list[tuple[str, Path]] = []
    for item in argv[2:]:
        if "=" not in item:
            print(f"expected label=file, got: {item}", file=sys.stderr)
            return 2
        lbl, fp = item.split("=", 1)
        arms.append((lbl, Path(fp)))
    build_contact_sheet(out_path, title, arms)
    print(f"wrote {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
