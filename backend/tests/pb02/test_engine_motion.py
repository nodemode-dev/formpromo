import pytest

from app.engine import EngineError, motion


def test_damp_for_no_or_negative_overshoot_is_near_critical():
    assert motion.damp_for(0) == 0.98
    assert motion.damp_for(-0.2) == 0.98


def test_damp_for_falls_as_overshoot_grows():
    values = [motion.damp_for(x) for x in (0.01, 0.05, 0.1, 0.15)]
    assert all(0 < v < 1 for v in values)
    assert values == sorted(values, reverse=True)


def test_profile_name_prefers_profile_then_feeling_then_character():
    assert motion.profile_name({"profile": "calm", "feeling": "joy", "character": "punchy"}) == "calm"
    assert motion.profile_name({"feeling": "joy", "character": "calm"}) == "lively"
    assert motion.profile_name({"character": "calm"}) == "calm"
    assert motion.profile_name({"character": "steady"}) == "crisp"


def test_profile_name_falls_back_to_default_for_unknown_or_missing():
    assert motion.profile_name(None) == "crisp"
    assert motion.profile_name({"profile": "wobbly", "feeling": "anger", "character": "odd"}) == "crisp"


def test_resolve_profile_drops_label_and_about_and_names_itself():
    p = motion.resolve_profile({"character": "punchy"})
    assert p["name"] == "lively"
    assert "label" not in p and "about" not in p
    assert p["step"] == motion.PROFILES["lively"]["step"]


def test_resolve_profile_explicit_name_overrides_motion():
    assert motion.resolve_profile({"profile": "calm"}, "lively")["name"] == "lively"
    assert motion.resolve_profile({"profile": "calm"}, "nonsense")["name"] == "calm"


def test_signature_in_range_replaces_fields():
    p = motion.resolve_profile({"signature": {"duration": 1.5, "stagger": 0.6, "travel": 0.3, "drift": 0.0}})
    assert (p["dur"], p["step"], p["travel"], p["drift"]) == (1.5, 0.6, 0.3, 0.0)


def test_signature_out_of_range_or_not_numeric_is_ignored():
    base = motion.resolve_profile(None)
    p = motion.resolve_profile({"signature": {"duration": 2.5, "stagger": 0.1, "travel": "big", "drift": -1}})
    assert (p["dur"], p["step"], p["travel"], p["drift"]) == (base["dur"], base["step"], base["travel"], base["drift"])


def test_overshoot_signature_sets_damp_relative_to_base():
    assert motion.resolve_profile({"signature": {"overshoot": 0}})["damp"] == pytest.approx(0.98 - motion.BASE_DAMP)
    expected = round(motion.damp_for(0.1) - motion.BASE_DAMP, 4)
    assert motion.resolve_profile({"signature": {"overshoot": 0.1}})["damp"] == expected
    assert motion.resolve_profile({"signature": {"overshoot": 0.5}})["damp"] == motion.PROFILES["crisp"]["damp"]


def test_table_resolves_every_profile_by_its_own_name():
    t = motion.table()
    assert set(t) == set(motion.PROFILES)
    assert all(t[n]["name"] == n for n in t)


def test_zone_is_none_without_safe_area():
    assert motion.zone(None, "16:9") is None
    assert motion.zone({"safe_area": {}}, "16:9") is None
    assert motion.zone({"safe_area": {"note": "x"}}, "16:9") is None


def test_zone_preset_uses_aspect_table():
    z = motion.zone({"safe_area": {"preset": "stories"}}, "9:16")
    assert z == {"top": 0.14, "bottom": 0.22, "left": 0.06, "right": 0.12, "preset": "stories"}


def test_zone_preset_unknown_aspect_uses_even_edge():
    z = motion.zone({"safe_area": {"preset": "feed"}}, "21:9")
    assert [z[k] for k in ("top", "bottom", "left", "right")] == [motion.EDGE] * 4


def test_zone_unknown_preset_is_refused():
    with pytest.raises(EngineError, match="safe_area preset"):
        motion.zone({"safe_area": {"preset": "billboard"}}, "16:9")


def test_zone_x_and_y_set_pairs_and_explicit_edges_win():
    z = motion.zone({"safe_area": {"x": 0.1, "y": 0.2, "top": 0.3}}, "16:9")
    assert z == {"top": 0.3, "bottom": 0.2, "left": 0.1, "right": 0.1, "preset": None}


def test_zone_fills_missing_edges_with_zero():
    z = motion.zone({"safe_area": {"top": 0.123456}}, "16:9")
    assert z["top"] == 0.1235
    assert z["bottom"] == z["left"] == z["right"] == 0.0
