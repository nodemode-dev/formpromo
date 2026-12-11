import os

import pytest

from app.agent import agent_lookup as lk


@pytest.fixture
def no_shell(monkeypatch):
    monkeypatch.setattr(lk, "shell_path", lambda *a, **k: ([], "your shell (stand-in)"))


def make_program(path, body="#!/bin/sh\n"):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(body)
    path.chmod(0o755)
    return path


def test_install_picks_the_command_for_the_platform():
    assert lk.install("claude", "linux") == lk.PROGRAMS["claude"]["install"]
    assert lk.install("claude", "win32") == lk.PROGRAMS["claude"]["install_windows"]
    assert lk.install("codex", "win32") == lk.PROGRAMS["codex"]["install"]


def test_windows_detects_the_platform_name():
    assert lk.windows("win32") is True
    assert lk.windows("linux") is False
    assert lk.windows("darwin") is False


def test_runnable_needs_an_executable_file_except_on_windows(tmp_path):
    plain = tmp_path / "plain"
    plain.write_text("x")
    plain.chmod(0o644)
    prog = make_program(tmp_path / "prog")
    assert lk.runnable(prog, "linux") is True
    assert lk.runnable(plain, "linux") is False
    assert lk.runnable(plain, "win32") is True
    assert lk.runnable(tmp_path, "win32") is False
    assert lk.runnable(tmp_path / "missing", "linux") is False


def test_short_replaces_the_home_prefix_only_on_a_folder_boundary():
    assert lk.short("/home/u/bin/x", "/home/u") == "~/bin/x"
    assert lk.short("/home/u", "/home/u") == "~"
    assert lk.short("/home/user2/bin", "/home/u") == "/home/user2/bin"
    assert lk.short("/bin/x", os.sep) == "/bin/x"


def test_versions_sorts_numerically_newest_first(tmp_path):
    for name in ("v9.1.0", "v10.0.0", "v18.2.1", "notes"):
        (tmp_path / name).mkdir()
    (tmp_path / "file.txt").write_text("x")
    out = lk._versions(tmp_path, "bin")
    assert [p.parent.name for p in out] == ["v18.2.1", "v10.0.0", "v9.1.0", "notes"]
    assert all(p.name == "bin" for p in out)
    assert lk._versions(tmp_path / "missing") == []


def test_folders_follow_package_manager_variables_and_home(tmp_path):
    env = {"NPM_CONFIG_PREFIX": "/opt/npm", "VOLTA_HOME": "/opt/volta"}
    out = lk.folders("claude", tmp_path, env, "linux")
    assert out[0] == lk.Path("/opt/npm/bin")
    assert lk.Path("/opt/volta/bin") in out
    assert tmp_path / ".claude" / "local" in out
    assert lk.Path("/usr/local/bin") in out
    assert len(out) == len(set(out))


def test_folders_on_windows_use_appdata_roots(tmp_path):
    env = {"LOCALAPPDATA": str(tmp_path / "L"), "APPDATA": str(tmp_path / "R")}
    out = lk.folders("claude", tmp_path, env, "win32")
    assert tmp_path / "L" / "Programs" / "claude" in out
    assert tmp_path / "R" / "Programs" / "claude" in out
    assert lk.Path("/usr/local/bin") not in out


def test_candidates_add_windows_endings(tmp_path):
    out = lk.candidates("codex", tmp_path, {"LOCALAPPDATA": str(tmp_path / "L")}, "win32")
    names = {p.name for p in out}
    assert {"codex.exe", "codex.cmd", "codex.bat"} <= names


def test_find_prefers_a_runnable_setting(tmp_path, no_shell):
    prog = make_program(tmp_path / "mine" / "claude")
    found = lk.find("claude", setting=str(prog), env={"PATH": ""}, home=tmp_path, platform="linux")
    assert (found.path, found.how, found.state) == (str(prog), "setting", "found")


def test_find_records_a_bad_setting_and_uses_the_override(tmp_path, no_shell):
    prog = make_program(tmp_path / "dev" / "claude")
    env = {"PATH": "", "DEV_CLAUDE": str(prog)}
    found = lk.find("claude", setting=str(tmp_path / "nope"), override_vars=("DEV_CLAUDE",), env=env, home=tmp_path, platform="linux")
    assert found.how == "override" and found.path == str(prog)
    assert "not a program that can run" in found.looked[0]


