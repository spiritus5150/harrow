"""HARROW offline sampler / score renderer.

Real-instrument sample playback in numpy: SF2 zones (Sonatina Symphonic Orchestra) and
note-named WAV sets (VSCO-2 CE).  Pitch by resampling (4-point Hermite), velocity layers,
round-robin, crossfade looping for long sustains, per-note envelopes, humanised timing,
stereo mixing and a convolution reverb with generated hall impulse responses.
"""
import os, re, glob, math
import numpy as np
import soundfile as sf
from scipy import signal
from sf2 import load_sf2

SR = 44100
ROOT = os.environ.get('HARROW_SAMPLES', '/tmp/claude-0/s/376282304167/scratchpad/audio')
SSO = os.path.join(ROOT, 'sso_sf2')
VSCO = os.path.join(ROOT, 'vsco')

NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
USED = {}   # track-name -> set of sample identifiers (for credits / QC)
_CUR_USER = ['?']


def n2m(s):
    """'D3' / 'Bb2' / 'C#4' -> midi (C4 = 60)."""
    if isinstance(s, (int, float)):
        return s
    if s.lstrip('-').replace('.', '', 1).isdigit():
        return float(s)
    m = re.match(r'^([A-Ga-g])([#b]*)(-?\d+)$', s)
    v = NOTE[m.group(1).upper()] + m.group(2).count('#') - m.group(2).count('b')
    return v + 12 * (int(m.group(3)) + 1)


def m2n(m):
    m = int(round(m))
    return ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'][m % 12] + str(m // 12 - 1)


def hermite(x, pos):
    """4-point Hermite interpolation of 1-D x at fractional positions pos."""
    i = np.floor(pos).astype(np.int64)
    f = (pos - i).astype(np.float32)
    n = len(x)
    xm = x[np.clip(i - 1, 0, n - 1)]; x0 = x[np.clip(i, 0, n - 1)]
    x1 = x[np.clip(i + 1, 0, n - 1)]; x2 = x[np.clip(i + 2, 0, n - 1)]
    c1 = 0.5 * (x1 - xm)
    c2 = xm - 2.5 * x0 + 2 * x1 - 0.5 * x2
    c3 = 0.5 * (x2 - xm) + 1.5 * (x0 - x1)
    return ((c3 * f + c2) * f + c1) * f + x0


def xfade_extend(x, need, loop=None, sr=SR):
    """Extend mono/stereo array x (n[,2]) to at least `need` samples by looping."""
    n = len(x)
    if need <= n:
        return x
    if loop is not None and loop[1] - loop[0] > 64:
        a, b = loop
        body = x[a:b]
        reps = int(math.ceil((need - b) / len(body))) + 1
        return np.concatenate([x[:b]] + [body] * reps)
    a = int(n * 0.30); b = int(n * 0.88)
    xf = int(min(0.6 * sr, (b - a) / 3))
    out = [x[:b - xf]]
    t = np.linspace(0, np.pi / 2, xf, dtype=np.float32)
    fi, fo = np.sin(t), np.cos(t)
    if x.ndim == 2:
        fi = fi[:, None]; fo = fo[:, None]
    seam = x[b - xf:b] * fo + x[a:a + xf] * fi
    seg = x[a + xf:b - xf]
    total = b - xf
    while total < need:
        out.append(seam); out.append(seg)
        total += len(seam) + len(seg)
    return np.concatenate(out)


