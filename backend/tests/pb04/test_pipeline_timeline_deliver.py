import json
from pathlib import Path

import numpy as np
import pytest

from pb04_helpers import load


@pytest.fixture()
def dv():
    return load("pipeline/timeline/deliver.py", "pb04_timeline_deliver")


def bursty(windows, seed=3):
    rng = np.random.default_rng(seed)
    amp = rng.uniform(0.05, 1.0, windows)
    return (np.repeat(amp, 200) * rng.standard_normal(windows * 200)).astype(np.float32)


def shifted(sig, windows):
    pad = np.zeros(abs(windows) * 200, dtype=np.float32)
    return np.concatenate([pad, sig]) if windows >= 0 else sig[-windows * 200:]


def test_parse_check_mode_needs_no_positionals(dv):
    a = dv.parse(["--check", "film.mp4", "--fps", "24", "--frames", "100", "--max-mb", "12.5"])
    assert (a.check, a.fps, a.frames, a.max_mb) == ("film.mp4", 24, 100, 12.5)


def test_parse_encode_mode_defaults(dv):
    a = dv.parse(["frames", "out.mp4"])
    assert (a.frames_dir, a.out, a.crf, a.max_mb, a.audio, a.fps, a.frames, a.json) == ("frames", "out.mp4", 16, 30.0, None, None, None, False)


def test_parse_requires_frames_dir_and_output_or_check(dv):
    with pytest.raises(SystemExit) as e:
        dv.parse(["frames"])
    assert e.value.code == 2
    with pytest.raises(SystemExit):
        dv.parse([])


def test_manifest_reads_render_json_or_empty(dv, tmp_path):
    assert dv.manifest(tmp_path) == {}
    (tmp_path / "render.json").write_text(json.dumps({"frames": 9, "fps": 24}), encoding="utf-8")
    assert dv.manifest(tmp_path) == {"frames": 9, "fps": 24}


def test_run_returns_stdout_and_exits_with_tail_of_stderr_on_failure(dv):
    import sys
    assert dv.run([sys.executable, "-c", "print('hi')"]).strip() == "hi"
    with pytest.raises(SystemExit) as e:
        dv.run([sys.executable, "-c", "import sys; sys.stderr.write('boom'); sys.exit(3)"])
    assert "deliver:" in str(e.value) and "boom" in str(e.value)


def test_envelope_is_rms_per_200_sample_window_and_drops_the_remainder(dv):
    a = np.concatenate([np.full(200, 0.5), np.full(200, -2.0), np.full(150, 9.0)]).astype(np.float32)
    assert dv.envelope(a).tolist() == pytest.approx([0.5, 2.0])


def test_envelope_of_short_signal_is_empty(dv):
    assert len(dv.envelope(np.ones(199, dtype=np.float32))) == 0


def patch_pcm(dv, monkeypatch, film, bed):
    monkeypatch.setattr(dv, "pcm", lambda p: film if Path(p).name == "film.mp4" else bed)


def test_music_offset_zero_for_identical_audio(dv, monkeypatch):
    sig = bursty(80)
    patch_pcm(dv, monkeypatch, sig, sig)
    assert dv.music_offset_ms(Path("film.mp4"), Path("bed.wav")) == 0


def test_music_offset_positive_when_the_film_audio_is_late(dv, monkeypatch):
    sig = bursty(80)
    patch_pcm(dv, monkeypatch, shifted(sig, 2), sig)
    assert dv.music_offset_ms(Path("film.mp4"), Path("bed.wav")) == 100


def test_music_offset_negative_when_the_film_audio_is_early(dv, monkeypatch):
    sig = bursty(80)
    patch_pcm(dv, monkeypatch, shifted(sig, -3), sig)
    assert dv.music_offset_ms(Path("film.mp4"), Path("bed.wav")) == -150


def test_music_offset_is_zero_when_too_short_to_judge(dv, monkeypatch):
    short = bursty(20)
    patch_pcm(dv, monkeypatch, short, short)
    assert dv.music_offset_ms(Path("film.mp4"), Path("bed.wav")) == 0


def probe_json(frames=100, width=1920, height=1080, audio=None):
    streams = [{"codec_type": "video", "nb_read_frames": str(frames), "width": width, "height": height}]
    if audio is not None:
        streams.append({"codec_type": "audio", "duration": str(audio)})
    return json.dumps({"streams": streams})


def film_of(tmp_path, size):
    f = tmp_path / "film.mp4"
    f.write_bytes(b"x" * size)
    return f


