"""Renders a staged FormPromo film (film.html + data.js) frame by frame to an MP4.

usage: render.py STAGE_DIR OUT.mp4 [--audio BED.wav] [--sfx] [--blur 4] [--step 1.0] [--frames 0,120,600 --stills DIR] [--crf 16]
"""
import argparse
import bisect
import io
import json
import os
import signal
import subprocess
import sys
import threading
import time
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sfx

SHUTTER = .5
STEP = 1.0
SAMPLES = 4
PARTIAL: list[Path] = []


def partial_of(out: str) -> Path:
    p = Path(out)
    return p.with_name(f"{p.stem}.partial{p.suffix}")


def finish(part: Path, out: str, code: int) -> None:
    if code == 0 and part.is_file():
        os.replace(part, out)


def watch_parent(poll: float = 1.0) -> None:
    if os.name == "nt":
        return
    parent = os.getppid()

    def watch():
        while os.getppid() == parent:
            time.sleep(poll)
        if os.getpgrp() == os.getpid():
            os.killpg(os.getpgrp(), signal.SIGTERM)
        else:
            os.kill(os.getpid(), signal.SIGTERM)
    threading.Thread(target=watch, daemon=True).start()


def bands(bed: str, fps: int, frames: int, n: int = 24) -> dict:
    sr = 24000
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", bed, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True)
    if r.returncode or not r.stdout:
        return {}
    y = np.frombuffer(r.stdout, dtype="<f4")
    hop, win = sr // fps, 2048
    edges = np.geomspace(60, 9000, n + 1)
    freqs = np.fft.rfftfreq(win, 1 / sr)
    idx = [np.where((freqs >= a) & (freqs < b))[0] for a, b in zip(edges, edges[1:])]
    window = np.hanning(win)
    level, spec = [], []
    for f in range(frames):
        seg = y[f * hop:f * hop + win]
        if len(seg) < win:
            seg = np.pad(seg, (0, win - len(seg)))
        level.append(float(np.sqrt(np.mean(seg[:hop] ** 2))))
        mag = np.abs(np.fft.rfft(seg * window))
        spec.append([float(mag[i].mean()) if len(i) else 0.0 for i in idx])
    lv, sp = np.array(level), np.log1p(np.array(spec))
    lv = lv / (np.percentile(lv, 98) or 1)
    sp = sp / (np.percentile(sp, 98, axis=0) + 1e-6)
    return {"level": [round(min(1.0, v), 3) for v in lv], "bands": [[round(min(1.0, v), 2) for v in row] for row in sp]}

