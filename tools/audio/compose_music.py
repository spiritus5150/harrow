"""HARROW score. One function per cue; `python3 compose_music.py <cue> [...]` or `all`.

One coherent score in D minor.  Recurring material (see orch.py):
  * main theme THEME_A (solo cello) whose last two bars state
  * "the Hymn": A - F - E, the tripods' slow three-note descending call, quoted by the choir.
"""
import sys, os, json
import numpy as np
from sampler import Score, make_ir, n2m, rawkit, USED, SR
from orch import (O, V, CV, THEME_A, CHORDS_A, THEME_B, CHORDS_B, pad, hymn, HALL, ROOM, VAST,
                  TIMP, TIMP_ROLL, BD_P, BD_F, TAM_A, TAM_B, TAM_C, PIATTI, CYMROLL_F, CYMROLL_MF, CYMROLL_P)
from common import master, loop_file, write_mp3, write_mp3_checked, save_meta, lufs, db

STR5 = ['basses', 'celli', 'violas', 'vln2', 'vln1']
CH5 = ['choir_m', 'choir_m', 'choir_m', 'choir_f', 'choir_f']


def tp(text, st):
    """Transpose a line of 'pitch:dur' tokens by st semitones."""
    out = []
    for tok in text.split():
        p, d = tok.split(':')
        out.append(tok if p == 'r' else '%d:%s' % (n2m(p) + st, d))
    return ' '.join(out)


def strings(S, send=0.42, g=0.0):
    S.track('vln1', O.vln1, gain=-5 + g, pan=-0.4, send=send)
    S.track('vln2', O.vln2, gain=-6 + g, pan=-0.18, send=send)
    S.track('violas', O.violas, gain=-5 + g, pan=0.12, send=send)
    S.track('celli', O.celli, gain=-5 + g, pan=0.3, send=send)
    S.track('basses', O.basses, gain=-4 + g, pan=0.4, send=send * 0.8)


def choir(S, g=0.0, send=0.65, lp=None):
    S.track('choir_f', O.choir_f, gain=-4 + g, pan=-0.12, send=send, lp=lp, human=(0.03, 4))
    S.track('choir_m', O.choir_m, gain=-4 + g, pan=0.12, send=send, lp=lp, human=(0.03, 4))


def perc(S, g=0.0):
    S.track('timp', O.timp, gain=-3 + g, pan=0.2, send=0.45, human=(0.005, 4), fixed=True, tone=False)
    S.track('bd', O.bd, gain=-2 + g, pan=0.0, send=0.4, human=(0.005, 3), fixed=True, tone=False)
    S.track('cym', O.cym, gain=-8 + g, pan=-0.2, send=0.5, human=(0.005, 3), fixed=True, tone=False)


def finish(S, ir, loop, target, key, wet=1.0, q=4, extra=None):
    y = S.render(make_ir(**ir), loop=loop, wet=wet)
    y = master(y, target_lufs=target)
    if loop:
        f, ls, le = loop_file(y)
    else:
        f, ls, le = y, 0.0, 0.0
    f = write_mp3_checked('music/%s.mp3' % S.name, f, q=q)
    used = {k: sorted(v) for k, v in USED.items() if k.startswith(S.name + '/')}
    save_meta('music', S.name, file='music/%s.mp3' % S.name, duration=len(f) / SR, loop=loop, loopStart=ls, loopEnd=le,
              bpm=S.bpm, key=key, stems_db=S.stems, chart=S.chart(), samples=used, notes=len(S.events), extra=extra or '')
    print('%s: %.2fs loop=%s notes=%d LUFS %.1f peak %.1f dB' % (S.name, len(f) / SR, loop, len(S.events), lufs(f), db(np.abs(f).max())))
    print('  stems dB: ' + ', '.join('%s %.0f' % kv for kv in S.stems.items()))