def test_find_looks_on_path_then_known_folders(tmp_path, no_shell):
    on_path = make_program(tmp_path / "p" / "codex")
    found = lk.find("codex", env={"PATH": str(tmp_path / "p")}, home=tmp_path, platform="linux")
    assert found.how == "path" and found.path == str(on_path)
    in_home = make_program(tmp_path / ".local" / "bin" / "claude")
    found = lk.find("claude", env={"PATH": ""}, home=tmp_path, platform="linux")
    assert found.how == "folder" and found.path == str(in_home)


def test_find_refuses_a_generic_name_whose_real_path_is_not_the_program(tmp_path, no_shell):
    make_program(tmp_path / "p" / "agent")
    found = lk.find("cursor", env={"PATH": str(tmp_path / "p")}, home=tmp_path / "h", platform="linux")
    assert found.path != str(tmp_path / "p" / "agent")


def test_find_reports_where_it_looked_when_missing(tmp_path, no_shell):
    found = lk.find("antigravity", setting="", env={"PATH": ""}, home=tmp_path / "h", platform="linux")
    assert found.state == "missing" and found.path is None
    assert found.looked[0] == "your setting (empty)"
    assert found.looked[1] == "PATH (empty)"
    assert found.looked[-1] == "your shell (stand-in)"


@pytest.mark.parametrize("word,fish,want", [
    ("plain/path-1.0", False, "plain/path-1.0"),
    ("has space", False, "'has space'"),
    ("it's", False, "'it'\"'\"'s'"),
    ("it's", True, "'it\\'s'"),
    ("", False, "''"),
])
def test_quote_protects_words_for_the_shell(word, fish, want):
    assert lk._quote(word, fish) == want


def test_start_argv_runs_through_the_login_shell_on_unix():
    argv = lk.start_argv(["/x/claude", "--version", "a b"], {"SHELL": "/bin/zsh"}, "linux")
    assert argv == ["/bin/zsh", "-l", "-c", "exec /x/claude --version 'a b'"]


def test_start_argv_on_windows_wraps_batch_files_only():
    env = {"COMSPEC": "C:\\cmd.exe"}
    assert lk.start_argv(["C:\\a\\codex.CMD", "-v"], env, "win32") == ["C:\\cmd.exe", "/c", "C:\\a\\codex.CMD", "-v"]
    assert lk.start_argv(["C:\\a\\codex.exe"], env, "win32") == ["C:\\a\\codex.exe"]


NPM_SHIM = ('@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\nSETLOCAL\r\nCALL :find_dp0\r\n'
            'IF EXIST "%dp0%\\node.exe" (\r\n  SET "_prog=%dp0%\\node.exe"\r\n) ELSE (\r\n  SET "_prog=node"\r\n)\r\n'
            'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\pkg\\cli.js" %*\r\n')


def test_start_argv_on_windows_runs_an_npm_shim_through_its_node_without_the_interpreter(tmp_path):
    shim = tmp_path / "claude.cmd"
    shim.write_text(NPM_SHIM)
    (tmp_path / "node.exe").write_text("")
    target = tmp_path / "node_modules" / "pkg" / "cli.js"
    target.parent.mkdir(parents=True)
    target.write_text("")
    prompt = 'make it say "fast & simple'
    argv = lk.start_argv([str(shim), prompt], {"COMSPEC": "C:\\cmd.exe"}, "win32")
    assert argv == [str(tmp_path / "node.exe"), str(target), prompt]


def test_start_argv_on_windows_runs_a_shim_that_names_an_exe_directly(tmp_path):
    shim = tmp_path / "codex.cmd"
    shim.write_text('@ECHO off\r\n"%~dp0\\node_modules\\pkg\\bin\\codex.exe"   %*\r\n')
    target = tmp_path / "node_modules" / "pkg" / "bin" / "codex.exe"
    target.parent.mkdir(parents=True)
    target.write_text("")
    assert lk.start_argv([str(shim), "-v"], {}, "win32") == [str(target), "-v"]


@pytest.mark.parametrize("word", ['say "hi & bye', "a\nb", "tab\x00", "100%", "%PATH%", "a&b", "x|y", "a>b", "a<b", "(x)", "a^b", "wow!",
                                  'a"b', "del\x7f", "esc\x1b", "fast & simple", "two words (x)", "say hi!", "50 %", 'a "b" c'])
