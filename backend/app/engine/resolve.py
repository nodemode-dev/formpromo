import re
from dataclasses import dataclass, field
from pathlib import Path

from . import EngineError, captions, kits, templates

ILLUSTRATIVE = re.compile(r"lorem ipsum|placeholder|\bTBD\b|\bTODO\b|\bXXX+\b|\byour [a-z ]{1,24} here\b|\b(?:example|sample|dummy) (?:text|copy|data|name)\b|\billustrative\b", re.I)
KIT_ONLY_STYLE = ("references", "palette_origin")
FONT_FILES = (".ttf", ".otf", ".woff", ".woff2")
LISTS = {"info.features": "features", "info.claims": "claims", "info.platforms": "platforms"}
SILENT_BAR = 2.0


@dataclass
class Entry:
    scene: str
    timing: dict
    start_at: dict | None = None
    items: list = field(default_factory=list)
    scenes: list = field(default_factory=list)
    bars: list = field(default_factory=list)


def _cut_of(template: dict, cut: str) -> dict:
    for c in template["cuts"]:
        if c["id"] == cut:
            return c
    raise EngineError(f"template {template['id']} has no cut {cut!r} (it has {', '.join(c['id'] for c in template['cuts'])})")


def _track_of(kit: dict, cut: str, track: str | None) -> dict | None:
    music = kit.get("music", [])
    if track:
        for t in music:
            if t["id"] == track:
                if cut not in t.get("beds", {}):
                    raise EngineError(f"track {track!r} has no bed for cut {cut!r}")
                return t
        raise EngineError(f"the kit has no track {track!r}")
    for g in kit.get("targets", []):
        if g["cut"] == cut and g.get("track"):
            return _track_of(kit, cut, g["track"])
    for t in music:
        if cut in t.get("beds", {}):
            return t
    return None


def _roles(kit: dict) -> dict[str, list[str]]:
    roles: dict[str, list[str]] = {}
    hidden = kits.ideas_only(kit)
    for a in kit["assets"]:
        if a.get("role") and a["id"] not in hidden:
            roles.setdefault(a["role"], []).append(a["id"])
    return roles


def _needs(kit: dict, template: dict, markers: dict, roles: dict) -> None:
    needs = template.get("needs", {})
    missing = [f"marker {m}" for m in needs.get("markers", []) if m not in markers]
    missing += [f"an asset with role {r}" for r in needs.get("roles", []) if r not in roles]
    missing += [f"info.{lst}" for lst in needs.get("lists", []) if not kit["info"].get(lst)]
    if missing:
        raise EngineError(f"template {template['id']} needs " + ", ".join(missing) + " in this kit")


def _items(kit: dict, step: dict, cut: str) -> list:
    if step["each"] != "info.features":
        found = [x for x in kit["info"].get(LISTS[step["each"]], [])
                 if not (isinstance(x, dict) and (x.get("id") in step.get("skip", []) or x.get("status") in ("cut", "check")))]
        if step.get("per_item") and step["each"] == "info.claims":
            rule = step["per_item"]
            found = [{**c, "cuts": {cut: {**rule, "drop": rule.get("drop", len(found) - i)}}} for i, c in enumerate(found)]
        return found[:step["limit"]] if step.get("limit") else found
    every = kit["info"].get("features", [])
    if step.get("per_item"):
        rule = step["per_item"]
        every = [f if cut in f.get("cuts", {}) else {**f, "cuts": {**f.get("cuts", {}), cut: {**rule, "drop": rule.get("drop", len(every) - i)}}}
                 for i, f in enumerate(every)]
    present = [(i, f) for i, f in enumerate(every) if cut in f["cuts"]]
    present.sort(key=lambda p: (0, p[1]["cuts"][cut]["order"], p[0]) if "order" in p[1]["cuts"][cut] else (1, 0, p[0]))
    found = [f for _, f in present]
    return found[:step["limit"]] if step.get("limit") else found


def _expand(kit: dict, template: dict, cut: str, roles: dict) -> list[Entry]:
    entries = []
    for step in _cut_of(template, cut)["sequence"]:
        if step.get("optional") and step.get("requires") and step["requires"] not in roles:
            continue
        e = Entry(step["scene"], step["timing"], step.get("start_at"))
        if step.get("each"):
            e.items = _items(kit, step, cut)
            if not e.items:
                continue
            e.scenes = [step.get("scene_for", {}).get(it.get("kind", "take"), step["scene"]) if isinstance(it, dict) else step["scene"] for it in e.items]
        entries.append(e)
    return entries


