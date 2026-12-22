// Raid bosses fight in stages (the BOSSES variants in tripod.js; an ordinary machine, and the story's Matriarch, never come in here).
//  SEALED    its three legs wear armour bands. Hull and eye take a tenth of the usual damage. Fire on a leg chips its bands away.
//  KNEELING  with two legs stripped it goes down and hangs its core out under the hull: full damage there, up to a cap each time,
//            so no crew however large skips a stage.
//  RISING    it gets up with a ground-slam, the stripped legs grow part of their plating back, and it is a stage angrier:
//            faster on its feet and with its weapon, Lanterns dropped from its hull, and at the last stage another machine called in.
// The host decides all of it. Guests get five numbers on the end of the snapshot row (bossNet) and report hits the usual way;
// everything seen and heard here is worked out on each device from those numbers, so nothing else goes over the wire.
import * as THREE from 'three';
import { Mats } from '../core/assets.js';
import { LegArmour, BAND_AT, coreMesh } from './tripodmodel.js';

export const STAGE = {
  armK: 0.04, // a leg's armour, as a share of the boss's health (Colossus 280, Stormwalker 240, Reaper 224)
  strip: 2, // legs to strip before it kneels (two of three: one man can do it without circling the thing)
  regrow: 0.6, // what a stripped leg grows back when it rises
  win: [12, 10.5, 9], close: 1.5, // seconds on its knees at each stage; the core is shut for the last `close` of them (the warning to get clear)
  cap: 0.4, // most of its health one kneeling can cost it: three kneelings at the very least
  sealed: 0.1, // hull and eye damage while it stands
  armMul: (mul) => 0.3 + 0.7 * mul, // armour hears small arms far better than the hull does (automatics strip, heavy rifles finish)
  coreMul: (mul) => Math.max(mul, 0.5) * 4,
  slamR: 15, slam: 34, // rising slam: metres per unit of size, damage at the centre (+8 a stage)
  max: 3,
};
const _p = new THREE.Vector3(), _c = new THREE.Color(), UPV = new THREE.Vector3(0, 1, 0), SPARK = [1, 0.72, 0.3], ROMAN = ['I', 'II', 'III'];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const coreAt = (T, out) => out.set(0, -2.7, 0.2).applyMatrix4(T.hull.matrixWorld);

export function bossInit(T, BV) {
  T.armMax = Math.round(BV.hp * STAGE.armK); T.arm = [T.armMax, T.armMax, T.armMax]; T.bands = null; T.phase = 1; T.core = 0; T.coreHit = 0; T.coreCap = BV.hp * STAGE.cap; T.coreK = 0; T.hornT = 0.8; T.armFlash = 0; T.lastHit = null; T.felledBy = ''; T.riseWarn = false; T.hintT = 0;
  const m = T.armMat = Mats.alien_joint.clone(); m.color.setHex(BV.tint); m.metalness = 0.65; m.roughness = 0.42; m.emissive = new THREE.Color(BV.eye); m.emissiveIntensity = 0.1; /* (the boss's own colour, barely lit: lightened toward white and glowing, the plating read as pastel) */ T.armour = new LegArmour(T.group, m);
  const cm = T.coreMat = Mats.emit_cyan.clone(); cm.emissive.setHex(0xffb24a); cm.emissiveIntensity = 9; T.coreM = coreMesh(cm); T.coreM.position.set(0, -2.7, 0.2); T.coreM.visible = false; T.hull.add(T.coreM);
  _c.setHex(BV.eye); T.barCol = '#' + _c.getHexString();
}
export function bossDispose(T) { barHide(T); T.armour.dispose(); T.armMat.dispose(); T.coreMat.dispose(); }

