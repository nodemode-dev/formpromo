import json
import os
import zipfile

import pytest

from pb04_helpers import load

GOOD = {
    "id": "demo-pack", "name": "Demo", "product": "formvfx", "kind": "effect-stack", "author": "A",
    "licence": "MIT", "native": False, "permissions": ["document"], "description": "A demo package.",
}


@pytest.fixture()
def bp(tmp_path, monkeypatch):
    mod = load("setup/build_packages.py", "pb04_build_packages")
    monkeypatch.setattr(mod, "ROOT", tmp_path)
    monkeypatch.setattr(mod, "PLUGINS", tmp_path / "plugins")
    (tmp_path / "VERSION").write_text("v2.4.6\nnotes\n", encoding="utf-8")
    return mod


def make(root, name="demo", manifest=None, files=None):
    folder = root / "plugins" / name
    (folder / "src").mkdir(parents=True, exist_ok=True)
    data = dict(GOOD) if manifest is None else manifest
    (folder / "formpkg.json").write_text(json.dumps(data), encoding="utf-8")
    for rel, text in (files if files is not None else {"index.html": "<p>hi</p>"}).items():
        p = folder / "src" / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(text if isinstance(text, bytes) else text.encode("utf-8"))
    return folder


def err(bp, fn, *args):
    with pytest.raises(bp.PackageError) as e:
        fn(*args)
    return str(e.value)


def test_app_version_strips_v_and_reads_first_line(bp):
    assert bp.app_version() == "2.4.6"


def test_app_version_accepts_bare_number(bp, tmp_path):
    (tmp_path / "VERSION").write_text("0.10.3\n", encoding="utf-8")
    assert bp.app_version() == "0.10.3"


@pytest.mark.parametrize("text", ["v1.2\n", "latest\n", "v1.2.3-beta\n", "1.2.3.4\n"])
def test_app_version_rejects_non_semver(bp, tmp_path, text):
    (tmp_path / "VERSION").write_text(text, encoding="utf-8")
    assert "is not N.N.N" in err(bp, bp.app_version)


def test_manifest_forces_format_and_app_version(bp, tmp_path):
    folder = make(tmp_path, manifest={**GOOD, "version": "9.9.9", "format": "other"})
    m = bp.manifest_of(folder, "2.4.6")
    assert m["version"] == "2.4.6"
    assert m["format"] == "formai-package" and m["format_version"] == 1


def test_manifest_lists_every_missing_required_key(bp, tmp_path):
    bad = {k: v for k, v in GOOD.items() if k not in ("author", "licence")}
    message = err(bp, bp.manifest_of, make(tmp_path, manifest=bad), "1.0.0")
    assert "lacks author, licence" in message


@pytest.mark.parametrize("ident", ["A-b", "a", "-ab", "a_b", "a b", "x" * 65, "", 7])
def test_manifest_rejects_bad_ids(bp, tmp_path, ident):
    folder = make(tmp_path, manifest={**GOOD, "id": ident})
    assert "id must match" in err(bp, bp.manifest_of, folder, "1.0.0")


def test_manifest_accepts_id_at_length_limit(bp, tmp_path):
    folder = make(tmp_path, manifest={**GOOD, "id": "a" + "b" * 63})
    assert bp.manifest_of(folder, "1.0.0")["id"] == "a" + "b" * 63


def test_manifest_rejects_unknown_kind(bp, tmp_path):
    assert "is not one of the eleven kinds" in err(bp, bp.manifest_of, make(tmp_path, manifest={**GOOD, "kind": "widget"}), "1.0.0")


@pytest.mark.parametrize("perms", [["document", "document"], ["root"], "document", {"document": 1}, [["document"]], [{"a": 1}], [1]])
def test_manifest_rejects_bad_permission_lists(bp, tmp_path, perms):
    folder = make(tmp_path, manifest={**GOOD, "permissions": perms})
    assert "permissions must be unique" in err(bp, bp.manifest_of, folder, "1.0.0")