def _fit(items: list[dict], cut: str, n: int) -> list[list]:
    rule = lambda it: it["cuts"][cut]
    natural = lambda it: rule(it).get("bars") or rule(it).get("ideal") or 1
    floor = lambda it: rule(it).get("min") or natural(it)
    cur = [[it, natural(it)] for it in items]
    total = lambda: sum(b for _, b in cur)
    drops = [it["id"] for it in sorted((it for it in items if isinstance(rule(it).get("drop"), int)), key=lambda it: rule(it)["drop"])]
    while total() > n:
        shrinkable = [c for c in cur if c[1] > floor(c[0])]
        if shrinkable and total() - n <= len(shrinkable):
            for c in shrinkable:
                if total() > n:
                    c[1] -= 1
            continue
        if not drops:
            raise EngineError(f"the features for cut {cut!r} need {total()} bars and their span has {n}")
        victim = drops.pop(0)
        cur = [c for c in cur if c[0]["id"] != victim]
    growers = sorted((c for c in cur if isinstance(rule(c[0]).get("grow"), int)), key=lambda c: rule(c[0])["grow"])
    i = 0
    while total() < n and growers:
        growers[i % len(growers)][1] += 1
        i += 1
    return cur


def _allocate(span: list[Entry], t0: float, t1: float, bar: float, cut: str, slack: float) -> list[tuple]:
    length = t1 - t0
    fills = [e for e in span if "fill" in e.timing]
    fixed = sum(e.timing["bars"] for e in span if "bars" in e.timing) * bar
    fits = [e for e in span if "fit" in e.timing]
    if len(fits) > 1:
        raise EngineError(f"cut {cut!r} has two fit steps between the same pins")
    for e in fits:
        natural = sum(it["cuts"][cut].get("bars") or it["cuts"][cut].get("ideal") or 1 for it in e.items)
        target = natural if fills and fixed + natural * bar <= length + slack else round((length - fixed) / bar)
        fitted = _fit(e.items, cut, max(0, target))
        keep = {id(c[0]) for c in fitted}
        e.scenes = [s for it, s in zip(e.items, e.scenes) if id(it) in keep]
        e.items = [c[0] for c in fitted]
        e.bars = [c[1] for c in fitted]
    used = fixed + sum(sum(e.bars) for e in fits) * bar
    free = max(0.0, length - used) if length - used >= -slack else length - used
    if free < 0:
        raise EngineError(f"cut {cut!r}: the steps from {t0:.3f}s need {used:.3f}s and have {length:.3f}s before the next pin")
    shares = {}
    if fills:
        weight = sum(e.timing["fill"] for e in fills)
        whole = free / bar
        for e in fills[:-1]:
            shares[id(e)] = max(1, round(whole * e.timing["fill"] / weight)) * bar if whole >= len(fills) else free * e.timing["fill"] / weight
        shares[id(fills[-1])] = free - sum(shares.values())
    out = []
    t = t0
    pieces = []
    for e in span:
        if e.items:
            for it, scene, b in zip(e.items, e.scenes, e.bars or [None] * len(e.items)):
                dur = shares[id(e)] / len(e.items) if "fill" in e.timing else (b or e.timing.get("bars", 1)) * bar
                pieces.append((e, it, scene, dur))
        else:
            dur = shares[id(e)] if "fill" in e.timing else e.timing["bars"] * bar
            pieces.append((e, None, e.scene, dur))
    for k, (e, it, scene, dur) in enumerate(pieces):
        end = t1 if k == len(pieces) - 1 else t + dur
        out.append((scene, it, t, end))
        t = end
    return out


def _timeline(entries: list[Entry], markers: dict, bar: float, seconds: float, cut: str, slack: float) -> list[tuple]:
    spans, current, start = [], [], 0.0
    for e in entries:
        if e.start_at:
            at = markers[e.start_at["marker"]] + e.start_at.get("offset_bars", 0) * bar
            if current:
                spans.append((current, start, at))
            elif at > 1e-6:
                raise EngineError(f"cut {cut!r}: nothing fills the film before {e.start_at['marker']}")
            current, start = [], at
        current.append(e)
    spans.append((current, start, seconds))
    out = []
    for span, t0, t1 in spans:
        if t1 <= t0 + 1e-6:
            raise EngineError(f"cut {cut!r}: a pin at {t0:.3f}s comes at or after the next one ({t1:.3f}s)")
        out += _allocate(span, t0, t1, bar, cut, slack)
    return out


