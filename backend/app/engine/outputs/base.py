import hashlib
import json
import os
import shlex
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from ... import formportal_paths
from ...android_guard import on_android, program
from .. import EngineError

PORTAL_CHANNELS = ("stable", "beta", "nightly")
PORTAL_DEPTH = 5
PICTURE = {"image", "video", "take", "still-set", "logo"}
HOLD_SECONDS = 30
END_CARD = {"logo": (17.6, -18.1, 0, 14), "name": (9.26, -1.0, 5, 12), "by": (2.41, 5.6, 10, 12), "url": (2.41, 12.4, 16, 12), "licence": (1.85, 16.5, 22, 12)}
HEADLINE = (11.1, -4.6)
INSETS = {"take-card": ("take", 72), "feature-card": ("take", 72), "agent-session": ("take", 64), "app-reveal": ("take", 80), "consent": ("take", 64),
          "end-card": ("logo", 24), "platform-windows": ("still", 60)}
ROW_MAX = 6
ROW_CHARS = 90
PAIRED = {"faq": ("questions", "answers"), "use-case": ("names", "lines")}
LIST_SKIP = {"status", "cycle"}
SLOT_SKIP = {"use-case": {"takes"}}
LISTED = {"kinetic", "faq", "use-case", "transition", "cli-session", "keycaps", "keynote-lines", "quote-reel", "roadmap", "issue-stack", "speaker-card", "agenda-list",
          "name-grid", "logo-grid", "dont-list", "screenshot-overview", "list-reveal", "talking-head", "icon-grid", "theme-wipe"}
LISTY = {"names", "items", "lines", "quotes", "issues", "speakers", "commands", "combos", "notes", "questions", "answers"}
TILES = {"choice", "theme-wipe"}
TILE_LABELS = {"choice": ("left_label", "right_label"), "theme-wipe": ("names",)}
CHARTS = {"chart", "bar-race", "line-growth"}
TEXT_ORDER = ("lead", "title", "name", "title_short", "sub", "by", "url", "licence", "tag", "pills", "names", "labels")
TYPE_ORDER = {"signup-card": ("title", "when", "where", "cta", "url"), "session-card": ("title", "when", "where")}


def _platform_data(app: str) -> Path:
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / app
    if os.name == "nt":
        return Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / app
    return Path(os.environ.get("XDG_DATA_HOME", str(Path.home() / ".local" / "share"))) / app


def _engine_under(folder: Path, exe: str) -> Path | None:
    if not folder.is_dir():
        return None
    for top, dirs, files in os.walk(folder):
        if exe in files:
            return Path(top) / exe
        if len(Path(top).relative_to(folder).parts) >= PORTAL_DEPTH:
            dirs.clear()
    return None


