import os
import sys

import pytest

from pb04_helpers import REPO, load

RENDER = REPO / "pipeline" / "render"


@pytest.fixture()
def prep(tmp_path, monkeypatch):
    for key in list(os.environ):
        if key.startswith("FORMPROMO_"):
            monkeypatch.delenv(key)
    monkeypatch.setenv("FORMPROMO_CONFIG", str(REPO / "formpromo.config.json"))
    monkeypatch.setenv("FORMPROMO_WORKSPACE", str(tmp_path / "ws"))
    monkeypatch.syspath_prepend(str(RENDER))
    for name in ("config", "fpconfig"):
        monkeypatch.delitem(sys.modules, name, raising=False)
    monkeypatch.setattr(sys, "argv", ["prep.py"])
    mod = load("pipeline/render/prep.py", "pb04_render_prep")
    yield mod
    for name in ("config", "fpconfig"):
        sys.modules.pop(name, None)


def frames(count, fps=30, x=None, y=None):
    return [{"t": i / fps, "x": x, "y": y} for i in range(count)]


XMIN, XMAX, YMIN, YMAX = 150.0, 1770.0, 187.5, 892.5


def test_smooth_path_without_pointer_stays_at_screen_centre(prep):
    out = prep.smooth_path(frames(30), None, 0)
    assert out == [(960.0, 540.0)] * 30


def test_smooth_path_constant_pointer_gives_constant_path(prep):
    out = prep.smooth_path(frames(40, x=800, y=500), None, 0)
    assert all(abs(p[0] - 800) < 1 and abs(p[1] - 500) < 1 for p in out)


def test_smooth_path_clamps_pointer_so_the_crop_stays_inside_the_screen(prep):
    assert set(prep.smooth_path(frames(20, x=-50, y=-50), None, 0)) == {(XMIN, YMIN)}
    assert set(prep.smooth_path(frames(20, x=5000, y=5000), None, 0)) == {(XMAX, YMAX)}


def test_smooth_path_length_matches_frames_and_values_are_rounded_to_one_decimal(prep):
    fr = [{"t": i / 30, "x": 200 + i * 37.77, "y": 300 + i * 11.11} for i in range(25)]
    out = prep.smooth_path(fr, None, 0)
    assert len(out) == 25
    for x, y in out:
        assert x == round(x, 1) and y == round(y, 1)


def test_smooth_path_empty_input_gives_empty_path(prep):
    assert prep.smooth_path([], None, 0) == []


def test_smooth_path_missing_pointer_keeps_last_known_position(prep):
    fr = frames(60, x=400, y=400)
    for f in fr[30:]:
        f["x"] = f["y"] = None
    out = prep.smooth_path(fr, None, 0)
    assert abs(out[-1][0] - 400) < 1 and abs(out[-1][1] - 400) < 1


def test_smooth_path_step_is_eased_and_anticipated_in_both_directions(prep):
    fr = frames(180)
    for f in fr[:90]:
        f["x"], f["y"] = 300, 300
    for f in fr[90:]:
        f["x"], f["y"] = 1500, 800
    out = prep.smooth_path(fr, None, 0)
    xs = [p[0] for p in out]
    assert xs[0] == pytest.approx(300, abs=1)
    assert xs[-1] == pytest.approx(1500, abs=1)
    assert 300 < xs[89] < 900
    assert 900 < xs[90] < 1500
    assert all(b >= a - 0.2 for a, b in zip(xs, xs[1:]))


def test_smooth_path_settle_pulls_later_frames_to_the_result(prep):
    fr = frames(240, x=300, y=300)
    out = prep.smooth_path(fr, (1400, 700), 4.0)
    assert out[10][0] == pytest.approx(300, abs=15)
    assert out[-1] == pytest.approx((1400, 700), abs=2)


def test_smooth_path_result_is_clamped_like_any_target(prep):
    out = prep.smooth_path(frames(300, x=500, y=500), (2000, 2000), 1.0)
    assert out[-1] == (XMAX, YMAX)


def test_smooth_path_duplicate_timestamps_do_not_divide_by_zero(prep):
    fr = [{"t": 1.0, "x": 200 + 100 * i, "y": 300} for i in range(5)]
    out = prep.smooth_path(fr, None, 0)
    assert len(out) == 5


def test_in_ranges_is_half_open(prep):
    assert prep.in_ranges(1.0, [[1.0, 2.0]])
    assert prep.in_ranges(1.999, [[1.0, 2.0]])
    assert not prep.in_ranges(2.0, [[1.0, 2.0]])
    assert not prep.in_ranges(0.5, [])


def test_edit_plan_skips_menu_click_to_following_item_with_margins(prep):
    plan = prep.edit_plan({"events": [
        {"kind": "click", "t": 3.0, "x": 40, "y": 10},
        {"kind": "click", "t": 4.0, "x": 60, "y": 200},
    ]})
    assert plan["skip"] == [[2.5, 4.12]]


def test_edit_plan_menu_skip_never_starts_before_zero(prep):
    plan = prep.edit_plan({"events": [
        {"kind": "click", "t": 0.2, "x": 40, "y": 5},
        {"kind": "click", "t": 1.0, "x": 40, "y": 100},
    ]})
    assert plan["skip"][0][0] == 0


def test_edit_plan_trailing_menu_click_has_nothing_to_skip_to(prep):
    plan = prep.edit_plan({"events": [{"kind": "click", "t": 1, "x": 5, "y": 5}]})
    assert plan["skip"] == []


