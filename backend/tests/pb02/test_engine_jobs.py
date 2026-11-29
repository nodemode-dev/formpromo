import time
import types

import pytest

from app.engine import EngineError, jobs


class FakePool:
    def __init__(self):
        self.calls = []

    def submit(self, fn, *args):
        self.calls.append((fn, args))

    def drain(self):
        while self.calls:
            fn, args = self.calls.pop(0)
            fn(*args)


class FakeProc:
    pid = 999999


@pytest.fixture
def pool(monkeypatch):
    fake = FakePool()
    events = []
    monkeypatch.setattr(jobs, "_pool", fake)
    monkeypatch.setattr(jobs, "_jobs", {})
    monkeypatch.setattr(jobs, "RUNNERS", {})
    monkeypatch.setattr(jobs, "notify", events.append)
    monkeypatch.setattr(jobs, "stop", lambda proc: events.append({"type": "stopped", "pid": proc.pid}))
    fake.events = events
    return fake


def test_submit_unknown_kind_is_refused(pool):
    with pytest.raises(EngineError, match="no kind of job"):
        jobs.submit("nope", {})


def test_job_runs_to_done_with_result(pool):
    jobs.RUNNERS["work"] = lambda params, job: {"file": "/tmp/x.mp4", "n": params["n"]}
    job = jobs.submit("work", {"n": 3})
    assert job.state == "queued"
    pool.drain()
    assert job.state == "done"
    assert job.progress == 1.0
    assert job.result == {"file": "/tmp/x.mp4", "n": 3}
    assert job.started is not None and job.ended is not None
    assert {"type": "outputs"} in pool.events


def test_engine_error_marks_job_error_with_message(pool):
    def fail(params, job):
        raise EngineError("bad input")
    jobs.RUNNERS["work"] = fail
    job = jobs.submit("work", {})
    pool.drain()
    assert (job.state, job.error) == ("error", "bad input")


def test_unexpected_exception_names_its_type(pool):
    def fail(params, job):
        raise KeyError("k")
    jobs.RUNNERS["work"] = fail
    job = jobs.submit("work", {})
    pool.drain()
    assert job.state == "error"
    assert job.error.startswith("KeyError")


def test_exclusive_kind_refuses_second_while_first_waits(pool):
    jobs.RUNNERS["formcut"] = lambda p, j: None
    jobs.submit("formcut", {})
    with pytest.raises(jobs.Busy):
        jobs.submit("formcut", {})
    pool.drain()
    jobs.submit("formcut", {})


def test_non_exclusive_kind_allows_parallel_jobs(pool):
    jobs.RUNNERS["film"] = lambda p, j: None
    a, b = jobs.submit("film", {}), jobs.submit("film", {})
    assert a.id != b.id
    assert jobs.running("film")


def test_cancel_queued_job_never_runs(pool):
    ran = []
    jobs.RUNNERS["work"] = lambda p, j: ran.append(1)
    job = jobs.submit("work", {})
    jobs.cancel(job.id)
    assert job.state == "cancelled"
    assert job.ended is not None
    pool.drain()
    assert ran == []
    assert job.state == "cancelled"


def test_cancel_during_run_discards_result(pool):
    def runner(params, job):
        jobs.cancel(job.id)
        return {"file": "x"}
    jobs.RUNNERS["work"] = runner
    job = jobs.submit("work", {})
    pool.drain()
    assert (job.state, job.result) == ("cancelled", None)


def test_check_raises_cancelled_and_job_ends_cancelled(pool):
    def runner(params, job):
        job.cancel_requested = True
        job.check()
    jobs.RUNNERS["work"] = runner
    job = jobs.submit("work", {})
    pool.drain()
    assert job.state == "cancelled"
    assert job.error is None


def test_error_after_cancel_reads_as_cancelled(pool):
    def runner(params, job):
        job.cancel_requested = True
        raise EngineError("killed")
    jobs.RUNNERS["work"] = runner
    job = jobs.submit("work", {})
    pool.drain()
    assert (job.state, job.error) == ("cancelled", None)


def test_register_after_cancel_stops_process(pool):
    job = jobs.Job("work", {})
    job.cancel_requested = True
    job.register(FakeProc())
    assert {"type": "stopped", "pid": FakeProc.pid} in pool.events


def test_cancel_running_job_stops_its_process(pool):
    jobs.RUNNERS["work"] = lambda p, j: None
    job = jobs.submit("work", {})
    job.state = "running"
    job.proc = FakeProc()
    jobs.cancel(job.id)
    assert job.cancel_requested
    assert job.state == "running"
    assert {"type": "stopped", "pid": FakeProc.pid} in pool.events


