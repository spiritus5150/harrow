#!/bin/bash
# Re-render the whole HARROW audio library (music + SFX) and rebuild manifest.json + QC table.
# Needs the sample sets fetched into $HARROW_SAMPLES (see ../credits_audio.md and fetch_samples.sh).
set -e
cd "$(dirname "$0")"
python3 compose_music.py theme_main shelter &
python3 compose_music.py raid_dusk raid_night finale &
python3 compose_music.py tension combat extract stingers &
wait
python3 sfx.py tripod & python3 sfx.py drone weapons & python3 sfx.py foley ui & python3 sfx.py world &
wait
python3 build_manifest.py
python3 verify_music.py
