import pytest

from app.engine import EngineError, resolve
from pb02_helpers import asset, claim, kit


def template(sequence=None, scenes=None, seconds=10, **extra):
    return {
        "id": "pb02-tpl", "version": "1.0.0", "origin": "builtin", "aspects": ["16:9", "9:16"],
        "cuts": [{"id": "short", "seconds": seconds, "sequence": sequence or [{"scene": "open", "timing": {"bars": 1}}, {"scene": "close", "timing": {"fill": 1}}]}],
        "scenes": scenes or {"open": {"type": "headline", "slots": {"title": {"from": "info.product.name"}}}, "close": {"type": "end-card", "slots": {}}},
        **extra,
    }


def music_kit(bpm=120, seconds=8.0, markers=None):
    return kit(assets=[asset("song", "audio")], music=[{"id": "song", "asset": "song", "bpm": bpm,
                                                        "beds": {"short": {"seconds": seconds, "markers": markers or {}}}}])


def test_unknown_aspect_is_refused():
    with pytest.raises(EngineError, match="has no 1:1 layout"):
        resolve.resolve(kit(), template(), "short", aspect="1:1")


def test_unknown_cut_is_refused():
    with pytest.raises(EngineError, match="has no cut 'long'"):
        resolve.resolve(kit(), template(), "long")


def test_silent_bed_uses_two_second_bars_and_fills_the_rest():
    d = resolve.resolve(kit(), template(), "short")
    assert d["frames"] == 300
    assert [(s["id"], s["start"], s["frames"]) for s in d["shots"]] == [("open", 0, 60), ("close", 60, 240)]
    assert (d["width"], d["height"], d["aspect"]) == (1920, 1080, "16:9")
    assert "track" not in d and "bpm" not in d


def test_shots_tile_the_film_without_gaps():
    tpl = template(sequence=[{"scene": "open", "timing": {"bars": 1}}, {"scene": "close", "timing": {"fill": 2}}, {"scene": "open", "timing": {"fill": 1}}], seconds=11)
    d = resolve.resolve(kit(), tpl, "short")
    end = 0
    for s in d["shots"]:
        assert s["start"] == end and s["frames"] > 0
        end += s["frames"]
    assert end == d["frames"] == 330


def test_vertical_aspect_has_vertical_default_size_and_layout_params():
    tpl = template()
    tpl["scenes"]["open"]["layouts"] = {"9:16": {}}
    d = resolve.resolve(kit(), tpl, "short", aspect="9:16")
    assert (d["width"], d["height"]) == (1080, 1920)


def test_target_size_and_fps_override_defaults():
    k = kit(targets=[{"id": "t", "cut": "short", "aspect": "16:9", "width": 1280, "height": 720, "fps": 25}])
    d = resolve.resolve(k, template(), "short")
    assert (d["width"], d["height"], d["fps"]) == (1280, 720, 25)


def test_from_binding_reads_kit_values():
    d = resolve.resolve(kit(), template(), "short")
    assert d["shots"][0]["slots"]["title"] == {"text": "Widget"}


def test_missing_value_uses_fallback_marked_as_placeholder():
    scenes = {"open": {"type": "headline", "slots": {"title": {"from": "info.product.tagline", "fallback": "Make it yours"}, "sub": {"from": "info.product.by"}}},
              "close": {"type": "end-card", "slots": {}}}
    d = resolve.resolve(kit(), template(scenes=scenes), "short")
    slots = d["shots"][0]["slots"]
    assert slots["title"] == {"text": "Make it yours", "placeholder": True}
    assert "sub" not in slots
    assert d["placeholders"] == [{"shot": "open", "slot": "title", "text": "Make it yours", "why": "stand-in"}]


def test_illustrative_wording_is_flagged_as_placeholder():
    scenes = {"open": {"type": "headline", "slots": {"title": {"text": "Your headline here"}}}, "close": {"type": "end-card", "slots": {"sub": {"text": "Real words"}}}}
    d = resolve.resolve(kit(), template(scenes=scenes), "short")
    assert d["placeholders"] == [{"shot": "open", "slot": "title", "text": "Your headline here", "why": "wording"}]
    assert d["shots"][0]["slots"]["title"]["placeholder"] is True
    notes = resolve.placeholder_notes(d)
    assert len(notes) == 1 and "shot open slot title" in notes[0]


