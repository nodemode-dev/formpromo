import pytest

from app.agent import agent_lookup, claude_code


def test_wrap_on_windows_refuses_a_prompt_the_interpreter_would_split(tmp_path):
    shim = tmp_path / "claude.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    with pytest.raises(agent_lookup.CommandLineRefused):
        claude_code._wrap([str(shim), 'make the headline say "fast & simple'], "win32")


def test_wrap_on_windows_runs_the_npm_shim_target_with_the_prompt_unchanged(tmp_path):
    shim = tmp_path / "claude.cmd"
    shim.write_text('@ECHO off\r\nSETLOCAL\r\nSET dp0=%~dp0\r\nIF EXIST "%dp0%\\node.exe" (\r\n  SET "_prog=%dp0%\\node.exe"\r\n) ELSE (\r\n'
                    '  SET "_prog=node"\r\n)\r\nendLocal & "%_prog%"  "%dp0%\\node_modules\\cc\\cli.js" %*\r\n')
    (tmp_path / "node.exe").write_text("")
    target = tmp_path / "node_modules" / "cc" / "cli.js"
    target.parent.mkdir(parents=True)
    target.write_text("")
    prompt = 'make the headline say "fast & simple'
    assert claude_code._wrap([str(shim), "--append-system-prompt", claude_code.NOTE, prompt], "win32") == [
        str(tmp_path / "node.exe"), str(target), "--append-system-prompt", claude_code.NOTE, prompt]


def test_wrap_on_windows_leaves_an_exe_alone():
    assert claude_code._wrap(["C:\\c\\claude.exe", 'a "b" & c'], "win32") == ["C:\\c\\claude.exe", 'a "b" & c']


def test_wrap_on_windows_runs_a_pnpm_shim_target_without_the_interpreter(tmp_path):
    shim = tmp_path / "claude.CMD"
    shim.write_text('@SETLOCAL\r\n@IF NOT DEFINED NODE_PATH (\r\n  @SET "NODE_PATH=C:\\pnpm\\node_modules"\r\n)\r\n'
                    '"%~dp0\\node.exe"  "%~dp0\\global\\cc\\cli.js" %*\r\n')
    (tmp_path / "node.exe").write_text("")
    target = tmp_path / "global" / "cc" / "cli.js"
    target.parent.mkdir(parents=True)
    target.write_text("")
    prompt = 'make the headline say "fast & simple'
    assert claude_code._wrap([str(shim), prompt], "win32") == [str(tmp_path / "node.exe"), str(target), prompt]


def test_wrap_off_windows_runs_through_the_shell(monkeypatch):
    monkeypatch.setenv("SHELL", "/bin/zsh")
    assert claude_code._wrap(["/x/claude", "a b"], "darwin") == ["/bin/zsh", "-l", "-c", "exec /x/claude 'a b'"]
