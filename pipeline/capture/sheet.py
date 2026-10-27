"""Contact sheet of a recorded shot: n frames spread over its film time, each labelled with its time."""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw
import fpconfig
d = Path(fpconfig.REC) / sys.argv[1]
n = int(sys.argv[2]) if len(sys.argv) > 2 else 12
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
times = [float(t) for t in sys.argv[4].split(",")] if len(sys.argv) > 4 else None
info = json.loads((d / "shot.json").read_text())
fr = info["frames"]; L = info["length_s"]
ts = times or [L * i / (n - 1) * 0.999 for i in range(n)]
def at(t):
    best = fr[0]
    for f in fr:
        if f["t"] <= t: best = f
    return best
W = 640
tiles = []
for t in ts:
    f = at(t)
    im = Image.open(d / "f" / f["file"]).convert("RGB")
    im = im.resize((W, round(W * im.height / im.width)))
    dr = ImageDraw.Draw(im); dr.rectangle([0, 0, 120, 22], fill=(0, 0, 0)); dr.text((6, 5), f"{t:6.2f}s #{f['file'][:5]}", fill=(255, 200, 0))
    tiles.append(im)
rows = (len(tiles) + cols - 1) // cols
h = tiles[0].height
sheet = Image.new("RGB", (cols * W + (cols - 1) * 6, rows * h + (rows - 1) * 6), (20, 20, 20))
for i, im in enumerate(tiles):
    sheet.paste(im, ((i % cols) * (W + 6), (i // cols) * (h + 6)))
out = d / "sheet.jpg"; sheet.save(out, quality=88); print(out, f"length {L:.2f}s, {len(fr)} frames")
