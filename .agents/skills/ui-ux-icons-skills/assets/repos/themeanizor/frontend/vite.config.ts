import { defineConfig, type Plugin, type Connect } from "vite";
import fs from "node:fs";
import path from "node:path";
import type { ServerResponse } from "node:http";

/**
 * Kit library middleware: exposes <repo>/kits to the app while the dev
 * server runs (the production build has no server, so the Kit library panel
 * degrades gracefully). The MCP server in <repo>/mcp reads the same folder.
 *   GET    /api/kits                 -> [{ id, name, files, modified }]
 *   GET    /api/kits/:id/:file      -> file text (whitelisted names)
 *   POST   /api/kits/:id            -> { files: [{ name, text }] } write kit
 *   DELETE /api/kits/:id            -> remove kit folder
 */
const KIT_FILES = new Set([
  "theme.json",
  "tokens.css",
  "glass.css",
  "background.js",
  "icons.js",
  "demo.html",
  "AGENT_README.md",
]);

function kitsLibraryPlugin(): Plugin {
  const kitsDir = path.resolve(__dirname, "..", "kits");

  const json = (res: ServerResponse, code: number, body: unknown): void => {
    res.statusCode = code;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(body));
  };

  const safeId = (id: string): string | null => (/^[a-z0-9][a-z0-9-_]{0,63}$/i.test(id) ? id : null);

  const handler: Connect.NextHandleFunction = (req, res, next) => {
    const url = new URL(req.url || "/", "http://x");
    if (!url.pathname.startsWith("/api/kits")) return next();
    const parts = url.pathname.split("/").filter(Boolean); // api, kits, id?, file?

    try {
      fs.mkdirSync(kitsDir, { recursive: true });

      if (req.method === "GET" && parts.length === 2) {
        const kits = fs
          .readdirSync(kitsDir, { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => {
            const dir = path.join(kitsDir, d.name);
            const files = fs.readdirSync(dir).filter((f) => KIT_FILES.has(f));
            if (!files.includes("theme.json")) return null;
            let name = d.name;
            try {
              name = JSON.parse(fs.readFileSync(path.join(dir, "theme.json"), "utf8"))?.meta?.name || d.name;
            } catch {
              /* keep folder name */
            }
            return { id: d.name, name, files, modified: fs.statSync(dir).mtimeMs };
          })
          .filter(Boolean);
        return json(res, 200, kits);
      }

      if (req.method === "GET" && parts.length === 4) {
        const id = safeId(parts[2]);
        const file = parts[3];
        if (!id || !KIT_FILES.has(file)) return json(res, 400, { error: "bad kit id or file name" });
        const fp = path.join(kitsDir, id, file);
        if (!fs.existsSync(fp)) return json(res, 404, { error: "not found" });
        res.setHeader("content-type", "text/plain; charset=utf-8");
        return res.end(fs.readFileSync(fp, "utf8"));
      }

      if (req.method === "POST" && parts.length === 3) {
        const id = safeId(parts[2]);
        if (!id) return json(res, 400, { error: "kit id must be [a-z0-9-_]" });
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          try {
            const payload = JSON.parse(body) as { files: { name: string; text: string }[] };
            const dir = path.join(kitsDir, id);
            fs.mkdirSync(dir, { recursive: true });
            let wrote = 0;
            for (const f of payload.files || []) {
              if (!KIT_FILES.has(f.name) || typeof f.text !== "string") continue;
              fs.writeFileSync(path.join(dir, f.name), f.text, "utf8");
              wrote++;
            }
            json(res, 200, { ok: true, wrote });
          } catch {
            json(res, 400, { error: "invalid payload" });
          }
        });
        return;
      }

      if (req.method === "DELETE" && parts.length === 3) {
        const id = safeId(parts[2]);
        if (!id) return json(res, 400, { error: "bad kit id" });
        const dir = path.join(kitsDir, id);
        if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true });
        return json(res, 200, { ok: true });
      }

      return json(res, 405, { error: "unsupported" });
    } catch (err) {
      return json(res, 500, { error: String(err) });
    }
  };

  return {
    name: "themeanizor-kits-library",
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  server: { port: 5180, host: false },
  build: { target: "es2022" },
  plugins: [kitsLibraryPlugin()],
});