// ------------------------------------------------------------ what a bullet can strike
// legs (plated or bare) and, while it kneels, the core; `test` is rayHit's sphere test
export function bossRays(T, test) {
  const k = T.k; for (const L of T.legs) { const P = L.ch.pts, n = P.length, r = (T.arm[L.i] > 0 ? 1.15 : 0.85) * k; for (let i = 1; i < n; i++) test(P[i], r * (1 - 0.3 * i / n)); }
  if (T.core > STAGE.close) test(coreAt(T, _p), 2.3 * k);
}
// A hit on a boss. Returns the damage done if it landed on a leg or on the open core, or -1 for the hull and eye (the caller
// carries on as for any machine, at STAGE.sealed). Host only: on a guest every machine is a puppet and hit() never gets here.
export function bossHit(T, point, dmg, mul, from) {
  const raid = T.raid, k = T.k, who = from || raid.player, mine = who === raid.player; T.lastHit = who;
  // on its knees the whole underside counts as the core. A guest's copy is never posed quite as this one is (it goes down a moment
  // later, so its hull hangs higher for a while), so for a guest's shot anything in the column under and through the hull counts.
  if (T.core > 0 && (who.remote || point.y < T.pos.y - 0.9 * k) && flat(point, T.pos) < 5.5 * k) {
    if (T.core <= STAGE.close || T.coreHit >= T.coreCap) { raid.audio.clang(point, { rate: 0.6, dur: 0.15, vol: 0.5 }); return 0; } // shutting
    const d = dmg * STAGE.coreMul(mul); T.coreHit += d; T.hp -= d; raid.fx.sparks(point, 10, [1, 0.85, 0.5]); raid.fx.impact(point, UPV, 'alien'); raid.audio.clang(point, { rate: 1.9, dur: 0.22, vol: 0.9 }); raid.audio.play('impact_alien', { pos: point, max: 140, vol: 1 });
    if (mine) raid.hud.hitmarker(T.hp <= 0, true); if (T.hp <= 0) T.die(); return d;
  }
  let li = -1, bd = 1e9; for (const L of T.legs) { const P = L.ch.pts; for (let i = 2; i < P.length; i++) { const d = P[i].distanceToSquared(point); if (d < bd) { bd = d; li = L.i; } } }
  const near = Math.sqrt(bd), onHull = point.distanceTo(T.pos) < (T.model.hitR + 0.7) * k || point.distanceTo(T.eyeWorld) < (T.model.eyeR + 0.5) * k;
  if (near > 1.5 * k && (onHull || near > 3 * k + 2)) { if (mine && T.core <= 0 && raid.time > T.hintT) { T.hintT = raid.time + 25; raid.toast('Its hull is sealed. Break the plating on its legs'); } return -1; }
  if (T.arm[li] > 0) {
    const a = dmg * STAGE.armMul(mul); T.arm[li] = Math.max(0, T.arm[li] - a); const broke = T.arm[li] <= 0; T.armFlash = 1;
    raid.fx.sparks(point, 7, SPARK); raid.audio.clang(point, { max: 220 }); if (mine) raid.hud.hitmarker(broke);
    if (broke) { const bare = T.arm.filter((v) => v <= 0).length; if (bare >= STAGE.strip && T.core <= 0) kneel(T); else if (mine && T.core <= 0) raid.toast('A leg stripped bare. One more and it goes down'); }
    T._provoke(who); return a * 0.2;
  }
  const d = dmg * mul * 0.5 * STAGE.sealed; T.hp -= d; raid.fx.impact(point, UPV, 'alien'); raid.audio.play('impact_alien', { pos: point, max: 120, vol: 0.6 }); T._provoke(who); if (T.hp <= 0) T.die(); return d;
}

