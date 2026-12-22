# HARROW audio credits and licences

All music and sound effects in `game/public/audio/` were rendered offline by the scripts in `tools/audio/`
from the recorded sample sets below, combined with original DSP synthesis. The score (theme, "the Hymn",
all cues) is original. No raw samples are stored in this repository; `tools/audio/fetch_samples.sh` re-downloads them.
A per-file list of which recordings went into which track is in `tools/audio/qc_report.txt`.

| What | Used for | Author | Licence | URL |
|---|---|---|---|---|
| VSCO-2 Community Edition (SFZ branch) | Solo contrabass (sustain, tremolo), viola/cello section tremolo, tuba, tenor trombone, gong, bowed/scraped cymbal, bass-drum rubs, anvil, brake drum, claves, guiro, maraca, triangle, hand-brushed drum, and the "Miscellania Raw" found sounds (metal hits, glass breaks, chain grind, brick scrape, electrical zaps) | Versilian Studios: Sam Gossner and Simon Dalzell (sample cutting: Elan Hickler / Soundemote) | CC0 1.0 (public domain dedication) | https://github.com/sgossner/VSCO-2-CE |
| Sonatina Symphonic Orchestra (SSO), SF2 conversion | Solo cello, solo violin, string sections (sustain / staccato), female and male chorus, horns, trombones, trumpets, tuba, timpani, bass drum, cymbals and tam-tam, concert harp, grand piano, chimes, glockenspiel | Mattias Westlund (2011) and contributors; maintained by Peter Eastman | Creative Commons Sampling Plus 1.0 | http://sso.mattiaswestlund.net/ , https://github.com/peastman/sso , files fetched from https://archive.org/details/SonatinaSymphonicOrchestraSF2 |
| "Gunshot sounds" (cz, sks, mosin, shotty) | Transient/body layer of pistol, SMG, carbine, shotgun, rifle and anti-materiel shots, bolt action, distant gunfire | Vincent Sevedge (submitted to OpenGameArt by Tabasco) | CC BY 3.0 per the licence text inside the archive (the OpenGameArt page says CC0; the stricter one is assumed) | https://opengameart.org/content/gunshot-sounds |
| "100 CC0 SFX" | Clicks, switches, paper, door creak, hits, plops, glass, wooden box, explosion layer | rubberduck | CC0 1.0 | https://opengameart.org/content/100-cc0-sfx |
| "100 CC0 SFX #2" | Footsteps (stone, wood), stone debris, metal hits, water loop, thunder | rubberduck | CC0 1.0 | https://opengameart.org/content/100-cc0-sfx-2 |
| "80 CC0 RPG SFX" | Stone debris layers | rubberduck | CC0 1.0 | https://opengameart.org/content/80-cc0-rpg-sfx |
| "25 CC0 bang / firework SFX" | Cannon/bang layers of the explosion and anti-materiel shot | rubberduck | CC0 1.0 | https://opengameart.org/content/25-cc0-bang-firework-sfx |
| "100 CC0 metal and wood SFX" | Metal latches, wood creaks/cracks/hits, keys, metal sheet, tools | rubberduck | CC0 1.0 | https://opengameart.org/content/100-cc0-metal-and-wood-sfx |
| "40 CC0 water / splash / slime SFX" | Drips, bubbles, splashes, water loop | rubberduck | CC0 1.0 | https://opengameart.org/content/40-cc0-water-splash-slime-sfx |
| "Different steps on wood, stone, leaves, gravel and mud" | Footsteps | TinyWorlds | CC0 1.0 | https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud |
| "Rain (loopable)" | Rain ambience bed | Ylmir | CC0 1.0 | https://opengameart.org/content/rain-loopable |
| "Gun reload lock or click sound" | Magazine and dry-fire clicks | pauliuw | CC0 1.0 | https://opengameart.org/content/gun-reload-lock-or-click-sound |

## Notes on the two non-CC0 sources

**Sonatina Symphonic Orchestra — Creative Commons Sampling Plus 1.0.** The licence permits sampling and
transforming the recordings into new works, including commercial ones, and distributing those works; it asks for
attribution (this file, and a line in the in-game credits) and does not permit using the samples in advertising
other than to promote the new work itself. The archive.org upload of the SF2 conversion is tagged CC BY 3.0 by its
uploader; the original author's licence (Sampling Plus 1.0) is the one relied on here. Mattias Westlund's own
statement, repeated in the SSO README, is that the library was assembled from free / CC-licensed / public-domain
sources and that for "a few very old soundfonts" the original authors are unknown. That provenance caveat applies to
the choir and orchestra samples used in this score.

**Gunshot recordings — CC BY 3.0.** Attribution required: "Gunshot sounds © 2009 Vincent Sevedge, CC BY 3.0".

Suggested in-game credits line:
"Music and sound rendered from VSCO-2 CE (Versilian Studios, CC0), Sonatina Symphonic Orchestra (Mattias Westlund,
CC Sampling Plus 1.0), gunshot recordings by Vincent Sevedge (CC BY 3.0) and CC0 sound packs by rubberduck,
TinyWorlds, Ylmir and pauliuw (OpenGameArt)."
