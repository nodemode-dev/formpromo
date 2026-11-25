import pytest

from pb04_helpers import REPO, load

HOME = "/" + "home" + "/" + "dev" + "/"


@pytest.fixture()
def pc(tmp_path, monkeypatch):
    mod = load("setup/paths_check.py", "pb04_paths_check_scope")
    monkeypatch.setattr(mod, "ROOT", tmp_path)
    return mod


def put(root, rel, text):
    path = root / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


@pytest.mark.parametrize("rel", ["frontend/tests/unit/ui/x.test.ts", "backend/tests/pb01/test_x.py"])
def test_an_example_path_inside_a_test_folder_is_not_a_finding(pc, tmp_path, rel):
    put(tmp_path, rel, f"p = '{HOME}a.png'\n")
    assert pc.findings([rel]) == []


@pytest.mark.parametrize("rel", ["frontend/src/ui/x.ts", "backend/app/x.py", "pipeline/tests_helper.py", "setup/x.py"])
def test_the_same_path_outside_the_test_folders_is_still_a_finding(pc, tmp_path, rel):
    put(tmp_path, rel, f"p = '{HOME}a.png'\n")
    found = pc.findings([rel])
    assert len(found) == 1
    assert found[0].startswith(f"{rel}:1:")


def test_every_allowed_file_exists_and_has_a_reason():
    mod = load("setup/paths_check.py", "pb04_paths_check_allowed")
    for name, why in mod.ALLOWED.items():
        assert (REPO / name).is_file(), name
        assert len(why) > 20


def test_the_repository_itself_has_no_fixed_path():
    mod = load("setup/paths_check.py", "pb04_paths_check_repo")
    assert mod.findings(mod.tracked()) == []
