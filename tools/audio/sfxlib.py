"""DSP toolkit for HARROW SFX: real-recording loaders + synthesis/filter/reverb helpers."""
import os, glob, math
import numpy as np
import soundfile as sf
from scipy import signal
import sampler
from sampler import SR, VSCO, ROOT, hermite, make_ir
from common import decode, write_mp3, write_mp3_checked, save_meta, loop_file, lufs, db

OGA = os.path.join(ROOT, 'oga')
_cur = ['?']
_c = {}


def begin(name):
    _cur[0] = name
    sampler._CUR_USER[0] = 'sfx/' + name
    sampler.USED.setdefault('sfx/' + name, set())


def _use(tag):
    sampler.USED.setdefault('sfx/' + _cur[0], set()).add(tag)


def rs(seed):
    return np.random.RandomState(seed)


# ------------------------------------------------------------ loading real recordings
def vs(name, stereo=False):
    """VSCO-2 CE raw recording by base name (searched recursively). Mono float64 @44.1k."""
    if name not in _c:
        hits = glob.glob(os.path.join(VSCO, '**', name + '.wav'), recursive=True)
        assert hits, name
        d, sr = sf.read(sorted(hits)[0], dtype='float64', always_2d=True)
        if sr != SR:
            d = signal.resample_poly(d, SR, sr, axis=0)
        _c[name] = (d, os.path.relpath(sorted(hits)[0], VSCO))
    d, rel = _c[name]
    _use('VSCO:' + rel)
    return d[:, :2].copy() if stereo else d.mean(axis=1)


def og(rel, stereo=False):
    """OpenGameArt recording (ogg/mp3/wav) -> mono float64 @44.1k."""
    if rel not in _c:
        d, sr = decode(os.path.join(OGA, rel))
        d = d.astype(np.float64)
        if sr != SR:
            d = signal.resample_poly(d, SR, sr, axis=0)
        _c[rel] = d
    _use('OGA:' + rel)
    d = _c[rel]
    return d[:, :2].copy() if stereo else d.mean(axis=1)


def seg(x, t0, t1=None):
    return x[int(t0 * SR):(int(t1 * SR) if t1 is not None else None)].copy()


def trim(x, thr=0.02, pre=0.001):
    a = np.abs(x) if x.ndim == 1 else np.abs(x).max(axis=1)
    i = int(np.argmax(a > thr * a.max()))
    return x[max(0, i - int(pre * SR)):]


def pitch(x, semis):
    r = 2 ** (semis / 12.0)
    pos = np.arange(int(len(x) / r)) * r
    return hermite(x, pos) if x.ndim == 1 else np.stack([hermite(np.ascontiguousarray(x[:, c]), pos) for c in range(x.shape[1])], 1)


def bendpitch(x, semis_curve):
    """Resample with a time-varying pitch curve (semitones over the output)."""
    n = int(len(x) / np.mean(2 ** (np.asarray(semis_curve) / 12.0)))
    r = 2 ** (np.interp(np.arange(n), np.linspace(0, n, len(semis_curve)), semis_curve) / 12.0)
    pos = np.cumsum(r) - r[0]
    pos = pos[pos < len(x) - 2]
    return hermite(x, pos)


# ------------------------------------------------------------ generators
def noise(n, color='white', rng=None):
    rng = rng or np.random
    x = rng.randn(n)
    if color == 'white':
        return x
    X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1]
    X *= {'pink': f ** -0.5, 'brown': f ** -1.0, 'blue': f ** 0.5}[color]
    y = np.fft.irfft(X, n)
    return y / (np.abs(y).max() + 1e-12)


def pnoise(n, lo, hi, rng, slope=0.0, soft=0.25):
    """Exactly periodic band-limited noise (FFT-domain brick with soft edges)."""
    X = np.fft.rfft(rng.randn(n)); f = np.fft.rfftfreq(n, 1 / SR)
    g = 1 / (1 + (lo / np.maximum(f, 1e-3)) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft))
    g *= np.maximum(f, 20.0) ** slope
    y = np.fft.irfft(X * g, n)
    return y / (np.sqrt((y ** 2).mean()) + 1e-12)


def penv(n, rng, lo=0.0, hi=1.0, cycles=(1, 2, 3, 5), power=1.0):
    """Periodic slow random envelope in [lo, hi]."""
    t = np.arange(n) / n
    e = sum(rng.rand() * np.sin(2 * np.pi * (c * t + rng.rand())) for c in cycles)
    e = (e - e.min()) / (e.max() - e.min() + 1e-12)
    return lo + (hi - lo) * e ** power


