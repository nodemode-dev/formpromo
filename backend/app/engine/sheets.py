from pathlib import Path

from . import EngineError, stage

MODES = ("even", "beats", "markers", "strip", "overview", "phone", "named")
WIDTHS = {"even": 480, "beats": 400, "markers": 400, "strip": 320, "overview": 160, "phone": 194, "named": 400}
COLUMNS = {"even": 3, "beats": 3, "markers": 3, "strip": 4, "overview": 8, "phone": 2, "named": 3}
PHONE_WIDTH = 390
OVERVIEW_PER_SECOND = 2
OVERVIEW_MAX = 120
SETTLE = 0.7
SETTLE_MIN = 20
AFTER_MARKER = 6


def settled(shot: dict) -> int:
    n = shot["frames"]
    return shot["start"] + max(0, min(n - 2, max(round(n * SETTLE), min(n - 1, SETTLE_MIN))))


def _shot(doc: dict, ref: str) -> dict:
    found = next((s for s in doc["shots"] if s["id"] == ref), None)
    if found is None:
        raise EngineError(f"the document has no shot {ref!r}; its shots are {', '.join(s['id'] for s in doc['shots'])}")
    return found


def resolve_name(doc: dict, token: str) -> tuple[str, int]:
    last = doc["frames"] - 1
    fps = doc["fps"]
    t = token.strip()
    if t == "start":
        return t, 0
    if t == "end":
        return t, last
    if t == "mid":
        return t, last // 2
    head, _, rest = t.partition(":")
    if head == "shot":
        return t, settled(_shot(doc, rest))
    if head in ("cut", "seam"):
        return t, _shot(doc, rest)["start"]
    if head == "before":
        return t, max(0, _shot(doc, rest)["start"] - 1)
    if head == "marker":
        if rest not in (doc.get("markers") or {}):
            raise EngineError(f"the document has no marker {rest!r}; its markers are {', '.join(doc.get('markers') or {}) or 'none'}")
        return t, min(last, doc["markers"][rest])
    if t.endswith("s"):
        try:
            return t, min(last, max(0, round(float(t[:-1]) * fps)))
        except ValueError:
            pass
    try:
        return t, min(last, max(0, int(t)))
    except ValueError:
        raise EngineError(f"frame name {token!r}: use start, end, mid, shot:ID, cut:ID, before:ID, marker:NAME, a time like 12.4s, or a frame number") from None


def centre(doc: dict, at: str | float | None) -> int:
    if at is None:
        return doc["frames"] // 2
    if isinstance(at, (int, float)):
        return min(doc["frames"] - 1, max(0, round(float(at) * doc["fps"])))
    try:
        return min(doc["frames"] - 1, max(0, round(float(at) * doc["fps"])))
    except ValueError:
        return resolve_name(doc, at)[1]


