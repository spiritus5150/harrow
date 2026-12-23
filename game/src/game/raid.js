import * as THREE from 'three';
import { Assets } from '../core/assets.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Tripod, Drone } from './tripod.js';
import { Rival } from './rivals.js';
import { ITEMS, WEAPONS, LOOT_NAMES } from './data.js';
import { BOSSES } from './opendata.js';
import { LEVELS, TUTORIAL, pagePick, pageShow } from './story.js';
import { bagAdd, bagCount, bagValue } from './inv.js';
import { mulberry32 } from './world.js';
import { Coop } from './coop.js';
import { knifeInteract, knifeStrike } from './knife.js';
import { Extras } from './extras.js';
import { Aliens } from './aliens.js';
import { perks, rep as magpieRep } from './people.js';
import { figureGeo } from './tripodmodel.js';
import { Open } from './open.js';
import { SELF, stripKit } from './safety.js';
import { Mats } from '../core/assets.js';
import { Director } from './director/index.js';
import { stockVoice } from './tips.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _hit = {};
const SFX_PRELOAD = ['step_concrete', 'step_dirt', 'step_wood', 'pistol_shot', 'smg_shot', 'carbine_shot', 'shotgun_shot', 'rifle_shot', 'amr_shot', 'dry_fire', 'reload_mag_out', 'reload_mag_in', 'reload_bolt', 'shotgun_pump', 'shell_casing', 'impact_concrete', 'impact_metal', 'impact_flesh', 'impact_alien', 'bullet_whiz', 'hurt_thud', 'tripod_step', 'tripod_hymn', 'tripod_alert', 'tripod_charge', 'tripod_beam_loop', 'tripod_beam_end', 'tripod_servo_loop', 'tripod_stun', 'tripod_death', 'drone_loop', 'drone_alert', 'drone_die', 'loot_open_crate', 'loot_open_metal', 'loot_zipper', 'item_pickup', 'item_rare', 'item_equip', 'bandage', 'medkit', 'detected_sting', 'objective_update', 'geiger_tick', 'heartbeat_loop', 'explosion', 'emp_blast', 'flare_ignite', 'hatch_open', 'radio_blip', 'ui_click', 'ui_type', 'thunder', 'distant_gunfire', 'metal_stress', 'fire_loop'];

const RAZE_DMG = 35; // health lost by whoever is still inside when a building comes down
const RAD_R = 11, RAD_MIN = 3, RAD_MAX = 12; // radiation under a Tripod: metres from its centre, health a second at the edge and dead centre
export class Raid {
  constructor(app, mission, loadout, opts = {}) {
    this.opts = opts; this.coop = null; this.seed = opts.seed !== undefined ? opts.seed : Math.floor(Math.random() * 1e6); this.rng = mulberry32(this.seed + 77);
    this.app = app; this.gfx = app.gfx; this.audio = app.audio; this.fx = app.fx; this.hud = app.hud; this.input = app.input;
    this.mission = mission; this.levelId = mission.level; this.def = { ...LEVELS[mission.level], ...(mission.def || {}) }; this.loadout = loadout; this.tutorial = !!mission.tutorial;
    this.time = 0; this.timeTotal = mission.time || 0; this.timeLeft = this.timeTotal; this.over = false; this.uiOpen = false; this.heatNear = 0; this.pathBudget = 1;
    this.tripods = []; this.drones = []; this.rivals = []; this.squads = []; this.gadgets = []; this.tempFires = []; this.dynamic = []; this.useSites = [];
    this.tier = Math.max(0, mission.chapter - 1); this.bleedMul = loadout.bleedMul || 1; this.rivalAggro = 0;
    this.stepI = 0; this.progress = 0; this.done = false; this.radioQ = []; this.radioT = 0; this.musicState = ''; this.combatT = 0; this.sweep = false; this.kills = {}; this.notes = []; this.interT = 0; this.inter = null; this.ambT = 6;
    const night = this.def.env === 'night' || this.def.env === 'storm'; this.darkMul = night ? 0.72 : 1; this.darkMulInv = night ? 1.25 : 1;
    this.tut = this.tutorial ? { i: 0, t: 0 } : null;
    const S = app.save.data; this.perk = perks(S); this.rep = magpieRep(S); this.repEv = { kills: 0, broke: 0, trade: 0, freed: 0, dace: false }; this.rescued = 0; this.vipFreed = false;
    // Dace remembers: bad blood voids the truce she offered
    this.truceFaction = mission.truce === 'magpie' && this.rep <= -3 ? null : (mission.truce || null);
    this.x = new Extras(this); this.al = new Aliens(this); // (the support machines: aliens.js)
    this.ow = opts.open ? new Open(this, opts.open) : null;
    this.dir = opts.open ? null : new Director(this); // Story only: mission scripts, cutscenes and set pieces (director/) // open-world rules, when this raid is one
  }

  async load(onProgress) {
    const app = this.app; await this.gfx.setEnv(this.def.env); this.fx.setEnv(this.gfx.env); this.x.applyWeather(); this.fx.clear();
    this.world = new World(this.gfx, this.def, this.seed);
    const actorNames = ['survivor', 'drone', ...new Set(Object.values(WEAPONS).map((w) => w.model)), 'emp_charge'];
    await Promise.all(actorNames.map((n) => Assets.loadScene(n)));
    onProgress(0.15, 'Surveying ' + this.def.name);
    await this.world.build(this.mission, (p, m) => onProgress(0.15 + p * 0.7, m || 'Building the street'));
    const W = this.world; this.x.initSpots(); if (this.ow) this.ow.afterWorld();
    this.player = new Player(this, this.loadout, W.playerSpawn);
    if (this.ow) this.ow.applyTech(); // alien tech already built into the HQ counts from the first step
    const opts = this.opts, net = this.ow ? this.ow.net : this.app.net; if (this.ow) opts.coop = this.ow.coopOpts(); const guest = !!(opts.coop && opts.coop.role === 'guest');
    if (net && net.ok && !this.tutorial && (guest || opts.coop)) this.coop = new Coop(this, net, opts.coop);
    if (!guest || !this.coop) this._spawnEnemies();
    this._setupObjectives(); if ((!guest || !this.coop) && !this.ow) this._setDressing(); if (this.ow) this.ow.afterPlayer();
    if (this.coop && guest) { onProgress(0.9, 'Finding your crew on the wire'); this.coop.joinNear = !this.ow; const ok = await this.coop.joinHost(); if (!ok) { this.coop.failJoin(); this._clearEnemies(); this._spawnEnemies(); this.joinFailed = true; } }
    if (this.coop && this.coop.isHost) this.coop.open();
    onProgress(0.92, 'Listening');
    await Promise.race([this.audio.preload(SFX_PRELOAD.concat([this.def.music, 'tension', 'combat', this.def.amb])), new Promise((r) => setTimeout(r, 9000))]);
    this.audio.setMusic(this.def.music); this.musicState = 'calm';
    onProgress(1, '');
    this.hud.begin(this);
    { const wl = this.x.weatherLine(); this.hud.banner(this.def.name.toUpperCase(), this.def.sub + (wl ? ' · ' + wl : '')); }
    const r = this.mission.radio; if (r && r.start) this.radio(r.start, 3.5);
    { const S = app.save.data; S.seen = S.seen || {}; if (!this.tutorial && !this.mission.pen && !this.mission.silent && !this.isGuest && !S.seen.latch && stockVoice(this, 'wren') && this.tripods.some((t) => t.type === 'gleaner')) { S.seen.latch = true; this.stock([['wren', 'One more thing, runner. The collectors\' baskets are not sealed. An EMP springs every latch at once, and enough gunfire on the latch itself breaks it. Whoever drops out finds their own way down to us. Your choice, every time.']]); } }
    if (this.mission.truce === 'magpie' && !this.truceFaction) this.radio([['magpie', 'Changed my mind, mole. I counted who didn\'t come home, and I counted who did it. No truce. Not for you.']], 9);
    this.gfx.onThunder = () => this.audio.play('thunder', { vol: 0.8 });
    if (this.dir) this.dir.begin();
  }

