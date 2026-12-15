import json
import re
import subprocess
from pathlib import Path

from ..android_guard import no_program, on_android, program
from . import EngineError
from .outputs.film import FILM, python

TARGETS = {"social": {"lufs": -14.0, "peak": -1.0}, "web": {"lufs": -16.0, "peak": -1.0}, "store": {"lufs": -16.0, "peak": -1.0}}
LOUD_PASS = 1.5
LOUD_WARN = 3.0
MONO_LOSS_WARN = 3.0
PIXELS = 16384
POP_FLOOR = 3.0
POP_RATIO = 6.0
POP_ISOLATION = 0.4
JUMP_FLOOR = 10.0
JUMP_RATIO = 12.0
FROZEN_EPS = 0.04
FROZEN_WARN_S = 1.0
FROZEN_HIGH_S = 2.5
SEAM_PAD = 1
BLANK_SPREAD = 1.5
BLANK_EDGE = 4
BLANK_RUN = 3
ENDING_FLOOR = 1.0
ENDING_RATIO = 3.0
REGISTER = {"calm": (0.1, 5.0), "crisp": (0.1, 5.0), "lively": (5.0, 20.0)}
LOOP_MAX_FRAMES = 1500
LOOP_SEAM_RATIO = 1.6
LOOP_EXCURSION_FLOOR = 1.0
LOOP_TEMPLATES = ("hero-loop", "ambient-loop", "website-hero-loop", "cover-loop")
LOOP_SCENES = ("hero-loop", "ambient-loop", "cover-loop")


def _need(tool: str) -> str:
    found = program(tool)
    if not found:
        raise EngineError(f"{no_program(tool)}; checking a film needs it")
    return found


