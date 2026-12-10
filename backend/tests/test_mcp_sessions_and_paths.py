import asyncio
import io
import json

import pytest

from app.agent import agent_config as cfg
from app.agent import consent, session, stdio, tools
from app.agent.bus import bus

INIT = {"protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "probe", "version": "1"}}


def rpc(c, method, params=None, headers=None, rid=1):
    return c.post("/mcp", json={"jsonrpc": "2.0", "id": rid, "method": method, "params": params or {}}, headers=headers or {})


def init(c, headers):
    sid = rpc(c, "initialize", INIT, headers).headers.get("mcp-session-id")
    assert sid
    return sid


def call(c, name, args, headers):
    r = rpc(c, "tools/call", {"name": name, "arguments": args}, headers)
    assert r.status_code == 200, r.text
    return r.json()["result"]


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
    monkeypatch.setattr(consent, "_always", set())
    return data_dir


@pytest.fixture
def same_name():
    return {cfg.HEADER_INAPP: session.INAPP_TOKEN, cfg.HEADER_AGENT: "mcp:Same Name"}


def test_initialize_issues_a_fresh_session_id(client, same_name):
    assert init(client, same_name) != init(client, same_name)


def test_job_ownership_follows_the_session_not_the_reported_name(client, same_name, monkeypatch):
    first, second = init(client, same_name), init(client, same_name)
    cancelled = []
    monkeypatch.setattr(tools.jobs, "cancel", cancelled.append)
    monkeypatch.setattr(tools, "_job_status", lambda job_id: {"id": job_id})
    monkeypatch.setitem(tools._owned, "j1", tools.owner_of(first))
    assert call(client, "job_cancel", {"id": "j1"}, {**same_name, "mcp-session-id": second})["isError"]
    assert call(client, "job_cancel", {"id": "j1"}, {**same_name, "mcp-session-id": "made-up"})["isError"]
    assert call(client, "job_cancel", {"id": "j1"}, same_name)["isError"]
    assert cancelled == []
    assert not call(client, "job_cancel", {"id": "j1"}, {**same_name, "mcp-session-id": first})["isError"]
    assert cancelled == ["j1"]


def test_the_stdio_bridge_echoes_the_session_id(monkeypatch):
    sent = []

    class Reply(io.BytesIO):
        headers = {"Mcp-Session-Id": "sid-from-engine"}

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    def fake_open(req, timeout=None):
        sent.append({k.lower(): v for k, v in req.header_items()})
        return Reply(json.dumps({"jsonrpc": "2.0", "id": 1, "result": {}}).encode())

    monkeypatch.setattr(stdio, "_url", lambda: "http://127.0.0.1:1/mcp")
    monkeypatch.setattr(stdio.urllib.request, "urlopen", fake_open)
    monkeypatch.setattr(stdio, "_session", {"id": ""})
    stdio.forward(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": INIT}))
    stdio.forward(json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}))
    assert "mcp-session-id" not in sent[0]
    assert sent[1]["mcp-session-id"] == "sid-from-engine"


@pytest.mark.parametrize("args", [
    {"file": "file:///etc/passwd"},
    {"file": "concat:/a.mp4|/b.mp4"},
    {"file": " /tmp/x.mp4"},
    {"file": "/tmp/x.mp4\n"},
    {"file": ""},
    {"file": "/tmp/../etc/x.mp4"},
])
def test_path_arguments_are_checked_exactly_as_given(fresh, client, args):
    result = call(client, "check_film", args, {})
    assert result["isError"]
    assert "always asks" not in result["content"][0]["text"]


@pytest.mark.parametrize("args", [
    {"kit": "../elsewhere", "template": "t", "cut": "c"},
    {"kit": "k", "template": "pipe:1", "cut": "c"},
    {"kit": "k", "template": "t", "cut": "c", "track": "subfile:x"},
    {"kit": "k", "template": "t", "cut": " c"},
])
def test_other_non_free_text_strings_refuse_schemes_dots_and_padding(fresh, args):
    said = tools.bad_args("build", args)
    assert said and "refused" in said


def test_free_text_is_left_as_written():
    assert tools.bad_args("kit_create", {"id": "k", "name": " Promo: file:/ ../ ", "product": "pipe: dream"}) is None


def test_a_secret_shows_that_it_is_supplied_never_its_value():
    shown = consent.describe_args("t", {"api_key": "abcd1234", "kit": "visible-kit", "token": {"note": "nested words"}})
    assert "abcd1234" not in shown
    assert "secret supplied, 8 characters" in shown
    assert "visible-kit" in shown and "nested words" in shown


def test_a_secret_word_anywhere_in_the_name_hides_the_value():
    shown = consent.describe_args("t", {"my_token_count": "3", "password": "hunter2", "kit": "k"})
    assert '"my_token_count": "3"' not in shown and "hunter2" not in shown and '"kit": "k"' in shown


def test_a_call_carrying_a_secret_never_offers_always(fresh):
    window = Window({"allow": True, "remember": "always"})
    bus.windows.add(window)
    for _ in range(2):
        assert asyncio.run(consent.gate("mcp:x", False, "kit_set_info", {"kit": "k", "info": {"password": "p"}}, False)) is None
    asked = window.asked()
    assert len(asked) == 2 and asked[0]["offers"] == ["deny", "once"]


