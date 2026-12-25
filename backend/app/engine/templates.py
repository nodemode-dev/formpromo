import json
import os
import re
import shutil
import tempfile
import zipfile
import zlib
from functools import lru_cache
from pathlib import Path, PurePosixPath

from . import EngineError, jsonfile, posters, schema
from .paths import BUILTIN_TEMPLATES, CONTRACTS, root

TEMPLATE_FILE = "template.json"
ZIP_DATE = (1980, 1, 1, 0, 0, 0)
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
SCENE_PARAMS = "scene-params.json"
HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")
PALETTE_NAME = re.compile(r"^[a-z][a-z0-9-]{0,31}$")


@lru_cache(maxsize=1)
def scene_params() -> dict:
    return json.loads((CONTRACTS / SCENE_PARAMS).read_text(encoding="utf-8"))


def declared_params(kind: str) -> dict[str, dict]:
    types = scene_params()["types"]
    spec = types.get(kind) or types["generic"]
    return {p["key"]: p for g in spec["groups"] for p in g["params"]}


def _shown(v) -> str:
    return f"{v:g}" if isinstance(v, float) else str(v)


def _range(p: dict) -> str:
    unit = f" {p['unit']}" if p.get("unit") else ""
    return f"{_shown(p['min'])} to {_shown(p['max'])}{unit}"


def _param_problem(p: dict, value) -> str | None:
    kind = p["kind"]
    if kind == "number":
        whole = float(p.get("step", 0)).is_integer() and float(p["min"]).is_integer()
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            return f"{json.dumps(value)} is not a number; it takes {'a whole number' if whole else 'a number'} from {_range(p)}"
        if value < p["min"] or value > p["max"]:
            return f"{_shown(value)} is out of range; it takes {_range(p)}"
        if whole and not float(value).is_integer():
            return f"{_shown(value)} is not a whole number; it takes a whole number from {_range(p)}"
        return None
    if kind == "choice":
        values = [o["value"] for o in p["options"]]
        return None if value in values else f"{json.dumps(value)} is not one of {', '.join(json.dumps(v) for v in values)}"
    if kind == "toggle":
        return None if isinstance(value, bool) else f"{json.dumps(value)} is not true or false"
    if kind == "colour":
        ok = isinstance(value, str) and (HEX.match(value) or PALETTE_NAME.match(value))
        return None if ok else f"{json.dumps(value)} is not a colour; it takes a hex colour such as #0d0d10 or a palette name such as accent"
    if kind == "text":
        return None if isinstance(value, str) else f"{json.dumps(value)} is not text"
    return f"the catalogue gives it a kind FormPromo does not know ({kind})"


def param_errors(kind: str, params, where: str) -> list[str]:
    if not isinstance(params, dict):
        return [f"{where}: params must be an object"]
    declared = declared_params(kind)
    known = kind in scene_params()["types"]
    errs = []
    for key, value in params.items():
        p = declared.get(key)
        if p is None:
            errs.append(f"{where}/{key}: the {kind} scene has no param {key!r}" + ("" if known else " (it is not in contracts/scene-params.json, so only the plain scene's params apply)")
                        + f"; it takes {', '.join(sorted(declared))}")
            continue
        problem = _param_problem(p, value)
        if problem:
            errs.append(f"{where}/{key} ({p['label']}, {kind} scene): {problem}")
    return errs


def scene_param_errors(scene: dict, sid: str) -> list[str]:
    kind = scene.get("type", "")
    errs = param_errors(kind, scene.get("params", {}), f"scenes/{sid}/params")
    for asp, extra in (scene.get("layouts") or {}).items():
        errs += param_errors(kind, extra, f"scenes/{sid}/layouts/{asp}")
    return errs


def _under(path: str, *fields: str) -> bool:
    return any(path == f or path.startswith(f + ".") for f in fields)