# ------------------------------------------------------------------ 1. theme_main
def theme_main():
    S = Score('theme_main', 56, 112, seed=1)
    S.track('cello', O.cello, gain=-1.5, pan=0.06, send=0.4, human=(0.018, 4))
    strings(S, g=2); choir(S, g=2)
    S.track('vln1mel', O.vln1, gain=-2, pan=-0.3, send=0.45, attack=0.12)
    S.track('cellimel', O.celli, gain=-6, pan=0.25, send=0.45, attack=0.12)
    S.track('horns', O.horns, gain=-5, pan=-0.25, send=0.55, attack=0.25)
    S.track('tbns', O.tbns, gain=-5, pan=0.3, send=0.55, attack=0.2)
    S.track('harp', O.harp, gain=-1, pan=-0.35, send=0.5)
    perc(S)
    # --- bars 1-4: intro. Open fifth drone; choir whispers the Hymn (A-F-E) in bars 3-4.
    intro = [('D5', 8), ('Bbmaj7', 2), ('Gm7', 2), ('A5', 4)]
    pad(S, ['basses', 'celli', 'violas', None, None], intro, 0, vel=44)
    hymn(S, ['choir_m', 'choir_f'], 8, (2, 2, 4), vel=48)
    for b, p in [(0, 'D3'), (2, 'A3'), (5, 'D4'), (9, 'A2'), (13, 'E4')]:
        S.note('harp', b, p, 3, 56)
    # --- bars 5-12: solo cello states the theme over sustained strings.
    S.line('cello', 16, THEME_A, vel=82, legato=0.07, arc=14)
    pad(S, STR5, CHORDS_A, 16, vel=lambda b: 48 + (b - 16) * 0.3)
    for i, (r, u) in enumerate(zip('D3 Bb2 F3 A2 D3 G2 Bb2 A2'.split(), 'A3 F3 C4 E3 A3 D3 F3 E3'.split())):
        S.note('harp', 16 + 4 * i, r, 3, 56); S.note('harp', 18 + 4 * i, u, 2, 48)
    # --- bars 13-20: violins take the theme 8va, cello counter-line, choir + horns enter, swell.
    prog2 = CHORDS_A[:-1] + [('A', 4)]
    S.line('vln1mel', 48, tp(THEME_A, 12), vel=88, legato=0.08, arc=16)
    S.line('cellimel', 48, THEME_A, vel=74, legato=0.08, arc=12)
    S.line('cello', 48, "F3:2 E3:1 D3:1 D3:2 Bb2:2 C3:1 F3:2 E3:1 E3:2 C3:2 F3:2 A3:2 G3:1.5 A3:.5 Bb3:2 D4:2 Bb3:2 C#4:4",
           vel=80, legato=0.07, arc=10)
    pad(S, STR5, prog2, 48, vel=lambda b: 60 + (b - 48) * 0.55)
    pad(S, CH5, prog2[:6], 48, vel=lambda b: 58 + (b - 48) * 0.9, voic=CV)
    pad(S, [None, 'tbns', 'horns', 'horns', None], prog2, 48, vel=lambda b: 54 + (b - 48) * 0.7)
    hymn(S, ['choir_m', 'choir_f', 'choir_f', 'tbns'], 72, (2, 2, 4), vel=98, octs=(3, 4, 5, 2))
    pad(S, ['choir_m', 'choir_m', None, None, None], prog2[6:], 72, vel=88, voic=CV)
    S.note('timp', 44, TIMP_ROLL['A'], 4, 70, attack=3.2, release=0.5)
    S.note('timp', 48, TIMP['D'], 2, 100); S.note('bd', 48, BD_F, 2, 85)
    S.note('timp', 60, TIMP['A'], 2, 70)
    S.note('cym', 60.5, CYMROLL_MF, 3.5, 70, attack=2.8, release=1.5)
    S.note('timp', 61, TIMP_ROLL['D'], 3, 80, attack=2.5, release=0.4)
    S.note('timp', 64, TIMP['D'], 2, 112); S.note('bd', 64, BD_F, 2, 100); S.note('cym', 64, TAM_B, 6, 62)
    S.note('timp', 68, TIMP['G'], 2, 92); S.note('timp', 72, TIMP['Bb'], 2, 96)
    S.note('timp', 76, TIMP['A'], 2, 108); S.note('timp', 76.2, TIMP_ROLL['A'], 3.6, 84, attack=0.3, release=1.2)
    # --- bars 21-28: deceptive cadence to Bb, the cello alone again; ends open on A5 (loops to D).
    S.line('cello', 80, THEME_B, vel=80, legato=0.07, arc=6)
    S.line('cello', 96, "D3:1 A3:2.5 G3:.5 F3:2 D3:2 A3:2 F3:2 E3:4", vel=68, legato=0.07, arc=8)
    pad(S, STR5, CHORDS_B, 80, vel=lambda b: 62 - (b - 80) * 0.8)
    pad(S, [None, None, None, 'choir_f', 'choir_f'], CHORDS_B, 80, vel=52, voic=CV)
    outro = [('Dm', 4), ('Bb', 4), ('Bbmaj7', 2), ('Gm7', 2), ('A5', 4)]
    pad(S, ['basses', 'celli', 'violas', None, None], outro, 96, vel=44)
    hymn(S, ['choir_m', 'choir_f'], 104, (2, 2, 4), vel=46)
    for i, r in enumerate('Bb2 A2 G2 A2 D3 Bb2 Bb2 A2'.split()):
        S.note('harp', 80 + 4 * i, r, 3, 54)
    S.note('bd', 80, BD_P, 2, 70)
    finish(S, HALL, True, -16.0, 'D minor', q=4)


# ------------------------------------------------------------------ 2. shelter
def piano_bar(S, b, ch, vel=50, pat=0):
    v = V[ch].split()
    S.note('piano', b, v[0] if n2m(v[0]) >= 34 else n2m(v[0]) + 12, 2.9, vel + 2)
    if pat == 0:
        S.note('piano', b + 1, v[2], 1.9, vel - 6); S.note('piano', b + 2, v[3], 1.0, vel - 4)
    elif pat == 1:
        S.note('piano', b + 1, v[3], 1.9, vel - 6); S.note('piano', b + 2, v[4], 1.0, vel - 3)
    else:
        S.note('piano', b + 1, v[2], 1.9, vel - 6); S.note('piano', b + 1.5, v[3], 1.4, vel - 8); S.note('piano', b + 2, v[4], 1.0, vel - 4)


def shelter():
    S = Score('shelter', 72, 108, seed=2)
    S.track('piano', O.piano, gain=0, pan=-0.12, send=0.3, human=(0.022, 6), width=0.7)
    S.track('cello', O.cello, gain=-2.5, pan=0.15, send=0.33, human=(0.02, 4))
    S.track('violin', O.violin, gain=-5, pan=-0.25, send=0.4, human=(0.02, 4))
    strings(S, send=0.35, g=2)
    main = ['F', 'Am/E', 'Dm', 'Bb', 'F/C', 'C', 'Dm', 'Bbmaj7']
    mid = ['Gm', 'C', 'F', 'Dm', 'Gm', 'Bbmaj7', 'Gm7', 'C']
    out = ['F', 'Am/E', 'Dm', 'Bb', 'F/C', 'C', 'Bbadd9', 'C']
    bars = main[:4] + main + mid + main + out
    for i, ch in enumerate(bars):
        sec = 0 if i < 4 else 1 if i < 12 else 2 if i < 20 else 3 if i < 28 else 4
        piano_bar(S, 3 * i, ch, vel=[50, 52, 48, 58, 48][sec], pat=[0, i % 2, 2, 2 if i % 2 else 1, 0][sec])
    mel = "F3:1 C4:2 C4:1 A3:2 F3:1 A3:2 G3:1 F3:1 D3:1 F3:1 C4:2 E4:1.5 D4:.5 C4:1 D4:2 A3:1 A3:3"
    # bars 1-4: piano alone over a breath of violas
    pad(S, [None, None, 'violas', 'vln2', None], [(c, 3) for c in main[:4]], 0, vel=34)
    # bars 5-12: cello sings the theme's major-key cousin
    S.line('cello', 12, mel, vel=74, legato=0.06, arc=10)
    pad(S, [None, 'celli', 'violas', 'vln2', None], [(c, 3) for c in main], 12, vel=40)
    # bars 13-20: solo violin answers; the Hymn appears, re-harmonised warm (Bbmaj7 - Gm7 - C), bars 18-20
    S.line('violin', 36, "Bb4:2 A4:1 G4:2 E4:1 F4:1 A4:2 A4:1 F4:1 D4:1 G4:2 Bb4:1 A4:3 F4:3 E4:3", vel=66, legato=0.06, arc=8)
    S.line('cello', 36, "G2:3 C3:3 F2:3 D3:3 G2:3 Bb2:3 G2:3 C3:3", vel=60, legato=0.05)
    pad(S, [None, None, 'violas', 'vln2', 'vln1'], [(c, 3) for c in mid], 36, vel=40)
    for b, p in [(51, 'A5'), (54, 'F5'), (57, 'E5')]:
        S.note('piano', b, p, 2.5, 50)
    # bars 21-28: cello + violin in octaves, full soft strings
    S.line('cello', 60, mel, vel=82, legato=0.06, arc=12)
    S.line('violin', 60, tp(mel, 12), vel=62, legato=0.06, arc=10)
    pad(S, STR5, [(c, 3) for c in main], 60, vel=48)
    # bars 29-36: settling
    S.line('cello', 84, "F3:6 D3:3 D3:3 C3:6 D3:3 E3:3", vel=60, legato=0.05)
    pad(S, [None, 'celli', 'violas', 'vln2', None], [(c, 3) for c in out], 84, vel=38)
    finish(S, ROOM, True, -18.0, 'F major', wet=0.9)


