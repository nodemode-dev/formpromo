from pathlib import Path

import pytest

from app.engine import EngineError, beatgrid


def film(**more):
    doc = {"fps": 30, "bpm": 120, "markers": {"drop1": 30, "hit": 61},
           "shots": [{"id": "a", "start": 0}, {"id": "b", "start": 30}, {"id": "c", "start": 47}]}
    doc.update(more)
    return doc


def test_beat_frames_from_fps_and_bpm():
    assert beatgrid.beat_frames({"fps": 30, "bpm": 120}) == pytest.approx(15.0)
    assert beatgrid.beat_frames({"fps": 24, "bpm": 90}) == pytest.approx(16.0)


def test_beat_frames_none_without_tempo():
    assert beatgrid.beat_frames({"fps": 30}) is None
    assert beatgrid.beat_frames({"fps": 30, "bpm": 0}) is None


def test_anchor_defaults_to_the_bed_start_without_markers():
    assert beatgrid.anchor({"fps": 30, "bpm": 120}) == (0.0, "the start of the bed")
    assert beatgrid.anchor({"fps": 30, "markers": {"drop1": 7}})[0] == 0.0


def test_anchor_prefers_drop1_on_a_tie():
    origin, how = beatgrid.anchor(film())
    assert origin == pytest.approx(0.0)
    assert "drop1" in how


def test_anchor_follows_the_marker_most_others_agree_with():
    origin, how = beatgrid.anchor(film(markers={"drop1": 31, "a": 47, "b": 62, "c": 77}))
    assert origin == pytest.approx(2.0)
    assert "drop1" not in how


def test_report_refuses_a_document_without_tempo():
    with pytest.raises(EngineError):
        beatgrid.report({"fps": 30, "shots": []})


def test_report_measures_each_cut_against_the_grid():
    rep = beatgrid.report(film())
    assert rep["beat_frames"] == pytest.approx(15.0)
    by = {c["shot"]: c for c in rep["cuts"]}
    assert set(by) == {"b", "c"}
    assert by["b"]["beat"] == 2 and by["b"]["beat_offset_frames"] == 0 and by["b"]["flag"] is False
    assert by["b"]["marker"] == "drop1" and by["b"]["pinned"] is True
    assert by["c"]["beat"] == 3 and by["c"]["beat_offset_frames"] == pytest.approx(2.0)
    assert by["c"]["beat_offset_ms"] == pytest.approx(66.7)
    assert by["c"]["flag"] is True and by["c"]["pinned"] is False
    assert by["c"]["marker"] == "hit" and by["c"]["marker_offset_ms"] == pytest.approx(466.7)
    assert rep["off"] == ["c"]
    assert rep["kick"] is None


def test_report_lists_markers_in_time_order_with_their_nearest_cut():
    rep = beatgrid.report(film(markers={"hit": 61, "drop1": 30}))
    assert [m["marker"] for m in rep["markers"]] == ["drop1", "hit"]
    hit = rep["markers"][1]
    assert hit["nearest_cut"] == "c" and hit["cut_offset_ms"] == pytest.approx(-466.7)
    assert hit["beat_offset_ms"] == pytest.approx(33.3)
    assert hit["off_grid"] is False


def test_report_tolerance_changes_what_counts_as_off():
    assert beatgrid.report(film(), tolerance=3.0)["off"] == []
    tight = beatgrid.report(film(shots=[{"id": "a", "start": 0}, {"id": "x", "start": 61}]), tolerance=0.5)
    row = tight["cuts"][0]
    assert row["pinned"] is True and row["flag"] is True
    assert "hit" in row["note"]


def test_report_carries_seam_kinds_by_frame():
    rep = beatgrid.report(film(), seams={47: "wipe"})
    kinds = {c["shot"]: c["kind"] for c in rep["cuts"]}
    assert kinds == {"b": None, "c": "wipe"}


def test_report_skips_kick_analysis_for_a_missing_bed(tmp_path):
    assert beatgrid.report(film(), bed=tmp_path / "none.wav")["kick"] is None


def test_report_without_markers_has_no_marker_rows():
    rep = beatgrid.report(film(markers={}))
    assert rep["markers"] == []
    assert all(c["marker"] is None and c["marker_offset_ms"] is None for c in rep["cuts"])


def test_text_summarises_cuts_markers_and_the_count_off():
    out = beatgrid.text(beatgrid.report(film(), seams={47: "wipe"}))
    lines = out.splitlines()
    assert lines[0].startswith("120 bpm")
    assert any(l.startswith("OFF c") and "[wipe]" in l for l in lines)
    assert any(l.startswith("ok  b") for l in lines)
    assert lines[-1].startswith("1 of 2 cuts") and lines[-1].endswith(": c")


def test_text_with_every_cut_on_grid_names_none():
    out = beatgrid.text(beatgrid.report(film(), tolerance=5.0))
    assert out.splitlines()[-1].startswith("0 of 2 cuts")
    assert "OFF" not in out


def test_text_reports_a_kick_verdict_and_shift():
    rep = beatgrid.report(film())
    rep["kick"] = {"kicks": 6, "median_ms": 40.0, "spread_ms": 2.0, "beat_ms": 500.0, "verdict": "off the grid by more than a frame", "suggest_shift_ms": -40.0}
    out = beatgrid.text(rep)
    assert "kicks: 6" in out and "-40 ms" in out


def test_bed_file_resolves_absolute_and_kit_relative_paths(tmp_path):
    doc = {"bed": "m", "assets": [{"id": "x", "path": "/nope"}, {"id": "m", "path": "music/bed.wav"}]}
    assert beatgrid.bed_file(doc, tmp_path) == tmp_path / "music" / "bed.wav"
    assert beatgrid.bed_file(doc, None) is None
    absolute = tmp_path / "abs.wav"
    assert beatgrid.bed_file({"bed": "m", "assets": [{"id": "m", "path": str(absolute)}]}, None) == absolute


def test_bed_file_none_when_no_asset_is_the_bed():
    assert beatgrid.bed_file({"bed": "q", "assets": [{"id": "m", "path": "a.wav"}]}, Path("/k")) is None
    assert beatgrid.bed_file({}, Path("/k")) is None
