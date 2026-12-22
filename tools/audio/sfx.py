"""HARROW SFX library. `python3 sfx.py [tripod|drone|weapons|foley|ui|world|all]`.

Every sound layers real recordings (VSCO-2 CE CC0 percussion/found-sound, SSO orchestra/choir,
OpenGameArt CC0 packs) with DSP synthesis (noise, sweeps, modal resonators, convolution tails).
"""
import sys
import numpy as np
from scipy import signal
from sampler import Score, make_ir, n2m, SR
import sampler
from orch import O, VAST, HALL, TIMP, BD_F, BD_P, TAM_C, TAM_B
from sfxlib import *

GS = 'gunshots/sounds/'


# =================================================================== TRIPOD
def hymn_call(name, notes, durs, seed, far=False, trem=False):
    """The tripods' call: real male choir + tuba + trombones + contrabass, pitched down, through metal."""
    begin(name)
    S = Score('sfx_' + name, 60, sum(durs) + 0.5, seed=seed)
    sampler._CUR_USER[0] = 'sfx/' + name
    S.user = 'sfx/' + name
    mk = lambda tr: S.track(tr[0], tr[1], gain=tr[2], pan=0, send=0.0, human=(0.0, 0), attack=tr[3], release=tr[4], tone=False)
    for tr in [('choir', O.choir_m, 0, 0.3, 0.45), ('tuba', O.tuba, -2, 0.2, 0.4),
               ('tubav', O.tuba_v, -3, 0.3, 0.45), ('tbn', O.tbns, -5, 0.25, 0.4), ('cb', O.cb, -3, 0.3, 0.45), ('horns', O.horns, -8, 0.3, 0.4)]:
        mk(tr)
    b = 0.0
    prev = None
    for i, (p, d) in enumerate(zip(notes, durs)):
        m = n2m(p)
        last = i == len(notes) - 1
        gl = np.zeros(60)
        if prev is not None:                       # slide in from the previous pitch
            gl[:9] = np.linspace(prev - m, 0, 9) ** 1 * np.linspace(1, 0, 9)
        if last:                                   # final note droops - mournful
            gl[38:] = -np.linspace(0, 1, 22) ** 2 * 1.3
        dd = d + (0.12 if not last else 0)
        rl = dict(release=2.0) if last else {}
        S.note('choir', b, m + 12, dd, 112, bend=gl, **rl)                 # men, real register
        S.note('choir', b, m + 12, dd, 100, bend=gl, detune=0.17, **rl)
        S.note('tuba', b, m, dd, 110, bend=gl, **rl)
        S.note('tubav', b, m, dd, 118, bend=gl, detune=-0.12, **rl)
        S.note('tbn', b, m + 12, dd, 104, bend=gl, **rl); S.note('tbn', b, m + 19, dd, 84, bend=gl, **rl)
        S.note('cb', b, m, dd, 110, bend=gl, **rl); S.note('horns', b, m + 12, dd, 92, bend=gl, detune=0.1, **rl)
        prev = m; b += d
    # render stems separately so the low choir can be dropped an octave (giant formants)
    ev = S.events
    def stem(names):
        S.events = [e for e in ev if e[0] in names]
        return S.render(np.zeros((8, 2), np.float32) + 1e-9, loop=False, wet=0.0, tail=3.0).mean(axis=1).astype(np.float64)
    main = stem(['choir', 'tuba', 'tubav', 'tbn', 'cb', 'horns'])
    # giant-formant layer: the men's choir rendered at double tempo an octave up, then played at half speed
    S2 = Score('sfx2', 120, 2 * (sum(durs) + 0.5), seed=seed); S2.user = 'sfx/' + name
    S2.track('choirlo', O.choir_m, gain=2, pan=0, send=0, human=(0, 0), attack=0.15, release=0.2, tone=False)
    bb = 0.0; prev = None
    for i, (p, d) in enumerate(zip(notes, durs)):
        m = n2m(p); gl = np.zeros(60)
        if prev is not None:
            gl[:9] = np.linspace(prev - m, 0, 9) * np.linspace(1, 0, 9)
        if i == len(notes) - 1:
            gl[38:] = -np.linspace(0, 1, 22) ** 2 * 1.3
        r2 = dict(release=1.0) if i == len(notes) - 1 else {}
        S2.note('choirlo', bb, m + 24, d + 0.1, 115, bend=gl, **r2); S2.note('choirlo', bb, m + 31, d + 0.1, 90, bend=gl, **r2)
        prev = m; bb += d
    sampler._CUR_USER[0] = 'sfx/' + name
    fast = S2.render(np.zeros((8, 2), np.float32) + 1e-9, loop=False, wet=0.0, tail=1.3).mean(axis=1).astype(np.float64)
    lo = pitch(fast, -12.0)[:len(main)]                             # half speed => octave down, original timing
    lo = np.pad(lo, (0, len(main) - len(lo)))
    x = nrm(main) + 0.8 * nrm(lo)
    n = len(x); t = np.arange(n) / SR
    f0 = 440 * 2 ** ((n2m(notes[0]) - 69) / 12)
    # sub + growl: saturated copy for harmonics small speakers can reproduce
    x = x + 0.5 * sat(lp(x, 400) * 6, 3.0) * 0.4
    if trem:
        x *= 1 - 0.35 * (0.5 + 0.5 * np.sin(2 * np.pi * 5.3 * t)) * np.clip(t / 2, 0, 1)
    # metal resonance: convolve with real gong / brake-drum decays
    g = seg(vs('gongHit_f'), 0.02, 2.5); g = pitch(g, -7) * dec(len(pitch(g, -7)), 1.6)
    bdr = pitch(seg(vs('BrakeDrum1_Hammer_v2_Sum'), 0.0, 1.5), -17)
    metal = signal.fftconvolve(x, g / np.sqrt((g ** 2).sum()))[:n] + 0.7 * signal.fftconvolve(x, bdr / np.sqrt((bdr ** 2).sum()))[:n]
    x = nrm(x) + 0.55 * nrm(hp(metal, 150))
    # breath of machinery under the call
    r = rs(seed)
    env = np.abs(signal.hilbert(lp(x, 300))); env = lp(env, 6)
    x = x + 0.12 * nrm(bp(noise(n, 'pink', r), 300, 2400)) * env / (env.max() + 1e-9)
    x = peak(x, 90, 1.0, 4.0); x = peak(x, 520, 1.2, 3.0)
    if far:
        x = lp(x, 1400); y = rev(nrm(x), 'vast', wet=1.4)
    else:
        y = rev(nrm(x), 'vast', wet=0.55)
    y = sat(nrm(y) * 0.9, 1.5)
    total = sum(durs) + 2.6
    y = fade(y[:int(total * SR)], 0.02, 1.6)
    export(name, y, pk_db=-1.0, fo=0.8, variant_of='tripod_hymn', tight=False)


def tripod_step(name, seed):
    begin(name); r = rs(seed)
    thud = tone(expsweep(75 + 10 * r.rand(), 26, 0.9), 0.9) * dec(0.9 * SR, 0.7, 0.004)
    thud += 0.6 * lp(noise(len(thud), 'brown', r), 120) * dec(len(thud), 0.5, 0.002)
    bdm = pitch(seg(vs('BDrumNewhit_v7_rr%d_Sum' % (1 + seed % 2)), 0, 3.0), -9 - r.randint(0, 4))
    slam = pitch(vs('metal_hit%d' % [6, 8, 10][seed % 3]), -14 - r.randint(0, 5))
    groan = pitch(seg(vs('gongscrape_mf'), 0.5 + r.rand() * 3, 6.0), -12 - r.randint(0, 6))[:int(1.8 * SR)]
    groan = groan * hump(len(groan), 0.25)
    rub = pitch(seg(vs('bassdrum_rub%d_v1' % (1 + seed % 4)), 0.3, 3.5), -5)[:int(1.6 * SR)]
    rub = rub * hump(len(rub), 0.2)
    crunch = bp(noise(int(0.6 * SR), 'white', r), 140, 1600) * dec(0.6 * SR, 0.3, 0.001)       # ground giving way
    grit = bp(sat(nrm(thud) * 6, 4), 140, 900)                  # audible harmonics of the sub-thud
    layers = [(nrm(thud), 0.0, 0.9), (nrm(bdm), 0.0, 0.9), (nrm(slam), 0.004, 0.6), (nrm(crunch), 0.0, 0.8), (nrm(grit), 0.0, 0.6), (nrm(groan), 0.12, 0.25), (nrm(rub), 0.05, 0.25)]
    for i in range(7):                                    # debris skitter after the hit
        st = pitch(og('cc0sfx2/sfx100v2_stones_0%d.ogg' % (1 + r.randint(0, 3))), r.uniform(-9, 3))
        layers.append((nrm(st), 0.18 + r.rand() ** 1.5 * 1.1, 0.10 + 0.12 * r.rand()))
    bs = pitch(vs('brick_scrape%s' % ('' if seed % 2 else '2')), -6)
    layers.append((nrm(bs), 0.3, 0.12))
    x = mix(layers)
    x = sat(nrm(x) * 1.2, 2.0)
    y = rev(x, 'street2.2', wet=0.4)
    y = y[:int(2.8 * SR)]
    export(name, y, pk_db=-1.0, fo=0.5, variant_of='tripod_step')


