# Manual: Agents, the terminal dock and the Assistant

FormPromo can be driven by AI agents (Claude Code, Codex, Grok Build, OpenCode, Cursor, Antigravity) and has its own Assistant. Agents use the same engine you do, and anything that changes your work asks you first.

## The terminal dock

**View, Terminal** (Ctrl+J or Cmd+J) opens the dock at the bottom of the window; drag its top edge to resize it. Each tab is one of:

- a shell (**View, New Terminal**),
- an agent program: **Claude Code**, Codex, OpenCode, Grok Build, Cursor or Antigravity, opened with FormPromo already connected,
- Ollama, running the model chosen for the Ollama provider,
- the **Assistant** (**View, Assistant**).

When a program is missing, the dock offers to install it. The Install commands (**Install Claude Code**, **Install Codex**, **Install OpenCode**, **Install Grok Build**, **Install Cursor**, **Install Antigravity**, **Install Ollama**, in the Command Palette) run the maker's own install command in a new tab, showing the command at the top, then open the program when it is done.

On Android the dock has a **Termux** tab instead; see [[Manual-Android]].

## The Agents page

| Part | What it shows |
|---|---|
| **Policy** | **Ask** (ask before an agent uses FormPromo; the default), **Allowed** (any agent on this computer may), **Blocked** (no outside agent may) |
| **Clients** | One row per agent program, with **Installed**, **MCP** and **Skill** chips, **What will change** (a dry run) and **Install** (adds FormPromo's server and skill to that program's settings) |
| **Remembered** | **Tools, until FormPromo restarts**, that you allowed always; **Forget all** asks every agent again |
| **Activity** | What agents did (**No agent has called FormPromo yet.** at first) |
| **MCP command**, **MCP over HTTP**, **Agent folder** | What to give an agent that you connect yourself |

If `FORMPROMO_AGENTS` was set when the engine started, the policy cannot be changed here.

## When an agent asks

Under **Ask**, a tool that changes something shows **An agent wants to use FormPromo** with every argument (secrets masked). Choose:

- **Decline**: refuses it, and holds off that tool for two minutes.
- **Allow once**: this call only.
- **Always allow this tool until FormPromo restarts**: for any agent, until the next start.

Some calls always ask: replacing a template, terminal tools, and any path outside FormPromo's folders. Read-only tools never ask.

## Providers and the Assistant

The Assistant takes a request in words ("Ask the Assistant to do something in FormPromo") and runs FormPromo's own commands through a language model. It is off until you turn it on.

1. Open **Preferences** (Ctrl+, or Cmd+,), **Providers**.
2. Pick a **Provider**: OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio, or **Add Your Own Provider** (any OpenAI-compatible address).
3. **Paste a key** and choose **Save Key** (a server on your computer, such as Ollama or LM Studio, usually needs none). The key is kept in the system keychain, or in an encrypted file only you can read, and is sent only to that provider's address.
4. Choose **List Models** and pick one in **Model**.
5. Turn on **Turn the Assistant on**.
6. Open **View, Assistant** and type a request. It says which command it ran ("Ran ..."), and stops after a set number of steps for one question; ask again to go on.

**Remove This Provider** deletes your own provider; **Clear** removes a saved key.

Related: [[User-Manual]] · [[Manual-Preferences-and-Shortcuts]] · [[Agents-and-MCP]]
