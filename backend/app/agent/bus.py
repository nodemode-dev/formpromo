import asyncio
import collections
import itertools
import time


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
