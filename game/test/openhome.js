// Open-world home defence: two squadmates and a rival crew against the local game server
// (npx wrangler dev --port 8787 --var TEST:1 in game/server; public/ on 8099).
// Covers the lobby line, giving at the flag (server ledger shared by the squad), a drill, and the Sunday siege with its payout.
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp'; const SRV = process.env.SRV ? '&srv=' + process.env.SRV : '';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 320) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  const errs = []; const run = Date.now() % 1000000;
  const mk = async (n) => { const p = await ctx.newPage(); p.on('console', (m) => { if ((m.type() === 'error' || /net handler/.test(m.text())) && !/404|WebSocket/.test(m.text())) errs.push(n + ': ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(n + ' PAGEERROR ' + (e.stack || e.message).slice(0, 700))); await p.goto(`http://localhost:${PORT}/index.html?p=${n}${run}${SRV}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 }); return p; };
  const W = (p, f, a, t = 180000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  const E = (p, f, a) => p.evaluate(f, a);
  const toDay = (p, idx) => E(p, (idx) => { const D = window.__dbg, H = new D.Home(null, {}); let n = 0; while (H.dayIndex() !== idx && n++ < 8) D.homeClock.off += 86400000; const r = window.__app.raid; if (r && r.ow && r.ow.def) r.ow.def.changed(); return H.dayIndex(); }, idx);
  const lobby = async (p, name) => { await p.tap('[data-a="open"]'); await W(p, () => document.querySelector('.lobby .lob-maps') && !window.__app.lobby.busy); await p.evaluate((nm) => { const a = window.__app; a.save.data.open.name = nm; return a.api.call('hello', { name: nm }); }, name); };
  const deploy = async (p) => { await p.evaluate(() => { window.__app.deployOpen('reach', false); }); await W(p, () => window.__app.mode === 'raid' || !!window.__app.lobby.msg, null, 400000); return p.evaluate(() => (window.__app.mode === 'raid' ? null : window.__app.lobby.msg)); };
  const row = (p, re) => E(p, (re) => { const x = [...document.querySelectorAll('.panel .it')].find((y) => new RegExp(re).test(y.textContent)); return x ? x.textContent : null; }, re);
  const tap = (p, re) => E(p, (re) => { const x = [...document.querySelectorAll('.panel .it')].find((y) => new RegExp(re).test(y.textContent)); x.click(); }, re);
  const A = await mk('a'), B = await mk('b'), C = await mk('c'); const all = [A, B, C];
  for (const p of all) await toDay(p, 1); // a Tuesday
  await lobby(A, 'Ash'); await lobby(B, 'Bo'); await lobby(C, 'Cy');
  const code = await E(A, async () => (await window.__app.api.call('squad_new', { name: 'Wallers' })).squad.code); await E(B, (c) => window.__app.api.call('squad_join', { code: c }), code); await E(C, () => window.__app.api.call('squad_new', { name: 'Rivals' }));
  await E(A, () => window.__app.lobby.open()); await W(A, () => /Home defence: Ramparts 0/.test(document.querySelector('.lobby').textContent)); ok(/machines come on Sunday/.test(await E(A, () => document.querySelector('.lobby').textContent)), 'the lobby shows the squad\'s home defence and when the machines come'); await A.screenshot({ path: out + '/owh_lobby.png' });
  ok(!(await deploy(A)) && !(await deploy(B)) && !(await deploy(C)), 'two squadmates and a rival crew are in one raid');
  const info = await E(A, () => { const o = window.__app.raid.ow; return { def: !!o.def, srv: o.def && o.def.srv, slot: o.slot, flag: !!o.hq.flag }; }); const cs = await E(C, () => window.__app.raid.ow.slot); ok(info.def && info.srv && info.flag && cs !== info.slot, 'the open-world HQ has a flag station backed by the server', { info, cs });
  ok(await E(A, () => { const r = window.__app.raid, o = r.ow, f = o.hq.flag; r.player.pos.set(f.x + 0.6, 0, f.z); const st = o.interact(null, r.player); return st && st.st === 'war'; }), 'standing at the flag offers HOME DEFENCE');
  // ---- giving
  await E(A, () => { const r = window.__app.raid; r.player.bag.push({ id: 'rebar', n: 8 }, { id: 'battery', n: 3 }); r.ow.def.open(); }); await W(A, () => document.querySelector('.panel .it')); ok(/GIVE 8 REBAR \+48/.test(await row(A, '^Ramparts')) && /squad/.test(await E(A, () => document.querySelector('.panel').textContent)), 'the flag offers to give what is in the pack', await row(A, '^Ramparts'));
  await tap(A, '^Ramparts'); await W(A, () => window.__app.raid.ow.def.home.state().lv.wall === 1, null, 20000); ok(await E(A, () => { const r = window.__app.raid; return !r.player.bag.some((s) => s.id === 'rebar') && r.ow.squad.home && !!r.ow.def.g; }), 'rebar leaves the pack, the ramparts reach level 1 and the compound shows it'); await A.screenshot({ path: out + '/owh_panel.png' });
  await W(B, () => window.__app.raid.ow.def.home.state().lv.wall === 1, null, 20000); ok(true, 'the squadmate\'s device learns of it from the server');
  ok(await E(C, () => window.__app.raid.ow.def.home.state().lv.wall === 0), 'the rival crew\'s walls are their own');
  await E(B, () => { const r = window.__app.raid; r.player.bag.push({ id: 'timber', n: 6 }); r.ow.def.open(); }); await W(B, () => document.querySelector('.panel .it')); await tap(B, '^Bracing'); await W(A, () => window.__app.raid.ow.def.home.state().lv.brace === 1, null, 20000); ok(/Ash \(you\) 48 · Bo 36|Ash \(you\) 48.*Bo 36/.test((await E(A, () => { window.__app.raid.ow.def.open(); return [...document.querySelectorAll('.panel .it')].map((x) => x.textContent).join('|'); })) || ''), 'the ledger lists who gave what', await row(A, 'ledger'));
  // ---- a drill, asked for by B
  const host = async () => { for (const p of all) if (await E(p, () => !window.__app.raid.isGuest)) return p; return A; };
  await E(B, () => window.__app.raid.ow.def.open()); await W(B, () => document.querySelector('.panel .it')); ok(/DRILL/.test(await row(B, '^Run a drill')) && !(await row(B, 'SOUND THE ALARM')), 'on a weekday the flag offers a drill, not the alarm'); await tap(B, '^Run a drill');
  await W(A, () => !!window.__app.raid.ow.def.sg, null, 150000); await W(B, () => !!window.__app.raid.ow.def.sg, null, 150000); await W(C, () => window.__app.raid.ow.def.sieges.size === 1, null, 150000);
  const d0 = await E(A, () => { const r = window.__app.raid, s = r.ow.def.sg; return { drill: s.drill, ids: s.ids.length, max: s.max, sl: s.sl === r.ow.slot, T: r.tripods.filter((t) => t.id >= 200).length }; }); ok(d0.drill && d0.ids === 1 && d0.max === 160 && d0.sl && d0.T === 1, 'the drill sends one machine at the squad\'s walls (160 integrity at Ramparts 1)', d0);
  ok(await E(C, () => { const r = window.__app.raid; return !r.ow.def.sg && r.tripods.filter((t) => t.id >= 200).length === 1 && !/HOLD|DRILL/.test(r.ow.objective()); }), 'the rival crew sees the machine but is not the one under siege');
  await W(A, () => !window.__app.raid.player.safe, null, 120000); ok(await E(A, () => { const r = window.__app.raid; r.ow.use({ st: 'hatch' }); return !r.ow.ended && /DRILL/.test(r.ow.objective()); }), 'no safety and no hatch while the walls are under siege');
  const Hp = await host(); await E(Hp, () => { for (const s of window.__app.raid.ow.def.sieges.values()) s.left = 2; }); await W(A, () => !window.__app.raid.ow.def.sg, null, 30000); await W(B, () => !window.__app.raid.ow.def.sg && window.__app.raid.ow.def.drilled, null, 30000); await W(C, () => !window.__app.raid.ow.def.sieges.size, null, 30000);
  ok(await E(A, () => { const d = window.__app.raid.ow.def; return !d.home.d.r[d.home.week()]; }), 'the drill ends for everyone and nothing is recorded for the week');
  // ---- Sunday
  for (const p of all) await toDay(p, 6); const before = await E(A, () => { const s = window.__app.raid.ow.squad; return { pts: s.pts || 0, a50: (s.stash || {}).a50 || 0 }; });
  await E(A, () => window.__app.raid.ow.def.open()); await W(A, () => document.querySelector('.panel .it')); ok(/RING IT/.test(await row(A, '^SOUND THE ALARM')), 'on Sunday the flag offers the alarm'); await tap(A, '^SOUND THE ALARM');
  await W(A, () => !!window.__app.raid.ow.def.sg, null, 30000); await W(B, () => !!window.__app.raid.ow.def.sg, null, 30000);
  const s0 = await E(B, () => { const s = window.__app.raid.ow.def.sg; return { drill: s.drill, ids: s.ids.length, max: s.max, sl: s.sl === window.__app.raid.ow.slot }; }); ok(!s0.drill && s0.ids === 2 && s0.max >= 100 && s0.sl, 'the alarm brings the forecast machines against the squad\'s walls', s0); // (the week's sabotage may have cost a level by Sunday) await A.screenshot({ path: out + '/owh_siege.png' });
  const Hq = await host(); await E(Hq, () => { for (const s of window.__app.raid.ow.def.sieges.values()) s.left = 2; });
  await W(A, () => { const d = window.__app.raid.ow.def; return !d.sg && d.home.d.r[d.home.week()] === 2; }, null, 40000); await W(B, () => { const d = window.__app.raid.ow.def; return d.home.d.r[d.home.week()] === 2; }, null, 40000);
  const fin = await E(A, () => { const o = window.__app.raid.ow, s = o.squad; return { pts: s.pts, a50: s.stash.a50 || 0, holds: s.home.holds, last: s.home.last, seen: window.__app.save.data.open.hseen }; }); ok(fin.pts === before.pts + 360 && fin.a50 === before.a50 + 6 && fin.holds === 1 && fin.last.held && fin.seen === fin.last.week, 'the walls held: the server records it and pays the squad season points and supplies, once', fin);
  await W(A, () => /THE WALLS HELD/.test(document.body.textContent), null, 15000).then(() => ok(true, 'the squad is told the walls held'), () => ok(false, 'the squad is told the walls held'));
  await E(A, () => window.__app.raid.ow.def.open()); await W(A, () => document.querySelector('.panel .it')); ok(/Wall-warden · 1 week held/.test(await row(A, '^Siege record')) && !(await row(A, 'SOUND THE ALARM')), 'the flag shows the record, and the alarm cannot be rung twice', await row(A, '^Siege record'));
  ok(await E(C, () => { const o = window.__app.raid.ow; return !o.squad.home || !Object.keys(o.squad.home.r || {}).length; }), 'the rival crew\'s week is untouched');
  console.log('errors:', errs.length ? errs : 'none'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
