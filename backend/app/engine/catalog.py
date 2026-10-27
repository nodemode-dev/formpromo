import json
import re

from . import EngineError, jsonfile, templates
from .paths import CONTRACTS

ROLE = re.compile(r"^[a-z][a-z0-9-]{0,31}$")


def _enums() -> tuple[list[str], list[str]]:
    schema = json.loads((CONTRACTS / "template.schema.json").read_text(encoding="utf-8"))
    return schema["properties"]["hosts"]["items"]["enum"], schema["$defs"]["aspect"]["enum"]


def scene_types() -> dict:
    types: dict[str, dict] = {}
    roles: set[str] = set()
    markers: set[str] = set()
    for registry in (templates.builtin(), templates.user()):
        for tid, folder in registry.items():
            try:
                tpl = jsonfile.read(folder / templates.TEMPLATE_FILE)
            except EngineError:
                continue
            for scene in tpl.get("scenes", {}).values():
                kind = scene.get("type")
                if not kind:
                    continue
                row = types.setdefault(kind, {"slots": set(), "params": set(), "used_by": [], "sample": scene})
                row["slots"].update(scene.get("slots", {}))
                row["params"].update(scene.get("params", {}))
                if tid not in row["used_by"]:
                    row["used_by"].append(tid)
                for binding in scene.get("slots", {}).values():
                    roles.update(r for r in (binding.get("role"), binding.get("fallback_role")) if isinstance(r, str) and ROLE.match(r))
            needs = tpl.get("needs", {})
            roles.update(needs.get("roles", []))
            markers.update(needs.get("markers", []))
            for cut in tpl.get("cuts", []):
                for step in cut.get("sequence", []):
                    if isinstance(step.get("start_at"), dict) and step["start_at"].get("marker"):
                        markers.add(step["start_at"]["marker"])
                    if isinstance(step.get("requires"), str) and ROLE.match(step["requires"]):
                        roles.add(step["requires"])
    hosts, aspects = _enums()
    return {"types": {k: {**v, "slots": sorted(v["slots"]), "params": sorted(v["params"])} for k, v in sorted(types.items())},
            "roles": sorted(roles), "markers": sorted(markers), "hosts": hosts, "aspects": aspects}
