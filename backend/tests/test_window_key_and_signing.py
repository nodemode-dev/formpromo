import base64
import hashlib
import hmac
import json
import logging
import os
import stat
import time

import conftest
import pytest

from app import shell
from app.agent import agent_config as cfg
from app.agent import key_guard, session

LAUNCH_TOKEN = getattr(conftest, "LAUNCH_TOKEN", "")
WINDOW_HEADER = f"x-{cfg.APP_ID}-window-key"


def _signer():
    return getattr(session, "SIGNING_KEY", b"\0" * 32)


def signed(url: str, exp: int | None = None, key: bytes | None = None) -> str:
    from urllib.parse import parse_qsl, unquote

    exp = exp if exp is not None else int(time.time()) + 600
    path, _, query = url.partition("?")
    pairs = sorted([k, v] for k, v in parse_qsl(query, keep_blank_values=True) if k not in ("fpx", "fps"))
    message = f"{exp}\n{unquote(path)}\n{json.dumps(pairs, ensure_ascii=False, separators=(',', ':'))}".encode()
    sig = base64.urlsafe_b64encode(hmac.new(key or _signer(), message, hashlib.sha256).digest()).decode().rstrip("=")
    return f"{path}?{query + '&' if query else ''}fpx={exp}&fps={sig}"


def stage_url(base: str, rest: str, exp: int | None = None) -> str:
    exp = exp if exp is not None else int(time.time()) + 600
    message = f"{exp}\n{base}\n[]".encode()
    sig = base64.urlsafe_b64encode(hmac.new(_signer(), message, hashlib.sha256).digest()).decode().rstrip("=")
    return f"{base}~{exp}.{sig}/{rest}"


def scope(url: str, method: str = "GET", kind: str = "http") -> dict:
    path, _, query = url.partition("?")
    return {"type": kind, "method": method, "path": path, "query_string": query.encode(), "headers": []}


@pytest.fixture
def local(anon_client):
    anon_client.headers.update({cfg.HEADER_LOCAL: "1", "origin": conftest.own_origin()})
    return anon_client


def test_the_claim_gives_a_window_key_and_no_cookie(local):
    r = local.post("/api/agent/session", json={"code": LAUNCH_TOKEN})
    assert r.status_code == 200
    key = r.json()["key"]
    assert key and "set-cookie" not in r.headers
    assert local.post("/api/agent/session", json={"code": LAUNCH_TOKEN}).status_code == 409
    assert local.get("/api/kits", headers={WINDOW_HEADER: key}).status_code == 200
    assert local.get("/api/kits", headers={WINDOW_HEADER: key + "x"}).status_code == 403


def test_the_window_has_no_cookie_any_more(local):
    for value in ("anything", "formpromo_session=x"):
        assert local.get("/api/kits", headers={"cookie": f"{cfg.APP_ID}_session={value}"}).status_code == 403
    assert not hasattr(cfg, "SESSION_COOKIE")


def test_the_signing_key_is_given_only_to_the_window(local, window_headers):
    assert local.post("/api/agent/signing-key").status_code == 403
    r = local.post("/api/agent/signing-key", headers=window_headers)
    assert r.status_code == 200
    raw = base64.urlsafe_b64decode(r.json()["key"] + "==")
    assert raw == session.SIGNING_KEY and len(raw) == 32


def test_the_signing_key_is_random_per_boot_and_never_written(data_dir):
    assert isinstance(session.SIGNING_KEY, bytes) and len(session.SIGNING_KEY) == 32
    session.issue_agent_key(data_dir)
    for path in data_dir.rglob("*"):
        if path.is_file():
            assert session.SIGNING_KEY not in path.read_bytes()
    session.withdraw_agent_key()


@pytest.mark.parametrize("url", ["/api/templates/t1/poster?aspect=16:9&v=1", "/api/templates/t1/export", "/api/jobs/j1/file",
                                 "/api/kits/k/thumb/a1?v=2", "/api/kits/k/asset/a1/file?v=3"])
def test_a_signed_url_opens_an_element_read(url):
    assert key_guard.admitted(scope(signed(url)))[0]
    assert not key_guard.admitted(scope(url))[0]


