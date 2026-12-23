// c12 THE HARROW — the host's book-keeping for the run (c12.js is the script; this is what decides when its beats fire).
// The director has the line, the crowd, the loads and the people; what it has not got is the mission's own argument:
// a column that walks at a pace set by what is on its back, a tail the rays reach first, a toll, a field worked by
// gatherers. All of that is decided here, on the host only, four times a second, and SAID through events
// (`D.emit('event', 'c12_…')`) so that everything a guest must see is an ordinary numbered action in c12.js.
// Nothing here allocates per frame; nothing here draws.
import { NUMBERS } from '../lore.js';

export const G = {
  LINE_Z0: 386, LINE_Z1: -14, SPEED: 0.8, KILL: 40, // the front is at z 360 when the cutscene ends (32 s at 0.8 m/s); it halts with the band 2 m short of the tunnel portal
  VF: 0.905, // the column's full pace, m/s: with nothing taken off its back it walks at 75 % of this (0.68), and the line (0.8) catches its tail on the allotments
  BAND: 34, // a walker this close in front of the machines is in the rays (the runner's own band is KILL: the column gets 6 m of mercy)
  DEPART: 14, // seconds from control to the column setting off
  LANE: -5.4, MOUTH: -56, // the west pavement; the tunnel portal
};
// where the leader walks, in order. `stop`: she waits there for something (the toll); `allot`: from here on she goes only on the runner's lead
const LK = 2.6;
export const WPS = [
  { id: 'a', at: [G.LANE, 200] }, { id: 'b', at: [G.LANE, 160] }, { id: 'c', at: [G.LANE, 120] }, { id: 'd', at: [G.LANE, 88] }, { id: 'toll', at: [0, 63.5], stop: 'toll' },
  { id: 'br1', at: [0, 44] }, { id: 'br2', at: [0, 29], route: 'bridge' },
  /* the lock gate is 108 m further than the bridge: they run the bank (LK × their pace), or the line would have them all; it still gains fifty metres */
  { id: 'lk1', at: [40, 57], fast: LK }, { id: 'lk2', at: [60, 53.6], fast: LK }, { id: 'lk3', at: [60, 34.4], fast: LK }, { id: 'lk4', at: [30, 22], fast: LK }, { id: 'lk5', at: [0, 20], route: 'lock', fast: LK },
  { id: 'al1', at: [0, 6], allot: true }, { id: 'al2', at: [0, -20], allot: true }, { id: 'al3', at: [0, -49.5], allot: true, last: true },
];
const IDX = Object.fromEntries(WPS.map((w, i) => [w.id, i]));
const ROUTE = { bridge: ['a', 'b', 'c', 'd', 'toll', 'br1', 'br2', 'al1', 'al2', 'al3'], lock: ['a', 'b', 'c', 'd', 'toll', 'lk1', 'lk2', 'lk3', 'lk4', 'lk5', 'al1', 'al2', 'al3'] };
export const CPS = { 1: { at: [G.LANE, 236], wp: 'a' }, 2: { at: [G.LANE, 150], wp: 'c' }, 3: { at: [0, 70], wp: 'toll' }, 4: { at: [0, 27], wp: 'al1' } }; // where the column's head stands when a try starts from that checkpoint
export const STRETCHERS = ['st1', 'st2', 'st3'], SACKS = ['sk1', 'sk2', 'sk3', 'sk4', 'sk5', 'sk6'], REAVERS = ['rv1', 'rv2', 'rv3', 'rv4', 'rv5', 'rv6'];
export const VIGIL_PTS = [[-20, 20], [16, 4], [-14, -18], [12, -40], [-18, -30], [18, -8]], BELL_E = [72, 2], BELL_W = [-72, -6];

const clampN = (v, a, b) => Math.max(a, Math.min(b, Math.round(+v || 0)));
// who walks: the Burrow and the Battery as the save has them. Two of the Burrow and one of the Battery are on stretchers, not on their feet.
export function muster(D) {
  const f = (n) => D.flag(n), souls = clampN(f('souls') ?? 30, 6, 62), bat = clampN(f('battery') ?? 6, 0, 10);
  return { souls, bat, walkB: Math.max(4, souls - 2), walkR: Math.max(0, bat - 1) };
}

