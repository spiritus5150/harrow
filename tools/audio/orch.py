"""HARROW orchestra: instrument definitions (all real recordings), voicings and shared motifs."""
from sampler import sso, vsco, make_ir, Score, n2m, SR

# ---- shared musical material -------------------------------------------------
HYMN = ['A', 'F', 'E']          # the tripods' three-note descending call ("the Hymn")
# Main theme (cello), 8 bars of 4/4. Bars 7-8 state the Hymn (A - F - E) in augmentation.
THEME_A = ("D3:1 A3:2.5 G3:.5 | F3:2 D3:1 F3:1 | A3:1 C4:2.5 Bb3:.5 | A3:1.5 G3:.5 E3:2 | "
           "D3:1 A3:1 D4:2 | D4:.5 C4:.5 Bb3:2 G3:1 | A3:2 F3:2 | E3:4").replace('|', '')
CHORDS_A = [('Dm', 4), ('Bb', 4), ('F', 4), ('Am', 4), ('Dm', 4), ('Gm', 4), ('Bbmaj7', 2), ('Gm7', 2), ('A5', 4)]
THEME_B = ("D4:2 C4:1 Bb3:1 | C4:2 A3:1 F3:1 | Bb3:2 A3:1 G3:1 | A3:3 E3:1").replace('|', '')
CHORDS_B = [('Bb', 4), ('F/A', 4), ('Gm', 4), ('Asus', 2), ('A', 2)]

# string voicings: [basses, celli, violas, violins II, violins I]
V = {
    'Dm': 'D2 A2 F3 A3 D4', 'D5': 'D2 A2 D3 A3 D4', 'D': 'D2 A2 F#3 A3 D4', 'Dm/F': 'F2 A2 D3 A3 D4',
    'Bb': 'Bb1 F2 F3 Bb3 D4', 'Bbmaj7': 'Bb1 F2 F3 A3 D4', 'F': 'F2 C3 F3 A3 C4', 'F/A': 'A1 C3 F3 A3 C4',
    'F/C': 'C2 C3 F3 A3 C4', 'Am': 'A1 E2 E3 A3 C4', 'Am/E': 'E2 E3 E3 A3 C4', 'A5': 'A1 E2 E3 A3 E4',
    'A': 'A1 E2 E3 A3 C#4', 'Asus': 'A1 E2 E3 A3 D4', 'Gm': 'G1 D2 D3 G3 Bb3', 'Gm7': 'G1 D2 F3 Bb3 D4',
    'Gm/Bb': 'Bb1 G2 D3 G3 Bb3', 'C': 'C2 G2 E3 G3 C4', 'C/E': 'E2 G2 E3 G3 C4', 'Csus': 'C2 G2 F3 G3 C4',
    'Em7b5': 'E2 Bb2 D3 G3 Bb3', 'G/D': 'D2 B2 D3 G3 B3', 'A/D': 'D2 A2 E3 A3 C#4', 'Bbadd9': 'Bb1 F2 F3 C4 D4',
    'Eb': 'Eb2 Bb2 Eb3 G3 Bb3',
}
# choir voicings: [bass, tenor, high tenor (men) | alto, soprano (women)]
CV = {
    'Dm': 'D3 A3 F4 A4 D5', 'D5': 'D3 A3 D4 A4 D5', 'D': 'D3 A3 F#4 A4 D5', 'Bb': 'Bb2 F3 D4 Bb4 D5',
    'Bbmaj7': 'Bb2 F3 D4 A4 D5', 'F': 'F3 C4 F4 A4 C5', 'F/A': 'A2 F3 C4 A4 C5', 'Am': 'A2 E3 C4 A4 E5',
    'A': 'A2 E3 C#4 A4 E5', 'A5': 'A2 E3 E4 A4 E5', 'Asus': 'A2 E3 D4 A4 E5', 'Gm': 'G2 D3 D4 Bb4 D5',
    'Gm7': 'G2 D3 F4 Bb4 D5', 'C': 'C3 G3 E4 G4 C5', 'C/E': 'E3 G3 E4 G4 C5', 'G/D': 'D3 B3 D4 G4 B4',
    'A/D': 'D3 A3 C#4 A4 E5', 'F/C': 'C3 A3 F4 A4 C5', 'Am/E': 'E3 A3 C4 A4 E5', 'Csus': 'C3 G3 F4 G4 C5',
}