# ------------------------------------------------------------------ 3. raid_dusk
def raid_dusk():
    S = Score('raid_dusk', 60, 150, seed=3)
    S.track('cb', O.cb, gain=-2, pan=0.2, send=0.5, attack=3.0, release=4.0, human=(0.1, 3))
    S.track('basses', O.basses, gain=-8, pan=0.3, send=0.5, attack=3.0, release=4.0)
    S.track('celli', O.celli, gain=-5, pan=0.25, send=0.6, attack=3.0, release=4.0)
    S.track('violas', O.violas, gain=-6, pan=-0.1, send=0.7, attack=3.0, release=4.0)
    S.track('vln1', O.vln1, gain=-8, pan=-0.35, send=0.8, attack=3.5, release=4.0, lp=5000)
    S.track('harp', O.harp, gain=-5, pan=-0.3, send=0.7, human=(0.05, 7))
    S.track('piano', O.piano, gain=-4, pan=0.15, send=0.75, human=(0.05, 6))
    S.track('choir_f', O.choir_f, gain=-3, pan=-0.2, send=0.95, lp=2600, attack=2.6, release=3.5)
    S.track('choir_m', O.choir_m, gain=-3, pan=0.2, send=0.95, lp=2200, attack=2.6, release=3.5)
    S.track('cym', O.cym, gain=-8, pan=0, send=0.8, fixed=True)
    for b, p, d in [(0, 'D2', 38), (36, 'Bb1', 32), (66, 'G1', 32), (96, 'A1', 32), (126, 'D2', 24)]:
        S.note('cb', b, p, d, 62)
    for b, p, d in [(0, 'D1', 30), (96, 'A1', 30)]:
        S.note('basses', b, p, d, 42)
    for b, p, d in [(18, 'A2', 20), (40, 'F2', 24), (70, 'D3', 26), (100, 'E3', 26), (128, 'A2', 20)]:
        S.note('celli', b, p, d, 44)
    for b, p, d in [(48, 'D4', 16), (52, 'F4', 12), (82, 'Bb3', 14), (108, 'A3', 16), (110, 'E4', 14)]:
        S.note('violas', b, p, d, 36)
    for b, p, d in [(22, 'A5', 10), (60, 'D6', 12), (92, 'G5', 10), (118, 'E5', 14)]:
        S.note('vln1', b, p, d, 30)
    # isolated harp notes: fragments of the theme (D A G F ...), never a full phrase
    for b, p in [(6, 'D3'), (9, 'A3'), (16, 'G3'), (18.5, 'F3'), (31, 'A3'), (33, 'D4'), (47, 'Bb3'), (51.5, 'F3'),
                 (57, 'D4'), (74, 'G3'), (77, 'Bb3'), (79.5, 'D4'), (90, 'G4'), (103, 'E3'), (106, 'A3'), (114, 'E4'),
                 (133, 'D3'), (137, 'A3'), (141, 'F4')]:
        S.note('harp', b, p, 4, 58)
    # piano: the Hymn A - F - E, one note every half-minute, plus low bell-tones
    for b, p, v in [(0, 'D1', 46), (24, 'A5', 52), (58, 'F5', 50), (70, 'G1', 44), (88, 'E5', 50), (100, 'A1', 44),
                    (124, 'D5', 44), (144, 'A4', 42)]:
        S.note('piano', b, p, 7, v)
    # distant choir "breaths" (also A, F, E)
    for b, p, d in [(40, 'A4', 6), (76, 'F4', 6), (112, 'E4', 8)]:
        S.note('choir_f', b, p, d, 52)
    for b, p, d in [(100, 'A2', 8), (104, 'E3', 6), (42, 'A3', 4)]:
        S.note('choir_m', b, p, d, 48)
    S.note('cym', 66, TAM_A, 10, 50)
    finish(S, VAST, True, -18.0, 'D minor (modal, slow drones)', wet=1.0)


