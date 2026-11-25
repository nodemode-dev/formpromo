#!/usr/bin/env python3
"""python3 setup/build_packages.py: build the .formpkg packages under plugins/ reproducibly.

  [--out DIR]    where the packages go (default builds/packages)
  --check        build twice into scratch folders and fail unless the bytes are identical and every property holds
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLUGINS = ROOT / "plugins"
ZIP_DATE = (1980, 1, 1, 0, 0, 0)
KINDS = {"effect-stack", "wgsl-kernel", "audio-chain", "caption-look", "lut", "timeline-template", "script-plugin", "action-set", "preset", "theme", "native-plugin"}
PERMISSIONS = {"document", "files-read", "files-write", "network", "models", "native-code"}
REQUIRED = ("id", "name", "product", "kind", "version", "author", "licence", "native", "permissions")
ID = re.compile(r"^[a-z0-9][a-z0-9-]{1,63}$")
SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
MAX_FILE = 1 << 20
LOOPBACK = re.compile(r"^https?://(127\.0\.0\.1|localhost|\[::1\])(:|/|$)")
MODULE_SYNTAX = re.compile(r"^\s*(import\s+[\w{*'\"]|export\s+(default|const|let|var|function|class|\{|\*))", re.M)
LINK = re.compile(r"<link\s+rel=\"stylesheet\"\s+href=\"([^\":]+)\"\s*/?>")
SCRIPT = re.compile(r"<script\s+src=\"([^\":]+)\"\s*></script>")
LOCAL_REF = re.compile(r"""<(?:script|link|img|iframe|source|audio|video)\b[^>]*\b(?:src|href)=["'](?!#|data:|https?:|about:)([^"']+)["']""", re.I)
NETWORK_CALL =re.compile(r"""(?:fetch\(|XMLHttpRequest[^;]*?\.open\()\s*(?:[^,)]*,\s*)?["'](https?://[^"']*)["']""")


class PackageError(Exception):
    pass


def app_version() -> str:
    first = (ROOT / "VERSION").read_text(encoding="utf-8").splitlines()[0].strip()
    version = first[1:] if first.startswith("v") else first
    if not SEMVER.match(version):
        raise PackageError(f"VERSION {first!r} is not N.N.N")
    return version


def manifest_of(folder: Path, version: str) -> dict:
    source = json.loads((folder / "formpkg.json").read_text(encoding="utf-8"))
    manifest = {**source, "format": "formai-package", "format_version": 1, "version": version}
    missing = [k for k in REQUIRED if k not in manifest]
    if missing:
        raise PackageError(f"{folder.name}: formpkg.json lacks {', '.join(missing)}")
    if not isinstance(manifest["id"], str) or not ID.match(manifest["id"]):
        raise PackageError(f"{folder.name}: id must match {ID.pattern}")
    if not isinstance(manifest["kind"], str) or manifest["kind"] not in KINDS:
        raise PackageError(f"{folder.name}: kind {manifest['kind']!r} is not one of the eleven kinds")
    perms = manifest["permissions"]
    if not isinstance(perms, list) or not all(isinstance(p, str) for p in perms) or len(set(perms)) != len(perms) or not set(perms) <= PERMISSIONS:
        raise PackageError(f"{folder.name}: permissions must be unique and drawn from {', '.join(sorted(PERMISSIONS))}")
    if not isinstance(manifest["native"], bool) or (not manifest["native"] and "native-code" in perms):
        raise PackageError(f"{folder.name}: native-code needs native true, and native is a boolean")
    for key in ("name", "author", "licence", "product"):
        if not isinstance(manifest[key], str) or not manifest[key].strip():
            raise PackageError(f"{folder.name}: {key} must be a non-empty string")
    if manifest["product"] in ("", ) or any(c in manifest["product"] for c in "/\\."):
        raise PackageError(f"{folder.name}: product has a path character")
    if not isinstance(manifest.get("description"), str) or not manifest["description"].strip():
        raise PackageError(f"{folder.name}: description must be non-empty")
    for key in ("width", "height"):
        if key in manifest and (not isinstance(manifest[key], int) or isinstance(manifest[key], bool) or manifest[key] < 1):
            raise PackageError(f"{folder.name}: {key} must be a positive integer")
    if "minimum_app" in manifest and not SEMVER.match(str(manifest["minimum_app"])):
        raise PackageError(f"{folder.name}: minimum_app must be N.N.N")
    return manifest


def files_of(folder: Path, main: str) -> list[tuple[str, Path]]:
    src = folder / "src"
    if not src.is_dir():
        raise PackageError(f"{folder.name}: no src folder")
    found = []
    for path in sorted(src.rglob("*")):
        if path.is_dir():
            continue
        rel = path.relative_to(src).as_posix()
        if path.is_symlink():
            raise PackageError(f"{folder.name}: {rel} is a symlink")
        if not rel.isascii():
            raise PackageError(f"{folder.name}: {rel} has a non-ASCII name")
        if any(part.startswith(".") for part in rel.split("/")):
            raise PackageError(f"{folder.name}: {rel} starts with a dot")
        if path.stat().st_size > MAX_FILE:
            raise PackageError(f"{folder.name}: {rel} is over 1 MB")
        found.append((rel, path))
    names = [n for n, _ in found]
    if main not in names:
        raise PackageError(f"{folder.name}: main {main!r} is not under src/")
    if "manifest.json" in names:
        raise PackageError(f"{folder.name}: src/manifest.json would shadow the built manifest")
    return sorted(found, key=lambda item: item[0])


def lint(folder: Path, files: list[tuple[str, Path]]) -> None:
    for rel, path in files:
        if rel.endswith(".html"):
            text = path.read_text(encoding="utf-8")
            if re.search(r"<script[^>]*type\s*=\s*[\"']module[\"']", text, re.I):
                raise PackageError(f"{folder.name}: {rel} loads an ES module, which the sandboxed panel cannot")
        if rel.startswith("js/") and rel.endswith(".js"):
            text = path.read_text(encoding="utf-8")
            if MODULE_SYNTAX.search(text):
                raise PackageError(f"{folder.name}: {rel} uses import or export, which a classic script cannot")
            for url in NETWORK_CALL.findall(text):
                if not LOOPBACK.match(url):
                    raise PackageError(f"{folder.name}: {rel} calls {url}, which is not a loopback address")


def inline_page(folder: Path, rel: str, text: str, by_name: dict, used: set) -> str:
    def take(name: str, closing: str) -> str:
        if name not in by_name:
            raise PackageError(f"{folder.name}: {rel} names {name}, which is not under src/")
        body = by_name[name].read_text(encoding="utf-8")
        if closing in body.lower():
            raise PackageError(f"{folder.name}: {name} contains {closing}, which would end the inlined block")
        used.add(name)
        return body.strip("\n")

    text = LINK.sub(lambda m: "<style>\n" + take(m.group(1), "</style") + "\n</style>", text)
    text = SCRIPT.sub(lambda m: "<script>\n" + take(m.group(1), "</script") + "\n</script>", text)
    left = LOCAL_REF.findall(text)
    if left:
        raise PackageError(f"{folder.name}: {rel} still loads {left[0]}; a sandboxed panel cannot fetch its own files")
    return text


def entries_of(folder: Path, files: list[tuple[str, Path]]) -> list[tuple[str, bytes]]:
    by_name = dict(files)
    used: set = set()
    pages = {}
    for rel, path in files:
        if rel.endswith(".html"):
            pages[rel] = inline_page(folder, rel, path.read_text(encoding="utf-8"), by_name, used).encode("utf-8")
    return [(rel, pages[rel] if rel in pages else path.read_bytes()) for rel, path in files if rel not in used]


def manifest_bytes(manifest: dict) -> bytes:
    return (json.dumps(manifest, indent=1, sort_keys=True, ensure_ascii=False) + "\n").encode("utf-8")


def entry(name: str) -> zipfile.ZipInfo:
    info = zipfile.ZipInfo(name, date_time=ZIP_DATE)
    info.compress_type = zipfile.ZIP_STORED
    info.create_system = 3
    info.external_attr = 0o100644 << 16
    return info


def build_one(folder: Path, version: str, out: Path) -> dict:
    manifest = manifest_of(folder, version)
    files = files_of(folder, manifest.get("main", "index.html"))
    lint(folder, files)
    out.mkdir(parents=True, exist_ok=True)
    target = out / f"{manifest['id']}.formpkg"
    staged = target.with_name(target.name + ".tmp")
    with zipfile.ZipFile(staged, "w", compression=zipfile.ZIP_STORED) as z:
        z.writestr(entry("manifest.json"), manifest_bytes(manifest))
        shipped = entries_of(folder, files)
        for rel, data in shipped:
            z.writestr(entry(rel), data)
    os.replace(staged, target)
    data = target.read_bytes()
    return {"id": manifest["id"], "path": target, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "entries": len(shipped) + 1}


def build_all(out: Path) -> list[dict]:
    version = app_version()
    folders = sorted(p.parent for p in PLUGINS.glob("*/formpkg.json"))
    if not folders:
        raise PackageError("no plugins/*/formpkg.json found")
    return [build_one(folder, version, out) for folder in folders]


def verify(package: Path) -> list[str]:
    problems = []
    with zipfile.ZipFile(package) as z:
        if z.testzip() is not None:
            problems.append("a member fails its CRC")
        infos = z.infolist()
        names = [i.filename for i in infos]
        if not names or names[0] != "manifest.json":
            problems.append("manifest.json is not the first entry")
        if names[1:] != sorted(names[1:]):
            problems.append("entries after the manifest are not sorted")
        for i in infos:
            if i.compress_type != zipfile.ZIP_STORED:
                problems.append(f"{i.filename} is not stored")
            if i.date_time != ZIP_DATE:
                problems.append(f"{i.filename} has date {i.date_time}")
            if i.create_system != 3 or i.extra or i.filename.endswith("/"):
                problems.append(f"{i.filename} has a stray property")
        raw = z.read("manifest.json")
        parsed = json.loads(raw.decode("utf-8"))
        if manifest_bytes(parsed) != raw:
            problems.append("manifest.json is not sorted keys, indent 1, one newline")
    return problems


def check() -> int:
    work = Path(tempfile.mkdtemp(prefix="formpromo-packages-"))
    try:
        first = build_all(work / "a")
        second = build_all(work / "b")
        bad = 0
        for a, b in zip(first, second):
            problems = verify(a["path"])
            if a["sha256"] != b["sha256"]:
                problems.append(f"two builds differ ({a['sha256']} and {b['sha256']})")
            for p in problems:
                print(f"{a['id']}: {p}", file=sys.stderr)
            bad += len(problems)
            print(f"{a['id']}: {a['bytes']} bytes, sha256 {a['sha256']}, {a['entries']} entries" + ("" if not problems else ", FAILED"))
        return 1 if bad else 0
    finally:
        shutil.rmtree(work, ignore_errors=True)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="build_packages.py", description="Build the .formpkg packages under plugins/.")
    p.add_argument("--out", default=str(ROOT / "builds" / "packages"))
    p.add_argument("--check", action="store_true")
    a = p.parse_args(argv)
    try:
        if a.check:
            return check()
        for built in build_all(Path(a.out).expanduser()):
            print(f"{built['path']}  {built['bytes']} bytes  sha256 {built['sha256']}  {built['entries']} entries")
        return 0
    except PackageError as e:
        print(f"build_packages: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
