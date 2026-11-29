import hashlib
import os
import re
import subprocess
from typing import List, Tuple

SKILLS = ".claude/skills"
SKILL_LICENCE = re.compile(r"^(licen[cs]es?|copying|notice|credits|authors|ofl)([-_.].*)?$", re.IGNORECASE)
FFMPEG_RELEASES = "https://github.com/nodemode-dev/formcut-binaries/releases/tag/ffmpeg-{release}"
LGPL_URL = "https://www.gnu.org/licenses/old-licenses/lgpl-2.1.txt"
PLAYWRIGHT_PIN = re.compile(r"^\s*playwright\s*==\s*([^\s;#]+)", re.MULTILINE)
RELEASE_LINE = re.compile(r'^RELEASE\s*=\s*"([^"]+)"', re.MULTILINE)

LUCIDE_ISC = """ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright
(c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby
granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
"""

FEATHER_MIT = """The MIT License (MIT)

Copyright (c) 2013-2022 Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
"""


def _read(repo: str, rel: str) -> str:
    with open(os.path.join(repo, rel), encoding="utf-8", errors="replace") as handle:
        return handle.read()


def _skill_files(repo: str) -> List[str]:
    try:
        out = subprocess.run(["git", "ls-files", "--", SKILLS], cwd=repo, capture_output=True, text=True, check=True).stdout
        paths = out.splitlines()
    except (OSError, subprocess.SubprocessError):
        paths = [os.path.relpath(os.path.join(top, name), repo).replace(os.sep, "/")
                 for top, _dirs, names in os.walk(os.path.join(repo, SKILLS)) for name in names]
    return sorted(p for p in paths if SKILL_LICENCE.match(p.rsplit("/", 1)[-1]) and os.path.isfile(os.path.join(repo, p)))


def skill_files(repo: str) -> List[Tuple[str, str, str]]:
    """Every licence, notice or credits file inside the agent skills the engine freezes in, as (path, short hash, text)."""
    found = []
    for rel in _skill_files(repo):
        text = _read(repo, rel)
        found.append((rel, hashlib.sha256(text.encode()).hexdigest()[:12], text))
    return found


def ffmpeg_release(repo: str) -> str:
    match = RELEASE_LINE.search(_read(repo, "backend/app/ffmpeg_record.py"))
    return match.group(1) if match else "unknown"


def playwright_version(repo: str) -> str:
    match = PLAYWRIGHT_PIN.search(_read(repo, "backend/requirements_desktop.txt"))
    return match.group(1) if match else "unknown"


def ffmpeg_note(release: str) -> Tuple[str, str]:
    url = FFMPEG_RELEASES.format(release=release)
    return url, (f"Not bundled. When no ffmpeg is on PATH the engine downloads this LGPL build (--disable-gpl --disable-nonfree; "
                 f"libopus and libvpx BSD-3-Clause) from {url} and checks every file against backend/app/ffmpeg_record.py. "
                 f"That release carries its own THIRD-PARTY-NOTICES.txt, the LGPL-2.1 licence text and the source code; the "
                 f"LGPL-2.1 text also ships in licenses/LGPL-2.1.txt and is at {LGPL_URL}. An ffmpeg already on PATH is used "
                 "instead and keeps its own licence.")


def chromium_note(version: str) -> Tuple[str, str]:
    return "https://playwright.dev/docs/browsers", (
        f"Not bundled. The first time the Film output finds no browser, the engine runs Playwright {version}'s own installer, "
        "which downloads its Chromium build into the per-person ms-playwright cache. Chromium is BSD-3-Clause with the "
        "third-party licences it lists itself (chrome://credits in that browser).")


GLYPHS_NOTE = ("pipeline/film/film.html carries 24 Lucide outline icon bodies, drawn with currentColor, as the film "
               "renderer's stand-in icons. Lucide is ISC; its Feather portions are MIT.")
WORLD_NOTE = ("pipeline/film/world.js is a dot mask rasterised from Natural Earth's 1:110m land polygons, which are in the "
              "public domain (naturalearthdata.com terms of use). Made with Natural Earth.")
