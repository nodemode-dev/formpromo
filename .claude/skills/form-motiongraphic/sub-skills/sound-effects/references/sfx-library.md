# Sound library documents (Barty-Bart/motion-graphics sound-effects)

LICENSES.md, MUSIC.md and TOP-PICKS.md from the upstream sound-effects skill, merged verbatim so the pack stays inside its file budget.

## Contents

- LICENSES.md
- MUSIC.md
- TOP-PICKS.md

## LICENSES.md

Upstream file: `skills/sound-effects/LICENSES.md`

## Licences

### Code and docs
The scripts and SKILL.md are licensed under the repo's licence. The sound-pass approach is credited to Vox (@Voxyz_ai).

### Bundled sound effects (`sfx/`): all CC0 1.0 (public domain dedication)
https://creativecommons.org/publicdomain/zero/1.0/. You may use, modify and redistribute them, including in monetised videos and inside this repo. Attribution is optional, but credit is given below.
- **Kenney** audio packs (Interface Sounds, UI Audio, Digital Audio, Impact Sounds, Sci-fi Sounds), https://kenney.nl/assets. Each pack's License.txt states CC0.
- **Freesound**: only sounds whose page shows CC0 were used, verified per sound on 12 Oct 2026. The files are Freesound's HQ previews of those sounds.

Changes made: leading silence trimmed, length capped (4 s; risers 6 s; ambience 20 s with fades), one-shots peak-normalised to -3 dBFS, ambience normalised to -35 LUFS, converted to 48 kHz WAV, then for this repo: trailing silence below -60 dB trimmed and encoded as OGG Vorbis (q4; ambience q3), mono where both channels were identical.