def test_manifest_native_code_requires_native_true(bp, tmp_path):
    folder = make(tmp_path, manifest={**GOOD, "permissions": ["native-code"], "native": False})
    assert "native-code needs native true" in err(bp, bp.manifest_of, folder, "1.0.0")
    ok = make(tmp_path, "b", manifest={**GOOD, "permissions": ["native-code"], "native": True})
    assert bp.manifest_of(ok, "1.0.0")["native"] is True


def test_manifest_native_must_be_boolean(bp, tmp_path):
    folder = make(tmp_path, manifest={**GOOD, "native": 0})
    assert "native is a boolean" in err(bp, bp.manifest_of, folder, "1.0.0")


@pytest.mark.parametrize("key", ["name", "author", "licence", "product"])
def test_manifest_rejects_blank_text_fields(bp, tmp_path, key):
    folder = make(tmp_path, manifest={**GOOD, key: "   "})
    assert f"{key} must be a non-empty string" in err(bp, bp.manifest_of, folder, "1.0.0")


@pytest.mark.parametrize("product", ["a/b", "a\\b", "a.b"])
def test_manifest_rejects_product_with_path_characters(bp, tmp_path, product):
    folder = make(tmp_path, manifest={**GOOD, "product": product})
    assert "product has a path character" in err(bp, bp.manifest_of, folder, "1.0.0")


def test_manifest_requires_non_empty_description(bp, tmp_path):
    missing = {k: v for k, v in GOOD.items() if k != "description"}
    assert "description must be non-empty" in err(bp, bp.manifest_of, make(tmp_path, manifest=missing), "1.0.0")
    assert "description must be non-empty" in err(bp, bp.manifest_of, make(tmp_path, "b", manifest={**GOOD, "description": " "}), "1.0.0")


@pytest.mark.parametrize("value", [0, -3, 1.5, "10", True])
def test_manifest_rejects_bad_dimensions(bp, tmp_path, value):
    folder = make(tmp_path, manifest={**GOOD, "width": value})
    assert "width must be a positive integer" in err(bp, bp.manifest_of, folder, "1.0.0")


def test_manifest_accepts_positive_dimensions_and_minimum_app(bp, tmp_path):
    folder = make(tmp_path, manifest={**GOOD, "width": 1920, "height": 1, "minimum_app": "1.2.3"})
    assert bp.manifest_of(folder, "1.0.0")["height"] == 1


@pytest.mark.parametrize("value", ["1.2", "v1.2.3", 3])
def test_manifest_rejects_bad_minimum_app(bp, tmp_path, value):
    folder = make(tmp_path, manifest={**GOOD, "minimum_app": value})
    assert "minimum_app must be N.N.N" in err(bp, bp.manifest_of, folder, "1.0.0")


def test_files_of_returns_sorted_relative_names(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "js/b.js": "x", "js/a.js": "x", "css/z.css": "x"})
    assert [n for n, _ in bp.files_of(folder, "index.html")] == ["css/z.css", "index.html", "js/a.js", "js/b.js"]


def test_files_of_requires_src_folder(bp, tmp_path):
    folder = make(tmp_path)
    (folder / "src" / "index.html").unlink()
    (folder / "src").rmdir()
    assert "no src folder" in err(bp, bp.files_of, folder, "index.html")


def test_files_of_requires_main_to_exist(bp, tmp_path):
    folder = make(tmp_path)
    assert "main 'panel.html' is not under src/" in err(bp, bp.files_of, folder, "panel.html")


def test_files_of_refuses_a_source_manifest(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "manifest.json": "{}"})
    assert "would shadow the built manifest" in err(bp, bp.files_of, folder, "index.html")


def test_files_of_refuses_dot_files_and_dot_folders(bp, tmp_path):
    assert "starts with a dot" in err(bp, bp.files_of, make(tmp_path, files={"index.html": "x", ".env": "x"}), "index.html")
    assert "starts with a dot" in err(bp, bp.files_of, make(tmp_path, "b", files={"index.html": "x", "a/.hidden/x.js": "x"}), "index.html")


