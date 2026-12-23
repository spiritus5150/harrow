// Gameplay expansion test: attention, smoke, decoys, car alarms, hiding, basket rescue, captivity, parley, hub.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT;
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 393 } }); const errs = [];
  p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${PORT}/index.html?p=extras`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  const shot = async (n) => { if (out) { await p.evaluate(() => { const a = window.__app; if (a.raid) { a.gfx.render(1 / 60, a.raid.player.pos); a.gfx.render(1 / 60, a.raid.player.pos); } }); await p.screenshot({ path: `${out}/x_${n}.png` }); } };
  const deploy = async (pick, prep) => { await p.evaluate(([pick, prep]) => { const a = window.__app; if (prep !== 'keep') { a.save.reset(); const S = a.save.data; S.started = true; S.equip.w1 = 'w_carbine'; S.stash = { a556: 200, decoy: 2, smoke: 2, emp: 2, bandage: 2, scrap: 6 }; S.plan = [{ id: 'a556', n: 90 }, { id: 'decoy', n: 2 }, { id: 'smoke', n: 2 }, { id: 'emp', n: 2 }, { id: 'scrap', n: 6 }]; } a.gfx.setQuality(0); const M = window.__dbg.MISSIONS; a.deploy(typeof pick === 'string' ? M.find((m) => m.id === pick) : M[pick]); }, [pick, prep]);
    await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
    await p.evaluate(() => { const a = window.__app, r = a.raid; a.mode = 'probe'; a.gfx.autoScale = false; const I = a.input; I.setEnabled(true); I.touch = true; I.stick = { id: -99, x: 0, y: 0 };
      window.__step = (n, each) => { for (let i = 0; i < n; i++) { if (each && each(i) === false) return i; r.update(1 / 60); I.endFrame(); } return n; };
      window.__freeze = () => { for (const t of r.tripods) { t.__u = t.__u || t.update; t.update = () => {}; } for (const d of r.drones) { d.__u = d.__u || d.update; d.update = () => {}; } for (const v of r.rivals) { v.__u = v.__u || v.update; v.update = () => {}; } };
      window.__open = () => { const W = r.world; for (let k = 0; k < 400; k++) { const s = W.randomSpot(Math.random, (q) => q.road); if (!W.isIndoor(s.x, s.z) && Math.abs(s.x) < W.half - 60 && Math.abs(s.z) < W.half - 60) return s; } return W.randomSpot(Math.random); }; }); };

  // ================= raid 1: Marlow =================
  await deploy(2);
  let r = await p.evaluate(() => { const a = window.__app, R = a.raid, X = R.x, pl = R.player; window.__freeze(); const res = { weather: X.weather, spots: X.spots.length, alarms: X.spots.filter((s) => s.alarm).length, perk: R.perk.healMul };
    const a0 = X.attention; R.noise(pl.pos, 90, 1, pl); res.shot = +(X.attention - a0).toFixed(2); const a1 = X.attention; R.noise(pl.pos, 10, 0.25, pl); res.walk = +(X.attention - a1).toFixed(3);
    const nD = R.drones.length, nT = R.tripods.length; X.attention = 30; window.__step(3); res.tier1 = X.tier; res.dispatched = R.drones.some((d) => d.dest && Math.hypot(d.dest.x - X.lastLoud.x, d.dest.z - X.lastLoud.z) < 2) || R.drones.length > nD;
    X.attention = 55; window.__step(3); res.tier2 = X.tier; res.investigating = R.tripods.filter((t) => t.state === 'investigate').length;
    X.attention = 80; window.__step(3); res.tier3 = X.tier; res.reinforced = R.tripods.length - nT; res.extract = X.extractTime(5);
    X.attention = 100; const tl = R.timeLeft; window.__step(3); res.tier4 = X.tier; res.sweepSoon = R.timeLeft <= 120 && tl > 120; R.timeLeft = tl; window.__freeze();
    X.quietT = 0; const before = X.attention; window.__step(300); res.decay = +(before - X.attention).toFixed(2); res.hud = document.getElementById('attn').style.opacity; return res; });
  ok(r.shot > 0.5 && r.walk === 0 && r.tier1 === 1 && r.dispatched && r.tier2 === 2 && r.investigating > 0 && r.tier3 === 3 && r.reinforced === 1 && r.extract > 5 && r.tier4 === 4 && r.sweepSoon && r.decay > 1.5 && r.hud === '1', 'attention: shots raise it, tiers send a scout, converge machines, bring a reinforcement and pull the sweep in; it decays', r);
  ok(r.spots > 3 && r.alarms > 0, 'world has hiding places and cars with alarms', { spots: r.spots, alarms: r.alarms });

  // smoke blocks sight
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, X = R.x, pl = R.player; X.attention = 0; X.tier = 0; X.sightMul = 1; const G = R.tripods.find((t) => t.type === 'gleaner'); window.__G = G; pl.crouch = false; const res = { clear: 0, tries: 0 };
    // (a piece of road with nothing between the two: a random spot can have a wall or a parked van in the way, which is not what this checks. If no spot in forty is clear, that IS a failure.)
    for (; res.tries < 40 && !(res.clear > 0); res.tries++) { const s = window.__open(); G.pos.x = s.x; G.pos.z = s.z; pl.pos.set(s.x + 18, 0, s.z + 6);
      for (let i = 0; i < 3; i++) { const L = G.legs[i]; G._ideal(i, L.foot); L.stepT = -1; } G.__u.call(G, 1 / 60); G.lookPt.set(pl.pos.x, 1.3, pl.pos.z); G.eyeDir.set(pl.pos.x - G.eyeWorld.x, 1.3 - G.eyeWorld.y, pl.pos.z - G.eyeWorld.z).normalize(); res.clear = +G._see(pl, 0.1).toFixed(2); } X.sightMul = 0.1; res.fog = G._see(pl, 0.1); X.sightMul = 1;
    X.cloud({ x: (G.eyeWorld.x + pl.pos.x * 3) / 4, z: (G.eyeWorld.z + pl.pos.z * 3) / 4 }); window.__step(120); res.smoked = G._see(pl, 0.1); res.clouds = X.clouds.length; X.clouds.length = 0; res.after = +G._see(pl, 0.1).toFixed(2); return res; });
  ok(r.clear > 0 && r.smoked === 0 && r.fog === 0 && r.after > 0, 'smoke and thick fog cut the machine\'s line of sight', r);

  // thrown gadgets: rattler and smoke canister, cycling
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, X = R.x, pl = R.player, I = a.input; const res = { first: pl.gadgetId() }; pl.cycleGadget(); res.second = pl.gadgetId(); pl.gsel = 'decoy'; const G = window.__G; G.setState('patrol');
    I.pressed.gadget = true; window.__step(2); res.thrown = R.gadgets.length; window.__step(260); res.ringers = X.ringers.length; res.state = G.state; res.near = +Math.hypot(G.lastKnown.x - X.ringers[0].x, G.lastKnown.z - X.ringers[0].z).toFixed(1); res.left = pl.bag.find((s) => s.id === 'decoy').n;
    pl.gsel = 'smoke'; I.pressed.gadget = true; window.__step(200); res.clouds = X.clouds.length; return res; });
  ok(r.first === 'emp' && r.second !== 'emp' && r.thrown === 1 && r.ringers === 1 && r.state === 'investigate' && r.near < 1 && r.left === 1 && r.clouds === 1, 'a thrown Rattler draws the machine to where it landed; a smoke canister makes a cloud', r); await shot('smoke');

  // car alarm
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, X = R.x, pl = R.player, I = a.input, G = window.__G; X.ringers.length = 0; X.clouds.length = 0; const sp = X.spots.find((s) => s.alarm); pl.pos.set(sp.x + 1.6, 0, sp.z); R.world.collide(pl.pos, 0.4, 0, 1.7); G.setState('patrol'); G.pos.x = sp.x + 100; G.pos.z = sp.z;
    I.held.interact = true; let label = ''; window.__step(140, () => { label = document.getElementById('prompt').textContent || label; }); I.held.interact = false; const res = { label, used: sp.used, ringers: X.ringers.length, d: +Math.hypot(pl.pos.x - sp.x, pl.pos.z - sp.z).toFixed(1) }; const a0 = X.attention; window.__step(420); res.state = G.state; res.attn = +(X.attention - a0).toFixed(1); return res; });
  ok(/ALARM/.test(r.label) && r.used && r.ringers === 1 && r.state === 'investigate' && r.attn > 0, 'rigging a car alarm pulls a distant machine to it after a fuse', r);

  // hiding and the breath game
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, X = R.x, pl = R.player, I = a.input, G = window.__G; X.ringers.length = 0; const sp = X.spots.find((s) => s.kind === 'car'); pl.pos.set(sp.x + 1.7, 0, sp.z); R.world.collide(pl.pos, 0.4, 0, 1.7); G.setState('patrol'); G.pos.x = sp.x + 150; G.pos.z = sp.z; window.__step(3);
    const res = { btn: !document.getElementById('b-hide').classList.contains('hidden') }; I.pressed.hide = true; window.__step(2); res.hidden = !!pl.hidden; res.concealed = pl.concealed; res.body = pl.h.root.visible;
    G.pos.x = sp.x + 14; G.pos.z = sp.z + 5; G.lookPt.set(pl.pos.x, 1, pl.pos.z); G.eyeDir.set(pl.pos.x - G.eyeWorld.x, 1 - G.eyeWorld.y, pl.pos.z - G.eyeWorld.z).normalize(); res.seen = G._see(pl, 0.1);
    I.held.fire = true; window.__step(120); res.holdExp = +X.exposure.toFixed(2); res.breath = Math.round(X.breath); res.shots = pl.stats.shots; res.label = document.querySelector('#prog span').textContent;
    I.held.fire = false; window.__step(200); res.looseExp = +X.exposure.toFixed(2); let heard = false; window.__step(200, () => { if (pl.hidden && pl.hidden.spotted > 0) { heard = true; return false; } }); res.heard = heard; res.concealed2 = pl.concealed;
    I.move.y = -1; window.__step(3); I.move.y = 0; res.out = !pl.hidden; window.__step(2); res.body2 = pl.h.root.visible !== false; return res; });
  ok(r.btn && r.hidden && r.concealed && !r.body && r.seen === 0 && r.holdExp === 0 && r.breath < 80 && r.shots === 0 && /BREATH/.test(r.label) && r.looseExp > 0.3 && r.heard && !r.concealed2 && r.out, 'hiding: unseen under a car, holding your breath keeps you quiet, breathing with a machine overhead gives you away, moving comes out', r);

  // basket rescue: EMP stun opens the cages
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, X = R.x, pl = R.player, G = window.__G; const s = window.__open(); G.pos.x = s.x; G.pos.z = s.z; pl.pos.set(s.x + 40, 0, s.z); G.caught = 2; G.setState('patrol');
    const v = R.rivals.find((x) => !x.dead); const res = { rival: !!v }; if (v) { v.cage(G); G.inCage.push(v); G.caught++; } const r0 = R.rescued; G.stun();
    res.caught = G.caught; res.rescued = R.rescued - r0; res.civs = X.civs.length; if (v) { res.rivalFree = !v.caged && !v.dead && v.h.root.visible; res.truce = v.truce; res.fall = +v.pos.y.toFixed(1); }
    window.__step(240); res.running = X.civs.filter((c) => c.state === 'run').length; res.civY = X.civs[0] ? X.civs[0].pos.y : -1; return res; });
  ok(r.caught === 0 && r.rescued === 2 && r.civs === 2 && (!r.rival || (r.rivalFree && r.truce)) && r.running === 2 && r.civY === 0, 'EMP stun opens the baskets: captives drop and run for a hatch, a caged rival is freed and grateful', r); await shot('rescue');
  // ... and shooting the latch
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, X = R.x, pl = R.player, G = window.__G; G.setState('patrol'); G.caught = 3; G.cageHp = 160; G.__u.call(G, 1 / 60); G.update = () => {}; const c = G.model.cages[0]; const pt = new (window.__dbg.THREE.Vector3)().copy(c.center).applyMatrix4(G.hull.matrixWorld); const hp0 = G.hp; const r0 = R.rescued; let n = 0;
    // a real ray from the ground toward the cage must register
    const o = new (window.__dbg.THREE.Vector3)(pt.x + 20, 1.5, pt.z + 4); const d = pt.clone().sub(o).normalize(); const t = G.rayHit(o, d, 200); const hitPt = o.clone().addScaledVector(d, t); const res = { ray: t > 0, onLatch: +hitPt.distanceTo(pt).toFixed(2) };
    while (G.caught > 0 && n < 10) { G.hit(hitPt, 28, { tripodMul: 0.05 }, pl); n++; } res.shots = n; res.rescued = R.rescued - r0; res.hullDmg = +(hp0 - G.hp).toFixed(1); res.state = G.state; return res; });
  ok(r.ray && r.onLatch < 1.9 && r.shots === 6 && r.rescued === 3 && r.hullDmg < 30, 'shooting the basket latch from the ground opens it', r);

  // parley: hail, truce, trade, betrayal
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, X = R.x, pl = R.player, I = a.input; const res = {}; const v = R.rivals.find((x) => !x.dead && x.faction === 'magpie' && !x.squad.hailed) || R.rivals.find((x) => !x.dead && x.faction === 'magpie'); if (!v) return { none: true };
    for (const m of v.squad.members) { m.truce = false; m.hostile = false; m.judged = false; } v.squad.hailed = false; v.squad.wronged = false; let s = window.__open(); for (let k = 0; k < 60 && R.world.loot.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 14); k++) s = window.__open(); /* (a box within reach takes the USE meant for the trader) */ v.pos.set(s.x, 0, s.z); pl.pos.set(s.x + 9, 0, s.z); for (const T of R.tripods) { T.pos.x = s.x + 400; } const rep0 = R.repChange();
    I.held.interact = true; let label = ''; const rnd = Math.random; Math.random = () => 0.01; window.__step(130, () => { const t = document.getElementById('prompt').textContent; if (/HAIL/.test(t) || !label) label = t; }); Math.random = rnd; I.held.interact = false; res.label = label; res.truce = v.truce; res.hailed = v.squad.hailed;
    I.held.interact = true; window.__step(90, () => { if (a.hud.panel) return false; pl.pos.set(v.pos.x + 1.5, v.pos.y, v.pos.z); }); I.held.interact = false; res.panel = a.hud.panel && a.hud.panel.kind; const stock = v.offers().map((o) => o.id); res.stock = stock.length;
    const b0 = JSON.stringify(pl.bag); const row = [...document.querySelectorAll('.panel .it')].find((e) => !e.classList.contains('lock')); res.canSwap = !!row; if (row) row.click(); res.changed = JSON.stringify(pl.bag) !== b0; res.trade = R.repEv.trade; a.hud.closePanels();
    res.rep1 = R.repChange() - rep0; v.takeDamage(5, { type: 'bullet', from: pl }); res.hostile = v.hostile; res.broke = R.repEv.broke; res.rep2 = R.repChange() - rep0; window.__v = v; return res; });
  ok(r.none || (/HAIL/.test(r.label) && r.truce && r.hailed && r.panel === 'trade' && r.stock === 3 && r.canSwap && r.changed && r.trade === 1 && r.rep1 === 1 && r.hostile && r.broke === 1 && r.rep2 === 0 && r.eqHas !== false), 'parley: hailing a Magpie crew wins a truce, they trade, and shooting them afterwards is counted against you', r);

  // taken -> captivity
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, G = window.__G; a.hud.closePanels(); window.__bag = pl.bag.map((s) => s.id); R.rescued = 2; pl.taken(G); return { over: R.over }; });
  await p.evaluate(() => { window.__app.mode = 'raid'; }); await p.waitForFunction(() => /TAKEN/.test(document.body.innerText) && !!document.querySelector('.result .x'), null, { timeout: 120000 });
  r = await p.evaluate(() => { const S = window.__app.save.data; return { captive: S.captive && S.captive.items.map((i) => i.id), equip: S.equip.w1, rescued: S.rescued, text: document.body.innerText.slice(0, 600), day: S.day }; });
  ok(r.captive && r.captive.includes('w_carbine') && r.equip === null && r.rescued === 2 && /Ines Varga/.test(r.text) && /Taken alive/.test(r.text), 'taken alive: kit goes to the spoil heap, the people you freed still reach the Burrow, a resident moves in', r); await shot('taken');
  await p.evaluate(() => document.querySelector('.result .x').click());
  await p.waitForFunction(() => window.__app.mode === 'raid' && window.__app.raid && window.__app.raid.mission.pen, null, { timeout: 300000 });
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player; a.mode = 'probe'; const I = a.input; window.__step = (n, each) => { for (let i = 0; i < n; i++) { if (each && each(i) === false) return i; R.update(1 / 60); I.endFrame(); } return n; };
    const kit = R.world.loot.find((c) => c.markLabel === 'Your kit'); const res = { weapons: pl.weapons.length, bag: pl.bag.length, coop: !!R.coop, kit: kit ? kit.items.map((i) => i.id) : null, weather: R.x.weather, gleaners: R.tripods.filter((t) => t.type === 'gleaner').length, extracts: R.world.extracts.length, rows: R.dynamic.some((m) => m.isInstancedMesh && m.count > 20), perk: R.perk.healMul, targets: R.questTargets().map((t) => t.label || t.c) };
    window.__step(30); res.alive = !pl.dead; return res; });
  ok(r.weapons === 0 && r.bag === 0 && !r.coop && r.kit && r.kit.includes('w_carbine') && r.kit.includes('note') && r.gleaners >= 1 && r.rows && r.alive && r.perk === 0.75 && r.targets.includes('Your kit') && r.targets.some((t) => /hatch|stair/i.test(t)), 'you wake in the Pens with empty hands, among the rows; your kit is on the spoil heap and the way out is marked', r); await shot('pens');
  await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player; const kit = R.world.loot.find((c) => c.markLabel === 'Your kit'); pl.pos.set(kit.x + 0.8, 0, kit.z); for (let i = 0, g = 0; i < kit.items.length && g < 40; g++) { if (!R.takeItem(kit, i)) i++; } a.mode = 'raid'; R.extract(false); });
  await p.waitForFunction(() => !!document.querySelector('.result .x') && !window.__app.raid, null, { timeout: 120000 });
  r = await p.evaluate(() => { const S = window.__app.save.data; return { captive: S.captive, escapes: S.stats.escapes, stash: Object.keys(S.stash).concat([S.equip.w1]), text: document.body.innerText.slice(0, 900), pages: S.pages.length }; });
  ok(r.captive === null && r.escapes === 1 && r.stash.includes('w_carbine') && /walked out of the Pens/.test(r.text), 'walking out of the Pens keeps your life and whatever you carried off the heap', r);
  await p.evaluate(() => document.querySelector('.result .x').click()); await p.waitForFunction(() => window.__app.mode === 'hub', null, { timeout: 120000 });

  // hub: residents, voices, standing, contract, requests
  r = await p.evaluate(() => { const a = window.__app, S = a.save.data; S.done.m0 = S.done.m1 = S.done.m2 = S.done.m3 = true; S.rescued = 3; S.rep.magpie = 3; a.save.save(); a.menus.hub('missions'); const t1 = document.body.innerText; const res = { contract: /TODAY'S CONTRACT/.test(t1), requests: /REQUESTS/.test(t1) && /Ines's Round/.test(t1) && /Next Year/.test(t1) };
    document.querySelector('[data-x^="daily_"]').click(); res.brief = document.querySelector('#brief').innerText.slice(0, 160); res.pays = /CONTRACT PAYS/.test(document.querySelector('#brief').innerText);
    a.menus.hub('burrow'); const t2 = document.body.innerText; res.people = /64 people/.test(t2) && /Ines Varga/.test(t2) && /Bram Holt/.test(t2) && /Mrs Adeyemi/.test(t2) && /An empty bunk/.test(t2); res.standing = /Owed a debt/.test(t2); res.food = /eats 2 tinned/.test(t2) || /\b\d(\.5)? tins are one day of RATIONS/.test(t2); /* (in a campaign the beds stretch the common stores, not your own shelf: ui/camphub.js tinsPerDay) */
    // the journal: in a campaign it is the campaign's (ui/camphub.js: pages, long-wave, people, decisions, previously); the old voices journal is what a save outside the campaign still opens
    a.menus.hub('journal'); res.campJournal = !!document.querySelector('.jr [data-j=cast]') && !!document.querySelector('.jr [data-j=radio]'); if (res.campJournal) { document.querySelector('.jr [data-j=cast]').click(); res.campPeople = document.querySelector('.jr [data-j=cast]').classList.contains('on') && document.querySelector('#jr-l').innerText.length > 20; }
    const st = S.started; S.started = false; a.menus.hub('journal'); res.voices = document.querySelectorAll('[data-v]').length; if (res.voices) { document.querySelector('[data-v]').click(); res.voice = document.querySelector('#pg').innerText.length > 80; } S.started = st; a.menus.hub('missions'); return res; });
  ok(r.contract && r.requests && r.pays && r.people && r.standing && r.food && r.voices === 3 && r.voice && r.campJournal && r.campPeople, 'hub: daily contract, residents\' requests, the people in the Burrow with their perks, Magpie standing, their voices in the journal', r); await shot('hub');

  // daily contract raid with its modifier; Dace's gratitude
  await p.evaluate(() => { const a = window.__app; a.gfx.setQuality(0); document.querySelector('[data-x^="daily_"]').click(); document.querySelector('[data-a=go]').click(); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, m = R.mission, pl = R.player; const res = { id: m.id, mod: m.mod, daily: m.daily, steps: m.steps.map((s) => s.type), env: R.def.env, weather: R.x.weather, gleaners: R.tripods.filter((t) => t.type === 'gleaner').length, rivals: R.rivals.length, decoy: pl.bag.some((s) => s.id === 'decoy'), rep: R.rep };
    const dace = R.rivals.find((v) => v.leader); res.dace = dace ? { name: dace.name, truce: dace.truce } : null; res.cache = R.world.loot.some((c) => c.markLabel === 'Left for you'); return res; });
  ok(r.daily && /^daily_\d+_/.test(r.id) && r.steps.length >= 1 && r.decoy && r.rep === 3 && r.cache && (!r.dace || (r.dace.name === 'Dace' && r.dace.truce)), 'daily contract deploys with its modifier; Bram\'s free Rattler is in the pack; Dace leaves a cache and holds her fire', r);
  // die in the Pens = the runner is gone
  await p.evaluate(() => { const a = window.__app, R = a.raid; a.mode = 'raid'; R.player.taken(R.tripods[0]); });
  await p.waitForFunction(() => /TAKEN/.test(document.body.innerText) && !!document.querySelector('.result .x'), null, { timeout: 120000 }); await p.evaluate(() => document.querySelector('.result .x').click());
  await p.waitForFunction(() => window.__app.mode === 'raid' && window.__app.raid && window.__app.raid.mission.pen, null, { timeout: 300000 });
  await p.evaluate(() => { const R = window.__app.raid; R.player.takeDamage(999, { type: 'beam', from: R.tripods[0] }); R.player.takeDamage(1, { type: 'beam', from: R.tripods[0] }); }); // (the first puts a lone runner down, the one self-revive; a Tripod's beam on a downed runner is final)
  await p.waitForFunction(() => !!document.querySelector('.result .x') && !window.__app.raid, null, { timeout: 120000 });
  r = await p.evaluate(() => { const S = window.__app.save.data; return { captive: S.captive, runner: S.runner, deaths: S.stats.deaths, text: document.body.innerText.slice(0, 900) }; });
  ok(r.captive === null && r.runner === 2 && /next runner/.test(r.text), 'dying in the Pens is final for that runner: the next one takes the bunk', r);
  await p.evaluate(() => document.querySelector('.result .x').click()); await p.waitForFunction(() => window.__app.mode === 'hub', null, { timeout: 120000 });

  // story: the Tomas rescue mission
  await p.evaluate(() => { const a = window.__app, S = a.save.data; for (const m of window.__dbg.MISSIONS) { if (m.id === 'mt') break; S.done[m.id] = true; } S.equip.w1 = 'w_carbine'; S.stash.w_carbine = 0; S.stash.a556 = 100; S.stash.emp = 2; S.plan = [{ id: 'a556', n: 60 }, { id: 'emp', n: 2 }]; a.gfx.setQuality(0); a.deploy(window.__dbg.MISSIONS.find((m) => m.id === 'mt')); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 });
  r = await p.evaluate(() => { const a = window.__app, R = a.raid, pl = R.player, I = a.input; a.mode = 'probe'; const G = R.tripods.find((t) => t.type === 'gleaner'); const res = { vip: !!(G && G.vip), env: R.def.env, step: R.currentStep() && R.currentStep().type, marks: R.questTargets().map((t) => t.label) };
    R.radio([['tomas', 'x'], ['wren', 'y']]); res.noTomas = !R.radioQ.some((l) => l[0] === 'tomas');
    for (const t of R.tripods) if (t !== G) t.update = () => {}; for (const v of R.rivals) v.update = () => {}; for (const d of R.drones) d.update = () => {};
    pl.pos.set(G.pos.x + 12, 0, G.pos.z + 4); pl.gsel = 'emp'; pl.camPitch = 0.5; pl.camYaw = Math.atan2(G.pos.x - pl.pos.x, G.pos.z - pl.pos.z); G.hold = { x: G.pos.x, z: G.pos.z, r: 2 }; pl._camera(1 / 60, I, false);
    I.pressed.gadget = true; let n = 0; for (; n < 400 && !R.vipFreed; n++) { R.update(1 / 60); I.endFrame(); } res.frames = n; res.freed = R.vipFreed; res.state = G.state; res.done = R.done || !R.currentStep(); res.tomas = R.x.civs.some((c) => c.name === 'Tomas'); return res; });
  ok(r.vip && r.env === 'night' && r.step === 'rescue' && r.marks.includes('Tomas') && r.noTomas && r.freed && r.state === 'stunned' && r.done && r.tomas, 'The Empty Chair: Tomas is in a basket, his radio is silent, and a thrown EMP gets him out', r); await shot('tomas');
  ok(!errs.length, 'no console errors', errs.slice(0, 5));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
