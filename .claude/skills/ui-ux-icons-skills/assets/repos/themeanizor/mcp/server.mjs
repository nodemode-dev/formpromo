#!/usr/bin/env node
// themeanizor-mcp-server — stdio MCP server over the kit library folder.
//
// Design notes (per MCP best practice):
//   - stdio transport; stdout is protocol, all logging goes to stderr
//   - errors returned IN-RESULT with recovery instructions, never thrown
//   - read tools annotated readOnlyHint; the save tool destructiveHint
//   - stateless: kit ids are the handles, no session state
//
// Kits live in KITS_DIR (default: ../kits next to this file — the same
// folder the themeanizor app's Kit library panel reads/writes).

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KITS_DIR = path.resolve(process.env.KITS_DIR || path.join(HERE, "..", "kits"));

const KIT_FILES = [
  "theme.json",
  "tokens.css",
  "glass.css",
  "background.js",
  "icons.js",
  "demo.html",
  "AGENT_README.md",
];

const SAFE_ID = /^[a-z0-9][a-z0-9-_]{0,63}$/i;

function ok(payload) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
  };
}

function fail(message) {
  return { isError: true, content: [{ type: "text", text: message }] };
}

function listKits() {
  fs.mkdirSync(KITS_DIR, { recursive: true });
  const kits = [];
  for (const d of fs.readdirSync(KITS_DIR, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const dir = path.join(KITS_DIR, d.name);
    const files = fs.readdirSync(dir).filter((f) => KIT_FILES.includes(f));
    if (!files.includes("theme.json")) continue;
    let name = d.name;
    try {
      name = JSON.parse(fs.readFileSync(path.join(dir, "theme.json"), "utf8"))?.meta?.name || d.name;
    } catch {
      /* fall back to folder name */
    }
    kits.push({ id: d.name, name, files });
  }
  return kits;
}

const server = new McpServer({ name: "themeanizor-mcp-server", version: "1.1.0" });

server.registerTool(
  "themeanizor_list_kits",
  {
    title: "List theme kits",
    description:
      "List every theme kit in the themeanizor kit library. Returns [{id, name, files}]; use the id with themeanizor_get_kit / themeanizor_get_kit_file. Start here.",
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async () => {
    try {
      return ok({ kitsDir: KITS_DIR, kits: listKits() });
    } catch (err) {
      return fail(`Could not read the kit library at ${KITS_DIR}: ${err}. Set the KITS_DIR env var to the folder that holds your kits (each kit is a folder with a theme.json).`);
    }
  }
);

server.registerTool(
  "themeanizor_get_kit",
  {
    title: "Get a theme kit",
    description:
      "Fetch one kit's parsed theme.json (the full design spec: colors, glass material, background FX, typography, icons, panel anatomy, stage layout) plus its file list. Use themeanizor_get_kit_file for the generated CSS/JS files themselves.",
    inputSchema: { id: z.string().describe("Kit id from themeanizor_list_kits (folder name, e.g. 'orange-hollow')") },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ id }) => {
    if (!SAFE_ID.test(id)) return fail(`Invalid kit id "${id}". Ids are folder names matching [a-z0-9-_]; call themeanizor_list_kits to see valid ids.`);
    const dir = path.join(KITS_DIR, id);
    const fp = path.join(dir, "theme.json");
    if (!fs.existsSync(fp)) return fail(`Kit "${id}" not found in ${KITS_DIR}. Call themeanizor_list_kits for available ids, or save a kit from the themeanizor app's Kit library panel first.`);
    try {
      const theme = JSON.parse(fs.readFileSync(fp, "utf8"));
      const files = fs.readdirSync(dir).filter((f) => KIT_FILES.includes(f));
      return ok({ id, files, theme });
    } catch (err) {
      return fail(`Kit "${id}" exists but its theme.json failed to parse: ${err}. Re-export the kit from themeanizor.`);
    }
  }
);

server.registerTool(
  "themeanizor_get_kit_file",
  {
    title: "Get a kit file",
    description:
      "Fetch one generated file from a kit as text. Files: theme.json (spec), tokens.css (CSS variables), glass.css (component classes), background.js (interactive background module), icons.js (inline SVG icon pack), demo.html (self-contained preview), AGENT_README.md (integration guide for coding agents — read this first when applying a theme to a project).",
    inputSchema: {
      id: z.string().describe("Kit id from themeanizor_list_kits"),
      file: z.enum(KIT_FILES).describe("Which file to fetch"),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ id, file }) => {
    if (!SAFE_ID.test(id)) return fail(`Invalid kit id "${id}". Call themeanizor_list_kits for valid ids.`);
    const fp = path.join(KITS_DIR, id, file);
    if (!fs.existsSync(fp)) return fail(`"${file}" does not exist in kit "${id}". Call themeanizor_get_kit to see which files the kit has; re-export from themeanizor if files are missing.`);
    try {
      return { content: [{ type: "text", text: fs.readFileSync(fp, "utf8") }] };
    } catch (err) {
      return fail(`Failed to read ${file} from kit "${id}": ${err}.`);
    }
  }
);

server.registerTool(
  "themeanizor_save_kit",
  {
    title: "Save a theme kit",
    description:
      "Write files into a kit folder in the library (creates or overwrites). Use to store a modified theme.json or a full kit so the themeanizor app (and other agents) can open it. Only the seven standard kit filenames are accepted.",
    inputSchema: {
      id: z.string().describe("Kit id (folder name, [a-z0-9-_], e.g. 'client-dark-v2')"),
      files: z
        .array(z.object({ name: z.enum(KIT_FILES), text: z.string() }))
        .min(1)
        .describe("Files to write; must include theme.json for the kit to be listable"),
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  async ({ id, files }) => {
    if (!SAFE_ID.test(id)) return fail(`Invalid kit id "${id}". Use [a-z0-9-_], max 64 chars, e.g. "client-dark-v2".`);
    try {
      const dir = path.join(KITS_DIR, id);
      fs.mkdirSync(dir, { recursive: true });
      let wrote = 0;
      for (const f of files) {
        fs.writeFileSync(path.join(dir, f.name), f.text, "utf8");
        wrote++;
      }
      return ok({ ok: true, id, wrote, dir });
    } catch (err) {
      return fail(`Failed to write kit "${id}" into ${KITS_DIR}: ${err}. Check the folder is writable, or point KITS_DIR at a writable location.`);
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`themeanizor-mcp-server ready — kit library: ${KITS_DIR}`);
