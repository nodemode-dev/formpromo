import json
import shutil
from pathlib import Path

from . import EngineError, jsonfile
from .paths import DATA, REPO, root

PREFIX = "window.PROMO_DOCS="
FILM_FILES = ["render.py", "prep.py", "intro.py", "encode.py", "encode4k.py", "verify.py", "sheet.py", "build_versions.py", "fpconfig.py",
              "run_all.sh", "run_g.sh", "run_4k.sh", "bundle-rejoin.sh"]


def key(doc: dict) -> str:
    k = f"{doc['cut']}__{doc['track']}" if doc.get("track") else doc["cut"]
    return k if doc["aspect"] == "16:9" else f"{k}__{doc['aspect'].replace(':', 'x')}"


def save_build(doc: dict, kit_folder: Path) -> Path:
    path = kit_folder / "builds" / f"{key(doc)}.document.json"
    jsonfile.write(path, doc)
    return path


def _read_docs(path: Path) -> dict:
    if not path.is_file():
        return {}
    text = path.read_text(encoding="utf-8").strip()
    if not text.startswith(PREFIX):
        raise EngineError(f"{path} is not a FormPromo documents file")
    try:
        return json.loads(text[len(PREFIX):].rstrip(";"))
    except json.JSONDecodeError as e:
        raise EngineError(f"{path} is not readable: {e}") from None


def stage_document(doc: dict, film: Path | None = None) -> Path:
    film = Path(film) if film else root("film")
    path = film / "data" / "documents.js"
    docs = _read_docs(path)
    docs[key(doc)] = doc
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(PREFIX + json.dumps(docs, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    tmp.replace(path)
    return path


def setup_film(film: Path | None = None) -> list[str]:
    film = Path(film) if film else root("film")
    film.mkdir(parents=True, exist_ok=True)
    copied = []
    for name in FILM_FILES:
        src = REPO / "pipeline" / "render" / name
        if src.is_file():
            shutil.copy2(src, film / name)
            copied.append(name)
    shutil.copy2(REPO / "pipeline" / "timeline" / "timeline.html", film / "timeline.html")
    copied.append("timeline.html")
    (film / "data").mkdir(exist_ok=True)
    (film / "logs").mkdir(exist_ok=True)
    for src in sorted(DATA.glob("*.js")):
        dest = film / "data" / src.name
        if src.name == "documents.js" and dest.exists():
            continue
        shutil.copy2(src, dest)
        copied.append(f"data/{src.name}")
    return copied