// ---- start (or start again from a checkpoint): called once, from the opening beat, on the host
export function begin(D, R) {
  const cp0 = +D.flag('cp') || 0, cp = cp0 === 1 ? 0 : cp0, M = muster(D), S = D.c12 = { /* (checkpoint 1 is "control, at the muster": the same start as a first try, without the cutscene) */
    t: 0, acc: 0, cp, phase: cp >= 1 ? 'walk' : 'cut', depT: cp >= 2 ? 3 : G.DEPART, out: M.walkB + M.walkR, bat0: M.walkR, souls0: M.souls, batt0: M.bat,
    pace: -1, cmd: '', wi: 0, route: 'bridge', toll: cp >= 4 ? 'done' : '', tollAsk: false, across: false /* (from checkpoint 4 it is said on the first tick: the Bellman and the flyer come with it) */, rocket: false, inT: 0, colDone: false, ended: false, failed: false,
    st: {}, colSacks: 0, thru: 0, burnT: 0, warnT: 0, shots: 0, fight: null, rvDown: 0, rvGone: cp >= 4, bell: 0, bellT: 0, vig: 0, vigT: 0, seenT: 0, strikeT: 0, cenT: 6, cenK: 0, giveT: 0, still: 0, lx: 0, lz: 0, lost: 0, inN: 0, cps: cp, said: {},
  };
  for (const id of STRETCHERS) S.st[id] = 'ground';
  if (cp >= 1) { // what the checkpoint remembered
    const g = (n, d) => { const v = D.flag('c12_' + n); return v === undefined || v === null ? d : v; };
    S.out = clampN(g('out', S.out + 3) - 3, 1, 80); /* (Odile's number has the three on stretchers in it and this one has not: read back whole, "six in ten" was of three more people at every checkpoint, and a run that had been passing was lost for it) */ S.bat0 = Math.min(clampN(g('bat0', S.bat0), 0, 10), clampN(g('batn', 10), 0, 10)); /* (the first `bat0` of the rebuilt column are the riflemen who were still alive) */ S.colSacks = clampN(g('cs', 2), 0, 2); S.thru = clampN(g('thru', 0), 0, 6); S.lost = clampN(g('lostn', 0), 0, 80);
    const s = String(g('sts', 'ccc')); STRETCHERS.forEach((id, i) => { S.st[id] = s[i] === 'x' ? 'lost' : s[i] === 's' ? 'safe' : 'col'; });
    const r = g('route', 'bridge'); S.route = r === 'lock' ? 'lock' : 'bridge'; if (cp >= 3 && cp < 4) S.toll = '';
    S.wi = ROUTE[S.route].indexOf(CPS[cp] ? CPS[cp].wp : 'a'); if (S.wi < 0) S.wi = 0;
  }
  // numbers the script's `if`s read (set before the actions that follow in the same beat)
  S.need = Math.ceil(S.out * NUMBERS.c12.passPct / 100); const alive = cp >= 1 ? Math.max(clampN(D.flag('c12_alive') ?? S.out, 1, 80), Math.min(S.out, S.need + Math.max(6, Math.round(S.out * 0.16)))) : S.out; S.n0 = alive; /* (a try that begins one death from the end is not a try: from a checkpoint there are always a few to lose) */ const tries = cp >= 2 ? clampN(D.flag('c12_tr'), 0, 9) : 0; if (cp >= 2) D.setFlag('c12_tr', tries + 1, true); D.setFlag('c12_need', S.need, false); S.batN = cp >= 1 ? clampN(D.flag('c12_batn') ?? S.bat0, 0, S.bat0) : S.bat0;
  D.setFlag('c12_n', alive, false); D.setFlag('c12_loose', cp >= 1 ? clampN(D.flag('c12_ls') ?? 0, 0, 4) : 6, false);
  for (const id of STRETCHERS) D.setFlag('c12_' + id, S.st[id], false);
  if (cp < 1) { D.setFlag('c12_out', S.out + 3, true); D.setFlag('c12_in', S.out + 3, true); } // "We set out": the walkers and the three who are carried ("We have" is written at the count; until then it is everybody)
  // the line starts where it had got to, never nearer the tail than is fair
  const head = CPS[cp] ? CPS[cp].at[1] : 236, fz = cp >= 1 ? Math.max(+D.flag('c12_fz') || 0, head + 90 + 0.2 * (head - 27)) /* (enough for a runner who carries someone from here on to bring most of them in: a checkpoint is never one that is already lost) */ + 9 * Math.min(4, tries) /* (and each time it is lost from the same place, eleven seconds more) */ : cp0 === 1 ? G.LINE_Z0 - 26 : G.LINE_Z0; S.fz = fz;
  D.marks.c12_tmp = R.player.pos.clone().set(0, 0, fz);
  { const a = R.world.anchor && R.world.anchor('spire'), B = a && R.world.buildings[a.bi]; if (B && !B.razed) R.razeBuilding(B, null, false, true); } // (c12_fx stands its own church there, one whose spire can lean: the level's is taken down before the first frame)
  if (R.x && R.x.fired) R.x.fired.pall = true; // (the black smoke's first-time radio line is Tomas's, and he is dead)
  S.shots = R.player.stats ? R.player.stats.shots | 0 : 0;
  S.lineSp = G.SPEED; S.rayT = 2;
  D.bg.push({ age: 0, max: 1e9, done(dt) { if (D.dead || R.over) return true; S.acc += dt; if (R.x) R.x.attention = 0; // (nothing here is listening for you: the whole district already knows; no hunters are called in by the noise of the line itself)
    // the line's pace is the mission's clock, so it is held here and not left to the machines: one that is firing walks at a quarter of its order, and is ordered four times as fast
    if (S.lineSp > 0) for (let i = 0; i < 5; i++) { const C = D.ctl('harrow#' + i); if (C && C.path) C.spd = S.lineSp * (C.T.attack === 'charge' || C.T.attack === 'fire' ? 4 : 1); } if (S.acc >= 0.25) { const d = S.acc; S.acc = 0; try { tick(D, R, S, d); } catch (e) { if (!S.err) { S.err = 1; console.warn('[director] c12 tick: ' + (e.stack || e.message)); } } } return false; } });
}

