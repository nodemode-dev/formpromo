import os
import subprocess
import sys
from pathlib import Path

from .. import stage
from ..paths import REPO, root
from .base import Output, plan


class Preview(Output):
    name = "preview"
    label = "Preview"
    makes = "the document staged for FormPromo's own timeline, and preview frames when the film root is set up"

    def detect(self) -> dict:
        film = root("film")
        ready = all((film / n).is_file() for n in ("render.py", "timeline.html"))
        return {"available": True, "frames": ready, "film": str(film)}

    def realise(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        film = Path(options["film"]) if options.get("film") else root("film")
        staged = stage.stage_document(doc, film)
        out = {"output": self.name, "staged": str(staged), "key": stage.key(doc), "layers": len(plan(doc)["layers"])}
        frames = options.get("frames")
        if not frames:
            return out
        if not all((film / n).is_file() for n in ("render.py", "timeline.html")):
            out["notes"] = [f"{film} has no render stage yet; run `formpromo film setup`, then prep.py there, for preview frames"]
            return out
        folder = Path(options["out"]) if options.get("out") else film / "out" / stage.key(doc) / "frames"
        cmd = [sys.executable, "render.py", stage.key(doc), "--out", str(folder), "--frames", ",".join(str(int(f)) for f in frames)]
        r = subprocess.run(cmd, cwd=film, env=dict(os.environ, FORMPROMO_REPO=str(REPO)), capture_output=True, text=True)
        out.update(frames=sorted(str(p) for p in folder.glob("*.png")) if folder.is_dir() else [], code=r.returncode)
        if r.returncode:
            out["notes"] = [f"render.py stopped with code {r.returncode}: {(r.stderr or r.stdout).strip()[-300:]}"]
        return out
