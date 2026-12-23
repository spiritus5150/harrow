// STINGS — the campaign's set-piece sounds, all synthesised, laid over the game's audio engine without touching it.
// Every function takes the AudioEngine first:  bellToll(audio, pos)  ...  or bind them once:  const st = stings(audio).
// Nothing here changes a sound the game already has. The Tripods' horn and calls are played by the engine's own voices
// (audio.horn, audio.call) and only routed and timed here.
//
// Where it goes: world sounds (guns, bells, coughs, the crowd) join the engine's sfx bus, score-like ones (drone, stings,
// ticking) its music bus, so the player's volume sliders and mute hold for all of it; each group passes its own limiter
// first, so a pile-up of these cannot clip. The heartbeat alone goes to the master, so that duck() leaves it standing.
// Positions are world { x, y, z }; leave pos out (or null) for a sound with no place. Before the first tap unlocks audio
// every call is a no-op. stopAll(audio) silences and forgets everything started here (call it on mission end).

const ST = new WeakMap();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rnd(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function limiter(c) { const k = c.createDynamicsCompressor(); k.threshold.value = -10; k.knee.value = 6; k.ratio.value = 16; k.attack.value = 0.002; k.release.value = 0.14; return k; }

function state(audio) {
  if (!audio || !audio.ctx || !audio.sfxBus) return null; let st = ST.get(audio); if (st && st.c === audio.ctx) return st;
  const c = audio.ctx; st = { c, audio, sfx: c.createGain(), mus: c.createGain(), heart: c.createGain(), lim: [limiter(c), limiter(c), limiter(c)], timers: new Set(), loops: new Map(), duckId: 0, ducked: false, r: rnd(7) };
  st.sfx.connect(st.lim[0]); st.lim[0].connect(audio.sfxBus); st.mus.connect(st.lim[1]); st.lim[1].connect(audio.musicBus); st.heart.connect(st.lim[2]); st.lim[2].connect(audio.master);
  ST.set(audio, st); return st;
}
function later(st, secs, fn) { const id = setTimeout(() => { st.timers.delete(id); if (ST.get(st.audio) === st) fn(); }, Math.max(0, secs) * 1000); st.timers.add(id); return id; }
const where = (pos) => (typeof pos === 'function' ? pos() : pos);
// a place in the mix for one sound: quieter and duller with distance (far 0..1), never below `floor`; null if it would not be heard
function voice(st, pos, max, vol, floor = 0, life = 6) {
  const c = st.c, p = where(pos); let gain = vol, pan = 0, far = 0, d = 0; if (p && st.audio._spatial) { const s = st.audio._spatial(p, max); gain = vol * Math.max(floor, s.gain); pan = s.pan || 0; d = s.d || 0; far = Math.min(1, d / max); } if (!(gain >= 0.003)) return null;
  const out = c.createGain(); out.gain.value = gain; let node = out; if (c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = pan; out.connect(pn); node = pn; } node.connect(st.sfx);
  const v = { out, node, far, d, gain, t: c.currentTime, lag: Math.min(2.5, d / 343) }; if (life) later(st, life + v.lag, () => { try { out.disconnect(); node.disconnect(); } catch (e) { /* gone */ } }); return v;
}
function tone(c, dest, type, f0, f1, t, dur, peak, att = 0.005, det = 0) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.detune.value = det; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return g; }
function burst(st, dest, t, dur, type, f0, f1, q, peak, att = 0.004) { const c = st.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = st.audio._noiseBuf(); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t, st.r() * 0.9); s.stop(t + dur + 0.05); return g; }
// things that go on until told otherwise live in st.loops under a name: { g: level gain, stop() }
function loop(st, name, build) { let L = st.loops.get(name); if (!L) { L = build(); st.loops.set(name, L); } return L; }
function endLoop(st, name, fade = 1.2) { const L = st.loops.get(name); if (!L) return; st.loops.delete(name); if (L.iv) clearInterval(L.iv); if (L.g) { L.g.gain.cancelScheduledValues(st.c.currentTime); L.g.gain.setTargetAtTime(0, st.c.currentTime, fade / 4); } setTimeout(() => { for (const n of L.nodes || []) { try { if (n.stop) n.stop(); n.disconnect(); } catch (e) { /* gone */ } } if (L.g) { try { L.g.disconnect(); } catch (e) { /* gone */ } } }, fade * 1000 + 100); }
// a steady pulse scheduled a little ahead of the clock (timers alone would wander): fire(t, i) for each beat, period() in seconds
function pulse(st, name, init, period, fire) { const had = st.loops.get(name); if (had) return Object.assign(had, init); return loop(st, name, () => { const L = { next: st.c.currentTime + 0.08, i: 0, ...init }; const tick = () => { const now = st.c.currentTime; if (L.next < now - 0.5) L.next = now + 0.05; while (L.next < now + 0.35) { fire(L.next, L.i++, L); L.next += Math.max(0.12, period(L)); } }; L.iv = setInterval(tick, 110); tick(); return L; }); }
function lfo(c, param, rate, depth, nodes, type = 'sine') { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); nodes.push(o, g); }

