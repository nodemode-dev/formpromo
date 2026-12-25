import os
from pathlib import Path

from .. import EngineError
from .. import stage
from . import camera
from .base import Output, Peer, _platform_data, asset_map, media_file, plan, typing_steps

PEER = Peer("formcut", "FormCut", 8040, "x-formcut-local", [
    lambda: Path(os.environ["FORMCUT_DATA_DIR"]) / "engine.json" if os.environ.get("FORMCUT_DATA_DIR") else None,
    lambda: _platform_data("formcut") / "engine.json",
])
LANES = ("caption", "title", "line", "inset", "base", "music")
NAMES = {"caption": "Captions", "title": "Titles", "line": "Lines", "inset": "Insets", "base": "Picture", "music": "Music"}


def _transform(scale: float, x: float, y: float) -> dict:
    return {"scale": scale, "posX": x, "posY": y, "rotation": 0, "width": 100, "height": 100, "opacity": 100, "blendMode": "Normal", "flipH": False, "flipV": False}


class FormCut(Output):
    name = "formcut"
    label = "FormCut"
    makes = "a FormCut project (.fc), written by FormCut"

    def detect(self) -> dict:
        where = PEER.locate()
        return {"available": where["running"] or bool(where.get("canStart")), **where}

    def rpc(self, url: str, method: str, params: dict, timeout: float = 300.0):
        reply = PEER.request("POST", f"{url}/api/rpc", {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}, timeout)
        if isinstance(reply, dict) and reply.get("error"):
            err = reply["error"]
            raise EngineError(f"FormCut refused {method}: {err.get('message') if isinstance(err, dict) else err}")
        return reply.get("result") if isinstance(reply, dict) else reply

    def realise(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        where = PEER.need(kit_folder / "builds" / "logs")
        url = where["url"]
        layout = plan(doc)
        assets = asset_map(doc, kit_folder)
        cache = kit_folder / "builds" / "media"
        palette = (doc.get("style") or {}).get("palette") or {}
        colour = palette.get("text") or "#ffffff"
        media, notes = {}, list(layout["notes"])
        if any(layer["kind"] == "shape" for layer in layout["layers"]):
            notes.append("FormCut has no shape clip, so the bars, points and tiles are not drawn; each value sits where its bar, point or tile is, with its label beside or under it")
        for layer in layout["layers"]:
            ref = layer.get("asset")
            if not ref or ref in media:
                continue
            file, note = media_file(assets[ref], cache, doc["fps"])
            if file is None:
                notes.append(note)
                media[ref] = None
                continue
            item = self.rpc(url, "media.import", {"path": str(file)})
            media[ref] = {"id": item["id"], "kind": item.get("kind") or "image", "aspect": (item["width"] / item["height"]) if item.get("width") and item.get("height") else None}
        frame = doc["width"] / doc["height"]
        short = min(doc["width"], doc["height"]) / doc["height"]
        tracks = {lane: [] for lane in LANES}
        for n, layer in enumerate(layout["layers"]):
            if layer["kind"] == "shape":
                continue
            clip ={"id": f"fp{n:04d}", "start": round(layer["start"], 4), "duration": round(layer["duration"], 4)}
            if layer["fade_in"]:
                clip["fadeIn"] = round(layer["fade_in"], 4)
            if layer["fade_out"]:
                clip["fadeOut"] = round(layer["fade_out"], 4)
            if layer["kind"] == "text":
                tone = {"dim": palette.get("dim") or "#8b8b96", "mono": "#e2e2e8", "accent": palette.get("accent") or colour}.get(layer.get("tone"), colour)
                clip.update(kind="text", label=layer["slot"], transform=_transform(100, layer["x"], layer["y"]),
                            textStyle={"content": layer["text"], "size": round(layer["size"] * short, 3), "color": tone, "bold": layer["lane"] == "title",
                                       "align": "center", "wrapWidth": 86, **({"letterSpacing": 8} if layer.get("tone") == "mono" else {})})
                if layer.get("typed"):
                    step = 1 / doc["fps"]
                    text = layer["text"]
                    steps = typing_steps(text, round(layer["duration"] * doc["fps"]))
                    for i in range(1, steps):
                        tracks["title"].append({**clip, "id": f"fp{n:04d}t{i:03d}", "start": round(layer["start"] + step * i, 4), "duration": round(step - 0.002, 4),
                                                "textStyle": {**clip["textStyle"], "content": text[:len(text) * i // steps]}})
                    clip.update(start=round(layer["start"] + step * steps, 4), duration=round(layer["duration"] - step * steps, 4))
                elif layer.get("rise") is not None:
                    lift = layer["size"] * short * .6
                    clip["keyframes"] = [
                        {"t": k["t"], "props": {**({"posY": round(layer["y"] + lift * k["lift"], 4)} if "lift" in k else {}),
                                                **({"opacity": k["opacity"]} if "opacity" in k else {})},
                         **({"interp": "bezier", "handles": camera.RISE_EASE} if k.get("lift") == 1.0 else {})}
                        for k in camera.rise(layer["rise"], layer["duration"])]
            else:
                found = media.get(layer["asset"])
                if not found:
                    continue
                clip.update(kind=found["kind"], label=f"{layer.get('shot') or 'bed'} {layer.get('slot') or layer['asset']}", mediaId=found["id"])
                if layer["kind"] == "picture":
                    scale = layer["scale"]
                    if layer["lane"] == "base" and found["aspect"]:
                        scale = round(scale * max(found["aspect"] / frame, frame / found["aspect"]), 3)
                    clip["transform"] = _transform(scale, layer["x"], layer["y"])
                    if layer["lane"] == "base" and found["aspect"] and assets[layer["asset"]]["kind"] == "take":
                        a = found["aspect"]
                        sw, sh = (1.0, frame / a) if a >= frame else (a / frame, 1.0)
                        clip["keyframes"] = [{"t": k["t"], "props": {"scale": round(scale * k["z"], 3), "posX": round(-100 * (k["x"] - .5) * sw * scale * k["z"] / 100, 4),
                                                                     "posY": round(-100 * (k["y"] - .5) * sh * scale * k["z"] / 100, 4)},
                                              **({"interp": "bezier", "handles": camera.CAMERA_EASE} if k["ease"] == "bezier" else {})}
                                             for k in camera.keys(assets[layer["asset"]], layer["duration"])]
                    if found["kind"] == "video":
                        clip["muted"] = True
            tracks[layer["lane"]].append(clip)
        product = ((doc.get("kit") or {}).get("name")) or doc["kit"]["id"]
        title = options.get("title") or f"{product} {doc['cut']} {doc['aspect']}"
        project = {"title": title, "width": doc["width"], "height": doc["height"], "fps": doc["fps"], "activeTimeline": 0,
                   "timelines": [{"id": "formpromo", "name": stage.key(doc), "tracks": [{"id": lane, "name": NAMES[lane], "clips": tracks[lane]} for lane in LANES]}]}
        saved = self.rpc(url, "project.create", {"project": project})
        data = PEER.request("GET", f"{url}/api/projects/{saved['id']}/package", timeout=600, raw=True)
        out = Path(options["out"]).expanduser() if options.get("out") else kit_folder / "builds" / f"{stage.key(doc)}.fc"
        if out.is_dir() or out.suffix.lower() != ".fc":
            out = out / f"{stage.key(doc)}.fc"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(data)
        return {"output": self.name, "project": saved["id"], "file": str(out), "bytes": len(data), "engine": url, "started": bool(where.get("started")),
                "clips": sum(len(c) for c in tracks.values()), "notes": notes}

    def frames(self, project_id: str, times: list[float], width: int, logs: Path) -> list[bytes]:
        url = PEER.need(logs)["url"]
        project = self.rpc(url, "project.get", {"id": project_id})
        session = PEER.request("POST", f"{url}/api/render/sessions", {"project": project, "width": width}, 120)
        return [PEER.request("GET", f"{url}/api/render/sessions/{session['id']}/frame?time={t:.4f}", timeout=300, raw=True) for t in times]