  _spawnEnemies() {
    if (this.ow) return this.ow.spawn();
    const W = this.world, def = this.def, ps = W.playerSpawn; const far = (n, d) => Math.hypot(n.x - ps.x, n.z - ps.z) > d;
    let nodes = W.nodes.filter((n) => far(n, 110)); if (!nodes.length) nodes = W.nodes.slice();
    const nG = this.mission.gleaners ?? def.gleaners ?? 0; const nT = def.tripods + nG; // collectors come on top of the hunters
    for (let i = 0; i < nT; i++) { const n = nodes[Math.floor(Math.random() * nodes.length)]; const hold = W.crater ? { x: W.crater.x + Math.cos(i * 2.1) * 70, z: W.crater.z + Math.sin(i * 2.1) * 70, r: 30 } : null; this.tripods.push(new Tripod(this, hold ? { x: hold.x, z: hold.z, links: [] } : n, { id: i, hold: W.crater && i > 0 ? hold : null, type: i >= nT - nG ? 'gleaner' : 'pyre' })); }
    if (this.mission.boss && W.crater) { const m = new Tripod(this, { x: W.crater.x, z: W.crater.z, links: [] }, { id: 9, boss: true, hold: { x: W.crater.x, z: W.crater.z, r: 26 } }); m.isMatriarch = true; this.tripods.push(m); this.boss = m; }
    for (let i = 0; i < def.drones; i++) { const s = W.randomSpot(Math.random, (q) => far(q, 70)); this.drones.push(new Drone(this, s.x, s.z, i)); }
    this.al.spawn({ ...(def.aliens || {}), ...(this.mission.aliens || {}) });
    // rival crews
    const facs = def.rivals || []; const boost = this.mission.rivalBoost || 0; let sid = 0;
    const crews = facs.length ? facs.length + boost + (this.tier > 1 ? 1 : 0) : 0;
    for (let c = 0; c < crews; c++) {
      let f = facs[c % facs.length]; if (this.mission.steps.some((s) => s.what === 'reaver') && c >= facs.length) f = 'reaver';
      const camp = W.camps[f] && c < facs.length ? W.camps[f] : null; const s = camp || W.randomSpot(Math.random, (q) => far(q, 95));
      const squad = { id: sid++, faction: f, members: [] }; const n = 2 + (Math.random() < 0.45 ? 1 : 0) + (f === 'reaver' && this.tier > 1 ? 1 : 0);
      for (let k = 0; k < n; k++) { const p = W.nearestFree(s.x + (Math.random() - 0.5) * 6, s.z + (Math.random() - 0.5) * 6) || [s.x, s.z]; const r = new Rival(this, f, p[0], p[1], squad, this.rivals.length); if (camp) { r.t = 20 + Math.random() * 40; } squad.members.push(r); this.rivals.push(r); }
      this.squads.push(squad);
    }
    for (const T of this.tripods) if (T.type === 'gleaner' && this.mission.minCaught) T.caught = Math.max(T.caught, this.mission.minCaught);
    if (this.mission.rescue) { const G = this.tripods.find((t) => t.type === 'gleaner'); if (G) { G.vip = true; G.caught = Math.max(G.caught, 2); } }
    // Dace leads the first Magpie crew on the map; in the Cradle she only comes if she has a reason to
    let lead = this.squads.find((q) => q.faction === 'magpie');
    if (!lead && def.crater && !this.tutorial && (this.mission.truce === 'magpie' ? this.rep > -3 : this.rep >= 3)) { lead = { id: sid++, faction: 'magpie', members: [] }; for (let k = 0; k < 3; k++) { const p = W.nearestFree(ps.x + 6 + k * 1.6, ps.z + 5 - k) || [ps.x + 6, ps.z + 5]; const r = new Rival(this, 'magpie', p[0], p[1], lead, this.rivals.length); lead.members.push(r); this.rivals.push(r); } this.squads.push(lead); for (const m of lead.members) { m.truce = true; m.ally = true; } lead.hailed = true; }
    if (lead && lead.members[0] && !this.tutorial) lead.members[0].makeLeader();
  }
  // things placed for this raid alone (host or solo)
  _setDressing() {
    const W = this.world, ps = W.playerSpawn, m = this.mission;
    if (m.pen) {
      const kit = (this.opts.captive || []).map((i) => ({ ...i })); kit.push({ id: 'note', n: 1 });
      const s = W.randomSpot(this.rng, (q) => { const d = Math.hypot(q.x - ps.x, q.z - ps.z); return d > 42 && d < 85; }) || { x: ps.x + 40, z: ps.z + 30 };
      const c = this.dropLoot(s.x, s.z, 'body', kit, 'The spoil heap — your kit', { mark: true }); if (c) c.markLabel = 'Your kit';
      // the rows: people standing where they were set down
      const g = figureGeo(), n = 72, im = new THREE.InstancedMesh(g, Mats.char_cloth_b, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), e = new THREE.Euler(); const fx = Math.sin(ps.yaw || 0), fz = Math.cos(ps.yaw || 0); let k = 0;
      for (let r = -4; r < 4 && k < n; r++) for (let col = -4; col <= 4 && k < n; col++) { if (r === 0 && col === 0) continue; const x = ps.x + fx * r * 2.1 - fz * col * 1.7, z = ps.z + fz * r * 2.1 + fx * col * 1.7; if (!W.navFree(x, z)) continue; e.set(0, (ps.yaw || 0) + (this.rng() - 0.5) * 0.3, (this.rng() - 0.5) * 0.08); q.setFromEuler(e); M.compose(_a.set(x, 0, z), q, sc); im.setMatrixAt(k++, M); }
      im.count = k; im.castShadow = true; im.frustumCulled = false; this.gfx.scene.add(im); this.dynamic.push(im);
    }
    if (this.rep >= 3 && !m.pen && !this.tutorial) { const p = W.nearestFree(ps.x + 3, ps.z + 2.5) || [ps.x + 3, ps.z + 2.5]; const c = this.dropLoot(p[0], p[1], 'body', m.chapter >= 4 ? [{ id: 'emp', n: 1 }, { id: 'a50', n: 3 }, { id: 'medkit', n: 1 }, { id: 'smoke', n: 1 }] : [{ id: 'decoy', n: 2 }, { id: 'smoke', n: 1 }, { id: 'a556', n: 30 }, { id: 'bandage', n: 2 }], 'Dace\'s cache', { mark: true }); if (c) c.markLabel = 'Left for you'; this.radio([['magpie', 'Left you something by the stairs, mole. For the basket. We keep our books straight.']], 7); }
  }

