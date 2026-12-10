import asyncio
import json
import os

import conftest
import pytest

from app.agent import agent_config as cfg
from app.agent import consent, key_guard, session, tools
from app.agent.bus import bus
from app.engine import paths

LAUNCH_TOKEN = getattr(conftest, "LAUNCH_TOKEN", "")


class Window:
    def __init__(self, reply=None):
        self.events = []
        self.reply = reply

    async def send_json(self, event):
        self.events.append(event)
        if event.get("type") == "consent" and self.reply is not None:
            bus.answer(event["id"], self.reply)


@pytest.fixture
def fresh(data_dir, monkeypatch):
    monkeypatch.delenv(f"{cfg.ENV_PREFIX}_AGENTS", raising=False)
    monkeypatch.setattr(bus, "windows", set())
    monkeypatch.setattr(consent, "_declined", {})
    monkeypatch.setattr(consent, "_always", set())
    return data_dir


def gate(tool, args=None, source="mcp:Tool-X"):
    return asyncio.run(consent.gate(source, False, tool, args or {}, False))


def test_the_launch_token_opens_one_window_only(anon_client):
    anon_client.headers[cfg.HEADER_LOCAL] = "1"
    first = anon_client.post("/api/agent/session", json={"token": LAUNCH_TOKEN})
    assert first.status_code == 200
    second = anon_client.post("/api/agent/session", json={"token": LAUNCH_TOKEN})
    assert second.status_code == 409
    assert anon_client.post("/api/agent/session", json={"token": "wrong"}).status_code == 403
    assert anon_client.post("/api/agent/session", json=["not", "an", "object"]).status_code == 403


def test_the_window_cookie_is_refused_from_another_site():
    cookie = {"cookie": f"{cfg.SESSION_COOKIE}={session._session_value()}"}
    assert session.is_window(cookie)
    assert session.is_window({**cookie, "sec-fetch-site": "same-origin"})
    assert session.is_window({**cookie, "sec-fetch-site": "none"})
    assert not session.is_window({**cookie, "sec-fetch-site": "same-site"})
    assert not session.is_window({**cookie, "sec-fetch-site": "cross-site"})
    assert session.is_window({**cookie, "sec-fetch-site": "cross-site", "origin": "tauri://localhost"})


def test_a_policy_file_saying_allowed_is_not_honoured_unless_the_window_chose_it(fresh):
    (fresh / "agents.json").write_text(json.dumps({"policy": "allowed"}))
    assert consent.policy() == "ask"
    consent.set_policy("allowed")
    assert consent.policy() == "allowed"
    consent.set_policy("blocked")
    (fresh / "agents.json").write_text(json.dumps({"policy": "allowed"}))
    assert consent.policy() == "ask"


def test_secret_named_arguments_are_hidden_at_any_depth():
    shown = consent.describe_args("t", {"info": {"nested": [{"api_key": "deep-s3cret", "kit": "k"}]}})
    assert "deep-s3cret" not in shown and "secret supplied" in shown and '"kit": "k"' in shown


def test_the_question_escapes_and_caps_the_agent_name_and_detail(fresh):
    window = Window({"allow": True})
    bus.windows.add(window)
    assert gate("terminal_send", {"id": "t1", "text": "ls\u202e"}, source="mcp:Na\u200bme" + "x" * 1000) is None
    asked = [e for e in window.events if e["type"] == "consent"][0]
    assert "\u200b" not in asked["client"] and "\\u200b" in asked["client"]
    assert len(asked["client"]) <= 60 and asked["client"].endswith("...")
    assert "\u202e" not in asked["detail"]


def test_overwrite_asks_every_time(fresh):
    window = Window({"allow": True, "remember": "always"})
    bus.windows.add(window)
    for _ in range(2):
        assert gate("export_formcut", {"kit": "k", "template": "t", "cut": "c", "overwrite": True}) is None
    asked = [e for e in window.events if e["type"] == "consent"]
    assert len(asked) == 2 and asked[0]["offers"] == ["deny", "once"] and "replace a file" in asked[0]["detail"]


