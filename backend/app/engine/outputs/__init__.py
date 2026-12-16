import urllib.error
from pathlib import Path

from ...android_guard import device_film, output_refusal
from .. import EngineError, captions, credits, kits, resolve, templates
from .base import Output
from .film import Film
from .formcut import FormCut
from .formencoder import FormEncoder
from .formvfx import FormVFX
from .loop import Loop
from .preview import Preview

OUTPUTS: dict[str, Output] = {o.name: o for o in (Film(), Loop(), Preview(), FormCut(), FormVFX(), FormEncoder())}
SHEETS = ("formcut", "formvfx")


def contact_sheet(name: str, doc: dict, kit_folder: Path, times: list[float] | None = None, width: int = 480) -> dict:
    import io

    from PIL import Image

    from .. import stage
    if name not in SHEETS:
        raise EngineError(f"a contact sheet is drawn by {' or '.join(SHEETS)}, not {name}")
    get(name)
    made = realise(name, doc, kit_folder, {})
    seconds = doc["frames"] / doc["fps"]
    times = times or [round(seconds * (i + 0.5) / 6, 3) for i in range(6)]
    logs = Path(kit_folder) / "builds" / "logs"
    if name == "formcut":
        pngs = OUTPUTS[name].frames(made["project"], times, width, logs)
    else:
        pngs = OUTPUTS[name].frames(made["file"], made["comp"], times, width, logs)
    tiles = [Image.open(io.BytesIO(p)).convert("RGB") for p in pngs]
    tw, th = tiles[0].size
    cols = min(len(tiles), 3)
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (tw * cols, th * rows), (12, 12, 14))
    for i, tile in enumerate(tiles):
        sheet.paste(tile, ((i % cols) * tw, (i // cols) * th))
    out = Path(kit_folder) / "builds" / f"{stage.key(doc)}.{name}.sheet.png"
    sheet.save(out)
    return {"output": name, "sheet": str(out), "times": times, "project": made["file"], "notes": made.get("notes", [])}


def get(name: str) -> Output:
    if name not in OUTPUTS:
        raise EngineError(f"no output called {name!r}; one of {', '.join(OUTPUTS)}")
    refused = output_refusal(name)
    if refused:
        raise EngineError(refused)
    return OUTPUTS[name]


def _described(o: Output) -> dict:
    refused = output_refusal(o.name)
    if refused and o.name == "film":
        return {"name": o.name, "label": o.label, "makes": o.makes, "running": False, **device_film()}
    if refused:
        return {"name": o.name, "label": o.label, "makes": o.makes, "available": False, "running": False, "reason": refused, "fix": ""}
    return o.describe()


def listing() -> list[dict]:
    return [_described(o) for o in OUTPUTS.values()]


def realise(name: str, doc: dict, kit_folder: Path, options: dict | None = None) -> dict:
    out = get(name)
    tid = (doc.get("template") or {}).get("id")
    try:
        hosts = templates.load(tid)[0].get("hosts", [name]) if tid else [name]
    except EngineError:
        hosts = [name]
    if name not in ("formencoder", "film", "loop") and name not in hosts:
        raise EngineError(f"template {tid} does not list {out.label} among its hosts ({', '.join(hosts)})")
    try:
        result = out.realise(doc, Path(kit_folder), options or {})
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise EngineError(f"{out.label} could not finish: {e}") from None
    if name in ("film", "formcut", "formvfx") and isinstance(result, dict) and result.get("file"):
        try:
            result["credits"] = str(credits.write_beside(result["file"], doc, kits.load(str(kit_folder))[0]))
        except (OSError, EngineError) as e:
            result.setdefault("notes", []).append(f"the credits text could not be written: {e}")
        if doc.get("placeholders"):
            result.setdefault("notes", []).extend(resolve.placeholder_notes(doc))
        if name == "film" and doc.get("captions"):
            try:
                kit = kits.load(str(kit_folder))[0]
                spoken = next(a for a in kit["assets"] if a["id"] == doc["captions"]["asset"])
                made = captions.write_beside(result["file"], doc, Path(kit_folder) / spoken["path"], float((spoken.get("hints") or {}).get("offset", 0)))
                result["captions"] = [str(p) for p in made]
            except (OSError, EngineError, StopIteration) as e:
                result.setdefault("notes", []).append(f"the caption files could not be written: {e}")
    return result


def encode(docs: list[dict], kit_folder: Path, options: dict | None = None) -> dict:
    try:
        return get("formencoder").realise_many(docs, Path(kit_folder), options or {})
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise EngineError(f"FormEncoder could not finish: {e}") from None


def status(kit_folder: Path) -> dict:
    builds = Path(kit_folder) / "builds"
    if not builds.is_dir():
        return {"builds": str(builds), "documents": [], "projects": [], "sheets": [], "deliver": []}
    files = lambda pattern: sorted(str(p) for p in builds.glob(pattern) if p.is_file())
    return {"builds": str(builds), "documents": files("*.document.json"), "projects": files("*.fc") + files("*.fvxproj"),
            "sheets": files("*.sheet.png"), "deliver": files("deliver/*")}
