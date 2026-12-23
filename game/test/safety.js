// Safety nets: the free scavenger kit, the one self-revive a raid, insurance, and the voluntary hand-over to the next
// generation (src/game/safety.js). node safety.js (serve game/public on PORT, default 8099). Story and HQ Defense (local) only:
// the Raid server's side of insurance, kit runs and prestige is in test/server.js.
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 400) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  ctx.setDefaultNavigationTimeout(180000); const p = await ctx.newPage(); const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push('PAGEERROR ' + (e.stack || e.message).slice(0, 600)));
  const E = (f, a) => p.evaluate(f, a);
  await p.goto(`http://localhost:${PORT}/index.html?p=safe${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  const gt = async (sec) => { const t0 = await E(() => (window.__app.raid ? window.__app.raid.time : -1)); if (t0 < 0) return; await p.waitForFunction((t) => !window.__app.raid || window.__app.raid.time > t, t0 + sec, { timeout: 600000, polling: 100 }); };
  // deploy mission 1 with a given stash / pack list / equipment; everything hostile is parked far away and frozen
  const deploy = async (o) => {
    await E((o) => { const a = window.__app, S = a.save.data; S.started = true; S.hungry = false; if (o.stash) S.stash = o.stash; if (o.equip) Object.assign(S.equip, o.equip); if (o.plan) S.plan = o.plan; a.deploy(window.__dbg.MISSIONS[1], o.opts || {}); }, o);
    await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await gt(0.3);
    await E(() => { const r = window.__app.raid; for (const e of [...r.tripods, ...r.rivals, ...r.drones]) { e.pos.x += 600; e.update = () => {}; } window.__noise = []; const n = r.noise.bind(r); r.noise = (pos, rad, ...x) => { window.__noise.push(rad); return n(pos, rad, ...x); }; });
  };
  const toHub = async () => { // click through result / dialog / cards until the hub is showing; returns what the result screen said
    await p.waitForFunction(() => window.__app.mode === 'result' && document.querySelector('.result'), null, { timeout: 180000 });
    const res = await E(() => ({ head: document.querySelector('.result h2').textContent, col: document.querySelector('.result h3 span').textContent, rows: [...document.querySelectorAll('.result .it b')].map((x) => x.textContent), text: document.querySelector('.result .brief').textContent }));
    for (let i = 0; i < 60; i++) { const where = await E(() => (document.querySelector('[data-t=kit]') ? 'hub' : document.querySelector('.result .x') ? 'result' : document.querySelector('.dlg .x') ? 'dlg' : document.querySelector('.card') ? 'card' : window.__app.mode)); if (where === 'hub') return res; if (where === 'result') await p.tap('.result .x').catch(() => {}); else if (where === 'dlg') await p.tap('.dlg .x').catch(() => {}); else if (where === 'card') await p.tap('.card').catch(() => {}); await p.waitForTimeout(700); }
    res.stuck = true; return res;
  };
  const hub = (tab) => E((tab) => { const a = window.__app; a.mode = 'hub'; a.menus.insView = false; a.menus.hub(tab); }, tab);

  // ------------------------------------------------------------------ prestige (local: Story and HQ Defense share one Burrow)
  await E(() => { const a = window.__app, S = a.save.data; new window.__dbg.LocalApi(a.save, () => 'me'); S.started = true; S.stash = { w_carbine: 1, a556: 120, jewelry: 3 }; S.money = 300; S.upgrades.lockers = 1; S.pages = [0, 1]; S.rescued = 2; S.settings.sens = 1.7; S.done = { [window.__dbg.MISSIONS[1].id]: true }; S.roam.stash = { scrap: 9 }; S.roam.up = { vault: 1 }; S.roam.xp = 1200; S.roam.banked = 50; a.save.save(); });
  await hub('burrow'); let r = await E(() => { const b = document.querySelector('#gencard [data-a=gen]'); return { there: !!b, off: b && b.disabled, text: document.querySelector('#gencard').textContent, word: window.__app.save.prestige('LEAVE'), gen: window.__app.save.data.prestige }; });
  ok(r.there && r.off && r.word === 0 && r.gen === 0 && /No wipe is coming/.test(r.text), 'no hand-over before the threshold: the button is off and the save refuses', r);
  await E(() => { window.__app.save.data.ended = true; }); await hub('burrow'); await p.tap('#gencard [data-a=gen]'); await p.waitForSelector('#gen1');
  r = await E(() => document.querySelector('#gen1').textContent); ok(/STEP 1 OF 2/.test(r) && /Lost for good:.*stash.*rations.*upgrade.*story progress.*HQ Defense stash/.test(r) && /Kept:.*settings.*journal.*people.*rank/.test(r) && /numeral I\b/.test(r) && /\+1 pack slot/.test(r), 'step one says exactly what is lost, what is kept and what is gained', r.slice(0, 300));
  await p.tap('#gen1 [data-a=y]'); await p.waitForSelector('#gen2'); r = await E(() => ({ t: document.querySelector('#gen2').textContent, first: document.querySelector('#gen2 .foot button').dataset.a, S: window.__app.save.data.prestige, jew: window.__app.save.data.stash.jewelry }));
  ok(/STEP 2 OF 2/.test(r.t) && /CANNOT BE UNDONE/.test(r.t) && r.S === 0 && r.jew === 3, 'step two asks again, and nothing has been touched yet', r);
  await p.tap('#gen2 [data-a=n]'); await p.waitForSelector('[data-t=kit]'); r = await E(() => { const a = window.__app, S = a.save.data; return { gen: S.prestige, jew: S.stash.jewelry, bad: a.save.prestige('yes'), none: a.save.prestige(), after: S.prestige, money: S.money }; });
  ok(r.gen === 0 && r.jew === 3 && r.bad === 0 && r.none === 0 && r.after === 0 && r.money === 300, 'backing out at step two keeps everything, and the save does nothing without the confirming word', r);
  await p.tap('#gencard [data-a=gen]'); await p.waitForSelector('#gen1'); await p.tap('#gen1 [data-a=y]'); await p.waitForSelector('#gen2'); await p.tap('#gen2 [data-a=y]'); await p.waitForSelector('[data-t=kit]');
  r = await E(() => { const S = window.__app.save.data; return { gen: S.prestige, stash: S.stash, money: S.money, up: S.upgrades, equip: S.equip, done: S.done, ended: S.ended, sens: S.settings.sens, pages: S.pages, rescued: S.rescued, started: S.started, rs: S.roam.stash, ru: S.roam.up, rb: S.roam.banked, xp: S.roam.xp, pxp: S.pxp, sub: document.querySelector('.p-head .sub').textContent, card: document.querySelector('#gencard').textContent, off: document.querySelector('#gencard [data-a=gen]').disabled }; });
  ok(r.gen === 1 && !Object.keys(r.stash).length && r.money === 0 && r.up.lockers === 0 && !Object.keys(r.done).length && !r.ended && !Object.keys(r.rs).length && !Object.keys(r.ru).length && r.rb === 0, 'confirmed twice: stash, rations, upgrades, story progress and the HQ Defense stash and upgrades are gone', r);
  ok(r.sens === 1.7 && r.pages.length === 2 && r.rescued === 2 && r.started && r.xp === 1200 && r.pxp === 1200, 'settings, journal, people and HQ Defense rank are kept', { sens: r.sens, pages: r.pages, xp: r.xp });
  ok(/Generation I$/.test(r.sub) && /GENERATION I/.test(r.card) && /\+1 pack slot · \+1 secure-pouch stack · \+2 vault shelves/.test(r.card) && r.off, 'the numeral shows by the Burrow\'s name, the bonus is listed, and the next hand-over has to be earned again', { sub: r.sub });
  r = await E(() => { const a = window.__app, S = a.save.data, api = new window.__dbg.LocalApi(a.save, () => 'me'); const cap1 = api.view().cap; S.prestige = 5; S.ended = true; const o = { cap1, cap5: api.view().cap, five: a.save.prestige('LEAVE'), gen: S.prestige }; S.prestige = 1; S.ended = false; a.save.save(); return o; });
  ok(r.cap1 === 24 + 2 && r.cap5 === 24 + 10 && r.five === 0 && r.gen === 5, 'the vault gains two shelves a generation, and five generations is the cap', r);

  // ------------------------------------------------------------------ the free scavenger kit
  await E(() => { const a = window.__app; a.save.data.done[window.__dbg.MISSIONS[0].id] = true; a.save.data.done.c01 = true; a.menus.sel = null; a.menus.selX = null; }); // (past the tutorial, which is always climbed empty-handed; and one campaign night walked, so OTHER WORK has ground to go back over: the story's own nights are no longer listed there)
  await hub('missions'); r = await E(() => ({ go: document.querySelector('#go [data-a=go]').textContent, info: document.querySelector('#go .info').textContent, kit: !!document.querySelector('#go [data-a=kit]') }));
  ok(/SCAVENGER KIT/.test(r.go) && /Nothing on the shelves to fight with/.test(r.info) && /free scavenger kit: a worn service pistol, 18 9mm rounds, 1 bandage/.test(r.info) && /no secure pouch/.test(r.info), 'with nothing to field, the climb itself is offered as a free scavenger kit run', r);
  await E(() => { const S = window.__app.save.data; S.stash = { a556: 120, bandage: 4, a9: 7 }; S.equip.w1 = 'w_carbine'; S.equip.armor = 'ar_vest'; S.equip.pack = 'pk_ruck'; S.plan = [{ id: 'a556', n: 60 }, { id: 'bandage', n: 2 }]; S.money = 500; S.ins = { w_carbine: 1 }; S.rescued = 0; }); // (nobody in the Burrow yet: no resident's perk adds to the kit)
  await hub('missions'); r = await E(() => ({ go: document.querySelector('#go [data-a=go]').textContent, kit: (document.querySelector('#go [data-a=kit]') || {}).textContent })); ok(!/KIT/.test(r.go) && r.kit === 'SCAVENGER KIT', 'with a weapon equipped the kit is still on offer beside the climb', r);
  await deploy({ opts: { kit: true } });
  r = await E(() => { const a = window.__app, R = a.raid, pl = R.player, S = a.save.data, I = window.__dbg.ITEMS, w = pl.weapons.map((x) => x.id); return { w, dmg: pl.weapon.def.dmg, a9: (pl.bag.find((s) => s.id === 'a9') || { n: 0 }).n + pl.weapons[0].mag, bag: pl.bag.map((s) => s.id).sort(), worth: pl.bag.reduce((t, s) => t + I[s.id].v * s.n, 0), secure: R.loadout.secure, armor: pl.armor, slots: pl.slots, knife: pl.knife.hp, ins: R.loadout.ins, sIns: S.ins, eq: S.equip, st: S.stash, pip: document.querySelector('#pip').textContent, pipOn: document.querySelector('#pip').className }; });
  ok(r.w.join() === 'pistol' && r.a9 === 18 && r.bag.join() === 'a9,bandage' && r.worth < 60 && r.armor === 0 && r.knife === 2, 'the kit is weak: a pistol, eighteen rounds, one bandage, a blunt knife, no armour', r);
  ok(r.secure === 0 && !Object.keys(r.ins).length && r.sIns.w_carbine === 1 && r.eq.w1 === 'w_carbine' && r.eq.armor === 'ar_vest' && r.st.a556 === 120, 'a kit run has no secure pouch, carries no insurance, and leaves your own gear and stash at home', { secure: r.secure, ins: r.ins, eq: r.eq });
  ok(/SELF-REVIVE$/.test(r.pip) && r.pipOn === 'on', 'the HUD shows one self-revive pip, unspent', r.pip);
  // found on the way: valuables, rounds, a gun. Then die: down once (the self-revive), a graze does not finish it, a second killing hit does
  r = await E(() => { const R = window.__app.raid, pl = R.player; pl.bag.push({ id: 'jewelry', n: 2 }, { id: 'a9', n: 10 }); const o = {}; pl.takeDamage(5000, { type: 'bullet' }); o.down = pl.downed && pl.selfDown && !pl.dead; o.hp = pl.hp; pl.takeDamage(10, { type: 'bullet' }); o.graze = pl.downed && !pl.dead; pl.takeDamage(35, { type: 'bullet' }); o.dead = pl.dead; o.downed = pl.downed; return o; });
  ok(r.down && r.graze && r.dead && !r.downed, 'alone and killed: down instead; a graze does not finish a downed runner, enough of it does', r);
  r = await toHub(); let S = await E(() => window.__app.save.data);
  ok(/LOST/.test(r.head) && /NO SECURE POUCH/.test(r.col) && !/SAVED IN YOUR SECURE POUCH/.test(r.col) && r.rows.length === 0 && !S.stash.jewelry && S.stash.a9 === 7 && !S.stash.w_pistol, 'dying on a kit run saves nothing in a secure pouch, and nothing of the kit reaches the stash', { col: r.col, rows: r.rows, stash: S.stash });
  ok(S.equip.w1 === 'w_carbine' && S.equip.armor === 'ar_vest' && S.equip.pack === 'pk_ruck' && S.stash.a556 === 120 && (S.claims || []).length === 0 && /nothing of yours was lost/.test(r.text), 'and nothing of your own was lost with it', S.equip);
  // a kit run that comes home: the kit's own things are handed back, what was found is kept
  await deploy({ opts: { kit: true } });
  await E(() => { const R = window.__app.raid, pl = R.player; pl.bag.push({ id: 'jewelry', n: 2 }, { id: 'a9', n: 10 }); pl.weapons.push({ id: 'smg', def: window.__dbg.WEAPONS.smg, mag: 0 }); R.extract(false); });
  r = await toHub(); S = await E(() => window.__app.save.data);
  ok(/EXTRACTED/.test(r.head) && S.stash.jewelry === 2 && S.stash.a9 === 7 + 10 && !S.stash.w_pistol && S.stash.bandage === 4 && S.stash.w_smg === 1 && S.equip.w1 === 'w_carbine' && !S.equip.w2, 'home from a kit run: the pistol, its eighteen rounds and the bandage vanish; found loot (and a found gun) goes to the stash', { stash: S.stash, rows: r.rows });

  // ------------------------------------------------------------------ insurance at the Quartermaster
  await E(() => { const S = window.__app.save.data; S.ins = {}; S.money = 500; }); await hub('trade'); await p.tap('[data-a=insv]'); await p.waitForSelector('#insl');
  r = await E(() => ({ rows: [...document.querySelectorAll('#insl .it')].map((x) => x.querySelector('b').textContent + '|' + x.querySelector('.a').textContent), brief: document.querySelector('.brief').textContent }));
  ok(r.rows.some((x) => /Patrol Carbine\|84 R/.test(x)) && r.rows.some((x) => /5\.56 rounds\|48 R/.test(x)) && r.rows.some((x) => /Police Vest\|48 R/.test(x)) && /scavenger kit/.test(r.brief), 'Odile quotes a fifth of the worth of each thing going up', r.rows);
  await p.tap('#insl .it >> nth=0'); await p.waitForTimeout(300); r = await E(() => { const a = window.__app, S = a.save.data, m = a.menus; const o = { ins: { ...S.ins }, money: S.money }; o.a556 = m.insureItem('a556'); o.money2 = S.money; o.cancel = m.insureItem('a556'); o.money3 = S.money; m.insureItem('a556'); S.money = 3; o.poor = m.insureItem('ar_vest'); S.money = 100; a.save.save(); return o; });
  ok(r.ins.w_carbine === 1 && r.money === 500 - 84 && r.a556 && r.money2 === 500 - 84 - 48 && r.cancel && r.money3 === 500 - 84 && !r.poor, 'tapping insures for the premium, tapping again cancels for the premium back, and it cannot be bought on credit', r);
  await deploy({});
  r = await E(() => { const a = window.__app, R = a.raid, pl = R.player, I = window.__dbg.ITEMS; pl.bag.push({ id: 'jewelry', n: 2 }); const fired = 25; pl.weapons[0].mag -= fired; // (rounds spent are not owed back)
    const keep = pl.bag.filter((s) => I[s.id].cat !== 'quest').sort((x, y) => I[y.id].v * y.n - I[x.id].v * x.n).slice(0, R.loadout.secure), c = R.carried(); for (const s of keep) c[s.id] -= s.n;
    return { ins: R.loadout.ins, sIns: a.save.data.ins, secure: R.loadout.secure, slots: pl.slots, want: { w_carbine: 1, a556: Math.min(60, c.a556) }, keep: keep.map((s) => s.id) }; });
  ok(r.ins.w_carbine === 1 && r.ins.a556 === 60 && !r.ins.ar_vest && !Object.keys(r.sIns).length, 'the policy is written down at the hatch against what actually went up, and is used up by the climb', r);
  ok(r.secure === 3 && r.slots === 19, 'generation I: one more secure-pouch stack and one more pack slot', { secure: r.secure, slots: r.slots });
  const want = r.want;
  // the self-revive, in full: down, wait, hold USE, up hurt and bleeding and loud; then it is spent
  await E(() => { window.__app.raid.player.takeDamage(5000, { type: 'bullet' }); }); await gt(0.3);
  r = await E(() => ({ downed: window.__app.raid.player.downed, wait: window.__app.raid.player.downWait, prompt: document.querySelector('#prompt').textContent, hidden: document.querySelector('#prompt').classList.contains('hidden'), pip: document.querySelector('#pip').textContent, warn: document.querySelector('#warn').textContent }));
  ok(r.downed && r.wait > 0 && (r.hidden || !/GET BACK UP/.test(r.prompt)) && /USED/.test(r.pip) && /CATCH YOUR BREATH/.test(r.warn), 'down: the pip is spent, and there is a wait before the hold can start', r);
  await E(() => { window.__hold = setInterval(() => { window.__app.input.held.interact = true; }, 30); }); await gt(3); ok(await E(() => window.__app.raid.player.downed), 'holding USE during the wait does nothing');
  await p.waitForFunction(() => /GET BACK UP/.test(document.querySelector('#prompt').textContent), null, { timeout: 120000 }); const t0 = await E(() => window.__app.raid.time); await p.screenshot({ path: `${out}/safety_down.png` });
  await p.waitForFunction(() => !window.__app.raid.player.downed, null, { timeout: 240000 }); r = await E(() => { clearInterval(window.__hold); const R = window.__app.raid, pl = R.player; window.__app.input.held.interact = false; return { t: R.time, hp: pl.hp, bleed: pl.bleed, dead: pl.dead, used: pl.selfUsed, noise: Math.max(0, ...window.__noise) }; });
  ok(!r.dead && r.t - t0 > 5 && r.t - t0 < 9 && r.hp <= 25 && r.hp > 15 && r.bleed === 2 && r.noise >= 30 && r.used, 'six seconds of holding USE: back up at low health, bleeding, and loud enough to be heard', { held: r.t - t0, hp: r.hp, bleed: r.bleed, noise: r.noise });
  r = await E(() => { const pl = window.__app.raid.player; pl.takeDamage(5000, { type: 'bullet' }); return { dead: pl.dead, downed: pl.downed }; }); ok(r.dead && !r.downed, 'the second death in a raid is final', r);
  r = await toHub(); S = await E(() => window.__app.save.data); const cl = (S.claims || [])[0] || { it: {} };
  ok(/LOST/.test(r.head) && S.equip.w1 === null && S.equip.armor === null && !S.stash.w_carbine && S.claims.length === 1 && cl.it.w_carbine === want.w_carbine && cl.it.a556 === want.a556 && want.a556 < 60 && !cl.it.ar_vest && !cl.it.jewelry && /Insured: .*Patrol Carbine/.test(r.text), 'death: the insured gun and the insured rounds still carried become a claim; fired rounds, pouch contents and uninsured armour do not', { claim: cl, want, text: r.text.slice(0, 200) });
  ok(/SAVED IN YOUR SECURE POUCH/.test(r.col) && r.rows.length === 3 && S.stash.jewelry === 4, 'an ordinary run still has its secure pouch', { col: r.col, rows: r.rows });
  const a556 = S.stash.a556 || 0;
  // the next climb (on the kit: no weapon is left): a heat ray ends a downed runner outright; and the claim comes home when it is over
  await deploy({}); r = await E(() => { const a = window.__app, R = a.raid, pl = R.player; const o = { kit: !!R.loadout.kit, claims: a.save.data.claims.length }; o.can = ['heat', 'beam', 'stomp', 'crush', 'rad', 'bullet'].map((k) => pl.canSelf({ type: k })).join(); pl.takeDamage(5000, { type: 'bullet' }); o.down = pl.downed; pl.takeDamage(1, { type: 'heat', from: R.tripods[0] }); o.dead = pl.dead; return o; });
  ok(r.can === 'false,false,false,false,false,true', 'a machine\'s killing blow is final on a runner still standing: only other deaths leave them down', r.can);
  ok(r.kit && r.claims === 1 && r.down && r.dead, 'a Tripod\'s heat ray on a downed runner is final, however little of it', r);
  r = await toHub(); S = await E(() => window.__app.save.data);
  ok(S.stash.w_carbine === 1 && (S.stash.a556 || 0) === a556 + want.a556 && S.claims.length === 0 && !S.stash.w_pistol && /insured kit: .*Patrol Carbine/.test(r.text), 'after the next climb the insured kit is back in the stash (and the kit pistol is not)', { stash: S.stash, text: r.text.slice(-200) });

  // ------------------------------------------------------------------ HQ Defense keeps the same book in the save (the Raid server's copy is tested in server.js)
  r = await E(async () => { const a = window.__app, S = a.save.data, api = new window.__dbg.LocalApi(a.save, () => 'me'); S.roam.stash = { w_carbine: 1, jewelry: 10 }; S.roam.banked = 1000; S.roam.ins = S.roam.out = null; S.roam.claims = []; api.match = { id: 'm1', seed: 1, slot: 0 }; const o = {};
    o.kit = (await api.call('insure', { match: 'm1', items: [['w_pistol', 1], ['a9', 24]] })).err; await api.call('stash', { take: [['w_carbine', 1]] }); const x = await api.call('insure', { match: 'm1', items: [['w_carbine', 3], ['w_pistol', 1]] }); o.cost = x.cost; o.banked = S.roam.banked; o.ins = { ...S.roam.ins.it };
    await api.call('ins_died', { match: 'm1' }); o.claims = JSON.parse(JSON.stringify(S.roam.claims)); o.same = (await api.call('state')).insPaid || null; o.stashMid = { ...S.roam.stash }; api.match = { id: 'm2', seed: 2, slot: 0 }; o.paid = (await api.call('state')).insPaid; o.stash = { ...S.roam.stash }; o.left = S.roam.claims.length; return o; });
  ok(/drew from the stash/.test(r.kit || '') && r.cost === 84 && r.ins.w_carbine === 1 && !r.ins.w_pistol && r.claims.length === 1 && r.same === null && !r.stashMid.w_carbine && r.paid && r.paid.w_carbine === 1 && r.stash.w_carbine === 1 && r.left === 0, 'HQ Defense: only kit drawn from the stash can be insured (never the free kit); a death makes a claim; it is back on the shelf at the next outing', r);

  ok(errs.length === 0, 'no console errors', errs.slice(0, 5));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