def test_edit_plan_menu_boundary_is_strictly_under_forty(prep):
    ev = [{"kind": "click", "t": 1, "x": 5, "y": 40}, {"kind": "click", "t": 2, "x": 5, "y": 300}]
    assert prep.edit_plan({"events": ev})["skip"] == []
    ev[0]["y"] = 39.9
    assert len(prep.edit_plan({"events": ev})["skip"]) == 1


def test_edit_plan_click_without_position_is_not_a_menu_click(prep):
    ev = [{"kind": "click", "t": 1, "x": None, "y": None}, {"kind": "click", "t": 2, "x": 5, "y": 300}]
    assert prep.edit_plan({"events": ev})["skip"] == []


def test_edit_plan_typing_runs_until_the_next_later_event(prep):
    ev = [{"kind": "type", "t": 2.0}, {"kind": "key", "t": 2.0}, {"kind": "click", "t": 5.5, "x": 1, "y": 100}]
    assert prep.edit_plan({"events": ev})["fast"] == [[2.0, 5.5]]


def test_edit_plan_final_typing_gets_two_seconds(prep):
    assert prep.edit_plan({"events": [{"kind": "type", "t": 7.25}]})["fast"] == [[7.25, 9.25]]


def test_edit_plan_app_clock_is_kept_for_its_duration(prep):
    plan = prep.edit_plan({"events": [{"kind": "app_clock", "t": 1.5, "sec": 3}]})
    assert plan["keep"] == [[1.5, 4.5]]


def test_edit_plan_without_events_is_empty(prep):
    assert prep.edit_plan({"events": []}) == {"skip": [], "fast": [], "keep": []}


def click(t, x, y):
    return {"kind": "click", "t": t, "x": x, "y": y}


def test_camera_path_without_targets_holds_centre_for_every_frame(prep):
    fr = frames(45)
    plan = prep.edit_plan({"events": []})
    assert prep.camera_path(fr, [], plan, None, 0) == [(960.0, 540.0)] * 45


def test_camera_path_moves_between_clicks_and_holds_otherwise(prep):
    fr = frames(300)
    events = [click(1.0, 400, 300), click(5.0, 1500, 800)]
    out = prep.camera_path(fr, events, prep.edit_plan({"events": events}), None, 0)
    assert len(out) == 300
    assert out[30] == (400.0, 300.0)
    assert out[100] == (400.0, 300.0)
    assert out[299] == (1500.0, 800.0)
    xs = [p[0] for p in out]
    assert all(b >= a for a, b in zip(xs, xs[1:]))
    assert any(400 < x < 1500 for x in xs)


def test_camera_path_move_starts_before_the_click_and_ends_on_it(prep):
    fr = frames(300)
    events = [click(1.0, 400, 300), click(5.0, 1500, 800)]
    out = prep.camera_path(fr, events, prep.edit_plan({"events": events}), None, 0)
    at = lambda t: out[round(t * 30)][0]
    assert at(4.4) == 400.0
    assert at(4.7) > 400.0
    assert at(5.1) == 1500.0


def test_camera_path_move_eases_in_and_out(prep):
    fr = frames(300)
    events = [click(1.0, 400, 300), click(5.0, 1500, 800)]
    out = prep.camera_path(fr, events, prep.edit_plan({"events": events}), None, 0)
    progress = lambda t: (out[round(t * 30)][0] - 400) / 1100
    assert 0 < progress(4.67) < 0.15
    assert progress(4.9) > 0.8
    assert progress(4.9) < 1.0


def test_camera_path_ignores_menu_clicks_and_clicks_inside_skipped_ranges(prep):
    fr = frames(300)
    events = [click(1.0, 400, 300), click(4.0, 900, 10), click(4.3, 1700, 900), click(8.0, 400, 300)]
    plan = prep.edit_plan({"events": events})
    out = prep.camera_path(fr, events, plan, None, 0)
    assert set(out) == {(400.0, 300.0)}


def test_camera_path_clamps_targets_to_the_crop_limits(prep):
    fr = frames(300)
    events = [click(1.0, 5, 100), click(5.0, 1915, 1075)]
    out = prep.camera_path(fr, events, prep.edit_plan({"events": events}), None, 0)
    assert out[0] == (XMIN, YMIN)
    assert out[-1] == (XMAX, YMAX)


def test_camera_path_ends_on_result_at_settle(prep):
    fr = frames(300)
    events = [click(1.0, 400, 300)]
    out = prep.camera_path(fr, events, prep.edit_plan({"events": events}), (1200, 600), 6.0)
    assert out[100] == (400.0, 300.0)
    assert out[-1] == (1200.0, 600.0)


def test_camera_path_follows_the_middle_of_a_drag(prep):
    fr = frames(300)
    for i in range(60, 71):
        fr[i]["x"], fr[i]["y"] = 500 + (i - 60) * 40, 400
    events = [click(0.5, 300, 300), {"kind": "drag", "t": 5.0, "frame": 60, "frames": 10}]
    out = prep.camera_path(fr, events, prep.edit_plan({"events": events}), None, 0)
    assert out[-1] == (700.0, 400.0)


def test_camera_path_drag_without_pointer_samples_adds_no_target(prep):
    fr = frames(120)
    events = [click(0.5, 300, 300), {"kind": "drag", "t": 2.0, "frame": 30, "frames": 5}]
    assert set(prep.camera_path(fr, events, prep.edit_plan({"events": events}), None, 0)) == {(300.0, 300.0)}


def test_camera_path_gives_one_position_per_frame_even_for_sparse_timestamps(prep):
    fr = [{"t": t, "x": None, "y": None} for t in (0.0, 0.0, 10.0, 10.0, 20.0)]
    out = prep.camera_path(fr, [click(1, 400, 300)], {"skip": [], "fast": [], "keep": []}, None, 0)
    assert len(out) == 5