def tripod_group():
    hymn_call('tripod_hymn_1', ['A1', 'F1', 'E1'], [1.5, 1.5, 2.4], 41)
    hymn_call('tripod_hymn_2', ['A1', 'F1', 'E1'], [1.0, 1.4, 2.2], 42, far=True)
    hymn_call('tripod_hymn_3', ['D2', 'Bb1', 'A1'], [2.0, 1.2, 2.4], 43, trem=True)
    for i in (1, 2, 3):
        tripod_step('tripod_step_%d' % i, 50 + i)

    # --- servo loop: slow hydraulic, whale-like movement (4 s, periodic)
    begin('tripod_servo_loop'); r = rs(60); L = 4.0; n = int(L * SR); t = np.arange(n) / SR
    tu = O.tuba_v.render(n2m('E2'), 100, 9.0, attack=0.5, tone=False).mean(axis=1).astype(np.float64)
    lfo = 2.2 * np.sin(2 * np.pi * t / L) + 0.8 * np.sin(2 * np.pi * 2 * t / L + 1.0)
    whale = bendpitch(tu[int(0.6 * SR):], np.concatenate([lfo, lfo]))[:n + SR]
    whale = loopify(np.pad(whale, (0, max(0, n + SR - len(whale)))), L, 0.8)
    bow = pitch(vs('susCymb1-bow-1'), -19)
    bow = loopify(bow[int(1.0 * SR):], L, 1.0) if len(bow) > (L + 2.2) * SR else np.resize(bow, n)
    hiss = pnoise(n, 900, 5000, r) * (0.25 + 0.75 * (0.5 + 0.5 * np.sin(2 * np.pi * t / L - 1.2)) ** 2)
    x = 0.9 * nrm(whale) * (0.6 + 0.4 * np.sin(2 * np.pi * t / L + 0.5) ** 2) + 0.35 * nrm(bow) + 0.12 * hiss
    x = x + 0.25 * cconv(x, ir('tunnel'))
    export('tripod_servo_loop', x, pk_db=-3.0, loop=True)

    # --- alert: short sharp rising tone when it spots you
    begin('tripod_alert'); r = rs(61)
    up = np.concatenate([np.linspace(-5, 0, 30) ** 1, np.zeros(20)])
    a = sum(O.tbns.render(n2m(p), 120, 0.75, attack=0.02, release=0.25, bend=up + dt, tone=False).mean(axis=1) for p, dt in (('A3', 0), ('Bb3', 0.1), ('E4', 0)))
    h = O.horns.render(n2m('A4'), 120, 0.75, attack=0.02, release=0.25, bend=up, tone=False).mean(axis=1)
    sw = tone(expsweep(520, 1560, 0.55), 0.55) * hump(0.55 * SR, 0.7) * (1 + 0.5 * np.sin(2 * np.pi * 31 * np.arange(int(0.55 * SR)) / SR))
    an = pitch(vs('Anvil_Hit1_v3_Sum'), -5)
    x = mix([(nrm(a.astype(np.float64)), 0, 1.0), (nrm(h.astype(np.float64)), 0, 0.6), (sw, 0.0, 0.18), (nrm(an), 0.0, 0.35)])
    x = sat(nrm(x) * 1.3, 2.5)
    export('tripod_alert', rev(x, 'street1.2', wet=0.35)[:int(1.5 * SR)], fo=0.4)

    # --- heat-ray charge: 1.8 s rising
    begin('tripod_charge'); r = rs(62); D = 1.8; n = int(D * SR); t = np.arange(n) / SR
    f = expsweep(70, 880, D)
    saw = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in range(1, 9))
    tr = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(expsweep(6, 60, D)) / SR)
    cy = vs('susCymb1-cresc-Median_v1'); cy = cy[:int(np.argmax(np.abs(cy)))][-n:]      # real cymbal crescendo up to its peak
    cy = np.pad(cy, (n - len(cy), 0))
    nz = svf(noise(n, 'white', r), expsweep(300, 7000, D), q=3.0)
    ch = O.choir_m.render(n2m('A2'), 110, D, attack=1.2, release=0.05, bend=np.linspace(0, 12, 50) ** 1, tone=False).mean(axis=1)[:n].astype(np.float64)
    env = (t / D) ** 2.2
    x = (0.5 * nrm(saw) * (0.6 + 0.4 * tr) + 0.5 * nrm(nz) + 0.6 * nrm(ch)) * env + 0.7 * nrm(cy)
    x = fade(x, 0.02, 0.012)
    export('tripod_charge', sat(nrm(x), 1.8), tight=False, fo=0.012)

    # --- beam loop: searing (3 s periodic)
    begin('tripod_beam_loop'); r = rs(63); L = 3.0; n = int(L * SR); t = np.arange(n) / SR
    sizz = pnoise(n, 1800, 9000, r) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 87 * t)) * 0.5 + 0.2 * np.sin(2 * np.pi * 131 * t))
    car = sum(np.sin(2 * np.pi * (110 * k) * t + 0.6 * np.sin(2 * np.pi * (7 + k) * t)) / k ** 0.8 for k in range(1, 14))
    car = sat(nrm(car) * 3, 3)
    cym = O.cym.render(48, 120, 3.2, attack=0.01, release=0.1, key=48, tone=False).mean(axis=1).astype(np.float64)
    cym = loopify(hp(cym[int(1.0 * SR):], 1500), L, 0.4) if len(cym) > (L + 1.5) * SR else np.resize(hp(cym, 1500), n)
    crack = np.zeros(n)
    for i in r.randint(0, n, 90):
        crack[i] += r.randn() * 1.0
    crack = bp(crack, 2500, 9000)
    throb = np.sin(2 * np.pi * 55 * t) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * t))
    x = 0.5 * nrm(sizz) + 0.45 * car + 0.5 * nrm(cym) + 0.25 * nrm(crack) + 0.4 * throb
    x *= 0.9 + 0.1 * np.sin(2 * np.pi * 2 * t / L * 3)
    export('tripod_beam_loop', sat(nrm(x), 1.6), pk_db=-1.5, loop=True)

    begin('tripod_beam_end'); r = rs(64); D = 1.3; n = int(D * SR); t = np.arange(n) / SR
    f = expsweep(880, 55, 0.7)
    dn = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in range(1, 8)) * dec(len(f), 0.5)
    sz = hp(noise(n, 'white', r), 1500) * dec(n, 0.9) * (0.7 + 0.3 * r.rand(n))
    th = tone(expsweep(120, 40, 0.3), 0.3) * dec(0.3 * SR, 0.25)
    tick = np.zeros(n)
    for i in (r.rand(25) ** 2 * n * 0.9).astype(int):
        tick[i] += r.randn()
    x = mix([(nrm(dn), 0, 0.7), (nrm(sz), 0, 0.5), (th, 0, 0.8), (bp(tick, 3000, 9000), 0.1, 2.0)], D)
    export('tripod_beam_end', rev(sat(nrm(x), 1.5), 'street1.2', wet=0.3)[:int(1.6 * SR)], fo=0.3)

    begin('tripod_scan_loop'); r = rs(65); L = 4.0; n = int(L * SR); t = np.arange(n) / SR
    hum = sum(a * np.sin(2 * np.pi * f * t + r.rand() * 6) for f, a in [(100, 1), (200, .6), (300.25, .4), (400, .25), (599.75, .2), (800, .1)])
    whine = np.sin(2 * np.pi * 3100 * t + 2.0 * np.sin(2 * np.pi * 0.5 * t)) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.25 * t)) ** 2
    bow = pitch(vs('susCymb1-bow-3'), -5); bow = loopify(bow[int(0.8 * SR):], L, 1.0)
    x = nrm(hum) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.5 * t)) + 0.05 * whine + 0.25 * nrm(hp(bow, 800)) + 0.03 * pnoise(n, 2000, 8000, r)
    export('tripod_scan_loop', x, pk_db=-6.0, loop=True)

    # --- death: failing power, collapse, impact (8 s)
    begin('tripod_death'); r = rs(66)
    fall = np.concatenate([np.zeros(6), -np.linspace(0, 1, 44) ** 1.6 * 26])
    voice = sum(O.choir_m.render(n2m(p), 120, 3.6, attack=0.05, release=0.3, bend=fall, tone=False).mean(axis=1) for p in ('A3', 'F3', 'E3')).astype(np.float64)
    brass = sum(O.tbns.render(n2m(p), 120, 3.6, attack=0.03, release=0.3, bend=fall, tone=False).mean(axis=1) for p in ('A2', 'Bb2', 'E3')).astype(np.float64)
    tub = O.tuba.render(n2m('A1') + 12, 120, 3.6, attack=0.03, release=0.3, bend=fall, tone=False).mean(axis=1).astype(np.float64)
    pw = nrm(voice) + nrm(brass) + nrm(tub)
    tt = np.arange(len(pw)) / SR
    stut = np.where(np.sin(2 * np.pi * np.cumsum(np.interp(tt, [0, 1.5, 3.9], [0.01, 9, 22])) / SR) > -0.2, 1.0, 0.25)
    pw *= lp(stut, 60) * np.interp(tt, [0, 3.0, 3.9], [1, 0.8, 0.0])
    zaps = [(nrm(vs('zap%d' % k)), tz, 0.35) for k, tz in ((3, 0.0), (7, 0.9), (11, 1.7), (5, 2.6))]
    groan = pitch(seg(vs('gongscrape_mf'), 0.2, 9.0), -17)[:int(3.4 * SR)]; groan *= hump(len(groan), 0.5)
    creak = pitch(vs('chaingrindLoop'), -12)[:int(2.5 * SR)]; creak *= hump(len(creak), 0.6)
    T = 4.6                                               # impact time
    thud = tone(expsweep(80, 24, 1.4), 1.4) * dec(1.4 * SR, 1.1, 0.004) + 0.7 * lp(noise(int(1.4 * SR), 'brown', r), 150) * dec(1.4 * SR, 0.8)
    crash = [(nrm(bp(noise(int(0.8 * SR), 'white', r), 140, 1800) * dec(0.8 * SR, 0.4, 0.001)), T, 0.9), (nrm(bp(sat(nrm(thud) * 6, 4), 140, 900)), T, 0.6), (nrm(thud), T, 1.0), (nrm(pitch(seg(vs('BDrumNewhit_v7_rr1_Sum'), 0, 3), -10)), T, 1.0),
             (nrm(pitch(seg(vs('gongHit_fff'), 0, 4.0), -12)) * 1.0, T + 0.01, 0.55), (nrm(pitch(vs('metal_hit8'), -17)), T + 0.02, 0.6),
             (nrm(pitch(vs('metal_hit6'), -10)), T + 0.35, 0.35), (nrm(pitch(vs('metal_hit13'), -13)), T + 0.8, 0.25),
             (nrm(pitch(vs('glass_break7'), -8)), T + 0.15, 0.15)]
    for i in range(12):
        st = pitch(og('cc0sfx2/sfx100v2_stones_0%d.ogg' % (1 + r.randint(0, 3))), r.uniform(-10, 2))
        crash.append((nrm(st), T + 0.2 + r.rand() ** 1.3 * 2.0, 0.08 + 0.1 * r.rand()))
    x = mix([(pw, 0, 0.4)] + zaps + [(nrm(groan), 1.6, 0.5), (nrm(creak), 2.4, 0.3)] + crash, 7.0)
    y = rev(sat(nrm(x), 2.0), 'street2.2', wet=0.45)[:int(8.0 * SR)]
    export('tripod_death', y, fo=1.2)

    begin('tripod_stun'); r = rs(67); D = 1.9
    f = expsweep(1900, 60, D * 0.85)
    wh = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k ** 1.2 for k in range(1, 7)) * hump(len(f), 0.03, 0.8)
    tb = O.tuba.render(n2m('A2'), 120, 1.5, attack=0.02, release=0.3, bend=-np.linspace(0, 1, 40) ** 1.5 * 19, tone=False).mean(axis=1).astype(np.float64)
    z = nrm(vs('zap12'))[:int(0.9 * SR)] * dec(int(0.9 * SR), 0.6)
    burst = hp(noise(int(0.12 * SR), 'white', r), 1200) * dec(0.12 * SR, 0.08)
    x = mix([(nrm(wh), 0.03, 0.55), (nrm(tb), 0.03, 0.7), (z, 0, 0.6), (burst, 0, 0.9)], D)
    export('tripod_stun', rev(sat(nrm(x), 1.6), 'street1.2', wet=0.3)[:int(2.2 * SR)], fo=0.4)


# =================================================================== DRONE
def drone_group():
    begin('drone_loop'); r = rs(70); L = 2.0; n = int(L * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for f0, am in ((186, 43), (191.5, 47), (279, 43)):      # rotor pairs: buzz with blade-pass AM
        s = sum(np.sin(2 * np.pi * f0 * k * t + r.rand() * 6) / k ** 1.1 for k in range(1, 16))
        x += s * (0.55 + 0.45 * np.sin(2 * np.pi * am * t + r.rand() * 6))
    air = pnoise(n, 500, 6000, r) * (0.6 + 0.4 * np.sin(2 * np.pi * 43 * t))
    bow = pitch(vs('susCymb1-bow-4'), 2); bow = loopify(bow[int(0.5 * SR):], L, 0.5)
    x = nrm(x) * (0.9 + 0.1 * np.sin(2 * np.pi * 1.5 * t)) + 0.35 * air + 0.15 * nrm(bow)
    export('drone_loop', circ(hp, x, 120), pk_db=-6.0, loop=True)

    begin('drone_alert'); r = rs(71)
    parts = []
    for i, (fa, fb) in enumerate([(1700, 2500), (1700, 2500), (2100, 3200), (2600, 2000)]):
        d = 0.075
        c = tone(expsweep(fa, fb, d), d) + 0.4 * tone(expsweep(fa * 2.01, fb * 2.01, d), d) + 0.2 * tone(expsweep(fa * 3.02, fb * 2.98, d), d)
        parts.append((c * hump(len(c), 0.15), i * 0.11, 1.0))
    gl = O.glock.render(n2m('A6'), 110, 0.3, tone=False).mean(axis=1).astype(np.float64)   # real glockenspiel ping on top
    parts.append((nrm(gl), 0.0, 0.5)); parts.append((nrm(gl), 0.33, 0.5))
    x = mix(parts)
    x = bp(x, 900, 7000) + 0.02 * bp(noise(len(x), 'white', r), 1500, 5000) * (np.abs(x) > 0.01)
    export('drone_alert', rev(nrm(x), 'room', wet=0.25)[:int(0.8 * SR)], pk_db=-3, fo=0.15)

    begin('drone_die'); r = rs(72)
    f = expsweep(380, 45, 0.9)
    mot = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in range(1, 12)) * (0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(f / 4.3) / SR)) * dec(len(f), 0.9)
    z = nrm(vs('zap5'))[:int(0.5 * SR)] * dec(int(0.5 * SR), 0.4)
    fall = nrm(og('woodmetal/metal_falling_01.ogg'))
    hit = nrm(pitch(vs('metal_hit3'), 3))
    x = mix([(nrm(mot), 0.02, 0.6), (z, 0, 0.7), (hp(noise(int(0.06 * SR), 'white', r), 2000) * dec(0.06 * SR, 0.04), 0, 0.8),
             (hit, 0.75, 0.45), (fall, 0.8, 0.5)])
    export('drone_die', rev(sat(nrm(x), 1.5), 'street1.2', wet=0.2)[:int(2.0 * SR)], pk_db=-2, fo=0.3)