// ------------------------------------------------------------ host: the stages
function kneel(T) {
  const raid = T.raid; if (T.tents) { T._release(true); T._probeEnd(10); T.openCages(); } T._razeEnd(6);
  T.setState('stunned'); T.t = T.core = STAGE.win[T.phase - 1] + STAGE.close; T.coreHit = 0; T.attack = 'idle'; T.beam.visible = false; T.beamLight.intensity = 0; raid.audio.stopLoop('beam' + T.id); kneelFx(T);
}
function rise(T) {
  T.phase = Math.min(STAGE.max, T.phase + 1); T.rage = T.phase - 1; for (let i = 0; i < 3; i++) if (T.arm[i] <= 0) T.arm[i] = Math.round(T.armMax * STAGE.regrow);
  T.core = 0; T.coreHit = 0; T.t = 0; T.hornT = 30; riseFx(T); T._summon();
}
// each frame before the machine thinks: the kneeling runs out, or shuts early once it has cost all it can
export function bossHost(T) {
  if (T.core <= 0) return; if (T.state !== 'stunned') { T.core = 0; return; }
  if (T.coreHit >= T.coreCap && T.t > STAGE.close) T.t = STAGE.close; T.core = T.t; if (T.t <= 0) rise(T);
}
// ------------------------------------------------------------ the wire
export function bossNet(T) { return [Math.round(T.arm[0]), Math.round(T.arm[1]), Math.round(T.arm[2]), T.phase, Math.round(Math.max(0, T.core) * 10) / 10]; }
// guest: s is the snapshot row, o where the boss fields start
export function bossNetApply(T, s, o) {
  if (s.length < o + 5) return; if (!T.netSeen) { T.netSeen = true; T.bands = null; } let hit = false; for (let i = 0; i < 3; i++) { const v = Math.max(0, Math.min(T.armMax, s[o + i])); if (v < T.arm[i] - 0.5) hit = true; T.arm[i] = v; }
  if (hit && T.bands) { T.armFlash = 1; if (T.raid.time > (T.netFxT || 0)) { T.netFxT = T.raid.time + 0.12; let L = T.legs[0], bd = 1e9; for (const q of T.legs) { const d = flat(q.knee, T.raid.player.pos); if (T.arm[q.i] < T.armMax && d < bd) { bd = d; L = q; } } T.raid.audio.clang(L.knee, { max: 220, vol: 0.8 }); } }
  const ph = Math.max(1, Math.min(STAGE.max, s[o + 3] | 0)), core = Math.max(0, Math.min(20, s[o + 4])), was = T.core > 0; T.phase = ph; T.rage = ph - 1;
  if (core > 0 && !was) { T.core = core; kneelFx(T); } else if (core <= 0 && was) { T.core = 0; riseFx(T); } else if (core > 0) T.core = Math.min(T.core, core);
}