def _dig(obj, path: list[str]):
    for i, part in enumerate(path):
        if isinstance(obj, list):
            found = [_dig(x, path[i:]) for x in obj]
            return [x for x in found if isinstance(x, str) and x] or None
        if not isinstance(obj, dict) or part not in obj:
            return None
        obj = obj[part]
    return obj


class _Slots:
    def __init__(self, kit: dict, roles: dict):
        self.kit, self.roles = kit, roles
        self.claims = {c["id"]: c for c in kit["info"]["claims"]}
        self.used_claims: list[dict] = []
        self.used_assets: set[str] = set()

    def resolve(self, binding: dict, item: dict) -> dict | None:
        if "text" in binding:
            return {"text": binding["text"]}
        if "from" in binding:
            head, *rest = binding["from"].split(".")
            value = _dig(item, rest) if head == "item" else _dig(self.kit[head], rest)
            if value is None and binding.get("fallback_from"):
                head2, *rest2 = binding["fallback_from"].split(".")
                value = _dig(item, rest2) if head2 == "item" else _dig(self.kit[head2], rest2)
            if value is None:
                if "fallback" not in binding:
                    return None
                if isinstance(binding["fallback"], str) and binding["fallback"].strip():
                    return {"text": binding["fallback"], "placeholder": True}
                return {"text": binding["fallback"]}
            return {"text": value}
        if "claim" in binding:
            cid = item.get("claim") if binding["claim"] == "item.claim" else item.get("id") if binding["claim"] == "item.id" else binding["claim"]
            if not cid:
                return None
            c = self.claims.get(cid)
            if c is None:
                raise EngineError(f"the kit has no claim {cid!r}")
            if c["status"] == "cut":
                raise EngineError(f"claim {cid!r} is cut and cannot be shown")
            if cid not in {u["id"] for u in self.used_claims}:
                used = {"id": cid, "text": c["text"], "source": c["source"]["ref"], "status": c["status"]}
                if c.get("evidence"):
                    used["evidence"] = c["evidence"]
                self.used_claims.append(used)
            slot = {"text": c["text"], "claim": cid}
            if c.get("evidence"):
                slot["evidence"] = c["evidence"]
            if c.get("data"):
                slot["data"] = c["data"]
            if c["status"] == "check":
                slot["check"] = True
            return slot
        if "role" in binding:
            ids = []
            for role in [binding["role"]] + ([binding["fallback_role"]] if binding.get("fallback_role") else []):
                if role == "features.take":
                    ids = [f["take"] for f in self.kit["info"].get("features", []) if f.get("take")]
                else:
                    ids = [item["take"]] if role == "item.take" else self.roles.get(role, [])
                if ids:
                    break
            if not ids:
                return None
            self.used_assets.update(ids)
            return {"asset": ids if binding.get("many") else ids[0]}
        raise EngineError(f"a slot binding FormPromo does not know: {binding}")


