import functools
import hashlib
import os
import re
import shutil
import threading
from pathlib import Path

from . import EngineError, ingest, jobs, jsonfile, music, sample, schema
from .paths import REPO, root

SHIPPED = sample.SHIPPED
BED_ROOT = "audio"
MUSIC_ROLE = "music"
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
        return p.resolve()
    if p.is_dir() and (p / KIT_FILE).is_file():
        return (p / KIT_FILE).resolve()
    named = root("kits") / ref / KIT_FILE
    shipped = REPO / "examples" / ref / KIT_FILE
    if ref in SHIPPED and shipped.is_file():
        found = sample.ensure(ref)
        return found if found is not None and found.is_file() else shipped
    if named.is_file():
        return named
    raise EngineError(f"no kit {ref!r}: not a kit file, not a folder holding {KIT_FILE}, and not in {root('kits')}")


def _expand(kit: dict) -> dict:
    prefix = "{" + BED_ROOT + "}/"
    for a in kit.get("assets", []):
        if isinstance(a.get("path"), str) and a["path"].startswith(prefix):
            a["path"] = str(Path(root(BED_ROOT)) / a["path"][len(prefix):])
    return kit


def _collapse(kit: dict) -> dict:
    base = Path(root(BED_ROOT))
    assets = []
    for a in kit["assets"]:
        p = Path(a["path"])
        if p.is_absolute() and base in p.parents:
            a = {**a, "path": "{" + BED_ROOT + "}/" + p.relative_to(base).as_posix()}
        assets.append(a)
    return {**kit, "assets": assets}


def load(ref: str) -> tuple[dict, Path]:
    path = locate(ref)
    return _expand(jsonfile.read(path)), path.parent


_writers: dict[Path, threading.RLock] = {}
_writers_guard = threading.Lock()


def editing(ref: str) -> threading.RLock:
    path = locate(ref).resolve()
    with _writers_guard:
        return _writers.setdefault(path, threading.RLock())


def one_writer(fn):
    @functools.wraps(fn)
    def run(ref, *args, **kwargs):
        with editing(ref):
            return fn(ref, *args, **kwargs)
    return run


def save(kit: dict, folder: Path) -> None:
    errs = schema.errors("kit", kit)
    if errs:
        raise EngineError("the kit would not be valid:\n  " + "\n  ".join(errs))
    jsonfile.write(folder / KIT_FILE, _collapse(kit))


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
        "style": {**DEFAULT_STYLE, "palette_origin": {n: "default" for n in DEFAULT_STYLE["palette"]}},
        "assets": [],
        "music": [],
        "targets": [],
    }
    save(kit, folder)
    return folder / KIT_FILE


LICENCE_CLASSES = ("own", "public-domain", "attribution", "limited", "restricted", "unknown")
CHANNELS = ("social", "web-ad", "store", "broadcast", "client", "template")


@one_writer
def add(ref: str, files: list[str], licence: str, role: str | None = None, credit: str | None = None, in_place: bool = False,
        licence_class: str | None = None, not_for: list[str] | None = None) -> list[dict]:
    if not licence or not licence.strip():
        raise EngineError("every asset needs its licence (for example \"Owner's image\", \"Pexels License\", \"CC BY 4.0\")")
    if licence_class and licence_class not in LICENCE_CLASSES:
        raise EngineError(f"licence_class is one of {', '.join(LICENCE_CLASSES)}")
    if any(c not in CHANNELS for c in not_for or []):
        raise EngineError(f"not_for lists channels from {', '.join(CHANNELS)}")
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
            try:
                rel = Path(os.path.relpath(src, folder))
            except ValueError:
                rel = src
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
        if licence_class:
            asset["licence_class"] = licence_class
        if not_for:
            asset["not_for"] = list(not_for)
        if credit:
            asset["credit"] = credit
        if role == MUSIC_ROLE or (not role and kind == "audio" and not kit.setdefault("music", [])):
            track = _as_music(src, asset, kit, required=role == MUSIC_ROLE)
            if track:
                asset["role"] = MUSIC_ROLE
                kit.setdefault("music", []).append(track)
        ingest.thumbnail(src, folder / THUMBS / f"{asset['id']}.webp", kind)
        kit["assets"].append(asset)
        taken.add(asset["id"])
        by_hash[digest] = asset
        added.append({"id": asset["id"], "kind": kind, "path": asset["path"]})
    save(kit, folder)
    return added


