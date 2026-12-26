import asyncio
import collections
import contextlib
import itertools
import json
import time

MAX_WAITING = 512
SEND_SECONDS = 5.0
CLOSE_SECONDS = 1.0
TOO_SLOW = 4408


class Window:
    def __init__(self, socket) -> None:
        self.socket = socket
        self.waiting: asyncio.Queue = asyncio.Queue(MAX_WAITING)
        self.lost = asyncio.Event()

    def give(self, event: dict) -> None:
        try:
            self.waiting.put_nowait(event)
        except asyncio.QueueFull:
            self.lost.set()
            raise

    async def send_json(self, event: dict) -> None:
        self.give(event)

    async def _write(self) -> None:
        while True:
            event = await self.waiting.get()
            await asyncio.wait_for(self.socket.send_json(event), SEND_SECONDS)

    async def _read(self) -> None:
        while True:
            text = await self.socket.receive_text()
            try:
                said = json.loads(text)
            except ValueError:
                continue
            if isinstance(said, dict) and said.get("type") == "ping":
                self.give({"type": "pong", "n": said.get("n")})

    async def serve(self) -> None:
        parts = [asyncio.ensure_future(work) for work in (self._read(), self._write(), self.lost.wait())]
        try:
            await asyncio.wait(parts, return_when=asyncio.FIRST_COMPLETED)
        finally:
            bus.windows.discard(self)
            for part in parts:
                part.add_done_callback(lambda done: done.cancelled() or done.exception())
                part.cancel()
            await asyncio.wait(parts)
        with contextlib.suppress(Exception):
            await asyncio.wait_for(self.socket.close(TOO_SLOW), CLOSE_SECONDS)


class Bus:
    def __init__(self) -> None:
        self.windows: set = set()
        self.asks: dict[int, asyncio.Future] = {}
        self.pending: dict[int, dict] = {}
        self.activity = collections.deque(maxlen=200)
        self._ids = itertools.count(1)

    async def broadcast(self, event: dict) -> None:
        dead = []
        for ws in list(self.windows):
            try:
                await ws.send_json(event)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.windows.discard(ws)

    def note(self, client: str, tool: str, outcome: str) -> dict:
        entry = {"at": round(time.time(), 3), "client": client, "tool": tool, "outcome": outcome}
        self.activity.append(entry)
        return entry

    async def ask(self, payload: dict, timeout: float) -> dict | None:
        ask_id = next(self._ids)
        fut = asyncio.get_running_loop().create_future()
        self.asks[ask_id] = fut
        self.pending[ask_id] = {**payload, "id": ask_id}
        try:
            await self.broadcast({"type": "consent", **self.pending[ask_id]})
            return await asyncio.wait_for(fut, timeout)
        except asyncio.TimeoutError:
            return None
        finally:
            self.asks.pop(ask_id, None)
            self.pending.pop(ask_id, None)
            await self.broadcast({"type": "consent-closed", "id": ask_id})

    def answer(self, ask_id: int, reply: dict) -> bool:
        fut = self.asks.get(ask_id)
        if fut is None or fut.done():
            return False
        fut.set_result(reply)
        return True


bus = Bus()