def test_files_of_refuses_non_ascii_names(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "caf\u00e9.js": "x"})
    assert "non-ASCII name" in err(bp, bp.files_of, folder, "index.html")


def test_files_of_size_limit_is_one_mebibyte_inclusive(bp, tmp_path):
    ok = make(tmp_path, files={"index.html": b"x" * (1 << 20)})
    assert len(bp.files_of(ok, "index.html")) == 1
    big = make(tmp_path, "b", files={"index.html": b"x" * ((1 << 20) + 1)})
    assert "is over 1 MB" in err(bp, bp.files_of, big, "index.html")


def test_files_of_refuses_symlinks(bp, tmp_path):
    folder = make(tmp_path)
    target = tmp_path / "outside.txt"
    target.write_text("secret", encoding="utf-8")
    os.symlink(target, folder / "src" / "link.txt")
    assert "link.txt is a symlink" in err(bp, bp.files_of, folder, "index.html")


def lint_of(bp, folder, main="index.html"):
    return bp.lint(folder, bp.files_of(folder, main))


def test_lint_refuses_module_scripts_in_html(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": '<script type="module" src="a.js"></script>'})
    assert "loads an ES module" in err(bp, lint_of, bp, folder)


def test_lint_refuses_import_and_export_in_classic_scripts(bp, tmp_path):
    bodies = ("import x from 'y'\n", "const a = 1\nexport default a\n", "export { a }\n", "  export const z = 1\n")
    for i, body in enumerate(bodies):
        folder = make(tmp_path, f"p{i}", files={"index.html": "x", "js/app.js": body})
        assert "uses import or export" in err(bp, lint_of, bp, folder)


def test_lint_allows_words_import_and_export_inside_a_line(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "js/app.js": "const importer = 1; // export later\nfunction exporter() {}\n"})
    lint_of(bp, folder)


def test_lint_js_rules_apply_only_under_js_folder(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "lib/app.js": "export default 1\n"})
    lint_of(bp, folder)


def test_lint_refuses_network_calls_off_loopback(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "js/app.js": "fetch('https://example.com/api')\n"})
    assert "https://example.com/api, which is not a loopback address" in err(bp, lint_of, bp, folder)


def test_lint_refuses_network_calls_with_options_argument_form(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "js/app.js": "xhr.open('GET', 'http://evil.test/x');\nnew XMLHttpRequest().open('GET', 'http://evil.test/x')\n"})
    assert "evil.test" in err(bp, lint_of, bp, folder)


@pytest.mark.parametrize("url", ["http://127.0.0.1:8350/api", "http://localhost/x", "https://[::1]:9/a", "http://localhost"])
def test_lint_allows_loopback_network_calls(bp, tmp_path, url):
    folder = make(tmp_path, files={"index.html": "x", "js/app.js": f"fetch('{url}')\n"})
    lint_of(bp, folder)


def test_lint_refuses_lookalike_loopback_hosts(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "js/app.js": "fetch('http://localhost.evil.test/x')\n"})
    assert "not a loopback address" in err(bp, lint_of, bp, folder)


def test_entries_inline_stylesheet_and_script_and_drop_their_files(bp, tmp_path):
    page = '<link rel="stylesheet" href="css/a.css">\n<script src="js/a.js"></script>\n<p>x</p>'
    folder = make(tmp_path, files={"index.html": page, "css/a.css": "p{color:red}\n", "js/a.js": "var a=1;\n", "data.json": "{}"})
    entries = dict(bp.entries_of(folder, bp.files_of(folder, "index.html")))
    assert sorted(entries) == ["data.json", "index.html"]
    html = entries["index.html"].decode()
    assert "<style>\np{color:red}\n</style>" in html
    assert "<script>\nvar a=1;\n</script>" in html
    assert "css/a.css" not in html


