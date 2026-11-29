import sys

import pytest

from app.engine import EngineError, jsonfile, kits, paths
from pb02_helpers import asset, claim, kit


def test_jsonfile_round_trip_keeps_unicode_and_ends_with_newline(tmp_path):
    target = tmp_path / "deep" / "inner" / "x.json"
    jsonfile.write(target, {"b": "caf\u00e9", "a": [1, 2]})
    raw = target.read_text(encoding="utf-8")
    assert "caf\u00e9" in raw and raw.endswith("\n")
    assert jsonfile.read(target) == {"b": "caf\u00e9", "a": [1, 2]}
    assert not (target.parent / "x.json.tmp").exists()


def test_jsonfile_sort_keys_orders_output(tmp_path):
    target = tmp_path / "x.json"
    jsonfile.write(target, {"b": 1, "a": 2}, sort_keys=True)
    assert target.read_text(encoding="utf-8").index('"a"') < target.read_text(encoding="utf-8").index('"b"')


def test_jsonfile_missing_file_is_refused(tmp_path):
    with pytest.raises(EngineError, match="does not exist"):
        jsonfile.read(tmp_path / "none.json")


def test_jsonfile_bad_json_names_line_and_column(tmp_path):
    target = tmp_path / "bad.json"
    target.write_text('{\n  "a": 1,\n  oops\n}', encoding="utf-8")
    with pytest.raises(EngineError, match="line 3, column 3"):
        jsonfile.read(target)


def test_paths_root_refuses_unknown_name():
    with pytest.raises(EngineError, match="no root named 'nowhere'"):
        paths.root("nowhere")


def test_paths_root_follows_the_workspace(data_dir):
    assert paths.root("kits") == paths.Path(paths.ROOTS["kits"])
    assert str(data_dir.parent / "workspace") in str(paths.root("kits"))


def test_bundle_root_uses_bundle_folder_when_frozen(monkeypatch, tmp_path):
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    monkeypatch.setattr(sys, "_MEIPASS", str(tmp_path), raising=False)
    assert paths.frozen() is True
    assert paths.bundle_root() == tmp_path


def test_merge_style_replaces_colours_and_clears_their_origin():
    old = {"palette": {"accent": "#111111", "void": "#000000"}, "palette_origin": {"accent": "default", "void": "default"}, "type": {"display": "A"}}
    merged, kept = kits.merge_style(old, {"palette": {"accent": "#222222"}, "type": {"display": "B"}})
    assert merged["palette"] == {"accent": "#222222", "void": "#000000"}
    assert merged["palette_origin"] == {"void": "default"}
    assert merged["type"] == {"display": "B"}
    assert kept == []


def test_merge_style_sampled_colour_never_overwrites_owner_choice():
    old = {"palette": {"accent": "#111111", "void": "#000000"}, "palette_origin": {"void": "default"}}
    merged, kept = kits.merge_style(old, {"palette": {"accent": "#abcdef", "void": "#123456", "text": "#ffffff"},
                                          "palette_origin": {"accent": "sampled", "void": "sampled", "text": "sampled"}})
    assert kept == ["accent"]
    assert merged["palette"] == {"accent": "#111111", "void": "#123456", "text": "#ffffff"}
    assert merged["palette_origin"] == {"void": "sampled", "text": "sampled"}


def test_merge_style_drops_empty_origin():
    merged, _ = kits.merge_style({"palette": {"a": "#000"}, "palette_origin": {"a": "default"}}, {"palette": {"a": "#fff"}})
    assert "palette_origin" not in merged


def test_enter_drafts_sends_new_drafted_claims_to_check():
    old = [claim("known", drafted=True)]
    new = [claim("known", drafted=True), claim("fresh", drafted=True), claim("owner")]
    out = kits.enter_drafts(old, new)
    assert [c["status"] for c in out] == ["verified", "check", "verified"]
    assert new[1]["status"] == "verified"


