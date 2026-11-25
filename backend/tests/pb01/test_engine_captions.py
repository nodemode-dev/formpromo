import pytest

from app.engine import EngineError, captions


def vtt_text(*cues):
    blocks = [f"{a} --> {b}\n{t}" for a, b, t in cues]
    return "WEBVTT\n\n" + "\n\n".join(blocks) + "\n"


def test_seconds_reads_minutes_hours_and_both_decimal_marks():
    assert captions.seconds("00:01.500") == pytest.approx(1.5)
    assert captions.seconds("01:02:03,004") == pytest.approx(3723.004)
    assert captions.seconds("  00:02.5 ") == pytest.approx(2.5)


@pytest.mark.parametrize("bad", ["", "1.5", "00:01", "aa:bb.ccc", "00:01.5000"])
def test_seconds_refuses_text_that_is_not_a_time(bad):
    with pytest.raises(EngineError):
        captions.seconds(bad)


def test_parse_reads_cues_sorted_with_estimated_words():
    text = vtt_text(("00:03.000", "00:04.000", "later"), ("00:00.000", "00:02.000", "hello big world"))
    cues = captions.parse(text)
    assert [c["text"] for c in cues] == ["hello big world", "later"]
    first = cues[0]
    assert first["estimated"] is True
    assert first["words"][0]["t0"] == pytest.approx(0.0)
    assert first["words"][-1]["t1"] == pytest.approx(2.0)
    for a, b in zip(first["words"], first["words"][1:]):
        assert a["t1"] == pytest.approx(b["t0"])
    lengths = [w["t1"] - w["t0"] for w in first["words"]]
    assert lengths[1] < lengths[0]
    assert lengths[0] == pytest.approx(lengths[2])


def test_parse_handles_srt_numbering_bom_and_windows_line_ends():
    text = "\ufeff1\r\n00:00:01,000 --> 00:00:02,000\r\nOne\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\n<i>Two</i>\r\n"
    cues = captions.parse(text)
    assert [c["text"] for c in cues] == ["One", "Two"]
    assert cues[1]["start"] == pytest.approx(3.0)


def test_parse_uses_inline_word_stamps_when_present():
    text = vtt_text(("00:00.000", "00:03.000", "a <00:01.000>b <00:02.000>c"))
    cue = captions.parse(text)[0]
    assert cue["estimated"] is False
    assert [(w["w"], round(w["t0"], 3), round(w["t1"], 3)) for w in cue["words"]] == [("a", 0.0, 1.0), ("b", 1.0, 2.0), ("c", 2.0, 3.0)]


def test_parse_skips_cues_with_only_tags():
    text = vtt_text(("00:00.000", "00:01.000", "<b></b>"), ("00:01.000", "00:02.000", "kept"))
    assert [c["text"] for c in captions.parse(text)] == ["kept"]


def test_parse_refuses_a_cue_that_ends_before_it_starts():
    with pytest.raises(EngineError):
        captions.parse(vtt_text(("00:05.000", "00:04.000", "back")))


def test_parse_refuses_text_without_cues():
    with pytest.raises(EngineError):
        captions.parse("WEBVTT\n\nno times here\n")


def test_pages_split_long_cues_into_short_pages_in_order():
    cue = captions.parse(vtt_text(("00:00.000", "00:06.000", "one two three four five six seven eight nine")))
    out = captions.pages(cue, 30)
    assert all(1 <= len(p["words"]) <= captions.MAX_WORDS for p in out)
    assert [w["w"] for p in out for w in p["words"]] == "one two three four five six seven eight nine".split()
    assert all(a["t0"] <= b["t0"] for a, b in zip(out, out[1:]))
    assert all(p["t1"] <= q["t0"] + 1e-9 for p, q in zip(out, out[1:]))


def test_pages_prefer_cuts_at_punctuation():
    cue = captions.parse(vtt_text(("00:00.000", "00:08.000", "one two three, four five six")))
    out = captions.pages(cue, 30)
    assert [[w["w"] for w in p["words"]] for p in out] == [["one", "two", "three,"], ["four", "five", "six"]]


def test_pages_lengthen_a_short_page_to_the_minimum():
    cue = captions.parse(vtt_text(("00:00.000", "00:00.200", "blink")))
    out = captions.pages(cue, 30)
    assert out[0]["t1"] - out[0]["t0"] == pytest.approx(captions.MIN_PAGE)


def test_pages_apply_offset_and_drop_words_before_zero_or_after_limit():
    cues = captions.parse(vtt_text(("00:00.000", "00:01.000", "early"), ("00:02.000", "00:03.000", "middle"), ("00:10.000", "00:11.000", "late")))
    out = captions.pages(cues, 25, offset=-1.5, limit=5.0)
    assert [p["words"][0]["w"] for p in out] == ["middle"]
    assert out[0]["t0"] == pytest.approx(0.5)
    assert all(p["t1"] <= 5.0 for p in out)