# =================================================================== WEAPONS
def shot(name, src, t_on, real_len, semis=0, rg=1.0, crack=1.0, body=1.0, thump=1.0, tail='street1.6', tg=0.45,
         dur=1.0, seed=0, lpf=None, mech=0.0, drive=2.5, pk=-1.0, base=None, cdec=0.012):
    begin(name); r = rs(seed)
    x = seg(og(src), t_on - 0.01, t_on + real_len)
    x = trim(x, 0.12, 0.0005); x = pitch(x, semis)
    x = x * np.minimum(1.0, dec(len(x), real_len * 1.6) * 1.2)
    x = x * (0.3 + 0.7 * np.exp(-np.arange(len(x)) / SR / 0.035))      # transient-forward: the recording's body is limiter-flat
    ck = hp(noise(int(0.03 * SR), 'white', r), 2500) * dec(0.03 * SR, cdec, 0.0002)
    bd = bp(noise(int(0.3 * SR), 'white', r), 160, 2400) * dec(0.3 * SR, 0.11 + 0.05 * body, 0.0005)
    th = tone(expsweep(190, 42, 0.16), 0.16) * dec(0.16 * SR, 0.12, 0.0005)
    layers = [(nrm(x), 0, rg), (ck, 0, 0.7 * crack), (nrm(bd), 0.0005, 0.55 * body), (th, 0.001, 0.8 * thump)]
    if mech:                                              # action cycling: real small-metal click
        cl = hp(pitch(og('cc0sfx1/switch_01.ogg'), 4), 1500)
        layers.append((nrm(cl), 0.055 + 0.02 * r.rand(), 0.12 * mech))
    dry = sat(nrm(mix(layers)) * 1.1, drive * 0.7)
    dry = nrm(dry * (0.45 + 0.55 * np.exp(-np.arange(len(dry)) / SR / 0.02)))
    if lpf:
        dry = lp(dry, lpf)
    y = rev(dry, tail, wet=tg)[:int(dur * SR)]
    export(name, y, pk_db=pk, fo=min(0.4, dur * 0.4), variant_of=base)


