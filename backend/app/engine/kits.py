import os
import shutil
from pathlib import Path

from . import EngineError, ingest, jsonfile, schema
from .paths import root

KIT_FILE = "kit.json"
MEDIA = "media"
THUMBS = ".thumbs"
DEFAULT_STYLE = {
    "palette": {"void": "#050506", "surface": "#17171c", "text": "#f4f4f6", "dim": "#8b8b96", "accent": "#f97316"},
    "type": {"display": "Inter", "body": "Inter", "mono": "JetBrains Mono"},
    "motion": {"character": "steady", "max_speed": 1.4, "dissolve_frames": 7},
}


def locate(ref: str) -> Path:
    p = Path(ref).expanduser()
    if p.is_file() and p.name.endswith(".json"):
        return p
    if p.is_dir() and (p / KIT_FILE).is_file():
        return p / KIT_FILE
    named = root("kits") / ref / KIT_FILE
    if named.is_file():
        return named
    raise EngineError(f"no kit {ref!r}: not a kit file, not a folder holding {KIT_FILE}, and not in {root('kits')}")


def load(ref: str) -> tuple[dict, Path]:
    path = locate(ref)
    return jsonfile.read(path), path.parent


def save(kit: dict, folder: Path) -> None:
    errs = schema.errors("kit", kit)
    if errs:
        raise EngineError("the kit would not be valid:\n  " + "\n  ".join(errs))
    jsonfile.write(folder / KIT_FILE, kit)


def new(kit_id: str, name: str, product: str | None = None, folder: Path | None = None) -> Path:
    folder = Path(folder) if folder else root("kits") / kit_id
    if (folder / KIT_FILE).exists():
        raise EngineError(f"{folder / KIT_FILE} already exists")
    kit = {
        "format": "formpromo-kit",
        "format_version": 1,
        "id": kit_id,
        "name": name,
        "info": {"product": {"name": product or name}, "claims": [], "copy": {}, "features": []},
        "style": DEFAULT_STYLE,
        "assets": [],
        "music": [],
        "targets": [],
    }
    save(kit, folder)
    return folder / KIT_FILE


def add(ref: str, files: list[str], licence: str, role: str | None = None, credit: str | None = None, in_place: bool = False) -> list[dict]:
    if not licence or not licence.strip():
        raise EngineError("every asset needs its licence (for example \"Owner's image\", \"Pexels License\", \"CC BY 4.0\")")
    kit, folder = load(ref)
    by_hash = {a["sha256"]: a for a in kit["assets"] if a.get("sha256")}
    taken = {a["id"] for a in kit["assets"]}
    added = []
    for name in files:
        src = Path(name).expanduser().resolve()
        if not src.exists():
            raise EngineError(f"{name} does not exist")
        kind = ingest.kind_of(src)
        if kind is None:
            raise EngineError(f"{name}: FormPromo does not know this kind of file ({src.suffix or 'no extension'})")
        digest = ingest.sha256(src)
        if digest in by_hash:
            added.append({"id": by_hash[digest]["id"], "duplicate": True})
            continue
        if in_place:
            rel = Path(os.path.relpath(src, folder))
        else:
            rel = Path(MEDIA) / src.name
            dest = folder / rel
            if dest.exists() and ingest.sha256(dest) != digest:
                rel = Path(MEDIA) / f"{src.stem}-{digest[:8]}{src.suffix}"
                dest = folder / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            if not dest.exists():
                (shutil.copytree if src.is_dir() else shutil.copy2)(src, dest)
        asset = {"id": ingest.asset_id(src.stem if src.is_file() else src.name, taken), "kind": kind, "path": rel.as_posix()}
        if role:
            asset["role"] = role
        asset.update({"sha256": digest, "bytes": ingest.size(src)})
        asset.update(ingest.probe(src, kind))
        asset["licence"] = licence.strip()
        if credit:
            asset["credit"] = credit
        ingest.thumbnail(src, folder / THUMBS / f"{asset['id']}.webp", kind)
        kit["assets"].append(asset)
        taken.add(asset["id"])
        by_hash[digest] = asset
        added.append({"id": asset["id"], "kind": kind, "path": asset["path"]})
    save(kit, folder)
    return added


def check(ref: str, deep: bool = False) -> tuple[list[str], list[str]]:
    kit, folder = load(ref)
    errors = schema.errors("kit", kit)
    if errors:
        return errors, []
    warnings = []
    info = kit["info"]
    assets = {a["id"]: a for a in kit["assets"]}
    claims = {c["id"]: c for c in info["claims"]}
    logo = info["product"].get("logo")
    if logo and logo not in assets:
        errors.append(f"info/product/logo: no asset {logo!r}")
    for f in info.get("features", []):
        if f["take"] not in assets:
            errors.append(f"feature {f['id']}: no asset {f['take']!r} for its take")
        if f.get("claim") and f["claim"] not in claims:
            errors.append(f"feature {f['id']}: no claim {f['claim']!r}")
    tracks = {}
    for t in kit.get("music", []):
        tracks[t["id"]] = t
        if t["asset"] not in assets:
            errors.append(f"music {t['id']}: no asset {t['asset']!r}")
        for cut, bed in t.get("beds", {}).items():
            if bed.get("asset") and bed["asset"] not in assets:
                errors.append(f"music {t['id']} bed {cut}: no asset {bed['asset']!r}")
    for g in kit.get("targets", []):
        if g.get("track") and g["track"] not in tracks:
            errors.append(f"target {g['id']}: no track {g['track']!r}")
        elif g.get("track") and g["cut"] not in tracks[g["track"]].get("beds", {}):
            errors.append(f"target {g['id']}: track {g['track']!r} has no bed for cut {g['cut']!r}")
    for c in info["claims"]:
        if c["status"] == "check":
            warnings.append(f"claim {c['id']} is under check: {c['source'].get('note') or c['source']['ref']}")
    for a in kit["assets"]:
        path = folder / a["path"]
        if not path.exists():
            warnings.append(f"asset {a['id']}: {a['path']} is not in the kit's folder")
        elif "sha256" not in a:
            warnings.append(f"asset {a['id']}: not ingested yet (no sha256)")
        elif deep and ingest.sha256(path) != a["sha256"]:
            errors.append(f"asset {a['id']}: {a['path']} changed since it was ingested")
    return errors, warnings


def listing() -> list[dict]:
    rows = []
    base = root("kits")
    if base.is_dir():
        for f in sorted(base.glob(f"*/{KIT_FILE}")):
            try:
                kit = jsonfile.read(f)
            except EngineError:
                continue
            rows.append({"id": kit.get("id", f.parent.name), "name": kit.get("name", ""), "product": (kit.get("info") or {}).get("product", {}).get("name", ""),
                         "assets": len(kit.get("assets", [])), "claims": len((kit.get("info") or {}).get("claims", [])), "path": str(f.parent)})
    return rows


SECTIONS = ("info", "style", "music", "targets")


def update(ref: str, section: str, value, merge: bool = True) -> dict:
    if section not in SECTIONS:
        raise EngineError(f"a kit's {section!r} is not changed this way; the sections are {', '.join(SECTIONS)} (assets come in through add)")
    kit, folder = load(ref)
    if merge and isinstance(value, dict) and isinstance(kit.get(section), dict):
        kit[section] = {**kit[section], **value}
    else:
        kit[section] = value
    save(kit, folder)
    return kit