def tone(f, dur, phase=0.0):
    """Sine with constant or array frequency."""
    n = int(dur * SR)
    f = np.full(n, f, float) if np.isscalar(f) else np.interp(np.arange(n), np.linspace(0, n, len(f)), f)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)


def expsweep(f0, f1, dur):
    n = int(dur * SR)
    return f0 * (f1 / f0) ** (np.arange(n) / max(n - 1, 1))


def dec(n, t60, a=0.001):
    """Exponential decay envelope (t60 seconds to -60 dB) with a short attack."""
    n = int(n)
    t = np.arange(n) / SR
    e = np.exp(-6.91 * t / t60)
    na = max(1, int(a * SR)); e[:na] *= np.linspace(0, 1, na)
    return e


def hump(n, a=0.3, p=1.0):
    """Smooth rise/fall envelope over n samples; a = attack fraction."""
    n = int(n); t = np.arange(n) / max(n - 1, 1)
    e = np.where(t < a, np.sin(0.5 * np.pi * t / a) ** 2, np.cos(0.5 * np.pi * (t - a) / (1 - a)) ** 2)
    return e ** p


def modal(freqs, t60s, amps, dur, rng=None):
    n = int(dur * SR); t = np.arange(n) / SR
    y = np.zeros(n)
    for f, d, a in zip(freqs, t60s, amps):
        y += a * np.sin(2 * np.pi * f * t + (rng.rand() * 6.28 if rng else 0)) * np.exp(-6.91 * t / d)
    return y


# ------------------------------------------------------------ filters
def lp(x, fc, order=2):
    return signal.sosfilt(signal.butter(order, min(fc, SR / 2 - 200) / (SR / 2), output='sos'), x, axis=0)


def hp(x, fc, order=2):
    return signal.sosfilt(signal.butter(order, fc / (SR / 2), 'high', output='sos'), x, axis=0)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo / (SR / 2), min(hi, SR / 2 - 200) / (SR / 2)], 'band', output='sos'), x, axis=0)


def peak(x, f, q, gain_db):
    A = 10 ** (gain_db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)


def svf(x, fc, q=2.0, mode='bp'):
    """Time-varying state-variable filter (fc scalar or per-sample array)."""
    n = len(x)
    fc = np.full(n, fc, float) if np.isscalar(fc) else np.interp(np.arange(n), np.linspace(0, n, len(fc)), fc)
    g = np.tan(np.pi * np.minimum(fc, SR * 0.45) / SR).tolist(); k = 1.0 / q
    ic1 = ic2 = 0.0; out = [0.0] * n; xs = x.tolist()
    m = {'lp': 0, 'bp': 1, 'hp': 2}[mode]
    for i in range(n):
        gi = g[i]; a1 = 1.0 / (1.0 + gi * (gi + k)); a2 = gi * a1; a3 = gi * a2
        v3 = xs[i] - ic2; v1 = a1 * ic1 + a2 * v3; v2 = ic2 + a2 * ic1 + a3 * v3
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2
        out[i] = v2 if m == 0 else (v1 if m == 1 else xs[i] - k * v1 - v2)
    return np.array(out)


def circ(fn, x, *a, **k):
    """Apply a causal filter to a periodic (loop) signal without a start-up transient."""
    return fn(np.concatenate([x, x]), *a, **k)[len(x):]


def sat(x, drive=2.0):
    return np.tanh(x * drive) / np.tanh(drive)


def nrm(x, pk=1.0):
    return x * (pk / (np.abs(x).max() + 1e-12))


def fade(x, fi=0.001, fo=0.01):
    x = x.copy(); a = int(fi * SR); b = int(fo * SR)
    sh = (slice(None), None) if x.ndim == 2 else slice(None)
    if a > 1: x[:a] *= np.linspace(0, 1, a)[sh]
    if b > 1: x[-b:] *= (np.linspace(1, 0, b) ** 1.5)[sh]
    return x


def mix(layers, dur=None, wrap=False):
    """layers: [(x, t0, gain)]. wrap=True adds modulo dur (for loops)."""
    n = int(dur * SR) if dur else max(int(t * SR) + len(x) for x, t, g in layers)
    y = np.zeros(n)
    for x, t, g in layers:
        i = int(t * SR)
        if wrap:
            idx = (i + np.arange(len(x))) % n
            np.add.at(y, idx, x * g)
        else:
            x = x[:max(0, n - i)]
            y[i:i + len(x)] += x * g
    return y


# ------------------------------------------------------------ space
_irs = {}