def _as_music(src: Path, asset: dict, kit: dict, required: bool = True) -> dict | None:
    if asset["kind"] != "audio":
        raise EngineError(f"asset {asset['id']}: role {MUSIC_ROLE} is for an audio file, not {asset['kind']}")
    try:
        return music.track_for(src, asset["id"], Path(asset["path"]).stem, {t["id"] for t in kit.get("music", [])})
    except EngineError as e:
        if required:
            raise EngineError(f"asset {asset['id']} cannot be the music bed: {e}")
        return None


SOURCE_ERROR = re.compile(r"^info/claims/\d+(/source/ref: |/source: 'ref' is a required property|: 'source' is a required property)")


def unsourced(kit) -> list[str]:
    info = kit.get("info") if isinstance(kit, dict) else None
    claims = info.get("claims") if isinstance(info, dict) else None
    found = []
    for i, c in enumerate(claims if isinstance(claims, list) else []):
        if not isinstance(c, dict):
            continue
        src = c.get("source")
        ref = src.get("ref") if isinstance(src, dict) else None
        if not isinstance(ref, str) or not ref.strip():
            found.append(f"claim {c.get('id') or f'number {i + 1}'} has no source: give it a document, code, a measurement or a note from you")
    return found


def check(ref: str, deep: bool = False) -> tuple[list[str], list[str]]:
    kit, folder = load(ref)
    missing = unsourced(kit)
    errors = missing + [e for e in schema.errors("kit", kit) if not (missing and SOURCE_ERROR.match(e))]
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
        elif c.get("drafted") and c["status"] == "verified":
            warnings.append(f"claim {c['id']} was drafted by a tool and is marked verified: confirm its source with the person, then remove drafted")
    more_errors, more_notes = licence_notes(kit)
    errors += more_errors
    warnings += more_notes
    faces = {n for a in kit["assets"] if a["kind"] == "font" and Path(a["path"]).suffix.lower() in (".ttf", ".otf", ".woff", ".woff2")
             for n in (a["id"], Path(a["path"]).stem)}
    for slot in ("display", "body", "mono"):
        face = ((kit.get("style") or {}).get("type") or {}).get(slot)
        if isinstance(face, str) and face.strip() and face.strip() not in faces | {"Inter", "JetBrains Mono", "system-ui"}:
            warnings.append(f"style: the {slot} font {face.strip()!r} is not a font file in this kit or a font FormPromo bundles (Inter, JetBrains Mono, system-ui); "
                            f"the film draws it in {'JetBrains Mono' if slot == 'mono' else 'Inter'}")
    more_errors, more_notes = evidence_notes(kit, folder)
    errors += more_errors
    warnings += more_notes
    sample.start_beds(kit["id"])
    pending = sample.generating(kit["id"])
    warnings += sample.notes(kit["id"], folder)
    for a in kit["assets"]:
        path = folder / a["path"]
        if a["id"] in pending and not path.exists():
            warnings.append(f"asset {a['id']}: being generated")
        elif not path.exists():
            warnings.append(f"asset {a['id']}: {a['path']} is not in the kit's folder")
        elif "sha256" not in a:
            warnings.append(f"asset {a['id']}: not ingested yet (no sha256)")
        elif deep and ingest.sha256(path) != a["sha256"]:
            errors.append(f"asset {a['id']}: {a['path']} changed since it was ingested")
    return errors, warnings


CREDIT_FAMILY = re.compile(r"\bCC[ -]BY\b", re.I)
TARGET_WORDS = re.compile(r"\b(target|targets|goal|goals|aim|aims|aiming|plan|plans|planned|will|by 20\d\d)\b", re.I)


