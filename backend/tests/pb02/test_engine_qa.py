import numpy as np
import pytest

from app.engine import EngineError, qa


def box(name: bytes, payload: bytes = b"") -> bytes:
    return (8 + len(payload)).to_bytes(4, "big") + name + payload


def mp4(tmp_path, order=(b"ftyp", b"moov", b"mdat")):
    path = tmp_path / "film.mp4"
    path.write_bytes(b"".join(box(n, b"\0" * 8) for n in order))
    return path


def video(**over):
    v = {"codec_type": "video", "codec_name": "h264", "pix_fmt": "yuv420p", "color_range": "tv", "color_primaries": "bt709", "color_transfer": "bt709",
         "color_space": "bt709", "avg_frame_rate": "30/1", "width": 1920, "height": 1080, "nb_frames": "300"}
    v.update(over)
    return v


def audio(default=1):
    return {"codec_type": "audio", "disposition": {"default": default}}


def info(*streams):
    return {"streams": list(streams), "format": {"duration": "10.0"}}


def status(rep, cid):
    return next(r["status"] for r in rep["checks"] if r["id"] == cid)


def test_atoms_reads_top_level_box_names_in_order(tmp_path):
    assert qa._atoms(mp4(tmp_path)) == ["ftyp", "moov", "mdat"]


def test_atoms_stops_on_a_broken_box_size(tmp_path):
    path = tmp_path / "bad.mp4"
    path.write_bytes(box(b"ftyp") + (3).to_bytes(4, "big") + b"moov" + b"\0" * 20)
    assert qa._atoms(path) == ["ftyp", "moov"]


def test_compliance_passes_a_well_formed_export(tmp_path):
    rep = qa.compliance(mp4(tmp_path), info(video(), audio()), {"width": 1920, "height": 1080, "frames": 300})
    assert rep["ok"] is True
    assert all(r["status"] == "pass" for r in rep["checks"])
    assert rep["video"]["fps"] == 30.0 and rep["video"]["frames"] == 300 and rep["video"]["audio_streams"] == 1


def test_compliance_without_video_fails_at_once(tmp_path):
    rep = qa.compliance(mp4(tmp_path), info(audio()))
    assert rep == {"checks": [{"id": "video", "status": "fail", "value": None, "expected": "a video stream"}], "ok": False}


def test_compliance_flags_codec_pixel_format_and_tags(tmp_path):
    rep = qa.compliance(mp4(tmp_path), info(video(codec_name="hevc", pix_fmt="yuv444p", color_space="bt2020nc"), audio()))
    assert rep["ok"] is False
    assert [status(rep, c) for c in ("codec", "pixel-format", "bt709-tags")] == ["fail", "fail", "fail"]


def test_untagged_colour_range_only_warns_and_full_range_fails(tmp_path):
    assert status(qa.compliance(mp4(tmp_path), info(video(color_range=None), audio())), "colour-range") == "warn"
    assert status(qa.compliance(mp4(tmp_path), info(video(color_range="pc"), audio())), "colour-range") == "fail"


def test_moov_after_mdat_is_not_faststart(tmp_path):
    rep = qa.compliance(mp4(tmp_path, (b"ftyp", b"mdat", b"moov")), info(video(), audio()))
    assert status(rep, "faststart") == "fail"


def test_audio_rules_for_default_and_muted_layers(tmp_path):
    rep = qa.compliance(mp4(tmp_path), info(video(), audio(0), audio(1)))
    assert status(rep, "default-audio") == "fail"
    assert status(rep, "muted-layer-1") == "fail"
    rep = qa.compliance(mp4(tmp_path), info(video()))
    assert status(rep, "audio-track") == "fail"


def test_odd_frame_rate_warns_without_failing(tmp_path):
    rep = qa.compliance(mp4(tmp_path), info(video(avg_frame_rate="30000/1001"), audio()))
    assert status(rep, "frame-rate") == "warn"
    assert rep["ok"] is True


def test_size_and_frame_count_are_held_to_the_document(tmp_path):
    rep = qa.compliance(mp4(tmp_path), info(video(width=1280, height=720, nb_frames="299"), audio()), {"width": 1920, "height": 1080, "frames": 300})
    assert status(rep, "size") == "fail" and status(rep, "frame-count") == "fail"


def measured(monkeypatch, stereo, mono=None):
    monkeypatch.setattr(qa, "_ebur", lambda path, index, fold: (mono if fold else stereo))


def test_mix_without_audio_fails(tmp_path):
    assert qa.mix(tmp_path / "x.mp4", info(video()), "social")["status"] == "fail"


@pytest.mark.parametrize("lufs, peak, expected", [(-14.0, -2.0, "pass"), (-16.0, -2.0, "warn"), (-9.0, -2.0, "fail"), (-14.0, -0.5, "warn"), (-14.0, 0.2, "fail")])
def test_mix_grades_loudness_and_true_peak(monkeypatch, tmp_path, lufs, peak, expected):
    measured(monkeypatch, {"lufs": lufs, "lra": 5.0, "true_peak": peak})
    assert qa.mix(tmp_path / "x.mp4", info(video(), audio()), "social")["status"] == expected


def test_mix_uses_the_named_target(monkeypatch, tmp_path):
    measured(monkeypatch, {"lufs": -16.0, "lra": 5.0, "true_peak": -2.0})
    assert qa.mix(tmp_path / "x.mp4", info(video(), audio()), "web")["status"] == "pass"


