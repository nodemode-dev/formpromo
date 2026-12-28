import copy
import json
import zipfile

import pytest

from app.engine import EngineError, schema, templates


def base_tpl(tid="mine"):
    return {
        "format": "formpromo-template", "format_version": 1, "id": tid, "name": "Mine", "origin": "user", "version": "1.0.0",
        "hosts": ["preview"], "aspects": ["16:9"],
        "scenes": {"title": {"type": "headline", "slots": {"title": {"from": "info.product.name"}}}},
        "cuts": [{"id": "main", "label": "Main", "seconds": 15, "sequence": [{"scene": "title", "timing": {"fill": 1}}]}],
    }


def make_zip(path, members):
    with zipfile.ZipFile(path, "w") as z:
        for name, data in members.items():
            z.writestr(name, data if isinstance(data, (bytes, str)) else json.dumps(data))
    return path


def test_schema_accepts_a_minimal_template_and_names_paths_of_errors():
    assert schema.errors("template", base_tpl()) == []
    t = base_tpl()
    t["version"] = "one"
    del t["hosts"]
    errs = schema.errors("template", t)
    assert any(e.startswith("version:") for e in errs)
    assert any(e.startswith("(top):") and "hosts" in e for e in errs)


def test_schema_explains_that_generated_slots_are_refused():
    t = base_tpl()
    t["scenes"]["title"]["slots"]["title"] = {"source": "generated"}
    errs = schema.errors("template", t)
    assert any("generated content is reserved" in e for e in errs)


def test_schema_truncates_very_long_messages():
    t = base_tpl()
    t["tags"] = "y" * 600
    errs = schema.errors("template", t)
    assert len(errs) == 1 and errs[0].startswith("tags: ")
    assert len(errs[0]) == len("tags: ") + 240 and errs[0].endswith("...")


def test_param_errors_accepts_values_in_range_and_choices():
    assert templates.param_errors("headline", {"text_scale": 1.0, "layout": "row", "highlight": "x", "glow": 0}, "w") == []


@pytest.mark.parametrize("params,needle", [
    ({"text_scale": 9}, "out of range"),
    ({"text_scale": "big"}, "is not a number"),
    ({"text_scale": True}, "is not a number"),
    ({"layout": "diagonal"}, "is not one of"),
    ({"highlight": 3}, "is not text"),
    ({"nope": 1}, "has no param 'nope'"),
])
def test_param_errors_refuses_bad_values_with_the_place(params, needle):
    errs = templates.param_errors("headline", params, "scenes/a/params")
    assert len(errs) == 1 and needle in errs[0] and errs[0].startswith("scenes/a/params/")


def test_param_errors_refuses_a_non_object():
    assert templates.param_errors("headline", [1], "here") == ["here: params must be an object"]


def test_an_unknown_scene_type_falls_back_to_the_plain_scene_params():
    assert templates.param_errors("made-up-type", {"speed": 1}, "w") == []
    errs = templates.param_errors("made-up-type", {"highlight": "x"}, "w")
    assert len(errs) == 1 and "only the plain scene's params apply" in errs[0]


def test_param_problem_checks_whole_numbers_toggles_colours_and_unknown_kinds():
    whole = {"kind": "number", "min": 1, "max": 10, "step": 1}
    assert "not a whole number" in templates._param_problem(whole, 2.5)
    assert templates._param_problem(whole, 3) is None
    assert templates._param_problem({"kind": "toggle"}, True) is None
    assert "true or false" in templates._param_problem({"kind": "toggle"}, 1)
    colour = {"kind": "colour"}
    for ok in ("#fff", "#0d0d10", "accent"):
        assert templates._param_problem(colour, ok) is None
    for bad in ("#ffff", "0d0d10", "Accent", 7):
        assert "is not a colour" in templates._param_problem(colour, bad)
    assert "does not know" in templates._param_problem({"kind": "weird"}, 1)