class Inst:
    """A playable instrument: list of zones with mono float32 data."""

    def __init__(self, name, zones, attack=0.005, release=0.25, gain=1.0, oneshot=False):
        self.name = name; self.zones = zones; self.oneshot = oneshot
        self.attack = attack; self.release = release; self.gain = gain
        self.rr = {}

    def lo(self): return min(z['lokey'] for z in self.zones)
    def hi(self): return max(z['hikey'] for z in self.zones)

    def pick(self, note, vel, key=None):
        k = int(round(note)) if key is None else key
        zs = [z for z in self.zones if z['lokey'] <= k <= z['hikey'] and z['lovel'] <= vel <= z['hivel']]
        if not zs:   # nearest key fallback
            zs_all = [z for z in self.zones if z['lovel'] <= vel <= z['hivel']] or self.zones
            d = min(min(abs(k - z['lokey']), abs(k - z['hikey'])) for z in zs_all)
            zs = [z for z in zs_all if min(abs(k - z['lokey']), abs(k - z['hikey'])) == d]
        groups = sorted(set(z['group'] for z in zs))
        if len(groups) > 1:
            c = self.rr.get(k, np.random.randint(0, 8))
            self.rr[k] = c + 1
            g = groups[c % len(groups)]
            zs = [z for z in zs if z['group'] == g]
        return zs

    def render(self, note, vel, dur, attack=None, release=None, offset=0.0, bend=None, tone=True, key=None):
        """Return stereo float32 array for one note. dur in seconds (before release)."""
        attack = self.attack if attack is None else attack
        release = self.release if release is None else release
        n_out = int((dur + release) * SR) + 1
        out = np.zeros((n_out, 2), np.float32)
        for z in self.pick(note, vel, key):
            USED.setdefault(_CUR_USER[0], set()).add(z['id'])
            ratio = 2 ** ((note * 100 - z['root'] * 100 + z['tune']) / 1200.0) * z['sr'] / SR
            if bend is not None:   # bend: array of semitone offsets over the note (n_out)
                r = ratio * 2 ** (np.interp(np.arange(n_out), np.linspace(0, n_out, len(bend)), bend) / 12)
                pos = np.cumsum(r) - r[0] + offset * z['sr']
            else:
                pos = np.arange(n_out, dtype=np.float64) * ratio + offset * z['sr']
            need = int(pos[-1]) + 4
            one = self.oneshot or not z['sustain']
            src = z['data'] if one else xfade_extend(z['data'], need, z['loop'], z['sr'])
            y = hermite(src, np.minimum(pos, len(src) - 1)).astype(np.float32)
            if one:
                y[pos > len(src) - 2] = 0
            a = 10 ** (-z.get('atten', 0) / 20)
            p = z['pan']
            if z.get('stereo') is not None:   # second channel stored alongside
                src2 = z['stereo'] if one else xfade_extend(z['stereo'], need, z['loop'], z['sr'])
                y2 = hermite(src2, np.minimum(pos, len(src2) - 1)).astype(np.float32)
                if one:
                    y2[pos > len(src2) - 2] = 0
                out[:, 0] += y * a; out[:, 1] += y2 * a
            else:
                out[:, 0] += y * a * math.sqrt(0.5 * (1 - p))
                out[:, 1] += y * a * math.sqrt(0.5 * (1 + p))
        # envelope
        env = np.ones(n_out, np.float32)
        na = max(1, int(attack * SR))
        na = min(na, n_out)
        env[:na] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, na))
        nr = int(release * SR); s = n_out - nr
        if nr > 0 and s >= 0:
            env[s:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, nr))) ** 1.5
        g = (vel / 127.0) ** 1.5 * self.gain
        out *= (env * g)[:, None]
        if tone and vel < 100:   # softer notes are darker
            fc = 500 + (vel / 100.0) ** 2 * 11000
            b, a_ = signal.butter(1, fc / (SR / 2))
            out = signal.lfilter(b, a_, out, axis=0).astype(np.float32)
        return out


_cache = {}


def sso(fname, groups=None, name=None, **kw):
    """Load an SSO SF2 instrument. groups: list of instrument-group indices to include."""
    key = (fname, tuple(groups) if groups else None)
    if key not in _cache:
        pcm, insts = load_sf2(os.path.join(SSO, fname + '.sf2'))
        zones = []
        for gi, (gname, zs) in enumerate(insts):
            if groups and gi not in groups:
                continue
            for z in zs:
                d = pcm[z['start']:z['end']].astype(np.float32) / 32768.0
                zones.append(dict(lokey=z['lokey'], hikey=z['hikey'], lovel=z['lovel'], hivel=z['hivel'],
                                  root=z['root'], tune=z['tune'], pan=max(-1, min(1, z['pan'])), sr=z['sr'],
                                  loop=z['loop'], data=d, group=gi, atten=z['atten'] * 0.4, stereo=None,
                                  sustain=True, id='SSO:%s.sf2/%s' % (fname, z['sname'])))
        _cache[key] = zones
    return Inst(name or fname, _cache[key], **kw)


