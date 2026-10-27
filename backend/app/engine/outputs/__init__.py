import urllib.error
from pathlib import Path

from .. import EngineError, templates
from .base import Output
from .formcut import FormCut
from .preview import Preview

OUTPUTS: dict[str, Output] = {o.name: o for o in (Preview(), FormCut())}


def get(name: str) -> Output:
    if name not in OUTPUTS:
        raise EngineError(f"no output called {name!r}; one of {', '.join(OUTPUTS)}")
    return OUTPUTS[name]


def listing() -> list[dict]:
    return [o.describe() for o in OUTPUTS.values()]


def realise(name: str, doc: dict, kit_folder: Path, options: dict | None = None) -> dict:
    out = get(name)
    tid = (doc.get("template") or {}).get("id")
    try:
        hosts = templates.load(tid)[0].get("hosts", [name]) if tid else [name]
    except EngineError:
        hosts = [name]
    if name not in hosts:
        raise EngineError(f"template {tid} does not list {out.label} among its hosts ({', '.join(hosts)})")
    try:
        return out.realise(doc, Path(kit_folder), options or {})
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise EngineError(f"{out.label} could not finish: {e}") from None
