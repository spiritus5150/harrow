// Wounds, weight, the magazine, special rounds, the map, the call wheel and the report after a death
// (src/game/wounds.js, report.js, social.js, src/ui/hudx.js): node wounds.js (serve game/public on PORT). Screenshots go to OUT.
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099, OUT = process.env.OUT || '/tmp'; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 500) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 480 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  const E = (f, a) => p.evaluate(f, a), shot = async (n) => { await p.evaluate(() => { if (window.__draw && window.__app.raid && window.__app.mode === 'probe') window.__draw(); }); await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await p.goto(`http://localhost:${PORT}/index.html?p=wd${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await E(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; S.stats.raids = 9; S.equip.w1 = 'w_carbine'; S.equip.w2 = 'w_pistol'; a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(800);
  await E(() => { const a = window.__app, r = a.raid, pl = r.player; a.mode = 'probe'; for (const e of [...r.tripods, ...r.rivals, ...r.drones]) { e.pos.x += 600; e.update = () => {}; }
    window.__draw = () => a.gfx.render(0.0001, pl.pos); // (probe mode does not draw: one frame for a screenshot)
    window.__noise = []; const n = r.noise.bind(r); r.noise = (pos, rad, ...x) => { window.__noise.push(rad); return n(pos, rad, ...x); };
    window.__step = (k, f) => { for (let i = 0; i < k; i++) { if (f) f(i); r.update(1 / 30); a.input.endFrame(); } };
    window.__give = (o) => { pl.bag.length = 0; for (const id in o) pl.bag.push({ id, n: o[id] }); a.hud.dirty = true; };
    window.__fresh = () => { pl.wd = window.__dbg.wounds.newWounds(); pl.bleed = 0; pl.hp = pl.maxHp; pl.stamina = 100; pl.action = null; pl.reloadT = 0; a.hud.closePanels(); a.input.setEnabled(true); }; });

  // ---- wounds: heavy bleeding
  let r = await E(() => { const a = window.__app, R = a.raid, pl = R.player, W = window.__dbg.wounds, o = {}; window.__fresh(); window.__give({ bandage: 2, tourniquet: 1, medkit: 1, splint: 2, pills: 1, water: 1 });
    pl.wd.heavy = true; const h0 = pl.hp; window.__step(100); o.lost = h0 - pl.hp; o.line = document.getElementById('status').textContent; o.next = W.nextTreatment(pl);
    pl.useItem('bandage'); o.act = pl.action && pl.action.label; window.__step(100); o.afterBandage = { heavy: pl.wd.heavy, bleed: pl.bleed }; // a bandage turns it into a light bleed
    pl.wd.heavy = true; pl.bleed = 0; pl.quickHeal(); o.q = pl.action && pl.action.label; window.__noise.length = 0; window.__step(60); o.afterTq = { heavy: pl.wd.heavy, bleed: pl.bleed, tq: pl.bag.filter((s) => s.id === 'tourniquet').length }; o.noise = window.__noise.includes(W.WD.noise); return o; });
  ok(r.lost > 6 && r.lost < 10 && /HEAVY BLEED/.test(r.line) && r.next === 'tourniquet', 'a heavy bleed drains about 2.6 health a second, says so, and the MED button reaches for the tourniquet', r);
  ok(r.act === 'Bandaging' && r.afterBandage.heavy === false && r.afterBandage.bleed === 2, 'a bandage only slows a heavy bleed: it becomes a light one', r.afterBandage);
  ok(/tourniquet/i.test(r.q) && !r.afterTq.heavy && r.afterTq.bleed === 0 && r.afterTq.tq === 0 && r.noise, 'a tourniquet stops it in a second and a half, is used up, and is heard', r);

  // ---- fractures, painkillers, splints
  r = await E(() => { const a = window.__app, R = a.raid, pl = R.player, W = window.__dbg.wounds, I = a.input, o = {}; window.__fresh(); window.__give({ splint: 2, pills: 1 });
    const run = () => { pl.speedNow = 0; const x0 = pl.pos.x, z0 = pl.pos.z; I.toggles.sprint = true; window.__step(45, () => { I.keys.KeyW = true; I.toggles.sprint = true; }); I.keys.KeyW = false; I.toggles.sprint = false; const d = Math.hypot(pl.pos.x - x0, pl.pos.z - z0); window.__step(20); return d; };
    const s = window.__open ? window.__open() : null; if (s) pl.pos.set(s.x, 0, s.z); o.sound = run(); pl.stamina = 100;
    pl.wd.leg = true; o.m = { ...W.mods(pl) }; o.limp = run(); pl.stamina = 100; o.said = document.getElementById('toast').textContent;
    pl.useItem('pills'); window.__step(60); o.pk = pl.wd.pk; o.mPk = { ...W.mods(pl) }; o.onPills = run(); pl.stamina = 100;
    pl.wd.arm = true; pl.wd.pk = 0; o.arm = { ...W.mods(pl) }; const w = pl.weapon; w.mag = 0; pl.bag.push({ id: w.def.ammo, n: 30 }); pl.reload(); o.reloadT = pl.reloadT / w.def.reload; pl.reloadT = 0;
    pl.useItem('splint'); o.lab1 = pl.action.label; window.__step(130); o.after1 = { leg: pl.wd.leg, arm: pl.wd.arm }; pl.useItem('splint'); o.lab2 = pl.action && pl.action.label; window.__step(130); o.after2 = { leg: pl.wd.leg, arm: pl.wd.arm }; o.none = pl.useItem('splint');
    // a fall breaks a leg; a head shot rings
    window.__fresh(); pl.takeDamage(20, { type: 'fall' }); o.fall = pl.wd.leg; window.__fresh(); pl.takeDamage(10, { type: 'bullet', head: true }); o.conc = pl.wd.conc > 0; o.sway = W.mods(pl).sway > 0; o.warn = document.getElementById('warn').textContent;
    // the tutorial is spared all of it
    window.__fresh(); R.tutorial = true; pl.takeDamage(40, { type: 'fall' }); o.tut = pl.wd.leg; R.tutorial = false; return o; });
  ok(r.m.speed === 0.6 && r.m.sprint === false && r.limp < r.sound * 0.55 && r.limp > 0.5, 'a broken leg limps at 60% and cannot sprint', { sound: r.sound, limp: r.limp, said: r.said });
  ok(r.pk > 100 && r.mPk.sprint === true && r.mPk.speed === 0.85 && r.onPills > r.limp * 1.5 && r.onPills < r.sound, 'painkillers let it run, badly', { onPills: r.onPills, pk: r.pk });
  ok(r.arm.spread >= 1.6 && r.arm.sway > 0 && Math.abs(r.reloadT - 1.5) < 0.01, 'a broken arm widens the spread, sways the view and makes reloads half as long again', { arm: r.arm, reloadT: r.reloadT });
  ok(/leg/.test(r.lab1) && r.after1.leg === false && r.after1.arm === true && /arm/.test(r.lab2) && r.after2.arm === false && r.none === false, 'a splint sets the leg first, a second one the arm, and a third is refused', r);
  ok(r.fall && r.conc && r.sway && /RING/.test(r.warn) && r.tut === false, 'a long fall breaks a leg, a head shot rings; the tutorial is spared', r);

  // ---- thirst
  r = await E(() => { const a = window.__app, pl = a.raid.player, W = window.__dbg.wounds, o = {}; window.__fresh(); window.__give({ water: 1 }); pl.wd.water = 20; window.__step(60); o.cap = W.mods(pl).cap; o.st = pl.stamina; o.line = document.getElementById('status').textContent; pl.useItem('water'); window.__step(80); o.water = pl.wd.water; o.cap2 = W.mods(pl).cap; return o; });
  ok(r.cap === 65 && r.st <= 66 && /THIRSTY/.test(r.line) && r.water >= 79 && r.cap2 === 100, 'thirst shortens the stamina bar to 65 until you drink', r);

  // ---- weight tiers
  r = await E(() => { const a = window.__app, R = a.raid, pl = R.player, W = window.__dbg.wounds, I = a.input, o = {}; window.__fresh(); o.tiers = [0, 19, 20, 32, 44, 60].map((k) => W.encOf(k).n);
    const walk = () => { window.__noise.length = 0; pl.speedNow = 0; window.__step(60, () => { I.keys.KeyW = true; }); I.keys.KeyW = false; const m = Math.max(0, ...window.__noise.filter((n) => n <= 60)); window.__step(15); return m; };
    window.__give({}); o.w0 = pl.weight; o.n0 = walk(); for (let i = 0; i < 30; i++) pl.bag.push({ id: 'tools', n: 2 }); window.__step(2); o.w1 = pl.weight; o.enc = pl.enc.n; o.n1 = walk(); o.line = document.getElementById('status').textContent;
    pl.speedNow = 0; const x0 = pl.pos.x, z0 = pl.pos.z; window.__step(30, () => { I.keys.KeyW = true; I.toggles.sprint = true; }); o.sprinting = pl.h.sprint; I.keys.KeyW = false; I.toggles.sprint = false; o.d = Math.hypot(pl.pos.x - x0, pl.pos.z - z0); window.__give({}); window.__step(2); return o; });
  ok(r.tiers.join() === ',,LOADED,HEAVY,OVERLOADED,OVERLOADED', 'four steps of load at 20, 32 and 44 kg', r.tiers);
  ok(r.enc === 'OVERLOADED' && /OVERLOADED/.test(r.line) && r.n1 >= r.n0 * 1.7 && !r.sprinting, 'overloaded: footsteps carry 1.8 times as far, the HUD says so, and there is no running', r);

  // ---- the magazine: a word, not a number
  r = await E(() => { const a = window.__app, R = a.raid, pl = R.player, I = a.input, o = {}; window.__fresh(); pl.swap(0); window.__step(20); const w = pl.weapon; window.__give({ [w.def.ammo]: 60 }); w.mag = Math.round(w.def.mag * 0.5); pl.magSeen = null; a.hud.dirty = true; window.__step(2);
    const am = () => document.getElementById('ammo').textContent; o.before = am(); I._press('magcheck'); I._release('magcheck'); window.__step(2); o.act = pl.action && pl.action.label; window.__step(40); o.after = am(); o.word = pl.magSeen && pl.magSeen.word;
    o.words = [[0, 30], [30, 30], [22, 30], [14, 30], [6, 30], [2, 30]].map(([n, c]) => window.__dbg.wounds.magWord(n, c));
    a.save.data.settings.ammoExact = 1; a.hud.dirty = true; window.__step(2); o.exact = am(); a.save.data.settings.ammoExact = 0; a.hud.dirty = true; window.__step(2); return o; });
  ok(!/\d+\s*\/\s*60/.test(r.before.replace(/\/ 60/, '')) && /CHECK/.test(r.before) && r.act === 'Checking the magazine' && r.word === 'ABOUT HALF' && /ABOUT HALF/.test(r.after) && /\/ 60/.test(r.after), 'no round count by default: a mag check gives a word, the reserve is still counted', r);
  ok(r.words.join() === 'EMPTY,FULL,NEARLY FULL,ABOUT HALF,LOW,ALMOST EMPTY' && /^15 \/ 60/.test(r.exact), 'six words for a magazine, and the exact counter is a setting', r);
  await E(() => { const a = window.__app, pl = a.raid.player; pl.magSeen = { w: pl.weapon, word: 'ABOUT HALF', t: 99 }; a.hud.dirty = true; window.__step(2); window.__draw(); }); await shot('magcheck');

  // ---- special rounds
  r = await E(() => { const a = window.__app, R = a.raid, pl = R.player, D = window.__dbg, o = {}; window.__fresh(); pl.swap(1); window.__step(20); const w = pl.weapon; o.wid = w.id; w.mag = 5; w.load = null; window.__give({ a9s: 20, a9: 10, a556ap: 5 });
    o.wrong = pl.useItem('a556ap'); o.load = pl.useItem('a9s'); o.round = pl.round(w); o.back = pl.bag.find((s) => s.id === 'a9').n; window.__step(120); o.mag = w.mag; o.left = pl.bag.find((s) => s.id === 'a9s').n;
    const sd = D.wounds.shotDef(w.def, 'a9s'); o.def = { dmg: sd.dmg / w.def.dmg, noise: sd.noise / w.def.noise, range: sd.range / w.def.range, of: sd.of === w.def };
    const shots = []; const fs = R.fireShot.bind(R); R.fireShot = (s, og, dir, wd, ...x) => { shots.push(wd.noise); return fs(s, og, dir, wd, ...x); }; window.__noise.length = 0; pl.fireCd = 0; pl.safe = false; pl._fire(w); R.fireShot = fs; o.shotNoise = shots[0]; o.heard = Math.max(...window.__noise); o.base = w.def.noise;
    o.tag = document.getElementById('ammo').textContent; o.toggle = pl.useItem('a9s'); o.round2 = pl.round(w); window.__step(120);
    const ap = D.wounds.shotDef(D.WEAPONS.carbine, 'a556ap'); o.ap = ap.tripodMul / D.WEAPONS.carbine.tripodMul; o.carried = R.carried(); return o; });
  ok(r.wrong === false && r.load === true && r.round === 'a9s' && r.back === 15 && r.mag > 5 && r.left < 20, 'a special round is loaded by using it: the old rounds go back in the pack; the wrong calibre is refused', r);
  ok(Math.abs(r.def.dmg - 0.85) < 0.01 && Math.abs(r.def.noise - 0.35) < 0.01 && r.def.of && Math.abs(r.shotNoise - r.base * 0.35) < 0.01 && Math.abs(r.heard - r.base * 0.35) < 0.01, 'subsonic: 85% damage, 35% of the noise, and that is what the world hears', r);
  ok(/SUBSONIC/.test(r.tag) && r.toggle === true && r.round2 === 'a9' && r.ap > 1, 'the readout names the round, using it again goes back to ball, and armour-piercing bites machines harder', { tag: r.tag, round2: r.round2, ap: r.ap });

  // ---- the wounds panel and the body
  await E(() => { const a = window.__app, pl = a.raid.player; window.__fresh(); window.__give({ bandage: 1, splint: 1, water: 1 }); pl.hp = 41; pl.wd.heavy = true; pl.wd.leg = true; pl.wd.hit.leg = 40; pl.wd.hit.torso = 30; pl.wd.water = 12; pl.wd.pain = 80; window.__step(3); a.input.pressed.wounds = true; window.__step(2); });
  r = await E(() => ({ kind: window.__app.hud.panel && window.__app.hud.panel.kind, rows: [...document.querySelectorAll('.panel.wounds .it b')].map((x) => x.textContent), acts: [...document.querySelectorAll('.panel.wounds .it .a')].map((x) => x.textContent), body: [...document.querySelectorAll('#hbody g')].map((g) => g.getAttribute('class')), fig: !!document.querySelector('.wfig svg g.bad') }));
  ok(r.kind === 'wounds' && r.rows.includes('Heavy bleeding') && r.rows.includes('Broken leg') && r.rows.includes('Thirsty') && r.acts.includes('SPLINT') && r.body[3] === 'bad' && r.body[1] === 'bad' && r.fig, 'the wounds panel lists what is wrong and what treats it; the small body shows where', r);
  await shot('wounds');
  await p.click('.panel.wounds .it:nth-child(1)'); r = await E(() => { const a = window.__app, pl = a.raid.player; return { panel: !!a.hud.panel, act: pl.action && pl.action.label }; });
  ok(!r.panel && r.act === 'Bandaging', 'tapping a wound treats it with what you carry and closes the panel', r);

  // ---- the map
  r = await E(() => { const a = window.__app, pl = a.raid.player, o = {}; window.__fresh(); window.__give({}); a.input.pressed.map = true; window.__step(2); o.none = !a.hud.panel; o.toast = document.getElementById('toast').textContent; window.__give({ map: 1 }); o.use = pl.useItem('map'); o.kind = a.hud.panel && a.hud.panel.kind; const c = document.querySelector('.panel.map canvas'); o.canvas = !!c; if (c) { const d = c.getContext('2d').getImageData(0, 0, 720, 720).data; let ink = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] < 130) ink++; o.ink = ink; } o.ex = a.raid.world.extracts.length; return o; });
  ok(r.none && /no map/.test(r.toast) && r.use && r.kind === 'map' && r.canvas && r.ink > 20 && r.ex > 0, 'without a map there is none; with one, a sheet with the blocks and the hatches drawn on it', r);
  await shot('map'); await E(() => window.__app.hud.closePanels());

  // ---- the call wheel (alone, nobody to call to; with a crew it opens)
  r = await E(() => { const a = window.__app, R = a.raid, o = {}; a.hud.openWheel(); o.alone = !a.hud.panel; const sent = []; window.__coop = R.coop; R.coop = { partners: new Map([['x', { pos: R.player.pos, dead: true }]]), send: (t, d) => sent.push([t, d]), update() {}, noise() {}, leave() {}, disposeAll() {} }; a.hud.openWheel(); o.kind = a.hud.panel && a.hud.panel.kind; o.btns = [...document.querySelectorAll('.wheel [data-k]')].map((x) => x.querySelector('b').textContent); window.__sent = sent; return o; });
  ok(r.alone && r.kind === 'wheel' && r.btns.length === 6 && r.btns.includes('NEED MEDS') && r.btns.includes('FRIENDLY'), 'the call wheel: six calls, only when there is somebody to hear', r);
  await shot('wheel');
  await p.click('.wheel [data-k=meds]');
  r = await E(() => { const a = window.__app, R = a.raid, o = {}; o.sent = window.__sent.slice(); o.panel = !!a.hud.panel; o.toast = document.getElementById('toast').textContent; a.hud.openWheel(); document.querySelector('.wheel [data-k=thanks]').click(); o.spam = window.__sent.length;
    // and one arriving: a crewmate five metres off says it, and it is shown over their head
    const rp = { pos: R.player.pos.clone(), name: 'Wren', dead: false }; rp.pos.x += 5; R.coop.partners.set('pp', rp); window.__dbg.hear(R, { i: 7 }, 'pp'); o.bark = [...document.querySelectorAll('.bark')].map((x) => x.textContent).join('|'); rp.pos.x += 80; a.hud.unbark(rp); window.__dbg.hear(R, { i: 4 }, 'pp'); o.far = document.querySelectorAll('.bark').length; window.__dbg.hear(R, null, 'pp'); window.__dbg.hear(R, { i: 1e9 }, 'nobody'); a.hud.unbark(rp); return o; });
  ok(/Wren/.test(r.bark) && /Machine! Get down!/.test(r.bark) && r.far === 0, 'a call from a crewmate shows over their head within 45 m, and not beyond', { bark: r.bark, far: r.far });
  ok(r.sent.length === 1 && r.sent[0][0] === 'em' && r.sent[0][1].i === 3 && !r.panel && /need meds/i.test(r.toast) && r.spam === 1, 'a call goes out once (index 3, "I need meds"), and cannot be spammed', r);
  await E(() => { const R = window.__app.raid; R.coop = window.__coop; });

  // ---- the report after a death
  r = await E(() => { const a = window.__app, R = a.raid, pl = R.player, o = {}; window.__fresh(); window.__give({ jewelry: 3, food: 2, bandage: 1 }); pl.wd.leg = true; pl.bleed = 2;
    const from = { pos: pl.pos.clone(), isRival: true, name: 'Kess', F: { n: 'Magpies' } }; from.pos.z += 40; pl.takeDamage(12, { type: 'bullet', from }); const rep = window.__dbg.deathReport(R, { type: 'bleed' }, { cause: 'Bled out', insured: { w_carbine: 1 }, kept: [{ id: 'jewelry', n: 3 }] }); o.rows = rep.rows; o.type = rep.type; return o; });
  { const m = Object.fromEntries(r.rows); ok(/north, 40 m/.test(m.FROM || '') && /leg broken/.test(m['YOUR STATE'] || '') && /bled out/.test(m['YOUR STATE'] || '') && /Jewel|jewel/i.test(m['YOU CARRIED'] || '') && /rations/.test(m['YOU CARRIED']) && /Carbine/i.test(m.INSURED || '') && /tourniquet/.test(m['NEXT TIME'] || '') && m['SECURE POUCH KEPT'], 'the report says where it came from, what state you were in, what you carried, what was insured, and one thing to do', m); }
  // die for real and read it on the result screen
  await E(() => { const a = window.__app, R = a.raid, pl = R.player; window.__fresh(); const from = { pos: pl.pos.clone(), isRival: true, name: 'Kess', F: { n: 'Magpies' } }; from.pos.x += 25; pl.selfUsed = true; a.mode = 'raid'; pl.takeDamage(9999, { type: 'bullet', from }); });
  await p.waitForFunction(() => window.__app.mode === 'result' && document.querySelector('.result'), null, { timeout: 60000 }); await p.waitForTimeout(900);
  r = await E(() => ({ rep: [...document.querySelectorAll('#drep .dr')].map((x) => [x.querySelector('b').textContent, x.querySelector('span').textContent]), brief: document.querySelector('.result .brief').textContent.slice(0, 60) }));
  { const m = Object.fromEntries(r.rep); ok(/west, 25 m/.test(m.FROM || '') && m['NEXT TIME'] && m['YOU CARRIED'] && /Shot by Kess/.test(r.brief), 'the screen after a death carries the report', r); }
  await shot('report');
  ok(errs.length === 0, 'no page errors', errs);
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
