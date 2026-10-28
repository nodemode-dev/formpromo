#!/usr/bin/env python3
"""Masks for captured frames: selectors hidden in the page before each shot, rectangles painted over the pixels after it,
text swapped in the page, and strings that must never be on screen.

usage: redact.py TAKE_DIR --spec SPEC.json [--out DIR]      paint a spec's rectangles over frames already recorded

A spec (the `redact` block of a takes file) is a list of masks:
  {"selector": "#account-chip", "mode": "blur" | "fill" | "hide", "radius": 14, "color": "#0d1117"}
  {"rect": [x, y, w, h], "mode": "fill" | "blur" | "pixelate" | "text", "color": "#0d1117", "radius": 14, "block": 12,
   "text": "support@example.com", "text_color": "#eceff1", "font": "fonts/Roboto-Bold.ttf", "size": 15}
  {"replace": "e2e-test@example.com", "with": "support@example.com"}
  {"forbid": "e2e-test@example.com"}
Rectangles are in CSS pixels of the viewport; frames at device scale 2 are painted at twice the size.
"""
import argparse
import io
import json
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageFont

PAGE_JS = r"""
(spec) => {
  const masks = spec.filter(m => m.selector), swaps = spec.filter(m => m.replace), forbid = spec.filter(m => m.forbid).map(m => m.forbid);
  let style = document.getElementById('__fp_redact');
  if (!style) { style = document.createElement('style'); style.id = '__fp_redact'; (document.head || document.documentElement).appendChild(style); }
  const css = masks.map(m => {
    const r = m.radius || 14, c = m.color || '#000';
    if (m.mode === 'fill') return `${m.selector} { background: ${c} !important; color: transparent !important; text-shadow: none !important; } ${m.selector} * { visibility: hidden !important; }`;
    if (m.mode === 'hide') return `${m.selector} { visibility: hidden !important; }`;
    return `${m.selector} { filter: blur(${r}px) !important; }`;
  }).join('\n');
  if (style.textContent !== css) style.textContent = css;
  const masked = (el) => masks.some(m => { try { return el && el.closest(m.selector); } catch (e) { return false; } });
  const walk = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  const found = new Set();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    let t = n.nodeValue;
    for (const s of swaps) if (t.includes(s.replace)) t = t.split(s.replace).join(s.with || '');
    if (t !== n.nodeValue) n.nodeValue = t;
    for (const f of forbid) if (t.includes(f) && !masked(n.parentElement)) found.add(f);
  }
  for (const el of document.querySelectorAll('input, textarea, [aria-label], [title]')) {
    if (masked(el)) continue;
    const vals = [el.value, el.getAttribute('aria-label'), el.getAttribute('title')].filter(Boolean);
    for (const f of forbid) if (vals.some(v => String(v).includes(f))) found.add(f);
  }
  return [...found];
}
"""


class Leak(Exception):
    pass


def page_masks(spec):
    return [m for m in spec if "selector" in m or "replace" in m or "forbid" in m]


def rect_masks(spec):
    return [m for m in spec if "rect" in m]


def apply_page(pg, spec):
    masks = page_masks(spec)
    if not masks:
        return
    found = pg.evaluate(PAGE_JS, masks)
    if found:
        raise Leak(f"forbidden text on screen: {', '.join(found)}")


def _box(m, scale, size):
    x, y, w, h = (round(v * scale) for v in m["rect"])
    return max(0, x), max(0, y), min(size[0], x + w), min(size[1], y + h)


def _edge_colour(im, box):
    x0, y0, x1, y1 = box
    ring = [im.getpixel((x, y)) for x in range(x0, x1, max(1, (x1 - x0) // 16)) for y in (max(0, y0 - 2), min(im.height - 1, y1 + 1))]
    return tuple(sorted(c[i] for c in ring)[len(ring) // 2] for i in range(3)) if ring else (0, 0, 0)


def paint(im, spec, scale=1.0, base=Path(".")):
    masks = rect_masks(spec)
    if not masks:
        return im
    im = im.convert("RGB")
    draw = ImageDraw.Draw(im)
    for m in masks:
        box = _box(m, scale, im.size)
        if box[2] <= box[0] or box[3] <= box[1]:
            continue
        mode = m.get("mode", "fill")
        if mode == "blur":
            im.paste(im.crop(box).filter(ImageFilter.GaussianBlur(m.get("radius", 14) * scale)), box[:2])
        elif mode == "pixelate":
            region = im.crop(box)
            k = max(1, round(m.get("block", 12) * scale))
            small = region.resize((max(1, region.width // k), max(1, region.height // k)), Image.BILINEAR)
            im.paste(small.resize(region.size, Image.NEAREST), box[:2])
        else:
            colour = ImageColor.getrgb(m["color"]) if m.get("color") else _edge_colour(im, box)
            draw.rectangle([box[0], box[1], box[2] - 1, box[3] - 1], fill=colour)
            if mode == "text" and m.get("text"):
                size = round(m.get("size", (box[3] - box[1]) * 0.6 / scale) * scale)
                font = ImageFont.truetype(str(base / m["font"]), size) if m.get("font") else ImageFont.load_default(size)
                l, t, r, b = draw.textbbox((0, 0), m["text"], font=font)
                ty = box[1] + (box[3] - box[1] - (b - t)) / 2 - t
                draw.text((box[0] - l + round(m.get("pad", 0) * scale), ty), m["text"], font=font, fill=ImageColor.getrgb(m.get("text_color", "#ffffff")))
    return im


def paint_bytes(data, spec, scale, fmt, quality, base=Path(".")):
    if not rect_masks(spec):
        return data
    out = io.BytesIO()
    paint(Image.open(io.BytesIO(data)), spec, scale, base).save(out, format="JPEG" if fmt == "jpeg" else "PNG", **({"quality": quality} if fmt == "jpeg" else {}))
    return out.getvalue()


def main(argv):
    p = argparse.ArgumentParser(prog="formpromo capture redact", description=__doc__.split("\n\n")[0])
    p.add_argument("take"); p.add_argument("--spec", required=True); p.add_argument("--out", help="default: TAKE_DIR beside, named <take>_redacted")
    p.add_argument("--scale", type=float, help="device scale of the frames (default: from shot.json, else 1)"); p.add_argument("--quality", type=int, default=95)
    a = p.parse_args(argv)
    take, spec_path = Path(a.take), Path(a.spec)
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    spec = spec.get("redact", spec) if isinstance(spec, dict) else spec
    if not rect_masks(spec):
        raise SystemExit("redact: the spec has no rectangles; selector, replace and forbid masks work only while capturing")
    out = Path(a.out) if a.out else take.with_name(take.name + "_redacted")
    if out.resolve() == take.resolve():
        raise SystemExit("redact: --out must not be the take itself; the originals are kept")
    info = json.loads((take / "shot.json").read_text(encoding="utf-8")) if (take / "shot.json").is_file() else {}
    scale = a.scale or info.get("scale") or 1.0
    if out.exists():
        shutil.rmtree(out)
    n = 0
    for f in sorted(take.rglob("*")):
        target = out / f.relative_to(take)
        if f.is_dir():
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        if f.suffix.lower() in (".jpg", ".jpeg", ".png"):
            im = paint(Image.open(f), spec, scale, spec_path.parent)
            im.save(target, quality=a.quality) if f.suffix.lower() != ".png" else im.save(target)
            n += 1
        else:
            shutil.copy2(f, target)
    print(f"{n} frames painted -> {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
