# Security policy

## Supported versions

Security fixes go into the newest release. Please update before reporting, and check whether the problem is still there.

| Version | Supported |
| --- | --- |
| 2.10.x (latest release) | Yes |
| Anything older | No |

## Reporting a vulnerability

**Do not open a public issue for a security problem.** Use GitHub's private reporting instead: on the repository's **Security** tab, choose **Report a vulnerability**. Include what you found, the steps to reproduce it, the version and platform, and what someone could do with it.

You can expect an acknowledgement within a week. We will keep you informed while it is fixed and credit you in the release notes, unless you would rather not be named.

## How FormPromo is guarded today

FormPromo runs on your own computer. Its window shows a page served by a local engine program, and these are the boundaries that matter:

- **The engine listens on 127.0.0.1 only.** Every way of starting it binds the loopback address; nothing reachable from another machine is opened.
- **Host and Origin.** The engine answers only requests addressed to a loopback host from a loopback client, refuses requests that come from a page on another origin, and refuses a change made through `/api/` that does not carry the window's own header.
- **The launch token.** Each launch makes a random token. The window trades it for a session cookie (HttpOnly, SameSite strict). The file browser, the agent settings and the terminal sockets answer only a request that carries that cookie, so another program on the same computer cannot read your files through the engine.
- **Outside agents.** The MCP server at `/mcp` is for programs on this computer. By default a change asks you in the window first (Ask), and Blocked refuses every request. Replacing or overwriting one of your templates, and opening a terminal, ask every time, whatever the setting. Only the window can change the setting.
- **The terminal panel** runs a shell and the agent programs you choose, as yourself, like any terminal. FormPromo neither installs those programs nor signs in to them.
- **Downloads.** FormPromo downloads the family's ffmpeg build when none is installed, over HTTPS, checking every file against the SHA-256 sums recorded in `backend/app/ffmpeg_record.py` before it is made runnable, and installs it in your data folder, never inside the app. The Film output downloads Playwright's Chromium build the first time it finds none.
- **No data collection.** FormPromo sends nothing about you, your kits or your promos anywhere. Footage, music and stock photos stay in your workspace.

## What counts

Anything that gets past one of the boundaries above: making the engine reachable from another machine, using the file browser, the agent settings or a terminal without the window's session, an outside agent changing, replacing or overwriting your work without your Allow, a download made runnable without its checksums matching, or a file written outside where it should go.

Bugs that need someone to already control your computer, or to run a modified build of FormPromo, are ordinary bugs: please open an issue for those.
