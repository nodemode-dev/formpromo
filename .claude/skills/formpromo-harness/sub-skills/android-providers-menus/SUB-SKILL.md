---
name: android-providers-menus
description: Driving FormPromo on Android, choosing a language model provider for its Assistant, starting agents from the dock, and finding commands in the menus.
---

# Android, providers, the dock and menus

## FormPromo for Android

- Kits, style, claims, templates, the editor and the preview work on the device as on a computer. Render film on the Outputs page draws every frame on the device and encodes it with FFmpeg; the MP4 goes to Android's save sheet. The MCP tool `export_film` answers with that sentence on Android, because the engine cannot render there itself.
- Not on Android: the Loop export, FormCut, FormVFX and FormEncoder projects, music analysis, terminals and agent setup. Tell the person to do those on a computer.
- Agents on Android run in Termux; the dock's Termux tab starts Claude Code, Codex, OpenCode and Grok Build when Termux has them, or shows the two setup steps. Other Form apps signed with the same key find FormPromo's engine, its agent key and `/mcp` through its engine provider.

## Providers and the Assistant

- Preferences, Providers: OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio, or your own OpenAI-compatible address. Keys stay in the keychain or the encrypted key file, never in a kit or a template.
- The Assistant (View, Assistant) is off until turned on there; it runs only the window's own commands, the ones its menus run.

## The dock

- Claude Code, Codex, OpenCode, Grok Build, Cursor, Antigravity and Ollama each open in a tab already connected to FormPromo's MCP server. Missing ones install from More agents.

## Menus

- Linux and Windows: the menus are in FormPromo's own titlebar (or a row under the desktop's titlebar when that Linux setting is on). macOS: the menus are only in the menu bar at the top of the screen. Android: the menu row at the top of the window, scrolling sideways on a phone. The command palette (Ctrl or Cmd Shift P) reaches every command everywhere.
