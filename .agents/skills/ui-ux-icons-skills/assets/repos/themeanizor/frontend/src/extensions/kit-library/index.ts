// Kit library — connects to the <repo>/kits folder through the dev server
// (see vite.config.ts). Save the current theme into the library, open any
// stored kit back into the editor, or delete one. The same folder is what
// the MCP server (mcp/) exposes to agents, so "save to library" is also
// "publish to Claude Code".

import type { Engine } from "../../engine";
import { register } from "../registry";
import { actionRow, button } from "../../ui/components/controls";
import { icon } from "../../ui/icons";
import { buildKitFiles, slugify } from "../../engine/export";

interface KitInfo {
  id: string;
  name: string;
  files: string[];
  modified: number;
}

register({
  id: "kit-library",
  title: "Kit library",
  glyph: "library",
  order: 7.5,
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-stack";

    box.appendChild(
      actionRow(
        null,
        button("Save current theme to library", icon("save"), () => void saveCurrent(engine, refresh), true),
        button("Refresh", icon("refresh"), () => void refresh())
      )
    );

    const list = document.createElement("div");
    list.className = "kit-list";
    box.appendChild(list);

    async function refresh(): Promise<void> {
      list.innerHTML = `<div class="tz-mini">loading\u2026</div>`;
      try {
        const res = await fetch("/api/kits");
        if (!res.ok) throw new Error(String(res.status));
        const kits = (await res.json()) as KitInfo[];
        list.innerHTML = kits.length ? "" : `<div class="tz-mini">Library is empty — save the current theme, or drop kit folders into <b>kits/</b> in the repo.</div>`;
        for (const kit of kits.sort((a, b) => b.modified - a.modified)) list.appendChild(kitRow(engine, kit, refresh));
      } catch {
        list.innerHTML = `<div class="tz-mini">Kit library needs the dev server (npm run dev) — it reads the repo's <b>kits/</b> folder. The MCP server in <b>mcp/</b> serves the same folder to agents.</div>`;
      }
    }

    void refresh();
    return box;
  },
});

function kitRow(engine: Engine, kit: KitInfo, refresh: () => Promise<void>): HTMLElement {
  const row = document.createElement("div");
  row.className = "ins-row kit-row";
  row.innerHTML = `${icon("folder")}<span class="ins-label kit-name" title="${kit.id}">${kit.name}</span>`;

  const open = document.createElement("button");
  open.className = "tz-hd-btn";
  open.title = "Open this kit in the editor";
  open.innerHTML = icon("export");
  open.addEventListener("click", () => {
    void (async () => {
      try {
        const res = await fetch(`/api/kits/${kit.id}/theme.json`);
        if (!res.ok) throw new Error(String(res.status));
        if (!engine.importSpec(await res.text())) window.alert("That kit's theme.json didn't parse as a theme.");
      } catch {
        window.alert("Could not load the kit (dev server required).");
      }
    })();
  });

  const del = document.createElement("button");
  del.className = "tz-hd-btn";
  del.title = "Delete kit from library";
  del.innerHTML = icon("trash");
  del.addEventListener("click", () => {
    if (!window.confirm(`Delete "${kit.name}" from the library folder?`)) return;
    void fetch(`/api/kits/${kit.id}`, { method: "DELETE" }).then(() => refresh());
  });

  row.append(open, del);
  return row;
}

async function saveCurrent(engine: Engine, refresh: () => Promise<void>): Promise<void> {
  const id = slugify(engine.spec.meta.name || "untitled-theme");
  const files = buildKitFiles(engine.spec).map((f) => ({ name: f.name, text: f.text }));
  try {
    const res = await fetch(`/api/kits/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ files }),
    });
    if (!res.ok) throw new Error(String(res.status));
    await refresh();
  } catch {
    window.alert("Saving needs the dev server (npm run dev) — the library lives in the repo's kits/ folder.");
  }
}
