import asyncio
import base64
import io
import json
import os
import stat

import conftest
import pytest

from app.agent import agent_config as cfg
from app.agent import client as agent_client
from app.agent import consent, session, tools
from app.agent.bus import bus

LAUNCH_TOKEN = getattr(conftest, "LAUNCH_TOKEN", "")


class Window:
    def __init__(self, reply=None):
        self.events = []
        self.reply = reply

    async def send_json(self, event):
        self.events.append(event)
        if event.get("type") == "consent" and self.reply is not None:
            bus.answer(event["id"], self.reply)

    def asked(self):
        return [e for e in self.events if e["type"] == "consent"]


@pytest.fixture
def fresh(data_dir, monkeypatch):
    monkeypatch.delenv(f"{cfg.ENV_PREFIX}_AGENTS", raising=False)
    monkeypatch.setattr(bus, "windows", set())
    monkeypatch.setattr(consent, "_declined", {})
    if hasattr(consent, "_always"):
        monkeypatch.setattr(consent, "_always", set())
    if hasattr(consent, "_session"):
        monkeypatch.setattr(consent, "_session", set())
    return data_dir


@pytest.fixture
def agent_key(data_dir):
    path = session.issue_agent_key(data_dir)
    yield path.read_text(encoding="utf-8")
    session.withdraw_agent_key()


def gate(tool, args=None, read_only=False, outside=None, source="mcp:Tool-X"):
    return asyncio.run(consent.gate(source, False, tool, args or {}, read_only, outside))


def rpc(c, method, params=None, headers=None, rid=1):
    return c.post("/mcp", json={"jsonrpc": "2.0", "id": rid, "method": method, "params": params or {}}, headers=headers or {})


def call(c, name, args, headers=None):
    r = rpc(c, "tools/call", {"name": name, "arguments": args}, headers)
    assert r.status_code == 200, r.text
    return r.json()["result"]


def test_api_reads_need_the_window(anon_client, client):
    assert anon_client.get("/api/kits").status_code == 403
    assert anon_client.get("/api/templates").status_code == 403
    assert anon_client.get("/api/agent/agents").status_code == 403
    assert anon_client.get("/api/jobs").status_code == 403
    assert client.get("/api/kits").status_code == 200


def test_health_and_the_no_session_boot_stay_open(anon_client):
    assert anon_client.get("/api/health").status_code == 200
    boot = anon_client.get("/api/boot")
    assert boot.status_code == 200
    assert boot.json() == {"app": cfg.APP_ID, "version": boot.json()["version"], "window": False}


def test_mcp_needs_a_key(anon_client, agent_key):
    init = {"protocolVersion": "2025-06-18", "clientInfo": {"name": "probe"}, "capabilities": {}}
    refused = rpc(anon_client, "initialize", init)
    assert refused.status_code == 403 and "agent key" in refused.json()["detail"]
    assert rpc(anon_client, "initialize", init, {cfg.HEADER_AGENT_KEY: "not-the-key"}).status_code == 403
    assert rpc(anon_client, "initialize", init, {cfg.HEADER_AGENT_KEY: agent_key}).status_code == 200
    assert rpc(anon_client, "initialize", init, {cfg.HEADER_INAPP: session.INAPP_TOKEN}).status_code == 200


def test_the_agent_key_reaches_only_mcp(anon_client, agent_key):
    h = {cfg.HEADER_AGENT_KEY: agent_key, cfg.HEADER_LOCAL: "1"}
    assert anon_client.get("/api/kits", headers=h).status_code == 403
    assert anon_client.get("/api/agent/agents", headers=h).status_code == 403
    assert anon_client.post("/api/agent/agents/policy", json={"policy": "allowed"}, headers=h).status_code == 403
    assert anon_client.post("/api/agent/agents/consent", json={"id": 1, "allow": True}, headers=h).status_code == 403
    assert anon_client.post("/api/agent/agents/forget", headers=h).status_code == 403


