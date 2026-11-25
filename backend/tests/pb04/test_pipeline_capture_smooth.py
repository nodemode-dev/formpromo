import json

import numpy as np
import pytest
from PIL import Image

from pb04_helpers import load


@pytest.fixture(scope="module")
def sm():
    return load("pipeline/capture/smooth.py", "pb04_capture_smooth")


def gray(path, value, size=(64, 36)):
    Image.new("L", size, value).save(path)
    return path


def take(folder, values, sub=None, ext="png"):
    target = folder / sub if sub else folder
    target.mkdir(parents=True, exist_ok=True)
    return [gray(target / f"{i:05d}.{ext}", v) for i, v in enumerate(values)]


JUMPY = list(range(0, 55, 5)) + list(range(150, 205, 5))


def test_diffs_is_mean_absolute_difference_of_consecutive_frames(sm, tmp_path):
    files = take(tmp_path, [0, 10, 40, 40])
    assert sm.diffs(files).tolist() == pytest.approx([10, 30, 0])


def test_diffs_of_one_frame_is_empty(sm, tmp_path):
    assert len(sm.diffs(take(tmp_path, [5]))) == 0


def test_diffs_compares_pixels_not_just_brightness(sm, tmp_path):
    a = tmp_path / "a.png"
    b = tmp_path / "b.png"
    im = Image.new("L", (64, 36), 0)
    im.paste(255, (0, 0, 32, 36))
    im.save(a)
    inv = Image.new("L", (64, 36), 255)
    inv.paste(0, (0, 0, 32, 36))
    inv.save(b)
    assert sm.diffs([a, b])[0] > 200


def test_diffs_handles_different_frame_sizes_by_resizing_to_a_common_width(sm, tmp_path):
    small = gray(tmp_path / "a.png", 20, (32, 18))
    big = gray(tmp_path / "b.png", 50, (1920, 1080))
    assert sm.diffs([small, big])[0] == pytest.approx(30.0)


def test_diffs_accepts_color_frames(sm, tmp_path):
    a, b = tmp_path / "a.png", tmp_path / "b.png"
    Image.new("RGB", (64, 36), (0, 0, 0)).save(a)
    Image.new("RGB", (64, 36), (255, 255, 255)).save(b)
    assert sm.diffs([a, b])[0] == pytest.approx(255.0)


def test_report_of_no_steps_is_ok(sm):
    assert sm.report(np.array([]), 0) == {"steps": 0, "repeated": [], "jumps": [], "ok": True}


def test_report_smooth_motion_is_ok(sm):
    rep = sm.report(np.full(30, 5.0), 0)
    assert rep["ok"] and rep["repeated"] == [] and rep["jumps"] == []
    assert rep["steps"] == 30 and rep["min"] == rep["median"] == rep["max"] == 5.0


def test_report_flags_repeated_frames_with_one_based_numbering(sm):
    d = np.full(20, 5.0)
    d[7] = 0.0
    rep = sm.report(d, 0)
    assert rep["repeated"] == [8]
    assert not rep["ok"]


def test_report_repeat_threshold_is_under_five_hundredths(sm):
    d = np.full(20, 5.0)
    d[3], d[12] = 0.049, 0.05
    assert sm.report(d, 0)["repeated"] == [4]


def test_report_flags_a_spike_over_three_times_the_local_mean(sm):
    d = np.full(21, 5.0)
    d[10] = 100.0
    rep = sm.report(d, 0)
    assert rep["jumps"] == [11]
    assert not rep["ok"]


@pytest.mark.parametrize("steps", range(2, 9))
def test_report_of_a_short_take_works_with_a_narrower_window(sm, steps):
    rep = sm.report(np.full(steps, 5.0), 0)
    assert rep["steps"] == steps and rep["ok"] and rep["jumps"] == []


def test_report_of_a_short_take_still_flags_a_repeat(sm):
    rep = sm.report(np.array([5.0, 0.0, 5.0, 5.0]), 10)
    assert rep["repeated"] == [12] and not rep["ok"]


def test_main_reads_a_four_frame_take(sm, tmp_path, capsys):
    take(tmp_path, [0, 4, 8, 12])
    assert sm.main([str(tmp_path), "--json"]) == 0
    assert json.loads(capsys.readouterr().out)["steps"] == 3