def test_check_finds_cross_references_the_schema_cannot():
    t = base_tpl()
    t["cuts"].append(copy.deepcopy(t["cuts"][0]))
    t["cuts"][0]["sequence"].append({"scene": "ghost", "timing": {"bars": 2}})
    t["cuts"][0]["sequence"].append({"scene": "title", "timing": {"fit": "item"}})
    t["cuts"][0]["sequence"].append({"scene": "title", "timing": {"bars": 1}, "scene_for": {"take": "ghost2"}})
    t["scenes"]["title"]["layouts"] = {"9:16": {"layout": "stack"}}
    t["scenes"]["loose"] = {"type": "headline", "slots": {"t": {"from": "item.title"}}}
    errs = templates.check(t)
    assert "cuts: 'main' appears twice" in errs
    assert "cuts/main/sequence/1: no scene 'ghost'" in errs
    assert any(e.startswith("cuts/main/sequence/2: fit timing needs") for e in errs)
    assert "cuts/main/sequence/3: scene_for take names no scene 'ghost2'" in errs
    assert "cuts/main/sequence/3: scene_for needs each: info.features" in errs
    assert "scenes/title/layouts/9:16: the template does not list the aspect 9:16" in errs
    assert "scenes/loose/slots/t: binds to item but no each step uses this scene" in errs


def test_check_allows_fit_timing_over_features_and_item_slots_inside_each_steps():
    t = base_tpl()
    t["scenes"]["card"] = {"type": "headline", "slots": {"t": {"from": "item.title"}}}
    t["cuts"][0]["sequence"].append({"scene": "card", "each": "info.features", "timing": {"fit": "item"}})
    t["cuts"][0]["sequence"].append({"scene": "card", "each": "info.claims", "per_item": {"ideal": 2}, "timing": {"fit": "item"}})
    assert templates.check(t) == []


def test_check_reports_bad_params_in_layouts():
    t = base_tpl()
    t["scenes"]["title"]["layouts"] = {"16:9": {"text_scale": 5}}
    errs = templates.check(t)
    assert len(errs) == 1 and errs[0].startswith("scenes/title/layouts/16:9/text_scale")


def test_every_builtin_template_passes_its_own_check():
    found = templates.builtin()
    assert found
    for tid, folder in found.items():
        tpl, where = templates.load(tid)
        assert where == folder and tpl["id"] == tid
        assert templates.check(tpl) == [], tid


def test_new_writes_a_valid_user_template_and_refuses_bad_or_taken_ids(data_dir):
    folder = templates.new("my-promo", "My promo")
    tpl, where = templates.load("my-promo")
    assert where == folder and tpl["origin"] == "user" and templates.check(tpl) == []
    assert "my-promo" in templates.user()
    with pytest.raises(EngineError, match="already exists"):
        templates.new("my-promo", "Again")
    with pytest.raises(EngineError, match="built-in"):
        templates.new(next(iter(templates.builtin())), "Clash")
    for bad in ("My-Promo", "-x", "", "a" * 65, "../up"):
        with pytest.raises(EngineError, match="not a template id"):
            templates.new(bad, "Bad")


def test_locate_takes_a_folder_or_a_file_and_refuses_an_unknown_name(data_dir, tmp_path):
    folder = templates.new("loc", "Loc")
    assert templates.locate(str(folder)) == folder
    assert templates.locate(str(folder / "template.json")) == folder
    with pytest.raises(EngineError, match="no template 'nowhere-at-all'"):
        templates.locate("nowhere-at-all")


def test_duplicate_records_its_source_and_copies_extra_files(data_dir):
    src = next(iter(templates.builtin()))
    original, folder = templates.load(src)
    dest = templates.duplicate(src, "dup-one")
    tpl, _ = templates.load("dup-one")
    assert tpl["based_on"] == f"{original['id']}@{original['version']}"
    assert tpl["origin"] == "user" and tpl["version"] == "1.0.0" and "wave" not in tpl
    assert tpl["name"] == f"{original['name']} (copy)"
    extras = sorted(p.relative_to(folder).as_posix() for p in folder.rglob("*") if p.is_file() and p.name != "template.json")
    assert sorted(p.relative_to(dest).as_posix() for p in dest.rglob("*") if p.is_file() and p.name != "template.json") == extras
    assert templates.duplicate("dup-one", "dup-two", "Named").name == "dup-two"
    assert templates.load("dup-two")[0]["name"] == "Named"


