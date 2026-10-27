// Kit assembly. Turns the current spec into the set of real, standalone
// files and (optionally) one zip. Pure string generation — the UI layer is
// responsible for triggering the browser download.

import type { ThemeSpec } from "../spec";
import { tokensCss } from "./tokens";
import { glassCss } from "./glasscss";
import { backgroundJs } from "./backgroundjs";
import { iconsJs } from "./iconsjs";
import { demoHtml } from "./demohtml";
import { agentReadme } from "./readme";
import { buildZip, type ZipEntry } from "./zip";

export interface KitFile {
  name: string;
  text: string;
}

export function buildKitFiles(spec: ThemeSpec): KitFile[] {
  return [
    { name: "theme.json", text: JSON.stringify(spec, null, 2) + "\n" },
    { name: "tokens.css", text: tokensCss(spec) },
    { name: "glass.css", text: glassCss() },
    { name: "background.js", text: backgroundJs(spec) },
    { name: "icons.js", text: iconsJs(spec) },
    { name: "demo.html", text: demoHtml(spec) },
    { name: "AGENT_README.md", text: agentReadme(spec) },
  ];
}

export function buildKitZip(spec: ThemeSpec): Blob {
  const slug = slugify(spec.meta.name);
  const entries: ZipEntry[] = buildKitFiles(spec).map((f) => ({
    name: `${slug}-theme-kit/${f.name}`,
    text: f.text,
  }));
  return buildZip(entries);
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "theme"
  );
}

export { tokensCss, glassCss, backgroundJs, iconsJs, demoHtml, agentReadme };
