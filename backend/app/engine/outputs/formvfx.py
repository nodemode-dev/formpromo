import os
import urllib.parse
from pathlib import Path

from .. import EngineError, ingest, stage
from .base import Output, Peer, asset_map, media_file, plan

PEER = Peer("formvfx", "FormVFX", 8250, "x-formvfx-local", [
    lambda: Path(os.environ.get("FORMVFX_DATA_DIR") or Path.home() / "Formvfx") / "engine.json",
])
ORDER = ("music", "base", "inset", "line", "title")
ASK_SECONDS = 240


class FormVFX(Output):
    name = "formvfx"
    label = "FormVFX"
    makes = "a FormVFX project (.fvxproj) with the template's slots as Template Controls, written by FormVFX"

    def detect(self) -> dict:
        where = PEER.locate()
        return {"available": where["running"] or bool(where.get("canStart")), **where}

    def rpc(self, url: str, method: str, params: dict):
        reply = PEER.request("POST", f"{url}/api/rpc", {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}, ASK_SECONDS)
        if isinstance(reply, dict) and reply.get("error"):
            err = reply["error"]
            raise EngineError(f"FormVFX refused {params.get('command') or method}: {err.get('message') if isinstance(err, dict) else err}")
        return reply.get("result") if isinstance(reply, dict) else reply

    def ex(self, url: str, command: str, params: dict | None = None):
        return self.rpc(url, "command.execute", {"command": command, "params": params or {}})

    def realise(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        where = PEER.need(kit_folder / "builds" / "logs", extra={"FORMVFX_AGENTS": "allow"})
        url = where["url"]
        out = Path(options["out"]).expanduser() if options.get("out") else kit_folder / "builds" / f"{stage.key(doc)}.fvxproj"
        if out.is_dir() or out.suffix.lower() != ".fvxproj":
            out = out / f"{stage.key(doc)}.fvxproj"
        summary = self.ex(url, "project.summary")
        saved_open = not summary.get("dirty") and summary.get("path") and Path(summary["path"]).is_file()
        if not where.get("started") and not saved_open and (summary.get("dirty") or summary.get("items")):
            raise EngineError("FormVFX has a project open with unsaved work. Save it, or quit FormVFX so FormPromo can start it on its own, "
                              "then export again; FormPromo never closes a project with unsaved work.")
        self.ex(url, "file.newProject")
        layout = plan(doc)
        assets = asset_map(doc, kit_folder)
        cache = kit_folder / "builds" / "media"
        W, H, fps = doc["width"], doc["height"], doc["fps"]
        palette = (doc.get("style") or {}).get("palette") or {}
        files, notes = {}, []
        if saved_open and Path(summary["path"]).resolve() != out.resolve():
            notes.append(f"FormVFX had {summary['path']} open, saved and unchanged; it was closed for this export and can be reopened from File, Open Recent")
        for layer in layout["layers"]:
            ref = layer.get("asset")
            if ref and ref not in files:
                file, note = media_file(assets[ref], cache, fps)
                files[ref] = file
                if note:
                    notes.append(note)
        wanted = [r for r, f in files.items() if f]
        items = {}
        if wanted:
            got = self.ex(url, "file.import", {"paths": [str(files[r]) for r in wanted], "sequence": False})
            if got.get("errors"):
                notes += [str(e) for e in got["errors"]]
            items = dict(zip(wanted, got.get("items") or []))
        sizes = {}
        for ref in wanted:
            kind = "image" if assets[ref]["kind"] in ("image", "logo", "still-set") else "video"
            facts = ingest.probe(files[ref], kind)
            sizes[ref] = (facts.get("width"), facts.get("height"))
        name = options.get("title") or f"{(doc.get('kit') or {}).get('name') or doc['kit']['id']} {doc['cut']} {doc['aspect']}"
        comp = self.ex(url, "comp.new", {"name": name, "width": W, "height": H, "frameRate": fps, "duration": round(doc["frames"] / fps, 4),
                                         "background": palette.get("void") or "#000000", "open": True})["comp"]
        short = min(W, H)
        controls, made = [], 0
        layers = sorted(layout["layers"], key=lambda l: ORDER.index(l["lane"]))
        for n, layer in enumerate(layers):
            start, end = round(layer["start"], 4), round(layer["start"] + layer["duration"], 4)
            if layer["kind"] == "text":
                size = round(layer["size"] / 100 * short, 1)
                cx, cy = W / 2 + layer["x"] / 100 * W, H / 2 + layer["y"] / 100 * H
                made_layer = self.ex(url, "layer.newText", {"text": layer["text"], "name": f"{layer['shot']} {layer['slot']}", "size": size,
                                                            "box": [round(cx - 0.43 * W, 1), round(cy - 0.7 * size, 1), round(0.86 * W, 1), round(4 * size, 1)],
                                                            "fill": {"dim": palette.get("dim") or "#8b8b96", "mono": "#e2e2e8"}.get(layer.get("tone"), palette.get("text") or "#ffffff"),
                                                            "justify": "center", "fauxBold": layer["lane"] == "title",
                                                            **({"tracking": 80} if layer.get("tone") == "mono" else {})})["layer"]
                self.ex(url, "layer.timing", {"layers": [made_layer], "in": start, "out": end})
                local = 0.0
                if layer.get("typed"):
                    text = layer["text"]
                    for i in range(len(text) + 1):
                        self.ex(url, "prop.addKey", {"layer": made_layer, "path": "text/sourceText", "time": round(start + i / fps, 4), "value": text[:i]})
                if not layer.get("claim"):
                    controls.append((made_layer, f"{layer['shot']} {layer['slot']}"))
            else:
                item = items.get(layer["asset"])
                if item is None:
                    continue
                made_layer = self.ex(url, "footage.overlayEdit", {"item": item, "comp": comp, "at": start, "in": 0, "out": round(layer["duration"], 4)})["layer"]
                local = start
                w, h = sizes.get(layer["asset"]) or (None, None)
                if layer["kind"] == "picture" and w and h:
                    fit = max(W / w, H / h) if layer["lane"] == "base" else min(W / w, H / h)
                    scale = round(fit * layer["scale"], 3)
                    self.ex(url, "layer.setTransform", {"layers": [made_layer], "prop": "scale", "value": [scale, scale]})
                    if layer["x"] or layer["y"]:
                        self.ex(url, "layer.setTransform", {"layers": [made_layer], "prop": "position", "value": [W / 2 + layer["x"] / 100 * W, H / 2 + layer["y"] / 100 * H]})
            made += 1
            if layer["kind"] != "audio":
                self._fade(url, made_layer, start - local, end - local, layer["fade_in"], layer["fade_out"])
        for made_layer, label in controls:
            self.ex(url, "essential.addProperty", {"layer": made_layer, "path": "text/sourceText", "name": label, "comp": comp})
        template = (doc.get("template") or {}).get("id") or "promo"
        self.ex(url, "essential.setTemplateName", {"comp": comp, "name": template})
        out.parent.mkdir(parents=True, exist_ok=True)
        saved = self.ex(url, "file.saveAs", {"path": str(out)})
        if where.get("started"):
            self.ex(url, "file.newProject")
        return {"output": self.name, "file": saved.get("path") or str(out), "comp": comp, "layers": made, "controls": len(controls), "engine": url,
                "started": bool(where.get("started")), "notes": notes}

    def _fade(self, url: str, layer: int, t0: float, t1: float, fade_in: float, fade_out: float) -> None:
        if fade_in:
            self.ex(url, "prop.addKey", {"layer": layer, "path": "transform/opacity", "time": round(t0, 4), "value": 0})
            self.ex(url, "prop.addKey", {"layer": layer, "path": "transform/opacity", "time": round(t0 + fade_in, 4), "value": 100})
        if fade_out:
            self.ex(url, "prop.addKey", {"layer": layer, "path": "transform/opacity", "time": round(t1 - fade_out, 4), "value": 100})
            self.ex(url, "prop.addKey", {"layer": layer, "path": "transform/opacity", "time": round(t1, 4), "value": 0})

    def frames(self, project: str, comp: int, times: list[float], width: int, logs: Path) -> list[bytes]:
        url = PEER.need(logs, extra={"FORMVFX_AGENTS": "allow"})["url"]
        q = urllib.parse.urlencode({"project": project, "comp": comp})
        return [PEER.request("GET", f"{url}/api/link/frame.png?{q}&time={t:.4f}&max={width}", timeout=300, raw=True) for t in times]
