import math
import subprocess
import sys

import pytest

from pb04_helpers import REPO, load

SCRIPT = REPO / "setup" / "lint_text.py"
EMOJI = "\U0001F600"
EM = chr(0x2014)


@pytest.fixture(scope="module")
def lt():
    return load("setup/lint_text.py", "pb04_lint_text")


def star_path(points, outer, inner, cx=50.0, cy=50.0):
    coords = []
    for i in range(points * 2):
        r = outer if i % 2 == 0 else inner
        a = math.pi * i / points
        coords.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return "M" + " L".join(f"{x:.3f} {y:.3f}" for x, y in coords) + " Z"


def put(root, rel, text):
    p = root / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(text, bytes):
        p.write_bytes(text)
    else:
        p.write_text(text, encoding="utf-8")
    return p


def test_pictographic_flags_emoji_and_variation_selector(lt):
    assert lt.pictographic(ord(EMOJI))
    assert lt.pictographic(0xFE0F)
    assert lt.pictographic(0x200D)
    assert lt.pictographic(0x2B50)


def test_pictographic_allows_plain_text_and_whitelisted_marks(lt):
    assert not lt.pictographic(ord("a"))
    assert not lt.pictographic(0x2318)
    assert not lt.pictographic(0x2713)
    assert not lt.pictographic(0x2718)
    assert not lt.pictographic(ord(EM))


def test_pictographic_range_edges(lt):
    assert lt.pictographic(0x1F000) and lt.pictographic(0x1FAFF)
    assert not lt.pictographic(0x1FB00)
    assert lt.pictographic(0x2600) and lt.pictographic(0x27BF)
    assert not lt.pictographic(0x2B51)


def test_outlines_absolute_polygon_drops_closing_command(lt):
    assert lt.outlines("M0 0 L10 0 L10 10 Z") == [[(0.0, 0.0), (10.0, 0.0), (10.0, 10.0)]]


def test_outlines_relative_commands_accumulate_from_current_point(lt):
    assert lt.outlines("m1 1 l2 0 l0 2z") == [[(1.0, 1.0), (3.0, 1.0), (3.0, 3.0)]]


def test_outlines_implicit_lineto_after_moveto(lt):
    assert lt.outlines("M0 0 10 0 10 10 0 10") == [[(0.0, 0.0), (10.0, 0.0), (10.0, 10.0), (0.0, 10.0)]]


def test_outlines_horizontal_and_vertical_and_second_subpath(lt):
    shapes = lt.outlines("M0 0 H5 V5 h-5 z M20 20 L30 30")
    assert shapes == [[(0.0, 0.0), (5.0, 0.0), (5.0, 5.0), (0.0, 5.0)], [(20.0, 20.0), (30.0, 30.0)]]


def test_outlines_cubic_includes_control_points(lt):
    assert lt.outlines("M0 0 C1 1 2 2 3 3") == [[(0.0, 0.0), (1.0, 1.0), (2.0, 2.0), (3.0, 3.0)]]


def test_outlines_relative_move_after_close_starts_from_subpath_start(lt):
    shapes = lt.outlines("M10 10 l5 0 l0 5 z m1 1 l2 0")
    assert shapes[1][0] == (11.0, 11.0)


def test_outlines_path_without_leading_command_is_treated_as_moveto(lt):
    assert lt.outlines("1 2 3 4") == [[(1.0, 2.0), (3.0, 4.0)]]


def test_outlines_empty_string_has_no_shapes(lt):
    assert lt.outlines("") == []


def test_star_outline_detects_five_point_star(lt):
    assert lt.star_shaped(star_path(5, 40, 15))


def test_star_outline_rejects_regular_polygon(lt):
    assert not lt.star_shaped(star_path(6, 30, 30))


def test_star_outline_rejects_mild_ratio_below_threshold(lt):
    assert not lt.star_shaped(star_path(5, 30, 20))


def test_star_outline_ratio_boundary_is_inclusive_at_one_point_eight(lt):
    assert lt.star_shaped(star_path(5, 36, 20))
    assert not lt.star_shaped(star_path(5, 35, 20))


def test_star_outline_needs_at_least_eight_points(lt):
    assert not lt.star_shaped(star_path(3, 40, 10))
    assert lt.star_shaped(star_path(4, 40, 10))


def test_star_outline_ignores_duplicate_closing_point(lt):
    pts = [(50 + (40 if i % 2 == 0 else 10) * math.cos(math.pi * i / 4), 50 + (40 if i % 2 == 0 else 10) * math.sin(math.pi * i / 4)) for i in range(8)]
    assert lt.star_outline(pts)
    assert lt.star_outline(pts + [pts[0]])


def test_star_outline_odd_point_count_is_not_a_star(lt):
    pts = [(0, 0), (1, 9), (2, 0), (3, 9), (4, 0), (5, 9), (6, 0), (7, 9), (8, 0)]
    assert not lt.star_outline(pts)


def test_scan_reports_emoji_with_file_and_line(lt, tmp_path, capsys):
    put(tmp_path, "docs/a.md", f"ok\nbad {EMOJI} here\n")
    assert lt.scan(str(tmp_path)) == 1
    out = capsys.readouterr().out
    assert "docs/a.md:2: pictographic U+1F600" in out