def evidence_notes(kit: dict, folder: Path | None = None) -> tuple[list[str], list[str]]:
    errors, notes = [], []
    for c in kit["info"]["claims"]:
        ev, data = c.get("evidence"), c.get("data")
        if ev == "target":
            said = c["text"] + " " + ((data or {}).get("title") or "")
            if data and not re.search(r"\btarget", said, re.I):
                errors.append(f"claim {c['id']}: evidence is target and it holds chart numbers, but neither its text nor its data title says \"target\"; a goal is never drawn as a result")
            elif not data and not TARGET_WORDS.search(c["text"]):
                notes.append(f"claim {c['id']}: evidence is target but the sentence reads as a fact; say it is a goal (\"aims to\", \"target of\")")
        if data:
            labels = [p["label"] for p in data["points"]]
            if len(set(labels)) != len(labels):
                errors.append(f"claim {c['id']}: the data labels must be different from one another")
    spoken = [a for a in kit["assets"] if a.get("role") == "transcript"]
    for a in spoken:
        if a["kind"] != "transcript":
            errors.append(f"asset {a['id']}: role transcript is for a .srt or .vtt file (kind transcript), not {a['kind']}")
    if len([a for a in spoken if a["kind"] == "transcript"]) > 1:
        notes.append("the kit holds more than one transcript asset; the film burns in the first")
    if folder is not None:
        from . import captions
        for a in spoken:
            if a["kind"] == "transcript" and (Path(folder) / a["path"]).is_file():
                try:
                    text, encoding = captions.read(Path(folder) / a["path"])
                    captions.parse(text)
                    if encoding == "cp1252":
                        notes.append(f"transcript {a['id']}: it is not saved as UTF-8, so FormPromo reads it as Windows-1252; if letters look wrong in the captions, save it as UTF-8 and add it again")
                except (EngineError, ValueError, UnicodeDecodeError) as e:
                    errors.append(f"transcript {a['id']}: {e}")
    return errors, notes


def ideas_only(kit: dict) -> set[str]:
    ids = {a["id"] for a in kit.get("assets", []) if a.get("role") == "reference"}
    return ids | set((kit.get("style") or {}).get("references") or [])


def _music_assets(kit: dict) -> dict[str, str]:
    owner = {}
    for t in kit.get("music", []):
        owner.setdefault(t["asset"], t["id"])
        for bed in t.get("beds", {}).values():
            if bed.get("asset"):
                owner.setdefault(bed["asset"], t["id"])
    return owner


def licence_class(kit: dict, asset: dict) -> str | None:
    if asset.get("licence_class"):
        return asset["licence_class"]
    owner = _music_assets(kit).get(asset["id"])
    track = next((t for t in kit.get("music", []) if t["id"] == owner), None)
    master = next((a for a in kit["assets"] if track and a["id"] == track["asset"]), None)
    return master.get("licence_class") if master else None