def test_gate_passes_exact_silent_film(dv, tmp_path, monkeypatch):
    seen = []
    monkeypatch.setattr(dv, "run", lambda cmd: seen.append(cmd) or probe_json(100))
    rep = dv.gate(film_of(tmp_path, 1000), 100, 30, None, 30.0)
    assert rep["ok"] is True and rep["fails"] == []
    assert (rep["width"], rep["height"], rep["frames"], rep["expected"]) == (1920, 1080, 100, 100)
    assert "audio_s" not in rep
    assert seen[0][0] == "ffprobe" and str(tmp_path / "film.mp4") in seen[0]


def test_gate_uses_counted_frames_when_no_expectation_is_given(dv, tmp_path, monkeypatch):
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(77))
    rep = dv.gate(film_of(tmp_path, 10), None, 30, None, 30.0)
    assert rep["expected"] == 77 and rep["ok"]


def test_gate_fails_on_frame_count_mismatch(dv, tmp_path, monkeypatch):
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(99))
    rep = dv.gate(film_of(tmp_path, 10), 100, 30, None, 30.0)
    assert not rep["ok"] and rep["fails"] == ["99 frames, 100 expected"]


def test_gate_size_over_the_budget_fails_and_under_passes(dv, tmp_path, monkeypatch):
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(10))
    assert dv.gate(film_of(tmp_path, 1_500_000), 10, 30, None, 1.4)["fails"] == ["1.5 MB is over 1.4 MB"]
    assert dv.gate(film_of(tmp_path, 1_000_000), 10, 30, None, 1.0)["ok"] is False
    assert dv.gate(film_of(tmp_path, 900_000), 10, 30, None, 1.0)["ok"] is True


def test_gate_compares_raw_bytes_not_the_rounded_size(dv, tmp_path, monkeypatch):
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(10))
    rep = dv.gate(film_of(tmp_path, 999_999), 10, 30, None, 1.0)
    assert rep["ok"] is True and rep["size_mb"] == 1.0


def test_gate_audio_length_must_match_within_fifty_milliseconds(dv, tmp_path, monkeypatch):
    monkeypatch.setattr(dv, "music_offset_ms", lambda f, b: 0)
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(90, audio=3.04))
    assert dv.gate(film_of(tmp_path, 10), 90, 30, "bed.wav", 30.0)["ok"]
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(90, audio=3.06))
    rep = dv.gate(film_of(tmp_path, 10), 90, 30, "bed.wav", 30.0)
    assert not rep["ok"] and rep["fails"] == ["audio 3.06 s, 3.000 s expected"]


def test_gate_missing_audio_stream_fails_when_a_bed_is_expected(dv, tmp_path, monkeypatch):
    monkeypatch.setattr(dv, "music_offset_ms", lambda f, b: 0)
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(90))
    rep = dv.gate(film_of(tmp_path, 10), 90, 30, "bed.wav", 30.0)
    assert rep["audio_s"] is None
    assert rep["fails"] == ["audio None s, 3.000 s expected"]


def test_gate_reports_nonzero_music_offset_as_failure(dv, tmp_path, monkeypatch):
    monkeypatch.setattr(dv, "music_offset_ms", lambda f, b: -50)
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(90, audio=3.0))
    rep = dv.gate(film_of(tmp_path, 10), 90, 30, "bed.wav", 30.0)
    assert rep["music_offset_ms"] == -50
    assert rep["fails"] == ["music offset -50 ms"]


def test_gate_collects_every_failure(dv, tmp_path, monkeypatch):
    monkeypatch.setattr(dv, "music_offset_ms", lambda f, b: 50)
    monkeypatch.setattr(dv, "run", lambda cmd: probe_json(80, audio=9.0))
    rep = dv.gate(film_of(tmp_path, 2_000_000), 90, 30, "bed.wav", 1.0)
    assert len(rep["fails"]) == 4 and not rep["ok"]


class Recorder:
    def __init__(self, sizes, out):
        self.cmds, self.sizes, self.out = [], list(sizes), out

    def __call__(self, cmd):
        self.cmds.append(cmd)
        if "-pass" in cmd and cmd[cmd.index("-pass") + 1] == "1":
            log = self.out.parent / (self.out.with_suffix(".x264pass").name + "-0.log")
            log.write_bytes(b"stats")
            (self.out.parent / (self.out.with_suffix(".x264pass").name)).write_bytes(b"stats")
        if self.cmds[-1][-1] == str(self.out) and self.sizes:
            self.out.write_bytes(b"x" * self.sizes.pop(0))
        return ""