def vsco(subdir, pattern='*.wav', name=None, layers=True, octave=1, norm=True, **kw):
    """Load a VSCO-2 CE note-named sample folder as an instrument."""
    key = (subdir, pattern, octave)
    if key not in _cache:
        ent = []
        for p in sorted(glob.glob(os.path.join(VSCO, subdir, pattern))):
            b = os.path.basename(p)
            m = re.search(r'_([A-G]#?)(-?\d)(?:_|\.)', b)
            if not m:
                continue
            # VSCO file names are one octave below scientific pitch for most sets (octave=1 corrects)
            root = NOTE[m.group(1)[0]] + (1 if '#' in m.group(1) else 0) + 12 * (int(m.group(2)) + 1 + octave)
            mv = re.search(r'_v(\d)', b)
            mr = re.search(r'rr(\d)', b)
            ent.append((root, int(mv.group(1)) if mv else 1, int(mr.group(1)) if mr else 1, p))
        roots = sorted(set(e[0] for e in ent))
        zones = []
        for ri, r in enumerate(roots):
            lo = 0 if ri == 0 else (roots[ri - 1] + r) // 2 + 1
            hi = 127 if ri == len(roots) - 1 else (r + roots[ri + 1]) // 2
            lv = sorted(set(e[1] for e in ent if e[0] == r))
            for li, v in enumerate(lv):
                lovel = 0 if (li == 0 or not layers) else int(127 * li / len(lv)) + 1
                hivel = 127 if (li == len(lv) - 1 or not layers) else int(127 * (li + 1) / len(lv))
                for (_, _, rr, p) in [e for e in ent if e[0] == r and e[1] == v]:
                    d, sr = sf.read(p, dtype='float32', always_2d=True)
                    # trim leading silence
                    pk = np.abs(d).max() + 1e-9
                    st = int(np.argmax(np.abs(d).max(axis=1) > pk * 0.01))
                    st = max(0, st - 200)
                    d = d[st:]
                    if norm:   # VSCO layers are recorded at natural (very wide) dynamics: level them
                        mid = d[int(len(d) * 0.15):int(len(d) * 0.7)]
                        d = d * (0.09 * (0.6 + 0.4 * (li + 1) / len(lv)) / (np.sqrt((mid ** 2).mean()) + 1e-6))
                    zones.append(dict(lokey=lo, hikey=hi, lovel=lovel, hivel=hivel, root=r, tune=0, pan=0, sr=sr,
                                      loop=None, data=np.ascontiguousarray(d[:, 0]),
                                      stereo=np.ascontiguousarray(d[:, -1]), group=(rr if layers else v * 10 + rr),
                                      sustain=True, id='VSCO:' + os.path.relpath(p, VSCO)))
        _cache[key] = zones
    return Inst(name or subdir, _cache[key], **kw)


def rawkit(files, name='kit', base=60, **kw):
    """Unpitched VSCO recordings as a kit: file i is mapped to key base+i (root = key)."""
    zones = []
    for i, rel in enumerate(files):
        d, sr = sf.read(os.path.join(VSCO, rel), dtype='float32', always_2d=True)
        zones.append(dict(lokey=base + i, hikey=base + i, lovel=0, hivel=127, root=base + i, tune=0, pan=0, sr=sr,
                          loop=None, data=np.ascontiguousarray(d[:, 0]), stereo=np.ascontiguousarray(d[:, -1]),
                          group=0, sustain=False, id='VSCO:' + rel))
    return Inst(name, zones, **kw)