def test_evidence_target_with_data_must_say_target():
    k = kit()
    k["info"]["claims"] = [claim("g", "We reach 10k users", evidence="target", data={"points": [{"label": "2027", "value": 10000}]})]
    errors, _ = kits.evidence_notes(k)
    assert any("target" in e and "claim g" in e for e in errors)
    k["info"]["claims"][0]["data"]["title"] = "Target users"
    assert kits.evidence_notes(k) == ([], [])


def test_evidence_target_sentence_reading_as_fact_gets_a_note():
    k = kit()
    k["info"]["claims"] = [claim("g", "Ten thousand users", evidence="target")]
    assert len(kits.evidence_notes(k)[1]) == 1
    k["info"]["claims"][0]["text"] = "We aim for ten thousand users"
    assert kits.evidence_notes(k)[1] == []


def test_evidence_duplicate_data_labels_are_an_error():
    k = kit()
    k["info"]["claims"] = [claim("d", evidence="measured", data={"points": [{"label": "Q1", "value": 1}, {"label": "Q1", "value": 2}]})]
    assert any("labels" in e for e in kits.evidence_notes(k)[0])


def test_transcript_role_needs_transcript_kind_and_only_one_is_burned():
    k = kit(assets=[asset("a", "image", role="transcript"), asset("b", "transcript", role="transcript"), asset("c", "transcript", role="transcript")])
    errors, notes = kits.evidence_notes(k)
    assert len(errors) == 1 and "asset a" in errors[0]
    assert len(notes) == 1


def test_asset_uses_lists_every_place_an_asset_is_used():
    k = kit(assets=[asset("x")], music=[{"id": "m", "asset": "x", "bpm": 100, "beds": {"short": {"asset": "x", "seconds": 5, "markers": {}}}}])
    k["info"]["product"]["logo"] = "x"
    k["info"]["features"] = [{"id": "f", "title": "F", "take": "x", "cuts": {}}]
    assert kits.asset_uses(k, "x") == ["info.product.logo", "feature f", "music m", "music m bed short"]
    assert kits.asset_uses(k, "y") == []


def test_licence_class_of_a_bed_follows_its_master_track():
    k = kit(assets=[asset("master", "audio", licence_class="limited"), asset("bed", "audio")],
            music=[{"id": "m", "asset": "master", "bpm": 100, "beds": {"short": {"asset": "bed", "seconds": 5, "markers": {}}}}])
    assert kits.licence_class(k, k["assets"][1]) == "limited"
    assert kits.licence_class(kit(assets=[asset("lone")]), asset("lone")) is None


def test_licence_notes_flag_reference_in_use_and_missing_reference():
    k = kit(assets=[asset("ref", role="reference")])
    k["info"]["product"]["logo"] = "ref"
    k["style"]["references"] = ["ghost"]
    errors, _ = kits.licence_notes(k)
    assert any("style/references: no asset 'ghost'" in e for e in errors)
    assert any("asset ref is a reference" in e for e in errors)


def test_licence_notes_ask_for_credit_and_confirmation():
    k = kit(assets=[asset("cc", licence="CC BY 4.0"), asset("u", licence_class="unknown"), asset("r", licence_class="restricted"),
                    asset("song", "audio")], music=[{"id": "m", "asset": "song", "bpm": 100}])
    _, notes = kits.licence_notes(k)
    joined = "\n".join(notes)
    assert "asset cc" in joined and "credit" in joined
    assert "asset u" in joined and "asset r" in joined
    assert "music m" in joined
    k["assets"][0]["credit"] = "Jo"
    assert not any("asset cc" in n for n in kits.licence_notes(k)[1])


