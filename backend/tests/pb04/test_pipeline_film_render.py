import sys
import types

import pytest

from pb04_helpers import load


@pytest.fixture()
def render(monkeypatch):
    monkeypatch.setitem(sys.modules, "playwright", types.ModuleType("playwright"))
    monkeypatch.setitem(sys.modules, "playwright.sync_api", types.SimpleNamespace(sync_playwright=None))
    return load("pipeline/film/render.py", "pb04_film_render")


def test_the_film_is_written_beside_its_final_name_first(render, tmp_path):
    assert render.partial_of(str(tmp_path / "launch.mp4")) == tmp_path / "launch.partial.mp4"


def test_a_finished_render_replaces_the_earlier_film(render, tmp_path):
    out, part = tmp_path / "launch.mp4", tmp_path / "launch.partial.mp4"
    out.write_bytes(b"old film")
    part.write_bytes(b"new film")
    render.finish(part, str(out), 0)
    assert out.read_bytes() == b"new film" and not part.exists()


def test_a_failed_render_leaves_the_earlier_film_alone(render, tmp_path):
    out, part = tmp_path / "launch.mp4", tmp_path / "launch.partial.mp4"
    out.write_bytes(b"old film")
    part.write_bytes(b"half")
    render.finish(part, str(out), 255)
    assert out.read_bytes() == b"old film"


@pytest.mark.skipif(sys.platform == "win32", reason="the parent watch is for macOS and Linux")
def test_the_render_stops_itself_when_the_engine_is_gone(render, monkeypatch):
    parents = iter([100, 100, 1])
    sent = []
    monkeypatch.setattr(render.os, "getppid", lambda: next(parents, 1))
    monkeypatch.setattr(render.os, "getpgrp", lambda: 555)
    monkeypatch.setattr(render.os, "getpid", lambda: 555)
    monkeypatch.setattr(render.os, "killpg", lambda group, sig: sent.append((group, sig)))
    monkeypatch.setattr(render.time, "sleep", lambda s: None)
    started = []
    monkeypatch.setattr(render.threading, "Thread", lambda target, daemon: types.SimpleNamespace(start=lambda: started.append(target)))
    render.watch_parent()
    started[0]()
    assert sent == [(555, render.signal.SIGTERM)]
