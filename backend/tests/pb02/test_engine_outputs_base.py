from pathlib import Path

import pytest

from app.engine import EngineError, outputs
from app.engine.outputs import base, loop


def test_row_joins_first_two_parts_and_truncates_long_lines():
    assert base._row("Speed | Twice as fast | ignored") == "Speed - Twice as fast"
    assert base._row("  plain  ") == "plain"
    long = base._row("x" * 200)
    assert len(long) == base.ROW_CHARS and long.endswith("...")


def test_rows_folds_long_lists_into_at_most_the_row_limit():
    rows = base._rows([f"item {i}" for i in range(13)])
    assert len(rows) == 5
    assert rows[0].startswith("item 0") and "item 2" in rows[0]
    assert base._rows(["a", "b"]) == ["a", "b"]


def test_number_drops_a_trailing_zero_fraction():
    assert base._number(3.0) == "3"
    assert base._number(2.5) == "2.5"
    assert base._number(7) == "7"


def test_refs_expands_asset_lists_and_ignores_non_objects():
    assert base._refs([{"asset": ["a", "b"]}, "junk"]) == [{"asset": "a"}, {"asset": "b"}]
    assert base._refs({"text": "x"}) == [{"text": "x", "asset": None}]
    assert base._refs(None) == []


def test_listed_reads_lists_and_multiline_text():
    assert base._listed({"text": ["a", " ", "b"]}) == ["a", "b"]
    assert base._listed({"text": "a\n\nb"}) == ["a", "b"]
    assert base._listed({"text": "single"}) == []


def test_asset_map_resolves_relative_paths_against_the_kit(tmp_path):
    m = base.asset_map({"assets": [{"id": "a", "kind": "image", "path": "media/a.png"}, {"id": "b", "kind": "image", "path": str(tmp_path / "b.png")}]}, tmp_path / "kit")
    assert m["a"]["file"] == tmp_path / "kit" / "media" / "a.png"
    assert m["b"]["file"] == tmp_path / "b.png"


def test_media_file_refuses_svg_and_missing_files(tmp_path):
    svg = tmp_path / "logo.svg"
    svg.write_text("<svg/>")
    file, why = base.media_file({"id": "logo", "kind": "logo", "file": svg}, tmp_path, 30)
    assert file is None and "SVG" in why
    file, why = base.media_file({"id": "gone", "kind": "image", "file": tmp_path / "gone.png"}, tmp_path, 30)
    assert file is None and "not on disk" in why


def test_media_file_still_set_uses_its_first_frame(tmp_path):
    folder = tmp_path / "stills" / "f"
    folder.mkdir(parents=True)
    for name in ("b.png", "a.png", "notes.txt"):
        (folder / name).write_bytes(b"x")
    file, why = base.media_file({"id": "s", "kind": "still-set", "file": tmp_path / "stills"}, tmp_path, 30)
    assert (file, why) == (folder / "a.png", "")


def test_media_file_take_without_frames_is_refused(tmp_path):
    (tmp_path / "take").mkdir()
    file, why = base.media_file({"id": "t", "kind": "take", "file": tmp_path / "take"}, tmp_path, 30)
    assert file is None and "no frames" in why


def doc(shots, **extra):
    return {"fps": 30, "frames": sum(s["frames"] for s in shots), "width": 1920, "height": 1080, "shots": shots, "assets": [], **extra}


def test_plan_types_the_closing_headline_and_places_end_card_text():
    d = doc([{"id": "h", "type": "headline", "start": 0, "frames": 60, "slots": {"title": {"text": "Ship it"}}},
             {"id": "e", "type": "end-card", "start": 60, "frames": 60, "slots": {"name": {"text": "Widget"}, "url": {"text": "w.example"}, "other": {"text": "x"}}}],
            assets=[{"id": "song", "kind": "audio"}], bed="song")
    p = base.plan(d)
    assert (p["seconds"], p["fps"]) == (4.0, 30)
    head = [l for l in p["layers"] if l["shot"] == "h"]
    assert head[0]["typed"] is True and head[0]["size"] == base.HEADLINE[0]
    end = {l["slot"]: l for l in p["layers"] if l["shot"] == "e"}
    assert set(end) == {"name", "url"}
    assert end["url"]["tone"] == "mono"
    music = [l for l in p["layers"] if l["kind"] == "audio"]
    assert music == [{"shot": None, "kind": "audio", "lane": "music", "asset": "song", "start": 0, "duration": 4.0, "fade_in": 0, "fade_out": 0}]


def test_plan_stands_in_a_placeholder_for_an_empty_scene():
    p = base.plan(doc([{"id": "x", "type": "map-zoom", "start": 0, "frames": 30, "slots": {}}]))
    assert [(l["slot"], l["text"]) for l in p["layers"]] == [("placeholder", "Map zoom")]
    assert len(p["notes"]) == 1 and p["notes"][0].startswith("x:")


def test_plan_puts_pictures_in_base_and_inset_lanes():
    d = doc([{"id": "c", "type": "take-card", "start": 0, "frames": 30, "slots": {"bg": {"asset": "back"}, "take": {"asset": "clip"}}}],
            assets=[{"id": "back", "kind": "image"}, {"id": "clip", "kind": "take"}])
    lanes = {l["asset"]: l["lane"] for l in base.plan(d)["layers"] if l["kind"] == "picture"}
    assert lanes == {"back": "base", "clip": "inset"}


