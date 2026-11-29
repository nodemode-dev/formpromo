import pytest

from app.agent import agent_lookup, claude_code


def test_wrap_on_windows_refuses_a_prompt_the_interpreter_would_split(tmp_path):
    shim = tmp_path / "claude.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    with pytest.raises(agent_lookup.UnsafeCommand):
        claude_code._wrap([str(shim), 'make the headline say "fast & simple'], "win32")


def test_wrap_on_windows_runs_the_npm_shim_target_with_the_prompt_unchanged(tmp_path):
    shim = tmp_path / "claude.cmd"
    shim.write_text('@ECHO off\r\n"%_prog%"  "%dp0%\\node_modules\\cc\\cli.js" %*\r\n')
    (tmp_path / "node.exe").write_text("")
    target = tmp_path / "node_modules" / "cc" / "cli.js"
    target.parent.mkdir(parents=True)
    target.write_text("")
    prompt = 'make the headline say "fast & simple'
    assert claude_code._wrap([str(shim), "--append-system-prompt", claude_code.NOTE, prompt], "win32") == [
        str(tmp_path / "node.exe"), str(target), "--append-system-prompt", claude_code.NOTE, prompt]


def test_wrap_on_windows_leaves_an_exe_alone():
    assert claude_code._wrap(["C:\\c\\claude.exe", 'a "b" & c'], "win32") == ["C:\\c\\claude.exe", 'a "b" & c']