@dataclass
class Peer:
    app: str
    label: str
    port: int
    header: str
    records: list[Callable[[], Path | None]] = field(default_factory=list)

    def _env(self, name: str) -> str:
        return os.environ.get(f"{self.app.upper()}_{name}", "").strip()

    def request(self, method: str, url: str, body=None, timeout: float = 60.0, raw: bool = False):
        data = json.dumps(body).encode() if body is not None else None
        headers = {self.header: "1", f"x-{self.app}-source": "formpromo"}
        if data is not None:
            headers["content-type"] = "application/json"
        req = urllib.request.Request(url, data=data, method=method, headers=headers)
        with urllib.request.urlopen(req, timeout=timeout) as r:
            out = r.read()
        return out if raw else json.loads(out.decode() or "null")

    def health(self, url: str) -> dict | None:
        try:
            body = self.request("GET", f"{url}/api/health", timeout=1.5)
            return body if isinstance(body, dict) else {"status": "ok"}
        except (urllib.error.URLError, OSError, ValueError):
            return None

    def locate(self) -> dict:
        candidates = []
        if self._env("URL"):
            candidates.append(("environment", self._env("URL").rstrip("/")))
        for record in self.records:
            try:
                path = record()
                if path and path.is_file():
                    url = json.loads(path.read_text(encoding="utf-8")).get("url")
                    if isinstance(url, str) and url.startswith("http://127.0.0.1:"):
                        candidates.append(("engine.json", url.rstrip("/")))
            except (OSError, ValueError):
                continue
        candidates.append(("default port", f"http://127.0.0.1:{self.port}"))
        for how, url in candidates:
            if not url.startswith(("http://127.0.0.1:", "http://localhost:")):
                continue
            found = self.health(url)
            if found:
                return {"app": self.app, "running": True, "url": url, "found": how, "version": found.get("version")}
        return {"app": self.app, "running": False, "url": None, "canStart": self.command() is not None}

    def command(self) -> list[str] | None:
        if on_android():
            return None
        named = self._env("ENGINE")
        if named:
            return shlex.split(named, posix=os.name != "nt")
        exe = f"{self.app}-engine" + (".exe" if os.name == "nt" else "")
        found = shutil.which(exe)
        if found:
            return [found]
        for folder in [formportal_paths.install_path(self.app, channel) for channel in PORTAL_CHANNELS] + [formportal_paths.apps_folder(self.app) / self.app]:
            hit = _engine_under(folder, exe) if folder else None
            if hit:
                return [str(hit)]
        places: list[Path] = []
        if sys.platform == "darwin":
            places += [Path("/Applications") / f"{self.app}.app" / "Contents" / "MacOS" / exe, Path.home() / "Applications" / f"{self.app}.app" / "Contents" / "MacOS" / exe]
        elif os.name == "nt":
            for base in (os.environ.get("LOCALAPPDATA"), os.environ.get("ProgramFiles")):
                if base:
                    places += [Path(base) / self.app / exe, Path(base) / "Programs" / self.app / exe]
        else:
            places += [Path("/usr/bin") / exe, Path("/usr/lib") / self.app / exe, Path("/opt") / self.app / exe]
        return next(([str(p)] for p in places if p.is_file()), None)

    def need(self, logs: Path, wait: float = 90.0, extra: dict | None = None) -> dict:
        where = self.locate()
        if where["running"]:
            return where
        cmd = self.command()
        if not cmd:
            raise EngineError(f"{self.label} is not running and is not installed on this computer (looked for {self.app}-engine on the PATH, in FormPortal's apps "
                              f"folder and in the usual install folders; {self.app.upper()}_ENGINE names it). FormPortal can install {self.label}; or open it and try again.")
        logs.mkdir(parents=True, exist_ok=True)
        log = logs / f"{self.app}-engine.log"
        env = {**{k: v for k, v in os.environ.items() if not k.startswith("FORMPROMO_")}, **(extra or {})}
        with open(log, "ab") as out:
            proc = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=out, stderr=subprocess.STDOUT, env=env,
                                    creationflags=0x08000000 if os.name == "nt" else 0, start_new_session=os.name != "nt")
        end = time.monotonic() + wait
        while time.monotonic() < end:
            where = self.locate()
            if where["running"]:
                return {**where, "started": True, "pid": proc.pid}
            if proc.poll() is not None:
                raise EngineError(f"{self.label}'s engine stopped as it started (code {proc.returncode}); see {log}")
            time.sleep(0.5)
        raise EngineError(f"{self.label}'s engine did not answer within {int(wait)} s; see {log}")


