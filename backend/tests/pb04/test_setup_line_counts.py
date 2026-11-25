import pytest

from pb04_helpers import load


@pytest.fixture()
def lc(tmp_path, monkeypatch):
    mod = load("setup/line_counts.py", "pb04_line_counts")
    monkeypatch.setattr(mod, "ROOT", tmp_path)
    monkeypatch.setenv("GIT_CEILING_DIRECTORIES", str(tmp_path.parent))
    return mod


def put(root, rel, text):
    p = root / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8")
    return p


def row(rows, name):
    return next(r for r in rows if r[0] == name)


def test_count_ignores_blank_and_whitespace_only_lines(lc, tmp_path):
    f = put(tmp_path, "backend/app/a.py", "x = 1\n\n   \n\t\ny = 2\n")
    assert row(lc.count([f]), "Engine service (Python)") == ("Engine service (Python)", 1, 2)


def test_count_assigns_files_by_folder_and_extension(lc, tmp_path):
    py = put(tmp_path, "backend/app/a.py", "a\nb\n")
    ts = put(tmp_path, "frontend/src/a.ts", "a\n")
    css = put(tmp_path, "frontend/src/styles/a.css", "a\nb\nc\n")
    rows = lc.count([py, ts, css])
    assert row(rows, "Engine service (Python)")[1:] == (1, 2)
    assert row(rows, "Interface (TypeScript)")[1:] == (1, 1)
    assert row(rows, "Interface styles (CSS)")[1:] == (1, 3)


def test_count_skips_files_with_wrong_extension_for_their_area(lc, tmp_path):
    f = put(tmp_path, "backend/app/readme.txt", "a\nb\n")
    assert row(lc.count([f]), "Engine service (Python)")[1:] == (0, 0)


def test_count_accepts_single_file_roots(lc, tmp_path):
    f = put(tmp_path, "backend/formpromo_engine.py", "a\nb\n")
    assert row(lc.count([f]), "Engine service (Python)")[1:] == (1, 2)


def test_count_extensionless_cli_launchers_count_as_setup(lc, tmp_path):
    f = put(tmp_path, "formpromo", "#!/bin/sh\necho hi\n")
    assert row(lc.count([f]), "Setup and CLI")[1:] == (1, 2)


def test_count_does_not_match_a_sibling_folder_with_the_same_prefix(lc, tmp_path):
    f = put(tmp_path, "backend/app_extra/a.py", "a\n")
    assert row(lc.count([f]), "Engine service (Python)")[1:] == (0, 0)


def test_count_skips_missing_and_undecodable_files(lc, tmp_path):
    bad = tmp_path / "setup" / "bin.py"
    bad.parent.mkdir(parents=True)
    bad.write_bytes(b"\xff\xfe\x80")
    assert row(lc.count([bad, tmp_path / "setup" / "gone.py"]), "Setup and CLI")[1:] == (0, 0)


def test_count_css_under_the_interface_folder_is_not_typescript(lc, tmp_path):
    css = put(tmp_path, "frontend/src/styles/a.css", "a\n")
    assert row(lc.count([css]), "Interface (TypeScript)")[1:] == (0, 0)


def test_count_returns_one_row_per_area_in_order(lc):
    rows = lc.count([])
    assert [r[0] for r in rows] == [a[0] for a in lc.AREAS]
    assert all(r[1:] == (0, 0) for r in rows)


def test_table_formats_thousands_and_totals(lc):
    text = lc.table([("A", 2, 1500), ("B", 3, 25)])
    lines = text.split("\n")
    assert lines[0] == "| Area | Files | Lines |"
    assert lines[1] == "| --- | ---: | ---: |"
    assert lines[2] == "| A | 2 | 1,500 |"
    assert lines[-1] == "| Total | 5 | 1,525 |"


def test_readme_table_extracts_only_the_code_size_section(lc):
    text = "# T\n| x | y |\n\n## Code size\n\nintro\n| Area | Files |\n| --- | --- |\n| A | 1 |\n\n## Next\n| other | row |\n"
    assert lc.readme_table(text) == "| Area | Files |\n| --- | --- |\n| A | 1 |"


def test_readme_table_without_heading_or_rows_is_none(lc):
    assert lc.readme_table("# T\nno table\n") is None
    assert lc.readme_table("## Code size\n\njust prose\n") is None


def test_readme_table_runs_to_end_when_last_section(lc):
    assert lc.readme_table("## Code size\n| a |\n| b |") == "| a |\n| b |"


def test_tracked_fallback_lists_files_outside_dot_git(lc, tmp_path):
    put(tmp_path, "setup/a.py", "x")
    put(tmp_path, ".git/HEAD", "x")
    names = sorted(p.relative_to(tmp_path).as_posix() for p in lc.tracked())
    assert names == ["setup/a.py"]


def test_main_without_flags_prints_table(lc, tmp_path, capsys):
    put(tmp_path, "setup/a.py", "a\nb\n")
    assert lc.main([]) == 0
    out = capsys.readouterr().out
    assert "| Setup and CLI | 1 | 2 |" in out
    assert "| Total | 1 | 2 |" in out


def test_main_check_in_step_returns_zero(lc, tmp_path, capsys):
    put(tmp_path, "setup/a.py", "a\nb\n")
    table = lc.table(lc.count(lc.tracked()))
    put(tmp_path, "README.md", f"# R\n\n## Code size\n\n{table}\n\n## Other\n")
    assert lc.main(["--check"]) == 0
    assert "README in step" in capsys.readouterr().out


def test_main_check_detects_stale_table(lc, tmp_path, capsys):
    put(tmp_path, "setup/a.py", "a\nb\n")
    table = lc.table(lc.count(lc.tracked()))
    put(tmp_path, "setup/b.py", "c\n")
    put(tmp_path, "README.md", f"## Code size\n\n{table}\n")
    assert lc.main(["--check"]) == 1
    assert "out of date" in capsys.readouterr().out


def test_main_check_without_readme_table_fails(lc, tmp_path, capsys):
    put(tmp_path, "README.md", "# nothing here\n")
    assert lc.main(["--check"]) == 1
    assert "no ## Code size table" in capsys.readouterr().out


def test_main_unknown_flag_prints_usage_and_returns_two(lc, capsys):
    assert lc.main(["--bogus"]) == 2
    assert "--check" in capsys.readouterr().out