def claim_binding_errors(tpl: dict) -> list[str]:
    each_claim = {s["scene"] for c in tpl["cuts"] for s in c["sequence"] if s.get("each") == "info.claims"}
    errs = []
    for sid, scene in tpl["scenes"].items():
        for name, binding in scene.get("slots", {}).items():
            for path in (binding.get("from"), binding.get("fallback_from")):
                if not path:
                    continue
                if _under(path, "info.claims"):
                    use = '{"claim": "<claim id>"}'
                elif sid in each_claim and _under(path, "item.text", "item.data"):
                    use = '{"claim": "item.id"}'
                else:
                    continue
                errs.append(f"scenes/{sid}/slots/{name}: {path} would show a claim without its source and its \"Not yet verified\" label; use {use} instead")
    return errs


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


def _fit_needs(t: dict) -> dict:
    claims, copy = set(), set()
    scenes = t.get("scenes", {})
    for cut in t.get("cuts", []):
        for step in cut.get("sequence", []):
            if step.get("optional") or "scene" not in step:
                continue
            for slot in scenes.get(step["scene"], {}).get("slots", {}).values():
                if not isinstance(slot, dict) or {"fallback", "fallback_from", "fallback_role"} & slot.keys():
                    continue
                if isinstance(slot.get("claim"), str) and "." not in slot["claim"]:
                    claims.add(slot["claim"])
                if str(slot.get("from", "")).startswith("info.copy."):
                    copy.add(slot["from"][len("info.copy."):])
    return {**t.get("needs", {}), "claims": sorted(claims), "copy": sorted(copy)}


def listing() -> list[dict]:
    rows = []
    for origin, registry in (("builtin", builtin()), ("user", user())):
        for tid, folder in registry.items():
            t = jsonfile.read(folder / TEMPLATE_FILE)
            rows.append({"id": tid, "name": t.get("name", tid), "origin": origin, "version": t.get("version", ""), "wave": t.get("wave"),
                         "cuts": [c.get("id") for c in t.get("cuts", [])], "aspects": t.get("aspects", []), "hosts": t.get("hosts", []),
                         "description": t.get("description", ""), "tags": t.get("tags", []), "needs": _fit_needs(t),
                         "scene_types": sorted({s.get("type") for s in t.get("scenes", {}).values() if s.get("type")}),
                         "poster": posters.find(tid, t.get("version", ""), folder, origin) is not None})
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
        errs += scene_param_errors(scene, sid)
        for asp in scene.get("layouts", {}):
            if asp not in tpl["aspects"]:
                errs.append(f"scenes/{sid}/layouts/{asp}: the template does not list the aspect {asp}")
        for name, binding in scene.get("slots", {}).items():
            uses_item = any(isinstance(v, str) and v.startswith("item.") for v in binding.values())
            if uses_item and not any(s["scene"] == sid or sid in s.get("scene_for", {}).values()
                                     for c in tpl["cuts"] for s in c["sequence"] if s.get("each")):
                errs.append(f"scenes/{sid}/slots/{name}: binds to item but no each step uses this scene")
    errs += claim_binding_errors(tpl)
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


def summary(tpl: dict) -> dict:
    return {"id": tpl.get("id"), "name": tpl.get("name"), "version": tpl.get("version"), "origin": tpl.get("origin"), "hosts": tpl.get("hosts", []),
            "aspects": tpl.get("aspects", []), "cuts": [c.get("id") for c in tpl.get("cuts", [])], "scenes": len(tpl.get("scenes", {})),
            "description": tpl.get("description", ""), "tags": tpl.get("tags", [])}


