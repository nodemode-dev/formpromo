from app.engine import lint
from pb02_helpers import doc, shot


def rules(rep):
    return [f["rule"] for f in rep["findings"]]


def find(rep, rule):
    return [f for f in rep["findings"] if f["rule"] == rule]


def test_clean_film_has_no_findings_and_is_ok():
    rep = lint.lint(doc([shot("a", 0, 90)]))
    assert rep["findings"] == []
    assert rep["ok"] is True
    assert rep["counts"] == {"critical": 0, "high": 0, "medium": 0}
    assert (rep["shots"], rep["seconds"], rep["template"]) == (1, 3.0, "pb02")


def test_untempo_document_skips_grid_rule():
    rep = lint.lint(doc([shot("a", 0, 90)]))
    assert any(s.startswith("cut-off-grid") for s in rep["skipped"])


def test_gap_between_shots_is_critical_and_not_ok():
    d = doc([shot("a", 0, 90), shot("b", 95, 90)])
    rep = lint.lint(d)
    gaps = find(rep, "gap")
    assert gaps and gaps[0]["severity"] == "critical" and gaps[0]["frame"] == 95
    assert rep["ok"] is False


def test_shots_not_filling_the_film_are_a_gap():
    d = doc([shot("a", 0, 90)])
    d["frames"] = 120
    gap = find(lint.lint(d), "gap")
    assert gap and gap[0]["frame"] == 90 and gap[0]["shot"] == "a"


def test_shot_with_nothing_filled_has_no_hero():
    rep = lint.lint(doc([shot("a", 0, 90, slots={"title": {"text": "  "}})]))
    assert find(rep, "no-hero")[0]["severity"] == "critical"


def test_colour_or_asset_counts_as_content():
    assert "no-hero" not in rules(lint.lint(doc([shot("a", 0, 90, slots={"bg": {"colour": "#000"}})])))
    assert "no-hero" not in rules(lint.lint(doc([shot("a", 0, 90, slots={"pic": {"asset": "x"}})])))


def test_long_text_in_short_shot_is_high_read_time():
    words = "x" * 100
    rep = lint.lint(doc([shot("a", 0, 60, slots={"sub": {"text": words}})]))
    assert find(rep, "read-time")[0]["severity"] == "high"


def test_text_slightly_too_long_is_medium_read_time():
    text = "y" * 34
    rep = lint.lint(doc([shot("a", 0, 66, slots={"sub": {"text": text}})]))
    hit = find(rep, "read-time")
    assert hit and hit[0]["severity"] == "medium"


def test_fade_out_shortens_visible_time():
    text = "y" * 30
    clean = lint.lint(doc([shot("a", 0, 75, slots={"sub": {"text": text}})]))
    faded = lint.lint(doc([shot("a", 0, 75, slots={"sub": {"text": text}}, transition={"in": 20, "out": 20})]))
    assert "read-time" not in rules(clean)
    assert "read-time" in rules(faded)


def test_very_short_shot_is_high_and_short_shot_medium_unless_last():
    rep = lint.lint(doc([shot("a", 0, 6, slots={"bg": {"colour": "#000"}}), shot("b", 6, 12, slots={"bg": {"colour": "#000"}}),
                         shot("c", 18, 12, slots={"bg": {"colour": "#000"}})]))
    sev = {f["shot"]: f["severity"] for f in find(rep, "shot-too-short")}
    assert sev == {"a": "high", "b": "medium"}


def test_flash_types_may_be_short():
    rep = lint.lint(doc([shot("a", 0, 6, kind="montage", slots={"bg": {"colour": "#000"}}), shot("b", 6, 90)]))
    assert "shot-too-short" not in rules(rep)


def test_settled_scene_holding_past_limit_is_high():
    rep = lint.lint(doc([shot("a", 0, 30 * 9, kind="end-card", slots={"bg": {"colour": "#000"}})]))
    hit = find(rep, "hold-too-long")
    assert hit and hit[0]["severity"] == "high"
    assert "hold-too-long" not in rules(lint.lint(doc([shot("a", 0, 30 * 7, kind="end-card", slots={"bg": {"colour": "#000"}})])))


def test_long_title_breaks_stagger_budget_under_crisp_profile():
    title = " ".join(["word"] * 10)
    rep = lint.lint(doc([shot("a", 0, 150, slots={"title": {"text": title}})]))
    assert find(rep, "stagger-budget")[0]["severity"] == "critical"


def test_calm_profile_caps_stagger_at_its_budget():
    title = " ".join(["word"] * 10)
    rep = lint.lint(doc([shot("a", 0, 150, slots={"title": {"text": title}})], style={"motion": {"profile": "calm"}}))
    assert "stagger-budget" not in rules(rep)


def test_slow_stagger_signature_flags_word_step():
    rep = lint.lint(doc([shot("a", 0, 90)], style={"motion": {"signature": {"stagger": 2.0}}}))
    assert find(rep, "stagger-step")


def test_long_list_in_short_shot_spends_too_much_arriving():
    rep = lint.lint(doc([shot("a", 0, 30, slots={"items": {"text": ["a", "b", "c", "d", "e", "f"]}})]))
    assert find(rep, "stagger-share")[0]["severity"] == "medium"


def test_exit_longer_than_entrance_is_flagged_except_on_last_shot():
    rep = lint.lint(doc([shot("a", 0, 90, transition={"in": 5, "out": 10}), shot("b", 90, 90, transition={"in": 5, "out": 10})]))
    assert [f["shot"] for f in find(rep, "exit-longer-than-entrance")] == ["a"]


