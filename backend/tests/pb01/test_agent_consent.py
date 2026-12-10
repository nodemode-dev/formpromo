import asyncio
import json

import pytest
from conftest import LAUNCH_TOKEN

from app.agent import agent_config as cfg
from app.agent import consent, session
from app.agent.bus import Bus, bus


class Window:
    def __init__(self, reply=None, fail=False):
        self.events = []
        self.reply = reply
        self.fail = fail

    async def send_json(self, event):
        if self.fail:
            raise RuntimeError("gone")
        self.events.append(event)
        if event.get("type") == "consent" and self.reply is not None:
            bus.answer(event["id"], self.reply)


@pytest.fixture
def fresh(data_dir, monkeypatch):
    monkeypatch.delenv(f"{cfg.ENV_PREFIX}_AGENTS", raising=False)
    monkeypatch.setattr(bus, "windows", set())
    monkeypatch.setattr(consent, "_always", set())
    monkeypatch.setattr(consent, "_declined", {})
    return data_dir


def gate(source="mcp:Tool-X", tool="template_list", args=None, read_only=False, inapp=False):
    return asyncio.run(consent.gate(source, inapp, tool, args or {}, read_only))


def test_policy_defaults_to_ask_and_persists(fresh):
    assert consent.policy() == "ask"
    assert consent.set_policy("allowed") == "allowed"
    assert json.loads((fresh / "agents.json").read_text())["policy"] == "allowed"
    assert consent.policy() == "allowed"


def test_set_policy_refuses_unknown_values(fresh):
    with pytest.raises(ValueError):
        consent.set_policy("maybe")
    assert consent.policy() == "ask"


def test_policy_from_the_environment_wins_and_is_reported_forced(fresh, monkeypatch):
    consent.set_policy("allowed")
    monkeypatch.setenv(f"{cfg.ENV_PREFIX}_AGENTS", " Blocked ")
    assert consent.policy() == "blocked"
    assert consent.state()["forced"] is True


def test_a_corrupt_store_reads_as_ask(fresh):
    (fresh / "agents.json").write_text("[1, 2]")
    assert consent.policy() == "ask"
    (fresh / "agents.json").write_text("{not json")
    assert consent.policy() == "ask"


@pytest.mark.parametrize("source,key", [("mcp:Claude ", "claude"), ("plain", "plain"), ("", "agent"), ("a:b:C", "b:c"), ("x:", "agent")])
def test_client_key_takes_the_part_after_the_first_colon(source, key):
    assert consent.client_key(source) == key


def test_in_app_agents_pass_even_when_blocked(fresh):
    consent.set_policy("blocked")
    assert gate(inapp=True, tool="terminal_open") is None


def test_blocked_policy_refuses_outside_agents(fresh):
    consent.set_policy("blocked")
    assert "turned off" in gate(read_only=True)


def test_reads_pass_under_ask_but_gated_reads_do_not(fresh):
    assert gate(read_only=True) is None
    assert "Open" in gate(tool="terminal_open", read_only=True)


def test_allowed_policy_passes_changes_but_still_asks_for_gated_ones(fresh):
    consent.set_policy("allowed")
    assert gate(tool="kit_set_style") is None
    assert gate(tool="template_update") is not None


def test_ask_without_a_window_is_refused(fresh):
    assert gate(tool="kit_set_style").startswith(f"Open {cfg.APP_NAME} to approve")


def test_a_session_answer_allows_only_that_call(fresh):
    window = Window({"allow": True, "remember": "session"})
    bus.windows.add(window)
    assert gate(tool="kit_set_style") is None
    asked = [e for e in window.events if e["type"] == "consent"]
    assert len(asked) == 1 and asked[0]["client"] == "mcp:Tool-X" and asked[0]["always_asks"] is False
    assert asked[0]["agent_self_reported"] is True
    assert any(e["type"] == "consent-closed" for e in window.events)
    window.reply = {"allow": False}
    assert gate(tool="kit_set_style") is not None
    assert consent.state()["session"] == []
    assert consent.state()["remembered"] == []
    assert bus.pending == {} and bus.asks == {}


