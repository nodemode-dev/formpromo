import hashlib
import shutil
import sys
import threading
import time
import types
from pathlib import Path

from ..agent import agent_config as cfg
from . import EngineError, jobs, jsonfile
from .paths import REPO, ROOTS, root

SHIPPED = ("formpromo-sample",)
KIT_FILE = "kit.json"
MARK = ".sample-refresh.json"
NOTE_DAYS = 14
IGNORE = shutil.ignore_patterns("builds", ".thumbs", "__pycache__", MARK)
_lock = threading.RLock()
_seen: dict[str, float] = {}
_swept = False
_making: dict[str, set[str]] = {}
_failed: dict[str, str] = {}
_differ: dict[str, list[str]] = {}
_module = None


def shipped(kit_id: str) -> Path | None:
    f = REPO / "examples" / kit_id / KIT_FILE
    return f if kit_id in SHIPPED and f.is_file() else None


def revision_of(path: Path) -> int:
    try:
        value = jsonfile.read(path).get("sample_revision")
    except (EngineError, AttributeError):
        return 0
    return value if isinstance(value, int) and not isinstance(value, bool) else 0


def _stamp() -> str:
    return time.strftime("%Y%m%d-%H%M%S")


def _aside(base: Path, kit_id: str) -> Path:
    stamp = _stamp()
    target = base / f"{kit_id}.old-{stamp}"
    n = 2
    while target.exists():
        target = base / f"{kit_id}.old-{stamp}-{n}"
        n += 1
    return target


def _retire_posters() -> None:
    cache = cfg.data_dir() / "posters"
    if not cache.is_dir():
        return
    target = cache.with_name(f"posters.old-{_stamp()}")
    try:
        cache.rename(target)
    except OSError:
        pass


def _stage(src: Path, base: Path, kit_id: str, mark: dict | None) -> Path:
    for stale in base.glob(f".{kit_id}.new-*"):
        shutil.rmtree(stale, ignore_errors=True)
    tmp = base / f".{kit_id}.new-{_stamp()}-{threading.get_ident()}"
    shutil.copytree(src, tmp, ignore=IGNORE)
    if mark:
        jsonfile.write(tmp / MARK, mark)
    return tmp


def ensure(kit_id: str) -> Path | None:
    src = shipped(kit_id)
    if src is None:
        return None
    base = root("kits")
    named = base / kit_id
    with _lock:
        current = named / KIT_FILE
        try:
            mtime = current.stat().st_mtime
        except OSError:
            mtime = None
        if mtime is not None and _seen.get(kit_id) == mtime:
            return current
        old = None
        try:
            base.mkdir(parents=True, exist_ok=True)
            want = revision_of(src)
            if mtime is None:
                if named.exists():
                    old = _aside(base, kit_id)
                tmp = _stage(src.parent, base, kit_id, None)
                if old is not None:
                    named.rename(old)
                tmp.rename(named)
            else:
                have = revision_of(current)
                if have < want:
                    old = _aside(base, kit_id)
                    mark = {"kit": kit_id, "from_revision": have or None, "to_revision": want, "old_copy": str(old), "at": round(time.time(), 3)}
                    tmp = _stage(src.parent, base, kit_id, mark)
                    named.rename(old)
                    tmp.rename(named)
                    _retire_posters()
                    jobs.notify({"type": "kits"})
        except OSError:
            if not named.exists() and old is not None and old.exists():
                try:
                    old.rename(named)
                except OSError:
                    pass
            return current if current.is_file() else None
        _seen[kit_id] = current.stat().st_mtime
    start_beds(kit_id)
    return current


def sweep() -> None:
    global _swept
    if _swept:
        return
    _swept = True
    for kit_id in SHIPPED:
        try:
            if (root("kits") / kit_id / KIT_FILE).is_file():
                ensure(kit_id)
        except EngineError:
            continue


def hidden(folder: Path) -> bool:
    name = folder.name
    return name.startswith(".") or any(name.startswith(f"{k}.old-") for k in SHIPPED)


def _make_beds():
    global _module
    if _module is None:
        path = REPO / "examples" / SHIPPED[0] / "make_beds.py"
        if not path.is_file():
            raise EngineError(f"{path} is not in this copy of FormPromo")
        mod = types.ModuleType("formpromo_sample_make_beds")
        mod.__file__ = str(path)
        sys.modules[mod.__name__] = mod
        exec(compile(path.read_text(encoding="utf-8"), str(path), "exec"), mod.__dict__)
        _module = mod
    return _module


def _kit(kit_id: str) -> dict | None:
    f = root("kits") / kit_id / KIT_FILE
    if not f.is_file():
        f = shipped(kit_id)
    try:
        return jsonfile.read(f) if f else None
    except EngineError:
        return None


def _missing(kit_id: str, kit: dict) -> list[tuple]:
    try:
        rows = _make_beds().beds(kit, ROOTS)
    except Exception as e:
        _failed[kit_id] = f"{type(e).__name__}: {e}"
        return []
    return [r for r in rows if not r[2].is_file()]


def start_beds(kit_id: str) -> bool:
    if kit_id not in SHIPPED:
        return False
    with _lock:
        if kit_id in _making:
            return True
        kit = _kit(kit_id)
        if kit is None:
            return False
        missing = _missing(kit_id, kit)
        if not missing:
            return False
        _making[kit_id] = {r[3]["id"] for r in missing}
        _failed.pop(kit_id, None)
    threading.Thread(target=_generate, args=(kit_id, kit), name=f"formpromo-beds-{kit_id}", daemon=True).start()
    return True


def _digest(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _generate(kit_id: str, kit: dict) -> None:
    differ = []
    try:
        mod = _make_beds()
        done = set()
        for cut, bed, target, asset in mod.beds(kit, ROOTS):
            if target in done or target.is_file():
                continue
            mod.write_wav(target, mod.synth(bed["seconds"], bed["markers"]))
            done.add(target)
            if asset.get("sha256") and _digest(target) != asset["sha256"]:
                differ.append(asset["id"])
    except Exception as e:
        _failed[kit_id] = f"{type(e).__name__}: {e}"
    finally:
        with _lock:
            _making.pop(kit_id, None)
            _differ[kit_id] = differ
    jobs.notify({"type": "kit", "id": kit_id})


def generating(kit_id: str) -> set[str]:
    return set(_making.get(kit_id, ()))


def notes(kit_id: str, folder: Path) -> list[str]:
    if kit_id not in SHIPPED:
        return []
    out = []
    mark = Path(folder) / MARK
    if mark.is_file():
        try:
            m = jsonfile.read(mark)
            if time.time() - float(m.get("at") or 0) < NOTE_DAYS * 86400:
                was = f"revision {m['from_revision']}" if m.get("from_revision") else "no revision"
                out.append(f"the sample kit was replaced with this build's copy (revision {m.get('to_revision')}); your earlier copy ({was}) is kept at {m.get('old_copy')}")
        except (EngineError, TypeError, ValueError, KeyError):
            pass
    if _making.get(kit_id):
        out.append(f"the sample's timing beds ({', '.join(sorted(_making[kit_id]))}) are being generated by make_beds.py")
    elif _failed.get(kit_id):
        out.append(f"the sample's timing beds could not be generated: {_failed[kit_id]}")
    elif _differ.get(kit_id):
        out.append(f"the generated beds {', '.join(_differ[kit_id])} differ from the sha256 the kit records (this machine's numpy or maths library rounds differently); they play the same music")
    return out
