"""Encode every recorded shot: a 4K master clip (H.264, CRF 14) and a 1080p preview, then a rushes reel of all the
previews in film order with a slate before each. usage: finish.py [shot ...]"""
import json, os, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import fpconfig

REC = Path(fpconfig.REC)
OUT = Path(fpconfig.DELIVER) / "rushes"
OUT.mkdir(parents=True, exist_ok=True)
ORDER = [("S01-S03_opener", "S01 to S03", "Cold open: the neon flickers on, the pan to the mural, the pull-back to the window"),
         ("C1", "C1", "Layers: Cmd G groups Neon and Mural, the Neon's eye off and on"),
         ("C2", "C2", "Remove background: Filter > Remove Background, OK"),
         ("C3", "C3", "Adjustment layers: an S-curve, then Split Toning pushes the fog teal"),
         ("C4", "C4", "Type: Golden hour. typed, set Bold, warped to an Arc"),
         ("C5", "C5", "Remove: one stroke over the orange pumpkin, filled from its surroundings"),
         ("C6", "C6", "Generative Fill: lasso the holes, your prompt, the 3-second run, the fill lands"),
         ("C7", "C7", "Layer effects: the ghost-and-light look, a pink-to-blue Gradient Overlay on the ghost"),
         ("C8", "C8", "Film looks: Halation, Glow, Grain, a Light Leak and a Frame"),
         ("C9", "C9", "Liquify: Find faces, Smile and Eye Size nudged"),
         ("C10", "C10", "Neural filters: Depth Blur on the lamppost"),
         ("C11", "C11", "Animation: the Neon's opacity keys, the playhead scrubs the flicker, Render Video"),
         ("C12", "C12", "PSD in, PSD out: exported, opened again, layers intact"),
         ("C13", "C13", "600 megapixels: File > New Canvas, 30,000 by 20,000, the status bar reads it"),
         ("A3-A6_agent", "A3 to A6", "The real Claude Code session: consent, the agent at work in real time, History"),
         ("A3-A6_agent_take1", "A5, take 1", "The first full session, kept as an alternate")]
FONT = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_R = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"


def font(size, bold=True):
    for f in [FONT if bold else FONT_R, "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def encode(name):
    d = REC / name
    if not (d / "concat.txt").exists():
        return None
    m = d / f"{name}_4k.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "concat.txt", "-vf", "fps=30,format=yuv420p",
                    "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-profile:v", "high", "-movflags", "+faststart", m.name], cwd=d, check=True)
    p = OUT / f"{name}_preview-1080p.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(m), "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-crf", "21",
                    "-preset", "medium", "-movflags", "+faststart", str(p)], check=True)
    return p


def slate(code, text, path):
    im = Image.new("RGB", (1920, 1080), (5, 5, 6))
    dr = ImageDraw.Draw(im)
    dr.text((140, 430), code, font=font(84), fill=(249, 115, 22))
    dr.text((140, 560), text, font=font(36, bold=False), fill=(236, 236, 241))
    dr.text((140, 960), "formvis promo rushes · recorded in formvis 1.63.0 with the bug-bounty patches", font=font(24, bold=False), fill=(120, 120, 130))
    im.save(path)


if __name__ == "__main__":
    names = sys.argv[1:] or [n for n, _, _ in ORDER]
    for n in names:
        p = encode(n)
        print(n, p)
    # the reel
    parts = []
    tmp = REC / "_reel"; tmp.mkdir(exist_ok=True)
    for n, code, text in ORDER:
        prev = OUT / f"{n}_preview-1080p.mp4"
        if not prev.exists():
            continue
        sp = tmp / f"slate_{n}.png"; slate(code, text, sp)
        sv = tmp / f"slate_{n}.mp4"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-i", str(sp), "-t", "1.5", "-r", "30", "-vf", "format=yuv420p", "-c:v", "libx264", "-crf", "21", str(sv)], check=True)
        parts += [sv, prev]
    if parts:
        (tmp / "list.txt").write_text("".join(f"file '{p}'\n" for p in parts))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(tmp / "list.txt"), "-vf", "fps=30,format=yuv420p",
                        "-c:v", "libx264", "-crf", "22", "-preset", "medium", "-movflags", "+faststart", str(OUT / "formvis-rushes-reel_1080p.mp4")], check=True)
        print("reel", OUT / "formvis-rushes-reel_1080p.mp4")