const npc = (D, id) => { const A = D.actors[id]; return A && A.npc && !A.npc.dead ? A.npc : null; };
const say = (D, ev) => D.emit('event', 'c12_' + ev);
const once = (D, S, ev) => { if (S.said[ev]) return false; S.said[ev] = 1; say(D, ev); return true; };
function runners(R, out) { out.length = 0; const p = R.player; if (!p.dead) out.push(p); const c = R.coop; if (c) for (const o of c.list) if (o.net && !o.dead) out.push(o); return out; }
const _rs = [], _pick = [];
function carrier(R, L) { if (L.by === null) return null; if (L.by === '') return R.player; const c = R.coop; return (c && c.partners.get(L.by)) || null; }
function inSmoke(R, x, z, pad) { const cl = R.x && R.x.clouds; if (!cl) return false; for (const c of cl) if (c.pall && Math.hypot(c.x - x, c.z - z) < c.r + pad) return true; return false; }
function burn(D, C, list) { if (!list.length) return; C.kill(list, 'burn'); D._send({ k: 'ck', id: C.id, how: 'burn', a: list.slice() }); }
function fall(D, C, list) { if (!list.length) return; C.kill(list, 'fall'); D._send({ k: 'ck', id: C.id, how: 'fall', a: list.slice() }); }

export function pctNow(S, alive) { return Math.round(100 * alive / Math.max(1, S.out)); }

