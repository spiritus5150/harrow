// The nights with no shelter under them (`result: false`: c00, c07, c08, c09, c14, c15, c15b), each ended three ways through
// the real end of a raid (src/main.js endRaid): finished, lost, and given up from the pause menu. Checked for every one:
// no results screen is ever on the page, what the night banks is banked, and where it goes: a finished night straight on
// to the next (or a finale to its ending and the title); a lost one to one quiet card and the same night again; an
// abandoned one to the title, with CONTINUE holding the same night. The missions keep their own id, `next`, `finale`,
// `takenTo` and `result`; their script and place are swapped for an empty small level, so this tests the shell and loads fast
// (campflow.js ends the real ones). Usage: PORT=8160 OUT=/path/to/shots node test/campends.js      ONLY=c09 for one night, ONLY=replay for the replays
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099, out = process.env.OUT || '/tmp', ONLY = process.env.ONLY || '';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  ctx.setDefaultNavigationTimeout(180000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  const E = (f, a) => p.evaluate(f, a), W = (f, a, t = 300000) => p.waitForFunction(f, a, { timeout: t, polling: 100 });
  // the night, and what it leads to when it is finished. A night that was left for from a shelter (c07 from the Burrow, c14
  // and c15b from the Battery) goes back to that shelter when it is lost or given up, with the same night on the board: what
  // you wore is gone and has to be replaced. The rest have nothing behind them either.
  const FROM = { c07: 1, c14: 1, c15b: 1 };
  const NIGHTS = [['c00', 'alone', 'c01'], ['c07', 'alone', 'c08'], ['c08', 'alone', 'c09'], ['c09', 'alone', 'c10'], ['c14', 'column', 'c15'], ['c15', 'alone', 'title'], ['c15b', 'north', 'title']].filter((n) => !ONLY || n[0] === ONLY);
  const boot = async () => { await p.goto(`http://localhost:${PORT}/index.html?p=campendstest`); await W(() => window.__app && window.__app.mode === 'title' && window.__app.menus.cur);
    await E(() => { const a = window.__app; a.gfx.setQuality(0); a.goFullscreen = () => {}; document.body.classList.add('calm'); const M = (id) => window.__dbg.CAMPAIGN_MISSIONS.find((m) => m.id === id);
      window.__saw = 0; new MutationObserver(() => { if (document.querySelector('.result')) window.__saw++; }).observe(document.body, { childList: true, subtree: true });
      window.__go = a.deploy.bind(a); window.__dep = null; a.deploy = (m) => { window.__dep = m && m.id; }; // (the next night is noted, not loaded)
      window.__night = (id, path) => { a.save.reset(); delete a.save.data.hubc; const S = a.save.data; S.started = true; S.pages = []; const X = a.menus.hubx; X.api.hubData(null); X._recapShown = true; X.api.camp(a.save); S.hubc.begun = 1; S.hubc.rations = 6; if (id !== 'c00') S.hubc.chap = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }; // (the act cards have been seen: a card here is the night's own)
        for (const m of window.__dbg.CAMPAIGN_MISSIONS) { if (m.id === id) break; if (!(path === 'north' && m.id !== 'c15b' && /^c1[45]/.test(m.id))) S.done[m.id] = true; } if (id === 'c15b') { delete S.done.c14; delete S.done.c15; }
        if (/^c1[45]/.test(id)) Object.assign(S.camp.flags, { path, told: true, boats: 'children', vargas: true, saved: 'wren', boarded: 20, column: path === 'column' ? 12 : 0 }); a.save.save();
        window.__saw = 0; window.__dep = null; window.__n = (a.lastEnd || {}).n | 0; a.menus.clear();
        window.__go({ ...M(id), level: M('c08').level, script: [], steps: [], intro: [], radio: {}, kit: undefined, spawn: undefined, spawnAt: undefined, seed: 7, crowds: undefined, def: { env: 'night', tripods: 0, drones: 0, rivals: [] }, aliens: {}, gleaners: 0 }); }; }); };
  // turn whatever cards or lines are up until a night is asked for or the title shows
  const turn = async () => { let cards = 0, last = ''; const first = await E(() => (document.querySelector('.card.cp p') || {}).textContent || '');
    for (let i = 0; i < 160; i++) { const s = await E(() => ({ dep: window.__dep, title: window.__app.mode === 'title' && !!document.querySelector('.title'), sh: window.__app.mode === 'hub' && !!document.querySelector('.sh, .tk') /* (the shelter, or the scene it opens with) */, card: document.querySelector('.card.cp') ? document.querySelector('.card.cp').dataset.i + document.querySelector('.card.cp p').textContent.slice(0, 40) : '', dlg: !!document.querySelector('.dlg .x') }));
      if (s.dep || s.title || s.sh) return { to: s.dep || (s.title ? 'title' : 'shelter'), cards, first }; if (s.card) { if (s.card !== last) { cards++; last = s.card; } await p.waitForTimeout(280); await p.keyboard.press('Enter'); } else if (s.dlg) await E(() => document.querySelector('.dlg .x').click()); await p.waitForTimeout(90); }
    return { to: 'stuck', cards, first }; };
  try {
    ok(true, 'nights: ' + NIGHTS.map((n) => n[0]).join());
    for (const [id, path, next] of NIGHTS) {
      await boot(); // (a new tab for each night: three raids in one is as many as this machine likes)
      for (const how of ['finished', 'lost', 'abandoned']) {
        await E(([id, path]) => window.__night(id, path), [id, path]); await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over && window.__app.raid.player);
        await E((how) => { const a = window.__app, R = a.raid; R.player.bag.push({ id: 'scrap', n: 2 }); if (how === 'finished') { R.done = true; R.extract(false); } else if (how === 'lost') R.onPlayerDeath({ type: 'bullet' });
          else a.menus.pause(() => {}, () => { R.over = true; a.endRaid({ ok: false, cause: 'You turned back and left it all behind', raid: R, abandoned: true }); }); }, how);
        if (how === 'abandoned') { await E(() => document.querySelector('.dlg [data-a=q]').click()); await p.waitForSelector('.dlg [data-a=y]'); await E(() => document.querySelector('.dlg [data-a=y]').click()); }
        await W(() => window.__app.lastEnd && window.__app.lastEnd.n > window.__n && !window.__app.raid); await p.waitForTimeout(200);
        if (how === 'lost') { await W(() => document.querySelector('.card.cp p'), null, 20000).catch(() => {}); if (id === 'c00' || id === 'c14') { await p.waitForTimeout(500); await p.screenshot({ path: `${out}/ends_${id}_lost.png` }); } }
        const t = await turn(), s = await E((id) => { const a = window.__app, S = a.save.data; let kept = null; try { kept = JSON.parse(localStorage.getItem('harrow.save.v1.campendstest')); } catch (e) { /* unreadable */ } return { done: !!S.done[id], kept: !!(kept && kept.done[id]), scrap: S.stash.scrap | 0, saw: window.__saw, end: a.lastEnd, next: (a.menus.hubx.next() || {}).id || null, direct: (a.campDirect() || {}).id || null, ended: !!S.ended, captive: S.captive }; }, id);
        const x = { to: t.to, cards: t.cards, saw: s.saw, done: s.done, scrap: s.scrap, first: t.first.slice(0, 90), ...(how === 'abandoned' ? { cont: s.direct } : {}) };
        const quiet = s.saw === 0 && s.end.result === false && s.end.id === id && s.captive === null;
        if (how === 'finished') ok(quiet && s.done && s.kept && s.scrap >= 2 && s.end.ok && s.end.complete && t.to === next && (next !== 'title' || (s.ended && t.cards >= 7)), id + ' finished: no results screen; it is banked and written, and goes ' + (next === 'title' ? 'to its ending, then the title' : 'straight on to ' + next), x);
        else if (how === 'lost') ok(quiet && !s.done && !s.end.ok && /walked again/.test(t.first) && !/carried down/.test(t.first) && t.cards === 1 && (FROM[id] ? t.to === 'shelter' && s.next === id : t.to === id), id + ' lost: one quiet card, and ' + (FROM[id] ? 'back to the shelter it was left from, the same night next' : 'the same night again'), x);
        else ok(quiet && !s.done && !s.end.ok && t.cards === 0 && (FROM[id] ? t.to === 'shelter' && s.next === id : t.to === 'title' && s.direct === id), id + ' given up: no report, no card, ' + (FROM[id] ? 'the shelter it was left from, the same night next' : 'the title, and CONTINUE has the same night'), x);
      }
    }
    // REPLAY and REWRITE of a night that hands straight on to the next one (c07 -> c08): it ends where it ends. The nights after
    // it have been lived: none of them is deployed, what the story is carrying is left alone, and a replay changes nothing decided
    if (!ONLY || ONLY === 'replay') for (const rewrite of [false, true]) {
      await boot(); await E((rewrite) => { const a = window.__app, X = a.menus.hubx, M = window.__dbg.CAMPAIGN_MISSIONS, m = M.find((x) => x.id === 'c07'); a.save.reset(); delete a.save.data.hubc; const S = a.save.data; S.started = true; X.api.hubData(null); X._recapShown = true; X.api.camp(a.save);
        Object.assign(S.hubc, { begun: 1, rations: 6, chap: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 } }); for (const x of M) { if (x.id === 'c12') break; S.done[x.id] = true; } S.carry = { q_spuds: 1 }; X.api.campFlag(a.save, 'vargas', true); X.replay(m, rewrite); X.api.campFlag(a.save, 'vargas', false);
        window.__saw = 0; window.__dep = null; window.__n = (a.lastEnd || {}).n | 0; a.menus.clear(); window.__go({ ...m, level: M.find((x) => x.id === 'c08').level, script: [], steps: [], intro: [], radio: {}, kit: undefined, spawn: undefined, spawnAt: undefined, seed: 7, crowds: undefined, def: { env: 'night', tripods: 0, drones: 0, rivals: [] }, aliens: {}, gleaners: 0 }); }, rewrite);
      await W(() => window.__app.mode === 'raid' && window.__app.raid && !window.__app.raid.over && window.__app.raid.player); await E(() => { const R = window.__app.raid; R.done = true; R.extract(false); }); await W(() => window.__app.lastEnd && window.__app.lastEnd.n > window.__n && !window.__app.raid); await p.waitForTimeout(200);
      const t = await turn(), s = await E(() => { const a = window.__app, S = a.save.data; return { carry: S.carry, vargas: a.menus.hubx.api.camp(a.save).flags.vargas, next: (a.menus.hubx.next() || {}).id || null, left: !!S.hubc.replay }; });
      ok(t.to === 'shelter' && s.next === 'c12' && s.carry.q_spuds === 1 && s.vargas === !rewrite && !s.left, (rewrite ? 'c07 rewritten: only that night changes' : 'c07 replayed: nothing decided changes') + ', and c08 is not walked again after it', { to: t.to, ...s });
    }
    ok(!errs.length, 'no page errors', errs.slice(0, 5));
  } catch (e) { ok(false, 'harness: ' + (e.stack || e).toString().slice(0, 700)); await p.screenshot({ path: `${out}/ends_crash.png` }).catch(() => {}); }
  await E(() => { for (const s of ['', '.tmp', '.bak']) localStorage.removeItem('harrow.save.v1.campendstest' + s); }).catch(() => {});
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