def test_entries_refuse_reference_to_missing_file(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": '<script src="js/none.js"></script>'})
    assert "names js/none.js, which is not under src/" in err(bp, bp.entries_of, folder, bp.files_of(folder, "index.html"))


def test_entries_refuse_block_that_would_close_the_inline_tag(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": '<script src="js/a.js"></script>', "js/a.js": "var s = '</SCRIPT>';\n"})
    assert "which would end the inlined block" in err(bp, bp.entries_of, folder, bp.files_of(folder, "index.html"))


@pytest.mark.parametrize("tag", ['<img src="logo.png">', '<iframe src="inner.html"></iframe>', "<audio src='a.wav'></audio>", '<link href="x.css" rel="icon">'])
def test_entries_refuse_leftover_local_references(bp, tmp_path, tag):
    folder = make(tmp_path, files={"index.html": tag, "logo.png": b"x", "inner.html": "x", "a.wav": b"x", "x.css": "x"})
    assert "a sandboxed panel cannot fetch its own files" in err(bp, bp.entries_of, folder, bp.files_of(folder, "index.html"))


def test_entries_allow_remote_data_and_fragment_references(bp, tmp_path):
    page = '<img src="data:image/png;base64,AAAA"><a href="#top"></a><img src="https://cdn.test/x.png">'
    folder = make(tmp_path, files={"index.html": page})
    assert bp.entries_of(folder, bp.files_of(folder, "index.html"))[0][0] == "index.html"


def test_manifest_bytes_are_sorted_indented_and_newline_terminated(bp):
    raw = bp.manifest_bytes({"b": 1, "a": "caf\u00e9"})
    assert raw == b'{\n "a": "caf\xc3\xa9",\n "b": 1\n}\n'


def test_build_one_writes_stored_zip_with_manifest_first_and_sorted_rest(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "js/z.js": "var z;", "js/a.js": "var a;", "a.json": "{}"})
    built = bp.build_one(folder, "2.4.6", tmp_path / "out")
    assert built["path"].name == "demo-pack.formpkg"
    assert built["entries"] == 5
    with zipfile.ZipFile(built["path"]) as z:
        names = z.namelist()
        assert names[0] == "manifest.json"
        assert names[1:] == sorted(names[1:])
        manifest = json.loads(z.read("manifest.json"))
    assert manifest["version"] == "2.4.6" and manifest["id"] == "demo-pack"
    assert bp.verify(built["path"]) == []


def test_build_one_is_byte_identical_across_builds_and_mtimes(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "js/a.js": "var a;"})
    first = bp.build_one(folder, "1.0.0", tmp_path / "a")
    os.utime(folder / "src" / "index.html", (1, 1))
    os.utime(folder / "src" / "js" / "a.js", (2 ** 30, 2 ** 30))
    second = bp.build_one(folder, "1.0.0", tmp_path / "b")
    assert first["sha256"] == second["sha256"]
    assert first["path"].read_bytes() == second["path"].read_bytes()


def test_build_one_changes_hash_when_version_or_content_changes(bp, tmp_path):
    folder = make(tmp_path)
    a = bp.build_one(folder, "1.0.0", tmp_path / "a")["sha256"]
    b = bp.build_one(folder, "1.0.1", tmp_path / "b")["sha256"]
    (folder / "src" / "index.html").write_text("<p>other</p>", encoding="utf-8")
    c = bp.build_one(folder, "1.0.0", tmp_path / "c")["sha256"]
    assert len({a, b, c}) == 3


def test_build_one_leaves_no_staging_file_and_stops_on_error(bp, tmp_path):
    folder = make(tmp_path, files={"index.html": "x", "js/a.js": "import a from 'b'\n"})
    with pytest.raises(bp.PackageError):
        bp.build_one(folder, "1.0.0", tmp_path / "out")
    assert not (tmp_path / "out").exists()
    good = make(tmp_path, "good")
    bp.build_one(good, "1.0.0", tmp_path / "out2")
    assert [p.name for p in (tmp_path / "out2").iterdir()] == ["demo-pack.formpkg"]


