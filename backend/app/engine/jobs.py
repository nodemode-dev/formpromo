import asyncio
import itertools
import os
import signal
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Callable

from ..agent.consent import log_masked
from . import EngineError

EXCLUSIVE = {"formcut", "formvfx", "encode", "contact-sheet", "posters"}
KEPT = 200
THROTTLE = 0.25
RUNNERS: dict[str, Callable] = {}
_jobs: dict[str, "Job"] = {}
_children: set = set()
_lock = threading.Lock()
_pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="formpromo-job")
_ids = itertools.count(1)
_loop: asyncio.AbstractEventLoop | None = None
_broadcast: Callable | None = None


def stop(proc) -> None:
    try:
        if os.name == "nt":
            proc.terminate()
        else:
            os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
    except (OSError, ProcessLookupError):
        pass


class Busy(EngineError):
    pass


class Cancelled(EngineError):
    pass


class Job:
    def __init__(self, kind: str, params: dict):
        self.id = f"j{next(_ids)}-{int(time.time())}"
        self.kind, self.params = kind, params
        self.state, self.progress, self.message = "queued", None, ""
        self.started = self.ended = None
        self.queued = round(time.time(), 3)
        self.result = None
        self.error = None
        self.cancel_requested = False
        self.proc = None
        self._sent = 0.0

    def describe(self) -> dict:
        return {"id": self.id, "kind": self.kind, "params": log_masked({k: v for k, v in self.params.items() if k != "document"}), "draft": "document" in self.params,
                "state": self.state, "progress": self.progress, "message": self.message,
                "queued": self.queued, "started": self.started, "ended": self.ended, "result": self.result, "error": self.error,
                "cancel_requested": self.cancel_requested}

    def update(self, progress: float | None = None, message: str | None = None) -> None:
        if progress is not None:
            self.progress = round(max(0.0, min(1.0, progress)), 4)
        if message is not None:
            self.message = message
        _emit(self, False)

    def counting(self, done: int, total: int) -> None:
        self.update(done / total if total else None, f"{done} of {total}")

    def register(self, proc) -> None:
        self.proc = proc
        if self.cancel_requested:
            stop(proc)

    def check(self) -> None:
        if self.cancel_requested:
            raise Cancelled("cancelled")


def bind(loop: asyncio.AbstractEventLoop, broadcast: Callable) -> None:
    global _loop, _broadcast
    _loop, _broadcast = loop, broadcast


def notify(event: dict) -> None:
    if _broadcast is not None and _loop is not None and not _loop.is_closed():
        asyncio.run_coroutine_threadsafe(_broadcast(event), _loop)


def _emit(job: Job, force: bool) -> None:
    now = time.monotonic()
    if not force and now - job._sent < THROTTLE:
        return
    job._sent = now
    notify({"type": "job", "job": job.describe()})


def _run(job: Job, runner: Callable) -> None:
    if job.cancel_requested:
        return
    job.state, job.started = "running", round(time.time(), 3)
    _emit(job, True)
    try:
        result = runner(job.params, job)
        job.state, job.result, job.progress = "done", result, 1.0
        if job.cancel_requested:
            job.state, job.result = "cancelled", None
    except Cancelled:
        job.state = "cancelled"
    except EngineError as e:
        job.state, job.error = ("cancelled", None) if job.cancel_requested else ("error", str(e))
    except Exception as e:
        job.state, job.error = ("cancelled", None) if job.cancel_requested else ("error", f"{type(e).__name__}: {e}")
    job.ended = round(time.time(), 3)
    job.proc = None
    _emit(job, True)
    notify({"type": "outputs"})


def submit(kind: str, params: dict) -> Job:
    if kind not in RUNNERS:
        raise EngineError(f"no kind of job called {kind!r}; one of {', '.join(sorted(RUNNERS))}")
    with _lock:
        if kind in EXCLUSIVE and any(j.kind == kind and j.state in ("queued", "running") for j in _jobs.values()):
            raise Busy(f"a {kind} job is already running; wait for it or cancel it")
        job = Job(kind, params)
        _jobs[job.id] = job
        for old in [j.id for j in _jobs.values() if j.state in ("done", "error", "cancelled")][:-KEPT]:
            _jobs.pop(old, None)
    _emit(job, True)
    _pool.submit(_run, job, RUNNERS[kind])
    return job


def get(job_id: str) -> Job:
    job = _jobs.get(job_id)
    if job is None:
        raise EngineError(f"no job {job_id!r}")
    return job


def listing() -> list[dict]:
    return [j.describe() for j in sorted(_jobs.values(), key=lambda j: j.queued, reverse=True)]


def cancel(job_id: str) -> Job:
    job = get(job_id)
    if job.state in ("queued", "running") and not job.cancel_requested:
        job.cancel_requested = True
        if job.proc is not None:
            stop(job.proc)
        if job.state == "queued":
            job.state, job.ended = "cancelled", round(time.time(), 3)
        _emit(job, True)
    return job


def last(kinds: tuple[str, ...]) -> dict | None:
    found = [j for j in _jobs.values() if j.kind in kinds and j.state in ("done", "error", "cancelled")]
    if not found:
        return None
    job = max(found, key=lambda j: j.ended or 0)
    return {"job": job.id, "state": job.state, "file": file_of(job), "at": job.ended}


def file_of(job: Job) -> str | None:
    result = job.result if isinstance(job.result, dict) else {}
    return result.get("file") or result.get("sheet")


def track(proc) -> None:
    with _lock:
        _children.add(proc)


def untrack(proc) -> None:
    with _lock:
        _children.discard(proc)


def rendering() -> bool:
    with _lock:
        return bool(_children)


def shutdown() -> None:
    for job in list(_jobs.values()):
        job.cancel_requested = True
        if job.proc is not None:
            stop(job.proc)
    with _lock:
        children = list(_children)
    for proc in children:
        stop(proc)


def running(kind: str) -> bool:
    return any(j.kind == kind and j.state in ("queued", "running") for j in _jobs.values())