def test_plan_draws_chart_bars_scaled_to_the_largest_value():
    slot = {"claim": {"text": "Growth", "claim": "g", "evidence": "sample", "data": {"unit": "%", "points": [{"label": "A", "value": 5}, {"label": "B", "value": 10}]}}}
    p = base.plan(doc([{"id": "ch", "type": "chart", "start": 0, "frames": 90, "slots": slot}]))
    bars = [l for l in p["layers"] if l["kind"] == "shape"]
    assert [b["h"] for b in bars] == [base.CHART["height"] / 2, base.CHART["height"]]
    texts = {l["slot"]: l["text"] for l in p["layers"] if l["kind"] == "text"}
    assert texts["value 2"] == "10 %"
    assert texts["evidence"] == base.EVIDENCE_LABEL["sample"]


def test_plan_chart_without_points_notes_it_and_falls_back_to_text():
    p = base.plan(doc([{"id": "ch", "type": "chart", "start": 0, "frames": 90, "slots": {"title": {"text": "Numbers"}}}]))
    assert any("no data points" in n for n in p["notes"])
    assert [l["text"] for l in p["layers"]] == ["Numbers"]


def test_plan_adds_caption_pages_and_skips_empty_ones():
    caps = {"pages": [{"t0": 0.0, "t1": 1.0, "words": [{"w": "Hello"}, {"w": "there"}]}, {"t0": 1.0, "t1": 1.0, "words": [{"w": "zero"}]},
                      {"t0": 1.2, "t1": 2.0, "words": []}]}
    p = base.plan(doc([{"id": "a", "type": "headline", "start": 0, "frames": 60, "slots": {"title": {"text": "Hi"}}}], captions=caps))
    cap = [l for l in p["layers"] if l["lane"] == "caption"]
    assert [(c["text"], c["y"]) for c in cap] == [("Hello there", base.CAPTION_Y[0])]


def test_peer_locate_never_trusts_a_non_local_url(monkeypatch):
    peer = base.Peer(app="pbtwo", label="PB", port=65000, header="x-pb")
    monkeypatch.setenv("PBTWO_URL", "http://example.com:9000")
    seen = []
    monkeypatch.setattr(peer, "health", lambda url: seen.append(url) or {"version": "1"})
    found = peer.locate()
    assert found["url"] == "http://127.0.0.1:65000" and found["found"] == "default port"
    assert all(u.startswith("http://127.0.0.1:") for u in seen)


def test_peer_locate_reports_not_running(monkeypatch):
    peer = base.Peer(app="pbtwo", label="PB", port=65000, header="x-pb")
    monkeypatch.setattr(peer, "health", lambda url: None)
    monkeypatch.setattr(peer, "command", lambda: None)
    assert peer.locate() == {"app": "pbtwo", "running": False, "url": None, "canStart": False}


def test_peer_command_reads_engine_variable(monkeypatch):
    peer = base.Peer(app="pbtwo", label="PB", port=65000, header="x-pb")
    monkeypatch.setenv("PBTWO_ENGINE", "/opt/pb/engine --flag 'a b'")
    assert peer.command() == ["/opt/pb/engine", "--flag", "a b"]


def test_outputs_get_refuses_unknown_name():
    with pytest.raises(EngineError, match="no output called 'nope'"):
        outputs.get("nope")
    assert outputs.get("film").name == "film"


def test_outputs_status_lists_builds(tmp_path):
    assert outputs.status(tmp_path)["documents"] == []
    builds = tmp_path / "builds"
    (builds / "deliver").mkdir(parents=True)
    for name in ("a.document.json", "a.fc", "b.fvxproj", "a.formcut.sheet.png", "deliver/a.mp4", "stray.txt"):
        (builds / name).write_text("x")
    s = outputs.status(tmp_path)
    assert [Path(p).name for p in s["documents"]] == ["a.document.json"]
    assert [Path(p).name for p in s["projects"]] == ["a.fc", "b.fvxproj"]
    assert [Path(p).name for p in s["sheets"]] == ["a.formcut.sheet.png"]
    assert [Path(p).name for p in s["deliver"]] == ["a.mp4"]


def test_contact_sheet_is_only_drawn_by_hosts(tmp_path):
    with pytest.raises(EngineError, match="contact sheet"):
        outputs.contact_sheet("film", {}, tmp_path)


def test_loop_detection_and_poster_time():
    loop_doc = {"fps": 30, "frames": 120, "template": {"id": "x"}, "shots": [{"type": "hero-loop", "frames": 120}]}
    film_doc = {"fps": 30, "frames": 120, "template": {"id": "x"}, "shots": [{"type": "headline", "frames": 120, "transition": {"out": 7}}]}
    assert loop.is_loop(loop_doc) is True
    assert loop.is_loop(film_doc) is False
    assert loop.poster_time(loop_doc, True) == 0.0
    assert loop.poster_time(film_doc, False) == pytest.approx((120 - 1 - 7 - 2) / 30)