@pytest.fixture
def resolved(tmp_path, monkeypatch):
    kit = tmp_path / "kit"
    (kit / "builds").mkdir(parents=True)
    monkeypatch.setattr(tools, "_resolved", lambda args: ({"cut": "c"}, kit))
    monkeypatch.setattr(tools.stage, "key", lambda doc: "promo-c")
    monkeypatch.setattr(tools.kits, "load", lambda kit_id: ({}, kit))
    return kit


def test_an_export_never_replaces_a_file_without_overwrite(resolved, tmp_path):
    args = {"kit": "k", "template": "t", "cut": "c"}
    assert tools._fresh_out("export_formcut", args)["out"] == str(resolved / "builds" / "promo-c.fc")
    (resolved / "builds" / "promo-c.fc").write_bytes(b"old")
    assert tools._fresh_out("export_formcut", args)["out"] == str(resolved / "builds" / "promo-c_2.fc")
    named = tmp_path / "mine.mp4"
    named.write_bytes(b"old")
    with pytest.raises(tools.EngineError, match="overwrite"):
        tools._fresh_out("export_film", {**args, "out": str(named)})
    assert tools._fresh_out("export_film", {**args, "out": str(named), "overwrite": True})["out"] == str(named)


def test_loops_and_deliveries_move_to_a_free_folder(resolved):
    args = {"kit": "k", "template": "t", "cut": "c"}
    loops = resolved / "builds" / "loops"
    loops.mkdir()
    (loops / "other.gif").write_bytes(b"x")
    assert tools._fresh_out("export_loop", args)["out"] == str(loops)
    (loops / "promo-c.gif").write_bytes(b"x")
    assert tools._fresh_out("export_loop", args)["out"] == str(resolved / "builds" / "loops_2")
    deliver = resolved / "builds" / "deliver"
    deliver.mkdir()
    (deliver / "a.mp4").write_bytes(b"x")
    assert tools._fresh_out("encode", args)["out"] == str(resolved / "builds" / "deliver_2")
    assert tools._fresh_out("encode", {**args, "overwrite": True})["out"] == str(deliver)


def test_the_app_folder_is_not_a_place_agents_write(data_dir):
    assert paths.REPO.resolve() not in tools._out_roots()
    with pytest.raises(tools.EngineError, match="outside"):
        tools._confined(str(paths.REPO / "contracts" / "x.json"))


@pytest.mark.parametrize("value", ["\\\\server\\share\\x.mp4", "//server/share/x.mp4", "\\\\?\\C:\\x.mp4", "//./pipe/x"])
def test_network_and_device_paths_are_refused(value):
    with pytest.raises(tools.EngineError, match="network or device"):
        tools._absolute("file", value)


def test_doubled_slashes_do_not_slip_past_the_guard():
    assert key_guard.guarded("//api//kits")
    assert key_guard.guarded("//mcp")
    scope = {"type": "http", "method": "GET", "path": "//api/kits", "headers": []}
    assert key_guard.admitted(scope)[0] is False


def test_params_that_are_not_objects_are_invalid_params(client):
    for params in ([1], {"_meta": "x"}, {"clientInfo": "x"}):
        r = client.post("/mcp", json={"jsonrpc": "2.0", "id": 7, "method": "initialize", "params": params})
        assert r.status_code == 200 and r.json()["error"]["code"] == -32602


def test_helpers_do_not_inherit_the_engines_credentials(monkeypatch):
    monkeypatch.setenv(f"{cfg.ENV_PREFIX}_INAPP_TOKEN", "in-app")
    monkeypatch.setenv(f"{cfg.ENV_PREFIX}_MCP_URL", "http://127.0.0.1:1/mcp")
    monkeypatch.setenv(f"{cfg.ENV_PREFIX}_WORKSPACE", "/w")
    env = paths.helper_env()
    assert f"{cfg.ENV_PREFIX}_INAPP_TOKEN" not in env and f"{cfg.ENV_PREFIX}_MCP_URL" not in env
    assert env[f"{cfg.ENV_PREFIX}_WORKSPACE"] == "/w" and env[f"{cfg.ENV_PREFIX}_REPO"] == str(paths.REPO)
    assert env.get("PATH") == os.environ.get("PATH")