// ------------------------------------------------------------ seen and heard (every device, from its own copy)
function kneelFx(T) {
  const raid = T.raid, A = raid.audio, dp = flat(raid.player.pos, T.pos); T.riseWarn = false;
  A.play('tripod_stun', { pos: T.pos, max: 700, vol: 1, rate: 0.7 }); A.horn(T.pos, { fall: true, rate: 1.25, dur: 3 });
  for (const L of T.legs) if (T.arm[L.i] <= 0) raid.fx.sparks(L.knee, 30, SPARK, true);
  if (dp < 120) raid.gfx.addShake(0.8 * (1 - dp / 120)); if (dp < 340) raid.hud.banner(T.bossName.toUpperCase() + ' KNEELS', 'Its core hangs open under the hull. Everything you have, now', false);
}
function riseFx(T) {
  const raid = T.raid, A = raid.audio, k = T.k, R = STAGE.slamR * k, dp = flat(raid.player.pos, T.pos);
  A.horn(T.pos, { rate: 1 + 0.14 * (T.phase - 1), dur: 3.4 }); A.thud(T.pos, { max: 700, vol: 1.4, rate: 0.8 }); A.play('tripod_alert', { pos: T.pos, max: 500, vol: 1 });
  raid.fx.dust(_p.set(T.pos.x, 0, T.pos.z), R * 0.5, dp < 200 ? 40 : 0, 0.34);
  // the slam: whoever stood under it to shoot the core should have stepped back when it began to shut. Walls and a roof are cover.
  for (const h of T._targets()) { if (h.dead || h.indoor) continue; const d = flat(h.pos, T.pos); if (d < R) raid.damageHuman(h, (STAGE.slam + 8 * Math.max(0, T.phase - 2)) * (1 - 0.7 * d / R), { type: 'stomp', from: T }); }
  if (dp < 130) raid.gfx.addShake(1.1 * Math.max(0.2, 1 - dp / 130)); if (dp < 340) raid.hud.banner(T.bossName.toUpperCase() + ' RISES', T.phase >= STAGE.max ? 'Its plating knits back. It calls the others in' : 'Its plating knits back. It is faster now', true);
}
// after the pose, host and guest alike
export function bossFrame(T, dt) {
  const raid = T.raid, A = raid.audio, k = T.k, lp = raid.player, dp = flat(lp.pos, T.pos), open = T.core > 0, live = open && T.core > STAGE.close && T.coreHit < T.coreCap;
  if (T.puppet && open) T.core = Math.max(0.05, T.core - dt); // counts down between snapshots; only the host's word shuts it
  // the core swells out when it kneels and draws back as it shuts
  T.coreK += ((open ? (live ? 1 : 0.4) : 0) - T.coreK) * Math.min(1, dt * 4); T.coreM.visible = T.coreK > 0.03;
  if (T.coreM.visible) { T.coreM.scale.setScalar(T.coreK * (1 + 0.06 * Math.sin(raid.time * 9))); T.coreMat.emissiveIntensity = live ? 9 + 4 * Math.sin(raid.time * 14) : 2.5;
    if (live && dp < 200 && Math.random() < dt * 22) { coreAt(T, _p); raid.fx.glow.spawn(_p.x + (Math.random() - 0.5) * 2 * k, _p.y - k, _p.z + (Math.random() - 0.5) * 2 * k, 0, -4, 0, 0.12, 0.7, 1, 0.7, 0.3, 1, 0, 5, 0.3); } }
  if (open && T.core <= STAGE.close && !T.riseWarn) { T.riseWarn = true; A.play('tripod_charge', { pos: T.pos, max: 420, jitter: 0, rate: 0.7 }); if (dp < STAGE.slamR * k + 12 && !lp.indoor) raid.hud.warn('IT IS GETTING UP — GET CLEAR', 1.6); }
  // plating: a flash when struck, and each band that lets go (or grows back) is seen and heard where it was
  T.armFlash = Math.max(0, T.armFlash - dt * 5); T.armMat.emissiveIntensity = 0.1 + 2.6 * T.armFlash;
  const sh = T.armour.shown; if (!T.bands) T.bands = sh.slice();
  for (const L of T.legs) { const n = sh[L.i], was = T.bands[L.i]; if (n === was) continue; T.bands[L.i] = n; const P = L.ch.pts[BAND_AT[Math.min(n, was)]];
    if (n < was) { const last = n === 0; raid.fx.sparks(P, last ? 30 : 14, SPARK, true); A.clang(P, last ? { rate: 0.45, dur: 1, vol: 1.4, max: 460 } : { rate: 0.7, dur: 0.5, vol: 1.1, max: 320 }); if (last) { A.play('impact_metal', { pos: P, max: 280, vol: 1, rate: 0.7 }); if (dp < 70) raid.gfx.addShake(0.25); } }
    else for (let i = 0; i < 12; i++) { const q = L.ch.pts[2 + i]; raid.fx.glow.spawn(q.x, q.y, q.z, 0, 3, 0, 0.5 * k, 0.6, 0.5, 0.9, 1, 0.5, 1, 0, 1); } }
  if (dp < 170) for (const L of T.legs) if (T.arm[L.i] <= 0 && Math.random() < dt * 5) raid.fx.sparks(L.ch.pts[2 + Math.floor(Math.random() * 12)], 2, SPARK); // a bare leg spits
  // the horn: on arrival, then every so often for as long as it walks (sooner when it hunts, higher as it angers)
  if (T.state !== 'stunned') { T.hornT -= dt; if (T.hornT <= 0) { T.hornT = T.state === 'hunt' ? 24 + Math.random() * 10 : 40 + Math.random() * 22; A.horn(T.pos, { rate: 1 + 0.14 * (T.phase - 1) }); if (dp < 420) raid.onHymn(T); } }
  bar(T, dp);
}
// a boss foot coming down, on top of the ordinary footfall
export function bossStep(T, p) { const raid = T.raid, dp = flat(p, raid.player.pos); raid.audio.thud(p, { max: 520 * T.k, vol: 1.2, rate: 1.1 - 0.2 * T.k }); if (dp >= 70 && dp < 150) raid.gfx.addShake(0.12 * (1 - dp / 150) * T.k); }

