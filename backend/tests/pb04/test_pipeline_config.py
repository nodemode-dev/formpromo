import json
import os
import subprocess
import sys

import pytest

from pb04_helpers import REPO, load

ROOTS = {
    "src": "{workspace}/src", "rec": "{workspace}/rec", "audio": "{workspace}/audio", "film": "{workspace}/film",
    "deliver": "{workspace}/deliver", "capture": "{workspace}/capture", "previz": "{workspace}/previz",
    "app_repo": "{workspace}/app", "app_logo": "{workspace}/logo.svg",
}


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    for key in list(os.environ):
        if key.startswith("FORMPROMO_"):
            monkeypatch.delenv(key)
    monkeypatch.setenv("HOME", str(tmp_path / "home"))
    monkeypatch.setenv("USERPROFILE", str(tmp_path / "home"))


def write_config(folder, **over):
    data = {"format": "formpromo-config", "format_version": 1, "workspace": "ws", "roots": dict(ROOTS)}
    data.update(over)
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "formpromo.config.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


def load_config(path, monkeypatch):
    monkeypatch.setenv("FORMPROMO_CONFIG", str(path))
    return load("pipeline/config.py", "pb04_pipeline_config")


def test_relative_workspace_resolves_beside_the_config_file(tmp_path, monkeypatch):
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    assert cfg.WORKSPACE == str((tmp_path / "conf" / "ws").resolve())


def test_roots_substitute_workspace_placeholder(tmp_path, monkeypatch):
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    ws = cfg.WORKSPACE
    assert cfg.SRC == f"{ws}/src"
    assert cfg.REC == f"{ws}/rec"
    assert cfg.APP_LOGO == f"{ws}/logo.svg"
    assert cfg.ROOTS["capture"] == f"{ws}/capture"


def test_every_named_root_constant_is_exposed(tmp_path, monkeypatch):
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    assert (cfg.SRC, cfg.REC, cfg.AUDIO, cfg.FILM) == (cfg.ROOTS["src"], cfg.ROOTS["rec"], cfg.ROOTS["audio"], cfg.ROOTS["film"])
    assert (cfg.DELIVER, cfg.CAPTURE, cfg.PREVIZ, cfg.APP_REPO) == (cfg.ROOTS["deliver"], cfg.ROOTS["capture"], cfg.ROOTS["previz"], cfg.ROOTS["app_repo"])


def test_absolute_workspace_in_config_is_kept(tmp_path, monkeypatch):
    target = tmp_path / "elsewhere"
    cfg = load_config(write_config(tmp_path / "conf", workspace=str(target)), monkeypatch)
    assert cfg.WORKSPACE == str(target)
    assert cfg.SRC == f"{target}/src"


def test_workspace_env_overrides_config_and_expands_home(tmp_path, monkeypatch):
    monkeypatch.setenv("FORMPROMO_WORKSPACE", "~/films")
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    assert cfg.WORKSPACE == str(tmp_path / "home" / "films")
    assert cfg.REC == f"{tmp_path / 'home' / 'films'}/rec"


def test_relative_workspace_env_resolves_beside_the_config_file(tmp_path, monkeypatch):
    monkeypatch.setenv("FORMPROMO_WORKSPACE", "other")
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    assert cfg.WORKSPACE == str((tmp_path / "conf" / "other").resolve())


def test_empty_workspace_env_falls_back_to_config(tmp_path, monkeypatch):
    monkeypatch.setenv("FORMPROMO_WORKSPACE", "")
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    assert cfg.WORKSPACE.endswith("ws")


def test_single_root_env_override_wins_over_template(tmp_path, monkeypatch):
    monkeypatch.setenv("FORMPROMO_REC", str(tmp_path / "recordings"))
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    assert cfg.REC == str(tmp_path / "recordings")
    assert cfg.SRC.endswith("/src")


def test_root_env_override_expands_home_and_is_case_mapped(tmp_path, monkeypatch):
    monkeypatch.setenv("FORMPROMO_APP_REPO", "~/code/app")
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    assert cfg.APP_REPO == str(tmp_path / "home" / "code" / "app")