// ------------------------------------------------------------------ the score's side
// A low drone under a scene: level 0..1 (0 fades it out and lets it go). Call as often as you like; it glides.
export function drone(audio, level = 0.5) {
  const st = state(audio); if (!st) return; level = clamp(level, 0, 1); if (level <= 0) { endLoop(st, 'drone', 2.5); return; }
  const L = loop(st, 'drone', () => { const c = st.c, g = c.createGain(), lp = c.createBiquadFilter(), nodes = [lp]; g.gain.value = 0; lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.value = 150; lp.connect(g); g.connect(st.mus);
    for (const [f, type, a, det] of [[41.2, 'sawtooth', 0.34, -6], [41.2, 'sawtooth', 0.34, 7], [61.74, 'triangle', 0.22, 0], [27.5, 'sine', 0.5, 0]]) { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; og.gain.value = a; o.connect(og); og.connect(lp); o.start(); nodes.push(o, og); }
    lfo(c, lp.frequency, 0.07, 45, nodes); lfo(c, g.gain, 0.11, 0.012, nodes); return { g, lp, nodes }; });
  L.g.gain.setTargetAtTime(0.04 + level * 0.12, st.c.currentTime, 1.2); L.lp.frequency.setTargetAtTime(110 + level * 170, st.c.currentTime, 1.5);
}
// A heartbeat (yours): bpm 0 stops it. Survives duck(). level 0..1.
export function heartbeat(audio, bpm = 70, level = 1) {
  const st = state(audio); if (!st) return; if (!(bpm > 0)) { endLoop(st, 'heart', 0.6); return; }
  pulse(st, 'heart', { bpm: clamp(bpm, 30, 200), level: clamp(level, 0, 1) }, (L) => 60 / L.bpm, (t, i, L) => { const c = st.c, a = 0.36 * L.level; st.heart.gain.setValueAtTime(st.audio.vol ? st.audio.vol.music : 0.7, t);
    tone(c, st.heart, 'sine', 62, 38, t, 0.2, a, 0.012); burst(st, st.heart, t, 0.09, 'lowpass', 140, 80, 0.7, a * 0.5, 0.006); const t2 = t + Math.min(0.3, 18 / L.bpm); tone(c, st.heart, 'sine', 74, 44, t2, 0.16, a * 0.7, 0.01); burst(st, st.heart, t2, 0.07, 'lowpass', 180, 90, 0.7, a * 0.35, 0.006); });
}
// Ticking under the Hymn: a dry clock, `rate` ticks a second (0 stops it), level 0..1.
export function ticking(audio, rate = 2, level = 0.6) {
  const st = state(audio); if (!st) return; if (!(rate > 0)) { endLoop(st, 'tick', 0.2); return; }
  pulse(st, 'tick', { rate: clamp(rate, 0.2, 8), level: clamp(level, 0, 1) }, (L) => 1 / L.rate, (t, i, L) => { const a = 0.16 * L.level; burst(st, st.mus, t, 0.03, 'bandpass', i % 2 ? 2500 : 3300, i % 2 ? 2500 : 3300, 9, a * 3, 0.001); tone(st.c, st.mus, 'sine', i % 2 ? 1500 : 1900, i % 2 ? 1500 : 1900, t, 0.035, a * 0.5, 0.001); });
}
// Take everything else (the game's sounds and music, and these) down to near nothing for `seconds`, then let it back: the
// held breath before something lands. The heartbeat stays. duck(audio, 0) lets it back at once.
export function duck(audio, seconds = 2, depth = 0.05) {
  const st = state(audio); if (!st) return; const c = st.c, id = ++st.duckId, set = (k, tc) => { for (const [bus, key] of [[audio.sfxBus, 'sfx'], [audio.musicBus, 'music']]) { const v = audio.vol ? audio.vol[key] : 0.8; bus.gain.cancelScheduledValues(c.currentTime); bus.gain.setTargetAtTime(v * k, c.currentTime, tc); } };
  if (!(seconds > 0)) { if (st.ducked) { st.ducked = false; set(1, 0.1); } return; } st.ducked = true; set(clamp(depth, 0, 1), 0.05); later(st, seconds, () => { if (st.duckId === id) { st.ducked = false; set(1, 0.3); } });
}
// One-shot stings on the score's bus. reveal: a wide low chord swelling open (you see it for the first time). loss: two falling
// notes, left alone. hope: an open fifth rising, soft. dread: a low tritone that curdles. impact: a hit you feel, then nothing.
export const STINGS = ['reveal', 'loss', 'hope', 'dread', 'impact'];
export function sting(audio, kind = 'reveal', vol = 1) {
  const st = state(audio); if (!st) return; const c = st.c, t = c.currentTime + 0.03, out = c.createGain(); out.gain.value = clamp(vol, 0, 1.5) * 0.5; out.connect(st.mus); let life = 5;
  const pad = (freqs, type, dur, att, peak, f0, f1, det = 6) => { const lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.Q.value = 0.9; lp.frequency.setValueAtTime(f0, t); lp.frequency.exponentialRampToValueAtTime(f1, t + att); lp.frequency.exponentialRampToValueAtTime(Math.max(80, f0 * 0.8), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.setValueAtTime(peak, t + att + (dur - att) * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); lp.connect(g); g.connect(out);
    for (const f of freqs) for (const d of [-det, det]) { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = d; og.gain.value = 0.5 / freqs.length; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.1); } };
  if (kind === 'reveal') { pad([36.7, 73.4, 110, 146.8, 174.6], 'sawtooth', 5.5, 1.5, 0.75, 140, 1500); tone(c, out, 'sine', 55, 30, t + 1.4, 1.6, 0.6, 0.02); burst(st, out, t, 1.5, 'bandpass', 300, 2400, 1.2, 0.06, 1.4); life = 6.5; }
  else if (kind === 'loss') { for (const [f, at, d] of [[311.1, 0, 2.4], [261.6, 1.1, 3.4], [130.8, 1.1, 3.6]]) { tone(c, out, 'triangle', f, f, t + at, d, 0.26, 0.25, 4); tone(c, out, 'sine', f, f * 0.994, t + at, d, 0.2, 0.3, -5); } life = 5.5; }
  else if (kind === 'hope') { [[196, 0], [293.7, 0.35], [392, 0.7], [587.3, 1.15]].forEach(([f, at]) => { tone(c, out, 'triangle', f, f, t + at, 3.4 - at * 0.5, 0.17, 0.5, 3); tone(c, out, 'sine', f * 2, f * 2, t + at, 2.4, 0.04, 0.6, -4); }); life = 4.6; }
  else if (kind === 'dread') { pad([46.25, 65.4, 92.5, 98], 'sawtooth', 4.6, 2.6, 0.7, 110, 620, 14); const n = burst(st, out, t, 3.2, 'bandpass', 220, 1700, 5, 0.1, 2.9), tr = c.createOscillator(), tg = c.createGain(); tr.frequency.setValueAtTime(3, t); tr.frequency.linearRampToValueAtTime(11, t + 3.2); tg.gain.value = 0.05; tr.connect(tg); tg.connect(n.gain); tr.start(t); tr.stop(t + 3.4); life = 5.4; }
  else { tone(c, out, 'sine', 96, 27, t, 1.5, 1.1, 0.004); tone(c, out, 'triangle', 190, 40, t, 0.3, 0.4, 0.002); burst(st, out, t, 0.5, 'lowpass', 2600, 160, 0.6, 0.6, 0.002); burst(st, out, t + 0.05, 2.2, 'lowpass', 240, 70, 0.6, 0.3, 0.05); life = 3; }
  later(st, life, () => { try { out.disconnect(); } catch (e) { /* gone */ } });
}

