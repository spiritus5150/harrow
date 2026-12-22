"""Shared mastering / export / measurement helpers for the HARROW audio pipeline."""
import os, json, subprocess, tempfile
import numpy as np
import soundfile as sf
from scipy import signal

SR = 44100
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(REPO, 'game', 'public', 'audio')
META = os.path.join(os.environ.get('HARROW_SAMPLES', '/tmp/claude-0/s/376282304167/scratchpad/audio'), 'render_meta')
os.makedirs(META, exist_ok=True)
os.makedirs(os.path.join(OUT, 'music'), exist_ok=True)
os.makedirs(os.path.join(OUT, 'sfx'), exist_ok=True)


def db(x):
    return 20 * np.log10(max(float(x), 1e-12))


def _kweight(x, sr=SR):
    # BS.1770 K-weighting (coefficients derived for arbitrary sample rate)
    def shelf(f0=1681.974450955533, G=3.999843853973347, Q=0.7071752369554196):
        K = np.tan(np.pi * f0 / sr); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416
        a0 = 1 + K / Q + K * K
        return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], \
               [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]

    def hp(f0=38.13547087602444, Q=0.5003270373238773):
        K = np.tan(np.pi * f0 / sr)
        a0 = 1 + K / Q + K * K
        return [1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    b, a = shelf(); x = signal.lfilter(b, a, x, axis=0)
    b, a = hp(); x = signal.lfilter(b, a, x, axis=0)
    return x


def lufs(x, sr=SR):
    """Integrated loudness (ITU-R BS.1770-4, gated). x: (n,) or (n,ch)."""
    if x.ndim == 1:
        x = x[:, None]
    y = _kweight(x.astype(np.float64), sr)
    bl = int(0.4 * sr); hop = int(0.1 * sr)
    if len(y) < bl:
        y = np.concatenate([y, np.zeros((bl - len(y), y.shape[1]))])
    cs = np.concatenate([np.zeros((1, y.shape[1])), np.cumsum(y ** 2, axis=0)])
    idx = np.arange(0, len(y) - bl + 1, hop)
    z = (cs[idx + bl] - cs[idx]) / bl
    p = z.sum(axis=1)
    l = -0.691 + 10 * np.log10(p + 1e-12)
    g = l > -70
    if not g.any():
        return -99.0
    rel = -0.691 + 10 * np.log10(p[g].mean() + 1e-12) - 10
    g2 = g & (l > rel)
    if not g2.any():
        return -99.0
    return float(-0.691 + 10 * np.log10(p[g2].mean() + 1e-12))


def soft_limit(x, ceiling=0.89, knee=0.6):
    """Look-ahead style peak limiter: smooth gain reduction, then hard safety clamp."""
    pk = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    if pk.max() <= ceiling:
        return x
    need = np.minimum(1.0, ceiling / np.maximum(pk, 1e-9))
    w = int(0.004 * SR)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(need, size=2 * w + 1)
    g = uniform_filter1d(g, size=w)
    g = np.minimum(g, need)
    y = x * (g[:, None] if x.ndim == 2 else g)
    return np.clip(y, -ceiling, ceiling)


def master(x, target_lufs=None, peak_db=-1.0, hp=25.0, max_gain_db=30):
    """High-pass, remove DC, set loudness (or peak), limit to peak_db."""
    x = np.asarray(x, np.float64)
    if hp:
        sos = signal.butter(2, hp / (SR / 2), 'high', output='sos')
        x = signal.sosfilt(sos, x, axis=0)
    x = x - x.mean(axis=0)
    ceil = 10 ** (peak_db / 20)
    if target_lufs is not None:
        for _ in range(3):
            l = lufs(x)
            g = min(target_lufs - l, max_gain_db)
            x = x * 10 ** (g / 20)
            x = soft_limit(x, ceil)
    else:
        x = x * (ceil / max(np.abs(x).max(), 1e-9))
    return x.astype(np.float32)


def loop_file(body, pre=0.3, post=0.3):
    """body: exactly-periodic audio. Returns (file_audio, loopStart_s, loopEnd_s)."""
    P = int(pre * SR); Q = int(post * SR)
    y = np.concatenate([body[-P:], body, body[:Q]])
    f = int(0.012 * SR)
    ramp = np.linspace(0, 1, f)
    if y.ndim == 2:
        ramp = ramp[:, None]
    y = y.copy(); y[:f] *= ramp; y[-f:] *= ramp[::-1]
    return y, P / SR, (P + len(body)) / SR


def write_mp3(relpath, x, mono=False, q=None, kbps=None):
    """Encode float audio to MP3 (libmp3lame) under game/public/audio/. Returns abs path."""
    path = os.path.join(OUT, relpath)
    x = np.asarray(x, np.float32)
    if mono and x.ndim == 2:
        x = x.mean(axis=1)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        tmp = f.name
    sf.write(tmp, x, SR, subtype='PCM_24')
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-codec:a', 'libmp3lame', '-ar', str(SR)]
    cmd += ['-b:a', '%dk' % kbps] if kbps else ['-q:a', str(4 if q is None else q)]
    cmd += ['-ac', '1' if (mono or x.ndim == 1) else '2', '-map_metadata', '-1', path]
    subprocess.run(cmd, check=True)
    os.unlink(tmp)
    return path


def write_mp3_checked(relpath, x, mono=False, q=None, ceiling_db=-1.0):
    """Encode, decode again and, if the codec overshoots the ceiling, lower the gain and re-encode."""
    x = np.asarray(x, np.float32)
    for _ in range(4):
        path = write_mp3(relpath, x, mono=mono, q=q)
        d, _sr = decode(path)
        pk = 20 * np.log10(np.abs(d).max() + 1e-12)
        if pk <= ceiling_db + 0.05:
            break
        x = x * 10 ** ((ceiling_db - 0.15 - pk) / 20)
    return x


def decode(path):
    """Decode an audio file with ffmpeg -> float32 (n,ch)."""
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        tmp = f.name
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-c:a', 'pcm_f32le', tmp], check=True)
    d, sr = sf.read(tmp, dtype='float32', always_2d=True)
    os.unlink(tmp)
    return d, sr


def save_meta(kind, name, **kw):
    """Record per-file metadata (merged later into manifest.json by build_manifest.py)."""
    p = os.path.join(META, '%s__%s.json' % (kind, name))
    json.dump(kw, open(p, 'w'), indent=1, default=lambda o: sorted(o) if isinstance(o, set) else str(o))