def test_get_unknown_job_is_refused(pool):
    with pytest.raises(EngineError, match="no job"):
        jobs.get("j0-0")


def test_update_clamps_progress_and_keeps_message(pool):
    job = jobs.Job("work", {})
    job.update(1.7, "nearly")
    assert (job.progress, job.message) == (1.0, "nearly")
    job.update(-3)
    assert (job.progress, job.message) == (0.0, "nearly")


def test_counting_reports_fraction_and_handles_zero_total(pool):
    job = jobs.Job("work", {})
    job.counting(1, 4)
    assert (job.progress, job.message) == (0.25, "1 of 4")
    job.progress = None
    job.counting(0, 0)
    assert (job.progress, job.message) == (None, "0 of 0")


def test_describe_hides_document_and_flags_draft(pool):
    job = jobs.Job("work", {"document": {"big": 1}, "cut": "short"})
    d = job.describe()
    assert d["params"] == {"cut": "short"}
    assert d["draft"] is True
    assert jobs.Job("work", {}).describe()["draft"] is False


def test_listing_is_newest_first(pool):
    jobs.RUNNERS["work"] = lambda p, j: None
    a = jobs.submit("work", {})
    b = jobs.submit("work", {})
    a.queued, b.queued = 10.0, 20.0
    assert [r["id"] for r in jobs.listing()] == [b.id, a.id]


def test_last_picks_latest_finished_of_kinds_and_its_file(pool):
    jobs.RUNNERS["film"] = lambda p, j: {"file": p["f"]}
    jobs.RUNNERS["sheet"] = lambda p, j: {"sheet": "s.png"}
    assert jobs.last(("film",)) is None
    a = jobs.submit("film", {"f": "a.mp4"})
    b = jobs.submit("film", {"f": "b.mp4"})
    c = jobs.submit("sheet", {})
    pool.drain()
    a.ended, b.ended, c.ended = 30.0, 20.0, 40.0
    found = jobs.last(("film",))
    assert (found["job"], found["file"], found["state"]) == (a.id, "a.mp4", "done")
    assert jobs.file_of(c) == "s.png"


def test_finished_jobs_beyond_kept_are_pruned(pool, monkeypatch):
    monkeypatch.setattr(jobs, "KEPT", 2)
    jobs.RUNNERS["work"] = lambda p, j: None
    made = []
    for _ in range(4):
        made.append(jobs.submit("work", {}))
        pool.drain()
    jobs.submit("work", {})
    remaining = set(jobs._jobs)
    assert made[0].id not in remaining and made[1].id not in remaining
    assert made[2].id in remaining and made[3].id in remaining


def test_shutdown_requests_cancel_of_every_job(pool):
    jobs.RUNNERS["work"] = lambda p, j: None
    a, b = jobs.submit("work", {}), jobs.submit("work", {})
    jobs.shutdown()
    assert a.cancel_requested and b.cancel_requested


def test_emit_throttles_unforced_updates(pool, monkeypatch):
    clock = iter([100.0, 100.1, 100.5])
    monkeypatch.setattr(jobs, "time", types.SimpleNamespace(monotonic=lambda: next(clock), time=time.time))
    job = jobs.Job("work", {})
    job.update(0.1)
    job.update(0.2)
    job.update(0.3)
    sent = [e for e in pool.events if e.get("type") == "job"]
    assert [e["job"]["progress"] for e in sent] == [0.1, 0.3]


def test_shutdown_stops_a_tracked_render_that_no_job_owns(pool, monkeypatch):
    monkeypatch.setattr(jobs, "_children", set())
    proc = FakeProc()
    jobs.track(proc)
    jobs.shutdown()
    assert {"type": "stopped", "pid": FakeProc.pid} in pool.events


def test_an_untracked_render_is_left_alone_at_shutdown(pool, monkeypatch):
    monkeypatch.setattr(jobs, "_children", set())
    proc = FakeProc()
    jobs.track(proc)
    jobs.untrack(proc)
    jobs.shutdown()
    assert pool.events == []


def test_film_run_tracks_its_process_until_it_ends(monkeypatch):
    import io
    from app.engine.outputs import film
    monkeypatch.setattr(jobs, "_children", set())

    class Render:
        pid = 4242

        def __init__(self, *a, **k):
            self.stdout, self.stderr = io.StringIO('{"ok": 1}\n'), io.StringIO("frame 1/2\n")

        def wait(self):
            return 0

    monkeypatch.setattr(film.subprocess, "Popen", Render)
    seen = []
    code, report, _ = film.run(["render"], register=lambda p: seen.append(set(jobs._children)))
    assert code == 0 and report == {"ok": 1}
    assert len(seen[0]) == 1 and jobs._children == set()