  _setupObjectives() {
    const W = this.world; this.steps = this.mission.steps.map((s) => ({ ...s, count: 0, done: false }));
    for (const st of this.steps) {
      if (st.type === 'use') {
        st.targets = [];
        for (const siteName of st.sites) { const site = (W.sites[siteName] || [])[0]; let x, z; if (site) { const a = site.yaw; x = site.x + Math.sin(a) * (site.hz + 2.5); z = site.z + Math.cos(a) * (site.hz + 2.5); } else { const s = W.randomSpot(this.rng, (q) => Math.hypot(q.x - W.playerSpawn.x, q.z - W.playerSpawn.z) > 60); x = s.x; z = s.z; }
          const p = W.nearestFree(x, z) || [x, z]; const u = { x: p[0], z: p[1], done: false, step: st, label: siteName.replace(/_/g, ' ') }; st.targets.push(u); this.useSites.push(u); this._addProp(st.prop, u.x, u.z, this.rng() * 6); }
      } else if (st.type === 'reach') { const site = (W.sites[st.site] || [])[0]; st.at = site ? { x: site.x, z: site.z } : { x: 0, z: 0 }; }
    }
    if (this.tutorial) this.steps = [];
  }
  _addProp(model, x, z, yaw, y = 0) {
    Assets.loadStatic(model, 'env').then((m) => { if (this.disposed) return; const g = new THREE.Group(); for (const p of m.parts) { const mesh = new THREE.Mesh(p.geometry, p.material); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); } g.position.set(x, y, z); g.rotation.y = yaw; this.gfx.scene.add(g); this.dynamic.push(g); });
    return null;
  }
  get isGuest() { return !!(this.coop && !this.coop.isHost); }
  nearestPlayer(pos) { const a = this.player; let best = a, bd = a.dead || a.downed || a.safe || a.cine ? 1e9 : Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z); if (this.coop) for (const b of this.coop.list) { if (b.dead || b.downed || !b.net || b.safe) continue; const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z); if (d < bd) { bd = d; best = b; } } return best; }
  _clearEnemies() { for (const T of this.tripods) T.dispose(); for (const D of this.drones) D.dispose(); for (const v of this.rivals) v.h.dispose(); this.tripods = []; this.drones = []; this.rivals = []; this.squads = []; this.boss = null; this.al.clear(); }
  dropLoot(x, z, kind, items, label, o = {}) {
    if (this.isGuest && !o.net && !o.mine) return null; // the host decides what the world drops
    const p = o.net ? [x, z] : (this.world.nearestFree(x, z) || [x, z]); const c = { id: this.world.loot.length, kind, x: p[0], y: o.y > 0.5 || o.y < -0.5 /* (ground below the plane: a cutting, a sunk street) */ ? (o.net ? o.y : this.world.floorAt(p[0], p[1], o.y)) : 0, z: p[1], yaw: o.yaw !== undefined ? o.yaw : Math.random() * 6, items, opened: !!o.opened, label, dropped: true, mark: !!o.mark };
    if (o.pb) c.pb = true; if (o.markLabel) c.markLabel = o.markLabel; this.world.loot.push(c); if (this.coop && !o.net) this.coop.sendLootNew(c); this._addProp(kind === 'core' ? 'loot_alien_core' : kind === 'weapon' ? 'loot_military' : kind === 'crate' ? 'loot_crate' : 'loot_backpack', c.x, c.z, c.yaw, c.y); return c;
  }
  spawnCore(tripod) {
    const BV = tripod.variant && BOSSES[tripod.variant]; // a raid boss leaves its alien tech, and a good deal else, in the wreck
    if (BV) return this.dropLoot(tripod.pos.x + 4, tripod.pos.z + 4, 'core', [{ id: BV.drop, n: 1 }, { id: 'core', n: 1 }, { id: 'shard', n: 5 + Math.floor(Math.random() * 3) }, { id: 'a50', n: 6 }, { id: 'medkit', n: 2 }, { id: 'emp', n: 1 }], BV.n + ' — wreck', { mark: true, markLabel: BV.n + ' wreck' });
    this.dropLoot(tripod.pos.x + 4, tripod.pos.z + 4, 'core', [{ id: 'core', n: 1 }, { id: 'shard', n: 2 + Math.floor(Math.random() * 3) }], 'Tripod Core Cradle', { mark: true }); }
  addFire(x, z, dur) { const f = { x, y: 0.2, z, on: true, t: dur, temp: true }; this.world.fires.push(f); this.tempFires.push(f); }
  pickLootFor(r) { let best = null, bd = 80; for (const c of this.world.loot) { if (c.pb ? (c.rifled || c.claimed || !c.items.length) : (c.opened || c.rifled || c.claimed || c.kind === 'core' || c.kind === 'alien' || c.dropped)) continue; if (this.ow && this.world.hqAt(c.x, c.z, 3)) continue; const d = Math.hypot(c.x - r.pos.x, c.z - r.pos.z); if (d < bd && Math.random() < 0.6) { bd = d; best = c; } } if (best) { best.claimed = true; setTimeout(() => { best.claimed = false; }, 40000); } return best; }
  pushFromActors(pl) { for (const r of this.rivals) { if (r.dead) continue; const dx = pl.pos.x - r.pos.x, dz = pl.pos.z - r.pos.z; const d = Math.hypot(dx, dz); if (d < 0.75 && d > 0.001) { const k = (0.75 - d) / d; pl.pos.x += dx * k; pl.pos.z += dz * k; } } }

  // ------------------------------------------------------------ events
  toast(m) { this.hud.toast(m); }
  // the game's own lines, not the mission's: said by whoever is on the wire at this point of the campaign (tips.js stockVoice)
  stock(lines, delay = 0) { const L = lines.map((l) => [stockVoice(this, l[0]), ...l.slice(1)]).filter((l) => l[0]); if (L.length) this.radio(L, delay); }
  radio(lines, delay = 0) { const m = this.mission; if (m.silent) return; for (const l of lines) { if (l[0] === 'tomas' && (m.noTomas || m.pen)) continue; if (m.pen && l[0] !== 'you') continue; this.radioQ.push(l); } this.radioT = Math.max(this.radioT, delay); }
  noise(pos, radius, strength, src) {
    radius *= this.x.noiseMul;
    if (this.isGuest) { if (!src || src === this.player) this.coop.noise(pos, radius, strength); return; }
    this.x.heard(pos, radius, strength, src); this.al.hear(pos, radius, strength, src);
    for (const T of this.tripods) { if (T === src) continue; const d = Math.hypot(T.pos.x - pos.x, T.pos.z - pos.z); if (d < radius * 1.6) T.hear(pos, strength * (1.2 - d / (radius * 1.6))); }
    if (strength >= 1) { for (const D of this.drones) if (!D.dead && Math.hypot(D.pos.x - pos.x, D.pos.z - pos.z) < radius * 0.6) D.hear(pos);
      for (const r of this.rivals) { if (r.dead || r === src || r.state !== 'roam') continue; const d = Math.hypot(r.pos.x - pos.x, r.pos.z - pos.z); if (d < radius * 0.7 && d > 12 && Math.random() < (r.faction === 'reaver' ? 0.5 : 0.2)) { r.setGoal(pos.x + (Math.random() - 0.5) * 14, pos.z + (Math.random() - 0.5) * 14, r.faction === 'reaver'); r.lootTarget = null; } } }
  }
  onTripodAlert(T) { if (T.target === this.player) { this.hud.banner('DETECTED', 'Break line of sight', true); this.audio.play('detected_sting', { vol: 0.9 }); this.combatT = 12; if (!this.warnedHunt) { this.warnedHunt = true; this.stock([['tomas', 'It has you. Don\'t run in the open — get a building between you and the eye. The beam can\'t follow through walls.']]); } } }
  onTripodLost(T) { this.toast('It has lost you. Stay low.'); }
  onHymn(T) { this.hud.ping(T.pos, 'hymn'); }
  onBeamWarn(T) { this.hud.warn('HEAT RAY', 1.8); }
  // ---- buildings a machine can bring down. It only does it to flush out someone it has chased inside, and never where the story or a crew needs the walls.
  canRaze(B) {
    const W = this.world; if (!B || B.razed) return false; if (B.ok === undefined) { const near = (q, d) => !!q && Math.hypot(q.x - B.x, q.z - B.z) < B.r + d;
      B.ok = !(W.hqs || []).some((h) => near(h, h.hs + 4)) && !this.useSites.some((u) => near(u, 6)) && !(W.extracts || []).some((e) => near(e, 6)) && !this.steps.some((st) => near(st.at, 8)) && !W.loot.some((c) => c.quest && near(c, 1)) && !near(W.playerSpawn, 4); }
    return B.ok;
  }
  razeWarn(B, T, fromNet) {
    const p = this.player; if (!fromNet && this.coop && !this.isGuest) this.coop.send('razew', { i: B.i }); this.audio.play('metal_stress', { pos: _a.set(B.x, 3, B.z), max: 160, vol: 1 });
    if (!p.dead && this.world.buildingOf(p.pos.x, p.pos.z) === B) { this.hud.warn('IT IS BRINGING THE BUILDING DOWN — GET OUT', 3.2); this.gfx.addShake(0.35); const pad = this.app.pad; if (pad) pad.rumble(0.7, 400); }
  }
  razeBuilding(B, T, fromNet, quiet) {
    const W = this.world, p = this.player; if (!B || B.razed) return; const inside = (h) => !h.dead && W.buildingOf(h.pos.x, h.pos.z) === B; const meIn = inside(p), them = fromNet ? [] : this.rivals.filter(inside);
    if (!W.raze(B, quiet)) return; this.razed = (this.razed || 0) + 1; if (!fromNet && this.coop && !this.isGuest) this.coop.send('raze', { i: B.i }); if (quiet) return;
    const c = _a.set(B.x, 1.5, B.z); this.audio.play('explosion', { pos: c, max: 500, vol: 1, delayByDist: true }); this.audio.play('metal_stress', { pos: c, max: 320, vol: 1 }); this.audio.play('glass_break', { pos: c, max: 140, vol: 0.9 }); Rival.heard(this, c, 150, 1, { snd: 'collapse' });
    this.fx.explosion(c.clone(), 1.6, [0.75, 0.7, 0.62]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28, q = new THREE.Vector3(B.x + Math.cos(a) * B.hx * 0.8, 0.3, B.z + Math.sin(a) * B.hz * 0.8); this.fx.dust(q, 4.5, 14, 0.55); }
    for (let i = 0; i < 26; i++) this.fx.smoke.spawn(B.x + (Math.random() - 0.5) * B.hx * 2, 0.5 + Math.random() * 3, B.z + (Math.random() - 0.5) * B.hz * 2, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, (Math.random() - 0.5) * 5, 2.2, 3.5 + Math.random() * 2.5, 0.32, 0.3, 0.27, 0.55, 3, -0.1, 0.5);
    const d = Math.hypot(p.pos.x - B.x, p.pos.z - B.z); if (d < 110) this.gfx.addShake(Math.max(0.15, 1 - d / 110));
    if (meIn) { p.takeDamage(RAZE_DMG, { type: 'crush', from: T || undefined }); if (!p.dead) this.toast('The building is down — you are in the open'); }
    for (const v of them) this.damageHuman(v, 70, { type: 'crush', from: T || undefined });
    if (!fromNet && Math.random() < 0.6) this.addFire(B.x + (Math.random() - 0.5) * B.hx, B.z + (Math.random() - 0.5) * B.hz, 8);
  }
  onGrabWarn(T) { this.hud.warn('IT IS REACHING FOR YOU', 2.2); this.audio.play('detected_sting', { vol: 0.7 }); if (!this.warnedGrab) { this.warnedGrab = true; this.stock([['tomas', 'A Gleaner. It doesn\'t burn you — it takes you. Put something solid between you and that arm. If it gets hold, fight it. Don\'t stop fighting.']]); } }
  onGrabbed(h, T) { if (h === this.player) { this.hud.closePanels(); this.hud.banner('SEIZED', 'Tap FIRE to tear loose before it cages you', true); this.audio.play('hurt_thud', { vol: 1 }); this.gfx.addShake(0.8); this.player.gripSeen = 100; } else if (h.isRival) { this.audio.play('hurt_thud', { pos: h.pos, max: 60, vol: 1 }); if (Math.hypot(h.pos.x - this.player.pos.x, h.pos.z - this.player.pos.z) < 90) this.toast('It has taken one of the ' + h.F.n); } else this.toast('A runner has been seized — shoot the machine'); }
  onProbe(T) { this.hud.warn('SOMETHING IS IN THE BUILDING', 2.6); if (!this.warnedProbe) { this.warnedProbe = true; this.stock([['tomas', 'That\'s its eye-stalk. It looks where the big eye can\'t. Get low, get still, stay out of its light — or shoot the head off it.']]); } }
  onRivalTaken(v) { /* no kill credit, no loot */ }
  // a collector's baskets came open: n strangers, maybe the one we came for, and whoever else it had caged
  onCagesOpen(T, n, vip, pos, net) {
    if (n > 0 || vip) this.x.spill(pos.x, pos.y, pos.z, n, vip); this.rescued += n; if (vip) this.vipFreed = true;
    if (n > 0 || vip) { this.hud.banner('THE BASKETS OPEN', vip ? 'Tomas is out' : n === 1 ? 'One person is running for the hatch' : n + ' people are running for the hatches', false); this.audio.sting('sting_discover', 0.8); }
    if (!net) { if (this.ow && n > 0) this.ow.credit('free', this.nearestPlayer(pos), n); this.x.add(6, null); if (this.coop) this.coop.send('free', { id: T.id, n, v: vip ? 1 : 0, p: [Math.round(pos.x), Math.round(pos.y), Math.round(pos.z)] }); }
    this.hud.dirty = true; this._checkSteps();
  }
  onRivalFreed(v, by) { if (v.faction === 'magpie') this.repEv.freed++; v.makeFriend('thanks'); if (Math.hypot(v.pos.x - this.player.pos.x, v.pos.z - this.player.pos.z) < 80) this.toast(v.name + ' of the ' + v.F.n + ' is out of the basket'); }
  repChange() { const e = this.repEv; if (e.dace) return -10; return -Math.min(4, e.kills * 2) - e.broke + Math.min(1, e.trade) + Math.min(4, e.freed * 2) + (this.mission.id === 'm9' && this.done ? 1 : 0); }
  onDroneAlert(D) { this.toast('Lantern probe is calling a Tripod'); this.audio.play('detected_sting', { vol: 0.5, rate: 1.3 }); }
  onDroneDeath(D) { if (!this.isGuest) { this.kills.drone = (this.kills.drone || 0) + 1; if (this.ow) this.ow.credit('drone', this.nearestPlayer(D.pos)); } this.player.flags.droneKilled = true; if (Math.random() < 0.5) this.dropLoot(D.pos.x, D.pos.z, 'alien', [{ id: 'elec', n: 1 + Math.floor(Math.random() * 2) }, ...(Math.random() < 0.4 ? [{ id: 'shard', n: 1 }] : [])], 'Lantern wreckage'); }
  onTripodDeath(T) { if (!this.isGuest) { if (this.ow) this.ow.credit('tripod', this.nearestPlayer(T.pos)); this.kills.tripod = (this.kills.tripod || 0) + 1; if (T.isMatriarch) this.kills.matriarch = 1; } if (!this.isGuest && this.ow && T.variant) this.ow.creditBoss(); this.hud.banner(T.isMatriarch ? 'THE MATRIARCH FALLS' : T.variant ? T.bossName.toUpperCase() + ' FALLS' : 'TRIPOD DOWN', T.isMatriarch ? '' : T.variant ? (T.felledBy ? 'Felled by ' + T.felledBy + '. ' : '') + 'Alien tech lies in the wreck: carry the ' + ITEMS[BOSSES[T.variant].drop].n + ' home' : 'Its core is exposed', false); this.audio.sting('sting_discover'); this._checkSteps(); }
  onRivalDeath(r, info) { this.kills[r.faction] = (this.kills[r.faction] || 0) + 1; if (this.ow && info && info.from && info.from.isPlayer) this.ow.credit('scav', info.from); if (info && info.from === this.player) { this.player.stats.kills++; this.hud.hitmarker(true); } if (info && info.from && info.from.isPlayer && r.faction === 'magpie' && r.squad.wronged) { this.repEv.kills++; if (r.leader) { this.repEv.dace = true; this.toast('Dace goes down. The Magpies will not forget it.'); } } this._checkSteps(); }
  onPlayerDeath(info) {
    if (this.over) return; if (this.ow && this.ow.onDeath(info)) return; this.over = true; if (this.dir) this.dir.ended(); if (this.coop) this.coop.leave('dead'); this.x.leave(); this.input.setEnabled(false); this.hud.closePanels(); this.audio.stopAllLoops(); this.audio.setMusic(null, 1); this.audio.sting('sting_death');
    const cause = info.type === 'script' && typeof info.cause === 'string' ? info.cause /* (a scripted failure with its own line: director `fail`) */ : info.type === 'taken' ? 'Taken alive by a Gleaner' : info.type === 'fall' ? 'Fell from its grip' : info.type === 'beam' || info.type === 'heat' ? 'Burned by a heat ray' : info.type === 'stomp' ? 'Crushed underfoot' : info.type === 'rad' ? 'Cooked by a machine\'s radiation' : info.type === 'crush' ? 'Buried when a machine brought the building down' : info.type === 'bleed' ? 'Bled out' : info.type === 'choke' ? 'Choked in the black smoke' : info.from && info.from.netName ? (info.from.name ? 'Shot by ' + info.from.name : 'Killed') : info.from && info.from.isRival ? `Shot by ${info.from.name} of the ${info.from.F.n}` : 'Killed';
    const taken = info.type === 'taken' && !this.mission.pen && !this.tutorial; // a closed basket is not the end: you wake in the Pens
    setTimeout(() => this.app.endRaid({ ok: false, cause, raid: this, taken, info }), 3200); // (info: what the report after a death is written from)
  }
  damageHuman(h, d, info) { h.takeDamage(d, info); }

  // ------------------------------------------------------------ shooting
  fireShot(shooter, origin, dir, wdef, startT, muzzle, tracer) {
    const W = this.world; const maxT = wdef.range * 1.6; const ox = origin.x + dir.x * startT, oy = origin.y + dir.y * startT, oz = origin.z + dir.z * startT;
    let best = W.raycast(ox, oy, oz, dir.x, dir.y, dir.z, maxT, _hit), kind = _hit.col ? 'world' : null, target = null; _n.set(_hit.nx, _hit.ny, _hit.nz);
    if (dir.y < 0) { const tg = -oy / dir.y; if (tg < best) { best = tg; kind = 'ground'; _n.set(0, 1, 0); } }
    const testHuman = (hm) => { if (hm === shooter || hm.dead) return; const px = hm.pos.x - ox, pz = hm.pos.z - oz; const dl = dir.x * dir.x + dir.z * dir.z; if (dl < 1e-6) return; const t = (px * dir.x + pz * dir.z) / dl; if (t < 0 || t > best) return; const cx = ox + dir.x * t - hm.pos.x, cz = oz + dir.z * t - hm.pos.z; const r = 0.42; if (cx * cx + cz * cz > r * r) return; const y = oy + dir.y * t - hm.pos.y; const hh = hm.crouch ? 1.25 : 1.8; if (y < 0 || y > hh) return; best = t; kind = 'human'; target = hm; this._hy = y / hh; };
    if (!shooter.isPlayer) { testHuman(this.player); if (this.coop) for (const q of this.coop.list) if (!q.downed && !q.dead) testHuman(q); }
    else if (this.ow && shooter === this.player && this.coop) for (const q of this.coop.list) if (!q.dead && q.net && !q.safe && this.ow.foe(q)) testHuman(q); // other squads' players
    for (const r of this.rivals) { if (shooter.isRival && r.faction === shooter.faction) continue; testHuman(r); }
    _a.set(ox, oy, oz);
    if (shooter.isPlayer) { for (const T of this.tripods) { const t = T.rayHit(_a, dir, best); if (t > 0) { best = t; kind = 'tripod'; target = T; } } for (const D of this.drones) { if (D.dead) continue; const t = D.rayHit(_a, dir, best); if (t > 0) { best = t; kind = 'drone'; target = D; } } const ah = this.al.ray(_a, dir, best); if (ah) { best = ah.t; kind = 'alien'; target = ah.a; } }
    const hp = _b.set(ox + dir.x * best, oy + dir.y * best, oz + dir.z * best);
    if (tracer && muzzle) this.fx.tracer(muzzle, hp, shooter.isPlayer ? 0xffe2b0 : 0xffc890);
    if (this.coop && tracer && muzzle) this.coop.sendShot(muzzle, hp, wdef, !shooter.isPlayer);
    if (muzzle && tracer) this.fx.muzzleFlash(muzzle, dir, wdef.pellets ? 0.8 : wdef.dmg > 80 ? 0.9 : 0.5);
    const fall = best > wdef.range ? Math.max(0.35, 1 - (best - wdef.range) / wdef.range) : 1;
    if (kind === 'human' && target.remote && shooter === this.player) { const head = this._hy > 0.86; this.ow.pvpHit(target, wdef.dmg * fall * (head ? 2.1 : this._hy < 0.4 ? 0.8 : 1), head, hp); this.fx.impact(hp, _n.set(-dir.x, 0.3, -dir.z), 'flesh'); this.audio.play('impact_flesh', { pos: hp, max: 80 }); this.hud.hitmarker(false, head); this.combatT = 10; return; }
    if (this.isGuest && shooter.isPlayer && target) { const head = kind === 'human' && this._hy > 0.86; const dmg = kind === 'human' ? wdef.dmg * fall * (head ? 2.1 : this._hy < 0.4 ? 0.8 : 1) : wdef.dmg * fall * (kind === 'tripod' ? (shooter.machMul || 1) : 1); this.coop.reportHit(kind, target, dmg, hp, head, wdef); this.fx.impact(hp, _n.set(-dir.x, 0.3, -dir.z), kind === 'human' ? 'flesh' : 'alien'); this.audio.play(kind === 'human' ? 'impact_flesh' : 'impact_alien', { pos: hp, max: 80 }); this.hud.hitmarker(false, head); this.combatT = 10; return; }
    if (kind === 'human') { const head = this._hy > 0.86; let dmg = wdef.dmg * fall * (head ? 2.1 : this._hy < 0.4 ? 0.8 : 1); if (!shooter.isPlayer && target.isPlayer) dmg *= 0.8; this.fx.impact(hp, _n.set(-dir.x, 0.3, -dir.z), 'flesh'); this.audio.play('impact_flesh', { pos: hp, max: 40 }); const was = target.dead; target.takeDamage(dmg, { type: 'bullet', from: shooter, head }); if (shooter.isPlayer) { this.hud.hitmarker(target.dead && !was, head); this.combatT = 10; } else if (target.isPlayer) { this.hud.damageFrom(shooter.pos); this.combatT = 10; } }
    else if (kind === 'tripod') { target.hit(hp, wdef.dmg * fall * (shooter.machMul || 1), wdef); this.hud.hitmarker(false); }
    else if (kind === 'drone') { target.hit(hp, wdef.dmg * fall); this.hud.hitmarker(target.dead); }
    else if (kind === 'alien') { target.hit(hp, wdef.dmg * fall, shooter); this.hud.hitmarker(target.dead); }
    else if (kind) { this.fx.impact(hp, _n, 'concrete'); if (Math.random() < 0.7) this.audio.play(_hit.col && _hit.col.flag === 0 && Math.random() < 0.5 ? 'impact_metal' : 'impact_concrete', { pos: hp, max: 60, vol: 0.7 }); }
    // near miss on the player
    if (!shooter.isPlayer && kind !== 'human') { const p = this.player; const px = p.pos.x - ox, py = p.pos.y + 1.3 - oy, pz = p.pos.z - oz; const t = px * dir.x + py * dir.y + pz * dir.z; if (t > 0 && t < best) { const dx = px - dir.x * t, dy = py - dir.y * t, dz = pz - dir.z * t; if (dx * dx + dy * dy + dz * dz < 6) { this.audio.play('bullet_whiz', { vol: 0.8 }); this.combatT = Math.max(this.combatT, 6); this.hud.damageFrom(shooter.pos, true); } } }
  }
  throwGadget(kind, pl) {
    const cam = this.gfx.camera; cam.getWorldDirection(_a); const o = new THREE.Vector3(pl.pos.x, pl.pos.y + 1.5, pl.pos.z).addScaledVector(_a, 0.6), v = new THREE.Vector3(_a.x * 19, _a.y * 19 + 5, _a.z * 19);
    this.spawnGadget(kind, o, v, this.isGuest); if (this.coop) this.coop.sendGadget(kind, o, v);
    this.audio.play('cloth_move', { vol: 0.8 });
  }
  // visual: show the throw and the blast, but leave its effect on the world to the host
  spawnGadget(kind, o, v, visual) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(kind === 'emp' ? 0.16 : kind === 'flare' ? 0.06 : 0.11, 8, 6), new THREE.MeshBasicMaterial({ color: kind === 'emp' ? 0x58e6ff : kind === 'flare' ? 0xff4020 : kind === 'smoke' ? 0x9aa0a0 : 0xd8b060 })); this.gfx.scene.add(mesh);
    mesh.position.copy(o); this.gadgets.push({ kind, mesh, v: v.clone(), t: 0, landed: false, visual: !!visual });
  }
  _gadgets(dt) {
    for (let i = this.gadgets.length - 1; i >= 0; i--) {
      const g = this.gadgets[i], p = g.mesh.position; g.t += dt;
      if (!g.landed) { g.v.y -= 16 * dt; const sp = g.v.length(); const t = this.world.raycast(p.x, p.y, p.z, g.v.x / sp, g.v.y / sp, g.v.z / sp, sp * dt + 0.1, _hit); if (t < sp * dt + 0.1 && _hit.col) { g.v.set(_hit.nx * 2, 0, _hit.nz * 2); } p.addScaledVector(g.v, dt); if (p.y <= 0.12) { p.y = 0.12; g.landed = true; g.t = 0; if (g.kind === 'flare') { this.audio.play('flare_ignite', { pos: p, max: 60 }); } else if (g.kind === 'decoy') this.x.ring(p, 'decoy', g.visual, 1.2); else if (g.kind === 'smoke') this.x.cloud(p); } }
      else if (g.kind === 'decoy' || g.kind === 'smoke') { if (g.t > (g.kind === 'smoke' ? 22 : 17)) { this.gfx.scene.remove(g.mesh); this.gadgets.splice(i, 1); } }
      else if (g.kind === 'emp') {
        if (g.t > 0.7) { this.audio.play('emp_blast', { pos: p, max: 300 }); this.fx.explosion(p.clone().setY(1), 2.4, [0.35, 0.85, 1]); this.gfx.flash = 0.7; this.gfx.addShake(0.6);
          let any = false; for (const T of this.tripods) { if (T.state === 'dead') continue; const d = Math.hypot(T.pos.x - p.x, T.pos.z - p.z); if (d < 30 * T.k) { if (!g.visual) T.stun(); any = true; } } if (!g.visual) for (const D of this.drones) if (!D.dead && D.pos.distanceTo(p) < 34) D.die(); const small = this.al.emp(p, g.visual);
          this.toast(any ? 'Tripod stunned — its eye is open. FIRE.' : small ? 'The pulse drops the small machines' : 'The pulse found nothing in range'); if (!g.visual) this.noise(p, 160, 1, null); this.gfx.scene.remove(g.mesh); this.gadgets.splice(i, 1); }
      } else { // flare
        if (Math.random() < dt * 40) this.fx.glow.spawn(p.x, 0.2, p.z, (Math.random() - 0.5) * 1.5, 2 + Math.random() * 3, (Math.random() - 0.5) * 1.5, 0.5, 0.5, 1, 0.25, 0.1, 0.9, -0.3, 2, 0.3);
        if (Math.random() < dt * 8) this.fx.smoke.spawn(p.x, 0.5, p.z, 0.5, 2, 0.3, 0.8, 4, 0.6, 0.3, 0.3, 0.3, 1.2, -0.1, 0.2);
        g.lt = (g.lt || 0) - dt; if (g.lt <= 0) { g.lt = 0.25; this.fx.light(_a.set(p.x, 1.2, p.z), 0xff3a20, 60, 0.3, 40); }
        g.nt = (g.nt || 0) - dt; if (g.nt <= 0 && !g.visual) { g.nt = 2.5; this.noise(p, 170, 1.4, null); for (const T of this.tripods) if (T.state !== 'hunt' && T.state !== 'dead' && Math.hypot(T.pos.x - p.x, T.pos.z - p.z) < 200) { T.lastKnown.copy(p); T.setState('investigate'); T.t = 14; } }
        if (g.t > 26) { this.gfx.scene.remove(g.mesh); this.gadgets.splice(i, 1); }
      }
    }
  }

  // ------------------------------------------------------------ objectives
  currentStep() { return this.steps[this.stepI] || null; }
  _checkSteps() {
    const st = this.currentStep(); if (!st || this.over) return;
    let n = 0; if (st.type === 'collect') n = bagCount(this.player.bag, st.item) + (this.coop ? this.coop.list.reduce((a, q) => a + q.q, 0) : 0); else if (st.type === 'use') n = st.targets.filter((t) => t.done).length; else if (st.type === 'kill') n = this.kills[st.what] || 0; else if (st.type === 'reach') n = Math.hypot(this.player.pos.x - st.at.x, this.player.pos.z - st.at.z) < 16 ? 1 : 0; else if (st.type === 'haul') n = bagValue(this.player.bag) >= st.value ? 1 : 0; else if (st.type === 'free') n = this.rescued; else if (st.type === 'rescue') n = this.vipFreed ? 1 : 0; else if (this.dir) n = this.dir.x.stepCount(st, this.stepI); // (look, escort, deliver, script: the director's step types)
    const need = st.n || 1; if (n !== st.count) { st.count = n; this.hud.dirty = true; if (n < need && n > 0) this.audio.play('objective_update', { vol: 0.7 }); }
    if (n >= need) {
      st.done = true; const i = this.stepI; this.stepI++; if (this.dir) this.dir.emit('step', i); this.audio.play('objective_update', { vol: 1 }); this.hud.dirty = true;
      const r = this.mission.radio; if (r && r.step && r.step[i]) this.radio(r.step[i], 1);
      const ev = this.mission.onStep && this.mission.onStep[i]; if (ev && ev.alertAll) { for (const T of this.tripods) { if (T.state === 'dead') continue; T.lastKnown.copy(this.player.pos); T.suspicion = 0.8; T.setState('investigate'); T.t = 40; } this.hud.warn('THEY KNOW', 3); }
      if (this.stepI >= this.steps.length) { this.done = true; this.hud.banner('OBJECTIVE COMPLETE', 'Get to an extraction point', false); this.audio.sting('sting_discover'); if (this.mission.finale) { setTimeout(() => this.extract(true), 6000); } }
      else this._checkSteps();
      if (this.coop) this.coop.sendStep();
    }
  }
  // co-op: the partner completed steps
  advanceTo(i) {
    let ch = false; while (this.stepI < i && this.stepI < this.steps.length) { this.steps[this.stepI].done = true; this.stepI++; ch = true; } if (!ch) return; this.hud.dirty = true; this.audio.play('objective_update', { vol: 1 });
    if (this.stepI >= this.steps.length && !this.done) { this.done = true; this.hud.banner('OBJECTIVE COMPLETE', 'Get to an extraction point', false); this.audio.sting('sting_discover'); if (this.mission.finale) setTimeout(() => this.extract(true), 6000); }
  }
  questTargets() {
    // world positions the HUD should point at
    const out = []; const st = this.currentStep(); const W = this.world;
    if (this.tut) { const id = TUTORIAL[this.tut.i]?.id; if ((id === 'loot' || id === 'take') && this.tutCrate) out.push({ x: this.tutCrate.x, z: this.tutCrate.z, y: 1, label: 'Supply crate', c: 'obj' }); }
    if (st) {
      if (st.type === 'collect') { let k = 0; const has = (c) => c.items.some((i) => i.id === st.item); const keep = (this._colT && this._colI === st.item ? this._colT : []).filter(has); this._colI = st.item; const cs = keep.length >= 2 ? keep : keep.concat(W.loot.filter((c) => has(c) && !keep.includes(c)).sort((a, b) => Math.hypot(a.x - this.player.pos.x, a.z - this.player.pos.z) - Math.hypot(b.x - this.player.pos.x, b.z - this.player.pos.z))); this._colT = cs.slice(0, 2); for (const c of cs) { if (k++ >= 2) break; out.push({ x: c.x, z: c.z, y: 1.2, label: LOOT_NAMES[c.kind] || 'Search', c: 'obj' }); } }
      else if (st.type === 'use') { for (const t of st.targets) if (!t.done) out.push({ x: t.x, z: t.z, y: 1.4, label: t.label, c: 'obj' }); }
      else if (st.type === 'reach') out.push({ x: st.at.x, z: st.at.z, y: 3, label: st.label || (st.site === 'tripod_wreck' ? 'Fallen Tripod' : String(st.text || 'Objective').replace(/^Reach (the )?/, '').replace(/^./, (c) => c.toUpperCase())), c: 'obj' });
      else if (st.type === 'rescue' || st.type === 'free') { for (const T of this.tripods) if (T.type === 'gleaner' && T.state !== 'dead' && (st.type === 'rescue' ? (T.vip || T.puppet) && !this.vipFreed : T.caught > 0)) out.push({ x: T.pos.x, z: T.pos.z, y: T.pos.y - 2, label: st.type === 'rescue' ? 'Tomas' : 'Full baskets', c: 'bad' }); }
      else if (st.type === 'kill') { if (st.what === 'drone') { for (const D of this.drones) if (!D.dead && Math.hypot(D.pos.x - this.player.pos.x, D.pos.z - this.player.pos.z) < 120) out.push({ x: D.pos.x, z: D.pos.z, y: D.pos.y, label: '', c: 'bad' }); } else if (st.what === 'matriarch' && this.boss) out.push({ x: this.boss.pos.x, z: this.boss.pos.z, y: this.boss.pos.y, label: 'Matriarch', c: 'bad' }); else for (const r of this.rivals) if (!r.dead && r.faction === st.what && Math.hypot(r.pos.x - this.player.pos.x, r.pos.z - this.player.pos.z) < 140) out.push({ x: r.pos.x, z: r.pos.z, y: 2, label: '', c: 'bad' }); }
    }
    if (this.dir) this.dir.x.marks(st, out);
    if (this.ow) return this.ow.targets(out);
    if (this.coop) for (const pt of this.coop.list) if (!pt.dead && pt.net) out.push({ x: pt.pos.x, z: pt.pos.z, y: 2.1, label: pt.downed ? 'RUNNER DOWN' : 'Runner', c: pt.downed ? 'bad' : 'ex', who: 1 });
    const showEx = (!this.mission.silent && (this.done || this.app.save.data.upgrades.radio >= 1)) || this.mission.pen || this.timeTotal && this.timeLeft < 240 || (this.tut && TUTORIAL[this.tut.i]?.id === 'extract') || (!st && !this.tut);
    if (showEx) for (const e of W.extracts) out.push({ x: e.x, z: e.z, y: 1.5, label: e.name, c: 'ex' });
    for (const c of W.loot) if (c.mark && !c.opened) out.push({ x: c.x, z: c.z, y: 1, label: c.markLabel || 'Core', c: 'obj' });
    return out;
  }

  // ------------------------------------------------------------ interaction
  // Hands, not telekinesis: a thing at (tx, ty, tz), d metres away on the ground plane, can be used only when it is on
  // this storey, in front of the body or the camera (±70°, ±100° for the thing already being worked on) and nothing
  // solid stands between the chest and it. Its own box, and clutter pressed up against it, does not count as in the way.
  _reach(tx, ty, tz, d, held) {
    const p = this.player, W = this.world, px = p.pos.x, pz = p.pos.z;
    if (Math.abs(ty - p.pos.y) > 1.7) return false;
    if (d > 0.75) { const ux = (tx - px) / d, uz = (tz - pz) / d, lim = held ? -0.17 : 0.34, by = p.h ? p.h.yaw : p.camYaw; if (ux * Math.sin(p.camYaw) + uz * Math.cos(p.camYaw) < lim && ux * Math.sin(by) + uz * Math.cos(by) < lim) return false; }
    // walls first, on the ground plane: any part of a building between the two (a window sill and the pier over it are
    // two short boxes, and an arm does not go through either) unless the thing sits inside that box. Low, deep boxes are furniture.
    const py = p.pos.y;
    for (const c of W._cands((px + tx) / 2, (pz + tz) / 2, d / 2 + 0.1)) {
      if (!c.flag || c.dead || c.y0 > py + 1.6 || c.y1 < py + 0.35) continue;
      if (Math.min(c.hx, c.hz) > 0.23 && !(c.y0 <= py + 1 && c.y1 >= py + 1.5)) continue;
      const rx = tx - c.x, rz = tz - c.z, ex = rx * c.c - rz * c.s, ez = rx * c.s + rz * c.c; if (Math.abs(ex) < c.hx + 0.02 && Math.abs(ez) < c.hz + 0.02) continue;
      const qx = px - c.x, qz = pz - c.z, sx = qx * c.c - qz * c.s, sz = qx * c.s + qz * c.c, vx = ex - sx, vz = ez - sz; let t0 = 0, t1 = 1;
      if (Math.abs(vx) < 1e-9) { if (Math.abs(sx) > c.hx) continue; } else { const a = (-c.hx - sx) / vx, b = (c.hx - sx) / vx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (Math.abs(vz) < 1e-9) { if (Math.abs(sz) > c.hz) continue; } else { const a = (-c.hz - sz) / vz, b = (c.hz - sz) / vz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (t0 <= t1) return false;
    }
    const oy = py + (p.crouch ? 0.85 : 1.25);
    for (let k = 0; k < 2; k++) {
      const ay = ty + (k ? 1.05 : 0.5), dx = tx - px, dy = ay - oy, dz = tz - pz, L = Math.sqrt(dx * dx + dy * dy + dz * dz); if (L < 0.3) return true;
      const t = W.raycast(px, oy, pz, dx / L, dy / L, dz / L, L, _hit), c = _hit.col; if (!c || t >= L - 0.05) return true;
      if (c.y0 > ty + 1.3 || c.y1 < ty - 0.2) continue; // a ceiling or the floor below is never the thing itself
      const rx = tx - c.x, rz = tz - c.z, lx = Math.abs(rx * c.c - rz * c.s), lz = Math.abs(rx * c.s + rz * c.c), m = c.flag ? 0.02 : 0.3; if (lx < c.hx + m && lz < c.hz + m) return true; // its own box
      if (!c.flag && Math.hypot(px + dx / L * t - tx, pz + dz / L * t - tz) < 0.75) return true; // a neighbour touching it
    }
    return false;
  }
  _interact(dt) {
    const p = this.player, W = this.world, inp = this.input; let best = null, bd = 2.6;
    if (!this.uiOpen && !p.action && !p.dead && !p.downed) {
      const cur = this.interT > 0 ? this.inter : null;
      for (const c of W.loot) { const d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (d < bd && this._reach(c.x, c.y || 0, c.z, d, cur && cur.c === c)) { bd = d; best = { type: 'loot', c, label: (c.opened ? 'OPEN ' : 'SEARCH ') + (c.label || LOOT_NAMES[c.kind] || 'container').toUpperCase(), time: c.opened ? 0.25 : 1.3 * this.perk.searchMul }; } }
      for (const u of this.useSites) { if (u.done || u.step !== this.currentStep()) continue; const d = Math.hypot(u.x - p.pos.x, u.z - p.pos.z); if (d < 3 && this._reach(u.x, u.y || 0, u.z, d, cur && cur.u === u)) { bd = d; best = { type: 'use', u, label: u.step.prop === 'beacon' ? 'ARM PULSE BEACON' : 'START RECORDING', time: u.step.time }; } }
      if (this.coop) for (const pt of this.coop.list) if (pt.downed && !pt.dead && (!this.ow || this.ow.friend(pt)) && Math.hypot(pt.pos.x - p.pos.x, pt.pos.z - p.pos.z) < 2.8) { best = { type: 'revive', label: 'REVIVE PARTNER', time: 4, pt }; bd = 0; break; }
      for (const e of W.extracts) { if (best && best.type === 'revive') break; const d = Math.hypot(e.x - p.pos.x, e.z - p.pos.z); if (d < e.r + 0.8) { best = { type: 'extract', e, label: this.done || !this.steps.length ? 'EXTRACT' : 'EXTRACT (objective incomplete)', time: this.tut ? 2.5 : this.x.extractTime(5) }; bd = 0; } }
      if (this.ow) best = this.ow.interact(best, p);
      if (this.dir) best = this.dir.x.interact(best, p, bd); // a load to lift or set down, a scripted thing to use
      best = knifeInteract(this, best); // someone with their back to you outranks a crate
      if (!best && !this.isGuest && !p.hidden && !this.ow) {
        // people: trade with a crew that has lowered its guns, or lower yours first
        let tr = null, hail = null, hd = 32; for (const v of this.rivals) { if (v.dead || v.caged || v.grabbed || v.hostile || v.state === 'flee' || v.state === 'combat') continue; const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z); if ((v.truce || v.ally) && d < 3.2) tr = v; else if (!v.truce && !v.squad.hailed && d < hd && d > 2 && W.los(p.pos.x, 1.5, p.pos.z, v.pos.x, 1.5, v.pos.z)) { hd = d; hail = v; } }
        if (tr) best = { type: 'trade', key: tr, v: tr, label: 'TRADE WITH ' + tr.name.toUpperCase(), time: 0.35 };
        else { const sp = hd < 14 ? null : this.x.nearSpot(p.pos, true); if (sp) best = { type: 'alarm', key: sp, sp, label: 'RIG THE CAR ALARM', time: 1.6 }; else if (hail) best = { type: 'hail', key: hail, v: hail, label: 'LOWER YOUR WEAPON — HAIL ' + hail.name.toUpperCase(), time: 1.5 }; }
      }
    }
    if (p.downed && p.selfDown && !p.dead && !(p.downWait > 0)) best = { type: 'selfrev', label: 'GET BACK UP', time: SELF.hold }; // down alone: the one self-revive
    if (!best || (this.inter && (this.inter.type !== best.type || this.inter.c !== best.c || this.inter.u !== best.u || this.inter.key !== best.key))) { if (this.interT > 0) { this.hud.progress(null); this.audio.stopLoop('use'); } this.interT = 0; }
    this.inter = best; this.hud.prompt(best ? best.label : null);
    if (best && inp.held.interact) {
      if (best.type === 'extract' && this.tut && TUTORIAL[this.tut.i].id !== 'extract') { this.toast('Not yet. Finish what Tomas asked.'); inp.held.interact = false; return; }
      this.interT += dt; this.hud.progress(this.interT / best.time, best.label);
      if (best.type === 'loot' && !best.c.opened) this.audio.loop('use', 'loot_search_loop', 0.6);
      if (best.type === 'use' || best.type === 'extract' || best.type === 'revive') this.noise(p.pos, 12, 0.1 * dt, p);
      if (this.interT >= best.time) {
        this.interT = 0; this.hud.progress(null); this.audio.stopLoop('use'); inp.held.interact = false;
        if (best.type === 'loot') { const c = best.c; if (!c.opened) { c.opened = true; p.stats.looted++; p.flags.looted = true; this.audio.play(c.kind === 'locker' || c.kind === 'weapon' || c.kind === 'safe' || c.kind === 'tool' ? 'loot_open_metal' : c.kind === 'body' ? 'loot_zipper' : 'loot_open_crate', { vol: 0.9 }); this.noise(p.pos, 9, 0.3, p); if (this.coop) this.coop.sendLoot(c); if (c.items.some((i) => ITEMS[i.id].v >= 200 || ITEMS[i.id].cat === 'quest')) this.audio.play('item_rare', { vol: 0.8 }); } this.hud.openLoot(c); }
        else if (best.type === 'revive') { this.coop.revive(best.pt); this.toast('You pulled them back up'); }
        else if (best.type === 'selfrev') p.selfUp();
        else if (best.type === 'dir') this.dir.x.use(best);
        else if (best.type === 'use') { best.u.done = true; if (this.coop) this.coop.send('use', { k: this.useSites.indexOf(best.u) }); this.audio.play('radio_blip', { vol: 1 }); this.toast(best.u.step.prop === 'beacon' ? 'Beacon armed' : 'Recording captured'); this.noise(p.pos, 120, 1, null); this._checkSteps(); }
        else if (best.type === 'extract') this.extract(false);
        else if (best.type === 'alarm') this.x.rigAlarm(best.sp);
        else if (best.type === 'hail') best.v.hailedBy(p);
        else if (best.type === 'trade') this.hud.openTrade(best.v);
        else if (best.type === 'ow') this.ow.use(best);
        else if (best.type === 'knife') knifeStrike(this, best.v);
      }
    } else if (this.interT > 0) { this.interT = 0; this.hud.progress(null); this.audio.stopLoop('use'); }
  }
  takeItem(c, idx) {
    if (c.stash) { this.ow.stashTake(c, idx); return false; }
    const p = this.player, it = c.items[idx]; if (!it) return false; const def = ITEMS[it.id];
    if (it.id === 'note') { c.items.splice(idx, 1); const S = this.app.save.data, fl = (S.camp && S.camp.flags) || {}, k = pagePick(this.mission, S.pages, this.notes, fl, S.done); if (this.coop) this.coop.sendLoot(c); if (k) { this.notes.push(k); if (this.coop) this.coop.send('page', { k }); this.hud.showPage(pageShow(k, !!this.coop, fl)); this.audio.sting('sting_discover', 0.7); } else this.toast('A page, too burnt to read'); return true; } // (pages are kept by id and belong to missions: story.js pagePick)
    if (def.cat === 'weapon' && p.weapons.length < 2) { c.items.splice(idx, 1); const w = { id: def.weapon, def: WEAPONS[def.weapon], mag: 0 }; p.weapons.push(w); if (this.coop) this.coop.sendLoot(c); if (p.weapons.length === 1) { p.wi = 0; p.h.setWeapon(w.id); } this.audio.play('item_equip'); this.toast(def.n + ' equipped'); p.flags.tookItem = true; this.hud.dirty = true; if (bagCount(p.bag, w.def.ammo) && p.weapon === w) p.reload(); return true; }
    const left = bagAdd(p.bag, it.id, it.n, p.slots); if (left === it.n) { this.toast('Pack is full'); this.audio.play('ui_error'); return false; }
    if (left > 0) it.n = left; else c.items.splice(idx, 1);
    if (this.coop) this.coop.sendLoot(c);
    this.audio.play('item_pickup', { vol: 0.8 }); p.flags.tookItem = true; if (this.dir) this.dir.emit('pick', it.id); this.hud.dirty = true; this._checkSteps();
    const w = p.weapon; if (w && w.mag === 0 && it.id === w.def.ammo && p.reloadT <= 0) p.reload();
    return true;
  }
  dropItem(idx, c) { if (c && c.stash) { this.ow.stashPut(idx); return; } const p = this.player, s = p.bag[idx]; if (!s) return; if (ITEMS[s.id].cat === 'quest') { this.toast('You are not leaving that behind'); return; } p.bag.splice(idx, 1); if (c) { c.items.push(s); if (this.coop) this.coop.sendLoot(c); } else this.dropLoot(p.pos.x + Math.sin(p.camYaw) * 0.8, p.pos.z + Math.cos(p.camYaw) * 0.8, 'body', [s], 'Dropped pack', { mine: true, opened: true }); this.audio.play('item_drop'); this.hud.dirty = true; this._checkSteps(); }

  extract(finale) {
    if (this.over) return; if (this.ow) return this.ow.extract(); this.over = true; if (this.dir) this.dir.ended(); this.x.leave(); if (this.coop) this.coop.leave('extract'); this.input.setEnabled(false); this.hud.closePanels(); this.player.flags.extracted = true; this.audio.stopAllLoops(); if (!this.quietEnd) this.audio.play('hatch_open'); this.audio.setMusic(null, 1.5); if (!this.quietEnd) this.audio.sting('sting_extracted'); /* (quietEnd: a script ended the mission on black, director `mission.end`) */
    setTimeout(() => this.app.endRaid({ ok: true, complete: this.done || (this.tutorial && this.tut.i >= TUTORIAL.length - 1), raid: this, finale }), finale ? 1500 : 1800);
  }

  // ------------------------------------------------------------ tutorial
  _tutorial(dt) {
    const T = this.tut, p = this.player, W = this.world; const st = TUTORIAL[T.i]; if (!st) return; T.t += dt;
    if (!this.tutInit) { this.tutInit = true; const c = W.loot.slice().sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z)).find((c2) => !c2.inside && Math.hypot(c2.x - p.pos.x, c2.z - p.pos.z) > 12) || W.loot[0]; if (c) { c.items = [{ id: 'w_pistol', n: 1 }, { id: 'a9', n: 30 }, { id: 'bandage', n: 2 }, { id: 'food', n: 1 }]; this.tutCrate = c; } this.radio([['tomas', 'Wire\'s good. I can hear you breathing. Slow it down.'], ['tomas', 'Forty-nine days ago this was a nice street. Don\'t look in the windows.']], 2); }
    this.hud.tutorial(this.input.touch ? st.text : st.kb);
    let ok = false; const f = p.flags;
    if (st.id === 'move') ok = (f.moved || 0) > 6; else if (st.id === 'crouch') ok = !!f.crouched; else if (st.id === 'loot') ok = !!f.looted; else if (st.id === 'take') ok = p.weapons.length > 0 && !this.uiOpen;
    else if (st.id === 'hide') { if (!this.tutTripod) { const far = W.nodes.slice().sort((a, b) => Math.hypot(b.x - p.pos.x, b.z - p.pos.z) - Math.hypot(a.x - p.pos.x, a.z - p.pos.z)); const n = far[0]; const T2 = new Tripod(this, n, { id: 0 }); this.tripods.push(T2); this.tutTripod = T2; T2.nextNode = n.links[0] || n; this.audio.play('tripod_hymn', { pos: T2.pos, max: 500, vol: 0.9 }); this.radio([['tomas', 'Hear that? That\'s one calling. It\'s walking your street. Get DOWN. Behind a car, inside a doorway. Do not move while the light is on you.']], 0.5); this.tutNear = false; T.t = 0; }
      const d = Math.hypot(this.tutTripod.pos.x - p.pos.x, this.tutTripod.pos.z - p.pos.z); if (d < 70) this.tutNear = true; ok = (T.t > 55) || (this.tutNear && d > 85 && this.tutTripod.state === 'patrol') || T.t > 30 && this.tutTripod.state === 'patrol' && d > 100; }
    else if (st.id === 'shoot') { if (!this.tutDrone) { const a = p.camYaw; const D = new Drone(this, p.pos.x + Math.sin(a) * 22, p.pos.z + Math.cos(a) * 22, 0); this.drones.push(D); this.tutDrone = D; this.radio([['tomas', 'A Lantern. They scout for the big ones. Kill it quick — but every shot carries. Count them.']], 0.3); } ok = !!f.droneKilled; }
    else if (st.id === 'heal') { if (!this.tutHurt) { this.tutHurt = true; p.hp = Math.min(p.hp, p.maxHp - 28); p.bleed = 1; p.hurtT = 1; this.audio.play('hurt_thud'); if (!bagCount(p.bag, 'bandage')) bagAdd(p.bag, 'bandage', 1, p.slots + 1); f.healed = false; this.radio([['tomas', 'Shrapnel when it burst. You\'re leaking. Bandage it before you do anything else — blood is a trail.']], 0.3); } ok = !!f.healed; }
    else if (st.id === 'extract') { if (!this.tutEx) { this.tutEx = true; this.radio([['tomas', 'That\'s the lesson. Take what you found and come home. The hatch is on your compass.']], 0.3); } ok = false; }
    if (ok) { T.i++; T.t = 0; this.audio.play('objective_update'); }
  }

  // ------------------------------------------------------------ frame
  update(dt) {
    this.input.update(); const dir = this.dir; if (dir) dt = dir.frame(dt); // the director runs first: triggers, cutscenes, crowds; it hands back the time the world moves by (slow motion, a choice on screen)
    this.time += dt; const p = this.player; this.pathBudget = 1; this.heatNear = Math.max(0, this.heatNear - dt * 2); p.detect = 0; p.seenBy = null;
    p.update(dt, this.input);
    if (this.coop && !this.over) this.coop.update(dt);
    if (!this.over) {
      const fz = dir && dir.freeze, cine = dir && dir.busy; // a cutscene that asked for a still world: only what it scripted moves, and nothing is used or opened while the camera is away
      for (const T of this.tripods) if (!fz || T.sc || T.puppet) T.update(dt);
      if (dir) dir.late(); // (after the machines have set their own lamps: a script's dark machine stays dark, director/more.js)
      if (!fz) for (const D of this.drones) D.update(dt);
      this.al.update(dt);
      if (!fz) for (const r of this.rivals) r.update(dt);
      this._gadgets(dt); if (cine) { if (this.inter) { this.inter = null; this.interT = 0; this.hud.prompt(null); this.hud.progress(null); } } else this._interact(dt); this.x.update(dt); if (this.ow) this.ow.update(dt);
      if (this.tut) this._tutorial(dt);
      if (this.input.consume('bag')) { if (this.uiOpen) this.hud.closePanels(); else this.hud.openLoot(null); }
      if (this.input.consume('pause')) this.app.pause();
      const st = this.currentStep(); if (st && st.type === 'reach') this._checkSteps();
      // raid clock
      if (this.timeTotal && !(dir && dir.holdClock)) { const before = this.timeLeft; this.timeLeft = Math.max(0, this.timeLeft - dt);
        if (before > 180 && this.timeLeft <= 180) { this.hud.warn('THE SWEEP BEGINS IN 3:00', 4); this.stock([['wren', this.ow ? 'All crews — they\'re forming up for a sweep. Three minutes. Be inside your walls with your haul before then, or it stays out there with you.' : 'Runner — they\'re forming up for a sweep. Three minutes. Be underground before then.']]); }
        if ((before > 0 || this.ow) && this.timeLeft <= 0 && !this.sweep) { this.sweep = true; this.hud.warn('THE SWEEP', 5); this.audio.play('tripod_hymn', { vol: 1 }); }
        if (this.sweep && !this.isGuest) { this.sweepT = (this.sweepT || 0) - dt; if (this.sweepT <= 0) { this.sweepT = 6; for (const T of this.tripods) if (T.state !== 'dead' && T.state !== 'hunt' && T.state !== 'stunned') { const tg = this.ow ? this.nearestPlayer(T.pos) : p; if (tg.concealed || tg.dead) continue; T.lastKnown.copy(tg.pos); T.target = tg; T.suspicion = 1; T.setState('hunt'); } } }
      }
      // temp fires burn
      for (let i = this.tempFires.length - 1; i >= 0; i--) { const f = this.tempFires[i]; f.t -= dt; if (f.t <= 0) { f.on = false; this.tempFires.splice(i, 1); const k = this.world.fires.indexOf(f); if (k >= 0) this.world.fires.splice(k, 1); continue; } if (Math.hypot(f.x - p.pos.x, f.z - p.pos.z) < 1.2) p.takeDamage(14 * dt, { type: 'heat' }); }
      this._music(dt); this._ambience(dt); this._radio(dt);
    }
    this.world.update(dt, this);
    this.cullT = (this.cullT || 0) - dt; if (this.cullT <= 0) { this.cullT = 0.2; this.world.cull(this.gfx.camera.position, this.gfx.fog.density); }
    this.fx.update(dt, this.gfx.camera, this.world, p.pos);
    // post fx state
    const u = this.gfx.fu; u.damage.value = p.hurtT; u.low.value = p.dead ? 1 : Math.max(0, 1 - p.hp / (p.maxHp * 0.35)); u.heat.value = this.heatNear; u.scope.value = p.aimT * (p.weapon && p.weapon.def.zoom ? 0.5 : 0.08);
    this.audio.muffle(!!p.indoor && false);
    if (p.hp < p.maxHp * 0.3 && !p.dead) this.audio.loop('heart', 'heartbeat_loop', 0.8); else this.audio.stopLoop('heart');
    this.hud.update(this, dt);
  }
  _music(dt) {
    const p = this.player; this.combatT = Math.max(0, this.combatT - dt);
    let hunted = false, near = false; for (const T of this.tripods) { if (T.state === 'dead') continue; if (T.state === 'hunt' && T.target === p) hunted = true; const d = Math.hypot(T.pos.x - p.pos.x, T.pos.z - p.pos.z); if (d < 75 || (T.state !== 'patrol' && d < 130)) near = true; }
    const s = hunted || this.combatT > 0 ? 'combat' : near || p.detect > 0.35 || this.sweep ? 'tension' : 'calm';
    if (s !== this.musicState) { this.musicHold = (this.musicHold || 0) + dt; const need = s === 'combat' ? 0 : s === 'tension' && this.musicState === 'calm' ? 0.5 : 5; if (this.musicHold >= need) { this.musicState = s; this.musicHold = 0; this.audio.setMusic(s === 'calm' ? this.def.music : s, s === 'combat' ? 1 : 3); } } else this.musicHold = 0;
  }
  _ambience(dt) {
    const p = this.player; this.audio.loop('amb', this.def.amb, p.indoor ? 0.25 : 0.55); if (this.gfx.env.rain > 0) this.audio.loop('rain', 'amb_rain_loop', (p.indoor ? 0.25 : 0.6) * this.gfx.env.rain); if (p.indoor) this.audio.loop('room', 'amb_interior_loop', 0.5); else this.audio.stopLoop('room', 1);
    const nf = (this.fx.near || []).find((e) => e.fire); if (nf) this.audio.loop('fire', 'fire_loop', 0.8, nf.f, 26); else this.audio.stopLoop('fire', 0.6);
    this.ambT -= dt; if (this.ambT <= 0) { this.ambT = 14 + Math.random() * 26; const a = Math.random() * 6.28; _a.set(p.pos.x + Math.cos(a) * 80, 2, p.pos.z + Math.sin(a) * 80); this.audio.play(Math.random() < 0.55 ? 'distant_gunfire' : 'metal_stress', { pos: _a, max: 260, vol: 0.7 }); }
    // radiation: the ground under a walking machine, and close around it, cooks whoever stands there (a stunned machine is dark)
    { let rad = 0; if (!p.dead && !p.caged && !p.grabbed && !p.safe && !p.cine && !this.tut) for (const t of this.tripods) { if (t.state === 'dead' || t.state === 'stunned' || t.tame) continue; const R = RAD_R * (t.k || 1) * (t.radK || 1), d = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z); if (d < R) rad = Math.max(rad, 1 - d / R); }
      this.rad = rad; if (rad > 0) { p.takeDamage((RAD_MIN + (RAD_MAX - RAD_MIN) * rad) * dt * (p.radMul ?? 1), { type: 'rad' }); this.hud.warn('RADIATION', 0.4, true); this.radT = (this.radT || 0) - dt; if (this.radT <= 0) { this.radT = 0.22 - rad * 0.16; this.audio.play('geiger_tick', { vol: 0.5 + rad * 0.4, jitter: 0.03 }); } } }
    // detection ticker
    if (p.detect > 0.12 && p.detect < 1) { this.tickT = (this.tickT || 0) - dt; if (this.tickT <= 0) { this.tickT = 0.5 - p.detect * 0.42; this.audio.play('geiger_tick', { vol: 0.35 + p.detect * 0.4, jitter: 0.02 }); } }
  }
  _radio(dt) { this.radioT -= dt; if (this.radioT <= 0 && this.radioQ.length) { const [who, text] = this.radioQ.shift(); this.hud.radio(who, text); this.audio.play('radio_blip', { vol: 0.6 }); this.radioT = 2.2 + text.length * 0.055; } }

  // Result bookkeeping: what comes home.
  haul() {
    if (this.dir) this.dir.ended(); /* (a kit a script took away is the runner's again before it is counted: director/more.js) */ const p = this.player; const bag = p.bag.map((s) => ({ ...s }));
    for (const w of p.weapons) { if (w.mag > 0) bagAdd(bag, w.load || w.def.ammo, w.mag, 999); }
    const out = { bag, weapons: p.weapons.map((w) => w.def.item), value: bagValue(bag) };
    return this.loadout.kit ? stripKit(out, this.loadout.kit) : out; // a scavenger kit's own things are handed back at the hatch: only what was found comes home
  }
  // what is on the runner right now, by item ({ id: n }): the pack, both weapons and the rounds in them
  carried() { if (this.dir) this.dir.ended(); const p = this.player, t = {}; for (const s of p.bag) t[s.id] = (t[s.id] || 0) + s.n; for (const w of p.weapons) { t[w.def.item] = (t[w.def.item] || 0) + 1; if (w.mag > 0) { const am = w.load || w.def.ammo; t[am] = (t[am] || 0) + w.mag; } } return t;
  }
  dispose() {
    if (this.dir) this.dir.dispose(); if (this.coop && !this.over) this.coop.leave('left'); if (this.coop) this.coop.disposeAll(); if (this.ow) this.ow.dispose();
    this.disposed = true; this.hud.end(); this.audio.stopAllLoops(); this.gfx.onThunder = null;
    for (const t of this.tripods) t.dispose(); for (const d of this.drones) d.dispose(); this.al.dispose(); for (const r of this.rivals) r.dispose(); for (const g of this.gadgets) this.gfx.scene.remove(g.mesh); for (const g of this.dynamic) { this.gfx.scene.remove(g); if (g.isInstancedMesh) g.dispose(); } // (the Pens rows: their instance buffer is theirs, the figure geometry is shared)
    this.x.dispose(); if (this.player) this.player.dispose(); if (this.world) this.world.dispose(); this.fx.clear();
    const u = this.gfx.fu; u.damage.value = 0; u.low.value = 0; u.heat.value = 0; u.scope.value = 0;
  }
}
