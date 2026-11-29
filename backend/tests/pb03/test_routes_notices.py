from app.engine import paths


def test_the_engine_serves_the_third_party_notices_as_text(client):
    res = client.get("/api/notices")
    assert res.status_code == 200 and res.headers["content-type"].startswith("text/plain")
    assert res.text.startswith("FormPromo third-party notices") and "python: fastapi " in res.text


def test_missing_notices_are_reported_not_invented(client, tmp_path, monkeypatch):
    monkeypatch.setattr(paths, "NOTICES", tmp_path / "none.txt")
    res = client.get("/api/notices")
    assert res.status_code == 404 and "not in this build" in res.json()["detail"]
