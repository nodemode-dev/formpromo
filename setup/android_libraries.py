"""Reads every native library in a built APK and fails when one needs another that neither the APK nor Android has.

  python3 setup/android_libraries.py android/app/build/outputs/apk/release/app-release.apk
"""
import io
import struct
import sys
import zipfile
from pathlib import PurePosixPath

ANDROID = {f"lib{name}.so" for name in (
    "aaudio", "amidi", "android", "binder_ndk", "c", "camera2ndk", "dl", "EGL", "GLESv1_CM", "GLESv2", "GLESv3", "icu",
    "jnigraphics", "log", "m", "mediandk", "nativehelper", "nativewindow", "neuralnetworks", "OpenMAXAL", "OpenSLES",
    "stdc++", "sync", "vulkan", "z")}


def needed(data: bytes) -> list[str]:
    """The DT_NEEDED names of a 64-bit little-endian ELF file."""
    start, size, count = struct.unpack_from("<Q", data, 32)[0], *struct.unpack_from("<HH", data, 54)
    loads, dynamic = [], None
    for i in range(count):
        kind, _, offset, address, _, length = struct.unpack_from("<IIQQQQ", data, start + i * size)
        if kind == 1:
            loads.append((address, offset, length))
        elif kind == 2:
            dynamic = (offset, length)
    if dynamic is None:
        return []
    entries = [struct.unpack_from("<QQ", data, at) for at in range(dynamic[0], sum(dynamic), 16)]
    table = next((value for tag, value in entries if tag == 5), 0)
    strings = next(offset + table - address for address, offset, length in loads if address <= table < address + length)
    names = [strings + value for tag, value in entries if tag == 1]
    return [data[at:data.index(b"\0", at)].decode() for at in names]


def libraries(data: bytes, inside: str = "") -> dict[str, list[str]]:
    found = {}
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for name in archive.namelist():
            if name.endswith((".imy", ".zip")):
                body = archive.read(name)
                if zipfile.is_zipfile(io.BytesIO(body)):
                    found.update(libraries(body, f"{inside}{name}!"))
            elif ".so" in PurePosixPath(name).name:
                body = archive.read(name)
                if body[:6] == b"\x7fELF\x02\x01":
                    found[inside + name] = needed(body)
    return found


def main() -> int:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    with open(sys.argv[1], "rb") as file:
        found = libraries(file.read())
    have = ANDROID | {PurePosixPath(name).name for name in found}
    faults = {name: gone for name, wants in sorted(found.items()) if (gone := [w for w in wants if w not in have])}
    for name, gone in faults.items():
        print(f"{name.rpartition('!')[2]} needs {', '.join(gone)}, not in the APK", file=sys.stderr)
    if not found:
        print("no native library was found in the APK", file=sys.stderr)
    else:
        print(f"native libraries: {len(found)} read, {len(faults)} with something missing")
    return 1 if faults or not found else 0


if __name__ == "__main__":
    sys.exit(main())
