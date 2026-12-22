// The newer corners of the HUD, kept out of hud.js: the small body by the health bar, the wounds panel, what the ammo
// readout says, the call wheel, the paper map and the card shown while a Raid runner waits to wake inside the walls.
// hud.js owns the elements and calls in; nothing here runs per frame except `vitals`, which only touches the page on a change.
import { ITEMS } from '../game/data.js';
import { bagCount } from '../game/inv.js';
import { woundList, woundLine, WD } from '../game/wounds.js';
import { WHEEL, say } from '../game/social.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// ---- the body: head, torso, two arms, two legs. Grey is sound, amber is hit, red is broken or bleeding hard.
const PART = { head: '<circle cx="12" cy="5" r="4"/>', torso: '<rect x="7" y="10" width="10" height="14" rx="2"/>', arm: '<rect x="2" y="10" width="4" height="13" rx="2"/><rect x="18" y="10" width="4" height="13" rx="2"/>', leg: '<rect x="7" y="25" width="4.4" height="14" rx="2"/><rect x="12.6" y="25" width="4.4" height="14" rx="2"/>' };
// (the figure is 24 px wide: it sits in a 44 px box that takes the tap, raised clear of the bars and of the corner a thumb steers from)
export const BODY_HTML = `<div id="hbtap" data-act="wounds" aria-label="Wounds"><svg id="hbody" viewBox="0 0 24 40" width="24" height="40">${Object.keys(PART).map((k) => `<g data-z="${k}">${PART[k]}</g>`).join('')}</svg></div>`;
const zoneState = (p) => { const w = p.wd, h = w.hit, s = (v, bad) => (bad ? 2 : v >= 20 ? 1 : 0); return '' + s(h.head, w.conc > 0) + s(h.torso, w.heavy) + s(h.arm, w.arm) + s(h.leg, w.leg); };
const paint = (svg, st) => { const g = svg.querySelectorAll('g'); for (let i = 0; i < g.length; i++) g[i].setAttribute('class', st[i] === '2' ? 'bad' : st[i] === '1' ? 'hit' : ''); };
// once a frame from hud.update: the status line, the body, the weight word. Strings are only built when something changed.
export function vitals(hud, raid, p) {
  const w = p.wd, enc = p.enc, k = (w.heavy ? 1 : 0) + (p.bleed > 0 ? 2 : 0) + (w.leg ? 4 : 0) + (w.arm ? 8 : 0) + (w.conc > 0 ? 16 : 0) + (w.pk > 0 ? 32 : 0) + (w.pain >= WD.painBad ? 64 : 0) + (w.water < WD.dry ? 128 : 0) + (p.stimT > 0 ? 256 : 0) + (enc ? enc.w * 1000 : 0) + (w.hit.head >= 20 ? 1e6 : 0) + (w.hit.torso >= 20 ? 2e6 : 0) + (w.hit.arm >= 20 ? 4e6 : 0) + (w.hit.leg >= 20 ? 8e6 : 0);
  // (the panel's own figures — health, water, the painkillers' seconds, the load — move without any of the above changing: while it is open they are part of the key)
  const wo = hud.panel && hud.panel.kind === 'wounds', k2 = wo ? Math.ceil(p.hp) + Math.round(w.water) * 1e3 + Math.ceil(Math.max(0, w.pk)) * 1e5 + Math.round(p.weight * 10) * 1e8 : -1;
  if (k === hud._vk && k2 === hud._vk2) return; const same = k === hud._vk; hud._vk = k; hud._vk2 = k2;
  if (!same) { const wl = woundLine(p).split(' · ').filter(Boolean), n = wl.length - 2; // the worst two wounds by name, the rest as a count: the line must not grow down over the bars
    const st = [wl.slice(0, 2).join(' · ') + (n > 0 ? ' +' + n : ''), p.stimT > 0 ? 'ADRENAL' : '', raid.loadout.hungry ? 'HUNGRY' : '', enc && enc.n ? enc.n : ''].filter(Boolean).join(' · '); hud.$.status.textContent = st; paint(hud.$.body, zoneState(p)); }
  if (wo) renderWounds(hud, same);
}
// ---- the ammo readout. No number unless the player asked for one in settings (or is being taught): a word after a check.
export function ammoHtml(hud, p, w) {
  const exact = hud.raid.tutorial || hud.app.save.data.settings.ammoExact, am = p.round(w), res = bagCount(p.bag, am), tag = am !== w.def.ammo ? `<em>${esc(ITEMS[am].n.replace(/^\S+\s/, '').toUpperCase())}</em>` : '';
  if (exact) return `${tag}${w.mag}<small> / ${res}</small>`;
  const seen = p.magSeen && p.magSeen.w === w ? p.magSeen.word : ''; return `${tag}<span class="mw${seen ? ' on' : ''}">${seen || (hud.app.input.padActive ? 'HOLD X · CHECK' : hud.app.input.touch ? 'CHECK' : 'B · CHECK')}</span><small> / ${res}</small>`;
}
// ---- panels (all through hud.closePanels: the world does not pause)
function open(hud, kind) { hud.closePanels(); const el = document.createElement('div'); el.className = 'panel glass ' + kind; hud.ui.appendChild(el); hud.panel = { el, kind }; hud.raid.uiOpen = true; const I = hud.app.input; I.move.x = I.move.y = 0; I.held = {}; return el; }
const closer = (hud, el) => { const b = el.querySelector('#cl'); if (b) b.onclick = () => { hud.app.audio.play('ui_back'); hud.closePanels(); }; };
function renderWounds(hud, soft) {
  const el = hud.panel.el, p = hud.raid.player, L = woundList(p), w = p.wd, enc = p.enc || { n: '' }, sig = L.map((o) => o.k + o.bad + (o.use || '')).join();
  const stat = `<span>HEALTH <b>${Math.ceil(p.hp)}/${p.maxHp}</b></span><span>WATER <b>${Math.round(w.water)}%</b></span><span>PAIN <b>${w.pk > 0 ? 'held off ' + Math.ceil(w.pk) + 's' : w.pain >= WD.painBad ? 'bad' : w.pain > 15 ? 'some' : 'none'}</b></span><span>LOAD <b>${p.weight.toFixed(1)} kg${enc.n ? ' · ' + enc.n : ''}</b></span>`;
  // only the figures moved: write them in place. Rebuilding the rows every second would take the button from under a thumb.
  if (soft && hud.panel.sig === sig) { el.querySelector('.wstat').innerHTML = stat; const h = el.querySelector('[data-k=hp] .n span'), o = L.find((x) => x.k === 'hp'); if (h && o) h.textContent = o.d; return; } hud.panel.sig = sig;
  const rows = L.map((o, i) => `<button class="it wd b${o.bad}${o.use ? '' : ' lock'}" data-i="${i}" data-k="${o.k}"><i class="cat med"></i><span class="n"><b>${esc(o.n)}</b><span>${esc(o.d)}${o.fix.length && !o.use ? ' You carry nothing for it: ' + o.fix.map((f) => ITEMS[f].n.toLowerCase()).join(' or ') + '.' : ''}</span></span>${o.use ? `<span class="a">${esc(ITEMS[o.use].n.toUpperCase())}</span>` : ''}</button>`).join('');
  el.innerHTML = `<div class="p-head"><h2>WOUNDS</h2><span class="sub">Treating takes time, stops if you are hit, and is heard</span><button class="x" id="cl">CLOSE</button></div>
    <div class="cols"><div class="col wfig"><svg viewBox="0 0 24 40" width="96" height="160">${Object.keys(PART).map((k) => `<g>${PART[k]}</g>`).join('')}</svg><div class="wstat">${stat}</div></div>
    <div class="col"><h3><span>WHAT IS WRONG</span><span>${L.length || 'NOTHING'}</span></h3><div class="list">${rows || '<div class="empty">Nothing. Keep it that way.</div>'}</div></div></div>`;
  paint(el.querySelector('svg'), zoneState(p)); closer(hud, el);
  el.querySelectorAll('.wd').forEach((b) => { b.onclick = () => { const o = L[+b.dataset.i]; if (!o || !o.use) { hud.app.audio.play('ui_error'); return; } hud.closePanels(); p.useItem(o.use); }; });
}
export function openWounds(hud) { if (hud.panel && hud.panel.kind === 'wounds') { hud.closePanels(); return; } open(hud, 'wounds'); renderWounds(hud); }
// the call wheel: six things to say without a microphone
export function openWheel(hud) {
  const raid = hud.raid; if (hud.panel && hud.panel.kind === 'wheel') { hud.closePanels(); return; } if (!raid.ow && !(raid.coop && raid.coop.partners.size)) { hud.toast('Nobody to call to'); return; }
  const el = open(hud, 'wheel'); el.innerHTML = `<div class="whl">${WHEEL.map((w, i) => `<button class="x" data-k="${w.k}" style="--a:${i * 60}deg"><b>${w.n}</b><small>${w.s === 'quiet' ? 'a sign · silent' : 'shouted · heard'}</small></button>`).join('')}<button class="x hub" id="cl">CLOSE</button></div>`;
  closer(hud, el); el.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { hud.closePanels(); say(raid, b.dataset.k); }; });
}
// the paper map: streets, blocks, the hatches somebody pencilled on. North is up. It does not know where you are.
export function openMap(hud) {
  const raid = hud.raid, W = raid.world; if (hud.panel && hud.panel.kind === 'map') { hud.closePanels(); return; } if (!bagCount(raid.player.bag, 'map')) { hud.toast('You carry no map. Lockers and bodies sometimes have one.'); return; }
  const el = open(hud, 'map'); el.innerHTML = `<div class="p-head"><h2>${esc((raid.def.name || 'DISTRICT').toUpperCase())}</h2><span class="sub">Survey sheet · north is up · it does not show where you are</span><button class="x" id="cl">CLOSE</button></div><div class="mapwrap"><canvas width="720" height="720"></canvas></div>`; closer(hud, el);
  const c = el.querySelector('canvas').getContext('2d'), S = 720, H = W.half, k = S / (2 * H), X = (x) => S / 2 - x * k, Y = (z) => S / 2 - z * k; // (+z north = up, +x west = left: as the compass has it)
  c.fillStyle = '#cfc6ad'; c.fillRect(0, 0, S, S); c.fillStyle = 'rgba(90,80,60,.07)'; for (let i = 0; i < 40; i++) c.fillRect((i * 97) % S, (i * 211) % S, 60 + (i * 37) % 120, 1); // (paper, and the folds)
  c.strokeStyle = 'rgba(60,50,40,.25)'; c.lineWidth = 1; c.strokeRect(S / 3, 0, S / 3, S); c.strokeRect(0, S / 3, S, S / 3);
  const rw = Math.max(3, (W.roadW || 8) * k); c.fillStyle = '#efe9d8'; for (const x of W.xs || []) c.fillRect(X(x) - rw / 2, 0, rw, S); for (const z of W.zs || []) c.fillRect(0, Y(z) - rw / 2, S, rw);
  c.fillStyle = '#6b6252'; for (const B of W.buildings) { if (B.razed) continue; c.save(); c.translate(X(B.x), Y(B.z)); c.rotate(Math.atan2(B.s || 0, B.c === undefined ? 1 : B.c)); c.fillRect(-B.hx * k, -B.hz * k, B.hx * 2 * k, B.hz * 2 * k); c.restore(); }
  // (the sheet is drawn at 720 and shown at whatever the screen allows — about 410 on a phone — so names are sized to come out at 11 px or more there, clear of their mark, on a halo of paper)
  const dw = el.querySelector('canvas').getBoundingClientRect().width || S, fp = Math.max(13, Math.min(26, Math.ceil(11.5 * S / dw))); c.font = `600 ${fp}px Georgia, serif`; c.textAlign = 'center'; c.lineJoin = 'round';
  for (const h of W.hqs || []) { if (!h) continue; const hx = h.x !== undefined ? h.x : h.spawn && h.spawn.x, hz = h.z !== undefined ? h.z : h.spawn && h.spawn.z; if (typeof hx !== 'number') continue; c.strokeStyle = '#3d3a32'; c.lineWidth = 2; c.strokeRect(X(hx) - 12, Y(hz) - 12, 24, 24); }
  for (const e of W.extracts) { const x = X(e.x), y = Y(e.z); const rr = Math.max(9, Math.round(fp * 0.6)), q = rr * 0.66; /* (the ring grows with the lettering: 9 on a desk, 16 on a phone) */ c.strokeStyle = '#8c2f22'; c.lineWidth = rr > 12 ? 3.5 : 2.5; c.beginPath(); c.arc(x, y, rr, 0, 6.3); c.moveTo(x - q, y - q); c.lineTo(x + q, y + q); c.moveTo(x + q, y - q); c.lineTo(x - q, y + q); c.stroke(); const nm = e.name || 'Hatch', hw = c.measureText(nm).width / 2 + 6, lx = Math.max(hw, Math.min(S - hw, x)), ly = y < fp + rr + 13 ? y + rr + 5 + fp : y - rr - 7; c.strokeStyle = '#cfc6ad'; c.lineWidth = 5; c.strokeText(nm, lx, ly); c.fillStyle = '#8c2f22'; c.fillText(nm, lx, ly); }
  c.fillStyle = '#3d3a32'; c.font = '700 18px Georgia, serif'; c.fillText('N', S - 26, 30); c.beginPath(); c.moveTo(S - 26, 36); c.lineTo(S - 32, 52); c.lineTo(S - 20, 52); c.fill();
}
// while a Raid runner waits to wake inside the walls: what happened, in a few lines (the full report is on the screen after the raid)
export function deathCard(hud, rep) {
  if (hud.dcEl) { hud.dcEl.remove(); hud.dcEl = null; } if (!rep) return;
  const el = hud.dcEl = document.createElement('div'); el.className = 'dcard'; el.innerHTML = rep.rows.map((x) => `<div class="dr${x[0] === 'NEXT TIME' ? ' tip' : ''}"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join(''); hud.el.appendChild(el);
}
// keys that input.js does not know: B check the magazine, J wounds, N map, Z call wheel (H as before)
export function bindKeys(app) {
  const map = { KeyB: 'magcheck', KeyJ: 'wounds', KeyN: 'map', KeyZ: 'hail' };
  window.addEventListener('keydown', (e) => { const a = map[e.code]; if (!a || e.repeat || app.mode !== 'raid' || !app.raid || !app.input.enabled) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; if (a === 'magcheck') app.input._press(a); else app.input.pressed[a] = true; }); // (not while the input is locked: a talk, a death, the end of a raid)
}