def test_pages_clamp_the_last_page_to_the_limit():
    cues = captions.parse(vtt_text(("00:00.000", "00:00.300", "tail")))
    out = captions.pages(cues, 30, limit=0.5)
    assert out[0]["t1"] == pytest.approx(0.5)


def test_pages_close_a_flicker_gap_between_pages():
    cues = captions.parse(vtt_text(("00:00.000", "00:01.000", "first"), ("00:01.050", "00:02.000", "second")))
    out = captions.pages(cues, 30)
    assert out[0]["t1"] == pytest.approx(out[1]["t0"])


def test_build_reads_a_file_and_reports_estimation(tmp_path):
    src = tmp_path / "t.vtt"
    src.write_text(vtt_text(("00:00.000", "00:01.000", "hi there")), encoding="utf-8")
    made = captions.build(src, 30, 60)
    assert made["estimated"] is True
    assert [w["w"] for w in made["pages"][0]["words"]] == ["hi", "there"]


def test_findings_empty_without_captions():
    assert captions.findings({"fps": 30}) == []
    assert captions.findings({"fps": 30, "captions": None}) == []


def page(t0, t1, words):
    return {"t0": t0, "t1": t1, "words": [{"w": w, "t0": t0, "t1": t1} for w in words]}


def test_findings_flag_short_fast_early_and_flickering_pages():
    doc = {"fps": 30, "captions": {"pages": [
        page(0.0, 0.3, ["hi"]),
        page(0.4, 1.4, ["supercalifragilistic", "expialidocious"]),
        {"t0": 2.0, "t1": 3.0, "words": [{"w": "ok", "t0": 1.5, "t1": 2.0}]},
        page(5.0, 6.0, ["calm"]),
    ]}}
    codes = [(f[0], f[4]) for f in captions.findings(doc)]
    assert ("caption-length", 0.0) in codes
    assert ("caption-gap", 0.3) in codes
    assert ("caption-rate", 0.4) in codes
    assert ("caption-sync", 2.0) in codes
    assert not any(at == 5.0 for _, at in codes)


def test_findings_quiet_for_a_well_timed_page():
    doc = {"fps": 30, "captions": {"pages": [page(0.0, 1.0, ["fine", "words"]), page(2.0, 3.0, ["more"])]}}
    assert captions.findings(doc) == []


@pytest.mark.parametrize("t,want", [(0, "00:00:00,000"), (1.2345, "00:00:01,234"), (3661.5, "01:01:01,500"), (59.9996, "00:01:00,000")])
def test_srt_time_formats_hours_minutes_seconds_millis(t, want):
    assert captions.srt_time(t) == want


def test_vtt_time_uses_a_dot():
    assert captions.vtt_time(61.25) == "00:01:01.250"


def test_sidecar_cues_shift_clip_and_drop_out_of_range():
    cues = [{"start": 0.0, "end": 1.0, "text": "a"}, {"start": 1.0, "end": 3.0, "text": "b"}, {"start": 5.0, "end": 6.0, "text": "c"}]
    out = captions.sidecar_cues(cues, -0.5, 4.0)
    assert out == [{"start": 0.0, "end": 0.5, "text": "a"}, {"start": 0.5, "end": 2.5, "text": "b"}]
    assert captions.sidecar_cues(cues, 0.0, 2.0)[-1] == {"start": 1.0, "end": 2.0, "text": "b"}


def test_srt_and_vtt_round_trip_through_parse():
    cues = [{"start": 0.5, "end": 1.25, "text": "first line"}, {"start": 2.0, "end": 3.0, "text": "second"}]
    for render in (captions.srt, captions.vtt):
        back = captions.parse(render(cues))
        assert [(c["start"], c["end"], c["text"]) for c in back] == [(0.5, 1.25, "first line"), (2.0, 3.0, "second")]
    assert captions.srt(cues).startswith("1\n00:00:00,500 --> ")
    assert captions.vtt(cues).startswith("WEBVTT\n\n")


def test_write_beside_writes_srt_and_vtt_clipped_to_the_film(tmp_path):
    src = tmp_path / "words.vtt"
    src.write_text(vtt_text(("00:00.000", "00:01.000", "in"), ("00:09.000", "00:10.000", "out")), encoding="utf-8")
    film = tmp_path / "film.mp4"
    made = captions.write_beside(film, {"frames": 60, "fps": 30}, src)
    assert [p.name for p in made] == ["film.srt", "film.vtt"]
    srt_cues = captions.parse(made[0].read_text(encoding="utf-8"))
    assert [c["text"] for c in srt_cues] == ["in"]