function tick(D, R, S, dt) {
  S.t += dt; const C = D.crowds.col, od = npc(D, 'odile'); if (!C || !od || S.ended || S.failed) return; if (D.cs) return; // (a cutscene holds everything)
  if (S.phase === 'cut') { S.phase = 'muster'; S.t = 0; }
  const Ln = D.x.lines.find((l) => l.id === 'harrow'); if (Ln) S.fz = Ln.az + Ln.uz * Ln.front; const fz = S.fz, P = runners(R, _rs), X = D.x;
  if (S.lineSp > 0 && !S.lastIn && (S.rayT -= dt) <= 0) { S.rayT = 1; for (let i = 0; i < 5; i++) { const c = D.ctl('harrow#' + i); if (c && !c.fire && !(i === 2 && S.strikeT > 3.5)) { say(D, 'ray' + i); break; } } } // (a skipped cutscene, or the centre machine after it has reached out: the rays go down again)
  // ---- the column: where it is, who is left
  let head = 1e9, tail = -1e9, alive = 0, bat = 0, thru = 0; for (let i = 0; i < C.n; i++) { if (!C.alive(i)) continue; const z = C.curZ[i]; alive++; if (i < S.bat0) bat++; if (z < head) head = z; if (z > tail) tail = z; if (z < G.MOUTH - 1.5) thru++; }
  S.alive = alive; S.batN = bat; S.head = head; S.tail = tail; S.inN = thru;
  // ---- the rays: whoever of the column is inside the band burns, the rearmost first, one every second and a half (and at once if the machines are on top of them)
  S.burnT -= dt; _pick.length = 0; let worst = -1, wz = -1e9;
  for (let i = 0; i < C.n; i++) { if (!C.alive(i)) continue; const z = C.curZ[i]; if (z > fz - 10) _pick.push(i); else if (z > fz - G.BAND && z > wz) { wz = z; worst = i; } }
  if (worst >= 0 && S.burnT <= 0 && _pick.length < 4) { _pick.push(worst); S.burnT = 1.6; } if (_pick.length) { burn(D, C, _pick); S.lost += _pick.length; if (!S.said.first) once(D, S, 'first'); }
  S.warnT -= dt; if (alive && tail > fz - G.BAND - 13 && S.warnT <= 0) { const deep = tail > fz - G.BAND; S.warnT = deep ? 14 : 26; if (deep && !S.said.deep) S.said.deep = 1; say(D, deep ? 'tail_in' : 'tail_near'); } else if (alive && tail > fz - G.BAND && !S.said.deep) { S.said.deep = 1; S.warnT = 14; say(D, 'tail_in'); } // (a quarter of a minute before the first of them burns, and again when they do; not every seven seconds of the road)
  // ---- the street comes down where the rays are, forty metres in front of the machines and not under their feet: house by house, left to right
  if ((S.rzT = (S.rzT || 0) - dt) <= 0) { let b = null; for (const B of R.world.buildings) if (!B.razed && fz - B.z < 34 && fz - B.z > -30 && Math.abs(B.x) < 130 && R.canRaze(B) && (!b || B.x > b.x)) b = B; if (b) { S.rzT = 0.9; let T = null, bd = 1e9; for (let i = 0; i < 5; i++) { const q = D.tripod('harrow#' + i); if (q) { const d = Math.abs(q.pos.x - b.x); if (d < bd) { bd = d; T = q; } } } R.razeBuilding(b, T); R.addFire(b.x + b.hx, b.z, 60); R.addFire(b.x - b.hx, b.z + b.hz, 60); } }
  { const n = fz < 40 ? 3 : fz < 130 ? 2 : fz < 250 ? 1 : 0; if (n > (S.nearN || 0)) { S.nearN = n; say(D, 'near' + n); } if (fz < 74 && !S.said.bridgedown && S.across) once(D, S, 'bridgedown'); }
  // ---- loads: what the line reaches on the ground is gone; what a runner carries into the tunnel is through
  for (const id of STRETCHERS) { const L = X.loads[id], st = S.st[id]; if (!L) continue; const who = carrier(R, L);
    if (who) { if (st !== 'held') setSt(D, S, id, 'held'); if (who.pos.z < G.MOUTH - 1) { setSt(D, S, id, 'safe'); say(D, 'thru_' + id); } }
    else if (L.on) { if (st !== 'col') setSt(D, S, id, 'col'); } // (on a bearer's shoulders: a runner lifts it straight off them)
    else { if (st !== 'ground') { setSt(D, S, id, 'ground'); S['g_' + id] = S.t; }
      if (L.z > fz - 30) { setSt(D, S, id, 'lost'); say(D, 'lost_' + id); }
      else if (S.phase !== 'muster' && Math.hypot(L.x - od.pos.x, L.z - od.pos.z) < 9 && S.t - (S['g_' + id] || -9) > 2.5) { setSt(D, S, id, 'col'); say(D, 'take_' + id); } } } // the column comes up to where it was set down, and has them again
  let loose = 0, nearToll = 0; for (const id of SACKS) { const L = X.loads[id]; if (!L) continue; const who = carrier(R, L); loose++;
    if (who) { if (who.pos.z < G.MOUTH - 1) { S.thru++; loose--; say(D, 'thru_' + id); } else if (Math.hypot(who.pos.x, who.pos.z - 56) < 16) nearToll++; }
    else if (L.z > fz - 30) { loose--; say(D, 'lost_' + id); if (!(S.t - S.skT < 30)) { S.skT = S.t; say(D, 'sacklost'); } } else if (Math.hypot(L.x, L.z - 56) < 16) nearToll++; }
  S.loose = loose; const canPay = S.colSacks + nearToll >= 2; if (canPay !== S.canPay) { S.canPay = canPay; D.setFlag('c12_canpay', canPay, false); }
  // ---- the pace: 75 % with all three on its back, 8 % back for each one that is not
  let off = 0; for (const id of STRETCHERS) if (S.st[id] !== 'col') off++; if (S.phase === 'muster') off = 0;
  if (off !== S.pace) { S.pace = off; S.cmd = ''; D.setFlag('c12_pace', off, false); say(D, 'pace' + off); }
  if (S.colSacks !== S.csShown || S.thru !== S.thShown) { S.csShown = S.colSacks; S.thShown = S.thru; D.setFlag('c12_sk', S.colSacks + S.thru, false); say(D, 'sk' + (S.colSacks + S.thru)); }
  if (alive !== S.alShown) { S.alShown = alive; if (alive + 0 < S.n0 || S.said.count) { S.said.count = 1; D.setFlag('c12_alive_now', alive, false); say(D, 'count'); const k = alive <= S.need + 2 ? 2 : alive <= S.need + 7 ? 1 : 0; if (k > (S.thin || 0) && alive < S.out && alive >= S.need) { S.thin = k; say(D, 'thin'); } } } // (told before it is lost, twice, with both numbers)
  // ---- fail: fewer than six in ten can now arrive
  if (pctNow(S, alive) < NUMBERS.c12.passPct && !S.failed) { S.failed = true; say(D, 'fail'); return; }
  // ---- the muster: the loads lie in the road for a quarter of a minute; then the column lifts what is left of the stretchers, and two sacks, and goes
  if (S.phase === 'muster') { if (S.t < S.depT) return; S.phase = 'walk';
    for (const id of STRETCHERS) if (S.st[id] === 'ground' && X.loads[id]) { setSt(D, S, id, 'col'); say(D, 'take_' + id); }
    if (S.cp < 1) { let k = 0; for (const id of SACKS) { const L = X.loads[id]; if (k < 2 && L && L.by === null) { k++; say(D, 'col_' + id); } } S.colSacks = k; }
    say(D, 'depart'); return; }
  // ---- checkpoints as the head passes
  if (S.cps < 2 && od.pos.z < 150) checkpoint(D, S, 2, alive, bat, loose); else if (S.cps < 3 && od.pos.z < 70) checkpoint(D, S, 3, alive, bat, loose); else if (S.cps < 4 && S.across) checkpoint(D, S, 4, alive, bat, loose);
  // ---- the toll
  if (!S.said.rise && S.cp < 3 && P.some((p) => p.pos.z < 100 && p.pos.z > 70)) once(D, S, 'rise');
  if (!S.toll && !S.tollAsk && S.t > (S.cp >= 3 ? 7 : 0) /* (a retry that starts at the rise: first the road, then the question) */ && (od.pos.z < 66 || P.some((p) => p.pos.z < 70 && p.pos.z > 52 && Math.abs(p.pos.x) < 12))) { S.tollAsk = true; say(D, 'toll'); }
  if (!S.toll && S.tollAsk) { const c = D.flag('c12_toll'); if (c === 'pay') { S.toll = 'done'; S.colSacks = Math.max(0, S.colSacks - 2); say(D, 'paid'); } else if (c === 'fight') { S.toll = 'fight'; S.fight = { t: 0, kT: 5, lT: 7, sT: 0 }; say(D, 'fight'); } else if (c === 'lock') { S.toll = 'done'; S.route = 'lock'; S.cmd = ''; say(D, 'lockway'); } }
  if (S.toll === 'fight') fight(D, R, S, C, od, P, dt);
  if (!S.rvGone && fz - 54 < 62) { S.rvGone = true; if (S.toll === 'fight' || !S.toll) { S.toll = 'done'; D.setFlag('c12_toll', D.flag('c12_toll') || 'fled', false); } say(D, 'rvflee'); } // nobody holds a bridge with that sixty metres off
  // ---- across the canal: the open ground, and what works it
  if (!S.across && od.pos.z < 33) { S.across = true; say(D, 'across'); }
  if (S.across && !S.colDone) field(D, R, S, C, od, P, dt, alive);
  // ---- the leader: which waypoint, at what pace, or stopped
  const rt = ROUTE[S.route]; let hold = false; const wp = WPS[IDX[rt[Math.min(S.wi, rt.length - 1)]]];
  if (S.phase === 'walk') {
    if (Math.hypot(od.pos.x - wp.at[0], od.pos.z - wp.at[1]) < 2.4) { if (wp.stop === 'toll' && S.toll !== 'done') hold = true; else if (wp.last) { S.phase = 'in'; S.inT = 0; say(D, 'in'); } else { S.wi++; S.cmd = ''; } }
    if (wp.stop === 'toll' && S.toll === 'fight') hold = true;
    if (S.across) { let lead = -1e9, low = false; for (const p of P) { if (p.pos.z > lead) lead = p.pos.z; if (p.crouch || (p.h && p.h.crouch)) low = true; } if (low || lead > od.pos.z + 7) hold = true; if (hold && !S.said.holdhint && lead > od.pos.z + 7) once(D, S, 'holdhint'); S.low = low; }
    if (!S.rocket && od.pos.z < -29) { S.rocket = true; say(D, 'rocket'); }
    const w2 = WPS[IDX[rt[Math.min(S.wi, rt.length - 1)]]], cmd = S.phase !== 'walk' ? S.cmd : hold ? 'stop' : 'go_' + w2.id + '_' + S.pace; if (cmd !== S.cmd) { S.cmd = cmd; say(D, cmd === 'stop' ? (S.low ? 'down' : 'stop') : cmd); } S.moving = cmd !== 'stop';
  }
  // ---- into the tunnel: they file in; the count is taken when the last of the living is through
  if (S.phase === 'in') { S.inT += dt; S.moving = true; if ((S.qT = (S.qT || 0) - dt) <= 0) { S.qT = 1.2; say(D, 'queue'); }
    if (!S.colDone && (thru >= alive || S.inT > 75)) { S.colDone = true; result(D, S, C, alive, bat); say(D, 'coldone'); } }
  if (S.colDone && !S.lastIn && P.length && P.every((p) => p.pos.z < G.MOUTH - 1)) { S.lastIn = true; D.setFlag('c12_last', true, false); say(D, 'last'); if (Ln && fz > G.LINE_Z1 + 30) S.lineSp = 2.2; } // (everyone is in: it does not make you wait for it)
  if (S.lastIn && !S.halted && (fz <= G.LINE_Z1 + 5 || !Ln || Ln.done)) { S.halted = true; S.lineSp = 0; say(D, 'halt'); }
}
function setSt(D, S, id, v) { S.st[id] = v; D.setFlag('c12_' + id, v, false); }

