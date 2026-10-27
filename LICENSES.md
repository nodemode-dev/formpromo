# Licences · formpromo

FormPromo is GPL-3.0-only (`LICENSE`; the short form is `NOTICE.md`). This ledger lists every dependency, program and data file FormPromo uses, what it is used for, and whether it ships in a distributed build. A row is added before the thing is used.

## Python packages (backend)

| Package | Version | Licence | Used for | Ships |
| --- | --- | --- | --- | --- |
| jsonschema | 4.26.0 | MIT | validating kits, templates and documents | yes |
| attrs | 26.1.0 | MIT | jsonschema dependency | yes |
| jsonschema-specifications | 2025.9.1 | MIT | jsonschema dependency | yes |
| referencing | 0.37.0 | MIT | jsonschema dependency | yes |
| rpds-py | 2026.6.3 | MIT | jsonschema dependency | yes |
| pillow | 12.3.0 | MIT-CMU | image sizes and thumbnails on ingest | yes |

The licences above are read from each installed package's own metadata (`pip show`).

## Pipeline tools (not part of a distributed build)

| Tool | Licence | Used for |
| --- | --- | --- |
| Playwright with Chromium | Apache-2.0 (Playwright), BSD-style (Chromium) | recording takes and rendering the preview frames |
| numpy, librosa, soundfile, pyloudnorm, matplotlib | each project's own licence, to be vetted when a build ships them | music analysis and beds |
| FFmpeg, ffprobe | LGPL or GPL depending on the build | probing and encoding; always run as a separate program found on the computer, never bundled |

## Fonts named by kits

| Font | Licence |
| --- | --- |
| Inter | SIL Open Font License 1.1 |
| JetBrains Mono | SIL Open Font License 1.1 |

Footage, music, stock photos and recordings in a kit belong to their owners; each asset records its own licence and credit in the kit.
