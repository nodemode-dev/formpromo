import hashlib

import pytest
from PIL import Image

from app.engine import ingest


@pytest.mark.parametrize("name,kind", [
    ("a.PNG", "image"), ("b.jpeg", "image"), ("c.MOV", "video"), ("d.flac", "audio"), ("e.woff2", "font"),
    ("f.svg", "logo"), ("g.vtt", "transcript"), ("session.json", "session-log"), ("h.txt", None), ("noext", None),
])
def test_kind_of_files_by_suffix(tmp_path, name, kind):
    path = tmp_path / name
    path.write_bytes(b"x")
    assert ingest.kind_of(path) == kind


def test_kind_of_folders_is_take_with_shot_json_else_still_set(tmp_path):
    take = tmp_path / "take"
    take.mkdir()
    (take / "shot.json").write_text("{}")
    stills = tmp_path / "stills"
    stills.mkdir()
    assert ingest.kind_of(take) == "take"
    assert ingest.kind_of(stills) == "still-set"


def test_sha256_of_a_file_matches_hashlib(tmp_path):
    path = tmp_path / "f.bin"
    data = bytes(range(256)) * 9000
    path.write_bytes(data)
    assert ingest.sha256(path) == hashlib.sha256(data).hexdigest()
    assert ingest.file_sha256(path) == hashlib.sha256(data).hexdigest()


def test_sha256_of_a_folder_depends_on_names_and_contents_not_creation_order(tmp_path):
    a, b = tmp_path / "a", tmp_path / "b"
    for folder, order in ((a, ("x", "y/z")), (b, ("y/z", "x"))):
        for rel in order:
            p = folder / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(rel)
    assert ingest.sha256(a) == ingest.sha256(b)
    (b / "x").write_text("changed")
    assert ingest.sha256(a) != ingest.sha256(b)
    (b / "x").write_text("x")
    (b / "x").rename(b / "w")
    assert ingest.sha256(a) != ingest.sha256(b)


def test_size_of_file_and_folder(tmp_path):
    (tmp_path / "d" / "e").mkdir(parents=True)
    (tmp_path / "d" / "one").write_bytes(b"12345")
    (tmp_path / "d" / "e" / "two").write_bytes(b"123")
    assert ingest.size(tmp_path / "d" / "one") == 5
    assert ingest.size(tmp_path / "d") == 8


def test_probe_reads_image_size_and_ignores_broken_images(tmp_path):
    good = tmp_path / "g.png"
    Image.new("RGB", (40, 25)).save(good)
    bad = tmp_path / "b.png"
    bad.write_bytes(b"not a picture")
    assert ingest.probe(good, "image") == {"width": 40, "height": 25}
    assert ingest.probe(bad, "image") == {}
    assert ingest.probe(good, "font") == {}


def test_thumbnail_of_an_image_fits_the_edge(tmp_path):
    src = tmp_path / "big.png"
    Image.new("RGBA", (1000, 500), (255, 0, 0, 128)).save(src)
    dest = tmp_path / "out" / "t.webp"
    assert ingest.thumbnail(src, dest, "image") is True
    with Image.open(dest) as im:
        assert im.format == "WEBP"
        assert im.size == (ingest.THUMB_EDGE, ingest.THUMB_EDGE // 2)


def test_thumbnail_of_a_still_set_uses_the_first_picture_in_f(tmp_path):
    folder = tmp_path / "set"
    (folder / "f").mkdir(parents=True)
    Image.new("RGB", (20, 10)).save(folder / "f" / "b.png")
    Image.new("RGB", (10, 30)).save(folder / "f" / "a.png")
    Image.new("RGB", (50, 50)).save(folder / "outside.png")
    dest = tmp_path / "t.webp"
    assert ingest.thumbnail(folder, dest, "still-set") is True
    with Image.open(dest) as im:
        assert im.size == (10, 30)


def test_thumbnail_refuses_what_it_cannot_picture(tmp_path):
    empty = tmp_path / "empty"
    empty.mkdir()
    bad = tmp_path / "bad.png"
    bad.write_bytes(b"nope")
    font = tmp_path / "f.ttf"
    font.write_bytes(b"x")
    dest = tmp_path / "t.webp"
    assert ingest.thumbnail(empty, dest, "still-set") is False
    assert ingest.thumbnail(bad, dest, "image") is False
    assert ingest.thumbnail(font, dest, "font") is False
    assert not dest.exists()


def test_thumbnail_of_a_video_without_ffmpeg_is_refused(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest.shutil, "which", lambda name: None)
    src = tmp_path / "v.mp4"
    src.write_bytes(b"x")
    assert ingest.thumbnail(src, tmp_path / "t.webp", "video") is False


def test_asset_id_cleans_names_and_avoids_taken_ids():
    assert ingest.asset_id("My Song (final).wav", set()) == "My-Song-final-.wav"
    assert ingest.asset_id("logo.svg", {"logo.svg"}) == "logo.svg-2"
    assert ingest.asset_id("logo.svg", {"logo.svg", "logo.svg-2"}) == "logo.svg-3"


def test_asset_id_falls_back_and_limits_length():
    assert ingest.asset_id("!!!", set()) == "asset"
    assert ingest.asset_id("...", {"asset"}) == "asset-2"
    assert len(ingest.asset_id("x" * 200, set())) == 56
    assert ingest.asset_id("../../etc/passwd", set()) == "etc-passwd"