def test_mix_warns_when_mono_fold_cancels(monkeypatch, tmp_path):
    measured(monkeypatch, {"lufs": -14.0, "lra": 5.0, "true_peak": -2.0}, {"lufs": -18.0, "lra": 5.0, "true_peak": -3.0})
    rep = qa.mix(tmp_path / "x.mp4", info(video(), audio()), "social")
    assert rep["status"] == "warn" and rep["mono_fold_loss_lu"] == -4.0


def test_mix_of_silent_audio_warns(monkeypatch, tmp_path):
    measured(monkeypatch, {"lufs": None, "lra": None, "true_peak": None})
    assert qa.mix(tmp_path / "x.mp4", info(video(), audio()), "social")["status"] == "warn"


def texture(h=16, w=64):
    y, x = np.mgrid[0:h, 0:w]
    return (40 + (x * 3 + y * 2) % 60).astype(np.float32)


def stack(frames):
    return np.clip(np.array(frames), 0, 255).astype(np.uint8)


def drifting(n=30):
    base = texture()
    return [base + i for i in range(n)]


def test_scan_finds_a_one_frame_pop():
    frames = drifting()
    frames[12] = frames[12] + 60
    rep = qa.scan(stack(frames), 30.0, None)
    assert [p["frame"] for p in rep["pops"]] == [12]
    assert rep["pops"][0]["severity"] == "critical"
    assert rep["seams_known"] is False


def test_scan_sets_aside_pops_inside_listed_seams():
    frames = drifting()
    frames[12] = frames[12] + 60
    seams = {"seams": [{"kind": "hard", "at": 12, "lo": 12, "hi": 12}]}
    rep = qa.scan(stack(frames), 30.0, seams)
    assert rep["pops"] == []
    assert [p["frame"] for p in rep["pops_expected"]] == [12]
    assert rep["expected_seams"][0]["from"] == 11 and rep["expected_seams"][0]["to"] == 13


def test_scan_jump_is_medium_without_stage_and_high_with_one():
    frames = drifting()
    frames[15:] = [f + 40 for f in frames[15:]]
    unknown = qa.scan(stack(frames), 30.0, None)
    known = qa.scan(stack(frames), 30.0, {"seams": []})
    assert [(j["frame"], j["severity"]) for j in unknown["jumps"]] == [(15, "medium")]
    assert [(j["frame"], j["severity"]) for j in known["jumps"]] == [(15, "high")]


def test_scan_reports_frozen_stretches_by_length():
    base = texture()
    frames = drifting(10) + [base + 100] * 45 + [base + 100 + i for i in range(1, 11)]
    rep = qa.scan(stack(frames), 30.0, None)
    assert len(rep["frozen"]) == 1
    assert rep["frozen"][0]["severity"] == "medium"
    frames = drifting(10) + [base + 100] * 90 + [base + 100 + i for i in range(1, 11)]
    assert qa.scan(stack(frames), 30.0, None)["frozen"][0]["severity"] == "high"


def test_scan_finds_blank_run_inside_the_film():
    frames = drifting(12) + [np.full((16, 64), 20.0)] * 5 + drifting(12)
    rep = qa.scan(stack(frames), 30.0, None)
    assert [(b["from"], b["to"]) for b in rep["blank"]] == [(12, 16)]


def test_scan_reads_the_ending_state():
    assert qa.scan(stack(drifting() + [drifting()[-1]] * 3), 30.0, None)["ending"]["state"] == "held"
    assert qa.scan(stack(drifting()[:-1] + [drifting()[-1] + 30]), 30.0, None)["ending"]["state"] == "moving"
    assert qa.scan(stack(drifting() + [np.full((16, 64), 0.0)]), 30.0, None)["ending"]["state"] == "empty"


def rolling(n, period):
    x = np.arange(64)
    row = 128 + 80 * np.sin(2 * np.pi * x / period)
    base = np.tile(row, (16, 1))
    return stack([np.roll(base, i, axis=1) for i in range(n)])


def test_loop_with_whole_cycles_passes():
    rep = qa.loop_metrics(rolling(48, 16), 30.0)
    assert rep["status"] == "pass"
    assert rep["period"]["frames"] == 16 and rep["period"]["whole"] is True


def test_loop_ending_mid_cycle_fails():
    rep = qa.loop_metrics(rolling(40, 16), 30.0)
    assert rep["status"] == "fail"
    assert rep["period"]["whole"] is False


def test_loop_with_a_jump_at_the_seam_fails():
    rep = qa.loop_metrics(stack(drifting(30)), 30.0)
    assert rep["status"] == "fail"
    assert rep["seam"] > rep["motion_in"]


def test_loop_where_nothing_moves_fails():
    rep = qa.loop_metrics(stack([texture()] * 20), 30.0)
    assert rep["status"] == "fail"
    assert rep["excursion"] == 0.0


def test_check_film_refuses_missing_file_and_unknown_target(tmp_path):
    with pytest.raises(EngineError, match="no such file"):
        qa.check_film(tmp_path / "none.mp4")
    with pytest.raises(EngineError, match="target is one of"):
        qa.check_film(mp4(tmp_path), target="cinema")


def test_stage_seams_without_a_stage_is_none(tmp_path):
    assert qa.stage_seams(None) is None
    assert qa.stage_seams(tmp_path) is None