def test_the_agent_is_named_as_an_outside_agent_within_sixty_characters(fresh):
    window = Window({"allow": True})
    bus.windows.add(window)
    asyncio.run(consent.gate("mcp:Ａgent" + "y" * 200, False, "kit_set_info", {"kit": "k", "info": {}}, False))
    client = window.asked()[0]["client"]
    assert client.startswith("Agent") and len(client) <= 60


def test_at_most_four_questions_wait(fresh, monkeypatch):
    window = Window()
    bus.windows.add(window)
    monkeypatch.setattr(consent, "ASK_SECONDS", 0.3)

    async def many():
        return await asyncio.gather(*(consent.gate("mcp:x", False, f"tool{i}", {}, False) for i in range(6)))

    said = asyncio.run(many())
    assert len(window.asked()) == 4
    assert sum(1 for s in said if s and "waiting" in s) == 2


def test_the_question_shows_the_file_that_will_be_written(fresh, client, monkeypatch, tmp_path):
    kit = tmp_path / "kit"
    (kit / "builds").mkdir(parents=True)
    (kit / "builds" / "promo-c.fc").write_bytes(b"old")
    monkeypatch.setattr(tools, "_resolved", lambda args: ({"cut": "c"}, kit))
    monkeypatch.setattr(tools.stage, "key", lambda doc: "promo-c")
    window = Window({"allow": False})
    bus.windows.add(window)
    call(client, "export_formcut", {"kit": "k", "template": "t", "cut": "c"}, {})
    assert str(kit / "builds" / "promo-c_2.fc") in window.asked()[0]["args"]


@pytest.mark.parametrize("name", ["api_token", "github_password", "stripe-secret", "access_key", "apiKey", "authTokens", "bearer", "private_key"])
def test_secret_names_are_found_by_their_last_words(name):
    shown = consent.describe_args("t", {name: "s3cret-value"})
    assert "s3cret-value" not in shown and "secret supplied, 12 characters" in shown
    assert consent.carries_secret({name: "s3cret-value"})


@pytest.mark.parametrize("name", ["sort_key", "keyframe", "tokenizer", "secretary", "kit"])
def test_names_that_only_look_like_secrets_are_shown(name):
    shown = consent.describe_args("t", {name: "plain-value"})
    assert "plain-value" in shown
    assert not consent.carries_secret({name: "plain-value"})


def test_a_list_under_a_secret_name_hides_each_item():
    shown = consent.describe_args("t", {"tokens": ["first-one", "second"]})
    assert "first-one" not in shown and "second" not in shown
    assert "secret supplied, 9 characters" in shown and "secret supplied, 6 characters" in shown
    assert consent.carries_secret({"tokens": ["a"]})


def test_a_dict_under_a_secret_name_shows_its_keys_by_the_same_rule():
    shown = consent.describe_args("t", {"credentials": {"user": "visible-user", "password": "hidden-pass"}})
    assert '"user": "visible-user"' in shown and "hidden-pass" not in shown
    assert consent.carries_secret({"credentials": {"password": "p"}})
    assert not consent.carries_secret({"credentials": {"user": "u"}})


FAIL_CLOSED = ["token_expiry_raw", "password_hint", "tokenCount", "api_key_id", "key", "signingKey", "secret_key_ref", "authHeader"]


@pytest.mark.parametrize("name", FAIL_CLOSED)
def test_secret_names_fail_closed_in_the_question(name):
    shown = consent.describe_args("t", {name: "s3cret-value"})
    assert "s3cret-value" not in shown and "secret supplied, 12 characters" in shown
    assert consent.carries_secret({name: "s3cret-value"})


@pytest.mark.parametrize("name", FAIL_CLOSED)
def test_secret_names_fail_closed_in_the_logs(name):
    job = tools.jobs.Job("encode", {"kit": "k", "presets": {name: "s3cret-value", "16:9": "yt"}})
    logged = json.dumps(job.describe())
    assert "s3cret-value" not in logged and "12 characters" not in logged and '"16:9": "yt"' in logged
    assert job.params["presets"][name] == "s3cret-value"
    assert json.dumps(consent.log_masked({name: ["a", "b"]})) == json.dumps({name: ["(secret)", "(secret)"]})


@pytest.mark.parametrize("value", [
    "subfile,,start,0,end,0,,:/etc/hosts",
    "concat:/a.mp4|/b.mp4",
    "pipe:0",
    "data:text/plain;base64,QQ==",
    "fd:3",
    "x:/etc/hosts",
    "f,/etc/hosts",
    "a1.b-c+d:/x",
])
def test_ffmpeg_protocols_are_refused(value):
    said = tools.bad_args("build", {"kit": "k", "template": value, "cut": "c"})
    assert said and "refused" in said


@pytest.mark.parametrize("value", ["16:9", "00:00:05", "1,2,3", "C:\\Users\\x\\clip.mp4"])
def test_numbers_and_a_windows_drive_still_pass(value):
    assert tools.bad_args("build", {"kit": "k", "template": "t", "cut": "c", "aspect": value}) is None