def test_start_argv_on_windows_refuses_words_the_interpreter_would_act_on(tmp_path, word):
    shim = tmp_path / "tool.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    with pytest.raises(lk.CommandLineRefused, match="standard input or a file"):
        lk.start_argv([str(shim), word], {"COMSPEC": "C:\\cmd.exe"}, "win32")


def test_start_argv_on_windows_refuses_a_program_path_the_interpreter_would_act_on(tmp_path):
    folder = tmp_path / "a&b"
    folder.mkdir()
    shim = folder / "tool.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    with pytest.raises(lk.CommandLineRefused):
        lk.start_argv([str(shim), "-v"], {"COMSPEC": "C:\\cmd.exe"}, "win32")


def test_start_argv_on_windows_passes_plain_words_with_spaces_to_the_interpreter(tmp_path):
    shim = tmp_path / "tool.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    argv = lk.start_argv([str(shim), "two words", "plain"], {"COMSPEC": "C:\\cmd.exe"}, "win32")
    assert argv == ["C:\\cmd.exe", "/c", str(shim), "two words", "plain"]


def test_start_argv_on_windows_skips_the_interpreter_for_an_npm_shim_even_with_special_words(tmp_path):
    shim = tmp_path / "agent.CMD"
    shim.write_text(NPM_SHIM)
    (tmp_path / "node.exe").write_text("")
    target = tmp_path / "node_modules" / "pkg" / "cli.js"
    target.parent.mkdir(parents=True)
    target.write_text("")
    words = ["100% & (more)!", 'a "quoted" ^word', "line\nbreak"]
    argv = lk.start_argv([str(shim), *words], {"COMSPEC": "C:\\cmd.exe"}, "win32")
    assert argv == [str(tmp_path / "node.exe"), str(target), *words]
    assert "C:\\cmd.exe" not in argv


def test_start_argv_on_windows_uses_node_from_path_when_none_is_beside_the_shim(tmp_path):
    shim = tmp_path / "bin" / "agent.cmd"
    shim.parent.mkdir()
    shim.write_text(NPM_SHIM)
    target = tmp_path / "bin" / "node_modules" / "pkg" / "cli.js"
    target.parent.mkdir(parents=True)
    target.write_text("")
    node = make_program(tmp_path / "tools" / "node")
    argv = lk.start_argv([str(shim), "a & b"], {"PATH": str(node.parent)}, "win32")
    assert argv == [str(node), str(target), "a & b"]


def test_start_argv_on_windows_falls_back_to_the_guarded_interpreter_when_the_shim_target_is_missing(tmp_path):
    shim = tmp_path / "agent.cmd"
    shim.write_text(NPM_SHIM)
    with pytest.raises(lk.CommandLineRefused):
        lk.start_argv([str(shim), "a & b"], {"COMSPEC": "C:\\cmd.exe", "PATH": ""}, "win32")
    assert lk.start_argv([str(shim), "-v"], {"COMSPEC": "C:\\cmd.exe", "PATH": ""}, "win32") == ["C:\\cmd.exe", "/c", str(shim), "-v"]


@pytest.mark.parametrize("words", [["fast & simple"], ["a&b"], ["-v"]])
def test_start_argv_on_windows_refuses_quoted_or_special_words_after_a_quoted_program_path(tmp_path, words):
    folder = tmp_path / "with space" / ("x (86)" if words == ["-v"] else "plain")
    folder.mkdir(parents=True)
    shim = folder / "tool.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    with pytest.raises(lk.CommandLineRefused):
        lk.start_argv([str(shim), *words], {"COMSPEC": "C:\\cmd.exe"}, "win32")


def test_start_argv_on_windows_takes_a_spaced_word_after_a_spaced_program_path_only_by_its_short_name(tmp_path):
    folder = tmp_path / "with space" / "plain"
    folder.mkdir(parents=True)
    shim = folder / "tool.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    short = lk.short_name(str(shim))
    if short == str(shim):
        with pytest.raises(lk.CommandLineRefused):
            lk.start_argv([str(shim), "two words"], {"COMSPEC": "C:\\cmd.exe"}, "win32")
    else:
        assert lk.start_argv([str(shim), "two words"], {"COMSPEC": "C:\\cmd.exe"}, "win32") == ["C:\\cmd.exe", "/c", short, "two words"]