def licence_notes(kit: dict) -> tuple[list[str], list[str]]:
    errors, notes = [], []
    assets = {a["id"]: a for a in kit["assets"]}
    hidden = ideas_only(kit)
    for rid in (kit.get("style") or {}).get("references") or []:
        if rid not in assets:
            errors.append(f"style/references: no asset {rid!r}")
    for rid in sorted(hidden & set(assets)):
        uses = asset_uses(kit, rid)
        if uses:
            errors.append(f"asset {rid} is a reference (ideas only, never shown) but is used by {', '.join(uses)}")
    owner = _music_assets(kit)
    for t in kit.get("music", []):
        master = assets.get(t["asset"])
        if master is None:
            continue
        cls = licence_class(kit, master)
        if cls in (None, "unknown"):
            notes.append(f"music {t['id']}: the licence of {master['id']} ({master['licence']}) is not confirmed (licence_class is {cls or 'not set'}); do not publish until it is")
    for a in kit["assets"]:
        if a["id"] in hidden:
            continue
        cls = licence_class(kit, a)
        if a["id"] not in owner and cls == "unknown":
            notes.append(f"asset {a['id']}: its licence ({a['licence']}) is marked unknown; do not publish until it is confirmed")
        if (cls == "attribution" or (cls is None and CREDIT_FAMILY.search(a["licence"]))) and not a.get("credit"):
            notes.append(f"asset {a['id']}: its licence ({a['licence']}) asks for a credit and none is recorded; set credit")
        if cls == "restricted":
            notes.append(f"asset {a['id']}: restricted licence ({a['licence']}); use it only inside what its terms allow")
    for g in kit.get("targets", []):
        channels = g.get("channels") or []
        if not channels:
            continue
        track = g.get("track") or next((t["id"] for t in kit.get("music", []) if g["cut"] in t.get("beds", {})), None)
        for a in kit["assets"]:
            if a["id"] in hidden or (owner.get(a["id"]) not in (None, track)):
                continue
            cls = licence_class(kit, a)
            what = f"track {owner[a['id']]}" if a["id"] in owner else f"asset {a['id']}"
            clash = [c for c in channels if c in (a.get("not_for") or [])]
            if clash:
                notes.append(f"target {g['id']}: {what} ({a['licence']}) is not licensed for {', '.join(clash)}")
            elif cls == "restricted":
                notes.append(f"target {g['id']}: {what} has a restricted licence; confirm it covers {', '.join(channels)}")
            elif cls == "limited":
                notes.append(f"target {g['id']}: {what} is free with usage limits; check them against {', '.join(channels)}")
            if "template" in channels and cls in ("limited", "restricted", "unknown"):
                notes.append(f"target {g['id']}: the film is a template for others and {what} is {cls}; passing it on may not be allowed")
    return errors, notes


def listing() -> list[dict]:
    rows = []
    sample.sweep()
    base = root("kits")
    if base.is_dir():
        for f in sorted(base.glob(f"*/{KIT_FILE}")):
            if sample.hidden(f.parent):
                continue
            try:
                kit = jsonfile.read(f)
            except EngineError:
                continue
            assets = kit.get("assets", [])
            cover = next((a.get("id") for kind in ("image", "logo") for a in assets if a.get("kind") == kind and a.get("id")), None)
            rows.append({"id": kit.get("id", f.parent.name), "name": kit.get("name", ""), "product": (kit.get("info") or {}).get("product", {}).get("name", ""),
                         "assets": len(assets), "claims": len((kit.get("info") or {}).get("claims", [])), "path": str(f.parent),
                         "cover": cover, "updated": f.stat().st_mtime})
    return rows


SECTIONS = ("info", "style", "music", "targets")


_GONE = object()


def _by_key(items: list) -> dict | None:
    keys = [i.get("id") if isinstance(i, dict) else i for i in items]
    return dict(zip(keys, items)) if all(isinstance(k, str) for k in keys) and len(set(keys)) == len(keys) else None


def rebase(base, mine, now):
    if mine == base:
        return now
    if now == base:
        return mine
    if base is _GONE and type(mine) is type(now) and isinstance(mine, (dict, list)):
        base = type(mine)()
    if all(isinstance(v, dict) for v in (base, mine, now)):
        merged = {k: rebase(*(v.get(k, _GONE) for v in (base, mine, now))) for k in [*now, *(k for k in mine if k not in now)]}
        return {k: v for k, v in merged.items() if v is not _GONE}
    if all(isinstance(v, list) for v in (base, mine, now)):
        b, m, n = _by_key(base), _by_key(mine), _by_key(now)
        if b is not None and m is not None and n is not None:
            first, then = (n, m) if list(m) == list(b) else (m, n)
            picked = {k: n.get(k, _GONE) if m.get(k, _GONE) == b.get(k, _GONE) else m.get(k, _GONE) for k in [*first, *then]}
            return [v for v in picked.values() if v is not _GONE]
    return mine


