import subprocess
import sys

import pytest

from pb04_helpers import REPO, load

HOME = "/" + "home" + "/" + "dev" + "/"
MAC = "/" + "Users" + "/" + "dev" + "/"
ROOTDIR = "/" + "root" + "/"
SCRATCH = "/" + "tmp" + "/" + "claude-123" + "/"
WIN = "C:" + "\\" + "Users" + "\\" + "dev"


@pytest.fixture()
def pc(tmp_path, monkeypatch):
    mod = load("setup/paths_check.py", "pb04_paths_check")
    monkeypatch.setattr(mod, "ROOT", tmp_path)
    monkeypatch.setenv("GIT_CEILING_DIRECTORIES", str(tmp_path.parent))
    return mod


def put(root, rel, text):
    p = root / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8")


@pytest.mark.parametrize("text", [
    f"open('{HOME}x')",
    f"cd {MAC}proj",
    f"ls {ROOTDIR}.ssh",
    f"out = '{SCRATCH}frames'",
    f"p = '{WIN}\\Desktop'",
    "p = '/private/tmp/x'",
    "p = '/private/var/folders'",
])
def test_pattern_matches_fixed_paths(pc, text):
    assert pc.FIXED.search(text)


@pytest.mark.parametrize("text", [
    "p = '~/work/x'",
    "url = 'https://example.com/home/page/'",
    "p = 'src/home/dev/x'",
    "p = '/homework/x/'",
])
def test_pattern_ignores_relative_and_embedded_lookalikes(pc, text):
    assert not pc.FIXED.search(text)


def test_findings_reports_file_line_and_trimmed_text(pc, tmp_path):
    put(tmp_path, "scripts/run.py", f"a = 1\nroot = '{HOME}film'\n")
    found = pc.findings(["scripts/run.py"])
    assert len(found) == 1
    assert found[0].startswith("scripts/run.py:2: " + HOME)
    assert f"root = '{HOME}film'" in found[0]


def test_findings_truncates_long_lines_to_120_characters(pc, tmp_path):
    put(tmp_path, "a.py", f"x = '{HOME}" + "y" * 400 + "'\n")
    found = pc.findings(["a.py"])
    text = found[0].split("  ", 1)[1]
    assert len(text) == 120


def test_findings_skips_markdown_media_and_lockfiles(pc, tmp_path):
    for name in ("a.md", "b.PNG", "c.svg", "d.lock", "e.mp4", "f.woff2"):
        put(tmp_path, name, f"{HOME}x\n")
    assert pc.findings(["a.md", "b.PNG", "c.svg", "d.lock", "e.mp4", "f.woff2"]) == []


def test_findings_skips_allowed_files_only_by_exact_name(pc, tmp_path):
    put(tmp_path, "pipeline/capture/mcp_tools.json", f'"{HOME}x"\n')
    put(tmp_path, "other/mcp_tools.json", f'"{HOME}x"\n')
    found = pc.findings(["pipeline/capture/mcp_tools.json", "other/mcp_tools.json"])
    assert [f.split(":")[0] for f in found] == ["other/mcp_tools.json"]


def test_findings_ignores_missing_and_undecodable_files(pc, tmp_path):
    (tmp_path / "bin.txt").write_bytes(b"\xff\xfe\x80\x81")
    assert pc.findings(["bin.txt", "gone.py"]) == []


def test_findings_one_entry_per_offending_line(pc, tmp_path):
    put(tmp_path, "a.sh", f"{HOME}a {MAC}b\nclean\n{ROOTDIR}c\n")
    found = pc.findings(["a.sh"])
    assert [f.split(":")[1] for f in found] == ["1", "3"]


def test_tracked_fallback_walks_tree_without_git_and_node_modules(pc, tmp_path):
    put(tmp_path, "a.py", "x")
    put(tmp_path, "sub/b.py", "x")
    put(tmp_path, "node_modules/c.py", "x")
    put(tmp_path, ".git/config", "x")
    assert sorted(pc.tracked()) == ["a.py", "sub/b.py"]


def test_main_list_prints_allowed_files_and_skip_note(pc, capsys):
    assert pc.main(["--list"]) == 0
    out = capsys.readouterr().out
    assert "allowed: setup/paths_check.py" in out
    assert "skipped: Markdown and media files" in out


def test_main_clean_tree_returns_zero(pc, tmp_path, capsys):
    put(tmp_path, "a.py", "x = 1\n")
    assert pc.main([]) == 0
    assert "no fixed home or scratch paths" in capsys.readouterr().out


def test_main_with_hit_returns_one_and_uses_singular_noun(pc, tmp_path, capsys):
    put(tmp_path, "a.py", f"x = '{HOME}a'\n")
    assert pc.main([]) == 1
    cap = capsys.readouterr()
    assert "a.py:1:" in cap.out
    assert "1 fixed path:" in cap.err


def test_main_with_two_hits_uses_plural_noun(pc, tmp_path, capsys):
    put(tmp_path, "a.py", f"x = '{HOME}a'\ny = '{MAC}b'\n")
    assert pc.main([]) == 1
    assert "2 fixed paths:" in capsys.readouterr().err


def test_script_runs_as_a_program_over_the_real_repository_without_writing():
    run = subprocess.run([sys.executable, "-I", str(REPO / "setup" / "paths_check.py"), "--list"], capture_output=True, text=True)
    assert run.returncode == 0
    assert "allowed:" in run.stdout