ARGS = ["--no-sandbox", "--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text",
        "--run-all-compositor-stages-before-draw", "--disable-threaded-animation"]


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("stage"); p.add_argument("out")
    p.add_argument("--audio"); p.add_argument("--frames"); p.add_argument("--stills"); p.add_argument("--crf", type=int, default=16)
    p.add_argument("--blur", type=int, default=1); p.add_argument("--step", type=float, default=STEP); p.add_argument("--sfx", action="store_true")
    p.add_argument("--mute", default=",".join(sfx.MUTED))
    a = p.parse_args()
    stage = Path(a.stage).resolve()
    data = json.loads((stage / "data.js").read_text(encoding="utf-8").split("=", 1)[1].rstrip().rstrip(";"))
    W, H, fps, total = data["width"], data["height"], data["fps"], data["frames"]
    if a.audio and "audio" not in data:
        data["audio"] = bands(a.audio, fps, total)
        (stage / "data.js").write_text("window.FILM=" + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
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
            for i, f in enumerate(frames):
                print(f"frame {i}/{len(frames)}", file=sys.stderr, flush=True)
                pg.evaluate(f"window.seekToFrame({f})")
                pg.screenshot(path=str(out / f"{f:05d}.png"), clip={"x": 0, "y": 0, "width": W, "height": H})
            print(f"frame {len(frames)}/{len(frames)}", file=sys.stderr, flush=True)
            b.close()
            print(json.dumps({"stills": str(out), "frames": frames, "errors": errors[:5]}))
            return 1 if errors else 0
        sounds, muted = [], None
        if a.audio:
            sounds.append(a.audio)
        if a.sfx:
            cues = pg.evaluate("window.filmCues()")
            mute = {k for k in a.mute.split(",") if k}
            kept = sorted({c["k"] for c in cues} - mute)
            fx = stage / "sfx.wav"
            sfx.write(fx, sfx.render(cues, total / fps, kept))
            sounds.append(str(fx))
            if mute & {c["k"] for c in cues}:
                muted = stage / "sfx-muted.wav"
                sfx.write(muted, sfx.render(cues, total / fps, mute))
        part = partial_of(a.out)
        PARTIAL.append(part)
        cmd = ["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-framerate", str(fps), "-i", "-"]
        for s in sounds + ([str(muted)] if muted else []):
            cmd += ["-i", s]
        limit = "aresample=192000,alimiter=limit=0.8:level=false:attack=3:release=60,aresample=48000,apad"
        if len(sounds) == 2:
            cmd += ["-filter_complex", f"[2:a]volume=0.8[fx];[1:a][fx]amix=inputs=2:normalize=0:duration=longest,{limit}[a]", "-map", "0:v", "-map", "[a]"]
        elif sounds:
            cmd += ["-filter_complex", f"[1:a]{limit}[a]", "-map", "0:v", "-map", "[a]"]
        if muted:
            cmd += ["-map", f"{len(sounds) + 1}:a", "-disposition:a:0", "default", "-disposition:a:1", "0",
                    "-metadata:s:a:0", "handler_name=Mix", "-metadata:s:a:1", f"handler_name=Muted sound design ({', '.join(sorted(mute))})"]
        if sounds:
            cmd += ["-c:a", "aac", "-b:a", "256k", "-t", f"{len(frames) / fps:.4f}"]
        cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", str(a.crf), "-pix_fmt", "yuv420p", "-color_primaries", "bt709",
                "-color_trc", "bt709", "-colorspace", "bt709", "-movflags", "+faststart", str(part)]
        enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        cuts = pg.evaluate("window.filmCuts") + [total]
        n = max(1, a.blur)
        most = n * SAMPLES
        STEP_ = a.step

        shots_taken = 0
        reduce = max(1, W // 480)

        def shot(t):
            nonlocal shots_taken
            shots_taken += 1
            pg.evaluate(f"window.seekToFrame({t})")
            im = Image.open(io.BytesIO(pg.screenshot(type="jpeg", quality=95, clip={"x": 0, "y": 0, "width": W, "height": H}))).convert("RGB")
            return np.asarray(im), np.asarray(im.convert("L").reduce(reduce), dtype=np.int16)

        for i, f in enumerate(frames):
            if n == 1:
                enc.stdin.write(shot(f)[0].tobytes())
            else:
                k = bisect.bisect_right(cuts, f) - 1
                lo, hi = cuts[max(k, 0)], cuts[min(k + 1, len(cuts) - 1)] - 1e-3
                at = lambda u: min(max(f + SHUTTER * (u - .5), lo), hi)
                pts = [(0.0,) + shot(at(0.0)), (1.0,) + shot(at(1.0))]
                while len(pts) < most:
                    gaps = sorted(((float(np.abs(a[2] - b[2]).mean()), x) for x, (a, b) in enumerate(zip(pts, pts[1:]))), reverse=True)
                    todo = [x for d, x in gaps if d > STEP_][:most - len(pts)]
                    if not todo:
                        break
                    for x in sorted(todo, reverse=True):
                        u = (pts[x][0] + pts[x + 1][0]) / 2
                        pts.insert(x + 1, (u,) + shot(at(u)))
                acc = np.zeros((H, W, 3), np.float32)
                for x, p in enumerate(pts):
                    w = ((pts[x + 1][0] if x + 1 < len(pts) else p[0]) - (pts[x - 1][0] if x else p[0])) / 2
                    acc += p[1] * np.float32(w)
                enc.stdin.write(np.clip(acc + .5, 0, 255).astype(np.uint8).tobytes())
            if i % 30 == 0:
                print(f"frame {i}/{len(frames)}", file=sys.stderr, flush=True)
        print(f"screenshots {shots_taken} for {len(frames)} frames", file=sys.stderr, flush=True)
        enc.stdin.close()
        code = enc.wait()
        finish(part, a.out, code)
        b.close()
    print(json.dumps({"out": a.out, "frames": len(frames), "errors": errors[:5], "ffmpeg": code}))
    return 1 if errors or code else 0


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
    watch_parent()
    try:
        sys.exit(main())
    finally:
        for left in PARTIAL:
            left.unlink(missing_ok=True)