def frames_for(doc: dict, mode: str, names: list[str] | None = None, at=None, count: int = 8, step: int = 1) -> list[tuple[str, int]]:
    if mode not in MODES:
        raise EngineError(f"mode is one of {', '.join(MODES)}")
    n, fps = doc["frames"], doc["fps"]
    if mode in ("even", "phone"):
        return [(f"{i + 1}/6", min(n - 1, int(n * (i + 0.5) / 6))) for i in range(6)]
    if mode == "beats":
        return [(s["id"], settled(s)) for s in doc["shots"]]
    if mode == "markers":
        out, seen = [], set()
        for name, f in sorted((doc.get("markers") or {}).items(), key=lambda kv: kv[1]):
            if f in seen or f >= n:
                continue
            seen.add(f)
            out += [(name, f), (f"{name}+{AFTER_MARKER}f", min(n - 1, f + AFTER_MARKER))]
        if not out:
            raise EngineError("the document has no markers; use beats for a frame per shot")
        return out
    if mode == "strip":
        count = max(2, min(count, 24))
        step = max(1, step)
        mid = centre(doc, at)
        first = min(max(0, mid - (count // 2) * step), max(0, n - 1 - (count - 1) * step))
        return [(f"{first + j * step - mid:+d}", first + j * step) for j in range(count) if first + j * step < n]
    if mode == "overview":
        stride = max(1, round(fps / OVERVIEW_PER_SECOND))
        while len(range(0, n, stride)) > OVERVIEW_MAX:
            stride += 1
        return [(f"{f / fps:.1f}s", f) for f in range(0, n, stride)]
    if not names:
        raise EngineError("named mode needs names: start, end, mid, shot:ID, cut:ID, before:ID, marker:NAME, 12.4s or a frame number")
    return [resolve_name(doc, x) for x in names]


def render_frames(doc: dict, kit_folder: Path, frames: list[int]) -> dict[int, Path]:
    from .outputs import OUTPUTS
    wanted = sorted(set(frames))
    done = OUTPUTS["film"].realise(doc, Path(kit_folder), {"frames": wanted, "sfx": False})
    folder = Path(done["stills"])
    out = {f: folder / f"{f:05d}.png" for f in wanted}
    missing = [f for f, p in out.items() if not p.is_file()]
    if missing:
        raise EngineError(f"the film renderer did not write frames {missing[:5]}")
    return out


def compose(tiles: list[tuple[str, int, Path]], fps: int, width: int, cols: int, out: Path, phone: bool = False) -> tuple[int, int]:
    from PIL import Image, ImageDraw, ImageFont
    font = ImageFont.load_default(size=max(10, width // 22))
    images = []
    for label, frame, path in tiles:
        im = Image.open(path).convert("RGB")
        h = max(1, round(im.height * width / im.width))
        im = im.resize((width, h), Image.LANCZOS)
        ImageDraw.Draw(im).rectangle([0, h - width // 11, width, h], fill=(12, 12, 14))
        ImageDraw.Draw(im).text((4, h - width // 11 + 1), f"{label}  f{frame}  {frame / fps:.2f}s", fill=(235, 235, 240), font=font)
        images.append(im)
    th = max(i.height for i in images)
    cols = max(1, min(cols, len(images)))
    rows = (len(images) + cols - 1) // cols
    gap = 2
    sheet = Image.new("RGB", (width * cols + gap * (cols - 1), th * rows + gap * (rows - 1)), (40, 40, 46))
    for k, im in enumerate(images):
        sheet.paste(im, ((k % cols) * (width + gap), (k // cols) * (th + gap)))
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out)
    return sheet.size


def make(doc: dict, kit_folder: Path, mode: str = "even", names: list[str] | None = None, at=None, count: int = 8, step: int = 1, width: int | None = None) -> dict:
    picks = frames_for(doc, mode, names, at, count, step)
    width = int(width or WIDTHS[mode])
    if mode == "phone":
        width = min(width, (PHONE_WIDTH - 2) // 2)
    paths = render_frames(doc, kit_folder, [f for _, f in picks])
    out = Path(kit_folder) / "builds" / f"{stage.key(doc)}.{mode}.sheet.png"
    size = compose([(label, f, paths[f]) for label, f in picks], doc["fps"], width, COLUMNS[mode], out)
    return {"mode": mode, "sheet": str(out), "size": list(size), "tile_width": width, "columns": min(COLUMNS[mode], len(picks)),
            "tiles": [{"label": label, "frame": f, "seconds": round(f / doc["fps"], 3)} for label, f in picks]}


def frames_only(doc: dict, kit_folder: Path, mode: str, names: list[str] | None = None, at=None, count: int = 8, step: int = 1) -> dict:
    picks = frames_for(doc, mode, names, at, count, step)
    paths = render_frames(doc, kit_folder, [f for _, f in picks])
    return {"mode": mode, "frames": [{"label": label, "frame": f, "seconds": round(f / doc["fps"], 3), "file": str(paths[f])} for label, f in picks]}