# ------------------------------------------------------------------ 4. raid_night
def raid_night():
    S = Score('raid_night', 60, 150, seed=4)
    metal = rawkit(['Percussion/susCymb1-bow-1.wav', 'Percussion/susCymb1-bow-2.wav', 'Percussion/susCymb1-bow-3.wav',
                    'Percussion/susCymb1-bow-4.wav', 'Percussion/gongscrape_mf.wav', 'Percussion/gongscrape_pp.wav',
                    'Percussion/bassdrum_rub2_v1.wav'], attack=0.4, release=3.0, gain=1.0)
    S.track('cb_tr', O.cb_tr, gain=-2, pan=0.25, send=0.5, attack=3.0, release=4.0)
    S.track('cb_harm', O.cb, gain=-2, pan=-0.3, send=0.85, attack=3.5, release=4.0, hp=500, lp=7000)
    S.track('violas_tr', O.violas_tr, gain=-5, pan=-0.15, send=0.7, attack=3.0, release=3.5)
    S.track('celli_tr', O.celli_tr, gain=-3, pan=0.2, send=0.6, attack=3.0, release=3.5)
    S.track('tuba', O.tuba_v, gain=-5, pan=0.1, send=0.6, attack=4.0, release=4.5)
    S.track('tbn', O.tbn_v, gain=-6, pan=0.3, send=0.65, attack=4.0, release=4.5)
    S.track('horns', O.horns, gain=-8, pan=-0.4, send=0.95, lp=1800, attack=1.2, release=2.5)
    S.track('metal', metal, gain=-2, pan=-0.1, send=0.8, fixed=True, human=(0.05, 4))
    S.track('piano', O.piano, gain=-5, pan=0.0, send=0.7)
    S.track('cym', O.cym, gain=-8, pan=0.2, send=0.8, fixed=True)
    for b, p, d in [(0, 'D2', 40), (50, 'Eb2', 30), (84, 'D2', 30), (118, 'C2', 20), (136, 'D2', 14)]:
        S.note('cb_tr', b, p, d, 54)
    for b, p, d in [(10, 'A4', 14), (34, 'D5', 12), (62, 'Eb5', 14), (78, 'D5', 10), (104, 'A4', 16), (126, 'E5', 12)]:
        S.note('cb_harm', b, p, d, 40)
    for b, p, d in [(26, 'D4', 16), (28, 'Eb4', 14), (70, 'A3', 14), (72, 'Bb3', 12), (110, 'D4', 14), (112, 'C#4', 12)]:
        S.note('violas_tr', b, p, d, 40)
    for b, p, d in [(44, 'D3', 12), (96, 'A2', 14)]:
        S.note('celli_tr', b, p, d, 42)
    for b, t, tb in [(18, 'D2', 'A2 D3'), (56, 'Eb2', 'Bb2 Eb3'), (92, 'D2', 'A2 F3'), (130, 'A1', 'E2 A2')]:
        S.note('tuba', b, t, 10, 74)
        S.chord('tbn', b + 0.5, tb, 9, 70)
    hymn(S, ['horns'], 96, (5, 5, 8), vel=56, octs=(3,))      # far-off: the Hymn, A - F - E
    for b, k, dt in [(14, 60, -5), (48, 64, -7), (66, 62, -12), (88, 61, -3), (122, 65, -12), (140, 63, -7), (36, 66, -5), (100, 66, -9)]:
        S.note('metal', b, k, 14, 64, detune=dt)
    for b, p in [(0, 'D1'), (50, 'Eb1'), (84, 'D1'), (118, 'C1')]:
        S.note('piano', b, p, 8, 50)
    S.note('cym', 56, TAM_B, 10, 52); S.note('cym', 130, TAM_C, 10, 46)
    finish(S, VAST, True, -18.0, 'D phrygian (drones D / Eb / C)', wet=1.0)


# ------------------------------------------------------------------ 5. tension
def tension():
    S = Score('tension', 80, 80, seed=5)
    S.track('celli_st', O.celli_st, gain=-3, pan=0.25, send=0.3, human=(0.006, 5))
    S.track('basses_st', O.basses_st, gain=-2, pan=0.35, send=0.3, human=(0.006, 5))
    S.track('vln_st', O.vln1_st, gain=-4, pan=-0.35, send=0.4, human=(0.006, 5))
    S.track('cb', O.cb, gain=1, pan=0.2, send=0.4, attack=1.5, release=2.0)
    S.track('violas_tr', O.violas_tr, gain=-2, pan=-0.15, send=0.55, attack=2.0, release=2.0)
    choir(S, g=-3, send=0.75)
    S.track('tuba', O.tuba, gain=-6, pan=0.1, send=0.5, attack=2.5, release=1.5)
    S.track('tbns', O.tbns, gain=-7, pan=0.3, send=0.5, attack=2.5, release=1.5)
    perc(S, g=-2)
    roots = ['D2'] * 8 + ['Bb2'] * 4 + ['G2'] * 4 + ['A2'] * 4
    acc = [96, 58, 72, 88, 56, 76, 60, 70]
    for bar, r in enumerate(roots):
        b0 = bar * 4; rm = n2m(r)
        neigh = (4 <= bar < 8) or bar >= 16
        for i in range(8):
            p = rm + (1 if (neigh and i == 4) else 0)
            S.note('celli_st', b0 + i * 0.5, p, 0.4, acc[i] - (10 if bar < 4 else 0))
            if bar >= 12 and i % 2 == 1:
                S.note('vln_st', b0 + i * 0.5, n2m('D4') if bar < 16 else n2m('E4'), 0.3, 62)
        for bt, v in [(0, 92), (1.5, 74), (3, 80)]:
            S.note('basses_st', b0 + bt, rm - 12 if rm - 12 >= 26 else rm, 0.45, v)
        # timpani heartbeat: lub-dub every two beats
        tn = {'D2': 'D', 'Bb2': 'Bb', 'G2': 'G', 'A2': 'A'}[r]
        for bt in (0, 2):
            S.note('timp', b0 + bt, TIMP[tn], 1.5, 76 if bt == 0 else 66)
            S.note('timp', b0 + bt + 0.5, TIMP[tn], 1.5, 58 if bt == 0 else 50)
    for b, p, d in [(0, 'D2', 33), (32, 'Bb1', 17), (48, 'G1', 17), (64, 'A1', 16)]:
        S.note('cb', b, p, d, 60)
    for b, p, d, v in [(32, 'D4', 16, 46), (48, 'D4', 16, 52), (48, 'F4', 16, 50), (64, 'E4', 15, 58), (64, 'A3', 15, 56)]:
        S.note('violas_tr', b, p, d, v)
    # choir clusters quoting the Hymn (A - F - E), each note shadowed by its upper neighbour
    for b, p, d, v in [(16, 'A4', 8, 52), (18, 'Bb4', 6, 46), (24, 'F4', 4, 52), (25, 'G4', 3, 44), (28, 'E4', 4, 52), (29, 'F4', 3, 42)]:
        S.note('choir_f', b, p, d, v)
    for b, p, d, v in [(48, 'A4', 8, 74), (49, 'Bb4', 7, 66), (56, 'F4', 8, 76), (57, 'G4', 7, 64), (64, 'E4', 15, 82), (65, 'F4', 7, 66)]:
        S.note('choir_f', b, p, d, v)
    for b, p, d, v in [(48, 'A3', 8, 72), (56, 'F3', 8, 74), (64, 'E3', 15, 80), (72, 'A2', 7, 76)]:
        S.note('choir_m', b, p, d, v)
    S.note('tuba', 64, 'A1', 14, 84); S.chord('tbns', 64, 'E2 A2', 14, 80)
    for b in (0, 32, 48, 64):
        S.note('bd', b, BD_P, 2, 78)
    S.note('cym', 60, CYMROLL_MF, 4, 74, attack=3.0, release=1.5)
    finish(S, HALL, True, -16.0, 'D minor', wet=0.8)


# ------------------------------------------------------------------ 6. combat
RIFF = {'Dm': 'D3 F3 A3 E3', 'Bb': 'Bb2 D3 F3 C3', 'Gm': 'G2 Bb2 D3 A2', 'A': 'A2 C#3 E3 Bb2', 'C': 'C3 E3 G3 D3',
        'F': 'F2 A2 C3 G2', 'Bbmaj7': 'Bb2 D3 F3 C3', 'Gm7': 'G2 Bb2 D3 A2', 'C/E': 'C3 E3 G3 D3', 'F/A': 'F2 A2 C3 G2',
        'Am': 'A2 C3 E3 B2'}