def test_a_signature_is_bound_to_its_path_query_and_expiry():
    good = signed("/api/kits/k/thumb/a1?v=2")
    assert key_guard.admitted(scope(good))[0]
    assert not key_guard.admitted(scope(good.replace("/a1?", "/a2?")))[0]
    assert not key_guard.admitted(scope(good.replace("v=2", "v=3")))[0]
    assert not key_guard.admitted(scope(good + "&extra=1"))[0]
    assert not key_guard.admitted(scope(signed("/api/kits/k/thumb/a1", exp=int(time.time()) - 5)))[0]
    assert not key_guard.admitted(scope(signed("/api/kits/k/thumb/a1", exp=int(time.time()) + 4000)))[0]
    assert not key_guard.admitted(scope(signed("/api/kits/k/thumb/a1", key=b"x" * 32)))[0]


def test_a_signed_url_never_opens_a_write_or_another_read():
    assert not key_guard.admitted(scope(signed("/api/kits/k/thumb/a1"), method="POST"))[0]
    assert not key_guard.admitted(scope(signed("/api/kits")))[0]
    assert not key_guard.admitted(scope(signed("/api/agent/agents")))[0]


def test_a_non_ascii_signature_is_refused_not_a_server_error(local):
    url = signed("/api/kits/k/thumb/a1").rsplit("fps=", 1)[0] + "fps=%C3%A9"
    assert local.get(url).status_code == 403


def test_a_staged_film_opens_under_its_signed_prefix():
    base = "/api/stages/k/abc/"
    url = stage_url(base, "m/a1/f/00001.jpg")
    s = scope(url)
    assert key_guard.admitted(s)[0]
    assert s["path"] == "/api/stages/k/abc/m/a1/f/00001.jpg"
    assert not key_guard.admitted(scope(stage_url("/api/stages/k/other/", "film.html").replace("/other/", "/abc/", 1)))[0]
    assert not key_guard.admitted(scope(stage_url(base, "film.html", exp=int(time.time()) - 5)))[0]
    assert not key_guard.admitted(scope(stage_url(base, "film.html"), method="POST"))[0]
    assert not key_guard.admitted(scope(stage_url(base, "../../kits")))[0]


def test_the_streams_open_with_a_signed_url_only(local):
    from starlette.websockets import WebSocketDisconnect

    ws_base = conftest.own_origin().replace("http", "ws", 1)
    with pytest.raises(WebSocketDisconnect):
        with local.websocket_connect(ws_base + "/api/agent/agents/stream") as ws:
            ws.receive_json()
    with local.websocket_connect(ws_base + signed("/api/agent/agents/stream")) as ws:
        assert ws.receive_json()


def test_the_access_log_hides_signatures():
    record = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '%s - "%s %s HTTP/%s" %d', ("127.0.0.1", "GET", "/api/jobs/j/file?fpx=1&fps=SECRETSIG", "1.1", 200), None)
    for f in logging.getLogger("uvicorn.access").filters:
        f.filter(record)
    assert "SECRETSIG" not in record.getMessage()


def test_an_api_write_without_an_origin_is_refused(anon_client, window_headers):
    plain = {k: v for k, v in window_headers.items() if k != "origin"}
    assert anon_client.post("/api/agent/agents/forget", headers=plain).status_code == 403
    assert anon_client.post("/api/agent/agents/forget", headers={**plain, "origin": conftest.own_origin()}).status_code == 200


def test_the_claim_code_never_reaches_a_browser_argv(tmp_path, monkeypatch):
    monkeypatch.setattr(shell, "installed_app", lambda: None)
    monkeypatch.setattr(shell, "chromium", lambda: tmp_path / "chrome")
    seen = []

    class Proc:
        def poll(self):
            return 0

    monkeypatch.setattr(shell.subprocess, "Popen", lambda cmd, **kw: seen.append(cmd) or Proc())
    monkeypatch.setattr(shell.atexit, "register", lambda *a, **k: None)
    shell.open_window("http://127.0.0.1:1/#claim=very-secret-code")
    assert seen and not any("very-secret-code" in part for part in seen[0])
    page = [p for p in seen[0] if p.startswith("--app=file:")][0][len("--app="):]
    from urllib.parse import urlsplit
    from urllib.request import url2pathname

    path = url2pathname(urlsplit(page).path)
    assert "very-secret-code" in open(path, encoding="utf-8").read()
    if os.name != "nt":
        assert stat.S_IMODE(os.stat(path).st_mode) == 0o600


def test_the_launch_link_uses_the_family_claim_fragment():
    from app import launch, server

    assert "#claim=" in open(server.__file__, encoding="utf-8").read() and "#k=" not in open(server.__file__, encoding="utf-8").read()
    assert "#claim=" in open(launch.__file__, encoding="utf-8").read() and "#k=" not in open(launch.__file__, encoding="utf-8").read()