def test_report_gentle_ramp_is_not_a_jump(sm):
    assert sm.report(np.linspace(2, 12, 40), 0)["jumps"] == []


def test_report_start_offset_shifts_frame_numbers(sm):
    d = np.full(21, 5.0)
    d[10] = 100.0
    d[2] = 0.0
    rep = sm.report(d, 100)
    assert rep["repeated"] == [103]
    assert rep["jumps"] == [111]


def test_report_statistics_are_rounded_and_ordered(sm):
    rep = sm.report(np.arange(1.0, 101.0), 0)
    assert rep["min"] == 1.0 and rep["max"] == 100.0
    assert rep["min"] <= rep["median"] <= rep["p95"] <= rep["max"]
    assert rep["median"] == 50.5


def test_main_json_report_for_a_smooth_take(sm, tmp_path, capsys):
    take(tmp_path, [i * 3 for i in range(30)])
    assert sm.main([str(tmp_path), "--json"]) == 0
    rep = json.loads(capsys.readouterr().out)
    assert rep["frames"] == 30 and rep["steps"] == 29 and rep["ok"] is True
    assert rep["median"] == 3.0


def test_main_reads_frames_from_f_subfolder_when_present(sm, tmp_path, capsys):
    take(tmp_path, [i * 5 for i in range(12)], sub="f")
    gray(tmp_path / "ignored.png", 0)
    assert sm.main([str(tmp_path), "--json"]) == 0
    assert json.loads(capsys.readouterr().out)["frames"] == 12


def test_main_only_reads_image_files_in_name_order(sm, tmp_path, capsys):
    take(tmp_path, [i * 6 for i in range(12)], ext="JPG")
    (tmp_path / "notes.txt").write_text("x", encoding="utf-8")
    assert sm.main([str(tmp_path), "--json"]) == 0
    rep = json.loads(capsys.readouterr().out)
    assert rep["frames"] == 12 and rep["median"] == 6.0


def test_main_strict_exits_one_on_repeated_frames_but_plain_run_exits_zero(sm, tmp_path, capsys):
    take(tmp_path, [0, 5, 10, 10, 15, 20, 25, 30, 35, 40])
    assert sm.main([str(tmp_path)]) == 0
    assert sm.main([str(tmp_path), "--strict"]) == 1
    out = capsys.readouterr().out
    assert "repeated frames (under 0.05): 1 [3]" in out


def test_main_strict_exits_one_on_a_jump(sm, tmp_path, capsys):
    take(tmp_path, JUMPY)
    assert sm.main([str(tmp_path), "--strict"]) == 1
    assert "jumps (over 3x the local mean): 1 [11]" in capsys.readouterr().out


def test_main_strict_passes_a_clean_take(sm, tmp_path):
    take(tmp_path, [i * 4 for i in range(25)])
    assert sm.main([str(tmp_path), "--strict"]) == 0


def test_main_range_limits_the_checked_frames_and_numbers_from_the_range(sm, tmp_path, capsys):
    take(tmp_path, JUMPY)
    assert sm.main([str(tmp_path), "--from", "0", "--to", "10", "--strict", "--json"]) == 0
    clean = json.loads(capsys.readouterr().out)
    assert clean["frames"] == 10 and clean["jumps"] == []
    assert sm.main([str(tmp_path), "--from", "5", "--json"]) == 0
    late = json.loads(capsys.readouterr().out)
    assert late["frames"] == len(JUMPY) - 5


def test_main_with_fewer_than_two_frames_exits_with_message(sm, tmp_path):
    take(tmp_path, [1])
    with pytest.raises(SystemExit) as e:
        sm.main([str(tmp_path)])
    assert "fewer than two frames" in str(e.value)


def test_main_range_leaving_one_frame_is_refused(sm, tmp_path):
    take(tmp_path, [0, 5, 10, 15])
    with pytest.raises(SystemExit):
        sm.main([str(tmp_path), "--from", "3"])


def test_main_text_summary_lists_counts(sm, tmp_path, capsys):
    take(tmp_path, [i * 2 for i in range(12)])
    sm.main([str(tmp_path)])
    out = capsys.readouterr().out
    assert out.startswith("12 frames, 11 steps: difference min 2.0 median 2.0")
    assert "repeated frames (under 0.05): 0 []" in out
