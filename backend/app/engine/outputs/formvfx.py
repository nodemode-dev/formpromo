import os
import urllib.parse
from pathlib import Path

from .. import EngineError, ingest, stage
from . import camera
from .base import Output, Peer, asset_map, media_file, plan, typing_steps
from .program import Recorder

PEER = Peer("formvfx", "FormVFX", 8250, "x-formvfx-local", [
    lambda: Path(os.environ.get("FORMVFX_DATA_DIR") or Path.home() / "Formvfx") / "engine.json",
])
ORDER = ("music", "base", "bars", "inset", "line", "title", "caption")
ASK_SECONDS = 240


class Live:
    live = True

    def __init__(self, owner: "FormVFX", url: str) -> None:
        self.owner = owner
        self.url = url

    def __call__(self, command: str, params: dict | None = None):
        return self.owner.ex(self.url, command, params)

    def at(self, result, key: str, i: int):
        found = result.get(key) or []
        return found[i] if i < len(found) else None

    def read(self, result, key: str, default):
        return result.get(key) or default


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
        live = Live(self, url)
        made = self.compose(live, doc, kit_folder, options)
        if saved_open and Path(summary["path"]).resolve() != out.resolve():
            made["notes"].insert(0, f"FormVFX had {summary['path']} open, saved and unchanged; it was closed for this export and can be reopened from File, Open Recent")
        out.parent.mkdir(parents=True, exist_ok=True)
        saved = self.ex(url, "file.saveAs", {"path": str(out)})
        if where.get("started"):
            self.ex(url, "file.newProject")
        return {"output": self.name, "file": saved.get("path") or str(out), "comp": made["comp"], "layers": made["layers"], "controls": made["controls"], "engine": url,
                "started": bool(where.get("started")), "notes": made["notes"]}

    def program(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        rec = Recorder()
        place = options.get("mode") == "place"
        host = rec("project.summary", {}) if place else None
        made = self.compose(rec, doc, kit_folder, options)
        if place:
            rec("comp.open", {"comp": host["activeComp"]})
            rec("layer.addItem", {"item": made["comp"], "time": host["time"]})
        title = self.title(doc, options)
        return rec.program(mode="place" if place else "new", title=title, undo=f"FormPromo: {title}", notes=made["notes"],
                           stats={"steps": len(rec.steps), "layers": made["layers"], "controls": made["controls"]})

    def title(self, doc: dict, options: dict) -> str:
        return options.get("title") or f"{(doc.get('kit') or {}).get('name') or doc['kit']['id']} {doc['cut']} {doc['aspect']}"

    def compose(self, ex, doc: dict, kit_folder: Path, options: dict) -> dict:
        layout = plan(doc)
        assets = asset_map(doc, kit_folder)
        cache = kit_folder / "builds" / "media"
        W, H, fps = doc["width"], doc["height"], doc["fps"]
        palette = (doc.get("style") or {}).get("palette") or {}
        files, notes = {}, list(layout["notes"])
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
            got = ex("file.import", {"paths": [str(files[r]) for r in wanted], "sequence": False})
            if ex.live and got.get("errors"):
                notes += [str(e) for e in got["errors"]]
            items = {r: ex.at(got, "items", i) for i, r in enumerate(wanted)}
        sizes = {}
        for ref in wanted:
            kind = "image" if assets[ref]["kind"] in ("image", "logo", "still-set") else "video"
            facts = ingest.probe(files[ref], kind)
            sizes[ref] = (facts.get("width"), facts.get("height"))
        comp = ex("comp.new", {"name": self.title(doc, options), "width": W, "height": H, "frameRate": fps, "duration": round(doc["frames"] / fps, 4),
                               "background": palette.get("void") or "#000000", "open": True})["comp"]
        short = min(W, H)
        controls, made = [], 0
        layers = sorted(layout["layers"], key=lambda l: ORDER.index(l["lane"]))
        for n, layer in enumerate(layers):
            start, end = round(layer["start"], 4), round(layer["start"] + layer["duration"], 4)
            if layer["kind"] == "shape":
                colour = palette.get("accent") or "#ff4f7a"
                look = {"fill": colour} if layer["tone"] == "accent" else {"fill": palette.get("surface") or "#19151d", "stroke": colour, "strokeWidth": max(2, round(short / 270, 1))}
                if layer.get("target"):
                    look = {"fill": palette.get("surface") or "#19151d", "stroke": colour, "strokeWidth": max(2, round(short / 270, 1))}
                made_layer = ex("layer.newShape", {"kind": "rect", "name": f"{layer['shot']} {layer['slot']}", "size": [round(layer["w"] / 100 * W, 1), round(layer["h"] / 100 * H, 1)],
                                                   "position": [round(W / 2 + layer["x"] / 100 * W, 1), round(H / 2 + layer["y"] / 100 * H, 1)], **look})["layer"]
                ex("layer.timing", {"layers": [made_layer], "in": start, "out": end})
                local = 0.0
            elif layer["kind"] == "text":
                size = round(layer["size"] / 100 * short, 1)
                cx, cy = W / 2 + layer["x"] / 100 * W, H / 2 + layer["y"] / 100 * H
                made_layer = ex("layer.newText", {"text": layer["text"], "name": f"{layer['shot']} {layer['slot']}", "size": size,
                                                  "box": [round(cx - 0.43 * W, 1), round(cy - 0.7 * size, 1), round(0.86 * W, 1), round(4 * size, 1)],
                                                  "fill": {"dim": palette.get("dim") or "#8b8b96", "mono": "#e2e2e8", "accent": palette.get("accent") or "#ff4f7a"}.get(layer.get("tone"), palette.get("text") or "#ffffff"),
                                                  "justify": "center", "fauxBold": layer["lane"] == "title",
                                                  **({"tracking": 80} if layer.get("tone") == "mono" else {})})["layer"]
                ex("layer.timing", {"layers": [made_layer], "in": start, "out": end})
                local = 0.0
                if layer.get("typed"):
                    text = layer["text"]
                    steps = typing_steps(text, round(layer["duration"] * fps))
                    for i in range(steps + 1):
                        ex("prop.addKey", {"layer": made_layer, "path": "text/sourceText", "time": round(start + i / fps, 4), "value": text if i == steps else text[:len(text) * i // steps]})
                elif layer.get("rise") is not None:
                    self._rise(ex, made_layer, start, layer["rise"], layer["duration"], size * .6)
                if not layer.get("claim") and not layer.get("fixed"):
                    controls.append((made_layer, f"{layer['shot']} {layer['slot']}"))
            else:
                item = items.get(layer["asset"])
                if item is None:
                    continue
                made_layer = ex("footage.overlayEdit", {"item": item, "comp": comp, "at": start, "in": 0, "out": round(layer["duration"], 4)})["layer"]
                local = start
                w, h = sizes.get(layer["asset"]) or (None, None)
                if layer["kind"] == "picture" and w and h:
                    fit = max(W / w, H / h) if layer["lane"] == "base" else min(W / w, H / h)
                    scale = round(fit * layer["scale"], 3)
                    ex("layer.setTransform", {"layers": [made_layer], "prop": "scale", "value": [scale, scale]})
                    if layer["x"] or layer["y"]:
                        ex("layer.setTransform", {"layers": [made_layer], "prop": "position", "value": [W / 2 + layer["x"] / 100 * W, H / 2 + layer["y"] / 100 * H]})
                    if layer["lane"] == "base" and assets[layer["asset"]]["kind"] == "take":
                        self._camera(ex, made_layer, camera.keys(assets[layer["asset"]], layer["duration"]), scale, w, h, W, H)
            made += 1
            if layer["kind"] != "audio":
                self._fade(ex, made_layer, start - local, end - local, layer["fade_in"], layer["fade_out"])
        for made_layer, label in controls:
            ex("essential.addProperty", {"layer": made_layer, "path": "text/sourceText", "name": label, "comp": comp})
        template = (doc.get("template") or {}).get("id") or "promo"
        ex("essential.setTemplateName", {"comp": comp, "name": template})
        return {"comp": comp, "layers": made, "controls": len(controls), "notes": notes}

    def _camera(self, ex, layer, keys: list[dict], scale: float, w: int, h: int, W: int, H: int) -> None:
        for k in keys:
            s = scale * k["z"]
            ex("prop.addKey", {"layer": layer, "path": "transform/scale", "time": k["t"], "value": [round(s, 3), round(s, 3)]})
            ex("prop.addKey", {"layer": layer, "path": "transform/position", "time": k["t"],
                               "value": [round(W / 2 - (k["x"] - .5) * w * s / 100, 2), round(H / 2 - (k["y"] - .5) * h * s / 100, 2), 0]})
        for a, b in zip(keys, keys[1:]):
            if a["ease"] != "bezier":
                continue
            for path in ("transform/scale", "transform/position"):
                ex("keys.setEase", {"layer": layer, "path": path, "time": a["t"], "side": "out", "speed": 0, "influence": 75})
                ex("keys.setEase", {"layer": layer, "path": path, "time": b["t"], "side": "in", "speed": 0, "influence": 75})

    def _rise(self, ex, layer, start: float, delay: float, seconds: float, lift: float) -> None:
        pos = ex.read(ex("prop.get", {"layer": layer, "path": "transform/position"}), "value", [0, 0])
        x, y = pos[0], pos[1]
        for k in camera.rise(delay, seconds):
            t = round(start + k["t"], 4)
            if "lift" in k:
                ex("prop.addKey", {"layer": layer, "path": "transform/position", "time": t, "value": [x, round(y + lift * k["lift"], 2), 0]})
            if "opacity" in k:
                ex("prop.addKey", {"layer": layer, "path": "transform/opacity", "time": t, "value": k["opacity"]})
        a, b = camera.rise(delay, seconds)[0]["t"], camera.rise(delay, seconds)[-1]["t"]
        ex("keys.setEase", {"layer": layer, "path": "transform/position", "time": round(start + a, 4), "side": "out",
                            "speed": round(lift / camera.RISE_SECONDS * 3, 2), "influence": 20})
        ex("keys.setEase", {"layer": layer, "path": "transform/position", "time": round(start + b, 4), "side": "in", "speed": 0, "influence": 90})

    def _fade(self, ex, layer, t0: float, t1: float, fade_in: float, fade_out: float) -> None:
        if fade_in:
            ex("prop.addKey", {"layer": layer, "path": "transform/opacity", "time": round(t0, 4), "value": 0})
            ex("prop.addKey", {"layer": layer, "path": "transform/opacity", "time": round(t0 + fade_in, 4), "value": 100})
        if fade_out:
            ex("prop.addKey", {"layer": layer, "path": "transform/opacity", "time": round(t1 - fade_out, 4), "value": 100})
            ex("prop.addKey", {"layer": layer, "path": "transform/opacity", "time": round(t1, 4), "value": 0})

    def frames(self, project: str, comp: int, times: list[float], width: int, logs: Path) -> list[bytes]:
        url = PEER.need(logs, extra={"FORMVFX_AGENTS": "allow"})["url"]
        q = urllib.parse.urlencode({"project": project, "comp": comp})
        return [PEER.request("GET", f"{url}/api/link/frame.png?{q}&time={t:.4f}&max={width}", timeout=300, raw=True) for t in times]