def test_update_and_remove_only_touch_user_templates(data_dir):
    templates.new("edit-me", "Edit")
    builtin_id = next(iter(templates.builtin()))
    with pytest.raises(EngineError, match="built in"):
        templates.update(builtin_id, base_tpl(builtin_id))
    with pytest.raises(EngineError, match="no user template"):
        templates.update("absent", base_tpl("absent"))
    with pytest.raises(EngineError, match="must keep id"):
        templates.update("edit-me", base_tpl("other"))
    changed = base_tpl("edit-me")
    changed["name"] = "Edited"
    templates.update("edit-me", changed)
    assert templates.load("edit-me")[0]["name"] == "Edited"
    broken = base_tpl("edit-me")
    broken["aspects"] = []
    with pytest.raises(EngineError, match="would not be valid"):
        templates.update("edit-me", broken)
    with pytest.raises(EngineError, match="built in"):
        templates.remove(builtin_id)
    templates.remove("edit-me")
    assert "edit-me" not in templates.user()
    with pytest.raises(EngineError, match="no user template"):
        templates.remove("edit-me")


def test_export_and_import_round_trip_with_media(data_dir, tmp_path):
    folder = templates.new("trip", "Trip")
    (folder / "media").mkdir()
    (folder / "media" / "a.bin").write_bytes(b"\x00\x01")
    (folder / "notes.txt").write_text("not carried")
    out = templates.export("trip", tmp_path / "out" / "trip.fptemplate")
    with zipfile.ZipFile(out) as z:
        assert sorted(z.namelist()) == ["media/a.bin", "template.json"]
        assert all(i.date_time == templates.ZIP_DATE for i in z.infolist())
    first = out.read_bytes()
    assert templates.export("trip", tmp_path / "again.fptemplate").read_bytes() == first
    dry = templates.import_(out, dry=True)
    assert dry["valid"] and dry["exists"] and dry["files"] == ["media/a.bin"] and dry["template"]["id"] == "trip"
    with pytest.raises(EngineError, match="already exists"):
        templates.import_(out)
    dest = templates.import_(out, replace=True)
    assert (dest / "media" / "a.bin").read_bytes() == b"\x00\x01"
    assert not (dest / "notes.txt").exists()


def test_importing_a_builtin_export_makes_it_a_user_template_based_on_it(data_dir, tmp_path):
    tpl = base_tpl("from-elsewhere")
    tpl.update({"origin": "builtin", "wave": 2, "version": "2.3.4"})
    path = make_zip(tmp_path / "b.fptemplate", {"template.json": tpl})
    dest = templates.import_(path)
    got, _ = templates.load("from-elsewhere")
    assert dest.name == "from-elsewhere"
    assert got["origin"] == "user" and got["based_on"] == "from-elsewhere@2.3.4" and "wave" not in got


@pytest.mark.parametrize("members,needle", [
    ({"other.json": "{}"}, "has no template.json"),
    ({"template.json": base_tpl(), "../evil": "x"}, "may not carry"),
    ({"template.json": base_tpl(), "/abs": "x"}, "may not carry"),
    ({"template.json": base_tpl(), "media/../../x": "x"}, "may not carry"),
    ({"template.json": base_tpl(), "script.py": "x"}, "may not carry"),
    ({"template.json": "{not json"}, "not valid JSON"),
    ({"template.json": [1, 2]}, "not a FormPromo template"),
    ({"template.json": {**base_tpl(), "format": "other"}}, "not a FormPromo template"),
    ({"template.json": {**base_tpl(), "aspects": []}}, "not valid"),
])
def test_import_refuses_unsafe_or_malformed_archives(data_dir, tmp_path, members, needle):
    path = make_zip(tmp_path / "x.fptemplate", members)
    with pytest.raises(EngineError, match=needle):
        templates.import_(path)
    assert templates.user() == {}