// the bridge fight: the Reavers shoot at whoever stands in the road; the Battery answers; three down and they break
function fight(D, R, S, C, od, P, dt) {
  const F = S.fight, p = R.player; F.t += dt; if ((F.sT -= dt) <= 0) { F.sT = 0.9; say(D, F.t % 3 < 1.5 ? 'shot_a' : 'shot_b'); }
  for (const q of P) if (q === p && !p.crouch && Math.abs(p.pos.x) < 10 && p.pos.z > 54 && p.pos.z < 84) { p.takeDamage(22 * dt, { type: 'shot' }); if (!S.said.fwarn) once(D, S, 'fwarn'); }
  let hit = -1; const shots = p.stats ? p.stats.shots | 0 : 0; if (shots > S.shots) { const cam = R.gfx.camera, e = cam.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10]; let best = 0.994; // (a shot that was aimed at one of them, within about six degrees)
    for (let i = 0; i < REAVERS.length; i++) { const n = npc(D, REAVERS[i]); if (!n) continue; const dx = n.pos.x - cam.position.x, dy = n.pos.y + 1.2 - cam.position.y, dz = n.pos.z - cam.position.z, d = Math.hypot(dx, dy, dz); if (d > 90 || d < 1) continue; const dot = (dx * fx + dy * fy + dz * fz) / d; if (dot > best) { best = dot; hit = i; } } }
  S.shots = shots;
  if (hit < 0 && S.batN > 0 && (F.kT -= dt) <= 0) { F.kT = 6.5; for (let i = 0; i < REAVERS.length; i++) if (npc(D, REAVERS[i])) { hit = i; break; } }
  if (hit >= 0) { say(D, 'rvdie_' + REAVERS[hit]); const n = npc(D, REAVERS[hit]); if (n) n.c12down = true; S.rvDown++; }
  if ((F.lT -= dt) <= 0) { F.lT = 8; const a = S.alive <= S.need + 3 ? null : /* (never the last few: the line may end the night, a stray shot may not) */ C.pick(od.pos.x, od.pos.z, 7, null); if (a && a.length) { fall(D, C, [a[0]]); S.lost++; } } // the fight costs the column too
  if (S.rvDown >= 3) { S.toll = 'done'; S.rvGone = true; say(D, 'break'); }
}