def test_start_argv_on_windows_passes_plain_words_after_a_quoted_program_path(tmp_path):
    folder = tmp_path / "with space"
    folder.mkdir()
    shim = folder / "tool.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    argv = lk.start_argv([str(shim), "--version", "plain"], {"COMSPEC": "C:\\cmd.exe"}, "win32")
    assert argv == ["C:\\cmd.exe", "/c", str(shim), "--version", "plain"]


def test_start_argv_on_windows_reads_a_shim_written_in_capitals(tmp_path):
    shim = tmp_path / "codex.cmd"
    shim.write_text('@ECHO OFF\r\n"%~DP0\\bin\\codex.exe" %*\r\n')
    target = tmp_path / "bin" / "codex.exe"
    target.parent.mkdir()
    target.write_text("")
    assert lk.start_argv([str(shim), "a & b"], {}, "win32") == [str(target), "a & b"]


def test_a_refused_word_reads_as_a_program_that_does_not_start(tmp_path, monkeypatch):
    shim = tmp_path / "a&b.cmd"
    shim.write_text("@echo off\r\nsomething %*\r\n")
    monkeypatch.setattr(lk, "child_env", lambda *a, **k: {})
    found = lk.check(lk.Found("codex", "Codex", path=str(shim), state="found"), {}, platform="win32", fresh=True)
    assert found.state == "broken" and "standard input or a file" in found.error


def test_version_and_last_line_pick_the_useful_text():
    assert lk._version("claude 2.1.0 (Claude Code)") == "2.1.0"
    assert lk._version("nodigits here") == "nodigits"
    assert lk._version("") is None
    assert lk._last_line("a\n\n  boom  \n\n") == "boom"
    assert lk._last_line("") == ""
    assert len(lk._last_line("x" * 1000)) == 300


def test_check_records_runs_and_broken_without_starting_anything(tmp_path, monkeypatch):
    prog = make_program(tmp_path / "claude")
    lk.forget()
    calls = []

    def fake_run(cmd, env, timeout, platform):
        calls.append(cmd)
        return lk.subprocess.CompletedProcess(cmd, 0, stdout="1.2.3 (x)\n", stderr="")

    monkeypatch.setattr(lk, "run", fake_run)
    found = lk.check(lk.Found("claude", "Claude Code", path=str(prog)), env={})
    assert (found.state, found.version) == ("runs", "1.2.3")
    lk.check(lk.Found("claude", "Claude Code", path=str(prog)), env={})
    assert len(calls) == 1

    monkeypatch.setattr(lk, "run", lambda cmd, env, timeout, platform: lk.subprocess.CompletedProcess(cmd, 3, stdout="", stderr="bad lib\n"))
    found = lk.check(lk.Found("claude", "Claude Code", path=str(prog)), env={}, fresh=True)
    assert (found.state, found.error) == ("broken", "bad lib")
    lk.forget()


def test_check_leaves_an_unfound_program_alone():
    found = lk.Found("codex", "Codex")
    assert lk.check(found).state == "missing"


def test_sentence_and_answer_describe_each_state():
    missing = lk.Found("codex", "Codex", looked=["PATH (empty)", "/a"])
    said = lk.sentence(missing, install="npm i x", otherwise="give its path")
    assert said.startswith("Codex was not found. Looked in: PATH (empty); /a.")
    assert "Install it with: npm i x, or give its path." in said
    broken = lk.Found("codex", "Codex", path="/b/codex", how="path", state="broken", error="no node")
    assert "does not start: no node" in lk.sentence(broken)
    runs = lk.Found("codex", "Codex", path="/b/codex", how="folder", state="runs", version="1.0")
    out = lk.answer(runs)
    assert out["installed"] is True and out["finding"] == "runs" and out["version"] == "1.0"
    assert lk.HOW["folder"] in out["said"]
    assert lk.answer(broken)["installed"] is False


def test_register_adds_a_program(monkeypatch):
    monkeypatch.setitem(lk.PROGRAMS, "zz", {})
    lk.register("zz", "Zed Zed", ["zz"], install="get zz")
    assert lk.PROGRAMS["zz"] == {"title": "Zed Zed", "names": ("zz",), "install": "get zz"}
    assert lk.install("zz", "linux") == "get zz"