def ir(kind):
    if kind not in _irs:
        if kind == 'room':
            h = make_ir(rt60=0.5, predelay=0.004, bright=7000, seed=21)[:, 0]
        elif kind == 'hall':
            h = make_ir(rt60=2.6, predelay=0.02, bright=5000, seed=22)[:, 0]
        elif kind == 'vast':
            h = make_ir(rt60=5.0, predelay=0.04, bright=3500, seed=23, damp=0.4)[:, 0]
        elif kind == 'tunnel':
            h = make_ir(rt60=1.8, predelay=0.01, bright=3000, seed=24, damp=0.35)[:, 0]
        elif kind.startswith('street'):
            # outdoor: sparse slap-back echoes off buildings + diffuse dull tail
            r = rs(30 + len(kind)); L = float(kind[6:] or 1.6); n = int(L * SR)
            h = np.zeros(n)
            for i in range(int(70 * L)):
                t = 0.045 + r.rand() ** 1.6 * (L - 0.06)
                h[int(t * SR)] += r.choice([-1, 1]) * np.exp(-3.5 * t / L) * (0.3 + 0.7 * r.rand())
            h = lp(h, 3500) + 0.6 * lp(r.randn(n) * np.exp(-6.91 * np.arange(n) / SR / L) * (1 - np.exp(-np.arange(n) / SR / 0.05)), 1800) * 0.08
            h /= np.sqrt((h ** 2).sum())
        _irs[kind] = h
    return _irs[kind]


def rev(x, kind='room', wet=0.3, tail=True):
    w = signal.fftconvolve(x, ir(kind))
    y = np.zeros(len(w) if tail else len(x))
    y[:len(x)] += x
    y += w[:len(y)] * wet
    return y


def cconv(x, h):
    """Circular convolution (keeps loops periodic)."""
    n = len(x)
    hh = np.zeros(n)
    for k in range(0, len(h), n):
        s = h[k:k + n]; hh[:len(s)] += s
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(hh), n)


def loopify(x, L, xf=0.5):
    """Crossfade-loop a non-periodic recording to exactly L seconds."""
    n = int(L * SR); k = int(xf * SR)
    assert len(x) >= n + k, (len(x) / SR, L)
    y = x[:n].copy()
    t = np.linspace(0, np.pi / 2, k)
    sh = (slice(None), None) if x.ndim == 2 else slice(None)
    y[:k] = x[:k] * np.sin(t)[sh] + x[n:n + k] * np.cos(t)[sh]
    return y


def stereoize(x, amount=0.25, seed=5):
    """Mono -> stereo via complementary short decorrelation."""
    r = rs(seed); h = np.zeros(int(0.03 * SR)); h[0] = 1
    for i in range(6):
        h[r.randint(40, len(h))] += r.choice([-1, 1]) * amount * 0.6
    a = signal.fftconvolve(x, h)[:len(x)]; b = signal.fftconvolve(x, h[::-1])[len(h) - 1:][:len(x)]
    b = np.pad(b, (0, len(x) - len(b)))
    return np.stack([a, b], 1)


# ------------------------------------------------------------ export
REG = {}


def export(name, x, pk_db=-1.0, loop=False, rms_db=None, stereo=False, q=4, tight=True, fo=0.02, variant_of=None, pad=0.15):
    x = np.asarray(x, np.float64)
    x = x - x.mean(axis=0)
    x = circ(hp, x, 30.0) if loop else hp(x, 30.0)
    if not loop:
        if tight:
            x = trim(x, 0.015)
        x = fade(x, 0.0008, fo)
    g = 10 ** (pk_db / 20) / (np.abs(x).max() + 1e-12)
    if rms_db is not None:
        g = min(g, 10 ** (rms_db / 20) / (np.sqrt((x ** 2).mean()) + 1e-12))
    x = x * g
    if loop:
        f, ls, le = loop_file(x, pre=pad, post=pad)
    else:
        f, ls, le = x, 0.0, 0.0
    rel = 'sfx/%s.mp3' % name
    f = write_mp3_checked(rel, f, mono=not stereo, q=q, ceiling_db=max(pk_db, -1.0) if pk_db > -1.5 else pk_db + 0.5)
    used = sorted(sampler.USED.get('sfx/' + name, []))
    save_meta('sfx', name, file=rel, duration=len(f) / SR, loop=loop, loopStart=ls, loopEnd=le, samples=used,
              variant_of=variant_of or '')
    print('%-26s %6.2fs pk %5.1f dB rms %5.1f dB %s real:%d' % (name, len(f) / SR, db(np.abs(f).max()), db(np.sqrt((f ** 2).mean())),
                                                                'LOOP' if loop else '', len(used)))
