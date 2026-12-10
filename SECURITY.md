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
- **The launch token.** Each launch makes a random token that only the launcher and the window it opens know; the engine keeps only its digest. It reaches the window in the address's `#claim=` part, never in a program's command line: a browser window opens a page only your account can read that forwards it. The window trades it, once, for a window key it sends as a header and takes it out of its address at once; a second claim with the same code is refused, so the first window keeps the launch. There is no cookie: pictures, sounds, downloads and live streams the window loads use addresses it signs with a key that lives only in the engine's memory for this run, each bound to its path, its query and an expiry within about half an hour. Every `/api/` route except the health check answers only a request that carries the window key or such a signature, and a change through `/api/` without an Origin header is refused, so another program on the same computer cannot read your kits or files, answer a question or change a setting through the engine.
- **Outside agents.** The MCP server at `/mcp` is for programs on this computer, and it needs the agent key FormPromo writes for your user account at each start. By default every change asks you in the window first (Ask), showing the tool and its arguments; you can allow it once or allow that tool always until FormPromo restarts. Blocked refuses every request. Replacing or overwriting one of your templates or any file that is already there, opening or typing into a terminal, and any file or folder outside FormPromo's own folders ask every time, whatever the setting; without that, an export never replaces a file and moves to a free name instead. Agents do not write into the app's own folder. Allow is kept only while FormPromo runs: after a restart the setting starts at Ask again. Jobs and terminals belong to the MCP session that started them, not to the name an agent gives itself. A value named like a secret is never shown, only that one was supplied and its length, and such a call asks every time. Only the window can answer or change the setting.
- **The terminal panel** runs a shell and the agent programs you choose, as yourself, like any terminal. FormPromo neither installs those programs nor signs in to them.
- **Downloads.** FormPromo downloads the family's ffmpeg build when none is installed, over HTTPS, checking every file against the SHA-256 sums recorded in `backend/app/ffmpeg_record.py` before it is made runnable, and installs it in your data folder, never inside the app. The Film output downloads Playwright's Chromium build the first time it finds none.
- **No data collection.** FormPromo sends nothing about you, your kits or your promos anywhere. Footage, music and stock photos stay in your workspace.

## What counts

Anything that gets past one of the boundaries above: making the engine reachable from another machine, using the file browser, the agent settings or a terminal without the window's session, an outside agent changing, replacing or overwriting your work without your Allow, a download made runnable without its checksums matching, or a file written outside where it should go.

Bugs that need someone to already control your computer, or to run a modified build of FormPromo, are ordinary bugs: please open an issue for those.
