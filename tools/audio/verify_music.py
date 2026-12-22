"""Analytic checks on the DECODED music/SFX: pitch-class profile per cue, the Hymn's pitch track, melody spot-checks."""
import os, json, numpy as np
from common import OUT, META, decode, SR
PC = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']


def chroma(x, lo=60, hi=2000, n=16384):
    m = x.mean(axis=1); c = np.zeros(12)
    f = np.fft.rfftfreq(n, 1 / SR); k = (f > lo) & (f < hi)
    pc = (np.round(12 * np.log2(f[k] / 440.0)) + 9).astype(int) % 12
    for i in range(0, len(m) - n, n // 2):
        S = np.abs(np.fft.rfft(m[i:i + n] * np.hanning(n)))[k] ** 2
        np.add.at(c, pc, S)
    return c / c.sum()


def f0(seg, lo=40, hi=500):
    n = 1 << 15; S = np.abs(np.fft.rfft(seg[:n] * np.hanning(min(n, len(seg))), n)); df = SR / n
    best = (0, 0)
    for c in np.arange(lo, hi, 0.5):
        s = sum(S[int(round(c * h / df))] / h ** 0.5 for h in range(1, 7))
        if s > best[0]: best = (s, c)
    return best[1]


def name(fq):
    m = int(round(69 + 12 * np.log2(fq / 440))); return PC[m % 12] + str(m // 12 - 1)


for cue in ['theme_main', 'shelter', 'raid_dusk', 'raid_night', 'tension', 'combat', 'extract', 'finale']:
    x, _ = decode(os.path.join(OUT, 'music', cue + '.mp3')); c = chroma(x)
    top = np.argsort(c)[::-1][:6]
    print('%-11s top pitch classes: %s' % (cue, '  '.join('%s %.0f%%' % (PC[i], c[i] * 100) for i in top)))
# theme_main: cello melody spot checks (bars 5-12 start at beat 16; 56 bpm; +0.3 s lead-in)
x, _ = decode(os.path.join(OUT, 'music', 'theme_main.mp3')); m = x.mean(axis=1)
spb = 60 / 56.0
print('theme_main cello spot-checks (expected -> strongest harmonic series in 100-320 Hz):')
for beat, exp in [(17.2, 'A3'), (20.3, 'F3'), (25.2, 'C4'), (30.3, 'E3'), (34.3, 'D4'), (40.3, 'A3'), (42.3, 'F3'), (44.5, 'E3')]:
    i = int((0.3 + beat * spb) * SR); print('   beat %5.1f expect %-3s got %s' % (beat, exp, name(f0(m[i:i + 1 << 15] if False else m[i:i + 22050], 100, 340))))
for h in ('tripod_hymn_1', 'tripod_hymn_2', 'tripod_hymn_3'):
    x, _ = decode(os.path.join(OUT, 'sfx', h + '.mp3')); m = x.mean(axis=1)
    tr = [name(f0(m[int(t * SR):int(t * SR) + 16384], 35, 130)) for t in np.arange(0.4, len(m) / SR - 1.2, 0.5)]
    print(h, 'f0 track every 0.5 s:', ' '.join(tr))
