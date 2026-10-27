"""Renders a staged FormPromo film (film.html + data.js) frame by frame to an MP4.

usage: render.py STAGE_DIR OUT.mp4 [--audio BED.wav] [--sfx] [--blur 4] [--frames 0,120,600 --stills DIR] [--crf 16]
"""
import argparse
import bisect
import io
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sfx

SHUTTER = .5

ARGS = ["--no-sandbox", "--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text",
        "--run-all-compositor-stages-before-draw", "--disable-threaded-animation"]


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("stage"); p.add_argument("out")
    p.add_argument("--audio"); p.add_argument("--frames"); p.add_argument("--stills"); p.add_argument("--crf", type=int, default=16)
    p.add_argument("--blur", type=int, default=1); p.add_argument("--sfx", action="store_true")
    a = p.parse_args()
    stage = Path(a.stage).resolve()
    data = json.loads((stage / "data.js").read_text(encoding="utf-8").split("=", 1)[1].rstrip().rstrip(";"))
    W, H, fps, total = data["width"], data["height"], data["fps"], data["frames"]
    frames = [int(x) for x in a.frames.split(",")] if a.frames else list(range(total))
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=ARGS + [f"--window-size={W},{H}"])
        pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto((stage / "film.html").as_uri())
        pg.wait_for_function("window.seekToFrame !== undefined", timeout=60000)
        pg.evaluate("window.filmReady")
        if a.stills:
            out = Path(a.stills); out.mkdir(parents=True, exist_ok=True)
            for f in frames:
                pg.evaluate(f"window.seekToFrame({f})")
                pg.screenshot(path=str(out / f"{f:05d}.png"), clip={"x": 0, "y": 0, "width": W, "height": H})
            b.close()
            print(json.dumps({"stills": str(out), "frames": frames, "errors": errors[:5]}))
            return 1 if errors else 0
        sounds = []
        if a.audio:
            sounds.append(a.audio)
        if a.sfx:
            cues = pg.evaluate("window.filmCues()")
            fx = stage / "sfx.wav"
            sfx.write(fx, sfx.render(cues, total / fps))
            sounds.append(str(fx))
        cmd = ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-framerate", str(fps), "-i", "-"]
        for s in sounds:
            cmd += ["-i", s]
        if len(sounds) == 2:
            cmd += ["-filter_complex", "[2:a]volume=0.8[fx];[1:a][fx]amix=inputs=2:normalize=0:duration=first[a]", "-map", "0:v", "-map", "[a]"]
        elif sounds:
            cmd += ["-map", "0:v", "-map", "1:a"]
        if sounds:
            cmd += ["-c:a", "aac", "-b:a", "256k", "-shortest"]
        cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", str(a.crf), "-pix_fmt", "yuv420p", "-color_primaries", "bt709",
                "-color_trc", "bt709", "-colorspace", "bt709", "-movflags", "+faststart", a.out]
        enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        cuts = pg.evaluate("window.filmCuts") + [total]
        n = max(1, a.blur)

        def shot(t):
            pg.evaluate(f"window.seekToFrame({t})")
            return np.asarray(Image.open(io.BytesIO(pg.screenshot(type="jpeg", quality=95, clip={"x": 0, "y": 0, "width": W, "height": H}))).convert("RGB"))

        for f in frames:
            if n == 1:
                enc.stdin.write(shot(f).tobytes())
            else:
                k = bisect.bisect_right(cuts, f) - 1
                lo, hi = cuts[max(k, 0)], cuts[min(k + 1, len(cuts) - 1)] - 1e-3
                acc = np.zeros((H, W, 3), np.uint32)
                for j in range(n):
                    acc += shot(min(max(f + SHUTTER * ((j + .5) / n - .5), lo), hi))
                enc.stdin.write((acc // n).astype(np.uint8).tobytes())
            if f % 150 == 0:
                print(f"frame {f}/{total}", file=sys.stderr, flush=True)
        enc.stdin.close()
        code = enc.wait()
        b.close()
    print(json.dumps({"out": a.out, "frames": len(frames), "errors": errors[:5], "ffmpeg": code}))
    return 1 if errors or code else 0


if __name__ == "__main__":
    sys.exit(main())
