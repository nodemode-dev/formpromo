import json
import time

import pytest

from app.agent import agent_config as cfg
from app.engine import sample
from app.engine.paths import root

KIT = "formpromo-sample"


@pytest.fixture
def fresh(data_dir, monkeypatch):
    events = []
    beds = []
    for name in ("_seen", "_making", "_failed", "_differ"):
        monkeypatch.setattr(sample, name, {})
    monkeypatch.setattr(sample, "_swept", False)
    monkeypatch.setattr(sample.jobs, "notify", events.append)
    monkeypatch.setattr(sample, "start_beds", beds.append)
    return {"events": events, "beds": beds, "kits": root("kits")}


def write_kit(folder, revision):
    folder.mkdir(parents=True, exist_ok=True)
    body = {"id": KIT} if revision is None else {"id": KIT, "sample_revision": revision}
    (folder / "kit.json").write_text(json.dumps(body))


@pytest.mark.parametrize("body,want", [
    ({"sample_revision": 3}, 3),
    ({"sample_revision": True}, 0),
    ({"sample_revision": "4"}, 0),
    ({"sample_revision": 2.0}, 0),
    ({}, 0),
    ([1, 2], 0),
])
def test_revision_of_reads_only_whole_number_revisions(tmp_path, body, want):
    f = tmp_path / "kit.json"
    f.write_text(json.dumps(body))
    assert sample.revision_of(f) == want


def test_revision_of_is_zero_for_missing_or_broken_files(tmp_path):
    assert sample.revision_of(tmp_path / "absent.json") == 0
    (tmp_path / "bad.json").write_text("{oops")
    assert sample.revision_of(tmp_path / "bad.json") == 0


def test_shipped_knows_only_the_sample_kit():
    assert sample.shipped(KIT).name == "kit.json"
    assert sample.shipped("some-other-kit") is None


@pytest.mark.parametrize("name,want", [(".hidden", True), (f".{KIT}.new-1", True), (f"{KIT}.old-20240101-000000", True), (KIT, False), ("mykit", False)])
def test_hidden_hides_dot_folders_and_retired_sample_copies(tmp_path, name, want):
    assert sample.hidden(tmp_path / name) is want


def test_ensure_refuses_a_kit_that_is_not_shipped(fresh):
    assert sample.ensure("my-own-kit") is None
    assert not (fresh["kits"] / "my-own-kit").exists()


def test_ensure_copies_the_sample_into_an_empty_workspace(fresh):
    got = sample.ensure(KIT)
    assert got == fresh["kits"] / KIT / "kit.json"
    assert sample.revision_of(got) == sample.revision_of(sample.shipped(KIT))
    assert not (fresh["kits"] / KIT / sample.MARK).exists()
    assert not (fresh["kits"] / KIT / "builds").exists()
    assert fresh["events"] == []
    assert fresh["beds"] == [KIT]
    assert [p.name for p in fresh["kits"].iterdir()] == [KIT]


def test_ensure_keeps_a_copy_that_is_already_current(fresh):
    want = sample.revision_of(sample.shipped(KIT))
    folder = fresh["kits"] / KIT
    write_kit(folder, want)
    (folder / "mine.txt").write_text("keep")
    assert sample.ensure(KIT) == folder / "kit.json"
    assert (folder / "mine.txt").read_text() == "keep"
    assert fresh["events"] == []


def test_ensure_replaces_an_older_copy_and_keeps_it_aside(fresh, monkeypatch):
    folder = fresh["kits"] / KIT
    write_kit(folder, None)
    (folder / "mine.txt").write_text("old work")
    posters = cfg.data_dir() / "posters"
    posters.mkdir(parents=True)
    got = sample.ensure(KIT)
    assert not (folder / "mine.txt").exists()
    olds = [p for p in fresh["kits"].iterdir() if p.name.startswith(f"{KIT}.old-")]
    assert len(olds) == 1 and (olds[0] / "mine.txt").read_text() == "old work"
    mark = json.loads((folder / sample.MARK).read_text())
    assert mark["from_revision"] is None
    assert mark["to_revision"] == sample.revision_of(sample.shipped(KIT))
    assert mark["old_copy"] == str(olds[0])
    assert fresh["events"] == [{"type": "kits"}]
    assert not posters.exists()
    assert any(p.name.startswith("posters.old-") for p in posters.parent.iterdir())
    assert got == folder / "kit.json"
    notes = sample.notes(KIT, folder)
    assert len(notes) == 1 and str(olds[0]) in notes[0] and "no revision" in notes[0]


def test_ensure_moves_aside_a_folder_without_a_kit_file(fresh):
    folder = fresh["kits"] / KIT
    folder.mkdir(parents=True)
    (folder / "stray.txt").write_text("x")
    sample.ensure(KIT)
    assert (folder / "kit.json").is_file()
    olds = [p for p in fresh["kits"].iterdir() if p.name.startswith(f"{KIT}.old-")]
    assert len(olds) == 1 and (olds[0] / "stray.txt").is_file()


def test_ensure_skips_work_when_the_kit_file_is_unchanged(fresh, monkeypatch):
    sample.ensure(KIT)
    calls = []
    monkeypatch.setattr(sample, "revision_of", lambda p: calls.append(p) or 0)
    sample.ensure(KIT)
    assert calls == []


def test_sweep_runs_once_and_only_for_kits_already_present(fresh):
    sample.sweep()
    assert not (fresh["kits"] / KIT).exists()
    write_kit(fresh["kits"] / KIT, 0)
    sample.sweep()
    assert sample.revision_of(fresh["kits"] / KIT / "kit.json") == 0


def test_notes_are_empty_for_other_kits(tmp_path):
    assert sample.notes("not-the-sample", tmp_path) == []


def test_notes_forget_a_replacement_after_two_weeks(fresh, tmp_path):
    (tmp_path / sample.MARK).write_text(json.dumps({"at": time.time() - 15 * 86400, "from_revision": 1, "to_revision": 2, "old_copy": "x"}))
    assert sample.notes(KIT, tmp_path) == []
    (tmp_path / sample.MARK).write_text(json.dumps({"at": time.time() - 86400, "from_revision": 1, "to_revision": 2, "old_copy": "x"}))
    notes = sample.notes(KIT, tmp_path)
    assert len(notes) == 1 and "revision 1" in notes[0] and "revision 2" in notes[0]


def test_notes_survive_a_broken_mark_file(fresh, tmp_path):
    (tmp_path / sample.MARK).write_text(json.dumps({"at": "soon"}))
    assert sample.notes(KIT, tmp_path) == []


def test_notes_report_beds_being_made_before_failures_and_differences(fresh, tmp_path):
    sample._making[KIT] = {"b2", "a1"}
    sample._failed[KIT] = "ValueError: boom"
    sample._differ[KIT] = ["c3"]
    notes = sample.notes(KIT, tmp_path)
    assert len(notes) == 1 and "a1, b2" in notes[0]
    assert sample.generating(KIT) == {"a1", "b2"}
    sample._making.clear()
    notes = sample.notes(KIT, tmp_path)
    assert len(notes) == 1 and "ValueError: boom" in notes[0]
    sample._failed.clear()
    notes = sample.notes(KIT, tmp_path)
    assert len(notes) == 1 and "c3" in notes[0]
    assert sample.generating(KIT) == set()