// ------------------------------------------------------------------ the machines' own voices, borrowed
// the engine's voice code run through our mixer: `this` is a stand-in whose _voice() hands back one of ours
function borrow(st, method, pos, opts, max, floor, life, onVoice) { const a = st.audio; if (typeof a[method] !== 'function') return; const px = Object.create(a); px._voice = (p, m, vol, fl) => { const v = voice(st, p, max || m, vol, floor === undefined ? fl : floor, life); if (v && onVoice) onVoice(v); return v; }; a[method].apply(px, method === 'call' ? [pos, opts.kind, opts] : [pos, opts]); }
// Many Tripods sounding at once from all round the horizon: n horns (the engine's own horn voice), their starts spread over
// `spread` seconds. opts.cut: they hold the long falling note together and are cut off one by one, the last one alone.
// opts: { center (default the listener), radius 900, fall, cut, vol 0.8, seed 1 }
export function hornChorus(audio, n = 5, spread = 6, opts = {}) {
  const st = state(audio); if (!st) return; n = clamp(n | 0, 1, 12); spread = clamp(spread, 0, 60); const r = rnd(opts.seed || 1), L = opts.center || audio.listener || { x: 0, y: 0, z: 0 }, R = opts.radius || 900, a0 = r() * 6.283;
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283 + (r() - 0.5) * 0.7, d = R * (0.55 + r() * 0.6), pos = { x: L.x + Math.sin(a) * d, y: 30, z: L.z + Math.cos(a) * d }, rate = [1, 0.944, 1.059, 0.891, 1.122, 0.84][i % 6] * (0.99 + r() * 0.02), vol = (opts.vol ?? 0.8) * (0.75 + r() * 0.25) / Math.sqrt(Math.max(1, n / 3));
    if (opts.cut) { const start = r() * 1.2, cutAt = 2.6 + (i + 1) * spread / n + (r() - 0.5) * 0.3, dur = spread + 9; later(st, start, () => borrow(st, 'horn', pos, { vol, rate, dur, fall: true, floor: 0.16, max: 1500 }, 0, undefined, dur + 1, (v) => { const tc = v.t + cutAt - start; v.out.gain.setValueAtTime(v.gain, tc); v.out.gain.linearRampToValueAtTime(0, tc + 0.05); })); }
    else later(st, n > 1 ? spread * (i / (n - 1)) * (0.85 + r() * 0.15) : 0, () => borrow(st, 'horn', pos, { vol, rate, dur: opts.dur ?? 4.2 + r() * 1.5, fall: !!opts.fall, floor: 0.14, max: 1500 }, 0, undefined, 8)); }
}
// The call that gets no answer: the machines' FOUND phrase, once, alone, with a long tail going away over the land (and no ANSWER).
export function unansweredCall(audio, pos, opts = {}) {
  const st = state(audio); if (!st) return; const c = st.c, v = voice(st, pos, opts.max ?? 1400, (opts.vol ?? 1) * 0.5, 0.2, 16); if (!v) return;
  const dry = c.createGain(), d1 = c.createDelay(2), d2 = c.createDelay(2), fb = c.createGain(), lp = c.createBiquadFilter(), wet = c.createGain(); d1.delayTime.value = 0.71; d2.delayTime.value = 1.13; fb.gain.value = 0.56; lp.type = 'lowpass'; lp.frequency.value = 1000; wet.gain.value = 0.62;
  dry.connect(v.out); dry.connect(d1); dry.connect(d2); d1.connect(lp); d2.connect(lp); lp.connect(fb); fb.connect(d1); lp.connect(wet); wet.connect(v.out);
  const px = Object.create(audio); px._voice = () => ({ out: dry, far: v.far, d: v.d, t: c.currentTime }); if (typeof audio.call === 'function') audio.call.call(px, where(pos), 'found', { rate: opts.rate, delay: opts.delay, vol: 1 });
  later(st, 15, () => { try { fb.disconnect(); wet.disconnect(); d1.disconnect(); d2.disconnect(); lp.disconnect(); } catch (e) { /* gone */ } });
}