def test_loop_with_fade_is_critical_and_short_loop_is_medium():
    rep = lint.lint(doc([shot("a", 0, 60, kind="hero-loop", slots={"bg": {"colour": "#000"}}, transition={"in": 4})]))
    assert find(rep, "loop-fade")[0]["severity"] == "critical"
    assert find(rep, "loop-short")[0]["severity"] == "medium"


def test_loop_cut_mixed_with_other_scenes_is_flagged():
    rep = lint.lint(doc([shot("a", 0, 150, kind="hero-loop", slots={"bg": {"colour": "#000"}}), shot("b", 150, 90)]))
    assert "loop-mixed" in rules(rep)


def test_emoji_in_text_is_flagged():
    rep = lint.lint(doc([shot("a", 0, 90, slots={"title": {"text": "Go \U0001F680"}})]))
    assert find(rep, "emoji")[0]["severity"] == "high"


def test_long_opening_fade_is_flagged():
    rep = lint.lint(doc([shot("a", 0, 90, transition={"in": 20})]))
    assert find(rep, "first-half-second")[0]["frame"] == 0


def test_six_equal_shots_in_a_row_are_a_metronome():
    five = lint.lint(doc([shot(f"s{i}", i * 60, 60) for i in range(5)]))
    six = lint.lint(doc([shot(f"s{i}", i * 60, 60) for i in range(6)]))
    assert "metronome" not in rules(five)
    assert [f["shot"] for f in find(six, "metronome")] == ["s5"]


def test_cuts_off_the_beat_grid_are_graded_by_distance():
    d = doc([shot("a", 0, 30), shot("b", 30, 32), shot("c", 62, 28)], bpm=120)
    rep = lint.lint(d)
    sev = {f["shot"]: f["severity"] for f in find(rep, "cut-off-grid")}
    assert sev == {"c": "medium"}
    d2 = doc([shot("a", 0, 37), shot("b", 37, 53)], bpm=120)
    assert {f["shot"]: f["severity"] for f in find(lint.lint(d2), "cut-off-grid")} == {"b": "high"}
    assert lint.lint(d)["skipped"] == []


def test_fast_max_speed_is_flagged():
    rep = lint.lint(doc([shot("a", 0, 90)], style={"motion": {"max_speed": 3}}))
    assert "max-speed" in rules(rep)
    assert "max-speed" not in rules(lint.lint(doc([shot("a", 0, 90)], style={"motion": {"max_speed": 1.4}})))


def test_vertical_film_without_safe_area_is_flagged_and_preset_clears_it():
    bare = lint.lint(doc([shot("a", 0, 90)], aspect="9:16", width=1080, height=1920))
    safe = lint.lint(doc([shot("a", 0, 90)], aspect="9:16", width=1080, height=1920, style={"safe_area": {"preset": "stories"}}))
    assert "safe-area" in rules(bare)
    assert "safe-area" not in rules(safe)


def test_very_long_word_in_vertical_film_risks_overflow():
    rep = lint.lint(doc([shot("a", 0, 150, slots={"title": {"text": "Supercalifragilisticexpialidocious"}})], aspect="9:16", width=1080, height=1920))
    assert "text-overflow-risk" in rules(rep)


def test_mixed_profiles_across_shots_are_flagged():
    rep = lint.lint(doc([shot("a", 0, 90), shot("b", 90, 90, params={"profile": "lively"})]))
    assert "profile-mixed" in rules(rep)


def test_short_closing_headline_lacks_final_hold():
    rep = lint.lint(doc([shot("a", 0, 45, kind="headline", slots={"title": {"text": "Go"}})]))
    assert find(rep, "final-hold")[0]["shot"] == "a"
    assert "final-hold" not in rules(lint.lint(doc([shot("a", 0, 120, kind="headline", slots={"title": {"text": "Go"}})])))


def test_end_card_arrival_scales_with_frames_like_the_film_and_caps():
    prof = {"step": 1.0}
    assert lint._arrival({"frames": 60, "type": "end-card"}, prof) == 0.8 * 0.5
    assert lint._arrival({"frames": 120, "type": "end-card"}, prof) == 0.8
    assert lint._arrival({"frames": 600, "type": "end-card"}, prof) == 0.8 * 1.5


def test_waived_rules_are_dropped_and_reported():
    d = doc([shot("a", 0, 90, slots={"title": {"text": " "}})])
    rep = lint.lint(d, waive=["no-hero", "emoji"])
    assert "no-hero" not in rules(rep)
    assert rep["waived"] == ["emoji", "no-hero"]
    assert rep["ok"] is True


def test_findings_are_ordered_by_severity_then_frame():
    rep = lint.lint(doc([shot("a", 0, 6, slots={"title": {"text": "Go \U0001F680"}}), shot("b", 10, 90)], style={"motion": {"max_speed": 3}}))
    order = {s: i for i, s in enumerate(lint.SEVERITIES)}
    keys = [(order[f["severity"]], f["frame"] if f["frame"] is not None else -1) for f in rep["findings"]]
    assert keys == sorted(keys)
    assert rep["findings"][0]["severity"] == "critical"


def test_text_report_lists_findings_and_totals():
    rep = lint.lint(doc([shot("a", 0, 90, slots={"title": {"text": " "}})]))
    out = lint.text(rep)
    lines = out.splitlines()
    assert lines[0].startswith("lint pb02 short 16:9: 1 shots")
    assert any("no-hero" in line and line.startswith("CRITICAL") for line in lines)
    assert lines[-1].startswith("1 critical, 0 high, 0 medium")