def test_licence_notes_check_target_channels():
    k = kit(assets=[asset("pic", not_for=["broadcast"]), asset("lim", licence_class="limited")],
            targets=[{"id": "tv", "cut": "short", "aspect": "16:9", "channels": ["broadcast", "template"]}])
    _, notes = kits.licence_notes(k)
    assert any(n.startswith("target tv: asset pic") and "broadcast" in n for n in notes)
    assert any(n.startswith("target tv: asset lim is free with usage limits") for n in notes)
    assert any("template for others" in n and "asset lim" in n for n in notes)


@pytest.fixture
def made(data_dir):
    kits.new("pb02-kit", "PB02 Kit", product="Widget")
    k, folder = kits.load("pb02-kit")
    k["assets"] = [asset("logo", "logo"), asset("shot")]
    k["info"]["product"]["logo"] = "logo"
    k["info"]["features"] = [{"id": "f1", "title": "Feature", "take": "shot", "cuts": {}}]
    kits.save(k, folder)
    (folder / "media").mkdir()
    (folder / "media" / "logo.png").write_bytes(b"logo")
    (folder / "media" / "shot.png").write_bytes(b"shot")
    return folder


def test_new_kit_is_valid_and_refuses_a_second_time(data_dir):
    path = kits.new("fresh-kit", "Fresh")
    k, folder = kits.load("fresh-kit")
    assert path == folder / "kit.json"
    assert k["info"]["product"]["name"] == "Fresh"
    assert set(k["style"]["palette_origin"]) == set(kits.DEFAULT_STYLE["palette"])
    with pytest.raises(EngineError, match="already exists"):
        kits.new("fresh-kit", "Fresh")


def test_locate_refuses_unknown_kit(data_dir):
    with pytest.raises(EngineError, match="no kit 'missing'"):
        kits.load("missing")


def test_locate_accepts_folder_and_file_paths(made):
    assert kits.locate(str(made)) == (made / "kit.json").resolve()
    assert kits.locate(str(made / "kit.json")) == (made / "kit.json").resolve()


def test_save_refuses_an_invalid_kit(made):
    k, folder = kits.load("pb02-kit")
    k["assets"].append({"id": "bad"})
    with pytest.raises(EngineError, match="would not be valid"):
        kits.save(k, folder)
    assert all(a["id"] != "bad" for a in kits.load("pb02-kit")[0]["assets"])


def test_update_refuses_unknown_section(made):
    with pytest.raises(EngineError, match="sections are"):
        kits.update("pb02-kit", "assets", [])


def test_update_info_merges_and_drafts_enter_as_check(made):
    k = kits.update("pb02-kit", "info", {"claims": [claim("c1", drafted=True)]})
    assert k["info"]["product"]["name"] == "Widget"
    assert kits.load("pb02-kit")[0]["info"]["claims"][0]["status"] == "check"


def test_edit_asset_renames_and_follows_every_use(made):
    kits.edit_asset("pb02-kit", "shot", {"id": "take-one", "credit": "Ann"})
    k, _ = kits.load("pb02-kit")
    assert [a["id"] for a in k["assets"]] == ["logo", "take-one"]
    assert k["info"]["features"][0]["take"] == "take-one"
    assert k["assets"][1]["credit"] == "Ann"
    kits.edit_asset("pb02-kit", "logo", {"id": "mark"})
    assert kits.load("pb02-kit")[0]["info"]["product"]["logo"] == "mark"


def test_edit_asset_clears_a_field_with_empty_value(made):
    kits.edit_asset("pb02-kit", "shot", {"credit": "Ann"})
    kits.edit_asset("pb02-kit", "shot", {"credit": ""})
    assert "credit" not in kits.load("pb02-kit")[0]["assets"][1]


@pytest.mark.parametrize("changes, message", [
    ({"licence": "  "}, "cannot be emptied"),
    ({"path": "x"}, "not changed this way"),
    ({"id": "../escape"}, "is not an asset id"),
    ({"id": "logo"}, "already has an asset"),
])
def test_edit_asset_refusals(made, changes, message):
    with pytest.raises(EngineError, match=message):
        kits.edit_asset("pb02-kit", "shot", changes)