| File | Category | Seconds | Author | Source |
|---|---|---|---|---|
| kit/whoosh.ogg | whoosh | kit | qubodup | [source](https://freesound.org/people/qubodup/sounds/60013/) |
| kit/click.ogg | click | kit | adh.dreaming | [source](https://freesound.org/people/adh.dreaming/sounds/671105/) |
| runtime: https://assets.mixkit.co/active_storage/sfx/1392/1392-preview.mp3 | typing | kit | Mixkit | [source](https://mixkit.co/free-sound-effects/typing/) |
| kit/pop.ogg | pop | kit | ethernel0 | [source](https://freesound.org/people/ethernel0/sounds/776016/) |
| kit/riser.ogg | riser | kit | BeaconStudio | [source](https://freesound.org/people/BeaconStudio/sounds/859482/) |
| kit/impact.ogg | impact | kit | peoplearehappy | [source](https://freesound.org/people/peoplearehappy/sounds/841274/) |
| kit/tick.ogg | tick | kit | Squirrel_404 | [source](https://freesound.org/people/Squirrel_404/sounds/683048/) |
| whoosh/fs830856.ogg | whoosh | 0.35 | MeanRaccoon via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/MeanRaccoon/sounds/830856/) |
| whoosh/fs810485.ogg | whoosh | 0.58 | CVLTIV8R via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/CVLTIV8R/sounds/810485/) |
| whoosh/fs393811.ogg | whoosh | 0.2 | deleted_user_6479820 via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/deleted_user_6479820/sounds/393811/) |
| click/fs788933.ogg | click | 0.13 | Mediasaur via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/Mediasaur/sounds/788933/) |
| pop/fs527522.ogg | pop | 0.08 | Narjara via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/Narjara/sounds/527522/) |
| pop/fs323738.ogg | pop | 0.08 | Reitanna via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/Reitanna/sounds/323738/) |
| pop/fs202230.ogg | pop | 0.22 | deraj via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/deraj/sounds/202230/) |
| riser/fs867126.ogg | riser | 2.01 | Diim_1 via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/Diim_1/sounds/867126/) |
| impact/fs524817.ogg | impact | 0.66 | DeVern via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/DeVern/sounds/524817/) |
| impact/fs745291.ogg | impact | 0.29 | SamsterBirdies via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/SamsterBirdies/sounds/745291/) |
| tick/fs528561.ogg | tick | 0.11 | Jummit via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/Jummit/sounds/528561/) |
| tick/fs384187.ogg | tick | 0.13 | malle99 via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/malle99/sounds/384187/) |
| tick/fs721514.ogg | tick | 0.04 | BaggoNotes via Freesound (CC0; credit given voluntarily) | [source](https://freesound.org/people/BaggoNotes/sounds/721514/) |
| whoosh/fs-264777-swoosh.ogg | whoosh | 4.0 | Shinplaster via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Shinplaster/sounds/264777/) |
| whoosh/fs-169867-swoosh.ogg | whoosh | 2.21 | Halgrimm via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Halgrimm/sounds/169867/) |
| whoosh/fs-127197-fast-simple-chop-5-aif.ogg | whoosh | 0.48 | dave.des via Freesound (CC0; credit optional) | [source](https://freesound.org/people/dave.des/sounds/127197/) |
| whoosh/fs-683101-quick-woosh.ogg | whoosh | 1.86 | florianreichelt via Freesound (CC0; credit optional) | [source](https://freesound.org/people/florianreichelt/sounds/683101/) |
| pop/fs-447910-plop.ogg | pop | 0.24 | Breviceps via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Breviceps/sounds/447910/) |
| pop/fs-467951-ui-button-click.ogg | pop | 0.12 | benzix2 via Freesound (CC0; credit optional) | [source](https://freesound.org/people/benzix2/sounds/467951/) |
| pop/fs-258269-mouth-pop.ogg | pop | 0.32 | jcallison via Freesound (CC0; credit optional) | [source](https://freesound.org/people/jcallison/sounds/258269/) |
| pop/fs-514833-user-interface-menu-sounds-wav.ogg | pop | 4.0 | oussamaben via Freesound (CC0; credit optional) | [source](https://freesound.org/people/oussamaben/sounds/514833/) |
| pop/fs-824189-pop-in-sfx.ogg | pop | 0.45 | Sadiquecat via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Sadiquecat/sounds/824189/) |
| typing/fs-323432-typing.ogg | typing | 4.0 | Alivvie via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Alivvie/sounds/323432/) |
| typing/fs-79388-keyboard-typing-wav.ogg | typing | 4.0 | j1987 via Freesound (CC0; credit optional) | [source](https://freesound.org/people/j1987/sounds/79388/) |
| typing/fs-416777-digital-typing-wav.ogg | typing | 1.0 | Sky_Motion via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Sky_Motion/sounds/416777/) |
| typing/fs-511418-data-reveal-sound.ogg | typing | 2.03 | Sky_Motion via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Sky_Motion/sounds/511418/) |
| typing/fs-447909-keyboard-typing.ogg | typing | 3.8 | Breviceps via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Breviceps/sounds/447909/) |
| riser/fs-685256-riser-sound-effect-short-wav.ogg | riser | 2.46 | syntheffects via Freesound (CC0; credit optional) | [source](https://freesound.org/people/syntheffects/sounds/685256/) |
| riser/fs-396161-scary-hits-risers-001.ogg | riser | 6.0 | Xinematix via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Xinematix/sounds/396161/) |
| riser/fs-396160-scary-hits-risers-002.ogg | riser | 6.0 | Xinematix via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Xinematix/sounds/396160/) |
| riser/fs-174363-rewind.ogg | riser | 6.0 | kasa90 via Freesound (CC0; credit optional) | [source](https://freesound.org/people/kasa90/sounds/174363/) |
| riser/fs-464250-echo-chromatic-riser-wav.ogg | riser | 6.0 | DylanTheFish via Freesound (CC0; credit optional) | [source](https://freesound.org/people/DylanTheFish/sounds/464250/) |
| impact/fs-177242-cinematic-impact.ogg | impact | 4.0 | deleted_user_3277771 via Freesound (CC0; credit optional) | [source](https://freesound.org/people/deleted_user_3277771/sounds/177242/) |
| impact/fs-222517-dramatic-hit.ogg | impact | 4.0 | qubodup via Freesound (CC0; credit optional) | [source](https://freesound.org/people/qubodup/sounds/222517/) |
| impact/fs-347561-micheal-bay-hit.ogg | impact | 4.0 | Kinoton via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Kinoton/sounds/347561/) |
| ding/fs-349504-triangle-open-04.ogg | ding | 4.0 | cabled_mess via Freesound (CC0; credit optional) | [source](https://freesound.org/people/cabled_mess/sounds/349504/) |
| ding/fs-634690-lil-pip.ogg | ding | 0.07 | adh.dreaming via Freesound (CC0; credit optional) | [source](https://freesound.org/people/adh.dreaming/sounds/634690/) |
| ding/fs-571513-soft-notifications-bell-ding-d.ogg | ding | 0.76 | LegitCheese via Freesound (CC0; credit optional) | [source](https://freesound.org/people/LegitCheese/sounds/571513/) |
| transition/fs-702773-swipe-wav.ogg | transition | 0.84 | LilMati via Freesound (CC0; credit optional) | [source](https://freesound.org/people/LilMati/sounds/702773/) |
| transition/fs-786514-swoosh-v2.ogg | transition | 0.3 | migoreng1 via Freesound (CC0; credit optional) | [source](https://freesound.org/people/migoreng1/sounds/786514/) |
| transition/fs-856168-cyberpunk-glitch-hologram-tran.ogg | transition | 2.99 | brktkrgll via Freesound (CC0; credit optional) | [source](https://freesound.org/people/brktkrgll/sounds/856168/) |
| transition/fs-816262-broomstick-whoosh-3-quiet-okm1.ogg | transition | 0.41 | Sadiquecat via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Sadiquecat/sounds/816262/) |
| transition/fs-850347-swipe-various.ogg | transition | 4.0 | Gravy42 via Freesound (CC0; credit optional) | [source](https://freesound.org/people/Gravy42/sounds/850347/) |
| transition/fs-683096-woosh.ogg | transition | 1.59 | florianreichelt via Freesound (CC0; credit optional) | [source](https://freesound.org/people/florianreichelt/sounds/683096/) |
| glitch/fs-402451-fast-forward.ogg | glitch | 4.0 | plasterbrain via Freesound (CC0; credit optional) | [source](https://freesound.org/people/plasterbrain/sounds/402451/) |
| glitch/fs-339521-vhs-rewind-forward-and-eject.ogg | glitch | 4.0 | lucaslima via Freesound (CC0; credit optional) | [source](https://freesound.org/people/lucaslima/sounds/339521/) |
| glitch/fs-144546-touchs-wav.ogg | glitch | 4.0 | garogourou via Freesound (CC0; credit optional) | [source](https://freesound.org/people/garogourou/sounds/144546/) |
| ambience/fs-329533-room-tone-in-an-apartment-livi.ogg | ambience | 17.31 | leonelmail via Freesound (CC0; credit optional) | [source](https://freesound.org/people/leonelmail/sounds/329533/) |
| ambience/fs-426767-apartment-room-tone-wav.ogg | ambience | 20.0 | cMilan via Freesound (CC0; credit optional) | [source](https://freesound.org/people/cMilan/sounds/426767/) |
| ambience/fs-329569-roomtone-bedroom-yew.ogg | ambience | 20.0 | leonelmail via Freesound (CC0; credit optional) | [source](https://freesound.org/people/leonelmail/sounds/329569/) |
| click/kenney-interface-click-001.ogg | click | 0.1 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| click/kenney-interface-select-001.ogg | click | 0.04 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| click/kenney-interface-select-002.ogg | click | 0.04 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| click/kenney-interface-select-003.ogg | click | 0.37 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| click/kenney-interface-tick-001.ogg | click | 0.04 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| click/kenney-interface-toggle-001.ogg | click | 0.14 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| click/kenney-interface-toggle-002.ogg | click | 0.14 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| ui-blip/kenney-ui-rollover1.ogg | ui-blip | 0.22 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/ui-audio) |
| ui-blip/kenney-ui-rollover2.ogg | ui-blip | 0.05 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/ui-audio) |
| ui-blip/kenney-ui-rollover3.ogg | ui-blip | 0.07 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/ui-audio) |
| ui-blip/kenney-ui-rollover4.ogg | ui-blip | 0.07 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/ui-audio) |
| ui-blip/kenney-digital-twotone1.ogg | ui-blip | 0.61 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| ui-blip/kenney-digital-twotone2.ogg | ui-blip | 0.63 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| ui-blip/kenney-digital-threetone1.ogg | ui-blip | 0.76 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| ui-blip/kenney-digital-threetone2.ogg | ui-blip | 0.76 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| ui-blip/kenney-digital-pepsound1.ogg | ui-blip | 0.4 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| ui-blip/kenney-digital-pepsound2.ogg | ui-blip | 0.45 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| ui-blip/kenney-digital-pepsound3.ogg | ui-blip | 0.36 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| glitch/kenney-interface-glitch-002.ogg | glitch | 0.03 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| glitch/kenney-sci-computernoise-000.ogg | glitch | 4.0 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/sci-fi-sounds) |
| glitch/kenney-sci-computernoise-001.ogg | glitch | 4.0 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/sci-fi-sounds) |
| glitch/kenney-sci-computernoise-002.ogg | glitch | 4.0 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/sci-fi-sounds) |
| impact/kenney-impact-impactpunch-heavy-000.ogg | impact | 0.65 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/impact-sounds) |
| impact/kenney-impact-impactpunch-heavy-001.ogg | impact | 0.54 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/impact-sounds) |
| impact/kenney-impact-impactsoft-heavy-000.ogg | impact | 0.53 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/impact-sounds) |
| impact/kenney-impact-impactsoft-heavy-001.ogg | impact | 0.57 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/impact-sounds) |
| impact/kenney-sci-lowfrequency-explosion-000.ogg | impact | 1.99 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/sci-fi-sounds) |
| impact/kenney-sci-lowfrequency-explosion-001.ogg | impact | 0.99 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/sci-fi-sounds) |
| ding/kenney-interface-confirmation-001.ogg | ding | 0.29 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| ding/kenney-interface-confirmation-002.ogg | ding | 0.54 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| ding/kenney-interface-confirmation-003.ogg | ding | 0.32 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| ding/kenney-interface-bong-001.ogg | ding | 0.12 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| ding/kenney-interface-glass-001.ogg | ding | 0.28 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| ding/kenney-interface-glass-002.ogg | ding | 0.12 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| pop/kenney-interface-drop-001.ogg | pop | 0.13 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| pop/kenney-interface-drop-002.ogg | pop | 0.19 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| pop/kenney-interface-drop-003.ogg | pop | 0.19 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| pop/kenney-interface-pluck-001.ogg | pop | 0.1 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| pop/kenney-interface-pluck-002.ogg | pop | 0.16 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| pop/kenney-interface-maximize-001.ogg | pop | 0.25 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| pop/kenney-interface-maximize-002.ogg | pop | 0.25 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| transition/kenney-interface-maximize-005.ogg | transition | 0.5 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| transition/kenney-interface-maximize-006.ogg | transition | 0.38 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| transition/kenney-interface-minimize-001.ogg | transition | 0.26 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| transition/kenney-interface-minimize-002.ogg | transition | 0.26 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| transition/kenney-interface-scroll-001.ogg | transition | 1.0 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| transition/kenney-interface-scroll-002.ogg | transition | 1.0 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/interface-sounds) |
| riser/kenney-digital-phaserup1.ogg | riser | 0.42 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| riser/kenney-digital-phaserup2.ogg | riser | 0.33 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| riser/kenney-digital-phaserup3.ogg | riser | 0.46 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| riser/kenney-digital-powerup1.ogg | riser | 1.11 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| riser/kenney-digital-powerup2.ogg | riser | 0.35 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |
| riser/kenney-digital-powerup3.ogg | riser | 1.01 | Kenney (kenney.nl), CC0; credit optional | [source](https://kenney.nl/assets/digital-audio) |

### Runtime-only sources (NOT bundled)
- **Mixkit Sound Effects Free License** (https://mixkit.co/license/#sfxFree): you can use it in commercial videos, including monetised YouTube, with no attribution. Standalone redistribution of the files is not allowed, so the skill downloads them into your project at runtime. The URLs are under `runtime` in the manifest.

### Sources checked but not bundled
- **Pixabay sounds**: free for commercial use with no attribution, but it bans standalone distribution, so it can't be bundled. Pixabay also blocks non-browser downloads. https://pixabay.com/service/license-summary/
- **Sonniss #GameAudioGDC bundles**: royalty-free, allowed in monetised YouTube, no attribution needed. Raw redistribution and AI/ML training are not allowed, so they can't be bundled. Use them locally only. https://sonniss.com/gdc-bundle-license/
- **YouTube Audio Library**: allowed in monetised YouTube videos, but standalone distribution is not, and it's only available inside YouTube Studio. Not bundled. https://support.google.com/youtube/answer/3376882
- **Freesound CC-BY / CC-BY-NC sounds**: excluded. BY needs attribution handling, and NC is not commercial.

## MUSIC.md

Upstream file: `skills/sound-effects/MUSIC.md`

## Suggested music

Free tracks that suit Claude motion graphics, grouped by feel. All are from Mixkit under the **Mixkit Stock Music Free License** (checked 13 Oct 2026). They are **not** stored in this repo: download the one you pick into the user's project at runtime from `https://assets.mixkit.co/music/[id]/[id].mp3` and never commit it.

Before using one, do the licence check in `SKILL.md` (step 0): open the source page, confirm the licence hasn't changed, and confirm the user's use case is allowed.

Pass the track to the script like this, so `SOUND.md` and `CREDITS.txt` record it:
```
--music-source '"Tech House vibes" by Alejandro Magaña (A. M.), Mixkit #130' --music-license "Mixkit Stock Music Free License"
```

### High energy (launches, hype reels, fast cuts)
| Mixkit # | Track | Artist | Length | Feel |
|---|---|---|---|---|
| 130 | Tech House vibes | Alejandro Magaña (A. M.) | 1:42 | house, bass and drums, about 122 BPM |
| 171 | Techno Fights | Alejandro Magaña (A. M.) | 1:49 | house, propulsive, restless |
| 132 | Hazy After Hours | Alejandro Magaña (A. M.) | 2:07 | house, relaxed groove |
| 702 | Pop 09 | Grigoriy Nuzhny | 1:08 | positive, futuristic |
| 1168 | Coffee or Tea | Michael Ramir C. | 2:05 | electronic, positive, futuristic |

### Clean product demos and tutorials
| Mixkit # | Track | Artist | Length | Feel |
|---|---|---|---|---|
| 834 | It's Love | Michael Ramir C. | 1:37 | corporate, uplifting |
| 732 | Pop Track 06 | Lily J | 1:54 | corporate, futuristic |
| 634 | Your Breath | Eugenio Mininni | 3:56 | corporate, positive |

### Calm explainers and B-roll
| Mixkit # | Track | Artist | Length | Feel |
|---|---|---|---|---|
| 419 | Pilates and Yoga | Arulo | 1:36 | ambient, calm |
| 517 | Jungle Voices | Diego Nava | 1:38 | electronic, relaxed |

### Teasers and tension
| Mixkit # | Track | Artist | Length | Feel |
|---|---|---|---|---|
| 140 | Cyberpunk City | Alejandro Magaña (A. M.) | 1:40 | mysterious, eerie |
| 723 | Other World | Lily J | 1:36 | chillout, tension |

Browse more on Mixkit's genre pages, for example `https://mixkit.co/free-stock-music/electronica/`. The number in a track's preview link (`assets.mixkit.co/music/[id]/…`) is its Mixkit #.

### What the Mixkit Stock Music Free License allows (as of 13 Oct 2026)
- **Allowed:** YouTube videos, social media posts (Instagram, TikTok and others), online ads, podcasts, education, commercial and non-commercial. No credit required.
- **Not allowed:** CDs or DVDs, TV or radio broadcast, video games, remixing it or putting it in a music-only track, claiming it as your own, or registering it with Content ID or any rights management service.
- If a platform claims it, Mixkit asks you to forward the claim to team@mixkit.co.
- Licence page: https://mixkit.co/license/#musicFree

### Other places to find music
Check each one's current terms against the user's use case before using it.
- **YouTube Audio Library** (YouTube Studio → Audio Library): free, for YouTube videos; some tracks need a credit line, shown next to the track.
- **Epidemic Sound**, **Artlist** and similar: paid subscriptions. The licence covers the channels and period of the user's subscription; ask the user if they have one.
- **The user's own track**: ask where it came from and what licence they have.

## TOP-PICKS.md

Upstream file: `skills/sound-effects/TOP-PICKS.md`

## Top picks: sound effects for Claude motion graphics

Picked for Shorts, Reels and YouTube motion graphics, 12 Oct 2026. DEFAULT marks the default kit sound the skill uses first. We credit every creator, including CC0 ones, because they made it.

Licences: **CC0** = public domain; bundled in this repo, credit optional. **Mixkit** = free for videos, including monetised YouTube and Instagram, but can't be redistributed, so the skill downloads it at runtime and it is never committed.

### whoosh

| | Sound | Creator | Licence | Source |
|---|---|---|---|---|
| DEFAULT | Whoosh | qubodup | CC0 1.0 | https://freesound.org/people/qubodup/sounds/60013/ |
|  | Fast whoosh transition | Mixkit | Mixkit SFX Free License | https://mixkit.co/free-sound-effects/whoosh/ (Mixkit item #1490) |
|  | Arrow whoosh | Mixkit | Mixkit SFX Free License | https://mixkit.co/free-sound-effects/whoosh/ (Mixkit item #1491) |

### click

| | Sound | Creator | Licence | Source |
|---|---|---|---|---|
| DEFAULT | Classic Click | adh.dreaming | CC0 1.0 | https://freesound.org/people/adh.dreaming/sounds/671105/ |
|  | kenney-interface-click-001.wav | Kenney | CC0 1.0 | https://kenney.nl/assets/interface-sounds |
|  | kenney-interface-select-001.wav | Kenney | CC0 1.0 | https://kenney.nl/assets/interface-sounds |

### typing

| | Sound | Creator | Licence | Source |
|---|---|---|---|---|
| DEFAULT | Fast laptop keyboard typing | Mixkit | Mixkit SFX Free License | https://mixkit.co/free-sound-effects/typing/ (Mixkit item #1392) |
|  | Keyboard typing | Mixkit | Mixkit SFX Free License | https://mixkit.co/free-sound-effects/typing/ (Mixkit item #1386) |
|  | Slow typing on a keyboard | Mixkit | Mixkit SFX Free License | https://mixkit.co/free-sound-effects/typing/ (Mixkit item #2532) |

### pop

| | Sound | Creator | Licence | Source |
|---|---|---|---|---|
| DEFAULT | POP SFX Neutral | ethernel0 | CC0 1.0 | https://freesound.org/people/ethernel0/sounds/776016/ |
|  | ppop.wav | Narjara | CC0 1.0 | https://freesound.org/people/Narjara/sounds/527522/ |
|  | Message pop alert | Mixkit | Mixkit SFX Free License | https://mixkit.co/free-sound-effects/pop/ (Mixkit item #2354) |

### riser

| | Sound | Creator | Licence | Source |
|---|---|---|---|---|
| DEFAULT | Cinematic Riser #3 subtle | BeaconStudio | CC0 1.0 | https://freesound.org/people/BeaconStudio/sounds/859482/ |
|  | Riser sound effect short.wav | syntheffects | CC0 1.0 | https://freesound.org/people/syntheffects/sounds/685256/ |
|  | Cinematic trailer riser | Mixkit | Mixkit SFX Free License | https://mixkit.co/free-sound-effects/riser/ (Mixkit item #790) |

### impact

| | Sound | Creator | Licence | Source |
|---|---|---|---|---|
| DEFAULT | soft_impact3 | peoplearehappy | CC0 1.0 | https://freesound.org/people/peoplearehappy/sounds/841274/ |
|  | Cinematic whoosh deep impact | Mixkit | Mixkit SFX Free License | https://mixkit.co/free-sound-effects/impact/ (Mixkit item #1143) |
|  | Oil Drum Soft Impact.wav | DeVern | CC0 1.0 | https://freesound.org/people/DeVern/sounds/524817/ |

### tick

| | Sound | Creator | Licence | Source |
|---|---|---|---|---|
| DEFAULT | Click / Tick | Squirrel_404 | CC0 1.0 | https://freesound.org/people/Squirrel_404/sounds/683048/ |
|  | Soft UI Button Click | Jummit | CC0 1.0 | https://freesound.org/people/Jummit/sounds/528561/ |
|  | Click Tick.wav | malle99 | CC0 1.0 | https://freesound.org/people/malle99/sounds/384187/ |

### Suggested credit line (description)

Sound effects: "Whoosh" by qubodup (https://freesound.org/people/qubodup/sounds/60013/), CC0; "Classic Click" by adh.dreaming (https://freesound.org/people/adh.dreaming/sounds/671105/), CC0; "Fast laptop keyboard typing" by Mixkit (https://mixkit.co/free-sound-effects/typing/), Mixkit Free License; "POP SFX Neutral" by ethernel0 (https://freesound.org/people/ethernel0/sounds/776016/), CC0; "Cinematic Riser #3 subtle" by BeaconStudio (https://freesound.org/people/BeaconStudio/sounds/859482/), CC0; "soft_impact3" by peoplearehappy (https://freesound.org/people/peoplearehappy/sounds/841274/), CC0; "Click / Tick" by Squirrel_404 (https://freesound.org/people/Squirrel_404/sounds/683048/), CC0. Sound-pass approach: Vox (@Voxyz_ai).
