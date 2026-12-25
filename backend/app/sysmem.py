import ctypes
import re
import subprocess
import sys
import time

_TTL = 2.0
_cache: tuple[float, dict | None] = (0.0, None)


def _linux() -> tuple[int, int]:
    vals: dict[str, int] = {}
    with open("/proc/meminfo", encoding="ascii") as fh:
        for line in fh:
            key, _, rest = line.partition(":")
            parts = rest.split()
            if parts:
                vals[key] = int(parts[0]) * 1024
    total = vals["MemTotal"]
    free = vals.get("MemAvailable", vals.get("MemFree", 0))
    return total - free, total


def _mac() -> tuple[int, int]:
    total = int(subprocess.run(["sysctl", "-n", "hw.memsize"], capture_output=True, text=True, timeout=2, check=True).stdout.strip())
    out = subprocess.run(["vm_stat"], capture_output=True, text=True, timeout=2, check=True).stdout
    size = re.search(r"page size of (\d+) bytes", out)
    page = int(size.group(1)) if size else 4096

    def pages(label: str) -> int:
        m = re.search(rf"^{re.escape(label)}:\s+(\d+)", out, re.M)
        return int(m.group(1)) if m else 0

    used = (pages("Pages active") + pages("Pages wired down") + pages("Pages occupied by compressor")) * page
    return min(used, total), total


class _MemoryStatusEx(ctypes.Structure):
    _fields_ = [
        ("dwLength", ctypes.c_ulong),
        ("dwMemoryLoad", ctypes.c_ulong),
        ("ullTotalPhys", ctypes.c_ulonglong),
        ("ullAvailPhys", ctypes.c_ulonglong),
        ("ullTotalPageFile", ctypes.c_ulonglong),
        ("ullAvailPageFile", ctypes.c_ulonglong),
        ("ullTotalVirtual", ctypes.c_ulonglong),
        ("ullAvailVirtual", ctypes.c_ulonglong),
        ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
    ]


def _windows() -> tuple[int, int]:
    st = _MemoryStatusEx()
    st.dwLength = ctypes.sizeof(_MemoryStatusEx)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(st)):
        raise OSError("GlobalMemoryStatusEx failed")
    return int(st.ullTotalPhys - st.ullAvailPhys), int(st.ullTotalPhys)


def memory() -> dict | None:
    global _cache
    now = time.monotonic()
    if now - _cache[0] < _TTL:
        return _cache[1]
    try:
        if sys.platform.startswith(("linux", "android")):
            used, total = _linux()
        elif sys.platform == "darwin":
            used, total = _mac()
        elif sys.platform == "win32":
            used, total = _windows()
        else:
            used, total = 0, 0
        value = {"used": used, "total": total} if total > 0 else None
    except (OSError, ValueError, KeyError, subprocess.SubprocessError):
        value = None
    _cache = (now, value)
    return value