def wav(rel, mono=False):
    """Load a single raw VSCO wav (for SFX layers). Returns float32 (n,2) or (n,)."""
    d, sr = sf.read(os.path.join(VSCO, rel), dtype='float32', always_2d=True)
    USED.setdefault(_CUR_USER[0], set()).add('VSCO:' + rel)
    if sr != SR:
        d = signal.resample_poly(d, SR, sr, axis=0).astype(np.float32)
    if d.shape[1] == 1:
        d = np.repeat(d, 2, axis=1)
    return d.mean(axis=1) if mono else d[:, :2]


# ---------------------------------------------------------------- reverb

def make_ir(rt60=2.8, length=None, predelay=0.02, bright=6000, seed=1, early=True, damp=0.55):
    """Generate a stereo hall impulse response: band-wise decaying noise + early reflections."""
    rng = np.random.RandomState(seed)
    length = length or rt60 * 1.3
    n = int(length * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2), np.float32)
    bands = [(20, 250, 1.15), (250, 1000, 1.0), (1000, 3000, 0.8), (3000, bright, damp), (bright, 14000, damp * 0.5)]
    for lo, hi, k in bands:
        if hi <= lo:
            continue
        sos = signal.butter(2, [lo / (SR / 2), min(hi, SR / 2 - 100) / (SR / 2)], 'band', output='sos')
        for c in range(2):
            x = rng.randn(n).astype(np.float32)
            x = signal.sosfilt(sos, x)
            ir[:, c] += x * np.exp(-6.91 * t / (rt60 * k))
    # diffusion build-up
    ir *= (1 - np.exp(-t / 0.03))[:, None]
    if early:
        for i in range(14):
            d = int((0.007 + rng.rand() * 0.075) * SR)
            g = (0.7 ** (i * 0.4)) * rng.choice([-1, 1]) * 6
            ir[d, rng.randint(0, 2)] += g
    pd = int(predelay * SR)
    ir = np.concatenate([np.zeros((pd, 2), np.float32), ir])
    ir /= np.sqrt((ir ** 2).sum(axis=0)).max()
    return ir.astype(np.float32)


def convolve(x, ir):
    """Stereo convolution; returns len(x)+len(ir)-1."""
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c]) for c in range(2)], axis=1).astype(np.float32)


# ---------------------------------------------------------------- score

