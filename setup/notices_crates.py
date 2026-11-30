import glob
import json
import os
import subprocess
import tomllib
from typing import Dict, List, Optional, Tuple

ROOT_CRATE = "formpromo"
VENDORED = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "licenses", "crate")
SOURCE_FILE = "SOURCE.txt"
LICENCE_PREFIXES = ("LICENSE", "LICENCE", "COPYING", "NOTICE", "COPYRIGHT", "UNLICENSE", "AUTHORS")
Crate = Tuple[str, str]


def locked_crates(tauri_dir: str) -> List[Crate]:
    with open(os.path.join(tauri_dir, "Cargo.lock"), "rb") as handle:
        packages = tomllib.load(handle)["package"]
    versions: Dict[str, List[str]] = {}
    for package in packages:
        versions.setdefault(package["name"], []).append(package["version"])
    by_key = {(p["name"], p["version"]): p for p in packages}
    root = next(p for p in packages if p["name"] == ROOT_CRATE)
    seen, queue = set(), [(root["name"], root["version"])]
    while queue:
        key = queue.pop()
        for spec in by_key[key].get("dependencies", []):
            dep = _dependency(spec, versions)
            if dep not in seen:
                seen.add(dep)
                queue.append(dep)
    return sorted(crate for crate in seen if "source" in by_key[crate])


def _dependency(spec: str, versions: Dict[str, List[str]]) -> Crate:
    parts = spec.split(" ")
    if len(parts) >= 2:
        return parts[0], parts[1]
    return parts[0], versions[parts[0]][0]


def cargo_metadata(tauri_dir: str, offline: bool) -> Dict[Crate, dict]:
    cargo = os.environ.get("CARGO", "cargo")
    command = [cargo, "metadata", "--format-version", "1", "--locked"] + (["--offline"] if offline else [])
    try:
        done = subprocess.run(command, cwd=tauri_dir, capture_output=True, text=True, check=True, timeout=900)
    except (OSError, subprocess.SubprocessError):
        return {}
    return {(p["name"], p["version"]): p for p in json.loads(done.stdout)["packages"]}


def _registry_manifest(crate: Crate) -> Optional[str]:
    home = os.environ.get("CARGO_HOME", os.path.join(os.path.expanduser("~"), ".cargo"))
    found = glob.glob(os.path.join(home, "registry", "src", "*", f"{crate[0]}-{crate[1]}", "Cargo.toml"))
    return found[0] if found else None


def _from_manifest(path: str) -> dict:
    with open(path, "rb") as handle:
        package = tomllib.load(handle).get("package", {})
    return {"license": package.get("license"), "license_file": package.get("license-file"),
            "repository": package.get("repository"), "manifest_path": path}


def describe(crate: Crate, metadata: Dict[Crate, dict]) -> dict:
    meta = metadata.get(crate)
    if meta is None:
        manifest = _registry_manifest(crate)
        meta = _from_manifest(manifest) if manifest else {}
    folder = os.path.dirname(meta["manifest_path"]) if meta.get("manifest_path") else None
    files = _licence_files(folder, meta.get("license_file")) if folder and os.path.isdir(folder) else []
    state = "files" if files else ("no-files" if folder and os.path.isdir(folder) else "missing")
    vendored = vendored_texts(crate) if not files else None
    return {
        "licence": meta.get("license") or ("see licence file" if meta.get("license_file") else "unknown here"),
        "source": meta.get("repository") or f"https://crates.io/crates/{crate[0]}/{crate[1]}",
        "files": vendored[0] if vendored else files,
        "state": "vendored" if vendored else state,
        "note": vendored[1] if vendored else "",
    }


def vendored_texts(crate: Crate) -> Optional[Tuple[List[Tuple[str, str]], str]]:
    """The licence texts kept in licenses/crate for a crate published without any, and a note naming their source."""
    folder = os.path.join(VENDORED, f"{crate[0]}-{crate[1]}")
    source_path = os.path.join(folder, SOURCE_FILE)
    if not os.path.isfile(source_path):
        return None
    files = [(name, _read(os.path.join(folder, name))) for name in sorted(os.listdir(folder))
             if name != SOURCE_FILE and os.path.isfile(os.path.join(folder, name))]
    if not files:
        return None
    rel = f"licenses/crate/{crate[0]}-{crate[1]}/{SOURCE_FILE}"
    return files, vendored_note(_read(source_path), rel)


def vendored_note(source: str, rel: str) -> str:
    lines = source.splitlines()
    urls = [line.split(": ", 1)[1].strip() for line in lines if line.startswith("  ") and ": http" in line]
    if lines and lines[0].startswith("reconstructed from SPDX"):
        return (f"The published crate carries no licence file and none exists upstream; the text below is {lines[0]} "
                f"({', '.join(urls)}). Provenance: {rel}.")
    return (f"The published crate carries no licence file; the texts below are the upstream files {', '.join(urls)}. "
            f"Provenance: {rel}.")


def _read(path: str) -> str:
    with open(path, "r", encoding="utf-8", errors="replace") as handle:
        return handle.read()


def _licence_files(folder: str, named: Optional[str]) -> List[Tuple[str, str]]:
    names = sorted(name for name in os.listdir(folder) if name.upper().startswith(LICENCE_PREFIXES)
                   and os.path.isfile(os.path.join(folder, name)))
    if named and named not in names and os.path.isfile(os.path.join(folder, named)):
        names.append(named)
    return [(name, _read(os.path.join(folder, name))) for name in names]