def test_claim_binding_fills_text_and_records_the_claim_once():
    k = kit()
    k["info"]["claims"] = [claim("fast", "Twice as fast", status="check", evidence="measured")]
    scenes = {"open": {"type": "headline", "slots": {"title": {"claim": "fast"}}}, "close": {"type": "end-card", "slots": {"sub": {"claim": "fast"}}}}
    d = resolve.resolve(k, template(scenes=scenes), "short")
    assert d["shots"][0]["slots"]["title"] == {"text": "Twice as fast", "claim": "fast", "evidence": "measured", "check": True}
    assert d["claims"] == [{"id": "fast", "text": "Twice as fast", "source": "notes", "status": "check", "evidence": "measured"}]


def test_cut_claim_is_refused():
    k = kit()
    k["info"]["claims"] = [claim("old", status="cut")]
    scenes = {"open": {"type": "headline", "slots": {"title": {"claim": "old"}}}, "close": {"type": "end-card", "slots": {}}}
    with pytest.raises(EngineError, match="is cut"):
        resolve.resolve(k, template(scenes=scenes), "short")


def test_unknown_claim_is_refused():
    scenes = {"open": {"type": "headline", "slots": {"title": {"claim": "ghost"}}}, "close": {"type": "end-card", "slots": {}}}
    with pytest.raises(EngineError, match="no claim 'ghost'"):
        resolve.resolve(kit(), template(scenes=scenes), "short")


def test_unknown_binding_is_refused():
    scenes = {"open": {"type": "headline", "slots": {"title": {"magic": 1}}}, "close": {"type": "end-card", "slots": {}}}
    with pytest.raises(EngineError, match="binding"):
        resolve.resolve(kit(), template(scenes=scenes), "short")


def test_role_binding_uses_asset_and_lists_it_in_the_document():
    k = kit(assets=[asset("hero", role="backdrop", credit="Ann"), asset("spare")])
    scenes = {"open": {"type": "headline", "slots": {"bg": {"role": "backdrop"}}}, "close": {"type": "end-card", "slots": {}}}
    d = resolve.resolve(k, template(scenes=scenes), "short")
    assert d["shots"][0]["slots"]["bg"] == {"asset": "hero"}
    assert d["assets"] == [{"id": "hero", "kind": "image", "path": "media/hero.png", "licence": "Owner's image", "credit": "Ann"}]


def test_reference_assets_are_never_bound():
    k = kit(assets=[asset("idea", role="backdrop")])
    k["style"]["references"] = ["idea"]
    scenes = {"open": {"type": "headline", "slots": {"bg": {"role": "backdrop"}}}, "close": {"type": "end-card", "slots": {}}}
    d = resolve.resolve(k, template(scenes=scenes), "short")
    assert "bg" not in d["shots"][0]["slots"]
    assert d["assets"] == []


def test_kit_only_style_keys_stay_out_of_the_document():
    k = kit()
    k["style"]["references"] = []
    k["style"]["palette_origin"] = {"void": "default"}
    d = resolve.resolve(k, template(), "short")
    assert "references" not in d["style"] and "palette_origin" not in d["style"]
    assert d["style"]["palette"] == k["style"]["palette"]


def test_missing_needs_are_listed_together():
    tpl = template(needs={"roles": ["backdrop"], "lists": ["platforms"], "markers": ["drop1"]})
    with pytest.raises(EngineError) as e:
        resolve.resolve(kit(), tpl, "short")
    assert "marker drop1" in str(e.value) and "role backdrop" in str(e.value) and "info.platforms" in str(e.value)


def test_track_bed_sets_bar_from_bpm_and_markers_in_frames():
    tpl = template(sequence=[{"scene": "open", "timing": {"bars": 1}}, {"scene": "close", "timing": {"fill": 1}}])
    d = resolve.resolve(music_kit(bpm=120, seconds=8.0, markers={"drop1": 2.0}), tpl, "short")
    assert (d["track"], d["bpm"], d["frames"]) == ("song", 120, 240)
    assert d["markers"] == {"drop1": 60}
    assert d["shots"][0]["frames"] == 60


def test_marker_after_bed_end_is_refused():
    with pytest.raises(EngineError, match="after the bed's end"):
        resolve.resolve(music_kit(seconds=4.0, markers={"close": 5.0}), template(), "short")


def test_named_track_without_bed_for_cut_is_refused():
    k = music_kit()
    k["music"][0]["beds"] = {"long": {"seconds": 8.0, "markers": {}}}
    with pytest.raises(EngineError, match="no bed for cut"):
        resolve.resolve(k, template(), "short", track="song")
    with pytest.raises(EngineError, match="no track 'other'"):
        resolve.resolve(k, template(), "short", track="other")