// ------------------------------------------------------------------ guns, the ship
function gun(st, pos, big, vol) {
  const v = voice(st, pos, big ? 2600 : 2200, vol * (big ? 0.95 : 0.75), 0.06, 7); if (!v) return; const c = st.c, t = v.t + v.lag, near = (1 - v.far) * (1 - v.far), o = v.out;
  if (near > 0.02) burst(st, o, t, big ? 0.09 : 0.07, 'highpass', big ? 1300 : 1700, 900, 0.7, 0.55 * near, 0.001); // the crack, only when you are close
  tone(c, o, 'sine', big ? 130 : 105, 32, t, big ? 0.5 : 0.4, 0.6, 0.003); burst(st, o, t, big ? 1.1 : 0.8, 'lowpass', 700 - 450 * v.far, 110, 0.6, 0.42, 0.004);
  const roll = burst(st, o, t + 0.12, 3.6, 'lowpass', 190, 70, 0.6, 0.2 + 0.12 * v.far, 0.25), tr = c.createOscillator(), tg = c.createGain(); tr.frequency.value = 5 + st.r() * 3; tg.gain.value = 0.07; tr.connect(tg); tg.connect(roll.gain); tr.start(t); tr.stop(t + 4); // and its roll round the hills
  if (big && near > 0.05) tone(c, o, 'triangle', 1480, 1440, t + 0.03, 0.9, 0.05 * near, 0.002); // the breech ringing
}
// a field gun of the battery, heard from a place: thump, then the roll; late by the distance
export function artillery(audio, pos, vol = 1) { const st = state(audio); if (st) gun(st, pos, false, clamp(vol, 0, 1.5)); }
// the Linnet's four-inch: sharper, heavier, the mounting rings
export function fourInch(audio, pos, vol = 1) { const st = state(audio); if (st) gun(st, pos, true, clamp(vol, 0, 1.5)); }
// A destroyer's siren: `whoops` rising whoops (3), each cut off at the top.
export function shipSiren(audio, pos, opts = {}) {
  const st = state(audio); if (!st) return; const n = clamp(opts.whoops ?? 3, 1, 8), len = 0.95, v = voice(st, pos, opts.max ?? 2000, (opts.vol ?? 1) * 0.3, 0.08, n * len + 2); if (!v) return; const c = st.c, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600 - 1700 * v.far; lp.Q.value = 0.8; lp.connect(v.out);
  for (let i = 0; i < n; i++) { const t = v.t + v.lag + i * len, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.08); g.gain.setValueAtTime(1, t + len * 0.78); g.gain.linearRampToValueAtTime(0.0001, t + len * 0.84); g.connect(lp);
    for (const [m, type, a] of [[1, 'sawtooth', 0.4], [2.01, 'square', 0.13], [0.5, 'sine', 0.3]]) { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.setValueAtTime(330 * m, t); o.frequency.exponentialRampToValueAtTime(980 * m, t + len * 0.78); og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + len); } }
}