class Orch:
    """Lazy instrument bank. Every instrument is a set of real recorded samples."""
    def __getattr__(self, k):
        d = dict(
            cello=lambda: sso('Strings - Cello Solo', attack=0.07, release=0.3, gain=1.7),
            violin=lambda: sso('Strings - Violin Solo', attack=0.07, release=0.3, gain=1.3),
            vln1=lambda: sso('Strings - 1st Violins Sustain', attack=0.3, release=0.6, gain=0.55),
            vln2=lambda: sso('Strings - 2nd Violins Sustain', attack=0.3, release=0.6, gain=0.55),
            violas=lambda: sso('Strings - Violas Sustain', attack=0.3, release=0.6, gain=0.55),
            celli=lambda: sso('Strings - Celli Sustain', attack=0.3, release=0.6, gain=0.55),
            basses=lambda: sso('Strings - Basses Sustain', attack=0.3, release=0.7, gain=0.6),
            vln1_st=lambda: sso('Strings - 1st Violins Staccato', attack=0.002, release=0.12, gain=0.9, oneshot=True),
            celli_st=lambda: sso('Strings - Celli Staccato', attack=0.002, release=0.12, gain=0.9, oneshot=True),
            basses_st=lambda: sso('Strings - Basses Staccato', attack=0.002, release=0.15, gain=1.0, oneshot=True),
            basses_pz=lambda: sso('Strings - Basses Pizzicato', attack=0.002, release=0.3, gain=1.0, oneshot=True),
            violas_tr=lambda: vsco('Strings/Viola Section/trem', attack=0.5, release=0.8, gain=0.9),
            celli_tr=lambda: vsco('Strings/Cello Section/trem', attack=0.5, release=0.8, gain=1.0),
            cb=lambda: vsco('Strings/Solo Contrabass/SusNV', attack=0.5, release=1.0, gain=1.3),
            cb_tr=lambda: vsco('Strings/Solo Contrabass/Trem', attack=0.6, release=1.0, gain=1.3),
            choir_f=lambda: sso('Chorus - Female', attack=0.35, release=0.9, gain=0.85),
            choir_m=lambda: sso('Chorus - Male', attack=0.35, release=0.9, gain=1.0),
            horns=lambda: sso('Brass - Horns Sustain', attack=0.09, release=0.35, gain=0.8),
            horns_st=lambda: sso('Brass - Horns Staccato', attack=0.002, release=0.15, gain=0.9, oneshot=True),
            tbns=lambda: sso('Brass - Trombones Sustain', attack=0.08, release=0.35, gain=0.8),
            tbns_st=lambda: sso('Brass - Trombones Staccato', attack=0.002, release=0.15, gain=0.9, oneshot=True),
            tpts=lambda: sso('Brass - Trumpets Sustain', attack=0.05, release=0.3, gain=0.9),
            tpts_st=lambda: sso('Brass - Trumpets Staccato', attack=0.002, release=0.15, gain=0.8, oneshot=True),
            tuba=lambda: sso('Brass - Tuba Sustain', attack=0.1, release=0.4, gain=0.9),
            tuba_v=lambda: vsco('Brass/Tuba/sus', attack=0.4, release=0.8, gain=1.1),
            tbn_v=lambda: vsco('Brass/Tenor Trombone/sus', attack=0.4, release=0.8, gain=1.0),
            timp=lambda: sso('Percussion - Timpani', attack=0.001, release=1.5, gain=1.2, oneshot=True),
            bd=lambda: sso('Percussion - Bass Drum & Snare', attack=0.001, release=1.5, gain=1.3, oneshot=True),
            cym=lambda: sso('Percussion - Cymbals & Tamtam', attack=0.001, release=3.0, gain=0.8, oneshot=True),
            harp=lambda: sso('Concert Harp', attack=0.002, release=0.8, gain=1.4, oneshot=True),
            piano=lambda: sso('Keys - Grand Piano', attack=0.002, release=0.6, gain=1.5, oneshot=True),
            chimes=lambda: sso('Percussion - Chimes', attack=0.002, release=2.0, gain=0.9, oneshot=True),
            glock=lambda: sso('Percussion - Glockenspiel', attack=0.001, release=1.0, gain=0.7, oneshot=True),
        )
        v = d[k](); setattr(self, k, v); return v


O = Orch()
TIMP = {'C': 24, 'C#': 25, 'D': 26, 'Eb': 27, 'E': 28, 'F': 29, 'F#': 30, 'G': 31, 'G#': 32, 'A': 33, 'Bb': 34, 'B': 35}
TIMP_ROLL = {k: v + 48 for k, v in TIMP.items()}
TIMP_CRESC = {k: v + 72 for k, v in TIMP.items()}
BD_P, BD_F, TAM_A, TAM_B, TAM_C, PIATTI, CYMROLL_F, CYMROLL_MF, CYMROLL_P = 48, 49, 57, 59, 60, 55, 48, 50, 52


def pad(S, tracks, prog, beat, vel=60, voic=V, ties=True, shift=(0, 0, 0, 0, 0), overlap=0.25, **kw):
    """Lay a chord progression as sustained voices. tracks: one track name (or None) per voice.
    Repeated pitches across chord changes are tied; other voices re-bow with a small overlap."""
    cur = [None] * len(tracks)   # (pitch, start, dur)
    b = beat
    seq = []
    for ch, d in prog:
        seq.append(([n2m(p) for p in voic[ch].split()], b, d)); b += d
    for vi, tr in enumerate(tracks):
        if tr is None:
            continue
        runs = []
        for (ps, bb, d) in seq:
            p = ps[vi] + shift[vi]
            if ties and runs and runs[-1][0] == p and abs(runs[-1][1] + runs[-1][2] - bb) < 1e-6:
                runs[-1][2] += d
            else:
                runs.append([p, bb, d])
        for p, bb, d in runs:
            v = vel(bb) if callable(vel) else vel
            S.note(tr, bb, p, d + overlap, v, **kw)
    return b


def hymn(S, tracks, beat, durs=(2, 2, 4), vel=60, octs=(3, 4), final=None, **kw):
    """Quote the Hymn (A-F-E) on the given tracks; octs gives one octave per track."""
    names = list(HYMN) + ([final] if final else [])
    for tr, o in zip(tracks, octs):
        b = beat
        for nme, d in zip(names, durs):
            S.note(tr, b, '%s%d' % (nme, o), d + 0.3, vel, **kw); b += d
    return beat + sum(durs)


HALL = dict(rt60=3.2, predelay=0.03, bright=5500, seed=7)
ROOM = dict(rt60=1.5, predelay=0.012, bright=6500, seed=3)
VAST = dict(rt60=5.5, predelay=0.05, bright=4000, seed=11, damp=0.45)