def test_encode_single_pass_when_under_budget(dv, tmp_path, monkeypatch):
    out = tmp_path / "film.mp4"
    rec = Recorder([1000], out)
    monkeypatch.setattr(dv, "run", rec)
    how = dv.encode(tmp_path, "f%05d.jpg", 90, 30, None, out, 18, 30.0)
    assert how == "crf 18"
    assert len(rec.cmds) == 1
    cmd = rec.cmds[0]
    assert cmd[cmd.index("-crf") + 1] == "18" and cmd[cmd.index("-frames:v") + 1] == "90"
    assert "-an" in cmd and "-map" not in cmd


def test_encode_with_bed_maps_audio_and_trims_to_video_length(dv, tmp_path, monkeypatch):
    out = tmp_path / "film.mp4"
    rec = Recorder([1000], out)
    monkeypatch.setattr(dv, "run", rec)
    dv.encode(tmp_path, "f%05d.jpg", 90, 30, "bed.wav", out, 16, 30.0)
    cmd = rec.cmds[0]
    assert cmd.count("-i") == 2 and "bed.wav" in cmd
    assert cmd[cmd.index("-map") + 1] == "0:v" and "1:a" in cmd
    assert cmd[cmd.index("-t") + 1] == "3.0000"
    assert cmd[cmd.index("-b:a") + 1] == "192k"


def test_encode_over_budget_runs_two_passes_at_the_bitrate_that_fits(dv, tmp_path, monkeypatch):
    out = tmp_path / "film.mp4"
    rec = Recorder([40_000_000, 20_000_000], out)
    monkeypatch.setattr(dv, "run", rec)
    how = dv.encode(tmp_path, "f%05d.jpg", 900, 30, None, out, 16, 30.5)
    assert how == "two-pass 7889 kb/s to fit 30.5 MB"
    passes = [c for c in rec.cmds if "-pass" in c]
    assert [c[c.index("-pass") + 1] for c in passes] == ["1", "2"]
    for c in passes:
        assert c[c.index("-b:v") + 1] == "7889k"
        assert c[c.index("-maxrate") + 1] == "15778k"
        assert c[c.index("-bufsize") + 1] == "31556k"
    assert passes[0][-2:] == ["null", "-"] or passes[0][-1] == "-"


def test_encode_two_pass_subtracts_the_audio_bitrate_from_the_budget(dv, tmp_path, monkeypatch):
    out = tmp_path / "film.mp4"
    rec = Recorder([40_000_000, 20_000_000], out)
    monkeypatch.setattr(dv, "run", rec)
    how = dv.encode(tmp_path, "f%05d.jpg", 900, 30, "bed.wav", out, 16, 30.5)
    assert how == "two-pass 7697 kb/s to fit 30.5 MB"


def test_encode_removes_pass_logs_afterwards(dv, tmp_path, monkeypatch):
    out = tmp_path / "film.mp4"
    monkeypatch.setattr(dv, "run", Recorder([40_000_000, 20_000_000], out))
    dv.encode(tmp_path, "f%05d.jpg", 900, 30, None, out, 16, 30.0)
    assert sorted(p.name for p in tmp_path.iterdir()) == ["film.mp4"]


def test_encode_removes_pass_logs_even_when_a_pass_fails(dv, tmp_path, monkeypatch):
    out = tmp_path / "film.mp4"
    rec = Recorder([40_000_000], out)

    def failing(cmd):
        if "-pass" in cmd and cmd[cmd.index("-pass") + 1] == "2":
            rec(cmd)
            raise SystemExit("deliver: ffmpeg failed")
        return rec(cmd)

    monkeypatch.setattr(dv, "run", failing)
    with pytest.raises(SystemExit):
        dv.encode(tmp_path, "f%05d.jpg", 900, 30, None, out, 16, 30.0)
    assert [p.name for p in tmp_path.iterdir() if "x264pass" in p.name] == []


def test_encode_refuses_budget_that_leaves_under_two_hundred_kbps(dv, tmp_path, monkeypatch):
    out = tmp_path / "film.mp4"
    monkeypatch.setattr(dv, "run", Recorder([3_000_000], out))
    with pytest.raises(SystemExit) as e:
        dv.encode(tmp_path, "f%05d.jpg", 900, 30, None, out, 16, 0.5)
    assert "leaves 129 kb/s of video for 30.0 s; raise --max-mb" in str(e.value)
    assert not out.exists()


def make_frames(folder, count, pattern="f%05d.jpg"):
    folder.mkdir(parents=True, exist_ok=True)
    for i in range(count):
        (folder / (pattern % i)).write_bytes(b"j")