def _typed(base: dict, mine: dict, now: dict, merged: dict) -> dict:
    was, sent, kept = (s.get("palette") or {} for s in (base, mine, merged))
    origin = {n: o for n, o in (now.get("palette_origin") or {}).items() if n in kept and sent.get(n) == was.get(n)}
    out = {k: v for k, v in merged.items() if k != "palette_origin"}
    return {**out, "palette_origin": origin} if origin else out


@one_writer
def update(ref: str, section: str, value, merge: bool = True, base=...) -> dict:
    if section not in SECTIONS:
        raise EngineError(f"a kit's {section!r} is not changed this way; the sections are {', '.join(SECTIONS)} (assets come in through add)")
    kit, folder = load(ref)
    if merge and isinstance(value, dict) and isinstance(kit.get(section), dict):
        if section == "style":
            kit[section], _ = merge_style(kit[section], value)
        else:
            if section == "info" and isinstance(value.get("claims"), list):
                value = {**value, "claims": enter_drafts(kit["info"].get("claims", []), value["claims"])}
            kit[section] = {**kit[section], **value}
    else:
        now = kit.get(section)
        was = now if base is ... else type(value)() if base is None else base
        kit[section] = rebase(was, value, now)
        if section == "style" and all(isinstance(v, dict) for v in (was, value, now)):
            kit[section] = _typed(was, value, now, kit[section])
    save(kit, folder)
    return kit


def merge_style(old: dict, incoming: dict) -> tuple[dict, list[str]]:
    merged = {**old, **{k: v for k, v in incoming.items() if k not in ("palette", "palette_origin")}}
    palette, origin = dict(old.get("palette", {})), dict(old.get("palette_origin", {}))
    declared = incoming.get("palette_origin") if isinstance(incoming.get("palette_origin"), dict) else {}
    kept = []
    for name, colour in (incoming.get("palette") or {}).items():
        sampled = declared.get(name) == "sampled"
        if sampled and name in palette and name not in origin:
            kept.append(name)
            continue
        palette[name] = colour
        if sampled:
            origin[name] = "sampled"
        else:
            origin.pop(name, None)
    if palette:
        merged["palette"] = palette
    if origin:
        merged["palette_origin"] = origin
    else:
        merged.pop("palette_origin", None)
    return merged, kept


@one_writer
def set_style(ref: str, value: dict) -> tuple[dict, list[str]]:
    kit, folder = load(ref)
    kit["style"], kept = merge_style(kit["style"], value)
    save(kit, folder)
    return kit, kept


def enter_drafts(old: list, new: list) -> list:
    known = {c.get("id") for c in old if isinstance(c, dict)}
    out = []
    for c in new:
        if isinstance(c, dict) and c.get("drafted") and c.get("id") not in known and c.get("status") != "check":
            c = {**c, "status": "check"}
        out.append(c)
    return out


class InUse(EngineError):
    def __init__(self, message: str, used_by: list[str]):
        super().__init__(message)
        self.used_by = used_by


EDITABLE = ("role", "licence", "licence_class", "not_for", "credit", "source_url", "hints")
REF = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$")


def revision(folder: Path) -> str:
    return hashlib.sha1((Path(folder) / KIT_FILE).read_bytes()).hexdigest()


def asset_uses(kit: dict, asset_id: str) -> list[str]:
    uses = []
    if kit["info"]["product"].get("logo") == asset_id:
        uses.append("info.product.logo")
    uses += [f"feature {f['id']}" for f in kit["info"].get("features", []) if f.get("take") == asset_id]
    for t in kit.get("music", []):
        if t.get("asset") == asset_id:
            uses.append(f"music {t['id']}")
        uses += [f"music {t['id']} bed {cut}" for cut, bed in t.get("beds", {}).items() if bed.get("asset") == asset_id]
    return uses


def _asset(kit: dict, asset_id: str) -> dict:
    found = next((a for a in kit["assets"] if a["id"] == asset_id), None)
    if found is None:
        raise EngineError(f"the kit has no asset {asset_id!r}")
    return found


