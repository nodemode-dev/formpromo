import json
from pathlib import Path

ZOOM, ARRIVE, MOVE, BACK, BACK_ZOOM = 1.85, .35, .55, .75, 1.12
CAMERA_EASE = [0.65, 0.0, 0.35, 1.0]
RISE_EASE = [0.16, 1.0, 0.3, 1.0]
RISE_SECONDS, RISE_FADE = .5, .18


def clicks(asset: dict) -> list[dict]:
    folder = Path(asset.get("file") or "")
    shot = folder / "shot.json"
    if asset.get("kind") != "take" or not shot.is_file():
        return []
    data = json.loads(shot.read_text(encoding="utf-8"))
    vw, vh = data.get("size") or [1920, 1080]
    return [{"t": float(e["t"]), "x": float(e["x"]) / vw, "y": float(e["y"]) / vh} for e in data.get("events", [])
            if e.get("kind") == "click" and "x" in e and "y" in e]


def _inside(z: float, x: float, y: float) -> tuple[float, float]:
    half = .5 / z
    return min(max(x, half), 1 - half), min(max(y, half), 1 - half)


def keys(asset: dict, seconds: float) -> list[dict]:
    found = [c for c in clicks(asset) if c["t"] < seconds - .2]
    if not found:
        return [{"t": 0.0, "z": 1.0, "x": .5, "y": .5, "ease": "linear"}, {"t": round(seconds, 4), "z": 1.1, "x": .5, "y": .5, "ease": "linear"}]
    targets = []
    for c in found:
        x, y = _inside(ZOOM, c["x"], c["y"])
        targets.append({"t": max(MOVE, c["t"] - ARRIVE), "z": ZOOM, "x": x, "y": y})
    last = found[-1]["t"]
    if last + BACK < seconds - .5:
        targets.append({"t": last + BACK, "z": BACK_ZOOM, "x": .5, "y": .5})
    out = [{"t": 0.0, "z": 1.0, "x": .5, "y": .5, "ease": "linear"}]
    for k in targets:
        hold = k["t"] - MOVE
        if hold > out[-1]["t"] + 1e-3:
            out.append({**{p: out[-1][p] for p in ("z", "x", "y")}, "t": round(hold, 4), "ease": "bezier"})
        else:
            out[-1]["ease"] = "bezier"
        if k["t"] > out[-1]["t"] + 1e-3:
            out.append({"t": round(k["t"], 4), "z": k["z"], "x": k["x"], "y": k["y"], "ease": "linear"})
    return out


def rise(delay: float, seconds: float) -> list[dict]:
    a = min(delay, max(0.0, seconds - RISE_SECONDS))
    return [{"t": round(a, 4), "lift": 1.0, "opacity": 0.0}, {"t": round(a + RISE_FADE, 4), "opacity": 100.0},
            {"t": round(a + RISE_SECONDS, 4), "lift": 0.0}]