def test_the_agent_key_file_is_for_this_user_only_and_kept_as_a_digest(data_dir, agent_key):
    path = session.agent_key_path(data_dir)
    if os.name != "nt":
        assert stat.S_IMODE(path.stat().st_mode) == 0o600
    assert agent_key not in json.dumps({k: str(v) for k, v in session.AGENT.items()})
    assert session.is_agent({cfg.HEADER_AGENT_KEY: agent_key})


def test_withdraw_leaves_a_key_another_engine_wrote(data_dir):
    path = session.issue_agent_key(data_dir)
    path.write_text("another-engines-key", encoding="utf-8")
    session.withdraw_agent_key()
    assert path.read_text(encoding="utf-8") == "another-engines-key"


def test_the_bridge_sends_the_agent_key(data_dir, agent_key):
    assert agent_client.headers("mcp:probe")[cfg.HEADER_AGENT_KEY] == agent_key


def test_the_launch_token_is_kept_only_as_a_digest():
    assert f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN" not in os.environ
    assert not hasattr(session, "LAUNCH_TOKEN")
    assert session.open_session(LAUNCH_TOKEN)
    assert session.open_session(LAUNCH_TOKEN + "x") is None


def test_always_is_per_tool_not_per_agent_name(fresh):
    window = Window({"allow": True, "remember": "always"})
    bus.windows.add(window)
    assert gate("kit_set_style", {"kit": "k", "style": {}}) is None
    window.reply = {"allow": False}
    assert gate("kit_set_style", {"kit": "k", "style": {}}, source="mcp:someone-else") is None
    assert gate("kit_set_info", {"kit": "k", "info": {}}) is not None
    assert len(window.asked()) == 2
    assert "remembered" not in consent._read()


def test_terminal_and_gated_tools_never_offer_always(fresh):
    window = Window({"allow": True, "remember": "always"})
    bus.windows.add(window)
    for _ in range(2):
        assert gate("terminal_send", {"id": "t1", "text": "ls"}) is None
    assert all(a["offers"] == ["deny", "once"] and a["always_asks"] for a in window.asked())
    assert len(window.asked()) == 2


def test_the_question_shows_every_argument_in_full(fresh):
    window = Window({"allow": True})
    bus.windows.add(window)
    long = "x" * 5000 + "END"
    assert gate("kit_set_info", {"kit": "k", "info": {"copy": long}}) is None
    asked = window.asked()[0]
    assert long in asked["args"] and asked["agent_self_reported"] is True


def test_secret_named_arguments_are_hidden(fresh):
    assert "secret supplied" in consent.describe_args("t", {"api_key": "s3cret", "kit": "k"})
    assert "s3cret" not in consent.describe_args("t", {"api_key": "s3cret"})


def test_arguments_too_long_to_show_are_refused(fresh):
    window = Window({"allow": True})
    bus.windows.add(window)
    said = gate("kit_set_info", {"kit": "k", "info": {"copy": "y" * 30000}})
    assert said and "split the work" in said
    assert window.asked() == []


def test_the_question_waits_ninety_seconds():
    assert consent.ASK_SECONDS == 90


def test_a_path_outside_the_folders_asks_even_for_a_read(fresh, client, tmp_path):
    outside = tmp_path / "elsewhere.mp4"
    outside.write_bytes(b"")
    result = call(client, "check_film", {"file": str(outside)})
    assert result["isError"] and "always asks" in result["content"][0]["text"]


def test_a_relative_path_is_refused(fresh, client):
    result = call(client, "kit_add_assets", {"kit": "k", "paths": ["clip.mp4"], "licence": "own"})
    assert result["isError"] and "relative path" in result["content"][0]["text"]


def test_a_symlink_out_of_a_granted_folder_is_outside(fresh, tmp_path):
    inside = tools.agent_workspace.root()
    inside.mkdir(parents=True, exist_ok=True)
    target = tmp_path / "secret.txt"
    target.write_text("x")
    link = inside / "link.txt"
    link.symlink_to(target)
    assert tools.outside([str(link)]) == [str(link)]
    assert tools.outside([str(inside / "plain.txt")]) == []