// ------------------------------------------------------------------ bells
// one stroke on a bell of fundamental f. A whole bell rings on its partials for seconds; a cracked one has them sour and
// beating, dies in two, and buzzes where the crack's edges meet.
function strike(st, dest, t, f, dur, peak, cracked) {
  const c = st.c, P = cracked ? [[0.5, 0.42, 1], [1, 0.8, 0.8], [1.137, 0.7, 0.5], [1.46, 0.5, 0.4], [2.09, 0.5, 0.3], [2.58, 0.3, 0.22], [3.17, 0.2, 0.14], [4.4, 0.1, 0.08]] : [[0.5, 0.5, 1], [1, 0.9, 0.85], [1.2, 0.6, 0.6], [1.5, 0.35, 0.45], [2, 0.55, 0.35], [2.67, 0.22, 0.2], [3.01, 0.16, 0.16], [4.07, 0.08, 0.1]], norm = peak / 3.2;
  let hi = dest; if (cracked) { hi = c.createGain(); hi.gain.value = 0.55; const bz = c.createOscillator(), bg = c.createGain(); bz.type = 'square'; bz.frequency.value = 43 + st.r() * 9; bg.gain.value = 0.45; bz.connect(bg); bg.connect(hi.gain); bz.start(t); bz.stop(t + dur + 0.1); hi.connect(dest); }
  P.forEach(([m, a, k], i) => { tone(c, i > 1 ? hi : dest, 'sine', f * m, f * m, t, dur * k, a * norm, 0.004); if (cracked && i < 5) tone(c, dest, 'sine', f * m, f * m, t, dur * k * 0.8, a * norm * 0.5, 0.004, 22 + i * 9); });
  burst(st, dest, t, cracked ? 0.11 : 0.05, 'bandpass', cracked ? 900 : 2400, cracked ? 600 : 2400, cracked ? 2 : 1.2, peak * (cracked ? 0.5 : 0.2), 0.001); // the clapper landing
}
// A church bell tolling once: opts.cracked for the Bellman's (a tenor gone wrong), opts.f its note (default 147 Hz), opts.vol.
export function bellToll(audio, pos, opts = {}) {
  const st = state(audio); if (!st) return; const cr = !!opts.cracked, dur = cr ? 2.6 : 6.5, v = voice(st, pos, opts.max ?? 1200, (opts.vol ?? 1) * 0.62, opts.floor ?? 0.04, dur + 0.5); if (!v) return; const lp = st.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000 - 4600 * v.far; lp.connect(v.out); strike(st, lp, v.t + v.lag, (opts.f || 147) * (cr ? 0.97 : 1), dur, 1, cr);
}
// THE BELLMAN: his cracked bell tolling as he walks, at gaps that are never the same twice (2 to 7 s). pos may be a function
// that returns where he is now. bellman(audio, pos) starts it, bellman(audio, null) stops it. With the model's bell in the
// scene, wire bellmanBell().onStrike to bellToll(audio, p, { cracked: true, vol }) instead, and the sound follows the swing.
export function bellman(audio, pos, opts = {}) {
  const st = state(audio); if (!st) return; const old = st.loops.get('bellman'); if (old) { old.dead = true; st.loops.delete('bellman'); } if (!pos) return;
  const L = { dead: false }, r = rnd(opts.seed || 31), next = () => { if (L.dead) return; bellToll(audio, pos, { cracked: true, vol: (opts.vol ?? 1) * (0.7 + r() * 0.3), max: opts.max ?? 900, floor: opts.floor ?? 0.05 }); if (r() < 0.3) later(st, 0.26 + r() * 0.12, () => { if (!L.dead) bellToll(audio, pos, { cracked: true, vol: (opts.vol ?? 1) * 0.35, max: opts.max ?? 900 }); }); later(st, 2 + r() * 5, next); };
  st.loops.set('bellman', L); later(st, opts.delay ?? 0.4, next);
}
// a ship's bell: `strokes` in pairs, the way a watch is struck
export function shipBell(audio, pos, strokes = 2, vol = 1) { const st = state(audio); if (!st) return; strokes = clamp(strokes | 0, 1, 8); const v = voice(st, pos, 500, vol * 0.4, 0.02, strokes * 0.6 + 3); if (!v) return; for (let i = 0; i < strokes; i++) strike(st, v.out, v.t + v.lag + Math.floor(i / 2) * 1.1 + (i % 2) * 0.36, 830, 2.2, 0.9, false); }
// the handbell in your hand: `strokes` quick ones (2). Loud to you; it carries (and they hear it).
export function handbell(audio, pos, strokes = 2, vol = 1) { const st = state(audio); if (!st) return; strokes = clamp(strokes | 0, 1, 12); const v = voice(st, pos, 400, vol * 0.42, 0.03, strokes * 0.2 + 2.5); if (!v) return; for (let i = 0; i < strokes; i++) strike(st, v.out, v.t + v.lag + i * 0.19 + st.r() * 0.02, 1560 * (i % 2 ? 1.004 : 1), 1.3, i % 2 ? 0.75 : 1, false); }