def test_pinned_step_splits_film_at_marker():
    seq = [{"scene": "open", "timing": {"fill": 1}}, {"scene": "close", "timing": {"fill": 1}, "start_at": {"marker": "drop1"}}]
    d = resolve.resolve(music_kit(markers={"drop1": 3.0}), template(sequence=seq), "short")
    assert [(s["start"], s["frames"]) for s in d["shots"]] == [(0, 90), (90, 150)]


def test_pin_with_nothing_before_it_is_refused():
    seq = [{"scene": "open", "timing": {"fill": 1}, "start_at": {"marker": "drop1"}}]
    with pytest.raises(EngineError, match="nothing fills the film before drop1"):
        resolve.resolve(music_kit(markers={"drop1": 3.0}), template(sequence=seq), "short")


def test_fixed_steps_longer_than_film_are_refused():
    seq = [{"scene": "open", "timing": {"bars": 4}}, {"scene": "close", "timing": {"bars": 4}}]
    with pytest.raises(EngineError, match="need"):
        resolve.resolve(kit(), template(sequence=seq), "short")


def test_optional_step_is_skipped_when_role_missing():
    seq = [{"scene": "open", "timing": {"bars": 1}, "optional": True, "requires": "backdrop"}, {"scene": "close", "timing": {"fill": 1}}]
    d = resolve.resolve(kit(), template(sequence=seq), "short")
    assert [s["id"] for s in d["shots"]] == ["close"]


def feature(fid, bars, drop=None, order=None, grow=None):
    rule = {"bars": bars}
    for key, value in (("drop", drop), ("order", order), ("grow", grow)):
        if value is not None:
            rule[key] = value
    return {"id": fid, "title": fid.upper(), "take": "t", "cuts": {"short": rule}}


def feature_template():
    scenes = {"feat": {"type": "feature-card", "slots": {"title": {"from": "item.title"}}}}
    return template(sequence=[{"scene": "feat", "each": "info.features", "timing": {"fit": True}}], scenes=scenes)


def test_features_follow_their_order_in_the_cut():
    k = kit()
    k["info"]["features"] = [feature("a", 1, order=2), feature("b", 1, order=1), feature("c", 1)]
    d = resolve.resolve(k, template(sequence=[{"scene": "feat", "each": "info.features", "timing": {"bars": 1}},
                                              {"scene": "close", "timing": {"fill": 1}}],
                                    scenes={"feat": {"type": "feature-card", "slots": {"title": {"from": "item.title"}}}, "close": {"type": "end-card", "slots": {}}}), "short")
    assert [s["id"] for s in d["shots"]] == ["b", "a", "c", "close"]
    assert d["shots"][0]["slots"]["title"] == {"text": "B"}


def test_fit_drops_features_by_drop_rank_when_they_overflow():
    k = kit()
    k["info"]["features"] = [feature("a", 2, drop=2), feature("b", 2, drop=1), feature("c", 2, drop=3)]
    d = resolve.resolve(k, feature_template(), "short")
    assert [s["id"] for s in d["shots"]] == ["a", "c"]
    assert d["shots"][-1]["start"] + d["shots"][-1]["frames"] == d["frames"]


def test_fit_grows_features_to_fill_the_span():
    k = kit()
    k["info"]["features"] = [feature("a", 1, grow=1), feature("b", 1)]
    d = resolve.resolve(k, feature_template(), "short")
    assert [(s["id"], s["frames"]) for s in d["shots"]] == [("a", 240), ("b", 60)]


def test_fit_without_drops_that_cannot_shrink_is_refused():
    k = kit()
    k["info"]["features"] = [feature("a", 3), feature("b", 3)]
    with pytest.raises(EngineError, match="need 6 bars"):
        resolve.resolve(k, feature_template(), "short")


def test_features_not_in_the_cut_are_skipped_and_empty_each_step_vanishes():
    k = kit()
    k["info"]["features"] = [{"id": "x", "title": "X", "take": "t", "cuts": {"long": {"bars": 1}}}]
    seq = [{"scene": "feat", "each": "info.features", "timing": {"bars": 1}}, {"scene": "close", "timing": {"fill": 1}}]
    scenes = {"feat": {"type": "feature-card", "slots": {}}, "close": {"type": "end-card", "slots": {}}}
    d = resolve.resolve(k, template(sequence=seq, scenes=scenes), "short")
    assert [s["id"] for s in d["shots"]] == ["close"]