def test_scan_counts_each_pictographic_character(lt, tmp_path):
    put(tmp_path, "a.py", f"x = '{EMOJI}{EMOJI}'\n")
    assert lt.scan(str(tmp_path)) == 2


def test_scan_em_dash_only_flagged_in_markdown(lt, tmp_path, capsys):
    put(tmp_path, "r.md", f"a {EM} b\n")
    put(tmp_path, "r.py", f"# a {EM} b\n")
    assert lt.scan(str(tmp_path)) == 1
    out = capsys.readouterr().out
    assert "r.md:1: em dash in Markdown" in out
    assert "r.py" not in out


def test_scan_clean_tree_has_no_findings(lt, tmp_path, capsys):
    put(tmp_path, "a.md", "plain - text\n")
    put(tmp_path, "b.ts", "const a = 1\n")
    assert lt.scan(str(tmp_path)) == 0
    assert capsys.readouterr().out == ""


def test_scan_skips_ignored_directories(lt, tmp_path):
    for d in ("node_modules", "dist", ".git", "workspace", "target", "__pycache__"):
        put(tmp_path, f"{d}/x.md", f"{EMOJI}\n")
    assert lt.scan(str(tmp_path)) == 0


def test_scan_skips_nested_ignored_directory_but_not_its_namesake_file(lt, tmp_path):
    put(tmp_path, "pkg/node_modules/x.md", f"{EMOJI}\n")
    put(tmp_path, "pkg/build.md", f"{EMOJI}\n")
    assert lt.scan(str(tmp_path)) == 1


def test_scan_exempts_terminal_transcript_page_only_at_its_path(lt, tmp_path):
    put(tmp_path, "pipeline/capture/term.html", f"{EMOJI}\n")
    assert lt.scan(str(tmp_path)) == 0
    put(tmp_path, "other/term.html", f"{EMOJI}\n")
    assert lt.scan(str(tmp_path)) == 1


def test_scan_ignores_unlisted_extensions_but_reads_extensionless_files(lt, tmp_path):
    put(tmp_path, "pic.png", f"{EMOJI}\n")
    put(tmp_path, "formpromo", f"#!/bin/sh\necho {EMOJI}\n")
    assert lt.scan(str(tmp_path)) == 1


def test_scan_skips_undecodable_files(lt, tmp_path):
    put(tmp_path, "bin.txt", b"\xff\xfe\x00\x80 not utf8")
    assert lt.scan(str(tmp_path)) == 0


def test_scan_flags_sparkle_icon_by_name_in_icon_set(lt, tmp_path, capsys):
    put(tmp_path, "frontend/src/ui/icons.ts", "export const icons = {\n  sparkle: '<path d=\"M0 0\"/>',\n  gear: '<path d=\"M0 0\"/>',\n}\n")
    assert lt.scan(str(tmp_path)) == 1
    assert "frontend/src/ui/icons.ts:2: sparkle icon" in capsys.readouterr().out


def test_scan_flags_star_shaped_icon_by_geometry(lt, tmp_path, capsys):
    d = star_path(5, 40, 12)
    put(tmp_path, "frontend/src/ui/icons.ts", f"export const icons = {{\n  burst: '<path d=\"{d}\"/>',\n}}\n")
    assert lt.scan(str(tmp_path)) == 1
    assert "icons.ts:2: sparkle icon" in capsys.readouterr().out


def test_scan_accepts_round_icon_geometry(lt, tmp_path):
    d = star_path(6, 30, 30)
    put(tmp_path, "frontend/src/ui/icons.ts", f"export const icons = {{\n  hex: '<path d=\"{d}\"/>',\n}}\n")
    assert lt.scan(str(tmp_path)) == 0


def test_scan_sparkle_rule_applies_only_to_the_icon_file(lt, tmp_path):
    put(tmp_path, "frontend/src/other.ts", "const icons = { sparkle: 1 }\n")
    assert lt.scan(str(tmp_path)) == 0


def test_cli_exit_code_and_summary_for_dirty_tree(tmp_path):
    put(tmp_path, "a.md", f"x {EM} y\n")
    run = subprocess.run([sys.executable, "-I", str(SCRIPT), str(tmp_path)], capture_output=True, text=True)
    assert run.returncode == 1
    assert "a.md:1: em dash in Markdown" in run.stdout
    assert run.stdout.strip().endswith("lint_text: 1 finding(s)")


def test_cli_exit_zero_for_clean_tree_and_sums_several_roots(tmp_path):
    a, b = tmp_path / "a", tmp_path / "b"
    put(a, "x.md", "clean\n")
    put(b, "y.md", f"{EMOJI}\n")
    clean = subprocess.run([sys.executable, "-I", str(SCRIPT), str(a)], capture_output=True, text=True)
    assert clean.returncode == 0 and "0 finding(s)" in clean.stdout
    both = subprocess.run([sys.executable, "-I", str(SCRIPT), str(a), str(b)], capture_output=True, text=True)
    assert both.returncode == 1 and "1 finding(s)" in both.stdout
