import numpy as np
import pytest

from app.engine import bedfit


def even_bed(db=None):
    return {"bars": [2.0 * i for i in range(20)], "seconds": 40.0, "bar_db": db or [-10.0] * 20}


def test_segments_split_on_quiet_beats():
    assert bedfit.segments([0, 0, -50, 0, 0, -50], -10) == [[0, 1], [3, 4]]
    assert bedfit.segments([0, -50, 0], -10) == [[0], [2]]
    assert bedfit.segments([-50, -50], -10) == []
    assert bedfit.segments([], -10) == []


def test_refine_moves_toward_the_stronger_neighbour_within_half_a_frame():
    onset = np.array([0.0, 2.0, 3.0, 1.0, 0.0])
    out = bedfit.refine(onset, [2])
    assert out[0] == pytest.approx(2 - 1 / 6)
    assert bedfit.refine(np.array([0.0, 1.0, 3.0, 1.0, 0.0]), [2]) == [2.0]


def test_refine_leaves_edges_and_flat_spots_alone():
    onset = np.array([1.0, 1.0, 1.0, 5.0])
    assert bedfit.refine(onset, [0, 1, 3]) == [0.0, 1.0, 3.0]


def test_refine_clamps_the_shift_to_half_a_frame():
    onset = np.array([0.0, 10.0, 10.0, 0.0])
    assert bedfit.refine(onset, [2])[0] == pytest.approx(1.5)


def test_backfill_inserts_missing_bars_before_a_long_gap():
    assert bedfit.backfill([0.0, 2.0, 4.0, 6.0, 10.0]) == pytest.approx([0.0, 2.0, 4.0, 6.0, 8.0, 10.0])


def test_backfill_leaves_short_lists_unchanged():
    assert bedfit.backfill([0.0, 5.0]) == [0.0, 5.0]
    assert bedfit.backfill([1.0, 1.0, 1.0]) == [1.0, 1.0, 1.0]


def test_find_drop_picks_the_jump_in_loudness():
    a = {"bars": [0.0, 2.0, 4.0, 6.0, 8.0], "bar_db": [-40.0, -40.0, -10.0, -10.0, -10.0]}
    assert bedfit.find_drop(a) == 2


def test_find_drop_at_a_time_picks_the_nearest_bar():
    a = {"bars": [0.0, 2.0, 4.0, 6.0, 8.0], "bar_db": [-10.0] * 5}
    assert bedfit.find_drop(a, at=5.1) == 3
    assert bedfit.find_drop(a, at=-3.0) == 0
    assert bedfit.find_drop(a, at=100.0) == 4


def test_silent_lists_bars_far_below_the_median():
    assert bedfit.silent({"bar_db": [-40.0, -40.0, -10.0, -10.0, -10.0]}) == [0, 1]
    assert bedfit.silent({"bar_db": [-10.0, -12.0, -15.0]}) == []


def test_runs_join_adjacent_bars_and_apply_trim():
    a = {"bars": [0.0, 2.0, 4.0, 6.0, 8.0], "seconds": 10.0}
    assert bedfit.runs(a, [0, 1, 3, 4], 0.0) == [(0.0, 4.0), (6.0, 10.0)]
    assert bedfit.runs(a, [0, 1, 3, 4], 0.5) == [(0.5, 4.0), (6.0, 10.0)]
    assert bedfit.runs(a, [], 0.5) == []


def test_plan_keeps_head_body_and_ending_to_fill_the_length():
    p = bedfit.plan(even_bed(), 20, 2, None, 2, 0.05)
    assert p["bars"] == [0, 1, 2, 3, 4, 5, 6, 7, 18, 19]
    assert p["ending_bars"] == [18, 19]
    assert p["total"] == pytest.approx(20.0)
    assert p["stretch"] == pytest.approx(1.0)
    assert p["fits"] is True
    assert p["trim"] == 0.0 and p["pad"] == 0.0


def test_plan_drops_silent_bars_before_the_drop():
    db = [-50.0, -50.0, -50.0] + [-10.0] * 17
    p = bedfit.plan(even_bed(db), 20, 4, None, 2, 0.05)
    assert p["removed_silent"] == [0, 1, 2]
    assert p["bars"][0] == 3
    assert p["fits"] is True


def test_plan_shortens_a_long_lead_for_a_short_film():
    p = bedfit.plan(even_bed(), 7, 2, None, 2, 0.01)
    assert p["bars"][:2] == [1, 2]
    assert p["bars"][-2:] == [18, 19]
    assert p["total"] == pytest.approx(7.0)
    assert p["fits"] is True


def test_markers_place_drop_hit_bars_and_joins_on_the_output_clock():
    a = even_bed()
    p = bedfit.plan(a, 20, 2, None, 2, 0.05)
    seg = bedfit.runs(a, p["bars"], p["trim"])
    m = bedfit.markers(a, p, seg)
    assert m["markers"] == {"drop1": 4.0, "hit": 16.0}
    assert m["bars"] == pytest.approx([2.0 * i for i in range(10)])
    assert m["joins"] == [16.0]


def test_markers_drop_marks_past_the_end():
    a = even_bed()
    p = {"pad": 0.0, "stretch": 1.0, "seconds": 3.0, "bars": [0, 1, 2], "drop_bar": 2, "ending_bars": [1]}
    m = bedfit.markers(a, p, [(0.0, 6.0)])
    assert m["markers"] == {"hit": 2.0}
    assert m["bars"] == [0.0, 2.0]