def import_(file: Path, replace: bool = False, dry: bool = False) -> Path | dict:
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
            broken = z.testzip()
        except (EOFError, NotImplementedError, OSError, RuntimeError, zipfile.BadZipFile, zlib.error) as e:
            raise EngineError(f"{file} is damaged or cannot be read: {e}") from None
        if broken:
            raise EngineError(f"{file} is damaged: {broken} inside it cannot be read")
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
        if dry:
            exists = tid in user() and tid not in builtin()
            if not exists:
                _taken(tid)
            return {"valid": True, "template": summary(tpl), "errors": [], "exists": exists, "files": [n for n in names if n != TEMPLATE_FILE]}
        old = user().get(tid) if replace and tid not in builtin() else None
        if old is None:
            _taken(tid)
        base = root("templates_user")
        dest = base / tid
        if dest.is_dir() and not any(dest.iterdir()):
            dest.rmdir()
        if dest.exists() and not (old and dest.samefile(old)):
            raise EngineError(f"{dest} is in the way: it is not the template {tid!r}. Move it out of the templates folder and import again")
        base.mkdir(parents=True, exist_ok=True)
        tmp = Path(tempfile.mkdtemp(dir=base, prefix=".import-"))
        fresh, kept = tmp / "new", tmp / "old"
        try:
            for n in names:
                if n != TEMPLATE_FILE:
                    target = fresh / n
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(z.read(n))
            jsonfile.write(fresh / TEMPLATE_FILE, tpl)
            if old:
                os.replace(old, kept)
            try:
                os.replace(fresh, dest)
            except OSError:
                if old:
                    os.replace(kept, old)
                raise
        except OSError as e:
            raise EngineError(f"{file} could not be imported: {e}") from None
        finally:
            if dest.exists() or not kept.exists():
                shutil.rmtree(tmp, ignore_errors=True)
    return dest


def update(tid: str, tpl: dict) -> Path:
    if tid in builtin():
        raise EngineError(f"{tid!r} is built in and cannot be changed; duplicate it first")
    if tid not in user():
        raise EngineError(f"no user template {tid!r}")
    if not isinstance(tpl, dict) or tpl.get("id") != tid or tpl.get("origin") != "user":
        raise EngineError(f"the new document must keep id {tid!r} and origin user")
    return _save_user(tpl)


def remove(tid: str) -> None:
    if tid in builtin():
        raise EngineError(f"{tid!r} is built in and cannot be removed")
    if tid not in user():
        raise EngineError(f"no user template {tid!r}")
    shutil.rmtree(user()[tid])


def _needed(needs: dict, body: dict) -> dict:
    text = json.dumps(body)
    kept = {}
    for key, names in needs.items():
        if key == "lists":
            keep = [n for n in names if f"info.{n}" in text or f'"{n}.' in text]
        else:
            keep = [n for n in names if f'"{n}"' in text]
        if keep:
            kept[key] = keep
    return kept


def from_document(doc: dict, tid: str, name: str | None = None) -> Path:
    source = (doc.get("template") or {}).get("id") or ""
    tpl, folder = load(source)
    _taken(tid)
    cut = next((c for c in tpl["cuts"] if c["id"] == doc.get("cut")), None)
    if cut is None:
        raise EngineError(f"template {source} has no cut {doc.get('cut')!r} any more, so this build cannot be made into a template")
    if doc.get("aspect") not in tpl["aspects"]:
        raise EngineError(f"template {source} has no {doc.get('aspect')} layout any more")
    used = {s["scene"] for s in cut["sequence"]} | {sid for s in cut["sequence"] for sid in s.get("scene_for", {}).values()}
    scenes = {sid: scene for sid, scene in tpl["scenes"].items() if sid in used}
    title = name or f"{tpl['name']} ({cut.get('label') or cut['id']})"
    kept = {**tpl, "id": tid, "name": title, "origin": "user", "version": "1.0.0", "based_on": f"{tpl['id']}@{tpl['version']}",
            "aspects": [doc["aspect"]], "scenes": scenes, "cuts": [{**cut, "label": title}]}
    for dropped in ("wave", "poster", "needs"):
        kept.pop(dropped, None)
    needs = _needed(tpl.get("needs", {}), {"scenes": scenes, "cut": cut})
    if needs:
        kept["needs"] = needs
    dest = _save_user(kept)
    for extra in sorted(folder.rglob("*")):
        rel = extra.relative_to(folder)
        if extra.is_file() and rel.parts[0] == "media":
            (dest / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(extra, dest / rel)
    return dest
