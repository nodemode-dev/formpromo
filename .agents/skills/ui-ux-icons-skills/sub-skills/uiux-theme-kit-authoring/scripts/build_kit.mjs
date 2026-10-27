#!/usr/bin/env node
// build_kit.mjs · generate a full themeanizor theme kit from a theme.json,
// without the GUI. Uses kitgen.mjs (themeanizor v1.1.3 exporters compiled to
// plain ESM). A partial spec is fine: it is deep-merged over the defaults
// exactly like the app does (migrateSpec), so you can author a minimal JSON
// with only the fields you care about.
//
// Usage:
//   node build_kit.mjs <spec.json | -> <outdir> [--name my-theme] [--only tokens.css,glass.css]
//   node build_kit.mjs --defaults <outdir>          # emit a kit from the default spec
//   node build_kit.mjs --print-spec                 # print the default spec JSON
//
// Output: theme.json tokens.css glass.css background.js icons.js demo.html AGENT_README.md

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { buildKitFiles, migrateSpec, defaultSpec, slugify } = await import(
  path.join(HERE, "kitgen.mjs")
);

function die(msg) {
  console.error("build_kit: " + msg);
  process.exit(1);
}

const args = process.argv.slice(2);
if (args.includes("--print-spec")) {
  process.stdout.write(JSON.stringify(defaultSpec(), null, 2) + "\n");
  process.exit(0);
}

let specPath = null;
let outDir = null;
let nameOverride = null;
let only = null;
let useDefaults = false;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--defaults") useDefaults = true;
  else if (a === "--name") nameOverride = args[++i];
  else if (a === "--only") only = new Set((args[++i] || "").split(",").map((s) => s.trim()).filter(Boolean));
  else if (!specPath && !useDefaults) specPath = a;
  else if (!outDir) outDir = a;
  else die("unexpected argument: " + a);
}

if (!outDir) die("usage: node build_kit.mjs <spec.json | -> <outdir> [--name x] [--only a,b] | --defaults <outdir>");

let parsed = {};
if (useDefaults) {
  parsed = {};
} else if (specPath === "-") {
  parsed = JSON.parse(fs.readFileSync(0, "utf8"));
} else {
  if (!specPath || !fs.existsSync(specPath)) die("spec file not found: " + specPath);
  parsed = JSON.parse(fs.readFileSync(specPath, "utf8"));
}

const spec = migrateSpec(parsed);
if (nameOverride) spec.meta.name = nameOverride;

const files = buildKitFiles(spec);
fs.mkdirSync(outDir, { recursive: true });
let written = 0;
for (const f of files) {
  if (only && !only.has(f.name)) continue;
  fs.writeFileSync(path.join(outDir, f.name), f.text);
  written++;
}
console.log(
  `kit "${spec.meta.name}" (slug ${slugify(spec.meta.name)}): wrote ${written} file(s) to ${outDir}`
);
for (const f of files) {
  if (only && !only.has(f.name)) continue;
  console.log("  " + f.name + "  " + f.text.length + " chars");
}
