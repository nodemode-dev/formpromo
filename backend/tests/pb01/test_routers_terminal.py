from types import SimpleNamespace

import pytest

from app.agent import agent_programs, terminal
from app.routers import terminal as terminal_router


def missing(monkeypatch):
    monkeypatch.setattr(agent_programs, "usable", lambda kind: SimpleNamespace(state="missing", path=None, program=kind))
    monkeypatch.setattr(agent_programs, "said", lambda found: f"{found.program} is not installed")


def test_failed_answers_409_for_a_missing_program_and_400_otherwise():
    assert terminal_router.failed(terminal.NotInstalled("gone")).status_code == 409
    assert terminal_router.failed(terminal.TerminalError("too many")).status_code == 400


@pytest.mark.parametrize("kind", ["codex", "cursor", "antigravity", "grok"])
def test_opening_a_missing_agent_program_answers_409_with_the_sentence(client, monkeypatch, kind):
    missing(monkeypatch)
    r = client.post(f"/api/agent/{kind}/open", json={"cols": 80, "rows": 24})
    assert r.status_code == 409
    assert r.json()["detail"] == f"{kind} is not installed"


def test_opening_missing_claude_code_answers_409(client, monkeypatch):
    missing(monkeypatch)
    assert client.post("/api/agent/claude/open", json={}).status_code == 409


def test_a_turned_off_terminal_is_not_reported_as_a_missing_program(client, monkeypatch):
    monkeypatch.setattr(terminal, "enabled", lambda: False)
    r = client.post("/api/terminal", json={"kind": "shell"})
    assert r.status_code == 400
    assert "turned off" in r.json()["detail"]


def test_an_unknown_agent_kind_on_the_terminal_route_is_a_bad_request(client):
    r = client.post("/api/terminal", json={"kind": "nobody"})
    assert r.status_code == 400