def test_import_refuses_a_file_that_is_not_a_zip(data_dir, tmp_path):
    path = tmp_path / "plain.fptemplate"
    path.write_text("hello")
    with pytest.raises(EngineError, match="is not a .fptemplate"):
        templates.import_(path)


def test_dry_import_refuses_a_builtin_id(data_dir, tmp_path):
    tid = next(iter(templates.builtin()))
    path = make_zip(tmp_path / "c.fptemplate", {"template.json": base_tpl(tid)})
    with pytest.raises(EngineError, match="built-in"):
        templates.import_(path, dry=True)


def test_export_refuses_an_invalid_template(data_dir, tmp_path):
    folder = templates.new("will-break", "Break")
    tpl = json.loads((folder / "template.json").read_text())
    tpl["cuts"][0]["sequence"][0]["scene"] = "ghost"
    (folder / "template.json").write_text(json.dumps(tpl))
    with pytest.raises(EngineError, match="not exported"):
        templates.export("will-break", tmp_path / "x.fptemplate")
    assert not (tmp_path / "x.fptemplate").exists()


def test_from_document_keeps_one_cut_its_scenes_and_its_needs(data_dir):
    src = base_tpl("source-tpl")
    src["aspects"] = ["16:9", "9:16"]
    src["needs"] = {"roles": ["logo", "backdrop"], "lists": ["features", "platforms"]}
    src["scenes"]["logo"] = {"type": "headline", "slots": {"l": {"role": "logo"}}}
    src["scenes"]["unused"] = {"type": "headline", "slots": {"b": {"role": "backdrop"}, "c": {"from": "info.platforms.first"}}}
    src["cuts"].append({"id": "short", "label": "Short", "seconds": 5, "sequence": [{"scene": "logo", "timing": {"fill": 1}}]})
    templates._save_user(src)
    dest = templates.from_document({"template": {"id": "source-tpl"}, "cut": "short", "aspect": "9:16"}, "short-one")
    got, _ = templates.load("short-one")
    assert dest.name == "short-one"
    assert list(got["scenes"]) == ["logo"]
    assert [c["id"] for c in got["cuts"]] == ["short"]
    assert got["aspects"] == ["9:16"]
    assert got["needs"] == {"roles": ["logo"]}
    assert got["based_on"] == "source-tpl@1.0.0" and got["origin"] == "user"


def test_from_document_refuses_a_missing_cut_or_aspect(data_dir):
    templates._save_user(base_tpl("src-two"))
    with pytest.raises(EngineError, match="no cut 'gone'"):
        templates.from_document({"template": {"id": "src-two"}, "cut": "gone", "aspect": "16:9"}, "a-one")
    with pytest.raises(EngineError, match="no 1:1 layout"):
        templates.from_document({"template": {"id": "src-two"}, "cut": "main", "aspect": "1:1"}, "a-two")


def test_listing_reports_needs_derived_from_required_slots(data_dir):
    t = base_tpl("listed")
    t["scenes"]["title"]["slots"].update({"c": {"claim": "price"}, "e": {"from": "info.copy.tagline"},
                                          "f": {"from": "info.copy.alt", "fallback": "x"}})
    t["scenes"]["opt"] = {"type": "headline", "slots": {"c": {"claim": "hidden"}}}
    t["cuts"][0]["sequence"].append({"scene": "opt", "timing": {"bars": 1}, "optional": True})
    templates._save_user(t)
    row = next(r for r in templates.listing() if r["id"] == "listed")
    assert row["origin"] == "user"
    assert row["needs"]["claims"] == ["price"]
    assert row["needs"]["copy"] == ["tagline"]
    assert row["scene_types"] == ["headline"]
