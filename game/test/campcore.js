// The campaign core's rules that are not text and need no raid (src/main.js, src/ui/camphub.js): what being taken means,
// the common stores (cap, script rations lost with a failed night, the Battery's stores), a co-op guest's night (nothing of
// their own campaign is written; the host's campaign as it is received and validated), a save that has only ever been a
// guest. app.deploy is stubbed. Usage: PORT=8140 node test/campcore.js
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099;
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  ctx.setDefaultNavigationTimeout(180000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  const E = (f, a) => p.evaluate(f, a), W = (f, a, t = 120000) => p.waitForFunction(f, a, { timeout: t, polling: 50 });
  try {
  await p.goto(`http://localhost:${PORT}/index.html?p=campcoretest`); await W(() => window.__app && window.__app.mode === 'title' && window.__app.menus.cur);
  await E(() => { const a = window.__app; a.gfx.setQuality(0); window.__dep = []; a.deploy = (m, o) => { window.__dep.push(m.id); }; a.goFullscreen = () => {};
    window.__fresh = (done) => { a.save.reset(); delete a.save.data.hubc; a.save.data.pages = []; const S = a.save.data; S.started = true; for (const id of done || []) S.done[id] = true; const X = a.menus.hubx; X.api.hubData(null); X._recapShown = true; X._later = null; const C = X.api.camp(a.save); if (done && done.length) { a.save.data.hubc.begun = 1; } a.save.save(); return C; };
    window.__M = (id) => window.__dbg.CAMPAIGN_MISSIONS.find((m) => m.id === id);
    window.__end = (id, res, list, extra) => { const out = { ok: !!res.ok, complete: !!res.complete, list: list || [], text: '', ...(extra || {}) }; out.complete = !!res.complete; return a.menus.campResult(res, out, null, window.__M(id), null); }; });

  // ---------------------------------------------------------------- taken
  const tk = await E(() => { const a = window.__app, M = window.__M; return { c00: a.takenRule(M('c00')), c01: a.takenRule(M('c01')), c05: a.takenRule(M('c05')), c07: a.takenRule(M('c07')), c08: a.takenRule(M('c08')), c09: a.takenRule(M('c09')), c14: a.takenRule(M('c14')), c15: a.takenRule(M('c15')), plain: a.takenRule({ id: 'c03' }), late: a.takenRule({ id: 'c11' }), c13: a.takenRule({ id: 'c13' }), noHub: a.takenRule({ id: 'c08' }), set: a.takenRule({ id: 'c03', takenTo: 'story' }), set2: a.takenRule({ id: 'c08', takenTo: 'pens' }), set3: a.takenRule({ id: 'c03', takenTo: 'retry' }), bad: a.takenRule({ id: 'c11', takenTo: 'nonsense' }), kit: a.takenRule({ id: 'c11', kit: { w: [], bag: [] } }), bare: a.takenRule({ id: 'c11', bare: true }) }; });
  ok(tk.plain === 'retry' && tk.c01 === 'retry' && tk.c05 === 'retry' && tk.c08 === 'story', 'taken on any night before c09: the night is walked again, never the Pens (c08 says for itself that being taken is how it ends)', tk);
  ok(tk.late === 'pens' && tk.c13 === 'pens', 'taken from c10 on, with a shelter under the night: the Pens, as the bible says', { c11: tk.late, c13: tk.c13 });
  ok(tk.c00 === 'retry' && tk.c07 === 'retry' && tk.noHub === 'retry' && tk.c09 === 'retry' && tk.c14 === 'retry' && tk.c15 === 'retry' && tk.kit === 'retry' && tk.bare === 'retry', 'taken where no shelter follows, or in borrowed kit: the night is walked again');
  ok(tk.set === 'story' && tk.set2 === 'pens' && tk.set3 === 'retry' && tk.bad === 'pens', 'a mission\'s own takenTo decides; a value nobody knows is ignored');

  // ---------------------------------------------------------------- the common stores
  const cap = await E(() => { window.__fresh(['c00', 'c01']); const a = window.__app, h = a.save.data.hubc; h.rations = 13; a.menus.hubx.nightStart(); const r = window.__end('c02', { ok: true, complete: true }, [{ id: 'food', n: 30 }]); return { tins: r.tins, food: r.food, after: r.rations.after, before: r.rations.before, parts: r.rations.parts, days: window.__M('c02').days }; });
  ok(cap.food === 30 && cap.tins > 0 && cap.tins < 30 && cap.tins <= 3 && Math.abs(cap.after - (14 - cap.days)) < 0.01, 'the stores hold fourteen days of hauled food: the rest of the tins stay the runner\'s', cap);
  const cap2 = await E(() => { window.__fresh(['c00', 'c01']); const a = window.__app, h = a.save.data.hubc; h.rations = 4; a.menus.hubx.nightStart(); const r = window.__end('c02', { ok: true, complete: true }, [{ id: 'food', n: 6 }]); return { tins: r.tins, after: r.rations.after }; });
  ok(cap2.tins === 6 && cap2.after === 4 + 2 - 3, 'below the cap every tin is counted: six tins are two days, and the night ate its three', cap2);
  const lost = await E(() => { window.__fresh(['c00', 'c01']); const a = window.__app, X = a.menus.hubx, h = a.save.data.hubc; h.rations = 6; X.api.campRations(a.save, 1, 'a talk in the shelter'); X.nightStart(); a.save.data.camp.flags.rations = 7 + 4.5; const r = window.__end('c02', { ok: false, complete: false }, []); const o = { after: a.save.data.hubc.rations, flag: a.save.data.camp.flags.rations, shown: r.rations.after }; X.nightStart(); a.save.data.camp.flags.rations = o.after + 4.5; const r2 = window.__end('c02', { ok: true, complete: true }, []); o.kept = r2.rations.after; o.days = window.__M('c02').days; return o; });
  ok(lost.after === 6 && lost.flag === 6 && lost.shown === 6, 'a night that was lost gives the stores nothing: what its script added is taken back, what the shelter did before it stays, and it costs one day\'s eating, not the mission\'s three', lost);
  ok(lost.kept === 6 + 4.5 - lost.days, 'walked again and finished, the same sacks count once', lost);
  const c10 = await E(() => { window.__fresh(['c00', 'c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08', 'c09']); const a = window.__app, X = a.menus.hubx, h = a.save.data.hubc; h.rations = 0; X.nightStart(); a.save.data.done.c10 = true; const r = window.__end('c10', { ok: true, complete: true }, []); return { after: r.rations.after, place: X.placeName(), boardless: [X.boardless(window.__M('c09')), X.boardless(window.__M('c10'))] }; });
  ok(c10.after === 8 && c10.boardless[0] === true && c10.boardless[1] === false, 'c10 opens the board at the Battery\'s stores (the placeholder figure, 8 days), and the night that opens them is not charged', c10);

  // ---------------------------------------------------------------- a guest's night
  const g = await E(() => { window.__fresh(['c00', 'c01']); const a = window.__app, S = a.save.data; const b0 = JSON.stringify([S.hubc, S.camp, S.done]); const r = window.__end('c05', { ok: true, complete: true, guest: { rations: 4.5, souls: 51 } }, [{ id: 'food', n: 5 }, { id: 'bandage', n: 2 }]); return { same: JSON.stringify([S.hubc, S.camp, S.done]) === b0, guest: r.guest, tins: r.tins, food: r.food, rat: r.rations, souls: r.souls.after, first: r.first }; });
  ok(g.same && g.guest === true && g.tins === 0 && g.food === 5 && g.rat.before === 4.5 && g.rat.after === 4.5 && g.souls === 51 && g.first === false, 'a co-op guest\'s debrief shows the host\'s board and writes nothing of the guest\'s own campaign; their tins stay theirs', g);
  const take = await E(() => { const a = window.__app; a.hostCamps.clear(); const long = 'x'.repeat(200), f = { boats: 'burn', saved: 'halloran', boarded: 31, truce: true, 'bad key!': 1, __proto__x: 1, obj: { a: 1 }, arr: [1], nan: NaN, long, 'cp:1': 'x' }; for (let i = 0; i < 300; i++) f['k' + i] = i;
    a.campTake({ v: 1, mi: 'c05', f, d: ['c00', 'c01', 'zz', 7, 'c15b', '../x'], b: [51, 4.5, -1, 58, 'x'], p: 'burrow' }, 'peerA'); a.campTake({ v: 2, f: { boats: 'keep' } }, 'peerB'); a.campTake('nonsense', 'peerC'); a.campTake({ v: 1, f: { boats: 'keep' } }, ''); a.campTake(null, 'peerD');
    a._guestOf = 'peerA'; const G = a.guestCamp(), F = a.campFlags(), o = { has: !!G, boats: F.boats, saved: F.saved, boarded: F.boarded, truce: F.truce, bad: 'bad key!' in F, obj: 'obj' in F, arr: 'arr' in F, nan: 'nan' in F, long: (F.long || '').length, n: Object.keys(F).length, done: Object.keys(G.done), souls: G.souls, rations: G.rations, count: G.count, others: a.hostCamps.size, own: a.save.data.camp.flags.boats, doneNow: Object.keys(a.campDoneNow()) };
    a._guestOf = 'peerZ'; o.stranger = a.guestCamp() === null && a.campFlags() === a.save.data.camp.flags; a._guestOf = null; o.solo = a.campFlags() === a.save.data.camp.flags; for (let i = 0; i < 20; i++) a.campTake({ v: 1, f: {} }, 'p' + i); o.cap = a.hostCamps.size; a.hostCamps.clear(); return o; });
  ok(take.has && take.boats === 'burn' && take.saved === 'halloran' && take.boarded === 31 && take.truce === true && take.own === undefined, 'the host\'s campaign is what a guest reads: flags as they were sent, not the guest\'s own', take);
  ok(!take.bad && !take.obj && !take.arr && !take.nan && take.long === 80 && take.n <= 160 && take.done.join() === 'c00,c01,c15b' && take.doneNow.join() === 'c00,c01,c15b' && take.souls === 51 && take.rations === 4.5 && take.others === 1 && take.cap <= 8, 'what is received is validated: key shape, value types, lengths, counts, mission ids, the sender; and the table of hosts is bounded');
  ok(take.stranger && take.solo, 'no word from this host, or not a guest at all: this save\'s own flags');

  // ---------------------------------------------------------------- the long-wave (save fragC) across a replay
  const fr = await E(() => { window.__fresh(['c00', 'c01', 'c02', 'c03', 'c04', 'c05', 'c06']); const a = window.__app, S = a.save.data, X = a.menus.hubx, o = {}, n = () => S.fragC | 0;
    S.fragC = 8; X.replay(window.__M('c02'), false); o.during = n(); S.fragC = 4; window.__end('c02', { ok: true, complete: true }); o.after = n(); // heard two of the night's again
    X.replay(window.__M('c01'), false); o.c01 = n(); X.replay(window.__M('c03'), false); o.second = [n(), S.hubc.replay.frag]; X.settleReplay(); o.left = n(); // one replay left half way, then another
    S.fragC = 1; X.replay(window.__M('c04'), true); o.behind = n(); S.fragC = 3; window.__end('c04', { ok: true, complete: true }); o.further = n(); // unheard lines come first, and what a rewrite hears counts
    S.fragC = 8; X.replay(window.__M('c06'), false); o.quiet = n(); X.settleReplay(); return o; });
  ok(fr.during === 2 && fr.after === 8 && fr.c01 === 0 && fr.second.join() === '4,8' && fr.left === 8, 'a replay hears its own night\'s long-wave again, and the campaign\'s place in it is put back, even after a replay left half way', fr);
  ok(fr.behind === 1 && fr.further === 3 && fr.quiet === 8, 'lines not heard yet are not skipped by a replay, and one that gets further keeps its place', fr);

  // ---------------------------------------------------------------- a save that has only ever been a guest
  const go = await E(() => { const a = window.__app; a.save.reset(); delete a.save.data.hubc; const S = a.save.data; S.started = true; S.stash = { food: 4, a9: 30 }; S.pages = []; a.save.save(); const X = a.menus.hubx; X.api.hubData(null); X._recapShown = false; a.mode = 'title'; a.menus.title(); return { begun: X.begun(), cont: !!document.querySelector('.title [data-a=cont]'), note: X.contNote() }; });
  ok(go.begun === false && go.cont && go.note === '', 'started only by joining a partner: nothing of a campaign has begun, and CONTINUE carries no day', go);
  await E(() => document.querySelector('.title [data-a=cont]').click()); await W(() => document.querySelector('.card.cp') || window.__dep.length);
  const go2 = await E(() => { const a = window.__app, S = a.save.data; return { cards: !!document.querySelector('.card.cp'), stash: S.stash, begun: a.menus.hubx.begun() }; });
  ok(go2.stash.food === 4 && go2.stash.a9 === 30 && go2.begun, 'CONTINUE there begins the campaign at its beginning and keeps what was carried home', go2);
  await E(() => { window.__fresh(['c00', 'c01', 'c02']); const a = window.__app; a.mode = 'title'; a.menus.title(); });
  const nt = await E(() => ({ note: window.__app.menus.hubx.contNote(), shown: (document.querySelector('.title [data-a=cont] small') || {}).textContent || '', place: window.__app.menus.hubx.placeName() }));
  ok(/^Day \d+ · \S/.test(nt.note) && nt.shown === nt.note && /BURROW/i.test(nt.place), 'with a campaign under way CONTINUE says the day and the night that is next', nt);
  // ---------------------------------------------------------------- over the wire (two tabs, localhost co-op)
  const p2 = await ctx.newPage(); p2.on('pageerror', (e) => errs.push('p2 ' + (e.stack || e.message).slice(0, 300))); await p2.goto(`http://localhost:${PORT}/index.html?p=campcoretest2`); await p2.waitForFunction(() => window.__app && window.__app.mode === 'title' && window.__app.menus.cur, null, { timeout: 120000 });
  const net = await E(() => ({ ok: window.__app.net.ok, me: window.__app.net.me }));
  if (net.ok && net.me) {
    await p2.evaluate((host) => { window.__app.gfx.setQuality(0); window.__app.hostCamps.clear(); window.__app._guestOf = host; }, net.me);
    await E(() => window.__app.net.send('camp', { v: 1, mi: 'c05', f: { boats: 'burn', boarded: 12, 'no good': 1 }, d: ['c00', 'c01', 'x'], b: [50, 3, -1, 50], p: 'burrow' }));
    await p2.waitForFunction(() => window.__app.hostCamps.size > 0, null, { timeout: 20000 }).catch(() => {});
    const w = await p2.evaluate((host) => { const a = window.__app, G = a.guestCamp(), F = a.campFlags(); const o = { from: [...a.hostCamps.keys()], host, boats: F.boats, boarded: F.boarded, bad: 'no good' in F, done: G ? Object.keys(G.done) : null, own: a.save.data.camp.flags.boats }; a._guestOf = null; a.hostCamps.clear(); return o; }, net.me);
    ok(w.from.length === 1 && w.from[0] === w.host && w.boats === 'burn' && w.boarded === 12 && !w.bad && w.done.join() === 'c00,c01' && w.own === undefined, 'over the wire: the host\'s campaign arrives on the guest\'s tab, keyed by who sent it, validated, and is what the guest reads', w);
  } else ok(true, 'no local co-op channel here: the wire is not tested', net);
  await p2.close();
  ok(!errs.length, 'no page errors', errs.slice(0, 5));
  } catch (e) { ok(false, 'harness: ' + (e.stack || e).toString().slice(0, 700)); }
  await E(() => { window.__app.save.reset(); delete window.__app.save.data.hubc; window.__app.save.save(); }).catch(() => {});
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
