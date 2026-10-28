import shutil
import subprocess
from pathlib import Path

from .. import EngineError, qa, stage
from .base import Output
from .film import Film

LOOP_SCENES = {"hero-loop", "ambient-loop", "cover-loop"}
GIF_BUDGET_KB = 3000
WEBM_BUDGET_KB = 1500
GIF_LADDER = [(480, 15), (480, 12), (400, 12), (400, 10), (320, 10), (256, 8)]
WEBM_CRF = [33, 37, 41, 45]
WEBM_WIDTH = 960
FLICKER_RATIO = 1.5


def _ffmpeg(args: list[str]) -> None:
    exe = shutil.which("ffmpeg")
    if not exe:
        raise EngineError("ffmpeg is not on the PATH; the loop export needs it")
    r = subprocess.run([exe, "-loglevel", "error", "-y", *args], capture_output=True, text=True)
    if r.returncode:
        raise EngineError(f"ffmpeg could not write the loop: {r.stderr.strip()[-300:]}")


def is_loop(doc: dict) -> bool:
    return all(s["type"] in LOOP_SCENES for s in doc["shots"]) or (doc.get("template") or {}).get("id") in qa.LOOP_TEMPLATES


def poster_time(doc: dict, loop: bool) -> float:
    if loop:
        return 0.0
    last = doc["shots"][-1]
    tail = (last.get("transition") or {}).get("out", 0)
    return max(0, doc["frames"] - 1 - tail - 2) / doc["fps"]


def gif(src: Path, out: Path, budget_kb: int, ladder: list[tuple[int, int]]) -> dict:
    tries = []
    for width, fps in ladder:
        graph = (f"fps={fps},scale={width}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none")
        _ffmpeg(["-i", str(src), "-an", "-filter_complex", graph, "-loop", "0", str(out)])
        kb = out.stat().st_size / 1024
        tries.append({"width": width, "fps": fps, "kb": round(kb, 1)})
        if kb <= budget_kb:
            return {"file": str(out), "kb": round(kb, 1), "within_budget": True, "width": width, "fps": fps, "tries": tries}
    return {"file": str(out), "kb": tries[-1]["kb"], "within_budget": False, "width": ladder[-1][0], "fps": ladder[-1][1], "tries": tries}


def webm(src: Path, out: Path, budget_kb: int, width: int) -> dict:
    tries = []
    for crf in WEBM_CRF:
        _ffmpeg(["-i", str(src), "-an", "-vf", f"scale={width}:-2:flags=lanczos", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", str(crf), "-pix_fmt", "yuv420p",
                 "-row-mt", "1", "-deadline", "good", "-cpu-used", "2", str(out)])
        kb = out.stat().st_size / 1024
        tries.append({"crf": crf, "kb": round(kb, 1)})
        if kb <= budget_kb:
            return {"file": str(out), "kb": round(kb, 1), "within_budget": True, "width": width, "crf": crf, "tries": tries}
    return {"file": str(out), "kb": tries[-1]["kb"], "within_budget": False, "width": width, "crf": WEBM_CRF[-1], "tries": tries}


class Loop(Output):
    name = "loop"
    label = "Loop"
    makes = "a looping GIF and a silent WebM web loop with a poster frame, from the film renderer, for loop templates or any cut"

    def detect(self) -> dict:
        found = Film().detect()
        if found.get("available") and not shutil.which("ffmpeg"):
            return {"available": False, "reason": "ffmpeg is not on the PATH"}
        return found

    def realise(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        kind = options.get("format") or "gif"
        if kind not in ("gif", "webm", "both"):
            raise EngineError("format is gif, webm or both")
        key = stage.key(doc)
        loop = is_loop(doc)
        builds = Path(kit_folder) / "builds"
        target = Path(options["out"]).expanduser() if options.get("out") else builds / "loops"
        target.mkdir(parents=True, exist_ok=True)
        notes = []
        if options.get("source"):
            src = Path(options["source"]).expanduser()
            if not src.is_file():
                raise EngineError(f"no such source film: {src}")
        else:
            src = builds / f"{key}.loop-source.mp4"
            made = Film().realise(dict(doc, bed=None), Path(kit_folder), {"out": str(src), "sfx": False, "blur": int(options.get("blur") or 1), "crf": 16,
                                                                           "progress": options.get("progress"), "register": options.get("register")})
            src = Path(made["file"])
        if not loop:
            notes.append("this cut is not a loop scene: the picture will jump from its last frame to its first each time round")
        result = {"output": self.name, "key": key, "loop": loop, "source": str(src), "files": {}, "notes": notes}
        budget = options.get("budget_kb")
        if kind in ("gif", "both"):
            width, fps = options.get("width"), options.get("fps")
            ladder = [(int(width or GIF_LADDER[0][0]), int(fps or GIF_LADDER[0][1]))] if width or fps else GIF_LADDER
            result["files"]["gif"] = gif(src, target / f"{key}.gif", int(budget or GIF_BUDGET_KB), ladder)
        if kind in ("webm", "both"):
            result["files"]["webm"] = webm(src, target / f"{key}.webm", int(budget or WEBM_BUDGET_KB), int(options.get("width") or WEBM_WIDTH))
        at = options.get("poster_at")
        at = poster_time(doc, loop) if at is None else float(at)
        poster = target / f"{key}.poster.png"
        _ffmpeg(["-ss", f"{at:.3f}", "-i", str(src), "-frames:v", "1", str(poster)])
        result["poster"] = {"file": str(poster), "at": round(at, 3), "note": "the held frame: use it as the still for reduced-motion visitors and as the cover before the loop plays"}
        for fmt, row in result["files"].items():
            if not row["within_budget"]:
                notes.append(f"the {fmt} is {row['kb']:.0f} KB, over its budget even at its smallest setting; shorten the loop or lower the width")
        check = {}
        for fmt, row in result["files"].items():
            vp = qa.probe(Path(row["file"]))["streams"][0]
            frames = qa.load_frames(Path(row["file"]), vp["width"], vp["height"])
            m = qa.loop_metrics(frames, row["fps"] if fmt == "gif" else 30.0)
            check[fmt] = {"seam": m["seam"], "motion_in": m["motion_in"], "motion_out": m["motion_out"], "excursion": m["excursion"], "status": m["status"] if loop else "not a loop",
                          "notes": m["notes"] if loop else []}
        result["loop_check"] = check
        notes.append("some upload tools turn a GIF into a still: open the final link and confirm it still moves; a loop longer than a few seconds on a page needs a pause control")
        return result
