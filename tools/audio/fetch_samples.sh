#!/bin/bash
# Fetch the sample sets the HARROW audio pipeline renders from (nothing here is committed to the repo).
# Usage: HARROW_SAMPLES=/some/dir ./fetch_samples.sh     Licences: see ../credits_audio.md
set -e
D="${HARROW_SAMPLES:-/tmp/claude-0/s/376282304167/scratchpad/audio}"; mkdir -p "$D/sso_zip" "$D/sso_sf2" "$D/vsco" "$D/oga" "$D/meta"
# 1. Sonatina Symphonic Orchestra (SF2 conversion, one .sf2 per instrument)
if [ ! -f "$D/sso_sf2/Chorus - Male.sf2" ]; then
  curl -sL --retry 3 -o "$D/sso_zip/sso.zip" "https://archive.org/download/SonatinaSymphonicOrchestraSF2/Sonatina%20Symphonic%20Orchestra%20SF2.zip"
  (cd "$D/sso_sf2" && python3 -I -c "
import zipfile, os
z = zipfile.ZipFile('../sso_zip/sso.zip')
for i in z.infolist():
    n = os.path.basename(i.filename)
    if n.endswith('.sf2'): open(n, 'wb').write(z.read(i))")
  rm -f "$D/sso_zip/sso.zip"
fi
# 2. VSCO-2 Community Edition: needed folders, straight from the SFZ branch (file list from the archive.org mirror index)
if [ ! -f "$D/meta/vsco_want.txt" ]; then
  curl -sL "https://archive.org/download/vsco-2-ce-sfz/VSCO-2-CE-SFZ.rar/" | python3 -I -c "
import re, html, sys
names = [html.unescape(n) for u, n in re.findall(r'<a href=\"([^\"]*)\">([^<]+)</a>', sys.stdin.read())]
pat = re.compile(r'Strings/(Solo Contrabass/(Sus|Trem|Spic)|Cello Section/(susvib|trem|spic)|Viola Section/(susvib|trem)|Violin Section/(susvib|trem)|Harp)|Brass/(Tuba|F Horn|Tenor Trombone)/[Ss]us|/Percussion/|VSCO 1 Percussion|Miscellania')
print('\n'.join(n for n in names if n.endswith('.wav') and pat.search(n)))" > "$D/meta/vsco_want.txt"
fi
while IFS= read -r f; do
  rel="${f#VSCO-2-CE-SFZ/}"; dst="$D/vsco/$rel"; [ -s "$dst" ] && continue; mkdir -p "$(dirname "$dst")"
  enc=$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$rel")
  curl -sfL --retry 3 -o "$dst" "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/SFZ/$enc" || echo "FAIL $rel"
done < "$D/meta/vsco_want.txt"
# 3. OpenGameArt packs (audio files only are extracted)
get() { [ -d "$D/oga/$1" ] && return 0; mkdir -p "$D/oga/$1"; curl -sL -o "$D/oga/$1/src.zip" "$2"; python3 -I - "$D/oga/$1" <<'PY'
import zipfile, sys, os
d = sys.argv[1]; z = zipfile.ZipFile(d + '/src.zip')
for i in z.infolist():
    n = i.filename.replace('\\', '/')
    if i.is_dir() or '..' in n or n.startswith('/') or not n.lower().endswith(('.wav', '.ogg', '.mp3', '.flac', '.txt')): continue
    p = os.path.join(d, n); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(z.read(i))
os.unlink(d + '/src.zip')
PY
}
B=https://opengameart.org/sites/default/files
get cc0sfx1 "$B/100-CC0-SFX_0.zip"; get cc0sfx2 "$B/sfx_100_v2.zip"; get rpg80 "$B/80-CC0-RPG-SFX_0.zip"
get steps "$B/%5Bkdd%5DDifferentSteps_0.zip"; get gunshots "$B/sounds.zip"; get bang25 "$B/25-CC0-bang-sfx.zip"
get woodmetal "$B/100-CC0-wood-metal-SFX.zip"; get water "$B/water-splash-slime-sfx.zip"; get rain "$B/Rain%20MP3.zip"
mkdir -p "$D/oga/reload"; [ -s "$D/oga/reload/gun_reload_lock_or_click_sound.mp3" ] || curl -sL -o "$D/oga/reload/gun_reload_lock_or_click_sound.mp3" "$B/gun_reload_lock_or_click_sound.mp3"
echo "samples ready in $D"