// the allotments: the Bellman on its round, the flyer's light, a canister every sixteen seconds
function field(D, R, S, C, od, P, dt, alive) {
  const T = D.tripod('bellman'), p = R.player;
  if (T && T.sc && T.state !== 'dead') { if (!T.sc.path && (S.bellT -= dt) <= 0) { S.bellT = 11; /* (it stands at the end of its beat a while: that is the gap) */ S.bell ^= 1; say(D, S.bell ? 'bell_w' : 'bell_e'); }
    const dh = Math.min(Math.hypot(T.pos.x - od.pos.x, T.pos.z - od.pos.z), Math.hypot(T.pos.x - p.pos.x, T.pos.z - p.pos.z)); if (dh > 70) S.bwS = false; else if (dh < 58 && !S.bwS && T.sc.path) { S.bwS = true; say(D, 'bell_warn'); } // (once for each crossing)
    if (S.moving && alive && (S.btT = (S.btT || 0) - dt) <= 0 && C.near(T.pos.x, T.pos.z, 17) > 0) { S.btT = 4; S.lost += Math.min(2, C.near(T.pos.x, T.pos.z, 17)); say(D, 'bell_take'); }
    // the runner: down in the beans it walks over you; on your feet within seven metres of it for half a second, it does not
    if (!p.dead && !p.crouch && Math.hypot(T.pos.x - p.pos.x, T.pos.z - p.pos.z) < 7) { S.bkT = (S.bkT || 0) + dt; if (S.bkT > 0.5) { R.hud.warn('THE BELLMAN HAD YOU STANDING', 3); p.takeDamage(9999, { type: 'stomp' }); } } else S.bkT = 0; }
  const A = D.actors.vigil, v = A && A.al; if (v && !v.dead) { if (!v.goTo && (S.vigT -= dt) <= 0) { S.vigT = 0.6; S.vig = (S.vig + 1) % VIGIL_PTS.length; say(D, 'vig_' + S.vig); }
    // its light on people who are moving, with no smoke over them: a second and a half of that, and the nearest machine of the line reaches out
    let sx = 0, sz = 0, seen = false; if (S.moving && alive) { const a = C.pick(v.pos.x, v.pos.z, 8.5, null); if (a && a.length && !inSmoke(R, C.curX[a[0]], C.curZ[a[0]], 4)) { seen = true; sx = C.curX[a[0]]; sz = C.curZ[a[0]]; } }
    if (!seen && !p.dead && !p.crouch && p.speedNow > 0.6 && Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) < 8 && !inSmoke(R, p.pos.x, p.pos.z, 4) && p.pos.z < 30 && p.pos.z > -54) { seen = true; sx = p.pos.x; sz = p.pos.z; }
    S.seenT = seen ? S.seenT + dt : Math.max(0, S.seenT - dt); S.strikeT -= dt;
    // fair warning first: the light has them (a line on the screen, the flyer's whine); get them down or into the smoke inside three seconds and nothing comes of it
    if (!S.vw && seen && S.seenT > 1.2 && S.strikeT <= 0) { S.vw = 3; say(D, 'vig_warn'); }
    else if (S.vw > 0) { S.vw -= dt; if (S.seenT <= 0.2) { S.vw = 0; S.strikeT = 2; say(D, 'vig_lost'); } else if (S.vw <= 0 && seen) { S.vw = 0; S.seenT = 0; S.strikeT = 12; S.hitT = 0.9; S.hx = sx; S.hz = sz; D.marks.c12_tmp.set(sx, 0, sz); say(D, 'strike'); } else if (S.vw <= 0) S.vw = 0.25; }
    if (S.hitT > 0 && (S.hitT -= dt) <= 0) { const a = C.pick(S.hx, S.hz, 4.5, null) || []; a.length = Math.min(a.length, 3); burn(D, C, a); S.lost += a.length; if (!p.dead && Math.hypot(p.pos.x - S.hx, p.pos.z - S.hz) < 3.5) p.takeDamage(70, { type: 'burn' }); } }
  if ((S.cenT -= dt) <= 0 && Math.abs(od.pos.x) > 6) S.cenT = 3; /* (the canisters fall beside the road, never on a column still coming back to it from the lock gate) */
  if (S.cenT <= 0) { S.cenT = 16; const side = S.cenK++ & 1 ? 1 : -1, z = Math.max(-44, Math.min(24, od.pos.z - 7)); D.marks.c12_tmp2 = D.marks.c12_tmp2 || p.pos.clone(); D.marks.c12_tmp2.set(side * 13.5, 0, z); say(D, 'canister'); }
}