def test_build_one_uses_custom_main_page(bp, tmp_path):
    folder = make(tmp_path, manifest={**GOOD, "main": "panel.html"}, files={"panel.html": "x"})
    assert bp.build_one(folder, "1.0.0", tmp_path / "o")["entries"] == 2
    bad = make(tmp_path, "b", manifest={**GOOD, "main": "panel.html"}, files={"index.html": "x"})
    assert "main 'panel.html'" in err(bp, bp.build_one, bad, "1.0.0", tmp_path / "o")


def test_verify_reports_compression_dates_and_manifest_format(bp, tmp_path):
    path = tmp_path / "bad.formpkg"
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps({"b": 1, "a": 2}))
        z.writestr("z.txt", "x" * 100)
        z.writestr("a.txt", "x" * 100)
    problems = bp.verify(path)
    joined = "\n".join(problems)
    assert "entries after the manifest are not sorted" in joined
    assert "manifest.json is not stored" in joined
    assert "has date" in joined
    assert "manifest.json is not sorted keys, indent 1, one newline" in joined


def test_verify_reports_manifest_not_first(bp, tmp_path):
    path = tmp_path / "bad.formpkg"
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_STORED) as z:
        z.writestr(bp.entry("a.txt"), "x")
        z.writestr(bp.entry("manifest.json"), bp.manifest_bytes({"a": 1}))
    assert "manifest.json is not the first entry" in bp.verify(path)


def test_build_all_builds_every_plugin_in_name_order(bp, tmp_path):
    make(tmp_path, "zeta", manifest={**GOOD, "id": "zeta-pack"})
    make(tmp_path, "alpha", manifest={**GOOD, "id": "alpha-pack"})
    built = bp.build_all(tmp_path / "out")
    assert [b["id"] for b in built] == ["alpha-pack", "zeta-pack"]
    with zipfile.ZipFile(built[0]["path"]) as z:
        assert json.loads(z.read("manifest.json"))["version"] == "2.4.6"


def test_build_all_without_plugins_is_an_error(bp, tmp_path):
    assert "no plugins/*/formpkg.json found" in err(bp, bp.build_all, tmp_path / "out")


def test_main_builds_into_out_folder_and_prints_a_line_per_package(bp, tmp_path, capsys):
    make(tmp_path)
    out = tmp_path / "dest"
    assert bp.main(["--out", str(out)]) == 0
    assert (out / "demo-pack.formpkg").is_file()
    assert "demo-pack.formpkg" in capsys.readouterr().out


def test_main_reports_package_errors_on_stderr_with_exit_one(bp, tmp_path, capsys):
    make(tmp_path, manifest={**GOOD, "kind": "nope"})
    assert bp.main(["--out", str(tmp_path / "dest")]) == 1
    assert "build_packages: demo: kind 'nope'" in capsys.readouterr().err


@pytest.mark.parametrize("field", [{"permissions": [["document"]]}, {"kind": ["effect-stack"]}])
def test_main_reports_unhashable_manifest_values_as_package_errors(bp, tmp_path, capsys, field):
    make(tmp_path, manifest={**GOOD, **field})
    assert bp.main(["--out", str(tmp_path / "dest")]) == 1
    assert "build_packages: demo:" in capsys.readouterr().err


def test_main_check_passes_for_deterministic_packages(bp, tmp_path, capsys):
    make(tmp_path)
    assert bp.main(["--check"]) == 0
    out = capsys.readouterr().out
    assert "demo-pack:" in out and "FAILED" not in out


def test_main_check_fails_when_two_builds_differ(bp, tmp_path, monkeypatch, capsys):
    make(tmp_path)
    counter = {"n": 0}
    real = bp.build_one

    def drifting(folder, version, out):
        counter["n"] += 1
        return real(folder, f"1.0.{counter['n']}", out)

    monkeypatch.setattr(bp, "build_one", drifting)
    assert bp.main(["--check"]) == 1
    assert "two builds differ" in capsys.readouterr().err