def test_empty_root_override_is_ignored(tmp_path, monkeypatch):
    monkeypatch.setenv("FORMPROMO_FILM", "")
    cfg = load_config(write_config(tmp_path / "conf"), monkeypatch)
    assert cfg.FILM.endswith("/film")


def test_root_value_with_tilde_expands_to_home(tmp_path, monkeypatch):
    roots = {**ROOTS, "src": "~/source"}
    cfg = load_config(write_config(tmp_path / "conf", roots=roots), monkeypatch)
    assert cfg.SRC == str(tmp_path / "home" / "source")


@pytest.mark.parametrize("over", [{"format": "other"}, {"format_version": 2}, {"format_version": "1"}])
def test_wrong_format_or_version_exits_with_message(tmp_path, monkeypatch, over):
    path = write_config(tmp_path / "conf", **over)
    with pytest.raises(SystemExit) as e:
        load_config(path, monkeypatch)
    assert "is not a formpromo config" in str(e.value)
    assert str(path) in str(e.value)


def test_missing_format_fields_exit_with_message(tmp_path, monkeypatch):
    path = tmp_path / "conf" / "formpromo.config.json"
    path.parent.mkdir()
    path.write_text(json.dumps({"workspace": "ws", "roots": ROOTS}), encoding="utf-8")
    with pytest.raises(SystemExit):
        load_config(path, monkeypatch)


def test_malformed_json_raises_decode_error(tmp_path, monkeypatch):
    path = tmp_path / "conf" / "formpromo.config.json"
    path.parent.mkdir()
    path.write_text("{ not json", encoding="utf-8")
    with pytest.raises(json.JSONDecodeError):
        load_config(path, monkeypatch)


def test_missing_config_file_raises_file_not_found(tmp_path, monkeypatch):
    with pytest.raises(FileNotFoundError):
        load_config(tmp_path / "none.json", monkeypatch)


def test_repository_config_loads_with_workspace_inside_the_repository(monkeypatch):
    monkeypatch.delenv("FORMPROMO_CONFIG", raising=False)
    cfg = load("pipeline/config.py", "pb04_pipeline_config_real")
    assert cfg.WORKSPACE == str((REPO / "workspace").resolve())
    assert cfg.SRC == f"{cfg.WORKSPACE}/src"
    assert {"src", "rec", "audio", "film", "deliver", "capture", "previz", "app_repo", "app_logo"} <= set(cfg.ROOTS)


def run_cli(tmp_path, *args, **env):
    full = {k: v for k, v in os.environ.items() if not k.startswith("FORMPROMO_")}
    full.update({"HOME": str(tmp_path / "home"), "FORMPROMO_CONFIG": str(write_config(tmp_path / "conf"))}, **env)
    return subprocess.run([sys.executable, str(REPO / "pipeline" / "config.py"), *args], capture_output=True, text=True, env=full)


def test_cli_prints_workspace(tmp_path):
    run = run_cli(tmp_path, "workspace")
    assert run.returncode == 0
    assert run.stdout.strip() == str((tmp_path / "conf" / "ws").resolve())


def test_cli_prints_a_named_root(tmp_path):
    run = run_cli(tmp_path, "audio")
    assert run.returncode == 0
    assert run.stdout.strip() == f"{(tmp_path / 'conf' / 'ws').resolve()}/audio"


def test_cli_honours_root_override_environment(tmp_path):
    run = run_cli(tmp_path, "film", FORMPROMO_FILM=str(tmp_path / "out"))
    assert run.stdout.strip() == str(tmp_path / "out")


def test_cli_rejects_unknown_name_with_usage(tmp_path):
    run = run_cli(tmp_path, "nonsense")
    assert run.returncode != 0
    assert "usage: python3 pipeline/config.py workspace|src|" in run.stderr


def test_cli_rejects_missing_and_extra_arguments(tmp_path):
    assert run_cli(tmp_path).returncode != 0
    assert run_cli(tmp_path, "src", "rec").returncode != 0
