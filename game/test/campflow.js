// The campaign, walked end to end on its real data (story.js MISSIONS = game/campaign/missions/*.js): a new campaign, the
// first half of the intro, c00, the second half and the title, then every mission in order. Each raid is really loaded;
// the sim is stepped until the mission's script has set what it sets (its flags, its in-mission choices), and then the
// mission is ended through the real end-of-mission path (raid.extract -> app.endRaid -> debrief -> outro -> hub beats).
// The shelter's scenes are played by pressing their buttons. After c13 the save is copied, and each of the three roads
// (alone, column, north) is walked from that copy to its ending.
//   PORT=8135 OUT=/path/to/shots node test/campflow.js            everything
//   ONLY=north (or alone, column)                                  one road
// Checked: hub scenes fire and write what they should, the gates hold (c06 needs boats, c11 needs told, c14/c15b need
// path), the missions with no shelter after them chain straight on, the right ending plays, the gallery records it, and a
// save in the old format loads.
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099, out = process.env.OUT || '/tmp', ONLY = process.env.ONLY || '';
const LORE = require('path').join(__dirname, '..', 'src', 'game', 'campaign', 'lore.js');
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  // The bible's numbers (campaign/lore.js NUMBERS and its rules), read from the same place the game reads them: a figure
  // checked below is never written here a second time.
  const L = await import(LORE), N = L.NUMBERS.after;
  // What this walk decides on each night. The missions are not stubs any more: what they save is earned minutes in, by
  // playing them (their own suites, camp_cNN.js, check that they do), and this walk ends each one seconds in. So what the
  // runner would have done is written here just before the forced end, where the mission's own script writes it: a flag the
  // night owns, or a choice. This is the kind road: the bale, the Vargas, all twenty aboard, Wren, five out of the crypt.
  // (The other branches of the board, the Vargas refused above all, are checked without raids in test/campcore.js.)
  const LIVED = { c03: { flags: { bale: true } }, c04: { flags: { vargas: true }, choices: { vargas: 'taken' } }, c06: { flags: { boarded: 20 } }, c09: { flags: { saved: 'wren' }, choices: { saved: 'wren' } }, c10: { flags: { arrived: 28 } },
    c11: { flags: { battery: 10, thresher: 'dead' } }, c12: { flags: { c12pct: 100 } }, c13: { flags: { crypt: 5, amias: 'spared' }, choices: { amias: 'spared' } }, c14: { flags: { freed: L.freedFor(3) } } };
  const b = await chromium.launch({ args: ['--disable-dev-shm-usage','--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 480 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  ctx.setDefaultNavigationTimeout(180000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  const E = (f, a) => p.evaluate(f, a), W = (f, a, t = 300000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  const shot = async (name) => { await p.waitForTimeout(150); await p.screenshot({ path: `${out}/flow_${name}.png` }); };
  const boot = async () => { await p.goto(`http://localhost:${PORT}/index.html?p=campflowtest`); await W(() => window.__app && window.__app.mode === 'title' && window.__app.menus.cur); await E(() => { const a = window.__app; a.gfx.setQuality(0); a.goFullscreen = () => {}; document.body.classList.add('calm'); }); };
  const where = () => E(() => { const a = window.__app, q = (s) => document.querySelector(s); return a.mode === 'raid' ? 'raid' : a.mode === 'loading' ? 'loading' : q('.card.cp') ? 'card' : q('.dc-choice button') ? 'choice' : q('.tk') ? 'talk' : q('.result .x') ? 'result' : q('.sh') ? 'shelter' : q('.title') ? 'title' : q('.dlg .x') ? 'dlg' : a.mode; });
  const state = () => E(() => { const a = window.__app, S = a.save.data, h = S.hubc || {}; return { f: { ...((S.camp || {}).flags || {}) }, done: Object.keys(S.done), souls: h.souls, rat: h.rations, day: h.day, count: h.count, talks: Object.keys(h.talks || {}), endings: Object.keys(h.endings || {}), ended: !!S.ended, pages: S.pages.slice(), food: S.stash.food || 0 }; });
  // press whatever is on screen until `until(where)` holds; cards are counted, scenes answered with `pick[choiceId]`
  const seen = { cards: 0, scenes: [], dlg: 0, heads: [] };
  const drive = async (until, pick = {}, max = 400) => {
    for (let i = 0; i < max; i++) {
      const w = await where(); if (until(w)) return w;
      if (w === 'card') { const h = await E(() => { const c = document.querySelector('.card.cp'); return [c.querySelector('.cp-head').textContent, c.querySelector('p').textContent.slice(0, 60), c.dataset.i]; }); if (h[2] !== seen.lastI || h[1] !== seen.lastT) { seen.cards++; seen.heads.push(h[0] || h[1]); seen.lastI = h[2]; seen.lastT = h[1]; } await p.waitForTimeout(280); await p.keyboard.press('Enter'); await p.waitForTimeout(60); }
      else if (w === 'talk') { const r = await E((pick) => { const el = document.querySelector('.tk'), id = (window.__app.menus.hubx._sceneId || ''), opts = [...el.querySelectorAll('.tk-opt')]; if (opts.length) { const X = window.__app.menus.hubx, want = Object.values(pick); let b = opts.find((o) => want.some((t) => o.textContent.includes(t))); if (!b) b = opts[0]; const t = b.textContent; b.click(); return 'opt:' + t.slice(0, 40); } const n = el.querySelector('[data-a=next]') || el.querySelector('[data-a=done]'); if (n) { n.click(); return n.dataset.a; } return 'none'; }, pick); if (r && r.startsWith('opt:')) seen.scenes.push(r); await p.waitForTimeout(40); }
      else if (w === 'result') { seen.reports = (seen.reports | 0) + 1; await E(() => document.querySelector('.result .x').click()); await p.waitForTimeout(120); }
      else if (w === 'dlg') { seen.dlg++; await E(() => document.querySelector('.dlg .x').click()); await p.waitForTimeout(120); }
      else if (w === 'choice') { await E(() => document.querySelector('.dc-choice button').click()); await p.waitForTimeout(120); }
      else await p.waitForTimeout(250);
    }
    return 'stuck:' + await where();
  };
  // in a raid: step the sim until the mission's own script has done what it does, answering its choices, then end it for real
  const finish = async (id, pick = {}, tins = 0) => {
    await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over, null, 400000);
    const got = await E((id) => window.__app.raid.mission.id === id, id); if (!got) return 'wrong mission: ' + await E(() => window.__app.raid.mission.id);
    const need = await E(() => { const r = window.__app.raid, m = r.mission; let t = 0; for (const bt of m.script || []) if (bt && bt.on && typeof bt.on.time === 'number' && /^stub_/.test(bt.id || '')) t = Math.max(t, bt.on.time); return t; });
    for (let k = 0; k < 400; k++) {
      const st = await E(({ need, pick }) => { const a = window.__app, r = a.raid; if (!r || r.over) return 'over'; const pl = r.player; pl.maxHp = pl.hp = 1e9; pl.bleed = 0;
        const btn = [...document.querySelectorAll('.dc-choice button')]; if (btn.length) { const want = Object.values(pick); (btn.find((o) => want.some((t) => o.textContent.includes(t))) || btn[0]).click(); return 'choice'; }
        if (r.time > need + 1.5) return 'ready'; for (let i = 0; i < 20 && !r.over && !document.querySelector('.dc-choice button'); i++) r.update(0.1); return 't' + Math.round(r.time); }, { need, pick });
      if (st === 'ready') break; if (st === 'over') return 'over early'; await p.waitForTimeout(st === 'choice' ? 150 : 15);
    }
    await E(({ tins, lived }) => { const r = window.__app.raid, c = window.__app.save.data.camp; if (tins) r.player.bag.push({ id: 'food', n: tins }); if (lived) { Object.assign(c.flags, lived.flags); Object.assign(c.choices, lived.choices || {}); if (r.dir) Object.assign(r.dir.flags, lived.flags); } window.__endN = (window.__app.lastEnd || {}).n | 0; window.__sawReport = false; r.done = true; r.extract(); }, { tins, lived: LIVED[id] || null });
    // the night is over when main.js says so (app.lastEnd). A night with `result: false` shows no results screen at all: it goes straight on to its closing lines and cards.
    await W(() => { const a = window.__app, le = a.lastEnd; if (document.querySelector('.result')) window.__sawReport = true; return !!le && le.n > window.__endN && (le.result === false || (a.mode === 'result' && !!document.querySelector('.result'))); }, null, 120000); return 'ok';
  };
  const snap = () => E(() => JSON.stringify(window.__app.save.data)), restore = (s) => E((s) => { const a = window.__app; a.save.data = JSON.parse(s); a.save.save(); }, s);
  try {
    await boot(); await E(() => { const a = window.__app; a.save.reset(); a.save.save(); a.mode = 'title'; a.menus.title(); });
    // ------------------------------------------------------------ an old-format save loads
    await E(() => { localStorage.setItem('harrow.save.v1.campflowold', JSON.stringify({ started: true, day: 58, money: 77, done: { m0: true, m1: true, m2: true }, pages: [0, 1, 2, 7], stash: { food: 7, a9: 40 }, equip: { w1: null, w2: null, armor: null, pack: null }, upgrades: { workshop: 2 } })); });
    await p.goto(`http://localhost:${PORT}/index.html?p=campflowold`); await W(() => window.__app && window.__app.mode === 'title' && window.__app.menus.cur);
    const old = await E(() => { const S = window.__app.save.data; return { pages: S.pages, old: S.pagesOld, notice: !!document.querySelector('#oldsave'), food: S.stash.food, money: S.money }; });
    ok(Array.isArray(old.pages) && old.pages.every((x) => typeof x === 'string' && /^P\d\d/.test(x)) && old.pages.length + (old.old || []).length >= 4 && old.food === 7 && old.money === 77, 'an old-format save loads: its page numbers are migrated (to page ids, or kept aside as old pages), its stores are kept', old);
    ok(old.notice, 'and it is told once that the story has been rewritten'); await shot('oldsave');
    await E(() => document.querySelector('#oldsave [data-a=ok]').click()); await p.waitForTimeout(200);
    ok(await E(() => !!document.querySelector('.title') && !window.__app.save.data.done.m0 && window.__app.save.data.stash.food === 7 && Array.isArray(window.__app.save.data.pagesOld)), 'after the notice the title shows; old progress is cleared, the stash and the old page list are not');
    await E(() => localStorage.removeItem('harrow.save.v1.campflowold'));
    // ------------------------------------------------------------ new campaign -> intro -> c00
    await boot(); await E(() => { const a = window.__app; a.save.reset(); a.save.save(); a.mode = 'title'; a.menus.title(); });
    await E(() => document.querySelector('.title [data-a=new]').click()); await W(() => document.querySelector('.card.cp'));
    seen.cards = 0; let w = await drive((x) => x === 'loading' || x === 'raid'); const before = seen.cards;
    ok(before === 2, 'the intro plays its first two cards, then the first night loads', { cards: before, w });
    const ORDER = ['c00', 'c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08', 'c09', 'c10', 'c11', 'c12', 'c13'];
    const HUBLESS = { c00: 1, c07: 1, c08: 1, c09: 1 }, PICK = { boats: 'children', told: 'Tell', vargas: 'Get your coats', saved: 'Wren' };
    let chapCards = 0, base = null, ratWas = 0; const TINS = { c01: 3, c02: 9, c03: 9, c04: 9, c05: 9, c06: 9, c10: 0, c11: 6, c12: 6 }; // (what is carried down each night: enough, roughly, for the days it costs. What that makes on the board is worked out below from the rule, not written here.)
    for (const id of ORDER) {
      const t0 = Date.now(); const r = await finish(id, PICK, HUBLESS[id] ? 0 : TINS[id] === undefined ? 9 : TINS[id]); if (r !== 'ok') { ok(false, id + ': loads and can be ended', r); break; }
      if (id === 'c13') { base = await snap(); ok(/COMPLETE/.test(await E(() => document.querySelector('.result h2').textContent)), 'c13: ends through the real path'); break; } // (the three roads each come down from here)
      // a night with `result: false` (campaign/hub.js missionMeta: every night with no shelter under it) has no results screen: what it banked is read from the save and from app.lastEnd instead
      const bare = await E((id) => window.__dbg.CAMPAIGN_MISSIONS.find((x) => x.id === id).result === false, id);
      const res = bare ? await E(() => { const le = window.__app.lastEnd; return { h2: le.ok && le.complete ? 'COMPLETE (no report)' : 'NOT COMPLETE', db: true, txt: '', report: window.__sawReport || !!document.querySelector('.result') }; })
        : await E(() => ({ h2: document.querySelector('.result h2').textContent, db: !!document.querySelector('.result.db'), txt: document.querySelector('.result').innerText.slice(0, 900) })); if (id === 'c01' || id === 'c06' || id === 'c10') await shot('debrief_' + id);
      ok(bare === !!HUBLESS[id], id + (HUBLESS[id] ? ': no shelter follows, so it has no results screen (result: false)' : ': has its debrief'), bare);
      seen.cards = 0; seen.heads = []; seen.dlg = 0; seen.scenes = []; seen.reports = 0;
      // down the hatch: the debrief, the outro, then whatever the shelter has to say, until the board (or the next night) shows
      w = await drive((x) => x === 'loading' || x === 'raid' || x === 'shelter' || x === 'title', PICK);
      const s = await state(); console.log(`  ${id}: ${res.h2} · ${Math.round((Date.now() - t0) / 1000)}s · -> ${w} · souls ${s.souls} rations ${s.rat} day ${s.day} count ${s.count} · cards ${seen.cards} · said ${seen.dlg} · chose ${JSON.stringify(seen.scenes)} · ${await E(() => { const i = window.__app.gfx.renderer.info.memory, h = performance.memory; return `geo ${i.geometries} tex ${i.textures} heap ${h ? Math.round(h.usedJSHeapSize / 1048576) : '?'} MB`; })}`); // (what is still held after the night: it should not climb)
      ok(/COMPLETE/.test(res.h2) && res.db && s.done.includes(id), id + ': ends through the real path, with the campaign debrief, and is marked done', res.h2);
      if (HUBLESS[id]) ok(w === 'loading' || w === 'raid', id + ': no shelter after it: the next night loads at once', w); else ok(w === 'shelter', id + ': comes down to the shelter', w);
      if (bare) ok(!res.report && seen.reports === 0, id + ': no results screen was shown at any point: no count, no quartermaster, no GO BELOW', { report: res.report, reports: seen.reports });
      if (id === 'c00') { ok(seen.cards >= 4 && seen.heads.some((h) => /HARROW/.test(h)), 'after c00: the rest of the intro and the title, then Act I\'s card', seen.heads);
        const kept = await E(() => { let d = null; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^harrow\.save\.v1\.campflowtest$/.test(k)) d = JSON.parse(localStorage.getItem(k)); } } catch (e) { /* unreadable */ } return d ? { done: !!(d.done && d.done.c00), day: d.day } : null; });
        ok(s.done.includes('c00') && kept && kept.done, 'c00: what it banks is banked without a screen saying so: the night is done, and written to the save', kept); }
      // RATIONS: what the board should say is worked out from the rule's own constants (ui/camphub.js api.rule(): tins that
      // make a day, the cap, the opening figure, the place's rate) and the mission's own `day` and `days`, never from a
      // number written here, so tuning the economy cannot break this walk. (ui/camphub.js missionEnd is the rule.)
      const RU = await E((id) => { const a = window.__app, m = window.__dbg.CAMPAIGN_MISSIONS.find((x) => x.id === id); return { ...a.menus.hubx.api.rule(), day: m.day, days: m.days }; }, id), tinsIn = HUBLESS[id] ? 0 : TINS[id] === undefined ? 9 : TINS[id];
      const hauled = (before) => Math.min(Math.floor(tinsIn / RU.per * 2) / 2, Math.max(0, Math.floor((RU.max - before) * 2) / 2)), cost = RU.days === 0 ? 0 : Math.max(1, RU.days) - 1 + RU.eat;
      if (id === 'c01') { const want = RU.start + hauled(RU.start); ok(s.souls === 62 && s.day === RU.day + RU.days && s.rat === want && s.food === (hauled(RU.start) < Math.floor(tinsIn / RU.per * 2) / 2 ? tinsIn - Math.min(tinsIn, Math.ceil(hauled(RU.start) * RU.per)) : 0) /* (every tin goes to the stores unless the shelves are full) */ && /kg of food/.test(res.txt), 'c01 opens the board: 62 souls, its day, the opening rations and what the tins made (the night that opens the board is not charged); the tins are in the stores, not the stash', { souls: s.souls, day: s.day, rat: s.rat, want, food: s.food }); await shot('shelter_c01'); }
      if (id === 'c02') { const want = Math.max(0, ratWas + hauled(ratWas) - cost); ok(s.rat === want && s.count === N.c02.count, 'c02: the tins carried down are added at the rule\'s rate and the night\'s days are eaten; the count appears', { was: ratWas, rat: s.rat, want, count: s.count }); }
      ratWas = s.rat;
      if (!HUBLESS[id] && typeof L.countAfter(id) === 'number') ok(s.count === L.countAfter(id), id + ': THE COUNT on the board is the bible\'s', { count: s.count, want: L.countAfter(id) });
      const fixed = L.soulsFixed(s.f); // (SOULS after c04 and c06: the bible gives two figures for each, by whether the Vargas came down: 63 / 57 and 42 / 36)
      if (id === 'c03') ok(s.f.bale === true, 'c03: what the night earned is in the save', { bale: s.f.bale });
      if (id === 'c04') ok(s.f.vargas === true && s.talks.includes('scene:names_c04') && s.souls === fixed.c04, 'c04: the Vargas came down (four more), then the names took three', { souls: s.souls, want: fixed.c04, talks: s.talks.filter((t) => /scene/.test(t)) });
      if (id === 'c05') {
        ok(s.talks.includes('scene:boat_list') && s.f.boats === 'children', 'c05: the boat list was asked and answered', s.f.boats);
        // the gate: without `boats`, DEPART stays shut
        const g = await E(() => { const a = window.__app, S = a.save.data, keep = S.camp.flags.boats; delete S.camp.flags.boats; a.menus.hub(); const off = document.querySelector('#dep') ? document.querySelector('#dep').disabled : null, sc = !!document.querySelector('.tk'); S.camp.flags.boats = keep; a.menus.hub(); return { off, sc, on: document.querySelector('#dep') && !document.querySelector('#dep').disabled }; });
        ok((g.off === true || g.sc) && g.on, 'c06 is gated on `boats`: DEPART is shut without it, open with it', g);
      }
      if (id === 'c06') ok(s.f.boarded === LIVED.c06.flags.boarded && s.souls === fixed.c06 && s.talks.includes('scene:names_c06'), 'c06: Tomas and the twenty are off the board', { souls: s.souls, want: fixed.c06, vargas: s.f.vargas, boarded: s.f.boarded });
      if (id === 'c09') ok(s.f.saved === 'wren', 'c09: the in-mission choice is in the save', s.f.saved);
      if (id === 'c10') {
        ok(s.talks.includes('scene:the_map') && s.f.told === true && s.pages.includes('P37'), 'c10: the map scene played by itself, the choice is written, and its page is in the journal', { told: s.f.told });
        const g = await E(() => { const a = window.__app, S = a.save.data, X = a.menus.hubx, keep = S.camp.flags.told; delete S.camp.flags.told; const nm = X.next(); const need = !!(nm && nm.needs && S.camp.flags[nm.needs] === undefined); S.camp.flags.told = keep; return { next: nm && nm.id, need, place: (document.querySelector('.sh h2') || {}).textContent }; });
        ok(g.next === 'c11' && g.need, 'c11 is gated on `told`', g); await shot('shelter_c10');
      }
      if (id === 'c10') ok(s.souls === L.c10Souls(LIVED.c10.flags.arrived) || s.souls === L.c10Souls(LIVED.c10.flags.arrived) - 6 /* (told: six go in the night, on this visit or the next) */, 'c10: SOULS are those who reached the roof, you, and the one you carried', { souls: s.souls, want: L.c10Souls(LIVED.c10.flags.arrived) });
      if (id === 'c11') ok(s.f.battery === LIVED.c11.flags.battery && s.f.thresher === 'dead','c11: the Battery\'s line and the Thresher are in the flags', { battery: s.f.battery, thresher: s.f.thresher });
      if (!HUBLESS[id] && id !== 'c13') {
        // every few nights the tab is closed and opened again: the save on the device must bring the same shelter back through CONTINUE (and a dozen raids in one software-rendered tab outgrow this machine)
        if (['c03', 'c06', 'c10', 'c12'].includes(id)) { const a = await state(); await boot(); await E(() => document.querySelector('.title [data-a=cont]').click()); w = await drive((x) => x === 'shelter' || x === 'raid' || x === 'loading', PICK); const z = await state(), pickS = (q) => [q.done.join(), q.souls, q.rat, q.day, q.count, q.pages.length, q.food, q.f.boats, q.f.vargas, q.f.told].join(' · ');
          ok(w === 'shelter' && (pickS(a) === pickS(z) || (id === 'c10' && z.souls === a.souls - 6)) /* (six leave on the second visit after the map: scene gone_c10) */, id + ': closed and opened again, CONTINUE comes back to the same shelter', w === 'shelter' ? pickS(z) : { w, was: pickS(a), now: pickS(z) }); ratWas = z.rat; }
        // leave for the next night from the shelter's own button (a later scene may come first on this visit)
        const dep = await E(() => { const d = document.querySelector('#dep'); if (!d || d.disabled) return 'shut'; d.click(); return 'ok'; }); if (dep !== 'ok') { ok(false, id + ': DEPART is open for the next night', dep); break; }
        seen.cards = 0; seen.heads = []; w = await drive((x) => x === 'loading' || x === 'raid', PICK); if (seen.cards) chapCards += seen.cards;
      }
    }
    ok(chapCards >= 3, 'chapter cards play when an act begins', chapCards);
    // ------------------------------------------------------------ the three roads
    const b0 = await E((s) => { const D = JSON.parse(s); return { done: Object.keys(D.done), f: D.camp.flags }; }, base); await restore(base);
    ok(b0.done.length === 14 && !b0.f.path, 'thirteen nights and the prologue are behind you, and the last road is not chosen', b0.done.length);
    const g14 = await E(() => { const a = window.__app, X = a.menus.hubx, nm = X.next(); return { next: nm && nm.id, need: !!(nm && nm.needs && a.save.data.camp.flags[nm.needs] === undefined), sc: (X.pendingScene() || {}).id }; });
    ok(g14.next === 'c14' && g14.need, 'c14 is gated on `path` (and c15b is not offered before it is chosen)', g14);
    const ROADS = [['alone', 'Alone', ['c14', 'c15'], 'alone'], ['column', 'Together', ['c14', 'c15'], 'column'], ['north', 'North.', ['c15b'], 'north']].filter((r) => !ONLY || r[0] === ONLY);
    for (const [road, label, nights, ending] of ROADS) {
      await boot(); await restore(base); await E(() => { const a = window.__app; a.menus.hubx._later = null; a.menus.hubx._sceneAt = -1; return a.toHub(); });
      seen.scenes = []; w = await drive((x) => x === 'shelter', { path: label }); let s = await state();
      const opts = seen.scenes.join(' | ');
      ok(s.f.path === road && s.talks.includes('scene:last_road'), road + ': the last road is asked in the shelter and the answer is written', { path: s.f.path, opts });
      if (road === 'column') ok(typeof s.f.column === 'number' && s.f.column > 0, 'column: how many walk with you is fixed when it is chosen', s.f.column); else ok(s.f.column === 0, road + ': nobody walks with you', s.f.column);
      const nx = await E(() => { const X = window.__app.menus.hubx, nm = X.next(); return nm && nm.id; }); ok(nx === nights[0], road + ': the next night is ' + nights[0], nx); if (road === 'alone') await shot('shelter_c13');
      await E(() => document.querySelector('#dep').click()); let good = true;
      for (const id of nights) {
        w = await drive((x) => x === 'loading' || x === 'raid'); const r = await finish(id, {}); if (r !== 'ok') { ok(false, road + ' · ' + id + ': loads and can be ended', r); good = false; break; }
        seen.cards = 0; seen.heads = []; w = await drive((x) => x === 'loading' || x === 'raid' || x === 'title' || x === 'shelter'); s = await state();
        console.log(`  ${road} · ${id}: -> ${w} · cards ${seen.cards} · souls ${s.souls} · freed ${s.f.freed}`);
        if (id === 'c14') ok(w === 'loading' || w === 'raid', 'c14 goes straight on to the ninetieth day', w);
      }
      if (!good) continue;
      const want = await E(() => { const a = window.__app; return window.__dbg.endingFor(a.save.data.camp.flags).cards(a.menus.hubx.api.camp(a.save), false).length; });
      ok(want >= 7 && want <= 14, road + ': the ending has its cards for this save', want);
      ok(w === 'title' && s.ended && seen.cards === want, road + ': the finale plays its ending (' + want + ' cards) and returns to the title', { w, cards: seen.cards, first: seen.heads[0] });
      ok(s.endings.includes(ending) && s.endings.length === 1, road + ': the gallery records ending "' + ending + '"', s.endings);
      await E(() => window.__app.menus.hubx.chapters('endings')); const gal = await E(() => [...document.querySelectorAll('.ch [data-e]')].map((x) => x.dataset.e)); ok(gal.length === 1 && gal[0] === ending, road + ': and shows it under CHAPTERS · ENDINGS', gal); if (road === 'north' || ONLY) await shot('endings_' + road);
      await E(() => document.querySelector('.ch [data-e]').click()); await W(() => document.querySelector('.card.cp'), null, 5000); const again = await E(() => document.querySelector('.card.cp p').textContent.length > 20); ok(again, road + ': the ending can be read again from the gallery'); if (road === 'alone') await shot('ending_card');
      await drive((x) => x !== 'card');
    }
  } catch (e) { ok(false, 'exception ' + (e.stack || e.message).slice(0, 600)); console.log('  at screen:', await where().catch(() => '?')); await p.screenshot({ path: `${out}/flow_fail.png` }).catch(() => {}); }
  ok(errs.length === 0, 'no page errors', errs.slice(0, 5));
  await E(() => { try { localStorage.removeItem('harrow.save.v1.campflowtest'); } catch (e) { /* gone */ } }).catch(() => {});
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();
