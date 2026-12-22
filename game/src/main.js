import * as THREE from 'three';
import { Gfx } from './core/gfx.js';
import { Assets, buildMaterials, Mats } from './core/assets.js';
import { Input } from './core/input.js';
import { AudioEngine } from './core/audio.js';
import { Save } from './core/save.js';
import { FX } from './game/fx.js';
import { Raid } from './game/raid.js';
import { Tripod } from './game/tripod.js';
import { Hud } from './ui/hud.js';
import { Menus } from './ui/menus.js';
import { ITEMS, WEAPONS } from './game/data.js';
import { SCAV_KIT, kitTally, raidKit, tally, genBonus, listText } from './game/safety.js';
import { INTRO_CARDS, MISSIONS, CHAPTERS, PEN, endingCards } from './game/story.js';
import { perks, residents, rep as magpieRep, repWord, REP_MIN, REP_MAX, findMission, dayNumber } from './game/people.js';
import { bagAdd, stashAdd, stashTake } from './game/inv.js';
import { KNIFE } from './game/knife.js';
import { deathReport } from './game/report.js';
import * as wounds from './game/wounds.js';
import { hear } from './game/social.js';

const $ = (id) => document.getElementById(id);

// A quiet street with one machine walking it: the backdrop for the title and the shelter menus.
class TitleScene {
  constructor(app) {
    this.app = app; this.gfx = app.gfx; this.audio = app.audio; this.fx = app.fx; this.time = 0; this.rivals = []; this.tripods = [];
    this.player = { pos: new THREE.Vector3(0, 0, -900), dead: false, detect: 0, crouch: true, speedNow: 0, indoor: null };
    this.x = { sightMul: 1, clouds: [], blocks: () => false }; this.perk = { eyeMul: 1, probeMul: 1 };
    this.world = { half: 400, waterZ: -400, los: () => true, isIndoor: () => null, raycast: (a, b, c, d, e, f, m) => m, nearestNode: () => ({ x: 0, z: 70, links: [] }), addCol() {}, fires: [], lamps: [] };
    const g = new THREE.PlaneGeometry(900, 900); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    this.ground = new THREE.Mesh(g, Mats.asphalt); this.ground.receiveShadow = true; this.gfx.scene.add(this.ground);
    this.tripod = new Tripod(this, { x: 26, z: 78, links: [] }, { id: 0, hold: { x: 8, z: 74, r: 30 } }); this.tripods.push(this.tripod);
  }
  noise() {} onHymn() {} onTripodAlert() {} onTripodLost() {} onBeamWarn() {} onTripodDeath() {} toast() {} damageHuman() {} addFire() {} spawnCore() {}
  update(dt) {
    this.time += dt; this.tripod.update(dt); const cam = this.gfx.camera, t = this.time;
    const port = this.gfx.portrait; if (Math.abs(cam.fov - (port ? 78 : 50)) > 0.1) { cam.fov = port ? 78 : 50; cam.updateProjectionMatrix(); }
    cam.position.set(Math.sin(t * 0.05) * 5, 1.35 + Math.sin(t * 0.21) * 0.08, Math.cos(t * 0.04) * 3);
    const T = this.tripod.pos; cam.lookAt(T.x * 0.75, T.y * 0.6, T.z);
    this.audio.setListener(cam.position, Math.atan2(T.x, T.z) + Math.PI);
    this.fx.update(dt, cam, null, null);
  }
  dispose() { this.tripod.dispose(); this.gfx.scene.remove(this.ground); this.ground.geometry.dispose(); this.fx.clear(); }
}

