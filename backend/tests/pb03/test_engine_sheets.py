import pytest

from app.engine import EngineError, sheets


def doc(frames=300, fps=30, markers=None):
    return {
        "frames": frames,
        "fps": fps,
        "shots": [
            {"id": "open", "start": 0, "frames": 100},
            {"id": "mid", "start": 100, "frames": 100},
            {"id": "tail", "start": 200, "frames": 4},
        ],
        "markers": markers if markers is not None else {"drop": 150, "late": 299},
    }


def test_settled_lands_seventy_percent_into_a_long_shot():
    assert sheets.settled({"start": 100, "frames": 100}) == 170


def test_settled_waits_at_least_twenty_frames_when_the_shot_allows():
    assert sheets.settled({"start": 0, "frames": 25}) == 20


def test_settled_stays_inside_a_very_short_shot():
    assert sheets.settled({"start": 50, "frames": 4}) == 52
    assert sheets.settled({"start": 50, "frames": 1}) == 50


@pytest.mark.parametrize("token,frame", [("start", 0), ("end", 299), ("mid", 149), (" end ", 299)])
def test_resolve_name_knows_the_fixed_words(token, frame):
    assert sheets.resolve_name(doc(), token)[1] == frame


def test_resolve_name_reads_shot_cut_and_before_references():
    d = doc()
    assert sheets.resolve_name(d, "shot:mid") == ("shot:mid", 170)
    assert sheets.resolve_name(d, "cut:mid")[1] == 100
    assert sheets.resolve_name(d, "seam:tail")[1] == 200
    assert sheets.resolve_name(d, "before:mid")[1] == 99
    assert sheets.resolve_name(d, "before:open")[1] == 0


def test_resolve_name_refuses_an_unknown_shot_and_lists_the_real_ones():
    with pytest.raises(EngineError, match="open, mid, tail"):
        sheets.resolve_name(doc(), "shot:nope")


def test_resolve_name_reads_markers_and_clamps_past_the_end():
    d = doc(markers={"drop": 150, "beyond": 900})
    assert sheets.resolve_name(d, "marker:drop")[1] == 150
    assert sheets.resolve_name(d, "marker:beyond")[1] == 299


def test_resolve_name_refuses_an_unknown_marker():
    with pytest.raises(EngineError, match="no marker 'x'"):
        sheets.resolve_name(doc(), "marker:x")
    with pytest.raises(EngineError, match="none"):
        sheets.resolve_name(doc(markers={}), "marker:x")


@pytest.mark.parametrize("token,frame", [("2s", 60), ("1.5s", 45), ("0s", 0), ("100s", 299), ("-3s", 0)])
def test_resolve_name_turns_seconds_into_clamped_frames(token, frame):
    assert sheets.resolve_name(doc(), token)[1] == frame


@pytest.mark.parametrize("token,frame", [("42", 42), ("0", 0), ("-5", 0), ("100000", 299)])
def test_resolve_name_clamps_plain_frame_numbers(token, frame):
    assert sheets.resolve_name(doc(), token)[1] == frame


@pytest.mark.parametrize("token", ["banana", "xs", "", "1.5"])
def test_resolve_name_refuses_tokens_it_cannot_read(token):
    with pytest.raises(EngineError, match="frame name"):
        sheets.resolve_name(doc(), token)


def test_centre_defaults_to_the_middle_and_reads_seconds_or_names():
    d = doc()
    assert sheets.centre(d, None) == 150
    assert sheets.centre(d, 2) == 60
    assert sheets.centre(d, 99.0) == 299
    assert sheets.centre(d, "-1") == 0
    assert sheets.centre(d, "shot:open") == 70


def test_frames_for_refuses_an_unknown_mode():
    with pytest.raises(EngineError, match="mode is one of"):
        sheets.frames_for(doc(), "sideways")


def test_even_mode_picks_six_ordered_frames_inside_the_film():
    picks = sheets.frames_for(doc(), "even")
    assert [label for label, _ in picks] == [f"{i}/6" for i in range(1, 7)]
    frames = [f for _, f in picks]
    assert frames == sorted(frames)
    assert frames[0] == 25 and frames[-1] == 275
    assert sheets.frames_for(doc(), "phone") == picks


def test_even_mode_stays_in_range_for_a_tiny_film():
    frames = [f for _, f in sheets.frames_for(doc(frames=3), "even")]
    assert all(0 <= f <= 2 for f in frames)


def test_beats_mode_gives_one_settled_frame_per_shot():
    assert sheets.frames_for(doc(), "beats") == [("open", 70), ("mid", 170), ("tail", 202)]


def test_markers_mode_pairs_each_marker_with_a_later_frame_in_order():
    d = doc(markers={"b": 200, "a": 10, "dup": 10, "gone": 400, "last": 297})
    picks = sheets.frames_for(d, "markers")
    assert picks[0][1] == 10 and picks[1] == (f"{picks[0][0]}+6f", 16)
    assert ("b", 200) in picks and ("b+6f", 206) in picks
    assert ("last+6f", 299) in picks
    assert all(f < 300 for _, f in picks)
    assert len(picks) == 6


def test_markers_mode_refuses_a_document_without_usable_markers():
    with pytest.raises(EngineError, match="no markers"):
        sheets.frames_for(doc(markers={}), "markers")
    with pytest.raises(EngineError, match="no markers"):
        sheets.frames_for(doc(markers={"far": 500}), "markers")


def test_strip_mode_centres_on_the_given_time_with_relative_labels():
    picks = sheets.frames_for(doc(), "strip", at=5, count=4, step=2)
    assert picks == [("-4", 146), ("-2", 148), ("+0", 150), ("+2", 152)]


def test_strip_mode_slides_back_from_the_end_and_clamps_count_and_step():
    picks = sheets.frames_for(doc(), "strip", at="end", count=100, step=0)
    assert len(picks) == 24
    assert picks[-1][1] == 299
    assert [f for _, f in picks] == list(range(276, 300))
    assert len(sheets.frames_for(doc(), "strip", count=1)) == 2


def test_strip_mode_starts_at_zero_near_the_beginning():
    picks = sheets.frames_for(doc(), "strip", at="start", count=3, step=5)
    assert [f for _, f in picks] == [0, 5, 10]


def test_strip_mode_never_passes_the_last_frame_of_a_short_film():
    picks = sheets.frames_for(doc(frames=5), "strip", count=10)
    assert [f for _, f in picks] == [0, 1, 2, 3, 4]


def test_overview_mode_takes_two_frames_a_second():
    picks = sheets.frames_for(doc(), "overview")
    assert [f for _, f in picks][:3] == [0, 15, 30]
    assert picks[2][0] == "1.0s"
    assert len(picks) == 20


def test_overview_mode_caps_a_long_film_at_one_hundred_twenty_tiles():
    picks = sheets.frames_for(doc(frames=30 * 600), "overview")
    assert 0 < len(picks) <= sheets.OVERVIEW_MAX


def test_named_mode_needs_names_and_resolves_each():
    with pytest.raises(EngineError, match="named mode needs names"):
        sheets.frames_for(doc(), "named")
    assert sheets.frames_for(doc(), "named", names=["start", "cut:tail", "1s"]) == [("start", 0), ("cut:tail", 200), ("1s", 30)]