def _set_music(kit: dict, folder: Path, asset: dict, was: str | None) -> None:
    now, tracks = asset.get("role"), kit.setdefault("music", [])
    if now == MUSIC_ROLE and not any(t["asset"] == asset["id"] for t in tracks):
        tracks.append(_as_music(folder / asset["path"], asset, kit))
    elif was == MUSIC_ROLE and now != MUSIC_ROLE:
        gone = {t["id"] for t in tracks if t["asset"] == asset["id"]}
        held = [g["id"] for g in kit.get("targets", []) if g.get("track") in gone]
        if held:
            raise EngineError(f"asset {asset['id']} is the music of target {', '.join(held)}; change those first")
        kit["music"] = [t for t in tracks if t["id"] not in gone]


@one_writer
def edit_asset(ref: str, asset_id: str, changes: dict) -> dict:
    kit, folder = load(ref)
    asset = _asset(kit, asset_id)
    unknown = sorted(set(changes) - set(EDITABLE) - {"id"})
    if unknown:
        raise EngineError(f"an asset's {', '.join(unknown)} is not changed this way; the fields are {', '.join(EDITABLE)} and id")
    was = asset.get("role")
    for name in EDITABLE:
        if name not in changes:
            continue
        value = changes[name]
        if name == "licence":
            if not isinstance(value, str) or not value.strip():
                raise EngineError("every asset needs its licence; it cannot be emptied")
            asset[name] = value.strip()
        elif value is None or value == "":
            asset.pop(name, None)
        else:
            asset[name] = value
    if "role" in changes:
        _set_music(kit, folder, asset, was)
    new = changes.get("id")
    if new is not None and new != asset_id:
        if not isinstance(new, str) or not REF.match(new):
            raise EngineError(f"{new!r} is not an asset id (letters, digits, dot, underscore and hyphen, at most 64)")
        if any(a["id"] == new for a in kit["assets"]):
            raise EngineError(f"the kit already has an asset {new!r}")
        asset["id"] = new
        product = kit["info"]["product"]
        if product.get("logo") == asset_id:
            product["logo"] = new
        for f in kit["info"].get("features", []):
            if f.get("take") == asset_id:
                f["take"] = new
        for t in kit.get("music", []):
            if t.get("asset") == asset_id:
                t["asset"] = new
            for bed in t.get("beds", {}).values():
                if bed.get("asset") == asset_id:
                    bed["asset"] = new
    save(kit, folder)
    if asset["id"] != asset_id:
        old = folder / THUMBS / f"{asset_id}.webp"
        if old.is_file():
            old.replace(folder / THUMBS / f"{asset['id']}.webp")
    return asset


@one_writer
def remove_asset(ref: str, asset_id: str, files: bool = False) -> dict:
    kit, folder = load(ref)
    asset = _asset(kit, asset_id)
    uses = asset_uses(kit, asset_id)
    if uses:
        raise InUse(f"asset {asset_id} is still used by {', '.join(uses)}; change those first", uses)
    kit["assets"] = [a for a in kit["assets"] if a["id"] != asset_id]
    save(kit, folder)
    (folder / THUMBS / f"{asset_id}.webp").unlink(missing_ok=True)
    removed = []
    if files:
        base = folder.resolve()
        target = (folder / asset["path"]).resolve()
        shared = any((folder / a["path"]).resolve() == target for a in kit["assets"])
        if target != base and base in target.parents and not shared and target.exists():
            (shutil.rmtree if target.is_dir() else os.unlink)(target)
            removed.append(str(target))
        if not jobs.rendering():
            ours = re.compile(rf"{re.escape(asset_id)}(-[0-9a-f]{{12}})?-frames")
            for made in (folder / "builds" / "media").glob("*-frames"):
                if ours.fullmatch(made.name):
                    shutil.rmtree(made, ignore_errors=True)
    return {"removed": asset_id, "files": removed}