RIDX = [0, 0, 1, 0, 2, 0, 1, 3]
RACC = [102, 64, 82, 68, 94, 64, 80, 72]
ROOTN = {'Dm': 'D', 'Bb': 'Bb', 'Gm': 'G', 'A': 'A', 'C': 'C', 'F': 'F', 'Bbmaj7': 'Bb', 'Gm7': 'G', 'C/E': 'C', 'F/A': 'F', 'Am': 'A'}


def drive(S, bar, ch, mode='full', hi=False, timp=True):
    b0 = bar * 4; ps = [n2m(x) for x in RIFF[ch].split()]
    for i in range(8):
        if mode == 'sparse' and i not in (0, 3, 6):
            continue
        S.note('celli_st', b0 + i * 0.5, ps[RIDX[i]], 0.35, RACC[i])
        if hi:
            S.note('vln_st', b0 + i * 0.5, ps[RIDX[i]] + 12, 0.3, RACC[i] - 14)
    for j, (bt, v) in enumerate([(0, 104), (1.5, 88), (3, 94)]):
        S.note('basses_st', b0 + bt, ps[0] - 12, 0.45, v)
        if timp:
            S.note('timp', b0 + bt, TIMP[ROOTN[ch]], 1.2, v)


def stab(S, beat, ch, vel=104):
    v = [n2m(x) for x in CV[ch].split()]
    S.chord('tbns_st', beat, [v[0], v[1]], 0.5, vel)
    S.chord('horns_st', beat, [v[1], v[2]], 0.5, vel)
    S.chord('tpts_st', beat, [v[3], v[4]], 0.5, vel - 8)


def combat_tracks(S):
    S.track('celli_st', O.celli_st, gain=-2, pan=0.25, send=0.28, human=(0.005, 5))
    S.track('vln_st', O.vln1_st, gain=-3, pan=-0.35, send=0.3, human=(0.005, 5))
    S.track('basses_st', O.basses_st, gain=-1, pan=0.35, send=0.25, human=(0.005, 5))
    S.track('tbns_st', O.tbns_st, gain=-3, pan=0.3, send=0.4, human=(0.005, 4))
    S.track('horns_st', O.horns_st, gain=-4, pan=-0.25, send=0.45, human=(0.005, 4))
    S.track('tpts_st', O.tpts_st, gain=-3, pan=0.1, send=0.45, human=(0.005, 4))
    S.track('horns', O.horns, gain=-3, pan=-0.25, send=0.5, attack=0.06)
    S.track('tpts', O.tpts, gain=-3, pan=0.1, send=0.5, attack=0.05)
    S.track('tuba', O.tuba, gain=-7, pan=0.1, send=0.35, attack=0.05)
    S.track('tbns', O.tbns, gain=-5, pan=0.3, send=0.4, attack=0.05)
    S.track('vln1', O.vln1, gain=-5, pan=-0.4, send=0.45, attack=0.1)
    choir(S, g=0, send=0.6)
    perc(S, g=0)


def combat():
    S = Score('combat', 160, 200, seed=6)
    combat_tracks(S)
    S.tracks['timp']['gain'] *= 0.63
    A = ['Dm', 'Dm', 'Bb', 'Bb', 'F', 'F', 'A', 'A']
    C = ['Bbmaj7', 'Bbmaj7', 'Gm7', 'Gm7', 'A', 'A', 'A', 'A']
    D = ['Dm', 'Dm', 'C', 'C', 'Bb', 'Bb', 'A', 'A']
    E = A + ['Bb', 'C']
    F = ['Dm', 'Dm', 'F', 'F', 'C/E', 'C/E', 'A', 'A']
    bars = A + A + C + D + E + F
    assert len(bars) == 50
    theme2 = "D4:2 A4:5 G4:1 F4:4 D4:2 F4:2 A4:2 C5:5 Bb4:1 A4:3 G4:1 E4:4"   # theme head, augmented x2
    for bar, ch in enumerate(bars):
        sec = 'A' if bar < 8 else 'B' if bar < 16 else 'C' if bar < 24 else 'D' if bar < 32 else 'E' if bar < 42 else 'F'
        drive(S, bar, ch, mode='sparse' if sec == 'D' and bar < 28 else 'full', hi=sec in 'BCEF', timp=not (sec == 'D' and bar < 28))
        b0 = bar * 4
        new = bar == 0 or bars[bar - 1] != ch
        if new and sec != 'D':
            stab(S, b0, ch)
            S.note('tuba', b0, n2m(RIFF[ch].split()[0]) - 12, 7.6, 92)
            S.note('tbns', b0, n2m(RIFF[ch].split()[0]), 7.6, 86)
        if not new and sec != 'D':
            stab(S, b0 + 2.5, ch, 96)
            if sec in 'CF':
                stab(S, b0 + 1.5, ch, 90)
        if bar % 2 == 0:
            S.note('bd', b0, BD_F, 1.5, 98 if sec != 'D' else 80)
        if sec == 'D':                       # breakdown: off-beat violin chops, low male voices
            v = [n2m(x) for x in CV[ch].split()]
            for bt in (0.5, 1.5, 2.5, 3.5):
                S.chord('vln_st', b0 + bt, [v[3], v[4]], 0.3, 78 if bar < 28 else 90)
            if new:
                S.note('choir_m', b0, v[0], 7.5, 84); S.note('choir_m', b0, v[1], 7.5, 80)
    # B: horns carry the main theme (augmented); choir on the harmony
    S.line('horns', 32, theme2, vel=100, legato=0.1)
    pad(S, CH5, [(c, 8) for c in ['Dm', 'Bb', 'F', 'A']], 32, vel=94, voic=CV, attack=0.15)
    # C: full choir + trumpets declaim the Hymn, A - F - E
    hymn(S, ['choir_m', 'choir_f', 'choir_f', 'tpts', 'horns'], 64, (8, 8, 16), vel=112, octs=(3, 4, 5, 4, 3), attack=0.12)
    pad(S, ['choir_m', 'choir_m', None, None, None], [('Bbmaj7', 8), ('Gm7', 8), ('A', 16)], 64, vel=100, voic=CV, attack=0.15)
    pad(S, [None, None, None, None, 'vln1'], [('Bbmaj7', 8), ('Gm7', 8), ('A', 16)], 64, vel=92, shift=(0, 0, 0, 0, 12))
    # E: theme in horns + trumpets 8va, choir; rising Bb - C back to D minor
    S.line('horns', 128, theme2 + " D5:4 E5:4", vel=104, legato=0.1)
    S.line('tpts', 128, tp(theme2, 12) + " 77:4 79:4", vel=92, legato=0.1)
    pad(S, CH5, [(c, 8) for c in ['Dm', 'Bb', 'F', 'A']] + [('Bb', 4), ('C', 4)], 128, vel=98, voic=CV, attack=0.15)
    # F: climax, the Hymn again over Dm - F - C/E - A
    hymn(S, ['choir_m', 'choir_f', 'choir_f', 'tpts', 'horns'], 168, (8, 8, 16), vel=116, octs=(3, 4, 5, 4, 3), attack=0.12)
    pad(S, ['choir_m', 'choir_m', None, None, None], [('Dm', 8), ('F', 8), ('C/E', 8), ('A', 8)], 168, vel=102, voic=CV, attack=0.15)
    pad(S, [None, None, None, None, 'vln1'], [('Dm', 8), ('F', 8), ('C/E', 8), ('A', 8)], 168, vel=94, shift=(0, 0, 0, 0, 12))
    for b in (0, 64, 128, 168):
        S.note('cym', b, PIATTI, 3, 96)
    for b in (60, 124, 164):
        S.note('cym', b, CYMROLL_F, 4, 84, attack=3.0, release=1.0)
        S.note('timp', b, TIMP_ROLL['A'], 4, 90, attack=3.0, release=0.3)
    for i in range(8):                       # timpani fill out of the breakdown
        S.note('timp', 124 + i * 0.5, TIMP['A'], 0.8, 70 + i * 6)
    S.note('cym', 196, CYMROLL_MF, 4, 70, attack=3.0, release=1.0)
    finish(S, HALL, True, -15.0, 'D minor', wet=0.75)


