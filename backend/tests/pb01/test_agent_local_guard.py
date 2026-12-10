import asyncio

import pytest

from app.agent import agent_config as cfg
from app.agent import local_guard

PORT = 8350


def scope(host="127.0.0.1:8350", client="127.0.0.1", method="GET", path="/api/health", kind="http", **headers):
    raw = [(b"host", host.encode())] + [(k.replace("_", "-").encode(), v.encode()) for k, v in headers.items()]
    return {"type": kind, "method": method, "path": path, "headers": raw, "client": (client, 5000)}


def test_a_plain_loopback_read_is_allowed():
    assert local_guard.decide(scope(), PORT) is None
    assert local_guard.decide(scope(host="localhost:8350", client="::1"), PORT) is None


@pytest.mark.parametrize("host", ["evil.example:8350", "192.168.1.5:8350", "127.0.0.1.nip.io", ""])
def test_a_foreign_host_header_is_refused(host):
    assert local_guard.decide(scope(host=host), PORT) == "host"


def test_a_malformed_host_header_is_refused():
    assert local_guard.decide(scope(host="127.0.0.1:notaport"), PORT) == "bad host"


@pytest.mark.parametrize("client", ["10.0.0.2", "8.8.8.8", "not-an-ip", ""])
def test_a_client_off_this_computer_is_refused(client):
    assert local_guard.decide(scope(client=client), PORT) == "client"


def test_the_test_client_counts_as_loopback():
    assert local_guard.decide(scope(client="testclient"), PORT) is None


@pytest.mark.parametrize("origin", ["http://localhost:5350", "http://127.0.0.1:5351", "tauri://localhost", "http://tauri.localhost", "http://127.0.0.1:8350", "HTTP://LOCALHOST:5350"])
def test_window_origins_are_accepted(origin):
    assert local_guard.decide(scope(origin=origin), PORT) is None


@pytest.mark.parametrize("origin", ["null", "http://evil.example", "http://localhost:9999", "https://localhost:5350", "file://", "garbage"])
def test_foreign_or_null_origins_are_refused(origin):
    assert local_guard.decide(scope(origin=origin), PORT) == "origin"


def test_cross_site_fetch_without_origin_is_refused():
    assert local_guard.decide(scope(sec_fetch_site="cross-site"), PORT) == "cross-site"
    assert local_guard.decide(scope(sec_fetch_site="same-origin"), PORT) is None


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_a_changing_api_request_needs_the_local_header(method):
    assert local_guard.decide(scope(method=method), PORT) == "local header"
    assert local_guard.decide(scope(method=method, **{cfg.HEADER_LOCAL.replace("-", "_"): "1"}), PORT) == "no origin"
    assert local_guard.decide(scope(method=method, origin=f"http://127.0.0.1:{PORT}", **{cfg.HEADER_LOCAL.replace("-", "_"): "1"}), PORT) is None
    assert local_guard.decide(scope(method=method, **{cfg.HEADER_LOCAL.replace("-", "_"): "yes"}), PORT) == "local header"


def test_the_local_header_is_not_needed_outside_api_or_for_reads():
    assert local_guard.decide(scope(method="POST", path="/mcp"), PORT) is None
    assert local_guard.decide(scope(method="OPTIONS"), PORT) is None


def test_allowed_origin_compares_scheme_host_and_default_port():
    assert local_guard.allowed_origin("http://localhost:5350/", PORT) is True
    assert local_guard.allowed_origin("http://localhost:80", PORT) is False
    assert local_guard.allowed_origin("http://127.0.0.1:8351", 8351) is True
    assert local_guard.allowed_origin("http://127.0.0.1:8350", 8351) is False
    assert local_guard.allowed_origin("", PORT) is False
    assert local_guard.allowed_origin("http://[::1", PORT) is False


def test_window_origins_list_own_dev_and_shell_origins():
    origins = cfg.window_origins(9000)
    assert "http://127.0.0.1:9000" in origins and "http://localhost:9000" in origins
    assert all(f"http://127.0.0.1:{p}" in origins for p in cfg.WINDOW_PORTS)
    assert "tauri://localhost" in origins


def run_guard(sc):
    sent = []
    reached = []

    async def app(scope_, receive, send):
        reached.append(scope_["path"])
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})

    async def receive():
        return {"type": "http.request", "body": b""}

    async def send(message):
        sent.append(message)

    asyncio.run(local_guard.LocalGuard(app, PORT)(sc, receive, send))
    return sent, reached


def test_guard_answers_403_without_reaching_the_app():
    sent, reached = run_guard(scope(host="evil.example"))
    assert reached == []
    assert sent[0]["status"] == 403
    assert b"(host)" in b"".join(m.get("body", b"") for m in sent)


def test_guard_passes_allowed_requests_with_nosniff():
    sent, reached = run_guard(scope())
    assert reached == ["/api/health"]
    assert sent[0]["status"] == 200
    assert (b"x-content-type-options", b"nosniff") in sent[0]["headers"]


def test_guard_closes_a_refused_websocket():
    sent, reached = run_guard(scope(kind="websocket", origin="http://evil.example"))
    assert reached == []
    assert sent == [{"type": "websocket.close", "code": 4403}]


def test_gated_action_names_only_dangerous_tools():
    assert cfg.gated_action("template_import", {"replace": True})
    assert cfg.gated_action("template_import", {"replace": False}) is None
    assert cfg.gated_action("template_update", {})
    assert cfg.gated_action("terminal_open", {})
    assert cfg.gated_action("template_list", {}) is None


def test_engine_port_reads_the_variable_and_falls_back_on_garbage(monkeypatch):
    monkeypatch.setenv(f"{cfg.ENV_PREFIX}_PORT", "9123")
    assert cfg.engine_port() == 9123
    monkeypatch.setenv(f"{cfg.ENV_PREFIX}_PORT", "nope")
    assert cfg.engine_port() == cfg.ENGINE_PORT


def test_data_dir_uses_the_variable_and_creates_it(tmp_path, monkeypatch):
    target = tmp_path / "deep" / "data"
    monkeypatch.setenv(f"{cfg.ENV_PREFIX}_DATA_DIR", str(target))
    assert cfg.data_dir() == target
    assert target.is_dir()