def probe(path: Path) -> dict:
    r = subprocess.run([_need("ffprobe"), "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], capture_output=True, text=True)
    if r.returncode:
        raise EngineError(f"ffprobe could not read {path}: {r.stderr.strip()[-200:]}")
    return json.loads(r.stdout)


def _atoms(path: Path) -> list[str]:
    names, pos = [], 0
    size = path.stat().st_size
    with open(path, "rb") as f:
        while pos < size and len(names) < 12:
            f.seek(pos)
            head = f.read(16)
            if len(head) < 8:
                break
            n = int.from_bytes(head[:4], "big")
            names.append(head[4:8].decode("latin1"))
            if n == 1:
                n = int.from_bytes(head[8:16], "big")
            if n < 8:
                break
            pos += n
    return names


def _check(rows: list[dict], cid: str, status: str, value, expected: str) -> None:
    rows.append({"id": cid, "status": status, "value": value, "expected": expected})


def compliance(path: Path, info: dict, doc: dict | None = None) -> dict:
    rows: list[dict] = []
    video = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    audio = [s for s in info["streams"] if s["codec_type"] == "audio"]
    if video is None:
        _check(rows, "video", "fail", None, "a video stream")
        return {"checks": rows, "ok": False}
    _check(rows, "codec", "pass" if video.get("codec_name") == "h264" else "fail", video.get("codec_name"), "h264")
    _check(rows, "pixel-format", "pass" if video.get("pix_fmt") == "yuv420p" else "fail", video.get("pix_fmt"), "yuv420p")
    rng = video.get("color_range")
    _check(rows, "colour-range", "pass" if rng == "tv" else ("warn" if rng in (None, "unknown") else "fail"), rng or "untagged", "tv (limited)")
    tags = {k: video.get(k) for k in ("color_primaries", "color_transfer", "color_space")}
    _check(rows, "bt709-tags", "pass" if all(v == "bt709" for v in tags.values()) else "fail", tags, "bt709 for primaries, transfer and matrix")
    atoms = _atoms(path)
    fast = "moov" in atoms and "mdat" in atoms and atoms.index("moov") < atoms.index("mdat")
    _check(rows, "faststart", "pass" if fast else "fail", "moov before mdat" if fast else " ".join(atoms[:5]), "moov before mdat")
    _check(rows, "audio-track", "pass" if audio else "fail", len(audio), "at least one audio stream (silent if the film has no sound)")
    if audio:
        first = audio[0].get("disposition", {}).get("default")
        _check(rows, "default-audio", "pass" if first else "fail", "default" if first else "not default", "the mix is the default track")
        for n, s in enumerate(audio[1:], 1):
            default = s.get("disposition", {}).get("default")
            _check(rows, f"muted-layer-{n}", "fail" if default else "pass", "default" if default else "non-default", "extra audio layers (the muted sound design) are not default")
        if len(audio) == 1:
            _check(rows, "muted-layer", "pass", "none", "optional second track holding the muted clicks, ticks and whooshes")
    fps = video.get("avg_frame_rate") or video.get("r_frame_rate") or "0/0"
    a, b = (fps.split("/") + ["1"])[:2]
    rate = float(a) / float(b) if float(b) else 0.0
    _check(rows, "frame-rate", "pass" if rate in (24.0, 25.0, 30.0, 50.0, 60.0) else "warn", round(rate, 3), "24, 25, 30, 50 or 60 fps")
    if doc:
        _check(rows, "size", "pass" if (video["width"], video["height"]) == (doc["width"], doc["height"]) else "fail", f"{video['width']}x{video['height']}", f"{doc['width']}x{doc['height']}")
        frames = int(video.get("nb_frames") or 0)
        if frames:
            _check(rows, "frame-count", "pass" if frames == doc["frames"] else "fail", frames, str(doc["frames"]))
    return {"checks": rows, "ok": all(r["status"] != "fail" for r in rows), "video": {"width": video.get("width"), "height": video.get("height"), "fps": round(rate, 3),
                                                                                       "frames": int(video.get("nb_frames") or 0), "seconds": float(info["format"].get("duration") or 0),
                                                                                       "bytes": path.stat().st_size, "audio_streams": len(audio)}}


def _ebur(path: Path, index: int, fold: bool) -> dict | None:
    chain = ("pan=mono|c0=0.7071*c0+0.7071*c1," if fold else "") + "ebur128=peak=true"
    r = subprocess.run([_need("ffmpeg"), "-hide_banner", "-nostats", "-i", str(path), "-map", f"0:a:{index}", "-af", chain, "-f", "null", "-"], capture_output=True, text=True)
    tail = r.stderr.split("Summary:")[-1] if "Summary:" in r.stderr else ""
    grab = lambda label, unit: (lambda m: float(m.group(1)) if m else None)(re.search(rf"{label}:\s+(-?[\d.]+|-inf)\s+{unit}", tail))
    if not tail:
        return None
    i, lra, peak = grab("I", "LUFS"), grab("LRA", "LU"), grab("Peak", "dBFS")
    return {"lufs": i, "lra": lra, "true_peak": peak}


def mix(path: Path, info: dict, target: str) -> dict:
    audio = [s for s in info["streams"] if s["codec_type"] == "audio"]
    goal = TARGETS[target]
    if not audio:
        return {"target": target, "present": False, "status": "fail", "notes": ["the file has no audio track"]}
    stereo, mono = _ebur(path, 0, False), _ebur(path, 0, True)
    notes, status = [], "pass"
    if not stereo or stereo["lufs"] is None:
        return {"target": target, "present": True, "status": "warn", "notes": ["the audio is silent, so loudness cannot be measured"], "stereo": stereo}
    off = stereo["lufs"] - goal["lufs"]
    if abs(off) > LOUD_WARN:
        status = "fail"
        notes.append(f"{stereo['lufs']:.1f} LUFS is {off:+.1f} LU from the {target} target of {goal['lufs']:g}" + ("; the mix is hot" if off > 0 else "; the mix is quiet"))
    elif abs(off) > LOUD_PASS:
        status = "warn"
        notes.append(f"{stereo['lufs']:.1f} LUFS is {off:+.1f} LU from the {target} target of {goal['lufs']:g}")
    if stereo["true_peak"] is not None and stereo["true_peak"] > goal["peak"]:
        status = "fail" if stereo["true_peak"] > -0.1 else ("warn" if status == "pass" else status)
        notes.append(f"true peak {stereo['true_peak']:.1f} dBTP is over the {goal['peak']:g} dBTP ceiling that leaves room for AAC")
    loss = None
    if mono and mono["lufs"] is not None:
        loss = round(mono["lufs"] - stereo["lufs"], 2)
        if loss < -MONO_LOSS_WARN:
            status = "warn" if status == "pass" else status
            notes.append(f"folded to mono (power-preserving) the mix drops {-loss:.1f} LU, so something cancels (out-of-phase stereo layers)")
    layers = []
    for n in range(1, len(audio)):
        m = _ebur(path, n, False)
        layers.append({"index": n, "title": (audio[n].get("tags") or {}).get("handler_name"), **(m or {})})
    return {"target": target, "present": True, "status": status, "goal_lufs": goal["lufs"], "goal_peak": goal["peak"], "stereo": stereo, "mono": mono,
            "mono_fold_loss_lu": loss, "layers": layers, "notes": notes}


def load_frames(path: Path, width_hint: int, height_hint: int):
    import numpy as np
    w = max(32, int((PIXELS * width_hint / height_hint) ** 0.5) // 2 * 2)
    h = max(32, int(w * height_hint / width_hint) // 2 * 2)
    r = subprocess.Popen([_need("ffmpeg"), "-loglevel", "error", "-i", str(path), "-map", "0:v:0", "-vf", f"scale={w}:{h}:flags=area,format=gray", "-fps_mode", "passthrough",
                          "-f", "rawvideo", "-pix_fmt", "gray", "-"], stdout=subprocess.PIPE)
    data = r.stdout.read()
    r.wait()
    n = len(data) // (w * h)
    if r.returncode or n == 0:
        raise EngineError(f"ffmpeg could not decode the picture of {path}")
    return np.frombuffer(data[:n * w * h], dtype=np.uint8).reshape(n, h, w)


def stage_seams(stage: Path | None) -> dict | None:
    if stage is None or not (Path(stage) / "film.html").is_file() or on_android():
        return None
    r = subprocess.run([*python(), str(FILM / "seams.py"), str(stage)], capture_output=True, text=True, timeout=180)
    if r.returncode:
        return {"error": (r.stderr.strip() or r.stdout.strip())[-300:]}
    lines = [l for l in r.stdout.splitlines() if l.startswith("{")]
    return json.loads(lines[-1]) if lines else None


def _expected(seams: dict | None, n: int) -> tuple[set[int], list[dict]]:
    marked: set[int] = set()
    rows = []
    if not seams or "seams" not in seams:
        return marked, rows
    for s in seams["seams"]:
        lo, hi = max(0, s["lo"] - SEAM_PAD), min(n - 1, s["hi"] + SEAM_PAD)
        if s["kind"] == "hard":
            lo, hi = max(0, s["at"] - SEAM_PAD), min(n - 1, s["at"] + SEAM_PAD)
        marked.update(range(lo, hi + 1))
        rows.append({"kind": s["kind"], "at": s["at"], "from": lo, "to": hi, "between": [s.get("prev"), s.get("next")]})
    return marked, rows


def scan(frames, fps: float, seams: dict | None) -> dict:
    import numpy as np
    f = frames.astype(np.float32)
    n = len(f)
    d = np.zeros(n, np.float32)
    d[1:] = np.abs(f[1:] - f[:-1]).mean(axis=(1, 2))
    skip = np.zeros(n, np.float32)
    skip[2:] = np.abs(f[2:] - f[:-2]).mean(axis=(1, 2))
    lum = f.mean(axis=(1, 2))
    base = float(np.median(d[1:])) if n > 2 else 0.0
    marked, expected = _expected(seams, n)
    known = seams is not None and "seams" in seams
    pops, jumps = [], []
    pop_floor = max(POP_FLOOR, POP_RATIO * base)
    jump_floor = max(JUMP_FLOOR, JUMP_RATIO * base)
    popped = set()
    for i in range(1, n - 1):
        a, b, c = float(d[i]), float(d[i + 1]), float(skip[i + 1])
        low = min(a, b)
        if low >= pop_floor and c <= POP_ISOLATION * low:
            excursion = abs(float(lum[i]) - (float(lum[i - 1]) + float(lum[i + 1])) / 2)
            sev = "critical" if excursion > 30 or low > 25 else ("high" if excursion > 12 else "medium")
            row = {"frame": i, "seconds": round(i / fps, 3), "severity": sev, "diff": round(low, 2), "luminance_jump": round(excursion, 1)}
            popped.update((i, i + 1))
            if i in marked:
                row["note"] = "inside a listed seam"
                row["severity"] = "expected"
            pops.append(row)
    for i in range(1, n):
        if float(d[i]) >= jump_floor and i not in popped and i not in marked:
            jumps.append({"frame": i, "seconds": round(i / fps, 3), "diff": round(float(d[i]), 2),
                          "severity": "high" if known else "medium", "note": "" if known else "no stage was given, so the film's own cuts could not be set aside"})
    runs, start = [], None
    for i in range(1, n + 1):
        still = i < n and float(d[i]) < FROZEN_EPS
        if still and start is None:
            start = i - 1
        elif not still and start is not None:
            length = i - start
            if length / fps >= FROZEN_WARN_S:
                runs.append({"from": start, "to": i - 1, "seconds": round(length / fps, 2), "at": round(start / fps, 2), "severity": "high" if length / fps >= FROZEN_HIGH_S else "medium"})
            start = None
    spread = f.std(axis=(1, 2))
    blanks, start = [], None
    for i in range(BLANK_EDGE, max(BLANK_EDGE, n - BLANK_EDGE) + 1):
        empty = i < n - BLANK_EDGE and float(spread[i]) < BLANK_SPREAD
        if empty and start is None:
            start = i
        elif not empty and start is not None:
            if i - start >= BLANK_RUN:
                blanks.append({"from": start, "to": i - 1, "seconds": round((i - start) / fps, 2), "at": round(start / fps, 2), "severity": "high"})
            start = None
    last = float(spread[-1]) if n else 0.0
    tail = float(d[-1]) if n > 1 else 0.0
    ending = "empty" if last < BLANK_SPREAD else ("moving" if tail >= max(ENDING_FLOOR, ENDING_RATIO * base) else "held")
    return {"frames": n, "typical_diff": round(base, 3), "energy": round(float(d[1:].mean()), 3) if n > 1 else 0.0, "pop_threshold": round(pop_floor, 2), "jump_threshold": round(jump_floor, 2), "seams_known": known,
            "pops": [p for p in pops if p["severity"] != "expected"], "pops_expected": [p for p in pops if p["severity"] == "expected"], "jumps": jumps,
            "expected_seams": expected, "frozen": runs, "blank": blanks, "ending": {"state": ending, "last_step": round(tail, 3)}}


def loop_metrics(frames, fps: float) -> dict:
    import numpy as np
    f = frames.astype(np.float32)
    n = len(f)
    step = lambda a, b: float(np.abs(a - b).mean())
    last_in, first_out, seam = step(f[-1], f[-2]), step(f[1], f[0]), step(f[-1], f[0])
    typical = float(np.median([step(f[i], f[i - 1]) for i in range(1, n)]))
    ref = max(last_in, first_out, typical, 0.05)
    excursion = max(step(f[i], f[0]) for i in range(1, n))
    period = None
    if n <= LOOP_MAX_FRAMES:
        small = f[:, ::4, ::4].reshape(n, -1)
        lags = range(max(6, n // 40), n // 2 + 1)
        dist = np.array([np.abs(small[k:] - small[:-k]).mean() for k in lags])
        if len(dist) > 4:
            floor = float(np.median(dist))
            idx = [j for j in range(1, len(dist) - 1) if dist[j] <= dist[j - 1] and dist[j] < dist[j + 1] and dist[j] < 0.5 * floor]
            if idx:
                k = list(lags)[idx[0]]
                cycles = n / k
                period = {"frames": k, "seconds": round(k / fps, 3), "cycles": round(cycles, 3), "whole": abs(cycles - round(cycles)) * k <= 1.0}
    notes, status = [], "pass"
    if seam > LOOP_SEAM_RATIO * ref + 0.3:
        status = "fail"
        notes.append(f"the step from the last frame to the first ({seam:.2f}) is much larger than the motion on either side ({last_in:.2f} in, {first_out:.2f} out): a visible jump at the loop point")
    if excursion < LOOP_EXCURSION_FLOOR:
        status = "fail"
        notes.append(f"nothing moves: the picture never differs from its first frame by more than {excursion:.2f}")
    if period and not period["whole"]:
        status = "fail"
        notes.append(f"a cycle of {period['frames']} frames repeats {period['cycles']} times in the {n}-frame shot, so the loop point lands mid-cycle")
    return {"status": status, "frames": n, "seam": round(seam, 3), "motion_in": round(last_in, 3), "motion_out": round(first_out, 3), "typical_step": round(typical, 3),
            "excursion": round(excursion, 3), "period": period, "notes": notes}


def _stage_for(path: Path, stage: Path | None) -> Path | None:
    if stage:
        return Path(stage)
    near = path.parent / "film" / path.stem
    return near if (near / "film.html").is_file() else None


def check_film(path: Path, stage: Path | None = None, target: str = "social", loop: bool | None = None, do_scan: bool = True) -> dict:
    path = Path(path).expanduser()
    if not path.is_file():
        raise EngineError(f"no such file: {path}")
    if target not in TARGETS:
        raise EngineError(f"target is one of {', '.join(TARGETS)}")
    info = probe(path)
    stage = _stage_for(path, stage)
    doc = profile = None
    if stage and (stage / "data.js").is_file():
        data = json.loads((stage / "data.js").read_text(encoding="utf-8").split("=", 1)[1].rstrip().rstrip(";"))
        doc = {"width": data["width"], "height": data["height"], "frames": data["frames"], "shots": data["shots"]}
        profile = ((data.get("motion") or {}).get("profile") or {}).get("name")
    comp = compliance(path, info, doc)
    report = {"file": str(path), "stage": str(stage) if stage else None, "compliance": comp, "mix": mix(path, info, target)}
    if loop is None:
        loop = bool(doc and doc["shots"] and all(s["type"] in LOOP_SCENES for s in doc["shots"])) or any(t in path.name for t in LOOP_TEMPLATES)
    if do_scan:
        video = comp["video"]
        frames = load_frames(path, video["width"], video["height"])
        seams = stage_seams(stage)
        if seams and "error" in seams:
            report["seams_error"] = seams["error"]
            seams = None
        report["scan"] = scan(frames, video["fps"], seams)
        band = REGISTER.get(profile)
        if band:
            e = report["scan"]["energy"]
            report["scan"]["register"] = {"profile": profile, "energy": e, "band": list(band), "within": band[0] <= e <= band[1]}
        if loop:
            report["loop"] = loop_metrics(frames, video["fps"])
    problems = [r["id"] for r in comp["checks"] if r["status"] == "fail"]
    if report["mix"]["status"] == "fail":
        problems.append("mix")
    sc = report.get("scan")
    if sc:
        problems += [f"pop@{p['frame']}" for p in sc["pops"] if p["severity"] in ("critical", "high")]
        problems += [f"jump@{j['frame']}" for j in sc["jumps"] if j["severity"] == "high"]
        problems += [f"blank@{b['from']}" for b in sc["blank"]]
    if report.get("loop", {}).get("status") == "fail":
        problems.append("loop-seam")
    report["problems"] = problems
    report["ok"] = not problems
    return report


def text(rep: dict) -> str:
    lines = [f"check-film {rep['file']}" + (f" (stage {rep['stage']})" if rep["stage"] else " (no stage found: the film's own cuts are not set aside)")]
    v = rep["compliance"].get("video")
    if v:
        lines.append(f"{v['width']}x{v['height']} at {v['fps']:g} fps, {v['frames']} frames, {v['seconds']:.2f} s, {v['bytes'] / 1e6:.1f} MB, {v['audio_streams']} audio track(s)")
    lines.append("export compliance")
    for r in rep["compliance"]["checks"]:
        lines.append(f"  {r['status']:<5s} {r['id']:<16s} {r['value']}" + ("" if r["status"] == "pass" else f"   (wanted {r['expected']})"))
    m = rep["mix"]
    lines.append(f"mix against the {m['target']} target: {m['status']}")
    if m.get("stereo"):
        s = m["stereo"]
        lines.append(f"  integrated {s['lufs']} LUFS, true peak {s['true_peak']} dBTP, LRA {s['lra']} LU" + (f", mono fold {m['mono']['lufs']} LUFS ({m['mono_fold_loss_lu']:+g} LU)" if m.get("mono") and m["mono"]["lufs"] is not None else ""))
    for layer in m.get("layers", []):
        lines.append(f"  layer {layer['index']} ({layer.get('title')}): {layer.get('lufs')} LUFS, peak {layer.get('true_peak')} dBTP")
    lines += [f"  {n}" for n in m.get("notes", [])]
    sc = rep.get("scan")
    if sc:
        lines.append(f"frame scan: {sc['frames']} frames, typical step {sc['typical_diff']}; {len(sc['pops'])} pops, {len(sc['jumps'])} unexplained jumps, "
                     f"{len(sc['frozen'])} frozen stretches; {len(sc['expected_seams'])} listed seams set aside ({len(sc['pops_expected'])} pops inside them)")
        lines += [f"  POP    frame {p['frame']} ({p['seconds']} s) {p['severity']}: step {p['diff']}, luminance {p['luminance_jump']}" for p in sc["pops"]]
        lines += [f"  JUMP   frame {j['frame']} ({j['seconds']} s) {j['severity']}: step {j['diff']} {j['note']}".rstrip() for j in sc["jumps"][:40]]
        lines += [f"  BLANK  {b['seconds']} s from {b['at']} s (frames {b['from']} to {b['to']}) with nothing on screen inside the film" for b in sc["blank"]]
        lines.append(f"  ending: the last frame is {sc['ending']['state']} (last step {sc['ending']['last_step']})" + ("; the film stops mid-motion, so the mark never registers" if sc["ending"]["state"] == "moving" else ""))
        if sc.get("register"):
            r = sc["register"]
            lines.append(f"  energy {r['energy']} against the {r['profile']} profile's band {r['band'][0]:g} to {r['band'][1]:g}: " + ("within" if r["within"] else "outside, so the picture moves more or less than the brief's feeling asks"))
        lines += [f"  FROZEN {r['seconds']} s from {r['at']} s (frames {r['from']} to {r['to']}) {r['severity']}" for r in sc["frozen"]]
    lp = rep.get("loop")
    if lp:
        lines.append(f"loop seam: {lp['status']}; last to first {lp['seam']} against {lp['motion_in']} in and {lp['motion_out']} out, excursion {lp['excursion']}"
                     + (f", cycle {lp['period']['seconds']} s x {lp['period']['cycles']}" if lp["period"] else ", no repeating cycle found"))
        lines += [f"  {n}" for n in lp["notes"]]
    lines.append("result: " + ("clean" if rep["ok"] else "problems: " + ", ".join(rep["problems"])))
    return "\n".join(lines)