# ------------------------------------------------------------------ 7. extract
def extract():
    S = Score('extract', 160, 120, seed=7)
    combat_tracks(S)
    S.track('harp', O.harp, gain=-9, pan=-0.3, send=0.4, human=(0.006, 6))
    S.track('violas', O.violas, gain=-6, pan=0.12, send=0.45, attack=0.15)
    bars = ['Dm', 'Dm', 'C/E', 'C/E', 'F', 'F', 'Gm', 'Gm', 'F/A', 'F/A', 'Bb', 'Bb', 'C', 'C', 'Dm', 'Dm',
            'Bb', 'Bb', 'F/A', 'F/A', 'Gm', 'Gm', 'C', 'C', 'F', 'F', 'Bb', 'Bb', 'A', 'A']
    bassn = {'Dm': 'D2', 'C/E': 'E2', 'F': 'F2', 'Gm': 'G2', 'F/A': 'A2', 'Bb': 'Bb2', 'C': 'C3', 'A': 'A2'}
    for bar, ch in enumerate(bars):
        b0 = bar * 4; ps = [n2m(x) for x in RIFF[ch].split()]
        bass = n2m(bassn[ch])
        for i in range(8):
            S.note('celli_st', b0 + i * 0.5, bass + 12 if i in (0, 3, 6) else ps[RIDX[i]] + (12 if ps[RIDX[i]] < 50 else 0), 0.3, RACC[i] - 12)
            hp = ps[[0, 1, 2, 1, 0, 2, 1, 2][i]] + 24 + (12 if bar >= 16 and i % 2 else 0)
            S.note('harp', b0 + i * 0.5, hp, 1.0, 62 + (8 if i % 4 == 0 else 0))
        for bt, v in [(0, 98), (1.5, 80), (3, 88)]:
            S.note('basses_st', b0 + bt, bass - 12 if bass - 12 >= 26 else bass, 0.45, v)
        if bar % 2 == 0:
            S.note('timp', b0, TIMP[ROOTN[ch]], 1.5, 96); S.note('bd', b0, BD_P, 1.5, 84)
            S.note('tuba', b0, bass - 12 if bass - 12 >= 28 else bass, 7.6, 80)
            if bar >= 16:
                stab(S, b0, ch if ch in CV else 'F', 88)
    # the rising line: a D-minor scale climbing a full octave, two bars per step (violins + horns)
    rise = "D4:8 E4:8 F4:8 G4:8 A4:8 Bb4:8 C5:8 D5:8"
    S.line('vln1', 0, rise, vel=84, legato=0.15, arc=14)
    S.line('horns', 0, rise, vel=78, legato=0.15, arc=14)
    S.line('violas', 0, "A3:8 G3:8 A3:8 Bb3:8 C4:8 D4:8 E4:8 F4:8", vel=70, legato=0.15)
    # second half: it breaks through to F major; long hopeful melody, women's voices join
    mel = "D5:8 C5:6 A4:2 Bb4:6 D5:2 E5:8 F5:8 D5:4 F5:4 E5:8"
    S.line('vln1', 64, mel, vel=96, legato=0.15, arc=8)
    S.line('horns', 64, tp(mel, -12), vel=90, legato=0.15, arc=8)
    S.line('tpts', 96, tp("F5:8 D5:4 F5:4 E5:8", -12), vel=80, legato=0.1)
    prog = [('Bb', 8), ('F/A', 8), ('Gm', 8), ('C', 8), ('F', 8), ('Bb', 8), ('A', 8)]
    pad(S, [None, None, None, 'choir_f', 'choir_f'], prog, 64, vel=84, voic=CV, attack=0.2)
    pad(S, ['choir_m', 'choir_m', None, None, None], prog[4:], 96, vel=84, voic=CV, attack=0.2)
    pad(S, [None, None, 'violas', None, None], prog, 64, vel=74)
    S.note('cym', 64, PIATTI, 3, 84); S.note('cym', 60, CYMROLL_MF, 4, 74, attack=3.0, release=1.0)
    S.note('cym', 96, PIATTI, 3, 78)
    S.note('timp', 116, TIMP_ROLL['A'], 4, 88, attack=3.0, release=0.3)
    finish(S, HALL, True, -15.5, 'D minor -> F major', wet=0.75)


