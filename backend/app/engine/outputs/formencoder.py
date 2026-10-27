import os
from pathlib import Path

from .. import EngineError, stage
from .base import Output, Peer
from .formcut import FormCut

PEER = Peer("formencoder", "FormEncoder", 8270, "x-formencoder-local", [
    lambda: Path(os.environ.get("FORMENCODER_DATA_DIR") or Path.home() / "Formencoder") / "engine.json",
])
PRESETS = {"16:9": "system/youtube-1080p", "9:16": "system/instagram-reels", "1:1": "system/instagram-feed-square"}


class FormEncoder(Output):
    name = "formencoder"
    label = "FormEncoder"
    makes = "delivery files, one per kit target, encoded by FormEncoder from FormCut projects and verified"

    def detect(self) -> dict:
        where = PEER.locate()
        return {"available": where["running"] or bool(where.get("canStart")), **where}

    def presets(self) -> dict:
        where = PEER.locate()
        if not where["running"]:
            return {"running": False, "url": None, "presets": [], "defaults": PRESETS}
        try:
            listed = self.rpc(where["url"], "command.execute", {"command": "preset.list", "params": {}}, 15.0)
        except (EngineError, OSError, ValueError) as e:
            return {"running": True, "url": where["url"], "presets": [], "defaults": PRESETS, "reason": str(e)}
        rows = listed.get("presets") if isinstance(listed, dict) else None
        keep = ("id", "name", "category", "format", "frameSize", "frameRate", "system")
        found = [{k: p.get(k) for k in keep} for p in rows or [] if isinstance(p, dict) and p.get("id") and p.get("kind", "encode") == "encode"]
        return {"running": True, "url": where["url"], "presets": found, "defaults": PRESETS}

    def rpc(self, url: str, method: str, params: dict, timeout: float = 600.0):
        reply = PEER.request("POST", f"{url}/api/rpc", {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}, timeout)
        if isinstance(reply, dict) and reply.get("error"):
            err = reply["error"]
            raise EngineError(f"FormEncoder refused {params.get('command') or method}: {err.get('message') if isinstance(err, dict) else err}")
        return reply.get("result") if isinstance(reply, dict) else reply

    def realise_many(self, docs: list[dict], kit_folder: Path, options: dict) -> dict:
        logs = kit_folder / "builds" / "logs"
        where = PEER.need(logs, extra={"FORMENCODER_AGENTS": "allow"})
        url = where["url"]
        folder = Path(options["out"]).expanduser() if options.get("out") else kit_folder / "builds" / "deliver"
        folder.mkdir(parents=True, exist_ok=True)
        presets = {**PRESETS, **(options.get("presets") or {})}
        queued, rows = [], []
        for doc in docs:
            preset = presets.get(doc["aspect"])
            if not preset:
                raise EngineError(f"no FormEncoder preset for {doc['aspect']}; pass presets {{\"{doc['aspect']}\": \"<preset id>\"}}")
            project = FormCut().realise(doc, kit_folder, {})
            added = self.rpc(url, "family.add", {"app": "formcut", "id": project["project"], "preset": preset, "folder": str(folder), "start": True})
            outs = [o["id"] for o in _outputs(added)]
            queued += outs
            rows.append({"key": stage.key(doc), "aspect": doc["aspect"], "preset": preset, "fc": project["file"], "outputs": outs})
        done = self.rpc(url, "encode.wait", {"outputs": queued, "timeout": float(options.get("timeout") or 3600)}, float(options.get("timeout") or 3600) + 60)
        by_id = {o["id"]: o for o in done.get("outputs", [])}
        for row in rows:
            row["files"] = []
            for oid in row["outputs"]:
                o = by_id.get(oid, {"id": oid, "status": "unknown"})
                entry = {"output": oid, "status": o.get("status"), "path": o.get("path"), "error": o.get("error")}
                if o.get("status") == "done":
                    try:
                        entry["verify"] = self.rpc(url, "command.execute", {"command": "encode.verify", "params": {"output": oid}}, 300)
                    except EngineError as e:
                        entry["verify"] = {"error": str(e)}
                row["files"].append(entry)
        ok = all(f["status"] == "done" and _passed(f.get("verify")) for r in rows for f in r["files"]) and bool(queued)
        return {"output": self.name, "engine": url, "started": bool(where.get("started")), "settled": done.get("settled"), "verified": ok, "targets": rows}

    def realise(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        return self.realise_many([doc], kit_folder, options)


def _outputs(added) -> list[dict]:
    if not isinstance(added, dict):
        return []
    found = list(added.get("outputs") or [])
    for row in added.get("added") or []:
        found += row.get("outputs") or []
    if added.get("output"):
        found.append(added["output"])
    if isinstance(added.get("item"), dict):
        found += added["item"].get("outputs") or []
    return [o if isinstance(o, dict) else {"id": o} for o in found]


def _passed(verify) -> bool:
    if not isinstance(verify, dict) or verify.get("error"):
        return False
    if "ok" in verify:
        return bool(verify["ok"])
    if "passed" in verify:
        return bool(verify["passed"])
    return not any(c.get("ok") is False for c in verify.get("checks") or [] if isinstance(c, dict))
