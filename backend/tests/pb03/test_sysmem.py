import pytest

from app import sysmem


@pytest.fixture(autouse=True)
def clear_cache(monkeypatch):
    monkeypatch.setattr(sysmem, "_cache", (-1e9, None))
    monkeypatch.setattr(sysmem.sys, "platform", "linux")


def test_memory_reports_used_and_total(monkeypatch):
    monkeypatch.setattr(sysmem, "_linux", lambda: (3, 10))
    assert sysmem.memory() == {"used": 3, "total": 10}


def test_memory_is_cached_for_two_seconds(monkeypatch):
    clock = [100.0]
    calls = []
    monkeypatch.setattr(sysmem.time, "monotonic", lambda: clock[0])
    monkeypatch.setattr(sysmem, "_linux", lambda: calls.append(1) or (len(calls), 10))
    assert sysmem.memory()["used"] == 1
    clock[0] = 101.9
    assert sysmem.memory()["used"] == 1
    clock[0] = 102.1
    assert sysmem.memory()["used"] == 2


@pytest.mark.parametrize("error", [OSError("no proc"), KeyError("MemTotal"), ValueError("bad")])
def test_memory_is_none_when_reading_fails(monkeypatch, error):
    def boom():
        raise error
    monkeypatch.setattr(sysmem, "_linux", boom)
    assert sysmem.memory() is None


def test_memory_is_none_for_a_zero_total_or_an_unknown_platform(monkeypatch):
    monkeypatch.setattr(sysmem, "_linux", lambda: (0, 0))
    assert sysmem.memory() is None
    monkeypatch.setattr(sysmem, "_cache", (-1e9, None))
    monkeypatch.setattr(sysmem.sys, "platform", "plan9")
    assert sysmem.memory() is None


def test_linux_reader_prefers_available_over_free(monkeypatch, tmp_path):
    text = "MemTotal:       1000 kB\nMemFree:         100 kB\nMemAvailable:    400 kB\nHugePages_Total:       0\n"
    real_open = open
    monkeypatch.setattr("builtins.open", lambda path, *a, **k: real_open(tmp_path / "m", *a, **k) if path == "/proc/meminfo" else real_open(path, *a, **k))
    (tmp_path / "m").write_text(text)
    assert sysmem._linux() == (600 * 1024, 1000 * 1024)
    (tmp_path / "m").write_text("MemTotal: 1000 kB\nMemFree: 100 kB\n")
    assert sysmem._linux() == (900 * 1024, 1000 * 1024)


def test_mac_reader_counts_active_wired_and_compressed_pages(monkeypatch):
    outputs = {"sysctl": "1000000\n", "vm_stat": "Mach Virtual Memory Statistics: (page size of 1000 bytes)\nPages active:   100.\nPages wired down:  50.\nPages occupied by compressor: 10.\nPages free: 999.\n"}

    class Done:
        def __init__(self, out):
            self.stdout = out

    monkeypatch.setattr(sysmem.subprocess, "run", lambda cmd, **k: Done(outputs[cmd[0]]))
    assert sysmem._mac() == (160000, 1000000)
    outputs["vm_stat"] = "Pages active: 9999999.\n"
    assert sysmem._mac() == (1000000, 1000000)
