// SAVE SAFETY (src/core/save.js, and its Settings screen in src/ui/menus.js): the write goes through a temp key, one
// earlier generation is kept and is gone back to when the save will not read, and the save travels as text.
// No raid is loaded. Usage: PORT=8140 OUT=/path/to/shots node test/save.js
const { chromium, devices } = require('playwright');
const PORT = process.env.PORT || 8099; const out = process.env.OUT || '/tmp';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: devices['iPhone 15 Pro'].userAgent });
  ctx.setDefaultNavigationTimeout(180000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  const E = (f, a) => p.evaluate(f, a), W = (f, a, t = 120000) => p.waitForFunction(f, a, { timeout: t, polling: 50 });
  const KEY = 'harrow.save.v1.savetest', URL = `http://localhost:${PORT}/index.html?p=savetest`;
  const boot = async () => { await p.goto(URL); await W(() => window.__app && window.__app.mode === 'title' && window.__app.menus.cur); await E(() => { window.__app.gfx.setQuality(0); window.__app.goFullscreen = () => {}; }); };
  const tapEl = async (sel) => { await p.waitForSelector(sel, { timeout: 15000 }); await E((s) => document.querySelector(s).click(), sel); await p.waitForTimeout(60); };
  const keys = () => E((K) => ({ main: localStorage.getItem(K), tmp: localStorage.getItem(K + '.tmp'), bak: localStorage.getItem(K + '.bak') }), KEY);
  try {
  await p.goto(URL); await E((K) => { for (const s of ['', '.tmp', '.bak']) localStorage.removeItem(K + s); }, KEY); await boot();
  ok(await E(() => window.__app.save.restored === '' && window.__app.save.ok), 'nothing stored: a fresh save, and nothing is said about it');

  // ---------------------------------------------------------------- the write
  await E(() => { const S = window.__app.save.data; S.money = 111; S.stash = { food: 4 }; S.carry = { q_x: 1 }; window.__r = window.__app.save.save(); });
  let k = await keys(); ok(await E(() => window.__r === true) && k.main && JSON.parse(k.main).money === 111 && k.tmp === null, 'save(): the save is written and no temp key is left behind');
  await E(() => { window.__app.save.data.money = 222; window.__r = window.__app.save.checkpoint(); }); k = await keys();
  ok(k.bak === k.main && JSON.parse(k.bak).money === 222, 'checkpoint(): the save as it stands becomes the kept generation');
  await E(() => { window.__app.save.data.money = 333; window.__app.save.save(); }); k = await keys();
  ok(JSON.parse(k.main).money === 333 && JSON.parse(k.bak).money === 222, 'an ordinary save after it leaves the kept generation alone');
  // a browser that cannot hold a second copy: the save is still written, straight
  const full = await E((K) => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (key, v) { if (key === K + '.tmp') throw new Error('QuotaExceededError'); return set.call(this, key, v); }; const a = window.__app; a.save.data.money = 444; const r = a.save.save(); Storage.prototype.setItem = set; return { r, main: JSON.parse(localStorage.getItem(K)).money, tmp: localStorage.getItem(K + '.tmp') }; }, KEY);
  ok(full.r === true && full.main === 444 && full.tmp === null, 'no room for the temp copy: the save is written directly, as it always was', full);
  // storage that refuses everything: nothing throws, and the game is told
  const dead = await E(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new Error('denied'); }; const a = window.__app; let threw = false, r; try { r = a.save.save(); } catch (e) { threw = true; } Storage.prototype.setItem = set; const o = { r, threw, ok: a.save.ok }; a.save.save(); return o; });
  ok(dead.r === false && !dead.threw && dead.ok === false && await E(() => window.__app.save.ok), 'storage that refuses: save() returns false and throws nothing', dead);

  // ---------------------------------------------------------------- the read
  await E(() => { const a = window.__app; a.save.data.money = 500; a.save.checkpoint(); a.save.data.money = 600; a.save.save(); });
  await E((K) => localStorage.setItem(K, localStorage.getItem(K).slice(0, 180)), KEY); await p.goto(URL); await W(() => window.__app && window.__app.mode === 'title' && document.querySelector('#saverest'));
  ok(await E(() => window.__app.save.data.money === 500 && /RESTORED FROM A BACKUP/.test(document.querySelector('#saverest').textContent)), 'a save cut short: the kept generation is loaded, and the title says so first'); await p.screenshot({ path: `${out}/save_restored.png` });
  k = await keys(); ok(JSON.parse(k.main).money === 500 && k.tmp === null, 'and it is written back as the save');
  await tapEl('#saverest [data-a=ok]'); await W(() => document.querySelector('.title')); ok(await E(() => window.__app.save.restored === ''), 'the notice is shown once, then the title');
  await boot(); ok(await E(() => !document.querySelector('#saverest') && !!document.querySelector('.title')), 'the next launch says nothing');
  // a write that was verified and then interrupted: the temp key is the newest whole save
  await E((K) => { const d = JSON.parse(localStorage.getItem(K)); d.money = 700; localStorage.setItem(K + '.tmp', JSON.stringify(d)); localStorage.setItem(K, '{"v":1,"mon'); }, KEY); await boot();
  k = await keys(); ok(await E(() => window.__app.save.data.money === 700 && window.__app.save.restored === '') && k.tmp === null && JSON.parse(k.main).money === 700, 'an interrupted write: the whole temp copy is taken, quietly, and tidied away');
  // a half-written temp beside a whole save: the temp is ignored
  await E((K) => localStorage.setItem(K + '.tmp', '{"v":1,"money":9'), KEY); await boot(); k = await keys(); ok(await E(() => window.__app.save.data.money === 700) && k.tmp === null, 'a broken temp copy beside a whole save is ignored and removed');
  // something that parses but is not a save
  await E((K) => { localStorage.setItem(K, '[1,2,3]'); localStorage.setItem(K + '.bak', '"hello"'); }, KEY); await p.goto(URL); await W(() => window.__app && window.__app.mode === 'title' && document.querySelector('#saverest'));
  ok(await E(() => window.__app.save.data.money === 0 && !window.__app.save.data.started && /COULD NOT BE READ/.test(document.querySelector('#saverest').textContent)), 'nothing stored reads as a save: a fresh one, and the title says what happened'); await tapEl('#saverest [data-a=ok]'); await W(() => document.querySelector('.title'));
  // a save whose tables are the wrong shape is mended, not refused
  await E((K) => localStorage.setItem(K, JSON.stringify({ v: 1, money: 42, stash: 'x', done: null, pages: 7, carry: [1], settings: { assist: 1 } })), KEY); await boot();
  const mend = await E(() => { const S = window.__app.save.data; return { money: S.money, stash: S.stash, done: S.done, pages: Array.isArray(S.pages), carry: S.carry, assist: S.settings.assist, equip: !!S.equip, camp: !!S.camp }; });
  ok(mend.money === 42 && JSON.stringify(mend.stash) === '{}' && JSON.stringify(mend.done) === '{}' && mend.pages && JSON.stringify(mend.carry) === '{}' && mend.assist === 2 && mend.equip && mend.camp, 'a save with tables of the wrong shape is mended, and an old setting migrates', mend);

  // ---------------------------------------------------------------- the save as text
  const T = await E(() => { const a = window.__app, S = a.save.data; S.money = 808; S.started = true; S.stash = { food: 3, a9: 20 }; S.done = { c00: true, c01: true }; S.pages = ['P01']; S.camp.flags.boats = 'burn'; S.carry = { food: 2 }; a.save.save(); const t = a.save.exportText(); return { t, check: a.save.checkText(t) }; });
  ok(/^HARROW1\.[A-Za-z0-9+/=]+\.[0-9a-f]{8}$/.test(T.t) && T.check === '', 'export: one line of text that the game would take back', T.t.length);
  const bad = await E((t) => { const s = window.__app.save, before = JSON.stringify(s.data), r = {}; r.empty = s.importText(''); r.words = s.importText('hello there'); r.cut = s.importText(t.slice(0, t.length - 30)); const i = 40, c = t[i] === 'A' ? 'B' : 'A'; r.changed = s.importText(t.slice(0, i) + c + t.slice(i + 1));
    const enc = (o) => { const b = btoa(JSON.stringify(o)); let h = 0x811c9dc5; for (let j = 0; j < b.length; j++) { h ^= b.charCodeAt(j); h = Math.imul(h, 0x01000193); } return 'HARROW1.' + b + '.' + (h >>> 0).toString(16).padStart(8, '0'); };
    r.notSave = s.importText(enc([1, 2, 3])); r.notSave2 = s.importText(enc({ hello: 1 })); r.huge = s.importText('HARROW1.' + 'A'.repeat(4000001) + '.00000000'); r.same = JSON.stringify(s.data) === before; return r; }, T.t);
  ok(bad.empty && bad.words && bad.cut && bad.changed && bad.notSave && bad.notSave2 && bad.huge && bad.same, 'import refuses: nothing, words, a cut text, a changed character, a thing that is not a save, a text too long. The save is untouched', bad);
  const rt = await E((t) => { const a = window.__app, s = a.save; s.reset(); s.data.money = 5; s.save(); const why = s.importText('  ' + t.slice(0, 60) + '\n' + t.slice(60) + ' \n'); const S = s.data; return { why, money: S.money, started: S.started, stash: S.stash, done: S.done, pages: S.pages, boats: S.camp.flags.boats, carry: S.carry, stored: JSON.parse(localStorage.getItem('harrow.save.v1.savetest')).money, bak: JSON.parse(localStorage.getItem('harrow.save.v1.savetest.bak')).money }; }, T.t);
  ok(rt.why === '' && rt.money === 808 && rt.started && rt.stash.a9 === 20 && rt.done.c01 && rt.pages[0] === 'P01' && rt.boats === 'burn' && rt.carry.food === 2 && rt.stored === 808, 'import: the round trip brings back the campaign, the stash, the pages and what was carried (whitespace and line breaks in the paste are forgiven)', rt);
  ok(rt.bak === 5, 'and the save it replaced is kept as the one backup');
  // a save from before the version field, before aim assist had strengths, with a flat page list: it is taken and migrated
  const old = await E(() => { const s = window.__app.save, o = { started: true, stash: { food: 9 }, done: { m0: true }, money: 61, settings: { assist: 1, sens: 1.3 }, pages: [0, 1], stats: { raids: 4 } }; const b = btoa(JSON.stringify(o)); let h = 0x811c9dc5; for (let j = 0; j < b.length; j++) { h ^= b.charCodeAt(j); h = Math.imul(h, 0x01000193); } const why = s.importText('HARROW1.' + b + '.' + (h >>> 0).toString(16).padStart(8, '0')); const S = s.data; return { why, money: S.money, food: S.stash.food, assist: S.settings.assist, sv: S.settings.sv, sens: S.settings.sens, raids: S.stats.raids, kills: typeof S.stats.deaths, camp: !!S.camp && typeof S.camp.flags === 'object', carry: JSON.stringify(S.carry), equip: S.equip.w1, pages: Array.isArray(S.pages) }; });
  ok(old.why === '' && old.money === 61 && old.food === 9 && old.assist === 2 && old.sv === 2 && old.sens === 1.3 && old.raids === 4 && old.kills === 'number' && old.camp && old.carry === '{}' && old.equip === null && old.pages, 'an old-format save is taken and migrated: its tables filled out, its settings brought up to date', old);

  // ---------------------------------------------------------------- Settings
  await E((t) => { window.__app.save.importText(t); window.__app.menus.hubx.imported(); window.__app.toTitle(); }, T.t); await W(() => document.querySelector('.title'));
  await tapEl('.title [data-a=set]'); await p.waitForSelector('[data-a=exp]'); ok(await E(() => !!document.querySelector('[data-a=imp]')), 'Settings on the title: EXPORT and IMPORT'); await p.screenshot({ path: `${out}/save_settings.png` });
  await tapEl('[data-a=exp]'); await p.waitForSelector('#savetx #sv-t'); ok(await E((t) => document.querySelector('#sv-t').value === t && document.querySelector('#sv-t').readOnly && /KB/.test(document.querySelector('#sv-m').textContent), T.t), 'EXPORT shows the save as text, read-only, with its size'); await p.screenshot({ path: `${out}/save_export.png` });
  await tapEl('#savetx [data-a=cp]'); await p.waitForTimeout(200); ok(await E(() => /Copied|by hand/.test(document.querySelector('#sv-m').textContent)), 'COPY answers either way', await E(() => document.querySelector('#sv-m').textContent));
  await tapEl('#savetx [data-a=n]'); await tapEl('[data-a=imp]'); await p.waitForSelector('#savetx [data-a=go]');
  await E(() => { document.querySelector('#sv-t').value = 'HARROW1.notasave.00000000'; }); await tapEl('#savetx [data-a=go]'); ok(await E(() => /damaged|not a HARROW save/.test(document.querySelector('#sv-m').textContent) && !!document.querySelector('#savetx')), 'IMPORT of a bad text: the reason, and nothing changes', await E(() => document.querySelector('#sv-m').textContent)); await p.screenshot({ path: `${out}/save_import_bad.png` });
  const T2 = await E(() => { const s = window.__app.save, keep = JSON.stringify(s.data); s.data.money = 909; s.data.settings.assist = 3; const t = s.exportText(); s.adopt(JSON.parse(keep)); s.save(); return t; });
  await E((t) => { document.querySelector('#sv-t').value = t; }, T2); await tapEl('#savetx [data-a=go]'); await p.waitForSelector('.dlg [data-a=y]'); ok(await E(() => /Replace the save/.test(document.querySelector('.dlg .line').textContent) && window.__app.save.data.money === 808), 'IMPORT of a good text asks first');
  await tapEl('.dlg [data-a=y]'); await W(() => document.querySelector('.title') && window.__app.mode === 'title'); const fin = await E(() => ({ money: window.__app.save.data.money, assist: window.__app.save.data.settings.assist, cont: !!document.querySelector('.title [data-a=cont]'), stored: JSON.parse(localStorage.getItem('harrow.save.v1.savetest')).money }));
  ok(fin.money === 909 && fin.assist === 3 && fin.cont && fin.stored === 909, 'confirmed: the pasted save is the save, written through, and the title shows its campaign', fin);
  // not offered with a raid in hand
  ok(await E(() => { const a = window.__app, m = a.mode; a.mode = 'paused'; a.menus.settings(() => {}); const has = !!document.querySelector('[data-a=imp]') || !!document.querySelector('[data-a=exp]'); a.mode = m; a.menus.title(); return !has; }), 'Settings opened from a paused raid does not offer to replace the save');
  ok(!errs.length, 'no page errors', errs.slice(0, 5));
  } catch (e) { ok(false, 'harness: ' + (e.stack || e).toString().slice(0, 700)); }
  await p.goto(URL).catch(() => {}); await E((K) => { for (const s of ['', '.tmp', '.bak']) localStorage.removeItem(K + s); }, KEY).catch(() => {});
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
