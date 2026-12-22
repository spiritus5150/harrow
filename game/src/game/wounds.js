// Wounds that matter, weight that is heard, and what is left in the magazine. Plain rules for the runner you play
// (player.js calls in; hud.js draws the small body and the wounds panel). Nothing here is simulated for the AI.
//   bleeding  light (p.bleed, as before: a bandage stops it) or heavy (a tourniquet or a trauma kit; a bandage only slows it)
//   fracture  a leg (a limp, no sprint) or an arm (sway, slow reloads), until splinted
//   head      a blow rings: blurred edges and drifting aim for a few seconds
//   pain      rises with every hit and with what is left untreated; painkillers hold it off, and let a broken leg run, badly
//   thirst    a long raid dries you out: the stamina bar shortens until you drink
// Treating anything takes time, can be interrupted, and is heard.
import { ITEMS } from './data.js';
import { bagCount } from './inv.js';

export const WD = { heavyDps: 2.6, legMul: 0.6, legPk: 0.85, armSpread: 1.6, armPk: 1.2, armReload: 1.5, conc: 9, pkT: 150, painDecay: 2.5, painBad: 55, thirstT: 24 * 60, dry: 30, dryCap: 65, heavyAt: 35, fracAt: 30, noise: 9 };
// carried weight, in four steps: how fast you move, how fast sprinting drains you, how far your feet are heard
export const ENC = [{ w: 0, n: '', sp: 1, st: 1, nz: 1 }, { w: 20, n: 'LOADED', sp: 0.95, st: 1.25, nz: 1.15 }, { w: 32, n: 'HEAVY', sp: 0.85, st: 1.6, nz: 1.4 }, { w: 44, n: 'OVERLOADED', sp: 0.7, st: 2.2, nz: 1.8, rattle: true }];
export const encOf = (kg) => { let e = ENC[0]; for (const t of ENC) if (kg >= t.w) e = t; return e; };
export const newWounds = () => ({ heavy: false, leg: false, arm: false, conc: 0, pain: 0, pk: 0, water: 100, hit: { head: 0, torso: 0, arm: 0, leg: 0 }, safeT: 0, last: null });
// where a hit landed: a bullet this device traced knows its height on the body; anything else is a fair guess
export function zoneOf(R, info) {
  if (info.head) return 'head'; if (info.type === 'fall') return 'leg'; const r = Math.random();
  if (info.type === 'bullet' && info.from && !info.from.netName && typeof R._hy === 'number') { const y = R._hy; return y > 0.86 ? 'head' : y < 0.4 ? 'leg' : r < 0.3 ? 'arm' : 'torso'; }
  return r < 0.08 ? 'head' : r < 0.5 ? 'torso' : r < 0.72 ? 'arm' : 'leg';
}
// a hit that got through (d: damage after armour). Called before the health comes off.
export function wound(p, d, info) {
  const R = p.raid, w = p.wd, t = info.type; if (R.tutorial || t === 'bleed' || t === 'rad' || t === 'heat' || t === 'beam' || t === 'choke' || !(d > 0)) return; // (smoke is a steady drain with its own warning and cough, not a blow)
  const z = zoneOf(R, info), soft = p.green ? 0.5 : 1; w.hit[z] = Math.min(100, w.hit[z] + d); w.last = z; w.pain = Math.min(100, w.pain + d * 0.8);
  let said = '';
  if (t === 'bullet' && ((d >= WD.heavyAt && Math.random() < 0.5 * soft) || (p.bleed >= 3 && Math.random() < 0.5)) && !w.heavy) { w.heavy = true; said = 'HEAVY BLEEDING — TOURNIQUET OR TRAUMA KIT'; }
  if ((t === 'bullet' && d >= WD.fracAt && Math.random() < 0.35 * soft) || (t === 'fall' && d >= 14) || ((t === 'stomp' || t === 'blast' || t === 'crush') && Math.random() < 0.3)) {
    if (z === 'leg' && !w.leg) { w.leg = true; said = 'LEG BROKEN — SPLINT IT'; } else if (z === 'arm' && !w.arm) { w.arm = true; said = 'ARM BROKEN — SPLINT IT'; } }
  if (z === 'head' || t === 'blast') { if (w.conc <= 0) R.audio.beep(3150, 1.6, { type: 'sine', vol: 0.22 }); w.conc = Math.max(w.conc, WD.conc); if (!said) said = 'YOUR EARS RING'; }
  if (said) { R.hud.warn(said, 2.6); R.hud.dirty = true; const S = R.app.save && R.app.save.data; if (S && S.seen && !S.seen.wd && said !== 'YOUR EARS RING') { S.seen.wd = 1; R.toast(R.input.padActive ? 'Press Back (View) to see what is wrong' : R.input.touch ? 'Tap the small figure by your health to see what is wrong' : 'Press J (or click the small figure) to see what is wrong'); } }
}
// once a frame while alive and up
export function woundTick(p, dt, sprint) {
  const R = p.raid, w = p.wd;
  if (w.heavy) { w.bt = (w.bt || 0) + dt; if (w.bt > 1) { w.bt = 0; p.takeDamage(WD.heavyDps * R.bleedMul, { type: 'bleed' }); } }
  w.conc = Math.max(0, w.conc - dt); if (w.pk > 0) { w.pk -= dt; if (w.pk <= 0) { R.toast('The painkillers are wearing off'); R.hud.dirty = true; } }
  const floor = (w.leg ? 40 : 0) + (w.arm ? 25 : 0) + (w.heavy ? 20 : 0); w.pain = Math.max(Math.min(100, floor), w.pain - dt * WD.painDecay);
  if (!R.tutorial) { const was = w.water; w.water = Math.max(0, w.water - dt * (100 / WD.thirstT) * (sprint ? 2 : 1)); if (was >= WD.dry && w.water < WD.dry) { R.toast('Your mouth is dry. Drink, or tire quickly.'); R.hud.dirty = true; } }
  // inside your own walls somebody who knows how sees to it all
  if (p.safe && (w.heavy || w.leg || w.arm || w.conc > 0 || w.water < 100)) { w.safeT += dt; if (w.safeT > 3) { w.safeT = 0; const had = w.heavy || w.leg || w.arm; w.heavy = w.leg = w.arm = false; w.conc = 0; w.pain = 0; w.water = 100; for (const k in w.hit) w.hit[k] = 0; if (had) R.toast('The infirmary sets you right'); R.hud.dirty = true; } } else w.safeT = 0;
}
export const hurts = (w) => w.pk <= 0 && w.pain >= WD.painBad;
// what the body lets you do just now
const _m = { speed: 1, sprint: true, spread: 1, reload: 1, cap: 100, sway: 0 }; // (one object, read at once by whoever asked: this is called every frame)
export function mods(p) {
  const w = p.wd, pk = w.pk > 0, calm = p.stimT > 0, sore = hurts(w) && !calm;
  _m.speed = w.leg ? (pk ? WD.legPk : WD.legMul) : 1; _m.sprint = !w.leg || pk; _m.spread = (w.arm ? (pk ? WD.armPk : WD.armSpread) : 1) * (sore ? 1.25 : 1) * (w.conc > 0 ? 1.3 : 1); _m.reload = w.arm ? WD.armReload : 1; _m.cap = w.water < WD.dry ? WD.dryCap : 100; _m.sway = (w.arm && !pk ? 0.5 : 0) + (w.conc > 0 ? 0.8 : 0) + (sore ? 0.3 : 0);
  return _m;
}
// what is wrong, worst first, and what in the pack would fix it (the HUD's short line and the wounds panel both read this)
export function woundList(p) {
  const w = p.wd, out = [], have = (ids) => ids.find((id) => bagCount(p.bag, id)) || null;
  if (w.heavy) out.push({ k: 'heavy', n: 'Heavy bleeding', d: 'Losing blood fast. A tourniquet or a trauma kit stops it; a bandage only slows it.', fix: ['tourniquet', 'medkit', 'bandage'], bad: 2 });
  if (p.bleed > 0) out.push({ k: 'bleed', n: 'Bleeding', d: 'A bandage stops it. Left alone it gets worse with the next hit.', fix: ['bandage', 'medkit', 'tourniquet'], bad: 1 });
  if (w.leg) out.push({ k: 'leg', n: 'Broken leg', d: 'A limp and no sprint until it is splinted. Painkillers let you run on it, badly.', fix: ['splint'], bad: 2 });
  if (w.arm) out.push({ k: 'arm', n: 'Broken arm', d: 'Your aim wanders and reloads are slow until it is splinted.', fix: ['splint'], bad: 2 });
  if (w.conc > 0) out.push({ k: 'conc', n: 'Ears ringing', d: 'A blow to the head. It passes in a few seconds.', fix: [], bad: 1 });
  if (hurts(w)) out.push({ k: 'pain', n: 'In pain', d: 'Your hands shake. Painkillers hold it off for a couple of minutes.', fix: ['pills'], bad: 1 });
  if (w.water < WD.dry) out.push({ k: 'dry', n: 'Thirsty', d: 'Your stamina bar is shorter until you drink.', fix: ['water'], bad: 1 });
  if (p.hp < p.maxHp * 0.6) out.push({ k: 'hp', n: 'Hurt', d: Math.ceil(p.hp) + ' of ' + p.maxHp + ' health.', fix: p.hp < p.maxHp * 0.45 ? ['medkit', 'bandage'] : ['bandage', 'medkit'], bad: p.hp < p.maxHp * 0.35 ? 2 : 1 });
  for (const o of out) o.use = have(o.fix); return out;
}
// the short status line under the body
export function woundLine(p) { const w = p.wd, s = []; if (w.heavy) s.push('HEAVY BLEED'); else if (p.bleed > 0) s.push('BLEEDING'); if (w.leg) s.push('LEG BROKEN'); if (w.arm) s.push('ARM BROKEN'); if (w.conc > 0) s.push('DAZED'); if (w.pk > 0) s.push('PAINKILLERS'); else if (hurts(w)) s.push('PAIN'); if (w.water < WD.dry) s.push('THIRSTY'); return s.join(' · '); }
// the new treatments (bandage, trauma kit, food and water stay in player.js and call `treated` when they finish)
export function treated(p, use) {
  const w = p.wd, R = p.raid;
  if (use === 'bandage') { if (w.heavy) { w.heavy = false; p.bleed = 2; R.toast('The bandage slows it. It is still bleeding.'); return false; } return true; } // (player.js has already stopped the light bleed by the time this is asked)
  if (use === 'medkit') { w.heavy = false; w.pain = Math.max(0, w.pain - 40); return true; }
  if (use === 'tourniquet') { w.heavy = false; p.bleed = 0; return true; }
  if (use === 'splint') { if (w.leg) { w.leg = false; w.hit.leg = Math.min(w.hit.leg, 30); } else if (w.arm) { w.arm = false; w.hit.arm = Math.min(w.hit.arm, 30); } return true; }
  if (use === 'pills') { w.pk = WD.pkT; w.conc = 0; return true; }
  if (use === 'drink') { w.water = Math.min(100, w.water + 60); return true; }
  if (use === 'eat') { w.water = Math.min(100, w.water + 10); return true; }
  return true;
}
// MED button: the most urgent thing there is something in the pack for
export function nextTreatment(p) { for (const o of woundList(p)) if (o.use && o.k !== 'hp' && o.k !== 'dry' && !(o.k === 'heavy' && o.use === 'bandage' && p.bleed > 0)) return o.use; return null; }
// ---- the magazine: nobody counts rounds in a fight. A check gives a word, not a number.
export function magWord(n, cap) { const f = cap > 0 ? n / cap : 0; return n <= 0 ? 'EMPTY' : f >= 0.95 ? 'FULL' : f >= 0.7 ? 'NEARLY FULL' : f >= 0.4 ? 'ABOUT HALF' : f >= 0.15 ? 'LOW' : 'ALMOST EMPTY'; }
// ---- ammunition: each calibre has its plain round and, some of them, a special one (data.js AMMO_ALT). What is in the
// magazine changes what the shot does: fireShot is handed a weapon definition adjusted for the round.
const _defs = new Map();
export function shotDef(def, load) { const a = ITEMS[load] && ITEMS[load].round; if (!a || load === def.ammo) return def; const k = def.item + load; let d = _defs.get(k); if (!d) { d = { ...def, of: def, dmg: def.dmg * (a.dmg || 1), noise: def.noise * (a.noise || 1), range: def.range * (a.range || 1), tripodMul: Math.min(1, def.tripodMul * (a.mach || 1)), sub: !!a.quiet }; _defs.set(k, d); } return d; }
export const roundsFor = (def) => [def.ammo].concat(Object.keys(ITEMS).filter((id) => ITEMS[id].round && ITEMS[id].round.of === def.ammo));
