// The campaign core's mission fields, in real raids (src/main.js deploy / endRaid): spawnAt, takenTo and the campaign's
// own words for a lost night, keep and carry, rewardIf, seed. Each mission here is a campaign mission's id and level with
// its script taken out, so this tests the shell and not any one night. The sim is stepped, the raid is ended through the
// real paths (raid.extract, raid.onPlayerDeath). Three raids. Usage: PORT=8140 OUT=/path/to/shots node test/campraid.js
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099, out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 480 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  ctx.setDefaultNavigationTimeout(180000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  const E = (f, a) => p.evaluate(f, a), W = (f, a, t = 400000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  const result = async () => { await W(() => window.__app.mode === 'result' && document.querySelector('.result .x') && !window.__app.raid); return E(() => ({ head: document.querySelector('.result h2').textContent, text: document.querySelector('.result').innerText, btn: document.querySelector('.result .x').textContent })); };
  try {
  await p.goto(`http://localhost:${PORT}/index.html?p=campraidtest`); await W(() => window.__app && window.__app.mode === 'title' && window.__app.menus.cur);
  await E(() => { const a = window.__app; a.gfx.setQuality(0); a.goFullscreen = () => {}; a.save.reset(); delete a.save.data.hubc; const S = a.save.data; S.started = true; S.pages = []; for (const id of ['c00', 'c01', 'c02']) S.done[id] = true; const X = a.menus.hubx; X.api.hubData(null); X._recapShown = true; X.api.camp(a.save); S.hubc.begun = 1; S.hubc.rations = 9; a.save.save();
    const M = (id) => window.__dbg.CAMPAIGN_MISSIONS.find((m) => m.id === id);
    window.__mk = (id, level, extra) => ({ ...M(id), level: M(level).level, script: [], steps: [], outro: [], intro: [], radio: {}, kit: undefined, bare: undefined, takenTo: undefined, next: undefined, keep: undefined, carry: undefined, spawnAt: undefined, spawn: undefined, seed: undefined, reward: {}, rewardIf: undefined, pages: undefined, ...extra }); });

  // ---------------------------------------------------------------- raid 1: a named place, a fixed seed, kept things, a reward that reads a flag
  await E(() => { const a = window.__app, S = a.save.data; S.stash = {}; S.plan = []; a.menus.hubx.api.campFlag(a.save, 'bale', true); a.deploy(window.__mk('c03', 'c01', { seed: 4242, spawnAt: [14, -9, 90], keep: ['q_radio', 'bandage'], reward: { mask: 3 }, rewardIf: [['bale', { mask: 3 }], ['nope', { mask: 50 }], [{ flag: 'bale', eq: false }, { medkit: 9 }]] })); });
  await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over);
  const r1 = await E(() => { const a = window.__app, R = a.raid, pl = R.player, sp = R.world.playerSpawn; return { seed: R.seed !== undefined ? R.seed : (R.opts || {}).seed, x: pl.pos.x, z: pl.pos.z, yaw: pl.h.yaw, sp, d: Math.hypot(pl.pos.x - 14, pl.pos.z + 9) }; });
  ok(r1.seed === 4242, 'seed: n on the mission is the raid\'s seed', r1.seed);
  ok(r1.d < 14 && Math.abs(r1.yaw - Math.PI / 2) < 0.01 && r1.sp && Math.abs(r1.sp.x - r1.x) < 0.01 && Math.abs(r1.sp.z - r1.z) < 0.01, 'spawnAt [x, z, yawDeg]: the runner begins on free ground by that point, facing that way, and that is where a retry puts them', r1);
  await E(() => { const R = window.__app.raid, pl = R.player; pl.bag.push({ id: 'q_radio', n: 2 }, { id: 'bandage', n: 3 }, { id: 'food', n: 5 }); R.done = true; window.__app.mode = 'raid'; R.extract(false); });
  let res = await result(); const s1 = await E(() => { const S = window.__app.save.data; return { carry: S.carry, stash: S.stash, done: !!S.done.c03 }; });
  ok(/COMPLETE/.test(res.head) && s1.done, 'the night is finished through the real extraction', res.head);
  ok(s1.carry.q_radio === 2 && s1.carry.bandage === 3 && s1.stash.q_radio === undefined && !s1.stash.bandage, 'keep: the listed things are put by for the next night, quest items and ordinary ones alike, and are not also on the shelf', s1);
  ok(s1.stash.mask === 6 && !s1.stash.medkit && /6 /.test(res.text), 'rewardIf: the row whose condition holds is added to the reward (3 + 3 masks), the others are not', { mask: s1.stash.mask, medkit: s1.stash.medkit });
  await p.screenshot({ path: `${out}/campraid_keep.png` }); await E(() => document.querySelector('.result .x').click());
  await W(() => window.__app.mode === 'hub' && document.querySelector('.sh')); ok(await E(() => JSON.stringify(window.__app.save.data.carry) === '{"q_radio":2,"bandage":3}'), 'what was kept survives the shelter');

  // ---------------------------------------------------------------- raid 2: carried in, a night lost, the campaign's words for it
  await E(() => { const a = window.__app; a.deploy(window.__mk('c04', 'c01', { carry: true, bare: true })); });
  await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over);
  const r2 = await E(() => { const R = window.__app.raid, pl = R.player; return { bag: pl.bag.map((s) => s.id + ':' + s.n).sort().join(), weapons: (pl.weapons || []).length, rule: window.__app.takenRule(R.mission) }; });
  ok(r2.bag === 'bandage:3,q_radio:2' && r2.weapons === 0, 'carry: the kept things are in the pack of the next night, even one that dresses the runner itself (bare)', r2);
  await E(() => { const R = window.__app.raid; R.player.hp = 0; R.onPlayerDeath({ type: 'bullet' }); });
  res = await result(); const s2 = await E(() => { const S = window.__app.save.data; return { carry: S.carry, done: !!S.done.c04, captive: S.captive }; });
  ok(/carried down\. You do not remember by whom/.test(res.text) && !/east tunnel/.test(res.text) && /WAKE IN THE BURROW/.test(res.btn), 'a death on a campaign night with a shelter under it: the campaign\'s words, and the shelter\'s name on the button', [res.btn, res.text.slice(0, 200)]);
  ok(s2.carry.q_radio === 2 && s2.carry.bandage === 3 && !s2.done, 'what the story carries is still there for the night walked again', s2);
  await p.screenshot({ path: `${out}/campraid_death.png` }); await E(() => document.querySelector('.result .x').click()); await W(() => window.__app.mode === 'hub' || window.__app.mode === 'loading' || window.__app.mode === 'raid');

  // ---------------------------------------------------------------- raid 2b: the basket closes on a night before c09 that has a shelter under it
  await W(() => window.__app.mode === 'hub' && document.querySelector('.sh'), null, 60000);
  await E(() => { const a = window.__app, S = a.save.data; S.equip.w1 = 'w_carbine'; S.camp.flags['cp:c04'] = 2; a.save.save(); window.__c04 = window.__mk('c04', 'c01', {}); a.deploy(window.__c04); });
  await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over);
  await E(() => { window.__app.raid.onPlayerDeath({ type: 'taken' }); });
  res = await result(); const s2b = await E(() => { const S = window.__app.save.data; return { captive: S.captive, done: !!S.done.c04, cp: S.camp.flags['cp:c04'], taken: S.stats.taken | 0 }; });
  ok(!/^TAKEN/.test(res.head) && s2b.captive === null && !s2b.done && /The lid closes/.test(res.text) && /It is walked again/.test(res.text) && !/set down, gently, in a row|carried down/.test(res.text), 'taken before c09, with a shelter under the night: one short line, and not the Pens', { head: res.head, btn: res.btn, ...s2b });
  await p.screenshot({ path: `${out}/campraid_basket.png` }); await E(() => document.querySelector('.result .x').click()); await W(() => window.__app.mode === 'hub' && document.querySelector('.sh'), null, 60000);
  const again = await E(() => { const a = window.__app, nm = a.menus.hubx.next(); return { next: nm && nm.id, cp: a.save.data.camp.flags['cp:c04'] }; }); ok(again.next !== 'pen' && again.cp === 2, 'and the shelter is where you wake, with the night\'s checkpoint kept', again);
  await E(() => window.__app.deploy(window.__c04)); await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over);
  ok(await E(() => window.__app.raid.dir.flags.cp) === 2, 'and the climb after it begins from that checkpoint', await E(() => window.__app.raid.dir.flags.cp));
  await E(() => { const R = window.__app.raid; R.player.hp = 0; R.onPlayerDeath({ type: 'bullet' }); }); await result(); await E(() => document.querySelector('.result .x').click());

  // ---------------------------------------------------------------- raid 3: a stall by name; the basket closes where no shelter follows
  await W(() => window.__app.mode === 'hub' && document.querySelector('.sh'), null, 60000).catch(() => {});
  await E(() => { const a = window.__app, S = a.save.data; for (const id of ['c03', 'c04', 'c05', 'c06', 'c07', 'c08']) S.done[id] = true; a.save.save(); a.deploy(window.__mk('c09', 'c09', { bare: true, spawnAt: 'stall:0:0:1' })); });
  await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over);
  const r3 = await E(() => { const a = window.__app, R = a.raid, pl = R.player, v = new window.__dbg.THREE.Vector3(), has = R.dir && R.dir.pt('stall:0:0:1', v), v2 = new window.__dbg.THREE.Vector3(), has2 = R.dir && R.dir.pt('stall:0:0:2', v2); return { has: !!has, d: has ? Math.hypot(pl.pos.x - v.x, pl.pos.z - v.z) : -1, next: has2 ? Math.hypot(v2.x - v.x, v2.z - v.z) : -1, rule: a.takenRule(R.mission), captive: a.save.data.captive }; });
  ok(r3.has && r3.d < 0.05, 'spawnAt \'stall:p:r:c\': the runner wakes standing exactly in that stall', r3);
  ok(r3.rule === 'retry', 'no shelter follows this night: a closed basket is a lost night, not the Pens');
  await E(() => { const R = window.__app.raid; R.onPlayerDeath({ type: 'taken' }); });
  // (c09 is one of the nights with `result: false`: no results screen. A lost night there is one quiet card.)
  await W(() => window.__app.lastEnd && window.__app.lastEnd.id === 'c09' && !window.__app.raid && document.querySelector('.card.cp p'));
  const s3 = await E(() => { const a = window.__app; return { captive: a.save.data.captive, done: !!a.save.data.done.c09, end: a.lastEnd, report: !!document.querySelector('.result'), card: document.querySelector('.card.cp p').textContent, bare: window.__dbg.CAMPAIGN_MISSIONS.filter((m) => m.result === false).map((m) => m.id).join() }; });
  ok(s3.bare === 'c00,c07,c08,c09,c14,c15,c15b', 'result: false is on every night that has no shelter to come down to, and on no other', s3.bare);
  ok(s3.captive === null && !s3.done && /lid closes/.test(s3.card) && /walked again/.test(s3.card), 'taken there: one line, the night is walked again, and nobody wakes in the free-play Pens', [s3.card.slice(0, 220)]);
  ok(!s3.report && s3.end.result === false && !s3.end.ok, 'result: false: a lost night shows no results screen: one card in its place', s3.end);
  await p.screenshot({ path: `${out}/campraid_taken.png` });
  // the card is turned: the same night is walked again (the real c09 this time: its load is not waited for here)
  await E(() => { const a = window.__app; window.__dep = null; window.__deploy = a.deploy; a.deploy = (m) => { window.__dep = m && m.id; }; });
  for (let i = 0; i < 12 && !(await E(() => window.__dep)); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  ok(await E(() => window.__dep) === 'c09' && !(await E(() => !!document.querySelector('.result'))), 'and turning the card walks the same night again: a retry needs no results screen', await E(() => window.__dep));
  // ---------------------------------------------------------------- raid 4: giving up on such a night
  await E(() => { const a = window.__app; a.deploy = window.__deploy; a.menus.clear(); a.deploy(window.__mk('c09', 'c09', { bare: true })); });
  await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over);
  const n0 = await E(() => window.__app.lastEnd.n);
  await E(() => { const a = window.__app; a.raid.over = true; a.endRaid({ ok: false, cause: 'You turned back and left it all behind', raid: a.raid, abandoned: true }); }); // (what ABANDON on the pause menu calls)
  await W((n0) => window.__app.lastEnd.n > n0 && window.__app.mode === 'title' && document.querySelector('.title'), n0, 120000);
  const s4 = await E(() => ({ report: !!document.querySelector('.result'), card: !!document.querySelector('.card.cp'), done: !!window.__app.save.data.done.c09, next: (window.__app.campDirect() || {}).id, note: (document.querySelector('.title') || {}).innerText }));
  ok(!s4.report && !s4.card && !s4.done && s4.next === 'c09' && /CONTINUE/.test(s4.note), 'giving up there: no report and no card, straight to the title, and CONTINUE has the same night waiting', { ...s4, note: (s4.note || '').slice(0, 80) });
  ok(!errs.length, 'no page errors', errs.slice(0, 5));
  } catch (e) { ok(false, 'harness: ' + (e.stack || e).toString().slice(0, 700)); await p.screenshot({ path: `${out}/campraid_crash.png` }).catch(() => {}); }
  await E(() => { window.__app.deploy = () => {}; window.__app.save.reset(); delete window.__app.save.data.hubc; window.__app.save.save(); }).catch(() => {});
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
