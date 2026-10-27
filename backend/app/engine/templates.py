import json
import re
import shutil
import zipfile
from pathlib import Path, PurePosixPath

from . import EngineError, jsonfile, schema
from .paths import BUILTIN_TEMPLATES, root

TEMPLATE_FILE = "template.json"
ZIP_DATE = (1980, 1, 1, 0, 0, 0)
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")


def _scan(base: Path) -> dict[str, Path]:
    found = {}
    if base.is_dir():
        for f in sorted(base.glob(f"*/{TEMPLATE_FILE}")):
            try:
                tid = json.loads(f.read_text(encoding="utf-8")).get("id")
            except (OSError, json.JSONDecodeError):
                continue
            if isinstance(tid, str):
                found.setdefault(tid, f.parent)
    return found


def builtin() -> dict[str, Path]:
    return _scan(BUILTIN_TEMPLATES)


def user() -> dict[str, Path]:
    return _scan(root("templates_user"))


def locate(ref: str) -> Path:
    p = Path(ref).expanduser()
    if p.is_file() and p.name.endswith(".json"):
        return p.parent
    if p.is_dir() and (p / TEMPLATE_FILE).is_file():
        return p
    for registry in (builtin(), user()):
        if ref in registry:
            return registry[ref]
    raise EngineError(f"no template {ref!r}; `formpromo template list` shows the ones there are")


def load(ref: str) -> tuple[dict, Path]:
    folder = locate(ref)
    return jsonfile.read(folder / TEMPLATE_FILE), folder


def listing() -> list[dict]:
    rows = []
    for origin, registry in (("builtin", builtin()), ("user", user())):
        for tid, folder in registry.items():
            t = jsonfile.read(folder / TEMPLATE_FILE)
            rows.append({"id": tid, "name": t.get("name", tid), "origin": origin, "version": t.get("version", ""), "wave": t.get("wave"),
                         "cuts": [c.get("id") for c in t.get("cuts", [])], "aspects": t.get("aspects", []), "hosts": t.get("hosts", [])})
    return rows


def check(tpl: dict) -> list[str]:
    errs = schema.errors("template", tpl)
    if errs:
        return errs
    scenes = tpl["scenes"]
    seen = set()
    for cut in tpl["cuts"]:
        if cut["id"] in seen:
            errs.append(f"cuts: {cut['id']!r} appears twice")
        seen.add(cut["id"])
        for i, step in enumerate(cut["sequence"]):
            where = f"cuts/{cut['id']}/sequence/{i}"
            if step["scene"] not in scenes:
                errs.append(f"{where}: no scene {step['scene']!r}")
            for kind, sid in step.get("scene_for", {}).items():
                if sid not in scenes:
                    errs.append(f"{where}: scene_for {kind} names no scene {sid!r}")
            if "fit" in step["timing"] and step.get("each") != "info.features" and not (step.get("each") == "info.claims" and step.get("per_item")):
                errs.append(f"{where}: fit timing needs each: info.features, or info.claims with per_item")
            if "scene_for" in step and step.get("each") != "info.features":
                errs.append(f"{where}: scene_for needs each: info.features")
    for sid, scene in scenes.items():
        for name, binding in scene.get("slots", {}).items():
            uses_item = any(isinstance(v, str) and v.startswith("item.") for v in binding.values())
            if uses_item and not any(s["scene"] == sid or sid in s.get("scene_for", {}).values()
                                     for c in tpl["cuts"] for s in c["sequence"] if s.get("each")):
                errs.append(f"scenes/{sid}/slots/{name}: binds to item but no each step uses this scene")
    return errs


def _taken(tid: str) -> None:
    if not SLUG.match(tid):
        raise EngineError(f"{tid!r} is not a template id (lowercase letters, digits and hyphens)")
    if tid in builtin():
        raise EngineError(f"{tid!r} is a built-in template's id")
    if tid in user():
        raise EngineError(f"a user template {tid!r} already exists")


def _save_user(tpl: dict) -> Path:
    errs = check(tpl)
    if errs:
        raise EngineError("the template would not be valid:\n  " + "\n  ".join(errs))
    folder = root("templates_user") / tpl["id"]
    jsonfile.write(folder / TEMPLATE_FILE, tpl)
    return folder