// ------------------------------------------------------------------ people, with no voices in it
// A cough: 'stifled' (into a sleeve, trying not to), 'chesty' (wet, deep, it will not stop at one), 'child' (small and high). Dry and close.
export const COUGHS = ['stifled', 'chesty', 'child'];
export function cough(audio, kind = 'stifled', pos = null, vol = 1) {
  const st = state(audio); if (!st) return; const v = voice(st, pos, 60, vol * 0.5, 0, 3); if (!v) return; const o = v.out, t = v.t + 0.02, r = st.r;
  const hack = (at, dur, f, q, a, lpf) => { const lp = st.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpf; lp.connect(o); burst(st, lp, t + at, dur, 'bandpass', f * 1.5, f * 0.75, q, a, 0.006); burst(st, lp, t + at, dur * 0.5, 'lowpass', f * 0.5, f * 0.3, 0.7, a * 0.5, 0.004); };
  if (kind === 'chesty') { let at = 0; for (let i = 0; i < 3 + (r() < 0.5 ? 1 : 0); i++) { hack(at, 0.2 + r() * 0.06, 420 + r() * 80, 1.4, 0.9 - i * 0.12, 2600); tone(st.c, o, 'sawtooth', 96 - i * 6, 60, t + at, 0.16, 0.1, 0.01); at += 0.27 + r() * 0.1; } burst(st, o, t + at + 0.1, 0.5, 'bandpass', 700, 380, 3, 0.1, 0.2); } // and the breath dragged back in
  else if (kind === 'child') { let at = 0; for (let i = 0; i < 2 + (r() < 0.4 ? 1 : 0); i++) { hack(at, 0.11 + r() * 0.03, 1250 + r() * 250, 2, 0.6 - i * 0.1, 5200); at += 0.2 + r() * 0.07; } }
  else { hack(0, 0.1, 520, 1.2, 1.5, 850); hack(0.19 + r() * 0.05, 0.085, 480, 1.2, 1.15, 750); if (r() < 0.5) hack(0.42, 0.07, 460, 1.2, 0.7, 700); }
}
// A crowd as a bed of sound, two layers you set independently (0..1; 0 lets a layer go): murmur (low, close, many people
// talking under their breath) and panic (higher, faster, ragged). Filtered noise only; pos places it (omit: all round you).
function crowd(st, name, level, pos, bands, rates, top, peak) {
  if (!(level > 0)) { endLoop(st, name, 1.6); return; }
  const L = loop(st, name, () => { const c = st.c, g = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : null, lp = c.createBiquadFilter(), src = c.createBufferSource(), nodes = [src, lp]; g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = top; src.buffer = st.audio._noiseBuf(); src.loop = true;
    bands.forEach((f, i) => { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = name === 'panic' ? 4.5 : 3; bg.gain.value = 0.5; src.connect(b); b.connect(bg); bg.connect(lp); lfo(c, bg.gain, rates[0] + (rates[1] - rates[0]) * ((i * 0.37 + 0.11) % 1), 0.45, nodes); lfo(c, b.frequency, rates[0] * 0.31 + i * 0.07, f * 0.16, nodes); nodes.push(b, bg); });
    lp.connect(g); if (pan) { g.connect(pan); pan.connect(st.sfx); nodes.push(pan); } else g.connect(st.sfx); src.start(0, st.r() * 0.9); return { g, pan, nodes }; });
  let k = 1, pn = 0; const p = where(pos); if (p && st.audio._spatial) { const s = st.audio._spatial(p, 260); k = Math.max(0.05, s.gain); pn = s.pan || 0; } L.g.gain.setTargetAtTime(clamp(level, 0, 1) * peak * k, st.c.currentTime, 0.5); if (L.pan) L.pan.pan.setTargetAtTime(pn, st.c.currentTime, 0.3);
}
export function crowdMurmur(audio, level = 0.5, pos = null) { const st = state(audio); if (st) crowd(st, 'murmur', level, pos, [210, 340, 520, 760, 1050], [0.6, 2.4], 1500, 0.34); }
export function crowdPanic(audio, level = 0.5, pos = null) { const st = state(audio); if (st) crowd(st, 'panic', level, pos, [480, 820, 1300, 1900, 2700], [2.6, 7.5], 3800, 0.3); }