function checkpoint(D, S, n, alive, bat, loose) {
  S.cps = n; const f = (k, v) => D.setFlag('c12_' + k, v, true); f('alive', alive); f('batn', bat); f('out', S.out + 3); f('bat0', S.bat0); f('cs', S.colSacks); f('thru', S.thru); f('ls', Math.min(4, loose)); f('lostn', S.lost); f('tr', 0); f('fz', Math.round(S.fz)); f('route', S.route);
  f('sts', STRETCHERS.map((id) => (S.st[id] === 'lost' ? 'x' : S.st[id] === 'safe' ? 's' : 'c')).join('')); D.emit('event', 'c12_cp' + n);
}
// the count at the tunnel: what the board will say (written to the save here, once, so a retry can never count a sack twice)
function result(D, S, C, alive, bat) {
  const sv = (k, v) => D.setFlag(k, v, true), okSt = (id) => S.st[id] === 'col' || S.st[id] === 'safe' || S.st[id] === 'held' || S.st[id] === 'offer';
  const souls = (alive - bat) + (okSt('st1') ? 1 : 0) + (okSt('st2') ? 1 : 0), battery = S.batt0 > 0 ? bat + (okSt('st3') ? 1 : 0) : 0, sacks = S.colSacks + S.thru, pct = Math.max(NUMBERS.c12.passPct, Math.min(100, pctNow(S, alive)));
  sv('souls', souls); sv('battery', battery); sv('c12pct', pct); sv('c12_in', souls + battery); sv('rations', Math.round(((+D.flag('rations') || 0) + sacks * NUMBERS.c12.sackDays) * 10) / 10);
  D.setFlag('c12_rs', souls, false); D.setFlag('c12_rb', battery, false); D.setFlag('c12_rk', sacks, false); S.res = { souls, battery, sacks, pct };
}
