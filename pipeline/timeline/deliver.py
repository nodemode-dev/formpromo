#!/usr/bin/env python3
"""Muxes rendered frames with the music bed into an MP4, then gates it: exact frame count, exact audio length,
under the size budget, and the music offset 0 ms by cross-correlation against the bed.

usage: deliver.py FRAMES_DIR OUT.mp4 [--audio BED.wav] [--fps 30] [--frames N] [--crf 16] [--max-mb 30]
       deliver.py --check FILM.mp4 [--audio BED.wav] [--fps 30] [--frames N] [--max-mb 30]

FRAMES_DIR is a `timeline render` folder (its render.json gives the frame count, pattern and fps) or any folder of
f00000.jpg frames. A film over the budget is encoded again in two passes at the bitrate that fits.
"""
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

AUDIO_KBPS = 192
WINDOW = 200
RATE = 4000
LAGS = 10
MIN_KBPS = 200


def parse(argv: list[str]) -> argparse.Namespace:
    p = argparse.ArgumentParser(prog="formpromo timeline deliver", description=__doc__.split("\n\n")[0])
    p.add_argument("frames_dir", nargs="?"); p.add_argument("out", nargs="?")
    p.add_argument("--check", metavar="FILM", help="gate an MP4 that is already made, without encoding")
    p.add_argument("--audio", help="the mastered bed; without it the film is silent and the music gates are skipped")
    p.add_argument("--fps", type=int); p.add_argument("--frames", type=int, help="the expected frame count")
    p.add_argument("--crf", type=int, default=16); p.add_argument("--max-mb", type=float, default=30.0)
    p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    if not a.check and not (a.frames_dir and a.out):
        p.error("give FRAMES_DIR and OUT.mp4, or --check FILM.mp4")
    return a


def run(cmd: list[str]) -> str:
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode:
        raise SystemExit(f"deliver: {cmd[0]} failed: {proc.stderr[-2000:]}")
    return proc.stdout


def manifest(frames_dir: Path) -> dict:
    path = frames_dir / "render.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}


def pcm(path: Path) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def envelope(a: np.ndarray) -> np.ndarray:
    n = len(a) // WINDOW
    return np.sqrt((a[:n * WINDOW].reshape(n, WINDOW) ** 2).mean(1))


def music_offset_ms(film: Path, bed: Path) -> int:
    a, b = envelope(pcm(film)), envelope(pcm(bed))
    n = min(len(a), len(b))
    if n <= 2 * LAGS:
        return 0
    a, b = a[:n] - a[:n].mean(), b[:n] - b[:n].mean()
    lags = range(-LAGS, LAGS + 1)
    cc = [float(np.dot(a[max(0, k):n + min(0, k)], b[max(0, -k):n - max(0, k)])) for k in lags]
    return list(lags)[int(np.argmax(cc))] * WINDOW * 1000 // RATE


def encode(frames_dir: Path, pattern: str, total: int, fps: int, bed: str | None, out: Path, crf: int, max_mb: float) -> str:
    inputs = ["-framerate", str(fps), "-i", str(frames_dir / pattern)] + (["-i", bed] if bed else [])
    common = ["-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
              "-frames:v", str(total), "-movflags", "+faststart"]
    common += ["-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", f"{AUDIO_KBPS}k", "-t", f"{total / fps:.4f}"] if bed else ["-an"]
    run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-tune", "film", *common, str(out)])
    if out.stat().st_size < max_mb * 1e6:
        return f"crf {crf}"
    seconds = total / fps
    kbps = int(((max_mb * 0.97 * 8e6) - (AUDIO_KBPS * 1e3 * seconds if bed else 0)) / seconds / 1e3)
    if kbps < MIN_KBPS:
        out.unlink()
        raise SystemExit(f"deliver: {max_mb:g} MB leaves {kbps} kb/s of video for {seconds:.1f} s; raise --max-mb")
    log = out.with_suffix(".x264pass")
    x264 = ["-c:v", "libx264", "-preset", "slow", "-b:v", f"{kbps}k", "-maxrate", f"{int(kbps * 2)}k", "-bufsize", f"{kbps * 4}k", "-passlogfile", str(log)]
    try:
        run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", str(frames_dir / pattern), *x264, "-pass", "1", "-an",
             "-pix_fmt", "yuv420p", "-frames:v", str(total), "-f", "null", "-"])
        run(["ffmpeg", "-y", "-loglevel", "error", *inputs, *x264, "-pass", "2", *common, str(out)])
    finally:
        for leftover in log.parent.glob(log.name + "*"):
            leftover.unlink()
    return f"two-pass {kbps} kb/s to fit {max_mb:g} MB"


