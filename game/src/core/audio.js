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
