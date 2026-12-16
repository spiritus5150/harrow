// No black flicker: the canvas is only ever resized straight before a frame is drawn, never after one.
// node flicker.js (serve game/public on PORT)
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8099; let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 300) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 852, height: 480 } }); const errs = []; p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await p.goto(`http://localhost:${PORT}/index.html?p=flk${Date.now() % 100000}`); await p.waitForFunction(() => window.__app && window.__app.mode === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { const a = window.__app; a.save.reset(); const S = a.save.data; S.started = true; a.deploy(window.__dbg.MISSIONS[1]); });
  await p.waitForFunction(() => window.__app.mode === 'raid', null, { timeout: 300000 }); await p.waitForTimeout(1500);
  // record the order of canvas resizes and draws
  const r = await p.evaluate(async () => { const g = window.__app.gfx, log = []; const rs = g.renderer.setSize.bind(g.renderer), cr = g.composer.render.bind(g.composer);
    g.renderer.setSize = (...a) => { log.push('size'); return rs(...a); }; g.composer.render = (...a) => { log.push('draw'); return cr(...a); };
    const c = g.renderer.domElement, w0 = c.width; g.scale = 0.7; g.resize(); const wNow = c.width; window.dispatchEvent(new Event('resize'));
    g.autoScale = true; g.frameMs = 40; g.adaptT = 99; // and the adaptive drop on the next frame
    await new Promise((res) => { let n = 0; const f = () => (++n > 6 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    return { w0, wNow, w1: c.width, log: log.join(' ') }; });
  ok(r.wNow === r.w0, 'asking for a resize between frames leaves the picture alone', r);
  ok(r.w1 < r.w0, 'the new size is applied on a later frame', [r.w0, r.w1]);
  ok((r.log.match(/draw size/g) || []).length >= 1 && /^(?:(?:size )*draw ?)+$/.test(r.log), 'both resizes (the asked one and the adaptive one) were held for the top of a frame', r.log);
  ok(!/draw size$/.test(r.log), 'no frame ends on a wiped canvas', r.log);
  console.log('errors:', errs.length ? errs : 'none'); console.log(fails || errs.length ? 'FAILED' : 'ALL PASS'); await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
