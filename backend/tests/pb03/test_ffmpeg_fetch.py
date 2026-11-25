import hashlib
import io
import os
import tarfile

import pytest

from app import ffmpeg_fetch as ff


@pytest.fixture
def linux_x86(monkeypatch, tmp_path):
    monkeypatch.setattr(ff.sys, "platform", "linux")
    monkeypatch.setattr(ff.os, "name", "posix")
    monkeypatch.setattr(ff.platform, "machine", lambda: "x86_64")
    monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path / "share"))
    monkeypatch.delenv("FORMCUT_FFMPEG_RELEASE", raising=False)
    return "x86_64-unknown-linux-gnu"


@pytest.mark.parametrize("plat,osname,machine,want", [
    ("darwin", "posix", "arm64", "aarch64-apple-darwin"),
    ("darwin", "posix", "x86_64", "x86_64-apple-darwin"),
    ("win32", "nt", "AMD64", "x86_64-pc-windows-msvc"),
    ("linux", "posix", "aarch64", "aarch64-unknown-linux-gnu"),
])
def test_host_triple_names_the_platform(monkeypatch, plat, osname, machine, want):
    monkeypatch.setattr(ff.sys, "platform", plat)
    monkeypatch.setattr(ff.os, "name", osname)
    monkeypatch.setattr(ff.platform, "machine", lambda: machine)
    assert ff.host_triple() == want


def test_folder_and_source_follow_the_release_and_overrides(linux_x86, tmp_path, monkeypatch):
    assert ff.folder() == tmp_path / "share" / "formcut-binaries" / f"ffmpeg-{ff.RELEASE}"
    assert ff.source() == f"{ff.SOURCE}/ffmpeg-{ff.RELEASE}/ffmpeg-lgpl-{ff.RELEASE}-{linux_x86}.tar.gz"
    monkeypatch.setenv("FORMCUT_FFMPEG_RELEASE", "http://mirror.test/x/")
    assert ff.source() == f"http://mirror.test/x/ffmpeg-lgpl-{ff.RELEASE}-{linux_x86}.tar.gz"


def build_archive(path, files, top="bundle"):
    with tarfile.open(path, "w:gz") as tar:
        for name, data in files.items():
            info = tarfile.TarInfo(f"{top}/{name}" if top else name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    return path


def pins_for(files, names):
    return tuple((n, hashlib.sha256(files[n]).hexdigest()) for n in names)


def test_install_places_pinned_files_and_licence_documents(linux_x86, tmp_path):
    t = linux_x86
    files = {f"ffmpeg-{t}": b"ff", f"ffprobe-{t}": b"fp", f"lib-{t}/libx.so": b"lib", "LGPL-2.1.txt": b"lic", "extra.bin": b"no"}
    archive = build_archive(tmp_path / "a.tar.gz", files)
    where = tmp_path / "dest" / "ffmpeg"
    ff._install(archive, pins_for(files, [f"ffmpeg-{t}", f"ffprobe-{t}", f"lib-{t}/libx.so"]), where)
    assert (where / f"ffmpeg-{t}").read_bytes() == b"ff"
    assert (where / f"lib-{t}" / "libx.so").read_bytes() == b"lib"
    assert (where / "LGPL-2.1.txt").read_bytes() == b"lic"
    assert not (where / "extra.bin").exists()


def test_install_refuses_an_archive_whose_files_do_not_match_the_record(linux_x86, tmp_path):
    t = linux_x86
    files = {f"ffmpeg-{t}": b"ff", f"ffprobe-{t}": b"fp"}
    archive = build_archive(tmp_path / "a.tar.gz", files)
    pins = ((f"ffmpeg-{t}", hashlib.sha256(b"other").hexdigest()), (f"ffprobe-{t}", hashlib.sha256(b"fp").hexdigest()))
    where = tmp_path / "dest" / "ffmpeg"
    with pytest.raises(ValueError, match="does not match the record"):
        ff._install(archive, pins, where)
    assert not where.exists()


def test_install_refuses_an_archive_without_the_first_pinned_file(linux_x86, tmp_path):
    archive = build_archive(tmp_path / "a.tar.gz", {"readme.txt": b"x"})
    with pytest.raises(ValueError, match="has no"):
        ff._install(archive, (("ffmpeg-x", "0" * 64),), tmp_path / "dest" / "ffmpeg")


def test_install_will_not_extract_outside_its_scratch_folder(linux_x86, tmp_path):
    t = linux_x86
    files = {f"ffmpeg-{t}": b"ff"}
    archive = tmp_path / "evil.tar.gz"
    with tarfile.open(archive, "w:gz") as tar:
        info = tarfile.TarInfo("../../escaped.txt")
        info.size = 1
        tar.addfile(info, io.BytesIO(b"x"))
        info = tarfile.TarInfo(f"ffmpeg-{t}")
        info.size = 2
        tar.addfile(info, io.BytesIO(b"ff"))
    with pytest.raises(tarfile.OutsideDestinationError):
        ff._install(archive, pins_for(files, [f"ffmpeg-{t}"]), tmp_path / "dest" / "ffmpeg")
    assert not any(p.name == "escaped.txt" for p in tmp_path.rglob("escaped.txt"))
    assert not (tmp_path.parent / "escaped.txt").exists()


def test_prefer_is_none_until_the_binary_is_installed(linux_x86, monkeypatch):
    monkeypatch.setenv("PATH", "/usr/bin")
    assert ff.prefer() is None
    assert os.environ["PATH"] == "/usr/bin"


def test_prefer_links_the_plain_name_and_puts_the_folder_first_on_path_once(linux_x86, monkeypatch):
    t = linux_x86
    where = ff.folder()
    where.mkdir(parents=True)
    (where / f"ffmpeg-{t}").write_bytes(b"ff")
    (where / f"ffprobe-{t}").write_bytes(b"fp")
    monkeypatch.setenv("PATH", os.pathsep.join(["/usr/bin", "/bin"]))
    assert ff.prefer() == where
    assert (where / "ffmpeg").read_bytes() == b"ff"
    assert (where / "ffprobe").read_bytes() == b"fp"
    assert os.environ["PATH"].split(os.pathsep) == [str(where), "/usr/bin", "/bin"]
    ff.prefer()
    assert os.environ["PATH"].split(os.pathsep) == [str(where), "/usr/bin", "/bin"]


def test_fetch_refuses_a_host_with_no_recorded_build(monkeypatch):
    monkeypatch.setattr(ff, "host_triple", lambda: "riscv-unknown-none")
    with pytest.raises(ValueError, match="no ffmpeg build is recorded"):
        ff.fetch()


def test_start_does_nothing_when_auto_fetch_is_off(linux_x86, monkeypatch):
    started = []
    monkeypatch.setattr(ff.shutil, "which", lambda name: None)
    monkeypatch.setattr(ff.threading, "Thread", lambda *a, **k: started.append(k))
    monkeypatch.setenv("FORM_FFMPEG_AUTO", "0")
    ff.start()
    assert started == []