def resolve(kit: dict, template: dict, cut: str, track: str | None = None, aspect: str | None = None, fps: int = 30, folder: Path | None = None) -> dict:
    unsourced = kits.unsourced(kit)
    if unsourced:
        raise EngineError("\n".join(unsourced))
    aspect = aspect or template["aspects"][0]
    if aspect not in template["aspects"]:
        raise EngineError(f"template {template['id']} has no {aspect} layout (it has {', '.join(template['aspects'])})")
    music = _track_of(kit, cut, track)
    if music is None:
        bed = {"seconds": _cut_of(template, cut)["seconds"], "markers": {}}
        bar = SILENT_BAR
    else:
        bed = music["beds"][cut]
        bar = bed.get("bar_seconds") or 240 / music["bpm"]
    seconds = bed["seconds"]
    roles = _roles(kit)
    _needs(kit, template, bed["markers"], roles)
    for m in bed["markers"]:
        if bed["markers"][m] > seconds:
            raise EngineError(f"bed {cut} of {music['id'] if music else 'the silent bed'}: marker {m} is after the bed's end")
    bad = [e for sid, sc in template["scenes"].items() for e in templates.scene_param_errors(sc, sid)]
    if bad:
        raise EngineError(f"template {template['id']} has scene params FormPromo cannot use:\n  " + "\n  ".join(bad))
    bare = templates.claim_binding_errors(template)
    if bare:
        raise EngineError(f"template {template['id']} shows claims without their source:\n  " + "\n  ".join(bare))
    placed = _timeline(_expand(kit, template, cut, roles), bed["markers"], bar, seconds, cut, 0.5 / fps)
    total = round(seconds * fps)
    slots = _Slots(kit, roles)
    shots = []
    for scene_id, item, a, b in placed:
        fa, fb = round(a * fps), (total if b >= seconds - 1e-9 else round(b * fps))
        if fb <= fa:
            raise EngineError(f"cut {cut!r}: {item['id'] if item else scene_id} gets no frames")
        scene = template["scenes"][scene_id]
        filled = {}
        for name, binding in scene.get("slots", {}).items():
            r = slots.resolve(binding, item or {})
            if r is not None:
                filled[name] = r
        params = dict(scene.get("params", {}))
        params.update(scene.get("layouts", {}).get(aspect, {}))
        for key in ("wide", "retitle"):
            if item and key in item:
                params[key] = item[key]
        shot = {"id": item["id"] if item else scene_id, "scene": scene_id, "type": scene["type"], "start": fa, "frames": fb - fa, "slots": filled}
        if params:
            shot["params"] = params
        if "transition" in scene:
            shot["transition"] = scene["transition"]
        shots.append(shot)
    bed_asset = bed.get("asset")
    if bed_asset:
        slots.used_assets.add(bed_asset)
    faces = {v.strip() for v in (kit["style"].get("type") or {}).values() if isinstance(v, str) and v.strip()}
    slots.used_assets.update(a["id"] for a in kit["assets"] if a["kind"] == "font" and Path(a["path"]).suffix.lower() in FONT_FILES
                             and faces & {a["id"], Path(a["path"]).stem})
    assets = {a["id"]: a for a in kit["assets"]}
    track_id = music["id"] if music else None
    target = next((g for g in kit.get("targets", []) if g["cut"] == cut and g.get("track") in (None, track_id) and g["aspect"] == aspect), {})
    width, height = target.get("width"), target.get("height")
    if not width:
        width, height = {"16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1080, 1080), "4:5": (1080, 1350),
                         "886:1920": (886, 1920), "3:4": (1200, 1600)}[aspect]
    caps = None
    spoken = next((a for a in kit["assets"] if a.get("role") == "transcript" and a["kind"] == "transcript"), None)
    if spoken and folder is not None and cut in ((spoken.get("hints") or {}).get("cuts") or [cut]):
        file = Path(folder) / spoken["path"]
        if not file.is_file():
            raise EngineError(f"the transcript {spoken['id']} is not at {file}")
        caps = {"asset": spoken["id"], **captions.build(file, target.get("fps", fps), total, float((spoken.get("hints") or {}).get("offset", 0)))}
        slots.used_assets.add(spoken["id"])
    doc = {
        "format": "formpromo-document", "format_version": 1,
        "kit": {"id": kit["id"], "name": kit["name"]},
        "template": {"id": template["id"], "version": template["version"], "origin": template["origin"]},
        "cut": cut, "aspect": aspect, "fps": target.get("fps", fps), "width": width, "height": height,
        "frames": total,
        "markers": {k: round(s * fps) for k, s in bed["markers"].items()},
        "style": {k: v for k, v in kit["style"].items() if k not in KIT_ONLY_STYLE},
        "shots": shots,
        "assets": [{k: assets[i][k] for k in ("id", "kind", "path", "sha256", "licence", "credit") if k in assets[i]} for i in sorted(slots.used_assets) if i in assets],
        "claims": slots.used_claims,
    }
    if music:
        doc["track"], doc["bpm"] = music["id"], music["bpm"]
    if bed_asset:
        doc["bed"] = bed_asset
    if caps:
        doc["captions"] = caps
    found = placeholders(doc)
    if found:
        doc["placeholders"] = found
    return doc


def placeholders(doc: dict) -> list[dict]:
    found = []
    for shot in doc["shots"]:
        for name, slot in shot["slots"].items():
            text = slot.get("text")
            if text is None:
                continue
            joined = " ".join(text) if isinstance(text, list) else text
            if slot.get("placeholder"):
                found.append({"shot": shot["id"], "slot": name, "text": joined, "why": "stand-in"})
            elif ILLUSTRATIVE.search(joined):
                slot["placeholder"] = True
                found.append({"shot": shot["id"], "slot": name, "text": joined, "why": "wording"})
    return found


def placeholder_notes(doc: dict) -> list[str]:
    return [f"shot {p['shot']} slot {p['slot']} reads as {'a template stand-in' if p['why'] == 'stand-in' else 'illustrative wording'}: {p['text'][:60]!r}; give it real copy or keep it labelled as example material" for p in doc.get("placeholders", [])]