class Score:
    def __init__(self, name, bpm, beats, seed=0, tmap=None):
        self.name = name; self.bpm = bpm; self.beats = beats
        self.rng = np.random.RandomState(seed)
        self.tracks = {}; self.events = []; self.log = []; self.stems = {}
        self.tmap = tmap   # optional list of (beat, bpm) from beat 0

    def sec(self, beat):
        if not self.tmap:
            return beat * 60.0 / self.bpm
        t = 0.0; pts = self.tmap
        for i, (b0, bp) in enumerate(pts):
            b1 = pts[i + 1][0] if i + 1 < len(pts) else 1e9
            if beat <= b0:
                break
            t += (min(beat, b1) - b0) * 60.0 / bp
        return t

    @property
    def length(self):
        return self.sec(self.beats)

    def track(self, name, inst, gain=0.0, pan=0.0, send=0.3, human=(0.012, 6), lp=None, hp=None, width=1.0, **defaults):
        self.tracks[name] = dict(inst=inst, gain=10 ** (gain / 20), pan=pan, send=send, human=human,
                                 lp=lp, hp=hp, width=width, defaults=defaults)
        return name

    def note(self, track, beat, pitch, dur, vel=80, **kw):
        self.events.append((track, beat, n2m(pitch), dur, vel, kw))
        self.log.append((beat, track, m2n(n2m(pitch)), dur, vel))

    def chord(self, track, beat, pitches, dur, vel=80, **kw):
        for p in (pitches.split() if isinstance(pitches, str) else pitches):
            self.note(track, beat, p, dur, vel, **kw)

    def line(self, track, beat, text, vel=80, legato=0.0, arc=0, **kw):
        """text: 'D3:1 A3:2.5 r:1 F3:2@95' (pitch:beats[@vel]). legato = overlap in beats."""
        toks = text.split()
        tot = sum(float(t.split('@')[0].split(':')[1]) for t in toks); b0 = beat
        for tok in toks:
            f = (beat - b0) / max(tot, 1e-9)
            v = vel + arc * math.sin(math.pi / 2 * (f / 0.62 if f < 0.62 else 1 + (f - 0.62) / 0.38))
            if '@' in tok:
                tok, vv = tok.split('@'); v = int(vv)
            p, d = tok.split(':'); d = float(d)
            if p != 'r':
                self.note(track, beat, p, d + legato, v, **kw)
            beat += d
        return beat

    def render(self, ir, loop=True, wet=1.0, tail=None):
        """Mix all tracks. If loop: output exactly `length` seconds with tails wrapped around."""
        L = int(round(self.length * SR))
        tail = int((tail if tail is not None else len(ir) / SR + 3.0) * SR)
        dry = np.zeros((L + tail + SR * 12, 2), np.float32)
        snd = np.zeros_like(dry)
        for tname, tr in self.tracks.items():
            _CUR_USER[0] = getattr(self, 'user', None) or (self.name + '/' + tname)
            buf = np.zeros_like(dry)
            inst = tr['inst']
            for (tn, beat, pitch, dur, vel, kw) in self.events:
                if tn != tname:
                    continue
                k = dict(tr['defaults']); k.update(kw)
                jt, jv = tr['human']
                t0 = self.sec(beat) + self.rng.randn() * jt
                if loop:
                    t0 %= self.length
                t0 = max(0.0, t0)
                d = self.sec(beat + dur) - self.sec(beat)
                v = float(np.clip(vel + self.rng.randn() * jv, 8, 127))
                detune = k.pop('detune', 0.0)
                if k.pop('fixed', False):
                    k['key'] = int(pitch)
                y = inst.render(pitch + detune + self.rng.randn() * 0.04, v, d, **k)
                i0 = int(t0 * SR)
                y = y[:len(buf) - i0]
                buf[i0:i0 + len(y)] += y
            if tr['lp']:
                sos = signal.butter(2, tr['lp'] / (SR / 2), output='sos'); buf = signal.sosfilt(sos, buf, axis=0)
            if tr['hp']:
                sos = signal.butter(2, tr['hp'] / (SR / 2), 'high', output='sos'); buf = signal.sosfilt(sos, buf, axis=0)
            buf = buf.astype(np.float32)
            if tr['width'] != 1.0:
                m = buf.mean(axis=1, keepdims=True); buf = m + (buf - m) * tr['width']
            p = tr['pan']
            gl = min(1.0, 1 - p); gr = min(1.0, 1 + p)
            buf[:, 0] *= gl * tr['gain']; buf[:, 1] *= gr * tr['gain']
            self.stems[tname] = float(10 * np.log10((buf ** 2).mean() + 1e-12))
            dry += buf; snd += buf * tr['send']
        wetb = convolve(snd, ir)[:len(dry)] * wet
        mix = dry + wetb
        if loop:
            out = mix[:L].copy()
            rest = mix[L:]
            k = 0
            while k < len(rest):       # wrap everything after the loop end back onto the start
                seg = rest[k:k + L]
                out[:len(seg)] += seg
                k += L
            return out
        end = L + tail
        mix = mix[:end]
        fo = int(1.5 * SR)
        mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
        return mix

    def chart(self):
        """Human-readable event listing grouped by track."""
        lines = []
        for tn in self.tracks:
            ev = sorted([e for e in self.log if e[1] == tn], key=lambda e: e[0])
            if not ev:
                continue
            lines.append('  [%s] %d notes' % (tn, len(ev)))
            lines.append('    ' + ' '.join('%g:%s/%g' % (b, p, d) for (b, _, p, d, v) in ev[:400]))
        return '\n'.join(lines)