// ------------------------------------------------------------------ the world
// Wind getting up over `seconds`, held for opts.hold (2 s), then dropping away. opts.level 0..1 (0.6).
export function windRise(audio, seconds = 6, opts = {}) {
  const st = state(audio); if (!st) return; const c = st.c, t = c.currentTime + 0.02, up = clamp(seconds, 0.3, 60), hold = opts.hold ?? 2, down = opts.fall ?? 3.5, lv = clamp(opts.level ?? 0.6, 0, 1), g = c.createGain(), end = t + up + hold + down; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.001, lv * 0.4), t + up); g.gain.setValueAtTime(Math.max(0.001, lv * 0.4), t + up + hold); g.gain.exponentialRampToValueAtTime(0.0001, end); g.connect(st.sfx);
  for (const [type, f0, f1, q, a, wob] of [['bandpass', 170, 620, 0.8, 1, 0.13], ['bandpass', 640, 1500, 9, 0.14, 0.31], ['lowpass', 90, 200, 0.7, 0.8, 0.09]]) { const s = c.createBufferSource(), f = c.createBiquadFilter(), fg = c.createGain(), w = c.createOscillator(), wg = c.createGain(); s.buffer = audio._noiseBuf(); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + up); f.frequency.exponentialRampToValueAtTime(f0, end); fg.gain.value = a; w.frequency.value = wob; wg.gain.value = f0 * 0.3; w.connect(wg); wg.connect(f.detune); s.connect(f); f.connect(fg); fg.connect(g); s.start(t, st.r() * 0.9); s.stop(end + 0.1); w.start(t); w.stop(end + 0.1); }
  later(st, up + hold + down + 0.5, () => { try { g.disconnect(); } catch (e) { /* gone */ } });
}
// the scullery pump: one stroke of a dry handle (the squeal that carries), then the water coming
export function pumpSqueal(audio, pos, vol = 1) {
  const st = state(audio); if (!st) return; const v = voice(st, pos, 140, vol * 0.3, 0, 3); if (!v) return; const c = st.c, t = v.t + 0.02;
  for (const [at, f0, f1, f2, d] of [[0, 1180, 1750, 1420, 0.42], [0.55, 1620, 1050, 1240, 0.36]]) { const o = c.createOscillator(), g = c.createGain(), w = c.createOscillator(), wg = c.createGain(), bp = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t + at); o.frequency.linearRampToValueAtTime(f1, t + at + d * 0.6); o.frequency.linearRampToValueAtTime(f2, t + at + d); w.frequency.value = 31; wg.gain.value = 60; w.connect(wg); wg.connect(o.frequency); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 2.5;
    g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(0.5, t + at + 0.05); g.gain.setValueAtTime(0.5, t + at + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + at + d); o.connect(bp); bp.connect(g); g.connect(v.out); o.start(t + at); o.stop(t + at + d + 0.05); w.start(t + at); w.stop(t + at + d + 0.05); }
  tone(c, v.out, 'sine', 70, 48, t + 0.5, 0.16, 0.35, 0.01); burst(st, v.out, t + 0.95, 0.9, 'bandpass', 900, 420, 1.6, 0.3, 0.12); // the clunk at the bottom, the gush
}
// one blow of a hammer on their plate
function clang(st, dest, t, a, far) { const k = 0.97 + st.r() * 0.06; for (const [f, amp, d] of [[412, 0.5, 0.5], [1087, 0.42, 0.34], [1731, 0.3, 0.24], [2660, 0.2, 0.14], [3940, 0.1, 0.08]]) tone(st.c, dest, 'sine', f * k, f * k, t, d, amp * a * (f > 1500 ? 1 - far * 0.8 : 1) * 0.4, 0.002); burst(st, dest, t, 0.04, 'highpass', 2200, 2200, 0.7, a * 0.3 * (1 - far), 0.001); tone(st.c, dest, 'sine', 120, 60, t, 0.1, a * 0.3, 0.002); }
// HAMMERING ON PLATE from the pit: eight seconds of it, six of nothing, over and over (the gap is when you move).
// hammering(audio, pos) starts, hammering(audio, null) stops. opts.onPhase(working: bool) tells the director which half it is in.
export function hammering(audio, pos, opts = {}) {
  const st = state(audio); if (!st) return; const old = st.loops.get('hammer'); if (old) { old.dead = true; st.loops.delete('hammer'); } if (!pos) return;
  const L = { dead: false }, r = rnd(opts.seed || 53), on = opts.on ?? 8, off = opts.off ?? 6, cycle = () => { if (L.dead) return; if (opts.onPhase) opts.onPhase(true); const v = voice(st, pos, opts.max ?? 700, (opts.vol ?? 1) * 0.5, 0.04, on + 2);
    if (v) { let at = 0.1; while (at < on - 0.3) { clang(st, v.out, v.t + v.lag + at, 0.7 + r() * 0.3, v.far); if (r() < 0.18) clang(st, v.out, v.t + v.lag + at + 0.13, 0.35, v.far); at += 0.44 + r() * 0.1 + (r() < 0.12 ? 0.5 : 0); } }
    later(st, on, () => { if (!L.dead && opts.onPhase) opts.onPhase(false); }); later(st, on + off, cycle); };
  st.loops.set('hammer', L); later(st, opts.delay ?? 0, cycle);
}