class Output:
    name = ""
    label = ""
    makes = ""

    def detect(self) -> dict:
        return {"available": True}

    def describe(self) -> dict:
        return {"name": self.name, "label": self.label, "makes": self.makes, **self.detect()}

    def realise(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        raise NotImplementedError


def asset_map(doc: dict, kit_folder: Path) -> dict[str, dict]:
    out = {}
    for a in doc.get("assets", []):
        path = Path(a["path"])
        out[a["id"]] = {**a, "file": path if path.is_absolute() else (kit_folder / path)}
    return out


def _frames_of(folder: Path) -> list[Path]:
    sub = folder / "f" if (folder / "f").is_dir() else folder
    return sorted(p for p in sub.iterdir() if p.suffix.lower() in (".jpg", ".jpeg", ".png"))


def _concat_line(path: Path) -> str:
    escaped = path.as_posix().replace("'", "'\\''")
    return f"file '{escaped}'\n"


def media_file(asset: dict, cache: Path, fps: int) -> tuple[Path | None, str]:
    file, kind = Path(asset["file"]), asset["kind"]
    if kind in ("image", "video", "audio", "logo") and file.is_file():
        if file.suffix.lower() == ".svg":
            return None, f"{asset['id']} is an SVG, which the hosts do not import; add a PNG of it to the kit"
        return file, ""
    if kind in ("take", "still-set") and file.is_dir():
        frames = _frames_of(file)
        if not frames:
            return None, f"{asset['id']} has no frames in {file}"
        if kind == "still-set":
            return frames[0], ""
        digest = hashlib.sha256("\n".join(f"{p.name}:{p.stat().st_size}" for p in frames).encode()).hexdigest()[:12]
        out = cache / f"{asset['id']}-{digest}-hold.mp4"
        part = out.with_suffix(".partial.mp4")
        if not out.is_file() or not out.stat().st_size:
            ffmpeg = program("ffmpeg")
            if not ffmpeg:
                return None, f"{asset['id']} is a take of frames, and turning it into a clip needs ffmpeg on the PATH"
            cache.mkdir(parents=True, exist_ok=True)
            listing = cache / f"{asset['id']}-{digest}.txt"
            timed = file / "concat.txt"
            if timed.is_file():
                listing.write_text("".join(_concat_line(file / line[6:-1]) if line.startswith("file '") else line + "\n"
                                           for line in timed.read_text(encoding="utf-8").splitlines()), encoding="utf-8")
            else:
                listing.write_text("".join(f"{_concat_line(p)}duration {1 / fps:.6f}\n" for p in frames), encoding="utf-8")
            r = subprocess.run([ffmpeg, "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(listing), "-r", str(fps),
                                "-vf", f"crop=trunc(iw/2)*2:trunc(ih/2)*2:0:0,tpad=stop_mode=clone:stop_duration={HOLD_SECONDS}", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", str(part)],
                               capture_output=True, text=True)
            listing.unlink(missing_ok=True)
            if r.returncode:
                part.unlink(missing_ok=True)
                return None, f"{asset['id']}: ffmpeg could not make a clip of its frames ({r.stderr.strip()[-200:]})"
            os.replace(part, out)
        return out, ""
    return None, f"{asset['id']} is not on disk at {file}"


def _refs(value) -> list[dict]:
    refs = [v for v in value if isinstance(v, dict)] if isinstance(value, list) else [value] if isinstance(value, dict) else []
    return [{**r, "asset": a} for r in refs for a in (r["asset"] if isinstance(r.get("asset"), list) else [r.get("asset")])]


def _end_card(shot_id: str, start: float, seconds: float, fps: int, pictures: list, texts: list, fade_out: float, W: int, H: int) -> list[dict]:
    unit = min(W, H) / H
    out = []
    for name, asset in pictures[:1]:
        size, y, delay, fade = END_CARD["logo"]
        out.append({"shot": shot_id, "kind": "picture", "lane": "inset", "slot": name, "asset": asset, "start": start, "duration": seconds,
                    "scale": size, "x": 0, "y": y * unit, "fade_in": fade / fps, "fade_out": fade_out})
    for name, text, claim in texts:
        if name not in END_CARD:
            continue
        size, y, delay, fade = END_CARD[name]
        late = min(delay / fps, seconds / 2)
        out.append({"shot": shot_id, "kind": "text", "lane": "title" if name == "name" else "line", "slot": name, "text": text, "claim": claim,
                    "start": start + late, "duration": seconds - late, "size": size, "x": 0, "y": y * unit, "fade_in": fade / fps, "fade_out": fade_out,
                    "tone": "dim" if name in ("by", "licence") else ("mono" if name == "url" else "text"), "typed": False})
    return out


EVIDENCE_LABEL = {"sample": "Illustrative data", "target": "Target, not a result"}
CHART = {"left": -38.0, "width": 76.0, "base": 24.0, "height": 34.0, "title": -34.0, "label": -26.0, "claim": -21.0}
CAPTION_Y = (36.0, 18.0)


def _number(value) -> str:
    if isinstance(value, float) and value == int(value):
        value = int(value)
    return str(value)


def _slot_text(shot: dict, name: str) -> str:
    for r in _refs((shot.get("slots") or {}).get(name)):
        if isinstance(r.get("text"), str) and r["text"].strip():
            return r["text"].strip()
    return ""


def _chart(shot: dict, start: float, seconds: float, fade_in: float, fade_out: float, W: int, H: int) -> tuple[list[dict], list[str]]:
    sid = shot["id"]
    kind = shot["type"]
    claim = next((r for r in _refs((shot.get("slots") or {}).get("claim")) if isinstance(r.get("data"), dict)), None)
    points = [p for p in ((claim or {}).get("data") or {}).get("points", []) if isinstance(p, dict) and isinstance(p.get("value"), (int, float))]
    if not claim or not points:
        return [], [f"{sid}: the {kind} scene has no data points, so only its text is carried"]
    data = claim["data"]
    unit = data.get("unit") or ""
    sentence = claim.get("text") if isinstance(claim.get("text"), str) else ""
    title = (_slot_text(shot, "title") if kind != "chart" else "") or data.get("title") or sentence
    n = len(points)
    top = max(max(p["value"] for p in points), 0)
    step = CHART["width"] / n
    wide = min(step * 0.62, 12.0)
    label_size = round(max(1.8, min(2.8, 22.0 / n)), 2)
    out = []

    def text(slot, value, size, x, y, lane, tone="text", delay=0.0, claimed=None):
        late = min(delay, seconds / 2)
        out.append({"shot": sid, "kind": "text", "lane": lane, "slot": slot, "text": value, "claim": claimed, "start": start + late, "duration": seconds - late,
                    "size": size, "x": x, "y": y, "fade_in": max(fade_in, 0.3 if late else 0), "fade_out": fade_out,
                    "tone": tone, "typed": False, "rise": None, "fixed": True})

    text("title", title, 6.0, 0, CHART["title"], "title", claimed=claim.get("claim") or "chart")
    note = EVIDENCE_LABEL.get(claim.get("evidence"), "")
    if note:
        text("evidence", note, 3.0, 0, CHART["label"], "line", "dim")
    if sentence and sentence != title:
        text("claim", sentence, 3.4, 0, CHART["claim"], "line", "dim", claimed=claim.get("claim") or "chart")
    for k, p in enumerate(points):
        cx = CHART["left"] + step * (k + 0.5)
        height = CHART["height"] * max(p["value"], 0) / top if top > 0 else 0
        delay = 0.4 + k * min(0.18, 1.2 / n)
        shown = p["shown"] if isinstance(p.get("shown"), str) else _number(p["value"]) + (f" {unit}" if unit else "")
        last = k == n - 1
        if height > 0 and kind == "line-growth":
            late = min(delay, seconds / 2)
            dot = 1.8
            out.append({"shot": sid, "kind": "shape", "lane": "bars", "slot": f"point {k + 1}", "start": start + late, "duration": seconds - late,
                        "x": cx, "y": CHART["base"] - height, "w": dot, "h": dot * W / H, "fade_in": 0.3, "fade_out": fade_out,
                        "tone": "accent" if last else "bar", "target": claim.get("evidence") == "target"})
        elif height > 0:
            late = min(delay, seconds / 2)
            out.append({"shot": sid, "kind": "shape", "lane": "bars", "slot": f"bar {k + 1}", "start": start + late, "duration": seconds - late,
                        "x": cx, "y": CHART["base"] - height / 2, "w": wide, "h": height, "fade_in": 0.3, "fade_out": fade_out,
                        "tone": "accent" if last else "bar", "target": claim.get("evidence") == "target"})
        text(f"value {k + 1}", shown, 3.6, cx, CHART["base"] - height - 3.4, "line", "accent" if last else "text", delay)
        text(f"label {k + 1}", str(p.get("label", "")), label_size, cx, CHART["base"] + 3.2, "line", "dim", delay)
    if kind == "bar-race":
        for slot, size, y, tone in (("source", 2.6, 33.0, "dim"), ("takeaway", 3.8, 38.5, "text")):
            if _slot_text(shot, slot):
                text(slot, _slot_text(shot, slot), size, 0, y, "line", tone, 0.4 + n * min(0.18, 1.2 / n))
    if kind == "line-growth":
        if _slot_text(shot, "label"):
            text("caption", _slot_text(shot, "label"), 3.4, 0, -28.0, "line", "dim")
        notes = [_row(x) for x in _listed((shot.get("slots") or {}).get("notes"))][:3]
        for i, note in enumerate(notes):
            text(f"note {i + 1}", note, 2.8, 0, 33.0 + i * 4.6, "line", "dim", 0.4 + n * min(0.18, 1.2 / n))
    return out, []


def _listed(value) -> list[str]:
    for r in _refs(value):
        t = r.get("text")
        if isinstance(t, list):
            return [x for x in t if isinstance(x, str) and x.strip()]
        if isinstance(t, str) and "\n" in t.strip():
            return [x for x in t.split("\n") if x.strip()]
    return []


def _row(text: str) -> str:
    parts = [p.strip() for p in text.split("|") if p.strip()]
    line = " - ".join(parts[:2]) if parts else text.strip()
    return line if len(line) <= ROW_CHARS else line[:ROW_CHARS - 3].rstrip() + "..."


def _rows(items: list[str]) -> list[str]:
    rows = [_row(x) for x in items]
    if len(rows) > ROW_MAX:
        per = -(-len(rows) // ROW_MAX)
        rows = [_row("  ·  ".join(rows[i:i + per])) for i in range(0, len(rows), per)][:ROW_MAX]
    return rows


def _claim_points(value) -> tuple[dict | None, list[dict]]:
    claim = next((r for r in _refs(value) if isinstance(r.get("data"), dict)), None)
    points = [p for p in ((claim or {}).get("data") or {}).get("points", []) if isinstance(p, dict) and isinstance(p.get("value"), (int, float))]
    return claim, points


def _shown(p: dict, unit: str = "") -> str:
    return p["shown"] if isinstance(p.get("shown"), str) else _number(p["value"]) + (f" {unit}" if unit else "")


def _kpi(shot: dict, start: float, seconds: float, fade_in: float, fade_out: float) -> tuple[list[dict], list[str]]:
    sid = shot["id"]
    slots = shot.get("slots") or {}
    tiles = []
    for k in range(1, 9):
        claim, points = _claim_points(slots.get(f"tile{k}"))
        if claim and points:
            data = claim["data"]
            tiles.append({"id": claim.get("claim"), "label": data.get("title") or (claim.get("text") or ""), "value": _shown(points[-1], data.get("unit") or ""),
                          "evidence": claim.get("evidence")})
    tiles = tiles[:6]
    if not tiles:
        return [], [f"{sid}: the kpi-tiles scene has no tile with data points, so only its text is carried"]
    out = []

    def text(slot, value, size, x, y, lane, tone="text", delay=0.0, claimed=None):
        late = min(delay, seconds / 2)
        out.append({"shot": sid, "kind": "text", "lane": lane, "slot": slot, "text": value, "claim": claimed, "start": start + late, "duration": seconds - late,
                    "size": size, "x": x, "y": y, "fade_in": max(fade_in, 0.3 if late else 0), "fade_out": fade_out, "tone": tone, "typed": False, "rise": None, "fixed": True})

    if _slot_text(shot, "title"):
        text("title", _slot_text(shot, "title"), 6.0, 0, CHART["title"], "title")
    note = next((EVIDENCE_LABEL[t["evidence"]] for t in tiles if t["evidence"] in EVIDENCE_LABEL), "")
    if note:
        text("evidence", note, 3.0, 0, CHART["label"], "line", "dim")
    cols = 3 if len(tiles) > 4 else 2
    rows = -(-len(tiles) // cols)
    gap = 2.0
    w, h = (CHART["width"] - gap * (cols - 1)) / cols, (CHART["height"] + 6.0 - gap * (rows - 1)) / rows
    focus = _slot_text(shot, "focus") or (tiles[0]["id"] or "")
    for k, t in enumerate(tiles):
        cx = CHART["left"] + w / 2 + (k % cols) * (w + gap)
        cy = -20.0 + h / 2 + (k // cols) * (h + gap)
        delay = 0.3 + k * 0.15
        late = min(delay, seconds / 2)
        out.append({"shot": sid, "kind": "shape", "lane": "bars", "slot": f"tile {k + 1}", "start": start + late, "duration": seconds - late, "x": cx, "y": cy, "w": w, "h": h,
                    "fade_in": 0.3, "fade_out": fade_out, "tone": "accent" if t["id"] == focus else "bar", "target": False})
        text(f"value {k + 1}", t["value"], round(min(7.0, h * 0.34), 2), cx, cy - h * 0.1, "line", "accent" if t["id"] == focus else "text", delay, t["id"])
        text(f"label {k + 1}", t["label"], round(min(2.8, h * 0.13), 2), cx, cy + h * 0.28, "line", "dim", delay)
    return out, []


def _table(shot: dict, start: float, seconds: float, fade_in: float, fade_out: float, W: int, H: int) -> tuple[list[dict], list[str]]:
    sid = shot["id"]
    slots = shot.get("slots") or {}
    rows = []
    for k in range(1, 9):
        claim, points = _claim_points(slots.get(f"row{k}"))
        if claim and points:
            rows.append((claim, points[:3]))
    rows = rows[:6]
    if not rows:
        return [], [f"{sid}: the compare-table scene has no row with data points, so only its text is carried"]
    out = []

    def text(slot, value, size, x, y, lane, tone="text", delay=0.0, claimed=None):
        late = min(delay, seconds / 2)
        out.append({"shot": sid, "kind": "text", "lane": lane, "slot": slot, "text": value, "claim": claimed, "start": start + late, "duration": seconds - late,
                    "size": size, "x": x, "y": y, "fade_in": max(fade_in, 0.3 if late else 0), "fade_out": fade_out, "tone": tone, "typed": False, "rise": None, "fixed": True})

    if _slot_text(shot, "title"):
        text("title", _slot_text(shot, "title"), 6.0, 0, CHART["title"], "title")
    note = next((EVIDENCE_LABEL[c["evidence"]] for c, _ in rows if c.get("evidence") in EVIDENCE_LABEL), "")
    if note:
        text("evidence", note, 3.0, 0, CHART["label"], "line", "dim")
    cols = max(len(p) for _, p in rows)
    wide = W >= H * 1.3
    cell_x = [38.0 - (cols - 1) * 18.0 + j * 18.0 for j in range(cols)] if wide else [(j - (cols - 1) / 2) * 30.0 for j in range(cols)]
    top = -18.0
    step = min(7.0, 44.0 / (len(rows) + 1)) if wide else min(11.0, 52.0 / (len(rows) + 1))
    for j, p in enumerate(rows[0][1]):
        text(f"column {j + 1}", str(p.get("label", "")), 2.8 if wide else 2.4, cell_x[j], top, "line", "accent" if j == 0 else "dim", 0.2)
    for i, (claim, points) in enumerate(rows):
        y = top + step * (i + 1)
        delay = 0.4 + i * 0.2
        feature = claim.get("text") if isinstance(claim.get("text"), str) else ""
        text(f"row {i + 1}", feature if len(feature) <= 36 else feature[:33].rstrip() + "...", 3.0 if wide else 3.4, -20.0 if wide else 0.0,
             y if wide else y - step * 0.22, "line", "text", delay, claim.get("claim"))
        for j, p in enumerate(points):
            yes = p["value"] > 0
            cell = p["shown"] if isinstance(p.get("shown"), str) and p["shown"].strip() else ("Yes" if yes else "No")
            text(f"cell {i + 1}.{j + 1}", cell, 3.0 if wide else 2.6, cell_x[j], y if wide else y + step * 0.22, "line", "accent" if yes else "dim", delay)
    if _slot_text(shot, "takeaway"):
        text("takeaway", _slot_text(shot, "takeaway"), 3.8, 0, 40.0, "line", "text", 0.4 + len(rows) * 0.2)
    return out, []


def _tiles(shot: dict, pictures: list, texts: list, start: float, seconds: float, fade_in: float, fade_out: float, W: int, H: int) -> list[dict]:
    sid = shot["id"]
    n = min(3, len(pictures))
    tall = H > W * 1.1
    out = []
    spots = []
    for i, (name, asset) in enumerate(pictures[:n]):
        c = i - (n - 1) / 2
        x, y, scale = (0.0, c * (32.0 if n == 3 else 31.0), 94.0) if tall else (c * (50.0 if n == 2 else 33.0), -2.0, 47.0 if n == 2 else 31.0)
        spots.append((x, y))
        out.append({"shot": sid, "kind": "picture", "lane": "inset", "slot": name, "asset": asset, "start": start, "duration": seconds,
                    "scale": scale, "x": x, "y": y, "fade_in": fade_in, "fade_out": fade_out})
    labels = []
    for slot, text, claim in texts:
        if slot in TILE_LABELS.get(shot["type"], ()):
            labels += [p.strip() for p in text.split("|") if p.strip()] if slot == "names" else [text]
    rest = [t for t in texts if t[0] not in ("names", "left_label", "right_label")]

    def add(slot, text, lane, size, x, y, claim=None, tone="text"):
        out.append({"shot": sid, "kind": "text", "lane": lane, "slot": slot, "text": text, "claim": claim, "start": start, "duration": seconds, "size": size, "x": x, "y": y,
                    "fade_in": fade_in, "fade_out": fade_out, "tone": tone, "typed": False, "rise": None})

    title = next((t for t in rest if t[0] == "title"), None)
    if title:
        add(title[0], title[1], "title", 6.5, 0, -40.0 if not tall else -42.0, title[2])
    for i, label in enumerate(labels[:n]):
        add(f"label {i + 1}", label, "line", 3.6, spots[i][0], spots[i][1] + (12.0 if tall else 28.0), None, "dim")
    below = [t for t in rest if t[0] != "title"][:2]
    for i, (slot, text, claim) in enumerate(below):
        add(slot, text, "line", 4.2 if i == 0 else 3.4, 0, 40.0 + i * 5.0, claim, "text" if i == 0 else "dim")
    return out


def _captions(doc: dict) -> list[dict]:
    pages = (doc.get("captions") or {}).get("pages") or []
    y = CAPTION_Y[1] if doc["height"] > doc["width"] else CAPTION_Y[0]
    out = []
    for i, page in enumerate(pages):
        words = " ".join(w["w"] for w in page.get("words", []) if w.get("w"))
        if not words or page["t1"] <= page["t0"]:
            continue
        out.append({"shot": "captions", "kind": "text", "lane": "caption", "slot": f"caption {i + 1}", "text": words, "claim": None, "start": page["t0"],
                    "duration": page["t1"] - page["t0"], "size": 4.2, "x": 0, "y": y,
                    "fade_in": 0, "fade_out": 0, "tone": "text", "typed": False, "rise": None, "fixed": True})
    return out


def typing_steps(text: str, frames: int) -> int:
    return len(text) if len(text) < frames else int(frames * 0.6)


def plan(doc: dict) -> dict:
    fps = doc["fps"]
    kinds = {a["id"]: a["kind"] for a in doc.get("assets", [])}
    layers = []
    notes = []
    for n, shot in enumerate(doc["shots"]):
        start, seconds = shot["start"] / fps, shot["frames"] / fps
        ahead = doc["shots"][n + 1]["type"] if n + 1 < len(doc["shots"]) else None
        typed = shot["type"] == "headline" and ahead in (None, "end-card")
        fade_in = (shot.get("transition") or {}).get("in", 0) / fps
        fade_out = (shot.get("transition") or {}).get("out", 0) / fps
        slots = shot.get("slots") or {}
        inset_slot, inset_scale = INSETS.get(shot["type"], (None, 0))
        pictures, texts, lists = [], [], []
        for name, value in slots.items():
            if name in SLOT_SKIP.get(shot["type"], ()):
                continue
            for ref in _refs(value):
                if ref.get("asset") and kinds.get(ref["asset"]) in PICTURE:
                    pictures.append((name, ref["asset"]))
                elif isinstance(ref.get("text"), list) or (isinstance(ref.get("text"), str) and "\n" in ref["text"].strip() and name in LISTY and shot["type"] in LISTED):
                    if shot["type"] in LISTED and name not in LIST_SKIP and _listed(value):
                        lists.append((name, _listed(value)))
                elif isinstance(ref.get("text"), str) and ref["text"].strip():
                    texts.append((name, ref["text"], ref.get("claim")))
        if shot["type"] == "choice":
            pics = [a for nm, a in pictures if nm == "pics"]
            named = {nm: a for nm, a in reversed(pictures) if nm != "pics"}
            ia = max(1, len(pics) // 2 - 1) if len(pics) > 1 else 0
            ib = max(0, ia - 1)
            sides = [named.get("left") or (pics[ia] if ia < len(pics) else None) or named.get("cleft"),
                     named.get("right") or (pics[ib] if ib < len(pics) else None) or named.get("cright")]
            pictures = [(nm, a) for nm, a in zip(("left", "right"), sides) if a]
        if shot["type"] in PAIRED:
            qn, an = PAIRED[shot["type"]]
            same = [s for s in doc["shots"] if s["type"] == shot["type"]]
            k = next(i for i, s in enumerate(same) if s is shot)
            qs, ans = dict(lists).get(qn, []), dict(lists).get(an, [])
            lists = [x for x in lists if x[0] not in (qn, an)]
            if k < len(qs):
                texts = [t for t in texts if t[0] != "title"] + [("title", _row(qs[k]), None)]
            if k < len(ans):
                texts = [t for t in texts if t[0] != "sub"] + [("sub", _row(ans[k]), None)]
        if shot["type"] == "end-card":
            layers += _end_card(shot["id"], start, seconds, fps, pictures, texts, fade_out, doc["width"], doc["height"])
            continue
        if shot["type"] in CHARTS or shot["type"] in ("kpi-tiles", "compare-table"):
            if shot["type"] in CHARTS:
                drawn, why = _chart(shot, start, seconds, fade_in, fade_out, doc["width"], doc["height"])
            elif shot["type"] == "kpi-tiles":
                drawn, why = _kpi(shot, start, seconds, fade_in, fade_out)
            else:
                drawn, why = _table(shot, start, seconds, fade_in, fade_out, doc["width"], doc["height"])
            notes += why
            if drawn:
                layers += drawn
                continue
        if shot["type"] in TILES and len(pictures) > 1:
            layers += _tiles(shot, pictures, texts, start, seconds, fade_in, fade_out, doc["width"], doc["height"])
            continue
        before = len(layers)
        base = [p for p in pictures if p[0] != inset_slot]
        inset = [p for p in pictures if p[0] == inset_slot]
        if not base and inset and shot["type"] != "end-card":
            base, inset = inset[:1], inset[1:]
        for name, asset in base[:1]:
            layers.append({"shot": shot["id"], "kind": "picture", "lane": "base", "slot": name, "asset": asset, "start": start, "duration": seconds,
                           "scale": 100, "x": 0, "y": 0, "fade_in": fade_in, "fade_out": fade_out})
        for i, (name, asset) in enumerate(inset[:3]):
            layers.append({"shot": shot["id"], "kind": "picture", "lane": "inset", "slot": name, "asset": asset, "start": start, "duration": seconds,
                           "scale": inset_scale, "x": 0, "y": -12 if shot["type"] == "end-card" else -6 + i * 4, "fade_in": fade_in, "fade_out": fade_out})
        order = TYPE_ORDER.get(shot["type"], TEXT_ORDER)
        texts.sort(key=lambda t: order.index(t[0]) if t[0] in order else len(order))
        top = 14 if shot["type"] == "end-card" else (38 if inset or (base and base[0][0] == inset_slot) else 0)
        rows = [(name, r) for name, items in lists for r in _rows(items)][:ROW_MAX + 2]
        stacked = bool(rows)
        for i, (name, text, claim) in enumerate(texts[:3 if stacked else 6]):
            first = i == 0
            layers.append({"shot": shot["id"], "kind": "text", "lane": "title" if first else "line", "slot": name, "text": text, "claim": claim,
                           "start": start, "duration": seconds, "size": (6.5 if stacked else 8) if first else (3.8 if stacked else 4.5),
                           "x": 0, "y": (-34.0 + i * 6.5 - (1.0 if i else 0)) if stacked else top + (0 if first else 7.5 + (i - 1) * 6),
                           "fade_in": fade_in, "fade_out": fade_out, "typed": typed and first, "rise": None if typed and first else round(i * .07, 3)})
            if typed and first:
                layers[-1].update(size=HEADLINE[0], y=HEADLINE[1] * min(doc["width"], doc["height"]) / doc["height"], fade_in=0)
        if stacked:
            unit = min(doc["width"], doc["height"]) / doc["height"]
            size = 4.6 if len(rows) <= 4 else 3.8
            first_y = -34.0 + min(len(texts), 3) * 6.5 + 4.0
            gap = min(size * unit * 1.9, (42.0 - first_y) / len(rows))
            for j, (name, text) in enumerate(rows):
                layers.append({"shot": shot["id"], "kind": "text", "lane": "line", "slot": f"{name} {j + 1}", "text": text, "claim": None, "start": start,
                               "duration": seconds, "size": size, "x": 0, "y": round(first_y + gap * j, 3), "fade_in": fade_in, "fade_out": fade_out,
                               "typed": False, "rise": round((len(texts[:3]) + j) * .07, 3)})
        if len(layers) == before:
            label = str(shot["type"]).replace("-", " ").capitalize()
            layers.append({"shot": shot["id"], "kind": "text", "lane": "title", "slot": "placeholder", "text": label, "claim": None, "start": start,
                           "duration": seconds, "size": 8, "x": 0, "y": 0, "fade_in": fade_in, "fade_out": fade_out, "tone": "dim", "typed": False,
                           "rise": None, "fixed": True})
            notes.append(f"{shot['id']}: the {shot['type']} scene has no drawing in this host, so a titled placeholder stands in for it")
    layers += _captions(doc)
    bed = doc.get("bed")
    if bed and kinds.get(bed) == "audio":
        layers.append({"shot": None, "kind": "audio", "lane": "music", "asset": bed, "start": 0, "duration": doc["frames"] / fps, "fade_in": 0, "fade_out": 0})
    return {"seconds": doc["frames"] / fps, "fps": fps, "width": doc["width"], "height": doc["height"], "layers": layers, "notes": notes}