def test_always_allows_that_tool_for_this_run_only_and_forget_clears_it(fresh):
    window = Window({"allow": True, "remember": "always"})
    bus.windows.add(window)
    assert gate(tool="kit_set_style") is None
    window.reply = {"allow": False}
    assert gate(source="mcp:other", tool="kit_set_style") is None
    assert "remembered" not in consent._read()
    assert consent.state()["session"] == ["kit_set_style"]
    assert "declined" in gate(tool="kit_set_info")
    consent.forget()
    assert consent.state()["session"] == []


def test_gated_actions_ask_every_time_even_after_always(fresh):
    window = Window({"allow": True, "remember": "always"})
    bus.windows.add(window)
    assert gate(tool="terminal_open") is None
    assert gate(tool="terminal_open") is None
    asked = [e for e in window.events if e["type"] == "consent"]
    assert len(asked) == 2 and all(e["always_asks"] for e in asked)
    assert all(e["offers"] == ["deny", "once"] for e in asked)
    assert consent.state()["session"] == []


def test_a_decline_holds_that_tool_off_for_a_while(fresh):
    window = Window({"allow": False})
    bus.windows.add(window)
    assert "declined" in gate(tool="kit_set_style")
    window.reply = {"allow": True}
    assert "a moment ago" in gate(source="mcp:other", tool="kit_set_style")
    assert gate(tool="kit_set_info") is None


def test_nobody_answering_is_refused(fresh, monkeypatch):
    monkeypatch.setattr(consent, "ASK_SECONDS", 0)
    bus.windows.add(Window())
    assert "Nobody answered" in gate(tool="kit_set_style")
    assert bus.pending == {}


def test_broadcast_drops_windows_that_fail():
    b = Bus()
    good, bad = Window(), Window(fail=True)
    b.windows.update({good, bad})
    asyncio.run(b.broadcast({"type": "x"}))
    assert b.windows == {good}
    assert good.events == [{"type": "x"}]


def test_answer_refuses_unknown_or_settled_asks():
    b = Bus()
    assert b.answer(99, {"allow": True}) is False

    async def flow():
        fut = asyncio.get_running_loop().create_future()
        b.asks[1] = fut
        first = b.answer(1, {"allow": True})
        second = b.answer(1, {"allow": False})
        return first, second, fut.result()

    assert asyncio.run(flow()) == (True, False, {"allow": True})


def test_note_keeps_the_latest_two_hundred_entries():
    b = Bus()
    for i in range(205):
        b.note("c", f"t{i}", "ok")
    assert len(b.activity) == 200
    assert b.activity[0]["tool"] == "t5"
    assert b.activity[-1] == {**b.activity[-1], "client": "c", "tool": "t204", "outcome": "ok"}


def test_session_opens_only_with_the_launch_token():
    assert session.open_session("wrong") is None
    assert session.open_session(None) is None
    value = session.open_session(LAUNCH_TOKEN)
    assert value and session.is_window({"cookie": f"a=b; {cfg.SESSION_COOKIE}={value}"})
    assert not session.is_window({"cookie": f"{cfg.SESSION_COOKIE}=forged"})
    assert not session.is_window({"cookie": f"{cfg.SESSION_COOKIE}x={value}"})
    assert not session.is_window({})


def test_inapp_accepts_the_inapp_token_and_tab_tokens(monkeypatch):
    monkeypatch.setattr(session, "TAB_TOKENS", {"tab-secret": "x"})
    assert session.is_inapp({cfg.HEADER_INAPP: session.INAPP_TOKEN})
    assert session.is_inapp({cfg.HEADER_INAPP: "tab-secret"})
    assert not session.is_inapp({cfg.HEADER_INAPP: "guess"})
    assert not session.is_inapp({})
