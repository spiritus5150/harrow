import { Pack } from './pack.js';
// WebAudio engine: manifest-driven SFX with distance/pan, loops, crossfading music.
import { Assets } from './assets.js';

export class AudioEngine {
  constructor() {
    this.ctx = null; this.buffers = {}; this.loading = {}; this.loops = {}; this.music = null; this.musicName = null;
    this.vol = { master: 0.9, music: 0.7, sfx: 0.9 };
    this.listener = { x: 0, y: 0, z: 0, yaw: 0 };
    this.unlocked = false;
  }
  unlock() {
    if (this.unlocked) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; } // ('interrupted' on iOS after a call)
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain(); this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
      this.master.connect(this.comp); this.comp.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.sfxBus = this.ctx.createGain();
      this.lowpass = this.ctx.createBiquadFilter(); this.lowpass.type = 'lowpass'; this.lowpass.frequency.value = 20000;
      this.sfxBus.connect(this.lowpass); this.lowpass.connect(this.master); this.musicBus.connect(this.master);
      this.applyVol(); this.unlocked = true; this.ctx.resume();
      if (this.pendingMusic) { const p = this.pendingMusic; this.pendingMusic = null; this.setMusic(p); }
    } catch (e) { console.warn('audio unavailable', e); }
  }
  missing = new Set();
  applyVol() { if (!this.ctx) return; this.master.gain.value = this.vol.master; this.musicBus.gain.value = this.vol.music; this.sfxBus.gain.value = this.vol.sfx; }
  entry(name) { const m = Assets.manifest.audio; return (m.sfx && m.sfx[name]) || (m.music && m.music[name]) || (this.missing.add(name), null); }
  files(name) { const e = this.entry(name); if (!e) return []; return e.variants && e.variants.length ? e.variants : [e.file]; }
  async load(file) {
    if (this.buffers[file]) return this.buffers[file];
    if (this.loading[file]) return this.loading[file];
    if (!this.ctx) return null;
    return (this.loading[file] = (async () => {
      try {
        const ab = await Pack.get('audio/' + file); if (!ab) return null;
        const buf = await new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej));
        this.buffers[file] = buf; return buf;
      } catch (e) { return null; }
    })());
  }
  preload(names) { if (!this.ctx) return Promise.resolve(); return Promise.all(names.flatMap((n) => this.files(n).map((f) => this.load(f)))); }
  setListener(pos, yaw) { this.listener.x = pos.x; this.listener.y = pos.y; this.listener.z = pos.z; this.listener.yaw = yaw; }
  _spatial(pos, maxDist) {
    const L = this.listener; const dx = pos.x - L.x, dz = pos.z - L.z, dy = (pos.y || 0) - L.y; const d = Math.sqrt(dx * dx + dz * dz + dy * dy);
    const g = Math.max(0, 1 - d / maxDist); const gain = g * g * (1 / (1 + d * 0.025));
    // pan: project onto camera right vector
    const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw); const pan = d > 0.5 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d)) * 0.85 : 0;
    return { gain, pan, d };
  }
  play(name, o = {}) {
    if (!this.ctx) return null;
    const fs = this.files(name); if (!fs.length) return null;
    const file = fs[(Math.random() * fs.length) | 0];
    let gain = o.vol ?? 1, pan = 0, delay = 0;
    if (o.pos) { const s = this._spatial(o.pos, o.max ?? 60); if (s.gain < 0.004) return null; gain *= s.gain; pan = s.pan; if (o.delayByDist) delay = Math.min(1.2, s.d / 343); }
    const buf = this.buffers[file];
    if (!buf) { this.load(file).then((b) => { if (b && !o.noLate) this._start(b, gain, pan, o, delay); }); return null; }
    return this._start(buf, gain, pan, o, delay);
  }
  _start(buf, gain, pan, o, delay) {
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = (o.rate ?? 1) * (o.jitter === 0 ? 1 : 1 + (Math.random() - 0.5) * (o.jitter ?? 0.06));
    const g = this.ctx.createGain(); g.gain.value = gain;
    let node = g;
    if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    src.connect(g); node.connect(o.music ? this.musicBus : this.sfxBus); src.start(this.ctx.currentTime + delay);
    return { src, g };
  }
  // a plain synthesised tone, for alarms and wind-up noise-makers
  beep(freq, dur, o = {}) {
    if (!this.ctx) return; let gain = (o.vol ?? 0.5) * 0.5, pan = 0; if (o.pos) { const s = this._spatial(o.pos, o.max ?? 120); if (s.gain < 0.004) return; gain *= s.gain; pan = s.pan; }
    const t = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain(); osc.type = o.type || 'square'; osc.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.setValueAtTime(gain, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur);
    let node = g; if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; } osc.connect(g); node.connect(this.sfxBus); osc.start(t); osc.stop(t + dur + 0.02);
  }
  // ---- synthesised voices for the raid bosses (no samples): a horn that carries over the whole map, a footfall with real weight, armour ringing
  // where a synth voice sits: like _spatial, but `floor` keeps it from ever falling silent, and `far` (0 beside it, 1 at the edge of hearing) dulls it
  _voice(pos, max, vol, floor = 0) { if (!this.ctx) return null; let gain = vol, pan = 0, far = 0, d = 0; if (pos) { const s = this._spatial(pos, max); gain = vol * Math.max(floor, s.gain); pan = s.pan; d = s.d; far = Math.min(1, s.d / max); } if (gain < 0.004) return null;
    const out = this.ctx.createGain(); out.gain.value = gain; let node = out; if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); node = p; } node.connect(this.sfxBus); return { out, far, d, t: this.ctx.currentTime }; }
  _noiseBuf() { if (!this._nz) { const b = this._nz = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } return this._nz; }
  // The boss horn: three detuned saws a fifth and an octave apart through a filter that opens as it swells. rate lifts it (angrier),
  // fall makes it a long dropping groan (brought to its knees). Heard everywhere: quieter and duller with distance, never gone.
  horn(pos, o = {}) {
    const v = this._voice(pos, o.max ?? 1500, (o.vol ?? 1) * 0.5, o.floor ?? 0.1); if (!v) return; const c = this.ctx, t = v.t + (o.delay || 0), dur = o.dur ?? 4.2, f0 = 61.7 * (o.rate ?? 1), end = o.fall ? 0.62 : 0.9;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.6; const top = 2200 - 1700 * v.far; lp.frequency.setValueAtTime(180, t); lp.frequency.linearRampToValueAtTime(top, t + dur * 0.3); lp.frequency.linearRampToValueAtTime(260, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.45); g.gain.setValueAtTime(1, t + dur * 0.68); g.gain.linearRampToValueAtTime(0, t + dur); lp.connect(g); g.connect(v.out);
    for (const [m, a, det] of [[1, 0.5, 0], [1.5, 0.3, 5], [2, 0.26, -7], [0.5, 0.4, 0]]) { const os = c.createOscillator(), og = c.createGain(); os.type = m === 0.5 ? 'sine' : 'sawtooth'; os.detune.value = det; os.frequency.setValueAtTime(f0 * m * 0.93, t); os.frequency.linearRampToValueAtTime(f0 * m, t + 0.6); os.frequency.setValueAtTime(f0 * m, t + dur * 0.6); os.frequency.linearRampToValueAtTime(f0 * m * end, t + dur); og.gain.value = a; os.connect(og); og.connect(lp); os.start(t); os.stop(t + dur + 0.05); }
    setTimeout(() => { try { v.out.disconnect(); } catch (e) { /* gone */ } }, (dur + (o.delay || 0) + 0.5) * 1000);
  }
  // a boss's foot coming down: a sub drop and a thump of filtered noise, late by the distance like the sampled step
  thud(pos, o = {}) {
    const v = this._voice(pos, o.max ?? 520, (o.vol ?? 1) * 0.9, o.floor ?? 0); if (!v) return; const c = this.ctx, t = v.t + Math.min(1.5, v.d / 343), f = 88 * (o.rate ?? 1);
    const os = c.createOscillator(), g = c.createGain(); os.type = 'sine'; os.frequency.setValueAtTime(f, t); os.frequency.exponentialRampToValueAtTime(f * 0.36, t + 0.4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + 0.75); os.connect(g); g.connect(v.out); os.start(t); os.stop(t + 0.8);
    const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); n.buffer = this._noiseBuf(); nf.type = 'lowpass'; nf.frequency.value = 520 - 300 * v.far; ng.gain.setValueAtTime(0.7, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.3); n.connect(nf); nf.connect(ng); ng.connect(v.out); n.start(t, Math.random() * 0.5, 0.35);
    setTimeout(() => { try { v.out.disconnect(); } catch (e) { /* gone */ } }, 2600);
  }
  // struck armour: inharmonic partials over a tick of bright noise. A plate letting go is the same thing lower and longer (o.rate < 1, o.dur)
  clang(pos, o = {}) {
    const v = this._voice(pos, o.max ?? 200, (o.vol ?? 1) * 0.42, 0); if (!v) return; const c = this.ctx, t = v.t, dur = o.dur ?? 0.3, f = 640 * (o.rate ?? 1) * (0.94 + Math.random() * 0.12);
    [[1, 0.5], [2.32, 0.34], [3.86, 0.24], [5.93, 0.16]].forEach(([m, a], i) => { const os = c.createOscillator(), g = c.createGain(); os.type = i ? 'triangle' : 'square'; os.frequency.value = f * m; g.gain.setValueAtTime(a * (i ? 1 : 0.45), t); g.gain.exponentialRampToValueAtTime(0.001, t + dur / (1 + i * 0.5)); os.connect(g); g.connect(v.out); os.start(t); os.stop(t + dur + 0.02); });
    const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); n.buffer = this._noiseBuf(); nf.type = 'highpass'; nf.frequency.value = 2400; ng.gain.setValueAtTime(0.5, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07); n.connect(nf); nf.connect(ng); ng.connect(v.out); n.start(t, Math.random() * 0.5, 0.1);
    setTimeout(() => { try { v.out.disconnect(); } catch (e) { /* gone */ } }, (dur + 0.4) * 1000);
  }
  // persistent loop keyed by id
  loop(id, name, vol = 1, pos = null, max = 60, rate = 1) {
    if (!this.ctx) return;
    let L = this.loops[id];
    if (!L) {
      const e = this.entry(name); if (!e) return;
      L = this.loops[id] = { name, g: this.ctx.createGain(), p: this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null, src: null, ready: false };
      L.g.gain.value = 0; if (L.p) { L.g.connect(L.p); L.p.connect(this.sfxBus); } else L.g.connect(this.sfxBus);
      this.load(e.file).then((b) => {
        if (!b || this.loops[id] !== L) return;
        const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true;
        if (e.loopEnd > e.loopStart) { s.loopStart = e.loopStart; s.loopEnd = e.loopEnd; }
        s.connect(L.g); s.start(0, Math.random() * Math.min(b.duration, 2)); L.src = s; L.ready = true;
      });
    }
    let gain = vol, pan = 0;
    if (pos) { const s = this._spatial(pos, max); gain *= s.gain; pan = s.pan; }
    const t = this.ctx.currentTime; L.g.gain.setTargetAtTime(gain, t, 0.08); if (L.p) L.p.pan.setTargetAtTime(pan, t, 0.08);
    if (L.src) L.src.playbackRate.setTargetAtTime(rate, t, 0.1);
  }
  stopLoop(id, fade = 0.3) {
    const L = this.loops[id]; if (!L) return; delete this.loops[id];
    const t = this.ctx.currentTime; L.g.gain.setTargetAtTime(0, t, fade / 3);
    setTimeout(() => { try { L.src && L.src.stop(); L.g.disconnect(); } catch (e) { /* gone */ } }, fade * 1000 + 300);
  }
  stopAllLoops() { for (const id of Object.keys(this.loops)) this.stopLoop(id, 0.2); }
  setMusic(name, fade = 2.5) {
    if (!this.ctx) { this.pendingMusic = name; return; }
    if (name === this.musicName) return;
    this.musicName = name; const t = this.ctx.currentTime, tok = this.musicTok = (this.musicTok || 0) + 1;
    if (this.music) { const old = this.music; old.g.gain.setTargetAtTime(0, t, fade / 3); setTimeout(() => { try { old.src.stop(); old.g.disconnect(); } catch (e) { /* gone */ } }, fade * 1000 + 500); this.music = null; }
    if (!name) return;
    const e = this.entry(name); if (!e) return;
    this.load(e.file).then((b) => {
      if (!b || this.musicName !== name || this.musicTok !== tok) return;
      const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = e.loop !== false;
      if (s.loop && e.loopEnd > e.loopStart) { s.loopStart = e.loopStart; s.loopEnd = e.loopEnd; }
      const g = this.ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, this.ctx.currentTime, fade / 3);
      s.connect(g); g.connect(this.musicBus); s.start(); this.music = { src: s, g, name };
    });
  }
  sting(name, vol = 1) { return this.play(name, { vol, music: true, jitter: 0 }); }
  muffle(on) { if (this.ctx) this.lowpass.frequency.setTargetAtTime(on ? 900 : 20000, this.ctx.currentTime, 0.25); }
  duck(amount, time = 0.4) { if (this.ctx) this.musicBus.gain.setTargetAtTime(this.vol.music * (1 - amount), this.ctx.currentTime, time); }
}
