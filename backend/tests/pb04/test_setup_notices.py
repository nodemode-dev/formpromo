import json
import sys

import pytest

from pb04_helpers import REPO, load


@pytest.fixture()
def nt(monkeypatch):
    monkeypatch.setattr(sys, "dont_write_bytecode", sys.dont_write_bytecode)
    monkeypatch.setattr(sys, "path", list(sys.path))
    return load("setup/notices.py", "pb04_notices")


def test_the_committed_notices_cover_everything_that_ships(nt):
    assert nt.check() == []


def test_a_render_reads_back_as_the_same_sections_with_shared_texts_once(nt):
    same = "MIT text\n"
    sections = [nt.Section("npm", "a", "1.0.0", "MIT", "x", [("LICENSE", same)]),
                nt.Section("crate", "b", "2.0.0", "MIT", "y", [("LICENSE", same)]),
                nt.Section("binary", "c", "3", "LGPL", "z", [], "Not bundled.")]
    text = nt.render(sections)
    assert text.count("MIT text") == 1 and "[[ file LICENSE: shared text T1 ]]" in text
    back = {(s.kind, s.name, s.version): s for s in nt.parse(text)}
    assert back[("crate", "b", "2.0.0")].files == [("LICENSE", same)]
    assert back[("binary", "c", "3")].note == "Not bundled."


def _without(nt, tmp_path, monkeypatch, header):
    text = (REPO / "THIRD-PARTY-NOTICES.txt").read_text(encoding="utf-8")
    kept = [s for s in nt.parse(text) if f"{s.kind}: {s.name} {s.version}" != header]
    out = tmp_path / "THIRD-PARTY-NOTICES.txt"
    out.write_text(nt.render(kept), encoding="utf-8")
    monkeypatch.setattr(nt, "OUT", str(out))
    return nt.check()


def test_a_shipped_npm_package_or_crate_without_a_notice_fails_the_check(nt, tmp_path, monkeypatch):
    lock = json.loads((REPO / "frontend" / "package-lock.json").read_text(encoding="utf-8"))
    version = lock["packages"]["node_modules/@xterm/xterm"]["version"]
    assert _without(nt, tmp_path, monkeypatch, f"npm: @xterm/xterm {version}") == [f"npm @xterm/xterm {version} ships but has no notice"]
    crate = nt.notices_crates.locked_crates(str(REPO / "src-tauri"))[0]
    assert _without(nt, tmp_path, monkeypatch, f"crate: {crate[0]} {crate[1]}") == [f"crate {crate[0]} {crate[1]} ships but has no notice"]


def test_a_pinned_python_package_and_the_downloaded_programs_need_a_notice(nt, tmp_path, monkeypatch):
    problems = _without(nt, tmp_path, monkeypatch, "python: playwright 1.64.1")
    assert problems == ["python playwright is required but has no notice"]
    release = nt.notices_bundled.ffmpeg_release(str(REPO))
    assert _without(nt, tmp_path, monkeypatch, f"binary: ffmpeg {release}") == [f"binary ffmpeg {release} ships but has no notice"]


def test_a_changed_licence_file_inside_the_bundled_skills_fails_the_check(nt, monkeypatch):
    real = nt.notices_bundled.skill_files(str(REPO))
    rel, digest, text = real[0]
    monkeypatch.setattr(nt.notices_bundled, "skill_files", lambda repo: [(rel, "000000000000", text + "x"), *real[1:]])
    assert nt.check() == [f"bundled {rel} 000000000000 ships but has no notice", f"bundled {rel} {digest} has a notice but no longer ships"]


def test_requirements_follow_extras_and_markers_and_leave_out_build_tools(nt, tmp_path, monkeypatch):
    (tmp_path / "a.txt").write_text('uvicorn[standard]==0.54.0\npywinpty==3.0.5; sys_platform == "win32"\nold==1; python_version < "3"\n')
    (tmp_path / "b.txt").write_text("-r a.txt\npyinstaller==6.22.3\nplaywright==1.64.1  # driver\n")
    monkeypatch.setattr(nt, "REPO", str(tmp_path))
    monkeypatch.setattr(nt, "REQUIREMENTS", ("a.txt", "b.txt"))
    assert nt.requirement_roots() == {"uvicorn": ("0.54.0", {"standard"}), "pywinpty": ("3.0.5", set()), "playwright": ("1.64.1", set())}
    assert nt._wanted("websockets>=13.0; extra == 'standard'", {"standard"}) == ("websockets", set())
    assert nt._wanted("websockets>=13.0; extra == 'standard'", set()) is None
    assert nt._wanted("colorama; platform_system == 'Windows'", set()) == ("colorama", set())


def test_the_notices_ship_in_every_installer_and_inside_the_frozen_engine():
    conf = json.loads((REPO / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"))
    assert conf["bundle"]["resources"]["../THIRD-PARTY-NOTICES.txt"] == "THIRD-PARTY-NOTICES.txt"
    assert '--add-data "$ROOT/THIRD-PARTY-NOTICES.txt${SEP}."' in (REPO / "setup" / "freeze_backend").read_text(encoding="utf-8")
    assert '--add-data "%ROOT%\\THIRD-PARTY-NOTICES.txt;."' in (REPO / "setup" / "freeze_backend.bat").read_text(encoding="utf-8")