# ------------------------------------------------------------------ 8. finale
def finale():
    tm = [(0, 54), (8, 56), (88, 54), (96, 50), (104, 46)]
    S = Score('finale', 56, 112, seed=8, tmap=tm)
    S.track('cello', O.cello, gain=-1.5, pan=0.06, send=0.4, human=(0.018, 4))
    strings(S, g=2); choir(S, g=2)
    S.track('vln1mel', O.vln1, gain=-1, pan=-0.3, send=0.45, attack=0.12)
    S.track('cellimel', O.celli, gain=-5, pan=0.25, send=0.45, attack=0.12)
    S.track('horns', O.horns, gain=-6, pan=-0.25, send=0.55, attack=0.2)
    S.track('tbns', O.tbns, gain=-6, pan=0.3, send=0.55, attack=0.2)
    S.track('tuba', O.tuba, gain=-7, pan=0.1, send=0.5, attack=0.2)
    S.track('tpts', O.tpts, gain=-4, pan=0.1, send=0.55, attack=0.1)
    S.track('harp', O.harp, gain=0, pan=-0.35, send=0.5)
    S.track('piano', O.piano, gain=-4, pan=0.1, send=0.45, human=(0.02, 6))
    perc(S)
    # bars 1-2: the Hymn, a cappella, harmonised Bbmaj7 - Gm7 - A
    hp = [('Bbmaj7', 2), ('Gm7', 2), ('A5', 4)]
    pad(S, CH5, hp, 0, vel=56, voic=CV)
    # bars 3-10: theme, cello, fully harmonised; piano arpeggios; women hum from bar 7
    S.line('cello', 8, THEME_A, vel=84, legato=0.07, arc=14)
    pad(S, STR5, CHORDS_A, 8, vel=lambda b: 50 + (b - 8) * 0.35)
    b = 8
    for ch, d in CHORDS_A:
        v = V[ch].split()
        for i in range(int(d * 2)):
            S.note('piano', b + i * 0.5, n2m(v[[1, 2, 3, 4, 3, 2, 3, 4][i % 8]]) + (12 if i % 8 in (3, 7) else 0), 1.2, 46 + (6 if i % 4 == 0 else 0))
        b += d
    pad(S, [None, None, None, 'choir_f', 'choir_f'], CHORDS_A[4:], 24, vel=56, voic=CV)
    # bars 11-18: tutti
    prog2 = CHORDS_A[:-1] + [('A', 4)]
    S.line('vln1mel', 40, tp(THEME_A, 12), vel=96, legato=0.08, arc=14)
    S.line('cellimel', 40, THEME_A, vel=84, legato=0.08, arc=12)
    S.line('horns', 40, THEME_A, vel=86, legato=0.08, arc=10)
    S.line('cello', 40, "F3:2 E3:1 D3:1 D3:2 Bb2:2 C3:1 F3:2 E3:1 E3:2 C3:2 F3:2 A3:2 G3:1.5 A3:.5 Bb3:2 D4:2 Bb3:2 C#4:4", vel=84, legato=0.07, arc=10)
    pad(S, STR5, prog2, 40, vel=lambda b: 70 + (b - 40) * 0.5)
    pad(S, CH5, prog2, 40, vel=lambda b: 76 + (b - 40) * 0.7, voic=CV)
    pad(S, ['tuba', 'tbns', 'tbns', None, None], prog2, 40, vel=lambda b: 66 + (b - 40) * 0.6)
    hymn(S, ['tpts', 'choir_f'], 64, (2, 2, 4), vel=100, octs=(4, 5))
    S.note('cym', 36.5, CYMROLL_MF, 3.5, 74, attack=2.8, release=1.5)
    S.note('timp', 37, TIMP_ROLL['A'], 3, 84, attack=2.5, release=0.4)
    for bb, n, v in [(40, 'D', 112), (48, 'F', 90), (52, 'A', 96), (56, 'D', 110), (60, 'G', 96), (64, 'Bb', 100), (68, 'A', 112)]:
        S.note('timp', bb, TIMP[n], 2, v)
    S.note('bd', 40, BD_F, 2, 100); S.note('bd', 56, BD_F, 2, 100); S.note('cym', 40, PIATTI, 3, 90); S.note('cym', 56, TAM_B, 6, 66)
    S.note('timp', 68.2, TIMP_ROLL['A'], 3.6, 86, attack=0.3, release=1.2)
    # bars 19-22: second strain subsiding (Bb - F/A - Gm - Asus - A)
    S.line('cello', 72, THEME_B, vel=82, legato=0.07, arc=6)
    S.line('vln1mel', 72, tp(THEME_B, 12), vel=74, legato=0.08)
    pad(S, STR5, CHORDS_B, 72, vel=lambda b: 70 - (b - 72) * 1.0)
    pad(S, CH5, CHORDS_B, 72, vel=lambda b: 70 - (b - 72) * 1.0, voic=CV)
    # bars 23-28: D major. The Hymn finally completes: A - F# - E - D.
    end = [('D', 4), ('G/D', 4), ('D', 4), ('A/D', 2), ('D', 10)]
    pad(S, STR5, end, 88, vel=lambda b: 56 - (b - 88) * 0.7)
    S.line('cello', 88, "D3:2 A3:2 B3:2 D4:2 F#4:4 E4:2 D4:10", vel=74, legato=0.07, arc=6)
    for tr, o in (('choir_m', 3), ('choir_f', 4)):
        S.line(tr, 96, "A%d:2 F#%d:2 E%d:2 D%d:9" % (o, o, o, o), vel=62, legato=0.3)
    pad(S, ['choir_m', 'choir_m', None, None, None], [('D', 4), ('G/D', 4), ('D', 14)], 88, vel=54, voic=CV)
    for bb, p in [(88, 'D3'), (89, 'A3'), (90, 'D4'), (91, 'F#4'), (92, 'D3'), (93, 'B3'), (94, 'D4'), (95, 'G4'),
                  (96, 'D3'), (97, 'A3'), (98, 'F#4'), (100, 'A4'), (102, 'D3'), (103, 'A3'), (104, 'D4'), (105.5, 'F#4'), (107, 'A4'), (109, 'D5')]:
        S.note('harp', bb, p, 4, 60 - (bb - 88))
    S.note('timp', 88, TIMP['D'], 3, 76); S.note('bd', 88, BD_P, 3, 70)
    S.beats = 109
    finish(S, HALL, False, -16.0, 'D minor -> D major', q=4)