def new(tid: str, name: str) -> Path:
    _taken(tid)
    tpl = {
        "format": "formpromo-template", "format_version": 1, "id": tid, "name": name, "origin": "user", "version": "1.0.0",
        "hosts": ["preview"], "aspects": ["16:9"],
        "scenes": {"title": {"type": "headline", "slots": {"title": {"from": "info.product.name"}}}},
        "cuts": [{"id": "main", "label": "Main", "seconds": 15, "sequence": [{"scene": "title", "timing": {"fill": 1}}]}],
    }
    return _save_user(tpl)


def duplicate(src: str, tid: str, name: str | None = None) -> Path:
    tpl, folder = load(src)
    _taken(tid)
    copy = dict(tpl)
    copy.update({"id": tid, "name": name or f"{tpl['name']} (copy)", "origin": "user", "version": "1.0.0", "based_on": f"{tpl['id']}@{tpl['version']}"})
    copy.pop("wave", None)
    dest = _save_user(copy)
    for extra in sorted(folder.rglob("*")):
        rel = extra.relative_to(folder)
        if extra.is_file() and rel.as_posix() != TEMPLATE_FILE:
            (dest / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(extra, dest / rel)
    return dest


def _members(folder: Path) -> list[Path]:
    out = []
    poster = folder / "poster.webp"
    if poster.is_file():
        out.append(poster)
    media = folder / "media"
    if media.is_dir():
        out += sorted(p for p in media.rglob("*") if p.is_file())
    return out


def export(ref: str, out: Path | None = None) -> Path:
    tpl, folder = load(ref)
    errs = check(tpl)
    if errs:
        raise EngineError("the template is not valid, so it is not exported:\n  " + "\n  ".join(errs))
    out = Path(out) if out else Path.cwd() / f"{tpl['id']}-{tpl['version']}.fptemplate"
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_STORED) as z:
        info = zipfile.ZipInfo(TEMPLATE_FILE, ZIP_DATE)
        z.writestr(info, json.dumps(tpl, indent=2, ensure_ascii=False, sort_keys=True) + "\n")
        for f in _members(folder):
            z.writestr(zipfile.ZipInfo(f.relative_to(folder).as_posix(), ZIP_DATE), f.read_bytes())
    return out


def _safe(name: str) -> bool:
    p = PurePosixPath(name)
    return not p.is_absolute() and ".." not in p.parts and (name in (TEMPLATE_FILE, "poster.webp") or (p.parts[0] == "media" and len(p.parts) > 1))


def import_(file: Path, replace: bool = False) -> Path:
    try:
        z = zipfile.ZipFile(file)
    except (OSError, zipfile.BadZipFile) as e:
        raise EngineError(f"{file} is not a .fptemplate file: {e}") from None
    with z:
        names = [n for n in z.namelist() if not n.endswith("/")]
        if TEMPLATE_FILE not in names:
            raise EngineError(f"{file} has no {TEMPLATE_FILE} at its root")
        bad = [n for n in names if not _safe(n)]
        if bad:
            raise EngineError(f"{file} holds files a template may not carry: {', '.join(bad[:5])}")
        try:
            tpl = json.loads(z.read(TEMPLATE_FILE).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as e:
            raise EngineError(f"{file}: {TEMPLATE_FILE} is not valid JSON: {e}") from None
        if not isinstance(tpl, dict) or tpl.get("format") != "formpromo-template":
            raise EngineError(f"{file}: {TEMPLATE_FILE} is not a FormPromo template")
        if tpl.get("origin") != "user":
            tpl["based_on"] = tpl.get("based_on") or f"{tpl.get('id')}@{tpl.get('version')}"
            tpl["origin"] = "user"
            tpl.pop("wave", None)
        tid = tpl.get("id", "")
        errs = check(tpl)
        if errs:
            raise EngineError(f"{file} holds a template that is not valid:\n  " + "\n  ".join(errs))
        if replace and tid in user() and tid not in builtin():
            shutil.rmtree(user()[tid])
        _taken(tid)
        dest = _save_user(tpl)
        for n in names:
            if n != TEMPLATE_FILE:
                target = dest / n
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(z.read(n))
    return dest


def update(tid: str, tpl: dict) -> Path:
    if tid in builtin():
        raise EngineError(f"{tid!r} is built in and cannot be changed; duplicate it first")
    if tid not in user():
        raise EngineError(f"no user template {tid!r}")
    if not isinstance(tpl, dict) or tpl.get("id") != tid or tpl.get("origin") != "user":
        raise EngineError(f"the new document must keep id {tid!r} and origin user")
    return _save_user(tpl)