def weapons_group():
    cz = [0.23, 2.82, 4.05, 5.54]; sks = [0.34, 4.2, 6.0, 7.71, 9.71]; mos = [0.43, 5.98, 8.85, 3.56]
    shot('pistol_shot_1', GS + 'cz.wav', cz[0], 0.45, semis=1, tail='street1.2', tg=0.35, dur=0.9, seed=1, mech=1, base='pistol_shot')
    shot('pistol_shot_2', GS + 'cz.wav', cz[2], 0.45, semis=0, tail='street1.2', tg=0.35, dur=0.9, seed=2, mech=1, base='pistol_shot')
    shot('smg_shot_1', GS + 'cz.wav', cz[1], 0.22, semis=3, body=0.7, thump=0.6, tail='street1.2', tg=0.22, dur=0.45, seed=3, mech=1.5, base='smg_shot')
    shot('smg_shot_2', GS + 'cz.wav', cz[3], 0.22, semis=2.4, body=0.7, thump=0.6, tail='street1.2', tg=0.22, dur=0.45, seed=4, mech=1.5, base='smg_shot')
    for i in range(3):
        shot('carbine_shot_%d' % (i + 1), GS + 'sks.wav', sks[i], 0.6, semis=[0, -0.6, 0.5][i], body=1.1, thump=1.0, tg=0.45, dur=1.2, seed=5 + i, mech=1, base='carbine_shot')
    shot('shotgun_shot_1', GS + 'shotty.wav', 0.14, 0.5, semis=-2, crack=0.7, body=1.6, thump=1.5, tail='street1.6', tg=0.5, dur=1.4, seed=8, base='shotgun_shot', drive=3.0)
    shot('shotgun_shot_2', GS + 'shotty.wav', 0.14, 0.5, semis=-3.2, crack=0.8, body=1.5, thump=1.6, tail='street1.6', tg=0.5, dur=1.4, seed=9, base='shotgun_shot', drive=3.0)
    shot('rifle_shot_1', GS + 'mosin.wav', mos[0], 1.1, semis=-1, crack=1.3, body=1.2, thump=1.2, tail='street2.8', tg=0.7, dur=2.8, seed=10, base='rifle_shot', cdec=0.02)
    shot('rifle_shot_2', GS + 'mosin.wav', mos[2], 1.1, semis=-1.7, crack=1.3, body=1.2, thump=1.2, tail='street2.8', tg=0.7, dur=2.8, seed=11, base='rifle_shot', cdec=0.02)
    # anti-materiel: mosin dropped a fourth + real cannon + sub, long tail
    begin('amr_shot'); r = rs(12)
    a = pitch(trim(seg(og(GS + 'mosin.wav'), mos[1] - 0.01, mos[1] + 1.3), 0.12, 0.0005), -6)
    c = pitch(trim(og('bang25/cannon_02.ogg'), 0.05, 0.0005), -4)
    sub = tone(expsweep(120, 30, 0.6), 0.6) * dec(0.6 * SR, 0.5, 0.001)
    ck = hp(noise(int(0.04 * SR), 'white', r), 2000) * dec(0.04 * SR, 0.02, 0.0002)
    rum = lp(noise(int(1.5 * SR), 'brown', r), 220) * dec(1.5 * SR, 1.2, 0.02)
    a = a * (0.3 + 0.7 * np.exp(-np.arange(len(a)) / SR / 0.05))
    body = bp(noise(int(0.5 * SR), 'white', r), 150, 1800) * dec(0.5 * SR, 0.3, 0.0005)
    dry = sat(nrm(mix([(nrm(a), 0, 1.0), (nrm(c), 0, 0.8), (sub, 0.001, 0.9), (ck, 0, 1.0), (nrm(body), 0, 0.7), (nrm(rum), 0.02, 0.35)])) * 1.2, 2.0)
    dry = nrm(dry * (0.4 + 0.6 * np.exp(-np.arange(len(dry)) / SR / 0.05)))
    export('amr_shot', rev(dry, 'street2.8', wet=0.8)[:int(3.6 * SR)], fo=1.2)

    begin('suppressed_shot'); r = rs(13)
    a = lp(pitch(trim(seg(og(GS + 'cz.wav'), cz[1] - 0.01, cz[1] + 0.15), 0.12, 0.0005), 2), 1800)
    pf = bp(noise(int(0.09 * SR), 'white', r), 500, 4500) * dec(0.09 * SR, 0.05, 0.001)
    cl = hp(pitch(og('cc0sfx1/switch_01.ogg'), 3), 1200)
    th = tone(expsweep(150, 60, 0.07), 0.07) * dec(0.07 * SR, 0.06)
    x = mix([(nrm(a), 0, 0.5), (pf, 0, 0.8), (nrm(cl), 0.035, 0.35), (th, 0, 0.5)])
    export('suppressed_shot', rev(nrm(x), 'room', wet=0.12)[:int(0.35 * SR)], pk_db=-4, fo=0.08)

    # --- handling: real bolt (from the Mosin recording), real lock/metal clicks
    begin('reload_bolt')
    b = seg(og(GS + 'mosin.wav'), 1.62, 3.05)
    b = hp(b, 250) * np.interp(np.arange(len(b)), [0, 0.02 * SR, len(b) - 0.1 * SR, len(b)], [0, 1, 1, 0])
    export('reload_bolt', nrm(b), pk_db=-3, fo=0.08)
    begin('shotgun_pump')
    p1 = nrm(og('woodmetal/metal_open_01.ogg')); p2 = nrm(og('woodmetal/metal_close_01.ogg'))
    sl = bp(noise(int(0.12 * SR), 'white', rs(14)), 900, 5000) * hump(0.12 * SR, 0.5)
    x = mix([(pitch(p1, -3)[:int(0.22 * SR)], 0, 0.9), (sl, 0.03, 0.12), (pitch(p2, -4)[:int(0.3 * SR)], 0.24, 1.0), (sl, 0.2, 0.1)])
    export('shotgun_pump', rev(x, 'room', wet=0.1)[:int(0.62 * SR)], pk_db=-3, fo=0.08)
    begin('dry_fire')
    c1 = hp(nrm(og('cc0sfx1/switch_01.ogg')), 800); c2 = nrm(og('reload/gun_reload_lock_or_click_sound.mp3'))
    x = mix([(c1[:int(0.12 * SR)], 0, 0.8), (pitch(c2, 7)[:int(0.08 * SR)] * dec(0.08 * SR, 0.05), 0.004, 0.4)])
    export('dry_fire', x, pk_db=-8, fo=0.03)
    begin('reload_mag_out')
    c = nrm(og('reload/gun_reload_lock_or_click_sound.mp3')); k = nrm(og('cc0sfx1/key_open_02.ogg'))
    sl = bp(noise(int(0.18 * SR), 'white', rs(15)), 700, 4000) * hump(0.18 * SR, 0.3)
    x = mix([(pitch(k, -5)[:int(0.2 * SR)], 0, 0.7), (sl, 0.05, 0.14), (pitch(c, -3), 0.16, 0.6)])
    export('reload_mag_out', rev(x, 'room', wet=0.08)[:int(0.55 * SR)], pk_db=-5, fo=0.06)
    begin('reload_mag_in')
    m = nrm(og('woodmetal/metal_close_01.ogg'))
    sl = bp(noise(int(0.1 * SR), 'white', rs(16)), 700, 4000) * hump(0.1 * SR, 0.7)
    x = mix([(sl, 0, 0.14), (pitch(c, -1), 0.09, 0.9), (pitch(m, 2)[:int(0.2 * SR)], 0.1, 0.5), (lp(pitch(c, -12), 600), 0.09, 0.5)])
    export('reload_mag_in', rev(x, 'room', wet=0.08)[:int(0.5 * SR)], pk_db=-4, fo=0.06)

    for i in (1, 2):                                       # brass casing: modal ring excited by a real triangle tick, bouncing
        begin('shell_casing_%d' % i); r = rs(17 + i)
        tri = hp(nrm(vs('Triangle6-HitM_v1_rr%d_Sum' % i)), 2500)[:int(0.12 * SR)]
        fr = np.array([3150, 5230, 7410, 9820, 12100]) * (1 + 0.04 * (i - 1))
        t0 = 0.0; gap = 0.16 + 0.05 * r.rand(); amp = 1.0; layers = []
        for bnc in range(6):
            ring = modal(fr * (1 + 0.012 * r.randn(5)), [0.09, 0.07, 0.05, 0.04, 0.03], [1, .8, .6, .4, .3], 0.14, r)
            layers.append((ring, t0, 0.5 * amp)); layers.append((pitch(tri, 12 + 2 * r.randn()), t0, 0.5 * amp))
            layers.append((hp(noise(200, 'white', r), 3000) * dec(200, 0.002), t0, 0.5 * amp))
            t0 += gap; gap *= 0.55 + 0.1 * r.rand(); amp *= 0.6
        export('shell_casing_%d' % i, rev(mix(layers), 'room', wet=0.15)[:int(0.7 * SR)], pk_db=-9, fo=0.1, variant_of='shell_casing')

    for i in (1, 2, 3):                                    # near miss: doppler band sweeping down + faint supersonic snap
        begin('bullet_whiz_%d' % i); r = rs(20 + i); D = 0.32 + 0.05 * i; n = int(D * SR)
        fc = np.interp(np.arange(n), [0, n * 0.35, n], [5200 + 600 * i, 3000, 1100 - 100 * i])
        w = svf(noise(n, 'white', r), fc, q=5.0) * hump(n, 0.33, 1.6)
        tn = tone(fc * 0.5, D) * hump(n, 0.33, 2.5) * 0.25
        snap = hp(noise(int(0.004 * SR), 'white', r), 3000) * dec(0.004 * SR, 0.002)
        x = mix([(nrm(w), 0, 1.0), (tn, 0, 0.5), (snap, D * 0.3, 0.5 if i == 2 else 0.0)])
        export('bullet_whiz_%d' % i, x, pk_db=-5, tight=False, fo=0.05, variant_of='bullet_whiz')

    for i in (1, 2, 3):
        begin('impact_concrete_%d' % i); r = rs(24 + i)
        st = nrm(og('cc0sfx2/sfx100v2_stones_0%d.ogg' % i)); s2 = nrm(og('rpg80/stones_0%d.ogg' % i))
        pk_ = bp(noise(int(0.05 * SR), 'white', r), 800, 7000) * dec(0.05 * SR, 0.025, 0.0003)
        th = tone(expsweep(240, 90, 0.05), 0.05) * dec(0.05 * SR, 0.04)
        dust = bp(noise(int(0.35 * SR), 'pink', r), 1500, 8000) * dec(0.35 * SR, 0.3, 0.02)
        x = mix([(pk_, 0, 1.0), (th, 0, 0.7), (pitch(st, r.uniform(-2, 3)), 0.004, 0.7), (pitch(s2, r.uniform(-3, 2))[:int(0.5 * SR)], 0.03, 0.3), (dust, 0.01, 0.1)])
        export('impact_concrete_%d' % i, rev(nrm(x), 'street1.2', wet=0.15)[:int(0.7 * SR)], pk_db=-3, fo=0.15, variant_of='impact_concrete')
    for i in (1, 2, 3):
        begin('impact_metal_%d' % i); r = rs(28 + i)
        mh = nrm(vs('metal_hit%d' % [2, 4, 9][i - 1]))[:int(0.9 * SR)] * dec(int(0.9 * SR), 0.6, 0.0003)
        pk_ = hp(noise(int(0.01 * SR), 'white', r), 2500) * dec(0.01 * SR, 0.004, 0.0002)
        layers = [(pitch(mh, r.uniform(-1, 4)), 0, 1.0), (pk_, 0, 0.8)]
        if i == 2:                                         # ricochet whine
            f = np.interp(np.arange(int(0.45 * SR)), [0, 0.1 * SR, 0.45 * SR], [3800, 2600, 1500])
            layers.append((tone(f, 0.45) * hump(0.45 * SR, 0.05, 1.5) * (1 + 0.3 * np.sin(2 * np.pi * 60 * np.arange(int(0.45 * SR)) / SR)), 0.01, 0.18))
        export('impact_metal_%d' % i, rev(mix(layers), 'street1.2', wet=0.15)[:int(0.9 * SR)], pk_db=-3, fo=0.2, variant_of='impact_metal')
    for i in (1, 2):
        begin('impact_flesh_%d' % i); r = rs(32 + i)
        h = lp(nrm(og('cc0sfx1/hit_0%d.ogg' % (i + 1))), 900)
        th = tone(expsweep(130, 55, 0.12), 0.12) * dec(0.12 * SR, 0.09, 0.002)
        cl = bp(noise(int(0.08 * SR), 'white', r), 300, 2200) * dec(0.08 * SR, 0.04, 0.002)
        bdm = lp(nrm(O.bd.render(48, 100, 0.3, key=48, tone=False).mean(axis=1).astype(np.float64)), 400)[:int(0.25 * SR)]
        x = mix([(h[:int(0.25 * SR)], 0, 0.7), (th, 0, 1.0), (cl, 0, 0.25), (bdm * dec(len(bdm), 0.15), 0, 0.6)])
        export('impact_flesh_%d' % i, x[:int(0.3 * SR)], pk_db=-5, fo=0.08, variant_of='impact_flesh')
    for i in (1, 2):
        begin('impact_alien_%d' % i); r = rs(35 + i)
        an = nrm(vs('Anvil_Hit1_v%d_Sum' % (i + 1))); bk = nrm(vs('BrakeDrum1_Hammer_v%d_Sum' % i)); mh = nrm(vs('metal_hit%d' % (12 + i)))
        base = 610 * (1 + 0.12 * (i - 1))
        ring = modal(base * np.array([1, 1.59, 2.14, 2.83, 3.71, 4.9, 6.27]), [1.6, 1.3, 1.1, .9, .7, .5, .4], [1, .7, .6, .5, .35, .25, .2], 1.7, r)
        ring *= 1 + 0.25 * np.sin(2 * np.pi * 6.5 * np.arange(len(ring)) / SR)
        x = mix([(pitch(an, 2 + i), 0, 0.7), (pitch(bk, -2 * i), 0, 0.5), (pitch(mh, 5), 0, 0.5), (ring, 0.002, 0.35),
                 (hp(noise(400, 'white', r), 3000) * dec(400, 0.004), 0, 0.6)])
        export('impact_alien_%d' % i, rev(nrm(x), 'street1.2', wet=0.2)[:int(1.8 * SR)], pk_db=-3, fo=0.5, variant_of='impact_alien')

    begin('explosion'); r = rs(40)
    c1 = pitch(trim(og('bang25/cannon_01.ogg'), 0.05, 0.0005), -7); c2 = pitch(trim(og('bang25/bang_03.ogg'), 0.05, 0.0005), -5)
    c3 = pitch(trim(og('cc0sfx1/explosion.ogg'), 0.05, 0.0005), -9)
    sub = tone(expsweep(110, 24, 1.2), 1.2) * dec(1.2 * SR, 1.0, 0.002)
    n = int(2.6 * SR)
    rum = svf(noise(n, 'brown', r), expsweep(1800, 90, 2.6), q=0.8, mode='lp') * dec(n, 2.2, 0.01)
    ck = noise(int(0.05 * SR), 'white', r) * dec(0.05 * SR, 0.02, 0.0002)
    body = bp(noise(int(0.9 * SR), 'white', r), 180, 2500) * dec(0.9 * SR, 0.45, 0.0005)
    grit = bp(sat(nrm(sub) * 6, 4), 150, 900)                   # harmonics of the sub so small speakers carry the weight
    layers = [(nrm(c1), 0, 1.0), (nrm(c2), 0.004, 0.8), (nrm(c3), 0.0, 0.7), (sub, 0, 0.9), (nrm(rum), 0.01, 0.7), (ck, 0, 1.0), (nrm(body), 0, 0.9), (nrm(grit), 0, 0.5)]
    for i in range(10):
        st = pitch(og('cc0sfx2/sfx100v2_stones_0%d.ogg' % (1 + r.randint(0, 3))), r.uniform(-8, 3))
        layers.append((nrm(st), 0.5 + r.rand() * 1.6, 0.06 + 0.08 * r.rand()))
    dry = sat(nrm(mix(layers)) * 1.3, 2.2)
    dry = nrm(dry * (0.5 + 0.5 * np.exp(-np.arange(len(dry)) / SR / 0.12)))
    export('explosion', rev(dry, 'street2.8', wet=0.6)[:int(3.6 * SR)], fo=1.2)

    begin('emp_blast'); r = rs(41); D = 2.0; n = int(D * SR)
    z1 = nrm(vs('zap11')); z2 = nrm(vs('zap4'))
    f = np.interp(np.arange(n), [0, 0.12 * SR, n], [200, 2400, 90])
    wh = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in range(1, 6)) * hump(n, 0.06, 1.2)
    sw = svf(noise(n, 'white', r), np.interp(np.arange(n), [0, 0.1 * SR, n], [400, 9000, 300]), q=1.5) * hump(n, 0.05, 1.5)
    sub = tone(expsweep(90, 30, 0.7), 0.7) * dec(0.7 * SR, 0.6, 0.002)
    x = mix([(z1[:n], 0, 0.6), (pitch(z2, -5)[:n], 0.05, 0.4), (nrm(wh), 0, 0.4), (nrm(sw), 0, 0.5), (sub, 0, 1.0)], D)
    export('emp_blast', rev(sat(nrm(x) * 1.2, 2.0), 'street1.6', wet=0.4)[:int(2.4 * SR)], fo=0.6)

    for i in (1, 2, 3):                                    # other survivors, far away: muffled bursts + echo
        begin('distant_gunfire_%d' % i); r = rs(44 + i)
        srcs = [(GS + 'sks.wav', sks), (GS + 'mosin.wav', mos[:3]), (GS + 'cz.wav', cz)]
        layers = []; t = 0.0
        pat = [[0, .13, .26, .41, 1.3, 1.42, 1.56], [0, 0.9, 1.05, 2.1], [0, .11, .22, .33, .44, .58, 1.6, 1.71, 1.83, 2.9]][i - 1]
        for j, tt in enumerate(pat):
            f, ons = srcs[(i + (j > len(pat) // 2)) % 3]
            o = ons[r.randint(len(ons))]
            s = trim(seg(og(f), o - 0.01, o + 0.5), 0.12, 0.0005)
            s = pitch(s, r.uniform(-2, 1))
            layers.append((nrm(s) * dec(len(s), 0.5), tt + 0.01 * r.rand(), 0.6 + 0.4 * r.rand()))
        dry = lp(mix(layers), 650 + 150 * i, order=3)
        y = rev(dry, 'street2.8', wet=2.2)
        y = lp(y, 1200) + 0.1 * signal.fftconvolve(y, ir('vast'))[:len(y)]
        export('distant_gunfire_%d' % i, y[:int((pat[-1] + 3.0) * SR)], pk_db=-9, fo=1.5, variant_of='distant_gunfire')


# =================================================================== FOLEY
def foley_group():
    def step(name, src_fn, seed, thump=0.5, hpf=60, lpf=9000, pk=-7, base=None, scuff=0.15, ring=None):
        begin(name); r = rs(seed)
        s = src_fn(r)
        th = tone(expsweep(140, 60, 0.06), 0.06) * dec(0.06 * SR, 0.05, 0.002)
        sc = bp(noise(int(0.1 * SR), 'pink', r), 900, 6000) * hump(0.1 * SR, 0.2, 2.0)
        layers = [(nrm(s), 0, 1.0), (th, 0.0, thump), (sc, 0.03 + 0.02 * r.rand(), scuff)]
        if ring is not None:
            layers.append((ring(r), 0.0, 0.5))
        x = lp(hp(mix(layers), hpf), lpf)
        export(name, rev(x, 'room', wet=0.1)[:int(0.42 * SR)], pk_db=pk, fo=0.08, variant_of=base)
    conc = [lambda r: trim(og('steps/stone01.ogg'), 0.05), lambda r: pitch(trim(og('cc0sfx2/sfx100v2_footstep_01.ogg'), 0.05), -2),
            lambda r: pitch(trim(og('steps/stone01.ogg'), 0.05), -2.5), lambda r: pitch(trim(og('cc0sfx2/sfx100v2_footstep_02.ogg'), 0.05), -3)]
    for i, f in enumerate(conc):
        step('step_concrete_%d' % (i + 1), f, 100 + i, thump=0.45, base='step_concrete')
    gr_ = lambda: og('steps/gravel.ogg')
    dirt = [lambda r: trim(gr_(), 0.05)[:int(0.33 * SR)], lambda r: pitch(trim(og('steps/mud02.ogg'), 0.05), -3),
            lambda r: pitch(trim(gr_(), 0.05)[int(0.12 * SR):int(0.5 * SR)], -3), None]
    dirt[3] = lambda r: mix([(nrm(pitch(trim(og('steps/leaves01.ogg'), 0.05), -7)), 0, 0.5), (nrm(pitch(trim(og('steps/mud02.ogg'), 0.05), -5)), 0, 0.7)])
    for i, f in enumerate(dirt):
        step('step_dirt_%d' % (i + 1), f, 110 + i, thump=0.35, lpf=6500, base='step_dirt', scuff=0.3)
    for i in range(4):
        def mring(r, i=i):
            m = nrm(pitch(vs('metal_hit%d' % [1, 3, 5, 14][i]), -6 + i))[:int(0.3 * SR)]
            return lp(m * dec(len(m), 0.12, 0.002), 3500) * 0.8
        def msrc(r, i=i):
            m = nrm(pitch(trim(og('cc0sfx2/sfx100v2_metal_hit_0%d.ogg' % (1 + i % 2)), 0.05), -5 - i))[:int(0.25 * SR)]
            return m * dec(len(m), 0.2)
        step('step_metal_%d' % (i + 1), msrc,
             120 + i, thump=0.6, base='step_metal', ring=mring, lpf=7000)
    wood = [lambda r: trim(og('steps/wood03.ogg'), 0.05), lambda r: trim(og('steps/wood01.ogg'), 0.05),
            lambda r: pitch(trim(og('cc0sfx2/sfx100v2_footstep_wood_03.ogg'), 0.05), -2), lambda r: trim(og('cc0sfx2/sfx100v2_footstep_wood_01.ogg'), 0.05)]
    for i, f in enumerate(wood):
        step('step_wood_%d' % (i + 1), f, 130 + i, thump=0.6, base='step_wood', lpf=6000)

    def swish(r, d, lo=350, hi=3200):
        n = int(d * SR)
        return svf(noise(n, 'pink', r), np.interp(np.arange(n), [0, n / 2, n], [lo * 2, hi, lo * 3]), q=0.9) * hump(n, 0.4, 1.3)
    brush = lambda: nrm(vs('EthnicLargeHand_brush_1'))
    for i in (1, 2):
        begin('cloth_move_%d' % i); r = rs(140 + i)
        b = brush(); b = lp(pitch(b, -4 - 2 * i), 3500)[:int(0.35 * SR)]
        x = mix([(nrm(swish(r, 0.22 + 0.08 * i)), 0, 1.0), (nrm(swish(r, 0.15)), 0.12, 0.6), (b * hump(len(b), 0.3), 0.0, 0.5)])
        export('cloth_move_%d' % i, x, pk_db=-12, fo=0.08, variant_of='cloth_move', tight=False)
    begin('jump_land'); r = rs(143)
    f1 = nrm(trim(og('steps/stone01.ogg'), 0.05)); f2 = nrm(pitch(trim(og('cc0sfx2/sfx100v2_footstep_02.ogg'), 0.05), -4))
    th = tone(expsweep(120, 45, 0.14), 0.14) * dec(0.14 * SR, 0.11, 0.002)
    keys = hp(nrm(og('woodmetal/keys_03.ogg')), 2000)[:int(0.3 * SR)]
    x = mix([(f1, 0, 0.9), (f2, 0.035, 0.9), (th, 0, 1.0), (th, 0.035, 0.8), (nrm(swish(r, 0.25)), 0.02, 0.35), (keys, 0.03, 0.08)])
    export('jump_land', rev(x, 'room', wet=0.1)[:int(0.6 * SR)], pk_db=-4, fo=0.1)
    begin('roll'); r = rs(144)
    layers = [(nrm(swish(r, 0.3)), 0.0, 0.8), (nrm(swish(r, 0.35, 250, 2400)), 0.22, 1.0), (nrm(swish(r, 0.3)), 0.5, 0.7)]
    for tt, g in ((0.05, 0.6), (0.3, 1.0), (0.48, 0.7), (0.7, 0.5)):
        layers.append((tone(expsweep(110, 50, 0.1), 0.1) * dec(0.1 * SR, 0.08, 0.004), tt, g))
        layers.append((lp(nrm(pitch(trim(og('steps/mud02.ogg'), 0.05), -6)), 2500), tt, 0.4 * g))
    layers.append((hp(nrm(og('woodmetal/keys_05.ogg')), 2000)[:int(0.5 * SR)], 0.2, 0.06))
    export('roll', rev(mix(layers), 'room', wet=0.1)[:int(0.95 * SR)], pk_db=-6, fo=0.12, tight=False)
    for i in (1, 2):
        begin('hurt_thud_%d' % i); r = rs(145 + i)
        h = lp(nrm(og('cc0sfx1/hit_0%d.ogg' % (i * 2 - 1))), 700)[:int(0.3 * SR)]
        th = tone(expsweep(105 - 10 * i, 42, 0.2), 0.2) * dec(0.2 * SR, 0.16, 0.003)
        bdm = lp(nrm(O.bd.render(48, 110, 0.4, key=48, tone=False).mean(axis=1).astype(np.float64)), 300)[:int(0.35 * SR)]
        x = mix([(h, 0, 0.6), (th, 0, 1.0), (bdm * dec(len(bdm), 0.2), 0, 0.7), (nrm(swish(r, 0.2, 250, 1800)), 0.01, 0.3)])
        export('hurt_thud_%d' % i, sat(nrm(x), 1.5)[:int(0.45 * SR)], pk_db=-3, fo=0.1, variant_of='hurt_thud')

    begin('heartbeat_loop'); r = rs(150); L = 1.44; n = int(L * SR)       # two beats, ~83 bpm, slightly uneven
    def beat(a, f):
        lub = tone(expsweep(f, f * 0.55, 0.11), 0.11) * dec(0.11 * SR, 0.09, 0.006)
        dub = tone(expsweep(f * 1.25, f * 0.7, 0.08), 0.08) * dec(0.08 * SR, 0.06, 0.005)
        sk = lp(nrm(O.bd.render(48, 60, 0.3, key=48, tone=False).mean(axis=1).astype(np.float64)), 180)[:int(0.25 * SR)]
        return mix([(lub, 0, a), (dub, 0.21, a * 0.75), (sk * dec(len(sk), 0.15), 0, 0.5 * a), (sk * dec(len(sk), 0.12), 0.21, 0.35 * a)])
    x = mix([(beat(1.0, 62), 0.02, 1.0), (beat(0.92, 60), 0.02 + 0.73, 1.0)], L, wrap=True)
    x = nrm(x) + 0.9 * nrm(circ(bp, sat(nrm(x) * 5, 3), 150, 700))   # harmonics so phone speakers carry it
    export('heartbeat_loop', circ(lp, x, 1500), pk_db=-6, loop=True)

    begin('breath_low_stamina_loop'); r = rs(151); L = 3.2; n = int(L * SR)   # respirator: valve click, filtered air
    x = np.zeros(n)
    def air(d, f1, f2, q):
        m = int(d * SR)
        a = svf(noise(m, 'pink', r), np.linspace(f1, f2, 64), q=q) + 0.5 * svf(noise(m, 'white', r), np.linspace(f1 * 2.6, f2 * 2.4, 64), q=q * 1.5)
        return a * hump(m, 0.35, 0.8)
    inh = air(1.15, 700, 1300, 2.2); exh = air(1.45, 1100, 520, 1.6)
    click = hp(nrm(og('cc0sfx1/switch_02.ogg')), 1500)[:int(0.03 * SR)]
    x = mix([(nrm(inh), 0.05, 0.8), (nrm(exh), 1.4, 1.0), (click, 0.04, 0.1), (pitch(click, -4), 1.36, 0.14)], L, wrap=True)
    x = circ(lambda v: peak(peak(v, 950, 3.0, 7.0), 2400, 4.0, 4.0), x)       # mask-canister resonances
    x = circ(lambda v: lp(hp(v, 250), 4200), x)
    x = x + 0.2 * cconv(x, ir('room')[:int(0.25 * SR)])
    export('breath_low_stamina_loop', x, pk_db=-12, loop=True)

    begin('bandage'); r = rs(152)
    n = int(0.45 * SR); gr = np.zeros(n)
    for i in np.sort((r.rand(160) * n).astype(int)):
        gr[i] += r.randn()
    rip = svf(gr, np.linspace(1500, 4200, 64), q=1.2) * hump(n, 0.5, 0.7) + 0.4 * bp(noise(n, 'white', r), 2000, 7000) * hump(n, 0.5)
    pa = [nrm(og('cc0sfx1/paper_0%d.ogg' % k)) for k in (1, 2, 4)]
    x = mix([(nrm(swish(r, 0.3)), 0, 0.5), (pa[0], 0.05, 0.3), (nrm(rip), 0.4, 0.9), (nrm(swish(r, 0.35)), 0.9, 0.6), (pa[1], 0.95, 0.35), (nrm(swish(r, 0.25)), 1.25, 0.4), (pa[2], 1.3, 0.25)])
    export('bandage', rev(x, 'room', wet=0.06)[:int(1.8 * SR)], pk_db=-8, fo=0.15)

    def zipper(r, d=0.5, up=True):
        n = int(d * SR); rate = np.linspace(90, 260, n) if up else np.linspace(240, 100, n)
        ph = np.cumsum(rate) / SR; ticks = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * (0.6 + 0.4 * r.rand(n))
        z = svf(ticks, np.linspace(2200, 5200, 64) if up else np.linspace(5000, 2400, 64), q=4.0)
        return (z + 0.15 * bp(noise(n, 'white', r), 2500, 8000) * 0.05) * hump(n, 0.15, 0.6)
    begin('medkit'); r = rs(153)
    latch = nrm(og('cc0sfx1/key_open_01.ogg')); lid = nrm(og('woodmetal/misc_04.ogg'))[:int(0.3 * SR)]
    x = mix([(nrm(zipper(r, 0.4)), 0, 0.7), (latch, 0.45, 0.5), (lid * hump(len(lid), 0.1), 0.6, 0.3), (nrm(swish(r, 0.3)), 0.7, 0.4), (nrm(og('cc0sfx1/paper_03.ogg')), 0.95, 0.5), (pitch(latch, -3), 1.25, 0.35)])
    export('medkit', rev(x, 'room', wet=0.08)[:int(1.7 * SR)], pk_db=-7, fo=0.15)
    begin('eat'); r = rs(154)
    layers = [(nrm(og('cc0sfx1/paper_02.ogg')), 0, 0.6), (nrm(og('cc0sfx1/paper_04.ogg')), 0.35, 0.4)]
    for k, tt in enumerate((0.75, 1.1, 1.42)):               # dry ration crunches: grain clusters
        m = int(0.13 * SR); g = np.zeros(m)
        for i in (r.rand(45) ** 1.5 * m * 0.8).astype(int):
            g[i] += r.randn()
        c = lp(bp(g, 500, 4500), 3800) * dec(m, 0.1) + 0.5 * lp(nrm(pitch(og('woodmetal/wood_cracking_0%d.ogg' % (2 + k)), 5))[:m], 3000) * 0.5
        layers.append((nrm(c), tt, 0.55 - 0.08 * k))
    export('eat', lp(rev(mix(layers), 'room', wet=0.05), 5000)[:int(1.7 * SR)], pk_db=-9, fo=0.15)
    begin('drink'); r = rs(155)
    layers = [(hp(nrm(og('woodmetal/metal_open_01.ogg')), 800)[:int(0.2 * SR)], 0, 0.25)]
    slosh = nrm(og('water/splash_03.ogg'))[:int(0.4 * SR)]
    layers.append((lp(slosh, 3000) * hump(len(slosh), 0.3), 0.2, 0.3))
    for k, tt in enumerate((0.55, 0.85, 1.14, 1.42)):         # glugs: real bubbles/plops, pitched low
        b = og(['water/bubble_01.ogg', 'cc0sfx1/plop_01.ogg', 'water/bubble_02.ogg', 'cc0sfx1/plop_02.ogg'][k])
        layers.append((lp(nrm(pitch(b, -7 - k)), 1800)[:int(0.25 * SR)], tt, 0.8 - 0.1 * k))
    export('drink', rev(mix(layers), 'room', wet=0.05)[:int(1.9 * SR)], pk_db=-9, fo=0.15)
    return swish, zipper


# =================================================================== LOOT / UI
def ui_group():
    r0 = rs(200)
    def swish(r, d, lo=350, hi=3200):
        n = int(d * SR)
        return svf(noise(n, 'pink', r), np.interp(np.arange(n), [0, n / 2, n], [lo * 2, hi, lo * 3]), q=0.9) * hump(n, 0.4, 1.3)
    def inst(I, p, vel=90, d=0.6, **kw):
        return I.render(n2m(p), vel, d, tone=False, **kw).mean(axis=1).astype(np.float64)
    begin('loot_open_crate')
    x = mix([(nrm(og('woodmetal/wood_squeak_01.ogg')), 0, 0.5), (nrm(og('cc0sfx1/wooded_box_open.ogg')), 0.12, 1.0), (nrm(pitch(og('woodmetal/wood_hit_03.ogg'), -4)), 0.5, 0.35)])
    export('loot_open_crate', rev(x, 'room', wet=0.12)[:int(1.1 * SR)], pk_db=-5, fo=0.15)
    begin('loot_open_metal')
    x = mix([(nrm(og('woodmetal/lock_open_01.ogg')), 0, 0.6), (nrm(og('woodmetal/metal_open_01.ogg')), 0.18, 1.0), (nrm(pitch(og('woodmetal/metal_sheet_02.ogg'), -3))[:int(0.5 * SR)], 0.3, 0.3)])
    export('loot_open_metal', rev(x, 'room', wet=0.15)[:int(1.1 * SR)], pk_db=-5, fo=0.15)
    begin('loot_zipper'); r = rs(201)
    n = int(0.55 * SR); rate = np.linspace(80, 250, n); ph = np.cumsum(rate) / SR
    ticks = (np.diff(np.floor(ph), prepend=0) > 0).astype(float) * (0.6 + 0.4 * r.rand(n))
    gu = nrm(vs('guiro_short3'))                              # real guiro scrape gives the tooth texture
    z = svf(ticks, np.linspace(2000, 5000, 64), q=4.0) * hump(n, 0.15, 0.6)
    x = mix([(nrm(z), 0, 0.8), (hp(pitch(gu, 7), 1500) * hump(len(pitch(gu, 7)), 0.3), 0.05, 0.4), (nrm(swish(r, 0.3)), 0.1, 0.25)])
    export('loot_zipper', x[:int(0.6 * SR)], pk_db=-8, fo=0.06)
    begin('loot_search_loop'); r = rs(202); L = 3.0
    layers = []
    bank = ['cc0sfx1/paper_01.ogg', 'cc0sfx1/paper_02.ogg', 'cc0sfx1/paper_03.ogg', 'cc0sfx1/paper_04.ogg', 'woodmetal/wood_misc_03.ogg',
            'woodmetal/tools_04.ogg', 'woodmetal/misc_07.ogg', 'woodmetal/keys_04.ogg', 'woodmetal/wood_misc_06.ogg']
    for k in range(14):
        s = nrm(og(bank[r.randint(len(bank))]))[:int(0.45 * SR)]
        s = lp(pitch(s, r.uniform(-5, 2)), 5000); s = s * hump(len(s), 0.2, 0.7)
        layers.append((s, r.rand() * L, 0.25 + 0.35 * r.rand()))
    for k in range(6):
        layers.append((nrm(swish(r, 0.25 + 0.2 * r.rand())), r.rand() * L, 0.35))
    export('loot_search_loop', mix(layers, L, wrap=True), pk_db=-9, loop=True)
    begin('item_pickup'); r = rs(203)
    x = mix([(nrm(swish(r, 0.14)), 0, 0.6), (hp(nrm(og('woodmetal/tools_02.ogg')), 500)[:int(0.15 * SR)], 0.05, 0.5), (inst(O.harp, 'D5', 60, 0.3), 0.06, 0.25)])
    export('item_pickup', x[:int(0.4 * SR)], pk_db=-9, fo=0.1, tight=False)
    begin('item_drop'); r = rs(204)
    x = mix([(nrm(pitch(og('woodmetal/wood_hit_05.ogg'), -6))[:int(0.25 * SR)], 0, 0.8), (tone(expsweep(130, 60, 0.07), 0.07) * dec(0.07 * SR, 0.06), 0, 0.6), (nrm(swish(r, 0.12)), 0.02, 0.3)])
    export('item_drop', rev(x, 'room', wet=0.1)[:int(0.4 * SR)], pk_db=-8, fo=0.08)
    begin('item_equip'); r = rs(205)
    x = mix([(nrm(swish(r, 0.18)), 0, 0.5), (nrm(og('cc0sfx1/key_open_02.ogg')), 0.1, 0.5), (nrm(pitch(og('woodmetal/metal_close_01.ogg'), 3))[:int(0.2 * SR)], 0.22, 0.6), (hp(nrm(og('woodmetal/keys_06.ogg')), 1500)[:int(0.25 * SR)], 0.05, 0.1)])
    export('item_equip', rev(x, 'room', wet=0.08)[:int(0.55 * SR)], pk_db=-7, fo=0.08, tight=False)
    begin('item_rare')                                       # soft bell/glass tone: real glockenspiel, chimes and harp
    x = mix([(inst(O.glock, 'D6', 70, 1.2), 0, 0.6), (inst(O.glock, 'A6', 60, 1.2), 0.09, 0.5), (inst(O.harp, 'D5', 70, 1.5), 0, 0.5),
             (inst(O.harp, 'A5', 64, 1.5), 0.09, 0.4), (inst(O.chimes, 'D5', 50, 1.5), 0.0, 0.25), (inst(O.glock, 'E7', 46, 1.0), 0.2, 0.25)])
    export('item_rare', rev(nrm(x), 'hall', wet=0.5)[:int(2.2 * SR)], pk_db=-6, fo=0.8)

    # UI: muted real instruments instead of synthetic bleeps
    click = lambda: hp(nrm(og('cc0sfx1/switch_01.ogg')), 900)[:int(0.05 * SR)]
    wood = lambda p=0: nrm(pitch(vs('claves_mp'), p))[:int(0.12 * SR)]
    begin('ui_click')
    x = mix([(click(), 0, 0.5), (wood(-5) * dec(len(wood(-5)), 0.05), 0, 0.5), (inst(O.harp, 'D5', 60, 0.12, release=0.1), 0, 0.3)])
    export('ui_click', x[:int(0.14 * SR)], pk_db=-10, fo=0.04)
    begin('ui_back')
    x = mix([(click(), 0, 0.4), (wood(-10) * dec(len(wood(-10)), 0.06), 0, 0.5), (inst(O.harp, 'A4', 60, 0.12, release=0.1), 0, 0.3), (inst(O.harp, 'D4', 56, 0.15, release=0.12), 0.07, 0.3)])
    export('ui_back', x[:int(0.28 * SR)], pk_db=-10, fo=0.06)
    begin('ui_tab')
    x = mix([(pitch(click(), 3), 0, 0.4), (lp(nrm(og('cc0sfx1/paper_01.ogg')), 5000)[:int(0.12 * SR)], 0, 0.4), (wood(-2) * dec(len(wood(-2)), 0.03), 0.01, 0.25)])
    export('ui_tab', x[:int(0.16 * SR)], pk_db=-11, fo=0.04)
    begin('ui_error')
    p = lambda n_: lp(inst(O.piano, n_, 80, 0.14, release=0.08), 1400)
    x = mix([(p('Eb2'), 0, 0.7), (p('E2'), 0, 0.7), (p('Eb2'), 0.16, 0.6), (p('E2'), 0.16, 0.6), (wood(-12) * dec(len(wood(-12)), 0.05), 0, 0.3), (wood(-12) * dec(len(wood(-12)), 0.05), 0.16, 0.25)])
    export('ui_error', x[:int(0.42 * SR)], pk_db=-8, fo=0.06)
    begin('ui_confirm')
    x = mix([(click(), 0, 0.3), (inst(O.harp, 'D5', 70, 0.4), 0, 0.6), (inst(O.harp, 'A5', 74, 0.5), 0.08, 0.6), (inst(O.glock, 'A6', 40, 0.4), 0.08, 0.12)])
    export('ui_confirm', rev(nrm(x), 'room', wet=0.15)[:int(0.6 * SR)], pk_db=-9, fo=0.2)
    begin('ui_type')
    k = hp(nrm(og('cc0sfx1/key_open_02.ogg')), 1200)[:int(0.035 * SR)]
    x = mix([(k * dec(len(k), 0.02), 0, 0.7), (wood(2)[:int(0.03 * SR)] * dec(int(0.03 * SR), 0.012), 0, 0.4)])
    export('ui_type', x[:int(0.045 * SR)], pk_db=-12, fo=0.01)
    begin('objective_update')
    pad_ = sum(O.violas.render(n2m(p), 60, 0.7, attack=0.25, release=0.5, tone=False).mean(axis=1) for p in ('D4', 'A4')).astype(np.float64)
    x = mix([(inst(O.harp, 'D5', 78, 0.6), 0, 0.6), (inst(O.harp, 'A5', 82, 0.8), 0.16, 0.6), (inst(O.glock, 'D6', 52, 0.5), 0.16, 0.2), (inst(O.piano, 'D4', 60, 0.8), 0, 0.3), (nrm(pad_), 0, 0.25)])
    export('objective_update', rev(nrm(x), 'hall', wet=0.35)[:int(1.6 * SR)], pk_db=-7, fo=0.6)
    begin('geiger_tick'); r = rs(210)
    imp = np.zeros(int(0.02 * SR)); imp[0] = 1.0
    t_ = signal.lfilter(*signal.iirpeak(2600 / (SR / 2), 3.0), imp) * 8 + hp(noise(len(imp), 'white', r), 2500) * dec(len(imp), 0.002) * 0.6
    wb = hp(nrm(vs('claves_pp1')), 1500)[:len(imp)]
    export('geiger_tick', mix([(nrm(t_), 0, 0.8), (wb, 0, 0.4)]), pk_db=-9, fo=0.006)
    begin('detected_sting'); r = rs(211)                       # dissonant stab from real string sections
    S = Score('sfx', 60, 2, seed=211); S.user = 'sfx/detected_sting'
    S.track('v', O.vln1_st, gain=0, send=0.5, human=(0.004, 3)); S.track('c', O.celli_st, gain=0, send=0.5, human=(0.004, 3))
    S.track('b', O.basses_st, gain=0, send=0.4, human=(0.004, 3)); S.track('tr', O.violas_tr, gain=-4, send=0.6, attack=0.02, release=0.9)
    S.track('vs', O.vln1, gain=-8, send=0.6, attack=0.03, release=0.8)
    for p in ('D5', 'Eb5', 'A5', 'Bb5', 'E6'):
        S.note('v', 0, p, 0.4, 124)
    for p in ('D3', 'Eb3', 'A3'):
        S.note('c', 0, p, 0.4, 124)
    S.note('b', 0, 'D2', 0.4, 124)
    for p in ('D4', 'Eb4', 'A4', 'Bb4'):
        S.note('tr', 0.02, p, 0.9, 100)
    for p in ('Eb6', 'E6'):
        S.note('vs', 0.02, p, 0.8, 90, bend=np.linspace(0, -0.7, 30))
    sampler._CUR_USER[0] = 'sfx/detected_sting'
    y = S.render(make_ir(**HALL), loop=False, wet=0.9, tail=0.2).mean(axis=1)
    export('detected_sting', y[:int(2.0 * SR)], pk_db=-1.5, fo=0.7)
    begin('radio_static_loop'); r = rs(212); L = 3.0; n = int(L * SR); t = np.arange(n) / SR
    st = pnoise(n, 450, 3600, r) * penv(n, r, 0.55, 1.0, cycles=(1, 3, 7, 13))
    cr = np.zeros(n)
    for i in r.randint(0, n, 60):
        cr[i] += r.randn() * 3
    cr = np.fft.irfft(np.fft.rfft(cr) * (np.fft.rfftfreq(n, 1 / SR) > 800) * (np.fft.rfftfreq(n, 1 / SR) < 4000), n)
    wh = np.sin(2 * np.pi * (1000 * t + 60 * np.sin(2 * np.pi * t / L) * L / (2 * np.pi))) * penv(n, r, 0.0, 1.0, cycles=(1, 2)) ** 3
    export('radio_static_loop', st + 0.5 * cr + 0.06 * wh, pk_db=-10, loop=True)
    begin('radio_blip'); r = rs(213)
    sq = bp(noise(int(0.07 * SR), 'white', r), 500, 3500) * hump(0.07 * SR, 0.1, 0.5)
    bl = (tone(1180, 0.09) + 0.3 * tone(2360, 0.09)) * hump(0.09 * SR, 0.1, 0.4)
    x = mix([(sq, 0, 0.5), (bp(bl, 500, 3500), 0.075, 0.5), (sq[:int(0.03 * SR)], 0.17, 0.4), (hp(nrm(og('cc0sfx1/switch_01.ogg')), 1000)[:int(0.03 * SR)], 0, 0.3)])
    export('radio_blip', x, pk_db=-10, fo=0.02)


# =================================================================== WORLD
def world_group():
    def st2(a, b):
        return np.stack([a, b], 1)

    def wind(L, seed, bands, cyc=(1, 2, 3, 5, 8)):
        r = rs(seed); n = int(L * SR)
        out = np.zeros((n, 2))
        for lo, hi, g in bands:
            e = penv(n, r, 0.15, 1.0, cycles=cyc, power=1.6)
            for c in range(2):
                out[:, c] += g * pnoise(n, lo, hi, r) * (e * (0.85 + 0.15 * penv(n, r, 0, 1, cycles=(4, 9, 15))))
        return out

    def place(L, items, wrap=True):
        """items: (mono, t, gain, pan) -> stereo loop buffer."""
        n = int(L * SR); out = np.zeros((n, 2))
        for x, t, g, p in items:
            idx = (int(t * SR) + np.arange(len(x))) % n
            np.add.at(out[:, 0], idx, x * g * min(1, 1 - p)); np.add.at(out[:, 1], idx, x * g * min(1, 1 + p))
        return out

    def crev(x, kind, wet):
        return x + wet * np.stack([cconv(x[:, 0], ir(kind)), cconv(x[:, 1], np.roll(ir(kind), 37))], 1)

    begin('amb_wind_loop')
    w = wind(30.0, 300, [(120, 500, 1.0), (400, 1200, 0.55), (1000, 2600, 0.22), (2500, 6000, 0.07)])
    export('amb_wind_loop', w, rms_db=-22, pk_db=-3, loop=True, stereo=True, q=5, pad=0.3)

    begin('amb_city_dead_loop'); r = rs(301); L = 30.0
    w = wind(L, 302, [(80, 350, 1.0), (300, 900, 0.5), (900, 2200, 0.15), (2200, 5000, 0.04)])
    items = []
    for k, (src, t, sem, g, pan) in enumerate([('gongscrape_mf', 3.0, -19, 0.5, -0.5), ('susCymb1-bow-1', 9.5, -17, 0.35, 0.4), ('chaingrindLoop', 15.0, -14, 0.3, 0.6),
                                                ('bassdrum_rub3_v1', 20.5, -7, 0.5, -0.3), ('susCymb1-scrape1_v1', 25.0, -15, 0.3, 0.2), ('metal_hit7', 12.3, -15, 0.2, -0.6), ('metal_hit10', 27.5, -18, 0.15, 0.5)]):
        s = pitch(vs(src), sem)[:int(4.5 * SR)]; s = lp(nrm(s) * hump(len(s), 0.4), 1500)
        items.append((s, t, g, pan))
    for t in (6.0, 18.0, 23.5):                              # far rumbles
        m = int(4.0 * SR); rb = lp(noise(m, 'brown', r), 140) * hump(m, 0.3, 1.5)
        items.append((nrm(rb), t, 0.6, 0.0))
    for t in (4.4, 14.2, 21.8, 28.6):                        # loose debris ticking
        st = lp(nrm(pitch(og('cc0sfx2/sfx100v2_stones_0%d.ogg' % (1 + r.randint(0, 3))), -5)), 3000)
        items.append((st, t, 0.08, r.uniform(-0.7, 0.7)))
    ev = crev(place(L, items), 'vast', 0.9)
    x = w / np.sqrt((w ** 2).mean()) + 0.55 * ev / np.sqrt((ev ** 2).mean())
    export('amb_city_dead_loop', x, rms_db=-23, pk_db=-3, loop=True, stereo=True, q=5, pad=0.3)

    begin('amb_rain_loop'); L = 20.0
    ra = og('rain/1.mp3', stereo=True)
    x = loopify(ra[int(1.0 * SR):], L, 2.0)
    r = rs(303); n = int(L * SR)
    x = x / np.sqrt((x ** 2).mean()) + 0.25 * st2(pnoise(n, 2500, 9000, r), pnoise(n, 2500, 9000, r)) * penv(n, r, 0.7, 1.0)[:, None] + 0.2 * st2(pnoise(n, 150, 600, r), pnoise(n, 150, 600, r))
    export('amb_rain_loop', x, rms_db=-22, pk_db=-3, loop=True, stereo=True, q=5, pad=0.3)

    begin('amb_harbour_loop'); r = rs(304); L = 30.0; n = int(L * SR)
    wa = og('cc0sfx2/sfx100v2_loop_water_03.ogg', stereo=True); wb = og('water/loop_water_02.ogg', stereo=True)
    def tile(s, L):
        k = int(1.0 * SR); out = s[:len(s) - k].copy()
        f = np.linspace(0, 1, k)[:, None]
        out[:k] = s[:k] * f + s[len(s) - k:] * (1 - f)        # make periodic
        return np.resize(out, (int(L * SR), 2)) if False else np.concatenate([out] * int(np.ceil(L * SR / len(out))))
    a = tile(wa, L + 3); b = tile(wb, L + 3)
    lap = loopify(a, L, 2.0) / np.sqrt((a ** 2).mean()) * (0.5 + 0.5 * penv(n, r, 0, 1, cycles=(5, 7, 11)))[:, None] + 0.6 * loopify(b[int(1.3 * SR):], L, 2.0) / np.sqrt((b ** 2).mean())
    w = wind(L, 305, [(150, 600, 1.0), (500, 1500, 0.4), (1500, 4000, 0.08)])
    items = []
    for k, (src, t, sem, g, pan) in enumerate([('woodmetal/wood_squeak_01.ogg', 4.0, -12, 0.5, -0.4), ('woodmetal/wood_squeak_02.ogg', 11.5, -15, 0.5, 0.5), ('woodmetal/wood_cracking_02.ogg', 17.0, -12, 0.3, 0.2),
                                                ('woodmetal/wood_squeak_01.ogg', 22.5, -17, 0.45, -0.2), ('woodmetal/metal_sheet_03.ogg', 26.5, -14, 0.2, 0.6), ('cc0sfx1/door_01.ogg', 8.0, -14, 0.5, 0.3)]):
        s = pitch(og(src), sem)[:int(4 * SR)]; s = lp(nrm(s) * hump(len(s), 0.3, 0.6), 2200)
        items.append((s, t, g, pan))
    bell = O.chimes.render(n2m('E4'), 50, 3.0, tone=False).mean(axis=1).astype(np.float64)
    items.append((lp(nrm(bell), 2500), 14.0, 0.12, -0.7)); items.append((lp(nrm(bell), 2500), 15.6, 0.07, -0.7))
    for t in (2.0, 9.0, 19.0, 24.0):                          # slow hull knocks
        kn = lp(nrm(pitch(og('woodmetal/wood_hit_0%d.ogg' % (1 + r.randint(0, 8))), -12)), 500)
        items.append((kn, t + r.rand(), 0.35, r.uniform(-0.5, 0.5)))
    ev = crev(place(L, items), 'hall', 0.5)
    x = lap / np.sqrt((lap ** 2).mean()) + 0.45 * w / np.sqrt((w ** 2).mean()) + 0.6 * ev / np.sqrt((ev ** 2).mean())
    export('amb_harbour_loop', x, rms_db=-23, pk_db=-3, loop=True, stereo=True, q=5, pad=0.3)

    begin('amb_interior_loop'); r = rs(306); L = 20.0; n = int(L * SR); t = np.arange(n) / SR
    x = st2(pnoise(n, 40, 320, r, slope=-0.5), pnoise(n, 40, 320, r, slope=-0.5)) * penv(n, r, 0.7, 1.0)[:, None]
    x += 0.12 * st2(pnoise(n, 300, 1500, r), pnoise(n, 300, 1500, r))
    hum = 0.08 * (np.sin(2 * np.pi * 100 * t) + 0.4 * np.sin(2 * np.pi * 200 * t) + 0.15 * np.sin(2 * np.pi * 300 * t)) * (0.8 + 0.2 * np.sin(2 * np.pi * t / L * 3))
    x += hum[:, None]
    items = [(lp(nrm(pitch(og('woodmetal/wood_cracking_03.ogg'), -9)), 1200)[:SR], 6.3, 0.25, -0.4), (lp(nrm(pitch(og('woodmetal/wood_squeak_02.ogg'), -10)), 900)[:2 * SR], 14.1, 0.2, 0.5),
             (lp(nrm(pitch(vs('metal_hit4'), -17)), 600)[:2 * SR], 17.5, 0.12, 0.1)]
    wo = wind(L, 307, [(100, 400, 1.0)])                       # wind heard through walls
    x = x + crev(place(L, items), 'room', 0.6) * 0.3 + 0.35 * circ(lp, wo, 350) / np.sqrt((wo ** 2).mean())
    export('amb_interior_loop', x, rms_db=-27, pk_db=-6, loop=True, stereo=True, q=5, pad=0.3)

    begin('amb_shelter_loop'); r = rs(308); L = 30.0; n = int(L * SR); t = np.arange(n) / SR
    x = st2(pnoise(n, 50, 260, r, slope=-0.5), pnoise(n, 50, 260, r, slope=-0.5)) * 0.9
    vent = st2(pnoise(n, 250, 900, r), pnoise(n, 250, 900, r)) * (0.25 * (0.7 + 0.3 * np.sin(2 * np.pi * 11.3 * t) * 0.3))[:, None]
    hum = 0.1 * (np.sin(2 * np.pi * 50 * t) * 0.3 + np.sin(2 * np.pi * 100 * t) + 0.5 * np.sin(2 * np.pi * 150 * t) + 0.25 * np.sin(2 * np.pi * 250 * t)) * (0.85 + 0.15 * np.sin(2 * np.pi * 2 * t / L))
    # murmur-like air: band noise with slow syllabic amplitude and wandering formant - no voices
    mur = np.zeros((n, 2))
    for c in range(2):
        e = penv(n, r, 0, 1, cycles=(23, 37, 51, 64, 78), power=2.5) * penv(n, r, 0.2, 1, cycles=(1, 2, 3))
        mur[:, c] = (pnoise(n, 180, 420, r) + 0.6 * pnoise(n, 600, 1100, r) * penv(n, r, 0.2, 1, cycles=(17, 29, 41))) * e
    items = []
    for k in range(13):                                       # drips into standing water, each with its own pitch/position
        d = og(['water/bubble_01.ogg', 'water/bubble_03.ogg', 'cc0sfx1/plop_01.ogg', 'cc0sfx1/plop_02.ogg', 'water/bubble_02.ogg'][r.randint(5)])
        d = nrm(pitch(d, r.uniform(2, 12)))[:int(0.25 * SR)]
        items.append((d * dec(len(d), 0.15, 0.001), r.rand() * L, 0.25 + 0.5 * r.rand(), r.uniform(-0.8, 0.8)))
    items.append((lp(nrm(pitch(vs('metal_hit9'), -14)), 900)[:3 * SR], 19.0, 0.15, 0.4))      # a far pipe knock
    items.append((lp(nrm(pitch(og('woodmetal/metal_sheet_05.ogg'), -15)), 700)[:3 * SR], 7.5, 0.12, -0.5))
    ev = crev(place(L, items), 'tunnel', 1.1)
    x = x / np.sqrt((x ** 2).mean()) + vent / np.sqrt((x ** 2).mean()) * 0 + 0.3 * vent / np.sqrt((vent ** 2).mean()) + hum[:, None] * 3 + 0.3 * crev(mur, 'tunnel', 1.0) / np.sqrt((mur ** 2).mean()) + 0.5 * ev / np.sqrt((ev ** 2).mean())
    export('amb_shelter_loop', x, rms_db=-25, pk_db=-4, loop=True, stereo=True, q=5, pad=0.3)

    begin('fire_loop'); r = rs(310); L = 6.0; n = int(L * SR)
    roar = pnoise(n, 60, 500, r, slope=-0.4) * penv(n, r, 0.6, 1.0, cycles=(3, 7, 11, 19)) + 0.3 * pnoise(n, 500, 2500, r) * penv(n, r, 0.3, 1.0, cycles=(5, 13, 29))
    layers = [(roar, 0, 1.0)]
    for k in range(70):                                       # crackles: sharp pops of varied size
        m = int(r.uniform(0.004, 0.03) * SR)
        p = bp(noise(m, 'white', r), r.uniform(600, 2500), r.uniform(4000, 9000)) * dec(m, r.uniform(0.003, 0.02), 0.0002)
        layers.append((p, r.rand() * L, r.rand() ** 2 * 6 + 0.5))
    for k in range(5):                                        # real wood cracking
        w_ = nrm(pitch(og('woodmetal/wood_cracking_0%d.ogg' % (2 + r.randint(0, 3))), r.uniform(0, 7)))[:int(0.2 * SR)]
        layers.append((hp(w_, 600), r.rand() * L, 1.8))
    export('fire_loop', mix(layers, L, wrap=True), rms_db=-22, pk_db=-3, loop=True, pad=0.2)

    for i in (1, 2):
        begin('thunder_%d' % i); r = rs(311 + i); D = 6.5 + i * 0.7; n = int(D * SR)
        real = og('cc0sfx2/sfx100v2_thunder_01.ogg'); real = pitch(real, [-2, -6][i - 1])
        e = np.zeros(n)
        for k in range(9 + 3 * i):
            c = int(r.rand() ** 1.6 * n * 0.6); w_ = int(r.uniform(0.15, 0.7) * SR)
            e[c:c + w_] += r.rand() * hump(w_, 0.2)[:len(e[c:c + w_])]
        e = lp(e, 6) * dec(n, D * 0.9, 0.01)
        rum = svf(noise(n, 'brown', r), expsweep(900 if i == 1 else 500, 70, D), q=0.7, mode='lp') * e
        layers = [(nrm(real), 0.05 if i == 1 else 0.3, 0.9), (nrm(rum), 0, 1.0)]
        if i == 1:                                            # close strike: tearing crack first
            ck = bp(noise(int(0.35 * SR), 'white', r), 300, 6000) * dec(0.35 * SR, 0.2, 0.0005) * (0.5 + 0.5 * r.rand(int(0.35 * SR)))
            layers.append((ck, 0, 0.9))
        y = rev(sat(nrm(mix(layers, D)), 1.5), 'street2.8', wet=0.6)[:int((D + 1.0) * SR)]
        export('thunder_%d' % i, y, pk_db=-1.5 if i == 1 else -5, fo=2.0, variant_of='thunder', tight=(i == 1))

    def hiss(n, r, sput=0.5):
        h = pnoise(n, 1800, 9000, r) + 0.5 * pnoise(n, 500, 1800, r)
        sp = 1 - sput * (lp((r.rand(n) > 0.9993).astype(float), 40) * 60).clip(0, 1)
        return h * sp * (0.85 + 0.15 * np.sin(2 * np.pi * 38 * np.arange(n) / SR))
    begin('flare_ignite'); r = rs(320); D = 1.1; n = int(D * SR)
    strike = bp(noise(int(0.09 * SR), 'white', r), 1500, 8000) * hump(0.09 * SR, 0.6, 0.5)
    gu = hp(nrm(vs('guiro_short2')), 1800)[:int(0.12 * SR)]
    wh = svf(noise(n, 'white', r), expsweep(600, 5500, D), q=1.2) * np.interp(np.arange(n), [0, 0.12 * SR, 0.3 * SR, n], [0, 1, 0.7, 0.55])
    pop = tone(expsweep(300, 90, 0.08), 0.08) * dec(0.08 * SR, 0.06)
    x = mix([(strike, 0, 0.5), (gu, 0, 0.4), (nrm(wh), 0.09, 0.8), (pop, 0.09, 0.6), (hiss(n, r) * np.linspace(0, 1, n) ** 0.5 * 0.2, 0.09, 1.0)], D)
    export('flare_ignite', x, pk_db=-4, fo=0.03)
    begin('flare_loop'); r = rs(321); L = 3.0; n = int(L * SR)
    x = hiss(n, r) * penv(n, r, 0.75, 1.0, cycles=(2, 5, 9)) + 0.25 * pnoise(n, 120, 500, r) * penv(n, r, 0.5, 1, cycles=(7, 13))
    export('flare_loop', x, pk_db=-8, loop=True)

    begin('hatch_open'); r = rs(322)
    x = mix([(nrm(og('woodmetal/lock_open_01.ogg')), 0, 0.6), (nrm(pitch(og('woodmetal/metal_open_01.ogg'), -7)), 0.25, 0.9),
             (lp(nrm(pitch(og('cc0sfx1/door_01.ogg'), -8)), 3000)[:int(1.1 * SR)], 0.4, 0.8), (nrm(pitch(vs('metal_hit8'), -12))[:int(1.2 * SR)], 1.35, 0.8),
             (tone(expsweep(90, 40, 0.2), 0.2) * dec(0.2 * SR, 0.15), 1.35, 0.7)])
    export('hatch_open', rev(nrm(x), 'tunnel', wet=0.35)[:int(2.6 * SR)], pk_db=-3, fo=0.5)
    begin('door_creak')
    d = og('cc0sfx1/door_01.ogg'); d2 = pitch(og('cc0sfx1/door_02.ogg'), -3)
    x = mix([(nrm(pitch(d, -2)), 0, 1.0), (nrm(d2) * 0.4, 0.4, 1.0)])
    export('door_creak', rev(x, 'room', wet=0.25)[:int(3.2 * SR)], pk_db=-6, fo=0.3)
    begin('glass_break')
    x = mix([(nrm(trim(vs('glass_break7'), 0.06)), 0, 1.0), (nrm(trim(vs('glass_break3'), 0.06)), 0.03, 0.6), (nrm(pitch(vs('glass_break5'), 3)), 0.25, 0.35), (nrm(og('cc0sfx1/glass_03.ogg')), 0.45, 0.3)])
    export('glass_break', rev(nrm(x), 'room', wet=0.15)[:int(1.6 * SR)], pk_db=-2, fo=0.3)
    for i in (1, 2):
        begin('metal_stress_%d' % i); r = rs(323 + i)
        a = pitch(seg(vs(['gongscrape_mf', 'susCymb1-scrape2_v1'][i - 1]), 0.3, 9.0), [-17, -21][i - 1])[:int(4.0 * SR)]
        b = pitch(vs(['bassdrum_rub2_v1', 'chaingrindLoop'][i - 1]), [-8, -15][i - 1])[:int(3.5 * SR)]
        c = pitch(vs(['susCymb1-bow-3', 'bassdrum_rub4_v1'][i - 1]), [-22, -10][i - 1])[:int(3.5 * SR)]
        x = mix([(nrm(a) * hump(len(a), 0.35), 0, 1.0), (nrm(b) * hump(len(b), 0.5), 0.6, 0.6), (nrm(c) * hump(len(c), 0.4), 1.2, 0.5),
                 (lp(nrm(pitch(vs('metal_hit%d' % (6 + i)), -19)), 800)[:2 * SR], 2.6, 0.4)])
        y = rev(lp(nrm(x), 1800), 'vast', wet=1.0)[:int(6.0 * SR)]
        export('metal_stress_%d' % i, y, pk_db=-6, fo=2.0, variant_of='metal_stress', tight=False)
    begin('ash_gust'); r = rs(330); D = 2.8; n = int(D * SR)
    g = svf(noise(n, 'pink', r), np.interp(np.arange(n), [0, n * 0.4, n], [300, 1400, 400]), q=0.8) * hump(n, 0.4, 1.4)
    grit = bp(noise(n, 'white', r), 3000, 9000) * hump(n, 0.45, 2.5) * (0.5 + 0.5 * r.rand(n)) * 0.15
    cab = hp(nrm(vs('maraca_shake')), 2500)[:n]; cab = np.pad(cab, (0, n - len(cab))) * hump(n, 0.45, 2.0) * 0.12   # real grit
    export('ash_gust', stereoize(nrm(g) + grit + cab, 0.3), pk_db=-8, fo=0.3, tight=False, stereo=True)


GROUPS = dict(tripod=tripod_group, drone=drone_group, weapons=weapons_group, foley=foley_group, ui=ui_group, world=world_group)

if __name__ == '__main__':
    names = sys.argv[1:] or ['all']
    if names == ['all']:
        names = list(GROUPS)
    for g in names:
        GROUPS[g]()