# ------------------------------------------------------------------ 9. stingers
def sting_death():
    S = Score('sting_death', 60, 9, seed=9)
    S.track('cello', O.cello, gain=1, pan=0.05, send=0.5)
    strings(S); choir(S); perc(S, g=1)
    S.track('tbns', O.tbns, gain=-3, pan=0.3, send=0.55, attack=0.05)
    S.track('tuba', O.tuba, gain=-3, pan=0.1, send=0.5, attack=0.05)
    S.track('cb', O.cb, gain=0, pan=0.2, send=0.5, attack=1.0, release=4.0)
    S.note('bd', 0, BD_F, 3, 112); S.note('timp', 0, TIMP['D'], 3, 112); S.note('cym', 0, TAM_C, 9, 90)
    S.chord('tbns', 0, 'D2 A2 F3', 2.2, 104); S.note('tuba', 0, 'D1', 2.5, 100)
    down = np.concatenate([np.zeros(20), np.linspace(0, -7, 80)])      # voices and strings sag downward
    for tr, ps in (('choir_m', 'D3 A3'), ('choir_f', 'F4 A4'), ('vln1', 'D5'), ('violas', 'F4'), ('celli', 'A3')):
        S.chord(tr, 0, ps, 5.0, 96, bend=down, attack=0.05, release=2.0)
    # the Hymn, collapsing: A - F - E in the cello, each note sliding off
    S.line('cello', 1.0, "A3:1.5 F3:1.5 E3:3", vel=90, legato=0.1)
    S.note('cello', 5.5, 'D2', 3.5, 70, bend=np.linspace(0, -2, 50), release=2.0)
    S.note('cb', 4.5, 'D2', 4.5, 80, bend=np.linspace(0, -3, 50))
    S.note('timp', 4.5, TIMP['D'], 2, 70); S.note('timp', 5.0, TIMP['D'], 2, 58); S.note('timp', 6.5, TIMP['D'], 2, 48)
    y = S.render(make_ir(**VAST), loop=False, wet=1.0, tail=3.0)
    return S, y, 12.0, -16.0, 'D minor'


def sting_extracted():
    S = Score('sting_extracted', 66, 8, seed=10)
    S.track('cello', O.cello, gain=1, pan=0.05, send=0.45)
    strings(S); choir(S, g=-1); perc(S, g=-2)
    S.track('harp', O.harp, gain=-2, pan=-0.3, send=0.5)
    S.track('horns', O.horns, gain=-7, pan=-0.25, send=0.55, attack=0.3)
    pad(S, STR5, [('Asus', 2), ('D', 6)], 0, vel=lambda b: 62 + b * 4)
    pad(S, CH5, [('Asus', 2), ('D', 6)], 0, vel=64, voic=CV)
    pad(S, [None, 'horns', 'horns', None, None], [('Asus', 2), ('D', 6)], 0, vel=60)
    S.line('cello', 0, "A2:1 E3:1 D3:1 F#3:1 A3:1 D4:3", vel=84, legato=0.08, arc=8)
    for i, p in enumerate('D3 A3 D4 F#4 A4 D5 F#5 A5'.split()):
        S.note('harp', 2 + i * 0.25, p, 3, 60 + i * 2)
    S.note('timp', 2, TIMP['D'], 3, 84); S.note('cym', 1, CYMROLL_P, 1, 60, attack=0.8, release=1.5)
    y = S.render(make_ir(**HALL), loop=False, wet=1.0, tail=2.6)
    return S, y, 10.0, -16.0, 'D major'


def sting_chapter():
    S = Score('sting_chapter', 60, 6, seed=11)
    S.track('cello', O.cello, gain=1, pan=0.05, send=0.5)
    strings(S); choir(S, g=-3); perc(S)
    S.note('bd', 0, BD_F, 3, 96); S.note('cym', 0, TAM_A, 7, 70)
    pad(S, ['basses', 'celli', 'violas', None, None], [('D5', 6)], 0, vel=58)
    S.line('cello', 0.5, "D3:1 A3:4.5", vel=84, legato=0.08)
    S.note('choir_m', 1.5, 'A3', 4, 56); S.note('choir_f', 1.5, 'A4', 4, 50)
    y = S.render(make_ir(**HALL), loop=False, wet=1.0, tail=2.0)
    return S, y, 8.0, -17.0, 'D minor'


def sting_discover():
    S = Score('sting_discover', 72, 3, seed=12)
    S.track('harp', O.harp, gain=0, pan=-0.2, send=0.6)
    S.track('glock', O.glock, gain=-10, pan=0.2, send=0.7)
    S.track('piano', O.piano, gain=-3, pan=0.1, send=0.6)
    S.track('violas', O.violas, gain=-10, pan=0.1, send=0.7, attack=0.6, release=1.2)
    S.note('harp', 0, 'D4', 3, 62); S.note('harp', 0.5, 'A4', 3, 66); S.note('piano', 1.0, 'E5', 3, 50)
    S.note('glock', 0.5, 'A5', 2, 44); S.note('glock', 1.0, 'E6', 2, 40)
    S.chord('violas', 0, 'D4 A4', 2.6, 40)
    y = S.render(make_ir(**HALL), loop=False, wet=1.0, tail=1.5)
    return S, y, 4.0, -18.0, 'D (open fifth)'


def stingers():
    for fn in (sting_death, sting_extracted, sting_chapter, sting_discover):
        S, y, dur, tgt, key = fn()
        n = int(dur * SR)
        y = y[:n] if len(y) >= n else np.concatenate([y, np.zeros((n - len(y), 2), np.float32)])
        fo = int(1.2 * SR); y[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
        y = master(y, target_lufs=tgt)
        y = write_mp3_checked('music/%s.mp3' % S.name, y, q=4)
        used = {k: sorted(v) for k, v in USED.items() if k.startswith(S.name + '/')}
        save_meta('music', S.name, file='music/%s.mp3' % S.name, duration=len(y) / SR, loop=False, loopStart=0.0, loopEnd=0.0,
                  bpm=S.bpm, key=key, stems_db=S.stems, chart=S.chart(), samples=used, notes=len(S.events), extra='')
        print('%s: %.2fs LUFS %.1f peak %.1f dB' % (S.name, len(y) / SR, lufs(y), db(np.abs(y).max())))


CUES = dict(theme_main=theme_main, shelter=shelter, raid_dusk=raid_dusk, raid_night=raid_night, tension=tension,
            combat=combat, extract=extract, finale=finale, stingers=stingers)

if __name__ == '__main__':
    names = sys.argv[1:] or ['all']
    if names == ['all']:
        names = list(CUES)
    for n in names:
        CUES[n]()
