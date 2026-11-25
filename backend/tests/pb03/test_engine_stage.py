import json

import pytest

from app.engine import EngineError, stage


def doc(cut="main", aspect="16:9", track=None, **extra):
    d = {"cut": cut, "aspect": aspect, **extra}
    if track:
        d["track"] = track
    return d


@pytest.mark.parametrize("d,want", [
    (doc(), "main"),
    (doc(track="calm"), "main__calm"),
    (doc(aspect="9:16"), "main__9x16"),
    (doc(aspect="886:1920", track="t"), "main__t__886x1920"),
    (doc(track=""), "main"),
])
def test_key_joins_cut_track_and_non_wide_aspect(d, want):
    assert stage.key(d) == want


def read_docs(path):
    text = path.read_text(encoding="utf-8")
    assert text.startswith(stage.PREFIX) and text.endswith(";\n")
    return json.loads(text[len(stage.PREFIX):-2])


def test_stage_document_creates_then_merges_documents_by_key(tmp_path):
    film = tmp_path / "film"
    path = stage.stage_document(doc(n=1), film)
    assert path == film / "data" / "documents.js"
    stage.stage_document(doc(aspect="1:1", n=2), film)
    stage.stage_document(doc(n=3, word="caf\u00e9"), film)
    docs = read_docs(path)
    assert set(docs) == {"main", "main__1x1"}
    assert docs["main"]["n"] == 3 and docs["main"]["word"] == "caf\u00e9"
    assert docs["main__1x1"]["n"] == 2
    assert not (film / "data" / "documents.js.tmp").exists()


def test_stage_document_refuses_a_foreign_or_broken_file(tmp_path):
    path = tmp_path / "data" / "documents.js"
    path.parent.mkdir(parents=True)
    path.write_text("var x = 1;")
    with pytest.raises(EngineError, match="not a FormPromo documents file"):
        stage.stage_document(doc(), tmp_path)
    path.write_text(stage.PREFIX + "{broken;")
    with pytest.raises(EngineError, match="not readable"):
        stage.stage_document(doc(), tmp_path)
    assert path.read_text() == stage.PREFIX + "{broken;"


def test_save_build_writes_the_document_under_builds(tmp_path):
    path = stage.save_build(doc(track="x", n=7), tmp_path)
    assert path == tmp_path / "builds" / "main__x.document.json"
    assert json.loads(path.read_text())["n"] == 7


def test_setup_film_copies_the_pipeline_and_keeps_staged_documents(tmp_path):
    film = tmp_path / "film"
    copied = stage.setup_film(film)
    assert "timeline.html" in copied
    assert all((film / name).is_file() for name in copied)
    assert (film / "logs").is_dir()
    staged = stage.stage_document(doc(n=1), film)
    again = stage.setup_film(film)
    assert "data/documents.js" not in again
    assert read_docs(staged)["main"]["n"] == 1