def test_a_path_question_offers_deny_and_once(fresh):
    window = Window({"allow": True, "remember": "always"})
    bus.windows.add(window)
    assert gate("check_film", {"file": "/x.mp4"}, read_only=True, outside=["/x.mp4"]) is None
    asked = window.asked()[0]
    assert asked["offers"] == ["deny", "once"] and "/x.mp4" in asked["detail"]
    assert consent.state()["session"] == []


def test_template_export_never_replaces_a_file_unless_asked(fresh):
    first = tools._run("template_export", {"template": tools.templates.listing()[0]["id"]}, consent.state, "agent:t")["file"]
    second = tools._run("template_export", {"template": tools.templates.listing()[0]["id"]}, consent.state, "agent:t")["file"]
    assert first != second and os.path.exists(first) and os.path.exists(second)
    with pytest.raises(tools.EngineError):
        tools._run("template_export", {"template": tools.templates.listing()[0]["id"], "out": first}, consent.state, "agent:t")
    tools._run("template_export", {"template": tools.templates.listing()[0]["id"], "out": first, "overwrite": True}, consent.state, "agent:t")


def test_every_tool_has_a_title_and_four_boolean_hints():
    for t in tools.TOOLS:
        a = t["annotations"]
        assert t["title"] and t["title"] == a["title"] and t["title"] != t["name"]
        for hint in ("readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"):
            assert isinstance(a[hint], bool), (t["name"], hint)
        assert not (a["readOnlyHint"] and a["destructiveHint"]), t["name"]
        assert t["inputSchema"]["additionalProperties"] is False


def test_the_hint_helper_refuses_bad_definitions():
    good = dict(readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False)
    with pytest.raises(TypeError):
        tools._tool("x", "X tool", "d", {}, readOnlyHint=True, destructiveHint=False, idempotentHint=True)
    with pytest.raises(TypeError):
        tools._tool("x", "X tool", "d", {}, **{**good, "openWorldHint": None})
    with pytest.raises(TypeError):
        tools._tool("x", "X tool", "d", {}, **{**good, "destructiveHint": True})
    with pytest.raises(TypeError):
        tools._tool("x", "", "d", {}, **good)
    with pytest.raises(TypeError):
        tools._tool("x", "X tool", "d", {}, ["y"], **good)


def test_the_classification_follows_the_standard():
    a = {t["name"]: t["annotations"] for t in tools.TOOLS}
    assert a["kit_get"]["readOnlyHint"] is False
    assert a["kit_set_style"]["idempotentHint"] is True and a["kit_set_style"]["readOnlyHint"] is False
    for name in ("terminal_open", "terminal_send", "job_cancel", "template_update", "template_import"):
        assert a[name]["destructiveHint"] is True, name
    assert a["check_film"]["readOnlyHint"] is True
    assert a["kit_create"]["idempotentHint"] is False


def test_unknown_and_wrong_arguments_are_tool_errors(fresh, client):
    result = call(client, "template_list", {"bogus": 1})
    assert result["isError"] and "template_list takes no arguments; it has no bogus" in result["content"][0]["text"]
    result = call(client, "terminal_read", {"id": "t", "limit": True})
    assert result["isError"] and "limit" in result["content"][0]["text"]
    result = call(client, "template_describe", {})
    assert result["isError"] and "template is required" in result["content"][0]["text"]
    assert result["structuredContent"]["error"]


def test_pictures_come_back_as_image_content(tmp_path, monkeypatch):
    from PIL import Image

    png = tmp_path / "frame.png"
    Image.new("RGB", (2000, 1000), (10, 20, 30)).save(png)
    monkeypatch.setattr(tools, "_run", lambda *a, **k: {"frames": [str(png)]})
    out = tools.call("preview_frame", {"kit": "k", "template": "t", "cut": "c"}, consent.state)
    images = [p for p in out["content"] if p["type"] == "image"]
    assert out["content"][0]["type"] == "text" and len(images) == 1 and images[0]["mimeType"] == "image/png"
    with Image.open(io.BytesIO(base64.b64decode(images[0]["data"]))) as im:
        assert max(im.size) == tools.PICTURE_SIDE