// ------------------------------------------------------------------ housekeeping
// Silence and forget everything started here: loops, pending horns and tolls, the duck. The engine's own sounds are left alone.
export function stopAll(audio, fade = 0.25) {
  const st = audio && ST.get(audio); if (!st) return; ST.delete(audio); for (const id of st.timers) clearTimeout(id); st.timers.clear();
  for (const [name, L] of [...st.loops]) { L.dead = true; if (L.iv || L.g) { st.loops.set(name, L); endLoop(st, name, fade); } } st.loops.clear();
  const c = st.c, t = c.currentTime; for (const g of [st.sfx, st.mus, st.heart]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, Math.max(0.01, fade / 4)); }
  if (st.ducked && audio.vol) { for (const [bus, key] of [[audio.sfxBus, 'sfx'], [audio.musicBus, 'music']]) { bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(audio.vol[key], t, 0.08); } }
  setTimeout(() => { for (const n of [st.sfx, st.mus, st.heart, ...st.lim]) { try { n.disconnect(); } catch (e) { /* gone */ } } }, fade * 1000 + 150);
}
// what is running, for a debug overlay or a test: { loops: [names], timers: n, ducked }
export function stingsStatus(audio) { const st = audio && ST.get(audio); return st ? { loops: [...st.loops.keys()], timers: st.timers.size, ducked: st.ducked } : { loops: [], timers: 0, ducked: false }; }
// the same, bound to one engine:  const st = stings(audio);  st.bellToll(pos);  st.stopAll();
export function stings(audio) { const f = { drone, heartbeat, ticking, duck, sting, hornChorus, unansweredCall, artillery, fourInch, shipSiren, bellToll, bellman, shipBell, handbell, cough, crowdMurmur, crowdPanic, windRise, pumpSqueal, hammering, stopAll, status: stingsStatus }, o = {}; for (const k in f) o[k] = (...a) => f[k](audio, ...a); return o; }
