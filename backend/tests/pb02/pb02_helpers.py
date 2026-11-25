import copy

BASE_KIT = {
    "format": "formpromo-kit",
    "format_version": 1,
    "id": "pb02-kit",
    "name": "PB02 Kit",
    "info": {"product": {"name": "Widget"}, "claims": [], "copy": {}, "features": []},
    "style": {"palette": {"void": "#000000", "text": "#ffffff", "accent": "#ff8800"}, "type": {"display": "Inter"}},
    "assets": [],
    "music": [],
    "targets": [],
}


def kit(**changes) -> dict:
    out = copy.deepcopy(BASE_KIT)
    for key, value in changes.items():
        out[key] = value
    return out


def asset(aid, kind="image", **extra) -> dict:
    return {"id": aid, "kind": kind, "path": f"media/{aid}.png", "licence": "Owner's image", **extra}


def claim(cid, text="It is fast", status="verified", **extra) -> dict:
    return {"id": cid, "text": text, "source": {"kind": "doc", "ref": "notes"}, "status": status, **extra}


def shot(sid, start, frames, kind="feature", slots=None, **extra) -> dict:
    return {"id": sid, "scene": sid, "type": kind, "start": start, "frames": frames, "slots": slots if slots is not None else {"title": {"text": "Hello world"}}, **extra}


def doc(shots, fps=30, aspect="16:9", width=1920, height=1080, **extra) -> dict:
    total = sum(s["frames"] for s in shots)
    return {"cut": "short", "template": {"id": "pb02"}, "fps": fps, "frames": total, "aspect": aspect, "width": width, "height": height, "shots": shots, **extra}