// ------------------------------------------------------------ the lobby is told
// host, as it dies: who struck the last blow goes out to every crew (open.js showEvent hands 'bossdown' to bossFelled)
export function bossDeath(T) {
  const raid = T.raid; barHide(T); raid.audio.horn(T.pos, { fall: true, rate: 0.8, dur: 5 }); if (T.puppet || !raid.ow) return;
  const who = T.lastHit, n = !who || who === raid.player ? raid.ow.myName : who.name; T.felledBy = String(n || 'a runner').slice(0, 24); raid.ow.net.send('owev', { k: 'bossdown', id: T.id, n: T.felledBy });
}
// guest: the name may come before or after the snapshot that kills its copy, so it is kept on the machine for raid.onTripodDeath too
export function bossFelled(raid, d) {
  const T = raid.tripods.find((t) => t.id === (d.id | 0)); if (!T || !T.variant || !T.puppet) return; T.felledBy = String(d.n || '').replace(/[^\w .'-]/g, '').slice(0, 24); if (!T.felledBy) return;
  if (T.state === 'dead') raid.hud.banner(T.bossName.toUpperCase() + ' FALLS', 'Felled by ' + T.felledBy + '. Alien tech lies in the wreck', false);
}

// ------------------------------------------------------------ boss bar
// One bar, built the first time a boss is near and kept inside the HUD: name and stage, health (notched where a kneeling's cap
// falls, grey while sealed and lit while the core is open), three leg plates, and a line saying what to do about it.
let B = null;
function barEl(raid) {
  const hud = raid.hud && raid.hud.el; if (!hud) return null; if (B && B.el.isConnected) return B;
  const el = document.createElement('div'); el.id = 'bossbar'; el.style.cssText = 'width:min(340px,100%);display:none;pointer-events:none;font-size:10px;letter-spacing:.14em;line-height:1.2';
  const box = 'background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.4)', notch = (x) => `<u style="position:absolute;left:${x}%;top:0;bottom:0;width:1px;background:rgba(255,255,255,.65)"></u>`;
  el.innerHTML = `<div style="display:flex;justify-content:space-between;margin-bottom:2px;white-space:nowrap"><b></b><span></span></div><div style="position:relative;height:6px;${box}"><i style="display:block;height:100%"></i>${notch(60)}${notch(20)}</div><div style="display:flex;gap:4px;margin-top:2px">${`<div style="flex:1;height:4px;${box}"><i style="display:block;height:100%"></i></div>`.repeat(3)}</div>`;
  const top = hud.querySelector('.h-top') || hud; top.insertBefore(el, top.querySelector('#guide')); // straight under the compass: it takes room (and pushes the objective down) only while a boss is near
  const c = el.children; B = { el, name: c[0].children[0], say: c[0].children[1], hp: c[1].firstChild, legs: [...c[2].children], owner: null, dp: 0, at: 0, key: '' }; return B;
}
function barHide(T) { if (B && B.owner === T) { B.owner = null; B.key = ''; B.el.style.display = 'none'; } }
function bar(T, dp) {
  const raid = T.raid, show = dp < 240 || T.target === raid.player; if (!show) { barHide(T); return; }
  const b = barEl(raid); if (!b) return; if (b.owner && b.owner !== T && b.owner.state !== 'dead' && raid.time - b.at < 0.5 && b.dp <= dp) return; // the nearer boss has it
  b.owner = T; b.dp = dp; b.at = raid.time; const open = T.core > 0, live = open && T.core > STAGE.close && T.coreHit < T.coreCap, bare = T.arm.filter((v) => v <= 0).length, need = Math.max(1, STAGE.strip - bare);
  const say = live ? 'CORE OPEN · ' + Math.ceil(T.core - STAGE.close) + 's' : open ? 'RISING — GET CLEAR' : T.state === 'stunned' ? 'STUNNED · ITS ARMOUR HOLDS' : 'SEALED · STRIP ' + (need > 1 ? need + ' LEGS' : 'ONE MORE LEG');
  const key = [T.id, T.phase, Math.ceil(T.hp / T.maxHp * 100), ...T.arm.map((v) => Math.ceil(v / T.armMax * 20)), say].join(); if (key === b.key) return; b.key = key;
  b.name.textContent = T.bossName.toUpperCase() + ' · ' + ROMAN[T.phase - 1]; b.say.textContent = say; b.say.style.color = live ? '#ffc36a' : open ? '#ff6a4a' : '';
  b.hp.style.width = Math.max(0, T.hp / T.maxHp * 100) + '%'; b.hp.style.background = live ? '#ffb24a' : '#8a949c'; b.hp.style.boxShadow = live ? '0 0 8px #ffb24a' : 'none';
  b.legs.forEach((e, i) => { const f = T.arm[i] / T.armMax; e.firstChild.style.width = f * 100 + '%'; e.firstChild.style.background = T.barCol; e.style.borderColor = f > 0 ? 'rgba(255,255,255,.4)' : '#ff4a36'; e.style.background = f > 0 ? 'rgba(0,0,0,.55)' : 'rgba(255,60,40,.4)'; });
  b.el.style.display = '';
}