import { Net } from './core/net.js';
import { Api, WsNet } from './core/wsnet.js';
import { Lobby } from './ui/lobby.js';
import { OPEN_MAPS, MAP0, FREE_KITS, HQ_NAMES, raidLen, quickDef } from './game/opendata.js';
import { Pad } from './core/gamepad.js';
import { TouchOpts } from './core/touchopts.js';
import { clock as homeClock, Home } from './game/home.js';
import { LocalApi, Progress, rankKit, roamMission, roamSlot } from './game/roam.js';
class App {
  constructor() {
    this.save = new Save(); this.gfx = new Gfx($('view')); this.audio = new AudioEngine(); this.input = new Input(); this.mode = 'boot'; this.net = new Net(); this.raid = null; this.title = null; this.frame = 0;
    const unlock = () => this.audio.unlock(); for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(ev, unlock, { passive: true, capture: true }); window.addEventListener('keydown', unlock); // (iOS only lets sound start from the end of a touch)
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.mode === 'raid') this.pause(); if (this.audio.ctx) this.audio.ctx.suspend().catch(() => {}); } else if (this.audio.ctx) this.audio.ctx.resume().catch(() => {}); });
  }
  boot(p, m) { $('bootfill').style.width = Math.round(p * 100) + '%'; if (m !== undefined) $('bootmsg').textContent = m; }
  showBoot(on, title) { const b = $('boot'); if (title) b.querySelector('.boot-title').textContent = title; clearTimeout(this._bootT); if (on) { b.classList.remove('hidden', 'gate'); b.style.opacity = 1; } else { b.style.opacity = 0; this._bootT = setTimeout(() => b.classList.add('hidden'), 800); } }

  async start() {
    this.boot(0.05, 'Waking the Burrow');
    buildMaterials(this.gfx.renderer); this.fx = new FX(this.gfx); this.hud = new Hud(this); this.opts = new TouchOpts(this); this.menus = new Menus(this); this.pad = new Pad(this); this.pad.applyTv(); this.api = new Api(this.save.data.open); this.lobby = new Lobby(this);
    await Assets.loadManifests(); this.boot(0.3, 'Counting heads');
    await Promise.all([Assets.loadScene('survivor'), this.gfx.setEnv('dusk')]); this.boot(0.8, 'Listening for the Hymn');
    this.applySettings(); this.fx.setEnv(this.gfx.env);
    this.net.init().then(() => { if (!this.net.ok && !this.net.p2p) return; this.net.presence({ g: { s: 'hub' } }); this.net.peerCb = () => { this.coopChip(); this.roomPanel(true); }; this.coopChip(); });
    this.last = performance.now(); requestAnimationFrame((t) => this.loop(t));
    await this.toTitle(true); this.boot(1, '');
    // The theme should be playing when the title is first seen. A browser only lets sound start after a touch, so where
    // this one refuses, the loading screen stays up and asks for one; where it allows it, the title opens by itself.
    const A = this.audio, b = $('boot'); A.unlock(); const e = A.ctx && A.entry('theme_main'); if (e) { try { await Promise.race([A.load(e.file), new Promise((r) => setTimeout(r, 4000))]); } catch (x) { /* plays when it arrives */ } }
    if (this.mode === 'loading') return; // already deploying: that loading screen is its own
    if (!A.ctx || A.ctx.state === 'running' || this.mode !== 'title') { setTimeout(() => { if (this.mode !== 'loading') this.showBoot(false); }, 400); return; }
    this.boot(1, 'Touch to begin'); b.classList.add('gate'); const EV = ['touchend', 'click', 'pointerup', 'keydown']; let fin = false;
    const done = () => { if (fin) return; fin = true; for (const ev of EV) window.removeEventListener(ev, go, true); const g = b.classList.contains('gate'); b.classList.remove('gate'); if (g) this.showBoot(false); };
    const go = () => { A.unlock(); if (A.ctx.state === 'running') done(); else A.ctx.resume().then(done, () => {}); };
    for (const ev of EV) window.addEventListener(ev, go, true);
  }
  applySettings() { const s = this.save.data.settings; if (this.gfx.quality !== s.quality) this.gfx.setQuality(s.quality); this.input.sens = s.sens; this.audio.vol.music = s.music; this.audio.vol.sfx = s.sfx; this.audio.applyVol(); if (this.opts) this.opts.apply(); }
  goFullscreen() { try { const el = document.documentElement; const f = el.requestFullscreen || el.webkitRequestFullscreen; if (f && !document.fullscreenElement && this.input.touch) { const p = f.call(el); if (p && p.catch) p.catch(() => {}); } } catch (e) { /* refused */ } }

  async ensureTitle(env = 'dusk') { if (!this.title) { await this.gfx.setEnv(env); this.fx.setEnv(this.gfx.env); this.title = new TitleScene(this); } }
  async toTitle(first) { this.setMode('title'); await this.ensureTitle(); this.audio.setMusic('theme_main'); this.menus.title(); }
  newGame() { this.audio.setMusic('theme_main'); this.menus.cards(INTRO_CARDS, () => { this.save.data.started = true; this.save.save(); this.deploy(MISSIONS[0]); }); }
  async toHub() { if (this.save.data.captive) return this.deploy(PEN, { captive: this.save.data.captive.items }); this.setMode('hub'); this.net.presence({ g: { s: 'hub' } }); { const S = this.save.data; for (const k in S.stash) if (!ITEMS[k] || !(S.stash[k] > 0)) delete S.stash[k]; S.plan = (S.plan || []).filter((s) => ITEMS[s.id]); for (const k of ['w1', 'w2', 'armor', 'pack']) if (S.equip[k] && !ITEMS[S.equip[k]]) S.equip[k] = null; } await this.ensureTitle(); this.audio.setMusic('shelter'); this.audio.loop('amb', 'amb_shelter_loop', 0.5); this.menus.hub(); }

  // ---- co-op: a chip on the title and hub screens that shows who is on the wire, and joins a partner's raid
  coopOffer() {
    for (const p of this.net.peers()) { const g = p.pres && p.pres.g; if (!g || typeof g !== 'object' || g.s !== 'raid' || !g.host || g.full) continue; const id = String(g.mi || ''); const m = /^roam_[a-z]+$/.test(id) ? roamMission(id.slice(5)) : findMission(id);
      const seed = Number(g.seed), rid = String(g.rid || ''); if (m && Number.isFinite(seed) && /^[a-z0-9]{1,12}$/.test(rid)) return { m, seed: Math.floor(seed), host: p.id, rid }; }
    return null;
  }
  coopChip() {
    let el = $('coop'); if (!el) { el = document.createElement('button'); el.id = 'coop'; document.body.appendChild(el); el.onclick = () => { const o = this.coopOffer(); if (this.mode !== 'hub' && this.mode !== 'title') return; if (!o) { if (this.net.p2p) { this.audio.unlock(); this.audio.play('ui_click', { vol: 0.7 }); this.roomPanel(); } return; } this.audio.unlock(); this.audio.play('ui_confirm', { vol: 0.7 }); this.goFullscreen(); const S = this.save.data; if (!S.started) { S.started = true; this.save.save(); } if (o.m.roam) return this.deployRoam({ map: o.m.map, seed: o.seed, coop: { role: 'guest', host: o.host, rid: o.rid } }); if (S.captive) return; this.deploy(o.m, { seed: o.seed, coop: { role: 'guest', host: o.host, rid: o.rid } }); }; }
    const N = this.net; const show = (N.ok || N.p2p) && (this.mode === 'hub' || this.mode === 'title'); el.classList.toggle('hidden', !show); if (!show) { this.roomPanel(true); return; }
    const o = this.coopOffer(), n = this.net.peers().length; el.classList.toggle('go', !!o);
    el.classList.toggle('tap', N.p2p && !o); if (N.p2p && !N.linked && !o) { el.textContent = N.code ? 'ROOM ' + N.code + ' · waiting for your crew' : 'CO-OP · host or join a room'; el.dataset.m = this.mode; return; }
    el.textContent = o ? (o.m.roam ? 'JOIN HQ DEFENSE · ' + o.m.name : 'JOIN THE RAID · ' + (o.m.free ? 'Free Raid' : o.m.name)) : N.p2p && N.hosting ? 'ROOM ' + N.code + ' · ' + n + ' other survivor' + (n > 1 ? 's' : '') + ' here — start a raid and they can join' : n ? 'CO-OP · ' + n + ' other survivor' + (n > 1 ? 's' : '') + ' here — start a raid and they can join' : 'CO-OP · nobody else here yet'; el.dataset.m = this.mode;
  }
  // peer-to-peer room panel (plain web host only): host a room and read out its code, or type a partner's code
  roomPanel(refresh) {
    let el = $('room'); if (refresh && (!el || el.classList.contains('hidden'))) return; const N = this.net;
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
    if (!el) { el = mk('div'); el.id = 'room'; document.body.appendChild(el); }
    if (this.mode !== 'hub' && this.mode !== 'title') { el.classList.add('hidden'); return; }
    el.classList.remove('hidden'); el.textContent = ''; const box = mk('div', 'room-box'); el.appendChild(box); box.appendChild(mk('h2', '', 'CO-OP ROOM'));
    const status = mk('p', 'room-st'); box.appendChild(status); const row = mk('div', 'room-row'); box.appendChild(row);
    const btn = (txt, pri, fn) => { const b = mk('button', 'x' + (pri ? ' pri' : ''), txt); b.onclick = () => { this.audio.unlock(); this.audio.play('ui_click', { vol: 0.7 }); fn(b); }; row.appendChild(b); return b; };
    const say = (t) => { this._roomMsg = t; this.roomPanel(true); };
    const why = (e) => (e && e.type === 'peer-unavailable' ? 'No room with that code. Check it with whoever opened the room.' : e && e.message === 'full' ? 'That room is full (four players).' : e && e.type === 'unavailable-id' ? 'That code was taken — try again.' : e && e.message === 'code' ? 'A room code is four letters.' : 'Could not connect. Check your signal and try again.');
    if (this._roomBusy) { status.textContent = this._roomBusy; }
    else if (N.hosting) { const n = N.peers().length; status.textContent = (n ? n + ' connected. ' : '') + 'Give this code to your crew — up to four players. Keep the game open. Whoever starts a raid first hosts it; the others get a JOIN button.'; box.insertBefore(mk('div', 'room-code', N.code), row); btn('CLOSE ROOM', false, () => { N.p2pLeave(); say(''); }); }
    else if (N.linked) { const n = N.peers().length; status.textContent = 'Connected to room ' + N.code + ' with ' + n + ' other player' + (n > 1 ? 's' : '') + '. Whoever starts a raid first hosts it — the others get a JOIN button.'; btn('LEAVE ROOM', false, () => { N.p2pLeave(); say(''); }); }
    else {
      status.textContent = this._roomMsg || 'Play with up to three friends. One of you hosts a room and shares its four-letter code; the others type it in.';
      const busy = (t, pr) => { this._roomBusy = t; this._roomMsg = ''; this.roomPanel(true); pr.then(() => { this._roomBusy = null; this._roomMsg = ''; this.roomPanel(true); this.coopChip(); }, (e) => { this._roomBusy = null; say(why(e)); }); };
      btn('HOST A ROOM', true, () => busy('Opening a room…', N.p2pHost()));
      const inp = mk('input', 'room-in'); inp.type = 'text'; inp.maxLength = 4; inp.placeholder = 'CODE'; inp.autocapitalize = 'characters'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('autocorrect', 'off'); inp.setAttribute('enterkeyhint', 'go'); row.appendChild(inp);
      const go = () => busy('Looking for the room…', N.p2pJoin(inp.value)); inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); }; inp.onkeyup = (e) => e.stopPropagation(); btn('JOIN', false, go);
    }
    const foot = mk('div', 'room-row'); box.appendChild(foot); const x = mk('button', 'x', 'BACK'); x.onclick = () => { this._roomMsg = ''; el.classList.add('hidden'); }; foot.appendChild(x);
  }
  setMode(m) { this.mode = m; this.coopChip(); }

  async deploy(mission, opts = {}) {
    const S = this.save.data, eq = S.equip; this.setMode('loading'); this.menus.clear(); this.audio.stopAllLoops(); this.net.busy();
    this.showBoot(true, mission.name.toUpperCase()); this.boot(0.02, 'Climbing the stairwell'); this.audio.setMusic(null, 1.5);
    await new Promise((r) => setTimeout(r, 450));
    if (this.title) { this.title.dispose(); this.title = null; }
    const stash0 = JSON.stringify(S.stash), raids0 = S.stats.raids, ins0 = JSON.stringify(S.ins || {}); const pen = !!mission.pen, pk = perks(S), gb = genBonus(S.prestige);
    // The free scavenger kit: asked for, or all there is when no weapon is equipped. A worn pistol, a few rounds, a bandage and a
    // blunt knife. Nothing of your own goes up (so nothing of yours can be lost), there is no secure pouch, and the kit's own
    // things are handed back at the hatch; whatever you find is yours.
    const kit = !pen && !mission.tutorial && (!!opts.kit || !(eq.w1 || eq.w2)); const slots = (eq.pack && !pen && !kit ? ITEMS[eq.pack].slots : 6) + gb.slots; const bag = [];
    if (kit) for (const [id, n] of SCAV_KIT.bag) bagAdd(bag, id, n, slots);
    else if (!pen) for (const p of S.plan) { const n = Math.min(p.n, S.stash[p.id] || 0); if (n > 0) { const left = bagAdd(bag, p.id, n, slots); if (n - left > 0) stashTake(S.stash, p.id, n - left); } }
    const weapons = pen ? [] : kit ? SCAV_KIT.w.slice() : [eq.w1, eq.w2].filter(Boolean).map((id) => ITEMS[id].weapon);
    // insurance is written down here, at the hatch, against what is actually going up: never afterwards
    const ins = {}; if (!pen && !kit && !mission.tutorial) { const have = tally(bag); for (const k of ['w1', 'w2', 'armor', 'pack']) if (eq[k]) have[eq[k]] = (have[eq[k]] || 0) + 1; for (const id in S.ins || {}) { const n = Math.min(S.ins[id] | 0, have[id] || 0); if (n > 0) ins[id] = n; } S.ins = {}; }
    if (S.upgrades.infirmary >= 2 && !pen) bagAdd(bag, 'bandage', 1, slots); if (pk.freeDecoy && !pen && !mission.tutorial) bagAdd(bag, 'decoy', pk.freeDecoy, slots);
    const loadout = { weapons, armor: pen || kit ? null : eq.armor, slots, bag, secure: pen || kit ? 0 : 2 + S.upgrades.lockers + gb.secure, maxHp: 100 + S.upgrades.infirmary * 10 + pk.hpAdd - (S.hungry ? 15 : 0), bleedMul: S.upgrades.infirmary >= 3 ? 0.6 : 1, hungry: S.hungry, kit: kit ? { w: SCAV_KIT.w.map((w) => WEAPONS[w].item), bag: kitTally() } : null, ins };
    // the knife on your belt keeps its wear between raids; come home without one and the Burrow finds you a spare, or a blunt one
    if (pen) loadout.knife = 0; else if (kit) loadout.knife = SCAV_KIT.knife; else if (!mission.tutorial && S.knife !== undefined) { if (!(S.knife > 0)) S.knife = stashTake(S.stash, 'knife', 1) ? KNIFE.uses : KNIFE.dull; loadout.knife = S.knife; }
    S.stats.raids++; this.save.save();
    let raid; try { raid = new Raid(this, mission, loadout, { seed: opts.seed, captive: opts.captive, coop: pen ? null : opts.coop || (this.net.ok && !mission.tutorial ? { role: 'host' } : null) }); await raid.load((p, m) => this.boot(p, m)); }
    catch (e) { console.error(e); try { if (raid) raid.dispose(); } catch (x) { /* half built */ } S.stash = JSON.parse(stash0); S.ins = JSON.parse(ins0); S.stats.raids = raids0; this.save.save(); this.boot(1, 'Something went wrong on the stairs: ' + e.message); setTimeout(() => { this.showBoot(false); this.toHub(); }, 2500); return; } // the kit goes back on the shelf
    this.raid = raid; this.mode = 'raid'; this.input.setEnabled(true); this.input.toggles.crouch = this.input.toggles.sprint = this.input.toggles.aim = false; this.showBoot(false);
    if (raid.joinFailed) raid.toast('Could not reach the raid — you are on your own. They may need to share the page with you as “can interact”.'); else if (raid.coop && !raid.coop.isHost) raid.toast('You are topside with your crew');
    if (kit) raid.hud.banner('SCAVENGER KIT', 'Nothing of yours is at risk · no secure pouch · what you find is yours', false);
    if (CHAPTERS[mission.chapter] && !mission.free && !mission.pen && !mission.daily && !S.done[mission.id]) this.audio.sting('sting_chapter', 0.8);
  }
  // ---- open world: lobby -> server finds a raid -> connect -> build the map -> play -> back to the lobby
  async toLobby() { this.setMode('lobby'); await this.ensureTitle(); this.audio.setMusic('theme_main'); this.api.store = this.save.data.open; this.lobby.open(); }
  async deployOpen(mapKey, scav) {
    const L = this.lobby, api = this.api; if (L.busy) return; this.goFullscreen(); L.busy = scav ? 'Finding a way in with the Scavengers…' : 'Finding a raid…'; L.msg = ''; L.render();
    const fail = (m) => { L.busy = ''; L.msg = m; L.render(); this.audio.play('ui_error'); };
    const gone = () => this.mode !== 'lobby' || !L.el; // they backed out while it searched
    const f = await api.call('find', { map: mapKey, scav: scav ? 1 : 0, pve: L.S.pve ? 1 : 0, quick: L.S.quick ? 1 : 0 }); if (gone()) { L.busy = ''; return; } if (f.err || !f.match) return fail(f.err || 'No raid would take you.');
    scav = !!scav || !!f.match.scav; // (the server's word on it: an account whose kit is still out in this raid walks back in on that run, whatever was asked for)
    const net = new WsNet(); let hi; try { hi = await net.connect(api.url, f.match, api.ident().id); } catch (e) { net.close(); if (gone()) { L.busy = ''; return; } return fail('Found a raid but could not get on its wire. Try again.'); }
    if (gone()) { net.close(); L.busy = ''; return; }
    L.busy = ''; L.close(); const M = OPEN_MAPS[f.match.map] || OPEN_MAPS[MAP0]; const up = (f.squad && f.squad.up) || {};
    const mission = { id: 'ow', name: M.n, level: M.level, chapter: 3, time: raidLen(f.match.quick), def: f.match.quick ? quickDef(f.match.seed) : null, steps: [], free: true, open: true, noTomas: true };
    this.setMode('loading'); this.menus.clear(); this.audio.stopAllLoops(); this.showBoot(true, M.n.toUpperCase()); this.boot(0.02, scav ? 'Pulling a dead man\'s coat on' : 'Reporting to ' + HQ_NAMES[f.match.slot]); this.audio.setMusic(null, 1.5);
    await new Promise((r) => setTimeout(r, 450)); if (this.title) { this.title.dispose(); this.title = null; }
    const kit = scav && f.match.rejoin > 1 ? { w: [], bag: [], knife: 0 } /* a dropped connection gets the kit back once (the server then wants two back); after that the quartermaster issues nothing */ : scav ? raidKit(f.match.kit, WEAPONS) : FREE_KITS[Math.min(FREE_KITS.length - 1, up.quarters | 0)]; const bag = []; for (const [id, n] of kit.bag) bagAdd(bag, id, n, 12); const kitNote = scav && f.match.rejoin > 1 ? 'The quartermaster issues one kit a run, and one more for a lost line. You go back in with your hands.' : scav && f.match.rejoin ? 'Lost line: the kit is issued once more. Both are owed back at the bank.' : ''; // (a scavenger kit is whatever the server says it is: it is the server that wants it back)
    const gb = genBonus(f.me && f.me.gen); if (f.insPaid && Object.keys(f.insPaid).length) this.insNote = 'Insured kit is back in the squad stash: ' + listText(f.insPaid);
    const loadout = { weapons: kit.w.slice(), armor: null, slots: 12 + gb.slots, bag, secure: scav ? 0 : 2 + (up.lockers | 0) + gb.secure, maxHp: 100 + 10 * (up.infirmary | 0), bleedMul: 1 }; if (scav) { loadout.knife = kit.knife; loadout.kit = { w: kit.w.map((w) => WEAPONS[w].item), bag: kitTally(kit) }; }
    const raid = new Raid(this, mission, loadout, { seed: f.match.seed, open: { api, net, match: f.match, hi, squad: f.squad, scav } });
    try { await raid.load((p, m) => this.boot(p, m)); if (!net.ok) throw new Error('the wire to the server dropped'); } catch (e) { console.error(e); try { raid.dispose(); } catch (x) { /* half built */ } net.close(); this.boot(1, 'Something went wrong at the gate: ' + e.message); setTimeout(() => { this.showBoot(false); this.toLobby(); }, 2500); return; }
    this.raid = raid; this.mode = 'raid'; this.input.setEnabled(true); this.input.toggles.crouch = this.input.toggles.sprint = this.input.toggles.aim = false; this.showBoot(false);
    raid.hud.banner(scav ? 'SCAVENGER KIT' : HQ_NAMES[f.match.slot].toUpperCase(), scav ? 'Nothing of yours at risk · no pouch · one life · find a tunnel hatch before the sweep' : 'Your squad\'s walls until midnight Pacific', false);
    if (this.insNote) { raid.toast(this.insNote); this.insNote = ''; } if (kitNote) setTimeout(() => { if (this.raid === raid) raid.toast(kitNote); }, 4200);
  }
  // ---- free roam: the open map for one crew of up to four on the ordinary co-op room; no server
  async toRoam() { this.setMode('title'); await this.ensureTitle(); this.audio.setMusic('theme_main'); this.menus.roam(); }
  async deployRoam(o = {}) {
    this.goFullscreen(); const S = this.save.data; const api = new LocalApi(this.save, () => this.net.me || 'me'); const up = S.roam.up; const prog = new Progress(this.save), pk = prog.perks; this.save.save();
    if (!o.coop && !prog.mapOpen(o.map || MAP0)) o.map = MAP0; // (joining a friend's outing is always allowed)
    const coop = o.coop || (this.net.ok ? { role: 'host', rid: Math.random().toString(36).slice(2, 10) } : null); const seed = Number.isFinite(o.seed) ? o.seed : Math.floor(Math.random() * 1e9), slot = roamSlot();
    const match = { id: (coop && coop.rid) || Math.random().toString(36).slice(2, 10), seed, slot, map: OPEN_MAPS[o.map] ? o.map : MAP0 }; api.match = match; const mission = roamMission(match.map);
    this.setMode('loading'); this.menus.clear(); this.audio.stopAllLoops(); this.net.busy(); this.showBoot(true, mission.name.toUpperCase()); this.boot(0.02, 'Reporting to ' + HQ_NAMES[slot]); this.audio.setMusic(null, 1.5);
    await new Promise((r) => setTimeout(r, 450)); if (this.title) { this.title.dispose(); this.title = null; }
    const gb = genBonus(S.prestige), back = (await api.call('state')).insPaid; // (insured kit lost last time is put back on the shelf as this outing starts)
    const kit = rankKit(FREE_KITS[Math.min(FREE_KITS.length - 1, up.quarters | 0)], pk); const bag = []; for (const [id, n] of kit.bag) bagAdd(bag, id, n, pk.slots + gb.slots);
    const loadout = { weapons: kit.w.slice(), armor: null, slots: pk.slots + gb.slots, bag, secure: 2 + (up.lockers | 0) + pk.secure + gb.secure, maxHp: 100 + 10 * (up.infirmary | 0) + pk.hp, bleedMul: 1 };
    const raid = new Raid(this, mission, loadout, { seed, open: { api, net: this.net, match, hi: { sid: 'roam', left: 0 }, squad: api.view(), roam: true, prog, coop, name: S.open.name || 'Runner' } });
    try { await raid.load((p, m) => this.boot(p, m)); } catch (e) { console.error(e); this.boot(1, 'Something went wrong at the gate: ' + e.message); setTimeout(() => { this.showBoot(false); this.toTitle(); }, 2500); return; }
    this.raid = raid; this.mode = 'raid'; this.input.setEnabled(true); this.input.toggles.crouch = this.input.toggles.sprint = this.input.toggles.aim = false; this.showBoot(false);
    if (raid.joinFailed) raid.toast('Could not reach your crew — you are on your own.'); else if (back) raid.toast('Insured kit is back in your stash: ' + listText(back));
    raid.hud.banner(HQ_NAMES[slot].toUpperCase(), 'Your walls until midnight Pacific', false);
  }
  endOpen(res) {
    const raid = res.raid, ow = res.ow; const fade = $('fade'); fade.classList.add('on'); this.mode = 'result';
    setTimeout(() => {
      const lines = []; const out = { ok: res.ok, complete: false, list: res.list || [], value: res.value || 0, text: '', btn: ow.roam ? 'BACK' : 'BACK TO THE LOBBY', head: res.ok ? 'BANKED' : 'LOST OUTSIDE THE WALLS', col: ow.roam ? 'INTO YOUR STASH' : 'INTO THE SQUAD STASH', sub: `${raid.def.name} · ${ow.scav ? 'Scavenger kit run' : HQ_NAMES[ow.slot]}` };
      if (!res.ok && res.rep) out.rep = res.rep.rows;
      if (res.ok) lines.push((res.line || 'You are out') + '.', out.list.length ? (ow.roam ? 'Everything you carried is in your stash.' : 'Everything you carried is in the squad stash.') : 'You carried nothing out this time.'); else lines.push(res.cause + '.');
      if (res.note) lines.push(res.note);
      lines.push(ow.roam ? `This outing: ${ow.banked} rations of goods banked · ${ow.deaths} death${ow.deaths === 1 ? '' : 's'}.` : `This raid: ${ow.banked} rations of goods banked · ${ow.pkills} runner${ow.pkills === 1 ? '' : 's'} killed · ${ow.deaths} death${ow.deaths === 1 ? '' : 's'}.`);
      if (ow.prog) { const B = ow.prog.bar(); lines.push(`+${ow.xpGot} XP this outing. Rank ${B.rank} · ${B.title}` + (B.rank > ow.rank0 ? ' (up from ' + ow.rank0 + ')' : '') + (B.max ? '.' : ` — ${B.into} / ${B.span} to rank ${B.rank + 1}.`) + (B.next ? ` Rank ${B.next[0]}: ${B.next[1]}.` : '')); }
      const paid = ow.contracts.filter((c) => c.paid).length; if (paid) lines.push(paid === 1 ? 'One contract was paid into the stash.' : paid + ' contracts were paid into the stash.');
      out.text = lines.join('\n\n'); raid.dispose(); this.raid = null; this.audio.stopAllLoops();
      this.ensureTitle().then(() => { fade.classList.remove('on'); this.audio.setMusic('theme_main'); this.menus.result(out, () => (ow.roam ? this.toRoam() : this.toLobby())); });
    }, 900);
  }
  pause() { if (this.mode !== 'raid' || this.raid.over) return; this.mode = 'paused'; this.input.setEnabled(false); this.hud.closePanels(); this.input.setEnabled(false); this.audio.duck(0.6); this.menus.pause(() => { this.mode = 'raid'; this.input.setEnabled(true); this.audio.duck(0); this.last = performance.now(); }, () => { this.mode = 'raid'; this.audio.duck(0); if (this.raid.ow) { this.raid.ow.finish({ ok: false, cause: 'You walked off the map and left it all behind' }); return; } this.raid.over = true; this.endRaid({ ok: false, cause: 'You turned back and left it all behind', raid: this.raid, abandoned: true }); }); }

  endRaid(res) {
    const raid = res.raid, m = raid.mission, S = this.save.data, eq = S.equip; const fade = $('fade'); fade.classList.add('on'); this.mode = 'result';
    setTimeout(() => {
      const haul = raid.haul(); const p = raid.player; const st = p.stats; const tut = !!m.tutorial; let out = { ok: res.ok, complete: false, list: [], value: 0, text: '', sub: `${raid.def.name} · Day ${S.day}` };
      const lines = []; const pen = !!m.pen, before = residents(S).length, kitRun = !!raid.loadout.kit, cover = raid.loadout.ins || {}, hasCover = Object.keys(cover).length > 0;
      // insured kit that did not come home: Odile's runners bring it back after the next climb (a day count, not a clock: nothing to wait on, nothing to gain by changing the device's time)
      const claim = (it) => { for (const k in it) if (!(it[k] > 0) || !ITEMS[k]) delete it[k]; if (!Object.keys(it).length) return false; S.claims = (S.claims || []).concat([{ it, day: S.day + 2 }]).slice(-8); lines.push('Insured: ' + listText(it) + '. Odile\'s runners will bring it down after your next climb.'); return true; };
      if (!pen && !tut && !raid.ow && p.knife && !kitRun) S.knife = res.ok ? p.knife.hp : 0; // a worn blade stays worn; a lost kit loses the knife too
      if (res.taken) {
        // carried off alive: everything you had goes on the spoil heap, and you wake standing in a row
        const kit = kitRun ? haul.bag.filter((s) => ITEMS[s.id] && ITEMS[s.id].cat !== 'quest').concat(haul.weapons.map((id) => ({ id, n: 1 }))) : p.bag.filter((s) => ITEMS[s.id] && ITEMS[s.id].cat !== 'quest').map((s) => ({ id: s.id, n: s.n })); if (!kitRun) { for (const w of p.weapons) kit.push({ id: w.def.item, n: 1 }); if (eq.armor) kit.push({ id: eq.armor, n: 1 }); if (eq.pack) kit.push({ id: eq.pack, n: 1 }); }
        S.captive = { items: kit.slice(0, 40), day: S.day, ins: hasCover ? cover : undefined }; if (!kitRun) { eq.w1 = eq.w2 = eq.armor = eq.pack = null; if (S.plan.length > 6) S.plan.length = 6; } S.stats.taken = (S.stats.taken || 0) + 1; out.taken = true; // (a scavenger kit run left your own gear at home)
        out.text = res.cause + '.'; lines.push(res.cause + '.', 'The lid closes. It does not hurt. That is the worst of it.', 'You are not dead. The machine walks north for a long time, and when the basket opens you are set down, gently, in a row.');
        for (const k of raid.notes) if (!S.pages.includes(k)) S.pages.push(k);
      } else if (pen) {
        const held = S.captive; S.captive = null;
        if (res.ok) { for (const s of haul.bag) stashAdd(S.stash, s.id, s.n); eq.w1 = haul.weapons[0] || null; eq.w2 = haul.weapons[1] || null; out.list = haul.bag; out.value = haul.value; S.stats.escapes = (S.stats.escapes || 0) + 1; for (const k of raid.notes) if (!S.pages.includes(k)) S.pages.push(k);
          lines.push('You walked out of the Pens. Almost nobody has.', haul.bag.length ? 'What you pulled off the spoil heap came home with you.' : 'Your kit is still on the spoil heap. You are not.', 'Odile looks at you for a long time. "What is your name?" she asks. You tell her. She breathes out.'); }
        else { S.stats.deaths++; S.runner = (S.runner || 1) + 1; out.text = res.cause + '.'; lines.push(res.cause + '.', 'Nobody carries you home from the Pens. The Burrow waits three nights, then gives your bunk and your number to the next runner.', 'You are that runner. The stash is yours. Everything the last one carried is gone' + (held && held.items.length ? ' — ' + held.items.length + ' things on a heap that no one will ever sort.' : '.')); if (held && held.ins) claim({ ...held.ins }); } // (what was insured when the basket closed is lost for good now: the policy pays)
      } else if (res.ok) {
        for (const s of haul.bag) stashAdd(S.stash, s.id, s.n);
        const ws = haul.weapons; if (kitRun) { for (const w of ws) stashAdd(S.stash, w, 1); out.list = haul.bag.concat(ws.map((id) => ({ id, n: 1 }))); lines.push('The scavenger kit went back on Odile\'s shelf. What you found is yours.'); } // (the kit pistol is not in the haul; a gun found on the way is, and goes to the stash: your own kit never left)
        else { if (eq.w1 && !ws.includes(eq.w1)) eq.w1 = null; eq.w1 = ws[0] || null; eq.w2 = ws[1] || null; out.list = haul.bag; } out.value = haul.value; S.stats.extracts++;
        for (const k of raid.notes) if (!S.pages.includes(k)) S.pages.push(k);
        if (res.complete && !m.free) {
          out.complete = true; if (!S.done[m.id] && !(m.daily && S.daily.id === m.id && S.daily.done)) { S.done[m.id] = true; for (const k in (m.reward || {})) stashAdd(S.stash, k, m.reward[k]); S.money += m.money || 0; lines.push((m.daily ? 'Contract paid: ' : m.side ? 'They insist you take something: ' : 'Odile pays out: ') + (Object.keys(m.reward || {}).map((k) => `${m.reward[k]} ${ITEMS[k].n}`).join(', ') || 'her thanks') + (m.money ? ` and ${m.money} rations.` : '.'));
            if (m.daily) { S.daily = { id: m.id, done: true }; delete S.done[m.id]; }
            if (tut) { for (const [k, n] of [['a9', 30], ['bandage', 2], ['food', 6], ['water', 4], ['pk_satchel', 1], ['cloth', 4], ['scrap', 4]]) stashAdd(S.stash, k, n); S.money += 100; lines.push('Tomas presses a satchel into your hands, already packed: rounds, bandages, a week of tins.'); } }
          // quest items are handed over
          for (const id in S.stash) if (ITEMS[id].cat === 'quest') delete S.stash[id];
        } else if (m.daily) lines.push('The contract is still open until the day turns.');
        else if (!m.free && !tut) lines.push('You came home without finishing the job. Odile says nothing. That is worse.');
        lines.unshift(`${st.looted} containers searched. ${st.shots} shots fired. ${st.kills ? st.kills + ' people will not go home tonight.' : 'Nobody died by your hand.'}`);
      } else {
        S.stats.deaths++; out.text = res.cause + '.';
        if (tut) { lines.push('Tomas pulls you back down the hatch by your collar. "Again," he says. "Slower."'); }
        else if (kitRun) { out.col = 'SCAVENGER KIT · NO SECURE POUCH'; out.rep = deathReport(raid, res.info || {}, { cause: res.cause, kit: true }).rows; lines.push(res.cause + '.', 'A runner from the east tunnel dragged you to the hatch. You went up with the scavenger kit: nothing of yours was lost, and nothing you found came back.'); for (const k of raid.notes) if (!S.pages.includes(k)) S.pages.push(k); }
        else {
          const keep = p.bag.filter((s) => ITEMS[s.id].cat !== 'quest').sort((a, b) => ITEMS[b.id].v * b.n - ITEMS[a.id].v * a.n).slice(0, res.abandoned ? 0 : raid.loadout.secure);
          if (!res.abandoned) out.rep = deathReport(raid, res.info || {}, { cause: res.cause, insured: cover, kept: keep }).rows;
          // what the policy pays: of each insured thing, as much as was still on you when you fell and did not come home in the pouch
          const lost = raid.carried(); for (const k of ['armor', 'pack']) if (eq[k]) lost[eq[k]] = (lost[eq[k]] || 0) + 1; for (const s of keep) lost[s.id] -= s.n; const back = {}; for (const id in cover) back[id] = Math.min(cover[id], lost[id] || 0);
          for (const s of keep) stashAdd(S.stash, s.id, s.n); out.list = keep; eq.w1 = eq.w2 = eq.armor = eq.pack = null; if (S.plan.length > 6) S.plan.length = 6;
          lines.push(res.cause + '.', 'A runner from the east tunnel dragged you to the hatch. Everything you carried is still up there — weapons, armour, pack — except what was in your secure pouch.'); claim(back);
          for (const k of raid.notes) if (!S.pages.includes(k)) S.pages.push(k);
        }
      }
      S.stats.tripods += raid.kills.tripod || 0; S.stats.kills += st.kills;
      // the people who dropped out of the baskets found the hatches on their own
      if (raid.rescued > 0 && !res.abandoned) { S.rescued = (S.rescued || 0) + raid.rescued; lines.push(raid.rescued === 1 ? 'One stranger came down the east hatch tonight, asking for whoever opened the basket.' : raid.rescued + ' strangers came down the east hatch tonight, asking for whoever opened the baskets.'); for (const r of residents(S).slice(before)) lines.push(`${r.n}, ${r.role.toLowerCase()}, is staying. ${r.text}`); }
      { const d = raid.repChange ? raid.repChange() : 0; if (d && !tut) { const was = magpieRep(S); S.rep.magpie = Math.max(REP_MIN, Math.min(REP_MAX, was + d)); const now = magpieRep(S); if (now !== was) lines.push((d > 0 ? 'Word reaches the Magpies. ' : 'The Magpies count their dead. ') + 'Standing with Dace: ' + repWord(now) + '.'); } }
      const pk = perks(S);
      if (!tut && !res.taken) { S.day++; const need = Math.max(0, 3 - S.upgrades.garden - pk.foodLess); const wn = pk.waterFree ? 0 : 1; const f = Math.min(need, S.stash.food || 0), w = Math.min(wn, S.stash.water || 0); if (f) stashTake(S.stash, 'food', f); if (w) stashTake(S.stash, 'water', w); S.hungry = f < need || w < wn; lines.push(S.hungry ? 'The stores could not feed everyone tonight. The Burrow is hungry.' : `The Burrow ate ${f} tins and drank its water.`); }
      { const due = (S.claims || []).filter((c) => c.day <= S.day); if (due.length) { S.claims = S.claims.filter((c) => c.day > S.day); const got = {}; for (const c of due) for (const id in c.it) if (ITEMS[id]) { stashAdd(S.stash, id, c.it[id]); got[id] = (got[id] || 0) + c.it[id]; } lines.push('Odile\'s runners came back with your insured kit: ' + listText(got) + '. It is in the stash.'); } }
      out.text = lines.join('\n\n');
      this.save.save(); raid.dispose(); this.raid = null; this.audio.stopAllLoops();
      this.ensureTitle().then(() => {
        fade.classList.remove('on'); this.audio.setMusic('shelter'); this.audio.loop('amb', 'amb_shelter_loop', 0.5);
        const after = () => { if (res.ok && out.complete && m.finale) { S.ended = true; this.save.save(); this.audio.setMusic('finale', 1); this.menus.cards(endingCards(magpieRep(S)), () => this.toTitle()); } else if (!res.ok && tut) this.deploy(m); else this.toHub(); };
        this.menus.result(out, () => (out.complete && m.outro && m.outro.length ? this.menus.dialog(m.outro, after) : after()));
      });
    }, 900);
  }

  loop(t) {
    requestAnimationFrame((x) => this.loop(x));
    let dt = (t - this.last) / 1000; this.last = t; if (dt > 0.1) dt = 0.1; if (dt <= 0) return; this.frame++; if (this.opts) this.opts.tick(dt); if (this.pad) this.pad.poll(dt);
    if (this.mode === 'raid' && this.raid) { this.raid.update(dt); this.gfx.render(dt, this.raid.player.pos); this.input.endFrame(); }
    else if (this.mode === 'paused' && this.raid) { if (this.raid.coop && this.raid.coop.list.length && !this.raid.over) { this.raid.update(dt); this.gfx.render(dt, this.raid.player.pos); this.input.endFrame(); } else this.gfx.render(0.0001, this.raid.player.pos); }
    else if (this.title && (this.mode === 'title' || this.frame % 2 === 0)) { const d = this.mode === 'title' ? dt : dt * 2; this.title.update(d); this.gfx.fu.fade.value = this.mode === 'title' ? 0 : 0.55; this.gfx.render(d, this.title.tripod.pos); this.gfx.fu.fade.value = 0; }
  }
}

const app = new App(); window.__app = app; window.__dbg = { MISSIONS, THREE, PEN, findMission, dayNumber, homeClock, Home, ITEMS, WEAPONS, LocalApi, wounds, deathReport, hear };
app.start().catch((e) => { console.error(e); $('bootmsg').textContent = 'Failed to start: ' + e.message; });