def gate(film: Path, total: int | None, fps: int, bed: str | None, max_mb: float) -> dict:
    probe = json.loads(run(["ffprobe", "-v", "error", "-count_frames", "-show_entries", "stream=codec_type,nb_read_frames,duration,width,height",
                            "-of", "json", str(film)]))
    video = next(s for s in probe["streams"] if s["codec_type"] == "video")
    audio = next((s for s in probe["streams"] if s["codec_type"] == "audio"), None)
    frames = int(video["nb_read_frames"])
    total = total or frames
    rep = {"film": str(film), "width": video["width"], "height": video["height"], "frames": frames, "expected": total,
           "size_mb": round(film.stat().st_size / 1e6, 2), "max_mb": max_mb}
    fails = [] if frames == total else [f"{frames} frames, {total} expected"]
    if film.stat().st_size >= max_mb * 1e6:
        fails.append(f"{rep['size_mb']} MB is over {max_mb:g} MB")
    if bed:
        rep["audio_s"] = round(float(audio["duration"]), 3) if audio else None
        if not audio or abs(float(audio["duration"]) - total / fps) >= 0.05:
            fails.append(f"audio {rep['audio_s']} s, {total / fps:.3f} s expected")
        rep["music_offset_ms"] = music_offset_ms(film, Path(bed))
        if rep["music_offset_ms"]:
            fails.append(f"music offset {rep['music_offset_ms']} ms")
    rep["ok"], rep["fails"] = not fails, fails
    return rep


def main(argv: list[str]) -> int:
    a = parse(argv)
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        raise SystemExit("deliver: needs ffmpeg and ffprobe on the PATH (https://ffmpeg.org/download.html)")
    if a.check:
        rep = gate(Path(a.check), a.frames, a.fps or 30, a.audio, a.max_mb)
    else:
        frames_dir, out = Path(a.frames_dir), Path(a.out)
        if not frames_dir.is_dir():
            raise SystemExit(f"deliver: {frames_dir} is not a folder of frames")
        info = manifest(frames_dir)
        pattern = info.get("pattern", "f%05d.jpg")
        fps = a.fps or info.get("fps") or 30
        total = a.frames or info.get("frames")
        have = len(list(frames_dir.glob(pattern.replace("%05d", "?????"))))
        if not total:
            total = have
        if have != total:
            raise SystemExit(f"deliver: {have} frames in {frames_dir}, {total} expected; render the rest first")
        out.parent.mkdir(parents=True, exist_ok=True)
        how = encode(frames_dir, pattern, total, fps, a.audio, out, a.crf, a.max_mb)
        rep = {**gate(out, total, fps, a.audio, a.max_mb), "encode": how}
    if a.json:
        print(json.dumps(rep, indent=1))
    else:
        extra = f"  audio {rep['audio_s']} s  music offset {rep['music_offset_ms']} ms" if "audio_s" in rep else ""
        extra += f"  ({rep['encode']})" if "encode" in rep else ""
        print(f"{Path(rep['film']).name}  {rep['width']}x{rep['height']}  frames {rep['frames']}/{rep['expected']}  {rep['size_mb']} MB{extra}  "
              f"{'OK' if rep['ok'] else 'CHECK: ' + '; '.join(rep['fails'])}")
    return 0 if rep["ok"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