def test_edit_unknown_asset_is_refused(made):
    with pytest.raises(EngineError, match="no asset 'ghost'"):
        kits.edit_asset("pb02-kit", "ghost", {"credit": "x"})


def test_remove_asset_in_use_is_refused_with_its_uses(made):
    with pytest.raises(kits.InUse) as e:
        kits.remove_asset("pb02-kit", "logo")
    assert e.value.used_by == ["info.product.logo"]


def test_remove_asset_deletes_file_inside_kit_only_when_asked(made):
    k, folder = kits.load("pb02-kit")
    k["assets"].append(asset("spare"))
    k["assets"].append(asset("spare2"))
    kits.save(k, folder)
    (folder / "media" / "spare.png").write_bytes(b"x")
    (folder / "media" / "spare2.png").write_bytes(b"x")
    out = kits.remove_asset("pb02-kit", "spare")
    assert out == {"removed": "spare", "files": []}
    assert (folder / "media" / "spare.png").exists()
    out = kits.remove_asset("pb02-kit", "spare2", files=True)
    assert not (folder / "media" / "spare2.png").exists()
    assert out["files"] == [str((folder / "media" / "spare2.png").resolve())]


def test_remove_asset_never_deletes_outside_the_kit(made, tmp_path):
    outside = tmp_path / "outside.png"
    outside.write_bytes(b"keep")
    k, folder = kits.load("pb02-kit")
    k["assets"].append({"id": "far", "kind": "image", "path": str(outside), "licence": "Own"})
    kits.save(k, folder)
    out = kits.remove_asset("pb02-kit", "far", files=True)
    assert out["files"] == []
    assert outside.read_bytes() == b"keep"


def test_revision_changes_when_kit_changes(made):
    before = kits.revision(made)
    kits.edit_asset("pb02-kit", "shot", {"credit": "Ann"})
    assert kits.revision(made) != before


def test_add_in_place_from_another_drive_records_the_full_path(made, tmp_path, monkeypatch):
    src = tmp_path / "elsewhere" / "take1.png"
    src.parent.mkdir()
    src.write_bytes(b"other drive")

    def other_mount(path, start=None):
        raise ValueError("path is on mount 'D:', start on mount 'C:'")

    monkeypatch.setattr(kits.os.path, "relpath", other_mount)
    added = kits.add("pb02-kit", [str(src)], "Own", in_place=True)
    k, _ = kits.load("pb02-kit")
    entry = next(a for a in k["assets"] if a["id"] == added[0]["id"])
    assert entry["path"] == src.resolve().as_posix()


def test_jsonfile_writes_at_once_from_many_threads_leave_one_whole_file(tmp_path):
    import json
    from concurrent.futures import ThreadPoolExecutor
    target = tmp_path / "kit.json"
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda n: jsonfile.write(target, {"n": n, "pad": "x" * 200_000}), range(40)))
    assert json.loads(target.read_text(encoding="utf-8"))["n"] in range(40)
    assert [p.name for p in tmp_path.iterdir()] == ["kit.json"]


def test_kit_edits_at_once_from_many_threads_all_land(made, monkeypatch):
    import threading
    import time
    from concurrent.futures import ThreadPoolExecutor
    real_load = kits.load
    gate = threading.Barrier(2, timeout=0.3)

    def slow_load(ref):
        out = real_load(ref)
        try:
            gate.wait()
        except threading.BrokenBarrierError:
            pass
        time.sleep(0.01)
        return out

    monkeypatch.setattr(kits, "load", slow_load)
    colours = {"void": "#000001", "surface": "#000002", "text": "#000003", "dim": "#000004", "accent": "#000005"}
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(lambda item: kits.set_style("pb02-kit", {"palette": {item[0]: item[1]}}), colours.items()))
    assert real_load("pb02-kit")[0]["style"]["palette"] == colours