@pytest.fixture()
def flow(dv, monkeypatch):
    monkeypatch.setattr(dv.shutil, "which", lambda name: "/bin/" + name)
    calls = {}

    def fake_encode(frames_dir, pattern, total, fps, bed, out, crf, max_mb):
        calls["encode"] = (pattern, total, fps, bed, crf, max_mb)
        return "crf 16"

    def fake_gate(film, total, fps, bed, max_mb):
        calls["gate"] = (str(film), total, fps)
        return {"film": str(film), "width": 640, "height": 360, "frames": total, "expected": total, "size_mb": 1.5,
                "max_mb": max_mb, "ok": calls.get("ok", True), "fails": [] if calls.get("ok", True) else ["too big"]}

    monkeypatch.setattr(dv, "encode", fake_encode)
    monkeypatch.setattr(dv, "gate", fake_gate)
    return calls


def test_main_without_ffmpeg_exits_with_install_hint(dv, monkeypatch):
    monkeypatch.setattr(dv.shutil, "which", lambda name: None)
    with pytest.raises(SystemExit) as e:
        dv.main(["frames", "out.mp4"])
    assert "needs ffmpeg and ffprobe" in str(e.value)


def test_main_rejects_missing_frames_folder(dv, flow, tmp_path):
    with pytest.raises(SystemExit) as e:
        dv.main([str(tmp_path / "nope"), str(tmp_path / "o.mp4")])
    assert "is not a folder of frames" in str(e.value)


def test_main_reads_fps_total_and_pattern_from_render_json(dv, flow, tmp_path, capsys):
    frames = tmp_path / "frames"
    make_frames(frames, 5, "g%05d.png")
    (frames / "render.json").write_text(json.dumps({"frames": 5, "fps": 24, "pattern": "g%05d.png"}), encoding="utf-8")
    assert dv.main([str(frames), str(tmp_path / "sub" / "o.mp4")]) == 0
    assert flow["encode"] == ("g%05d.png", 5, 24, None, 16, 30.0)
    assert (tmp_path / "sub").is_dir()
    assert "OK" in capsys.readouterr().out


def test_main_without_manifest_counts_frames_and_defaults_to_thirty_fps(dv, flow, tmp_path):
    frames = tmp_path / "frames"
    make_frames(frames, 4)
    assert dv.main([str(frames), str(tmp_path / "o.mp4")]) == 0
    assert flow["encode"][1:3] == (4, 30)


def test_main_refuses_when_frames_are_missing(dv, flow, tmp_path):
    frames = tmp_path / "frames"
    make_frames(frames, 3)
    with pytest.raises(SystemExit) as e:
        dv.main([str(frames), str(tmp_path / "o.mp4"), "--frames", "10"])
    assert "3 frames in" in str(e.value) and "10 expected" in str(e.value)
    assert "encode" not in flow


def test_main_command_line_overrides_manifest_values(dv, flow, tmp_path):
    frames = tmp_path / "frames"
    make_frames(frames, 6)
    (frames / "render.json").write_text(json.dumps({"frames": 99, "fps": 24}), encoding="utf-8")
    dv.main([str(frames), str(tmp_path / "o.mp4"), "--frames", "6", "--fps", "60", "--crf", "20", "--max-mb", "5", "--audio", "bed.wav"])
    assert flow["encode"] == ("f%05d.jpg", 6, 60, "bed.wav", 20, 5.0)


def test_main_returns_one_and_names_failures_when_the_gate_fails(dv, flow, tmp_path, capsys):
    flow["ok"] = False
    frames = tmp_path / "frames"
    make_frames(frames, 3)
    assert dv.main([str(frames), str(tmp_path / "o.mp4")]) == 1
    assert "CHECK: too big" in capsys.readouterr().out


def test_main_check_mode_gates_without_encoding(dv, flow, tmp_path, capsys):
    assert dv.main(["--check", str(tmp_path / "film.mp4"), "--frames", "12", "--fps", "25"]) == 0
    assert "encode" not in flow
    assert flow["gate"][1:] == (12, 25)
    assert "film.mp4  640x360  frames 12/12" in capsys.readouterr().out


def test_main_json_output_is_the_report(dv, flow, tmp_path, capsys):
    frames = tmp_path / "frames"
    make_frames(frames, 2)
    assert dv.main([str(frames), str(tmp_path / "o.mp4"), "--json"]) == 0
    rep = json.loads(capsys.readouterr().out)
    assert rep["ok"] is True and rep["encode"] == "crf 16" and rep["frames"] == 2
