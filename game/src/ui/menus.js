import { ITEMS, RECIPES, UPGRADES, TRADER_STOCK, WEAPONS } from '../game/data.js';
import { MISSIONS, CHAPTERS, LEVELS, PAGES, SPEAKERS, TITLE, TAGLINE } from '../game/story.js';
import { stashAdd, stashTake, canAfford, pay } from '../game/inv.js';
import { itemRow } from './hud.js';
import { RESIDENTS, residents, nextResident, perks, SIDE, rep, repWord, dailyMission, dailyDone } from '../game/people.js';
import { LocalApi, Progress, UNLOCKS, FEATS, MAX_RANK } from '../game/roam.js';
import { Home, DEFS, DEF_KEYS, siegeTitle } from '../game/home.js';
import { OPEN_MAPS, MAP0, DISTRICTS, ptDay } from '../game/opendata.js';
import { PAD_HELP } from '../core/gamepad.js';

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const costStr = (cost, stash) => Object.keys(cost).map((k) => `<span class="${(stash[k] || 0) < cost[k] ? 'no' : ''}">${cost[k]} ${esc(ITEMS[k].n)}</span>`).join(' · ');

export class Menus {
  constructor(app) { this.app = app; this.ui = document.getElementById('ui'); this.cur = null; this.tab = 'missions'; this.sel = null; }
  get S() { return this.app.save.data; }
  clear() { if (this.cur) { this.cur.remove(); this.cur = null; } }
  mount(cls, html) { this.clear(); const el = document.createElement('div'); el.className = cls; el.innerHTML = html; this.ui.appendChild(el); this.cur = el; return el; }
  click(el, sel, fn, sfx = 'ui_click') { el.querySelectorAll(sel).forEach((b, i) => { b.onclick = (e) => { this.app.audio.unlock(); this.app.audio.play(sfx, { vol: 0.7 }); fn(b, i, e); }; }); }

  // ------------------------------------------------------------ title
  title() {
    const S = this.S; const el = this.mount('title', `<h1>${TITLE}</h1><div class="tag">${esc(TAGLINE)}</div><div class="menu">
      ${S.started ? '<button class="x pri" data-a="cont">CONTINUE</button>' : ''}<button class="x ${S.started ? '' : 'pri'}" data-a="new">${S.started ? 'NEW GAME' : 'BEGIN'}</button><button class="x" data-a="ow">HQ DEFENSE</button>${this.app.api && this.app.api.ok ? '<button class="x" data-a="open">RAID</button>' : ''}<button class="x" data-a="set">SETTINGS</button><button class="x" data-a="cred">CREDITS</button></div><div class="ver">Best in landscape, with headphones</div>`);
    this.click(el, '[data-a]', (b) => { const a = b.dataset.a; this.app.goFullscreen();
      if (a === 'cont') this.app.toHub(); else if (a === 'new') { if (S.started) this.confirm('Start over? The Burrow, your stash and all progress will be lost.', () => { this.app.save.reset(); this.app.newGame(); }, () => this.title()); else this.app.newGame(); }
      else if (a === 'ow') this.roam(); else if (a === 'open') this.app.toLobby(); else if (a === 'set') this.settings(() => this.title()); else this.credits(); });
  }
  confirm(text, yes, no) { const el = this.mount('panel glass', `<div class="dlg"><p class="line">${esc(text)}</p><div class="foot"><button class="x" data-a="n">CANCEL</button><button class="x pri" data-a="y">CONFIRM</button></div></div>`); this.click(el, '[data-a]', (b) => (b.dataset.a === 'y' ? yes() : no())); }
  // ------------------------------------------------------------ free roam: rank, maps, unlocks, feats
  roam(sel) {
    const app = this.app, S = this.S; new LocalApi(app.save, () => 'me'); const P = new Progress(app.save), H = new Home(app.save), news = H.settle(P), HS = H.state(), holds = P.d.stats.siege | 0, B = P.bar(), d = P.d, streak = P.streakNow();
    const newsTxt = news.map((e) => (e.held ? `The walls held: +${e.xp} XP and supplies in your stash.` : `The compound fell: the defences are in ruins and ${e.lost} things are gone from your stash.`)).join(' ');
    if (!OPEN_MAPS[sel] || !P.mapOpen(sel)) sel = OPEN_MAPS[S.roamMap] && P.mapOpen(S.roamMap) ? S.roamMap : MAP0;
    const maps = Object.keys(OPEN_MAPS).map((k) => { const M = OPEN_MAPS[k], open = P.mapOpen(k); return `<button class="lob-map${k === sel ? ' on' : ''}${open ? '' : ' lock'}" data-map="${k}"><b>${esc(M.n)}</b><span>${esc(M.sub)}</span><span>${open ? (M.xp > 1 ? '+' + Math.round((M.xp - 1) * 100) + '% XP · ' : '') + Object.keys(d.maps).filter((q) => DISTRICTS[q]).length + ' of 3 districts walked' : 'Opens at rank ' + M.rank}</span></button>`; }).join('');
    const unl = UNLOCKS.map((u) => `<div class="rm-row${B.rank >= u[0] ? ' done' : ''}"><span class="k">${u[0]}</span><span class="n">${esc(u[1])}</span></div>`).join('');
    const feats = FEATS.map((f) => { const have = Math.min(f.need, Math.floor(d.stats[f.stat] || 0)), done = !!d.feats[f.id]; return `<div class="rm-row${done ? ' done' : ''}"><span class="k">${done ? '✓' : ''}</span><span class="n"><b>${esc(f.n)}</b> — ${esc(f.d)}${done ? '' : f.need > 1 ? ' (' + have + '/' + f.need + ')' : ''}</span><span class="v">+${f.xp} XP</span></div>`; }).join('');
    const el = this.mount('panel glass lobby rm', `<div class="p-head"><h2>HQ DEFENSE</h2><span class="sub"></span><button class="x pri" data-a="go">DEPLOY · ${esc(OPEN_MAPS[sel].n)}</button><button class="x" data-a="back">BACK</button></div>
      <div class="cols" style="margin-top:12px"><div class="col">
        <div class="brief"><h4>Rank ${B.rank} · ${esc(B.title)}</h4><div class="rm-bar"><i style="width:${B.max ? 100 : Math.round(B.into / B.span * 100)}%"></i></div>
          <div class="meta">${B.max ? 'Top rank · ' + B.xp + ' XP' : B.into + ' / ' + B.span + ' XP to rank ' + (B.rank + 1)}${B.next ? ' · rank ' + B.next[0] + ' brings: ' + esc(B.next[1]) : ''}</div>
          <div class="meta">${streak > 1 ? streak + ' days running: +' + Math.round((P.streakMul(streak) - 1) * 100) + '% XP today. ' : ''}${d.lastDay === ptDay() ? 'Today\'s haul is banked.' : 'Bank a haul today to ' + (streak ? 'keep your streak.' : 'start a streak (up to +25% XP).')}</div></div>
        <div class="brief"><h4>Home defence${holds ? ' · ' + esc(siegeTitle(holds)) + ' ★' + HS.streak : ''}</h4><div class="meta">${esc(H.when())}</div>
          <div class="rm-def">${DEF_KEYS.map((k) => `<span><b>${esc(DEFS[k].n)}</b> ${HS.lv[k]}/3</span>`).join('')}</div>
          <div class="meta">${esc(H.forecast(HS))}</div>${newsTxt ? `<div class="meta" style="color:var(--amber)">${esc(newsTxt)}</div>` : ''}
          <div class="meta">Give materials at the flag inside your compound; crew ledgers merge whenever you share an outing. Rebar comes from Ashgrove, cut timber from Hollow Pines, quarry steel from Kestrel Ridge.</div></div>
        <div class="brief"><h4>Where</h4><div class="lob-maps">${maps}</div><div class="meta">No clock, no sweep. Up to four: open a co-op room from the title screen first and your crew gets a JOIN button. Stash, upgrades and rank are your own.</div></div>
        <div class="brief"><h4>Callsign</h4><div class="room-row"><input class="room-in" id="rm-name" type="text" maxlength="16" placeholder="Runner" autocomplete="off" spellcheck="false"></div></div>
      </div><div class="col"><h3><span>RANKS</span><span>${B.rank}/${MAX_RANK}</span></h3><div class="list rm-list">${unl}</div>
        <h3 style="margin-top:12px"><span>FEATS</span><span>${FEATS.filter((f) => d.feats[f.id]).length}/${FEATS.length}</span></h3><div class="list rm-list">${feats}</div></div></div>`);
    const inp = el.querySelector('#rm-name'); inp.value = S.open.name || ''; inp.onkeydown = (e) => e.stopPropagation(); inp.onkeyup = (e) => e.stopPropagation(); inp.oninput = () => { S.open.name = inp.value.replace(/[^\w '-]/g, '').slice(0, 16); app.save.save(); };
    this.click(el, '[data-map]', (b) => { const k = b.dataset.map; if (!P.mapOpen(k)) { app.audio.play('ui_error'); return; } S.roamMap = k; app.save.save(); this.roam(k); });
    this.click(el, '[data-a="back"]', () => this.title(), 'ui_back'); this.click(el, '[data-a="go"]', () => app.deployRoam({ map: sel }), 'ui_confirm');
  }
  credits() { const el = this.mount('panel glass', `<div class="p-head"><h2>CREDITS</h2><span class="sub"></span><button class="x">BACK</button></div><div class="list" style="margin-top:12px"><div class="brief" id="cr">Loading…</div></div>`); this.click(el, '.x', () => this.title(), 'ui_back'); fetch('credits.txt').then((r) => r.text()).then((t) => { const c = el.querySelector('#cr'); if (c) c.textContent = t; }).catch(() => {}); }

  // story cards: array of strings, tap to advance
  cards(list, done) {
    let i = 0; const el = this.mount('card', '<p></p><div class="skip">TAP TO CONTINUE</div>'); const p = el.querySelector('p');
    const show = () => { p.classList.remove('on'); setTimeout(() => { p.textContent = list[i]; p.classList.add('on'); }, i ? 700 : 100); };
    show(); let lock = 0;
    el.onclick = () => { const now = performance.now(); if (now - lock < 800) return; lock = now; this.app.audio.unlock(); this.app.audio.play('ui_type', { vol: 0.5 }); i++; if (i >= list.length) { el.onclick = null; done(); } else show(); };
  }
  dialog(lines, done) {
    if (!lines || !lines.length) return done();
    const el = this.mount('panel hub', `<div class="dlg">${lines.map(([w, t]) => { const sp = SPEAKERS[w] || SPEAKERS.sys; return `<div><div class="who" style="color:${sp.c}">${sp.n}${sp.role ? ' · ' + esc(sp.role) : ''}</div><p class="line">${esc(t)}</p></div>`; }).join('')}<div class="foot"><button class="x pri">CONTINUE</button></div></div>`);
    this.click(el, '.x', done);
  }

  // ------------------------------------------------------------ hub
  unlocked(i) { const D = this.S.done; return i === 0 || !!D[MISSIONS[i - 1].id] || MISSIONS.slice(i).some((m) => D[m.id]); }
  chapterReached() { let c = 0; MISSIONS.forEach((m, i) => { if (this.unlocked(i)) c = Math.max(c, m.chapter); }); return c; }
  hub(tab) {
    if (tab) this.tab = tab; const S = this.S; const need = Math.max(0, 3 - S.upgrades.garden - perks(S).foodLess);
    const tabs = [['missions', 'THE SURFACE'], ['kit', 'KIT'], ['bench', 'WORKBENCH'], ['trade', 'QUARTERMASTER'], ['burrow', 'THE BURROW'], ['journal', 'JOURNAL']];
    const el = this.mount('panel hub', `<div class="p-head"><h2>THE BURROW</h2><span class="sub">Day ${S.day} · Marlow Line</span><div class="res"><span>RATIONS <b>${S.money}</b></span><span class="${(S.stash.food || 0) < need ? 'bad' : ''}">FOOD <b>${S.stash.food || 0}</b></span><span class="${(S.stash.water || 0) < 1 ? 'bad' : ''}">WATER <b>${S.stash.water || 0}</b></span></div><button class="x" data-a="menu">MENU</button></div>
      <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === this.tab ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}</div><div class="cols" id="body"></div>`);
    this.click(el, '.tab', (b) => this.hub(b.dataset.t), 'ui_tab'); this.click(el, '[data-a=menu]', () => this.pauseHub());
    const body = el.querySelector('#body'); this['_' + this.tab](body);
  }
  pauseHub() { const el = this.mount('panel glass', '<div class="dlg"><button class="x pri" data-a="back">BACK TO THE BURROW</button><button class="x" data-a="set">SETTINGS</button><button class="x" data-a="title">TITLE SCREEN</button></div>'); this.click(el, '[data-a]', (b) => { const a = b.dataset.a; if (a === 'back') this.hub(); else if (a === 'set') this.settings(() => this.hub()); else this.app.toTitle(); }); }

  _missions(body) {
    const S = this.S; let html = '<div class="col"><div class="list">'; let lastCh = -1; let firstOpen = null;
    // extra work: today's contract, and what the people you brought down are asking for
    const extra = []; const daily = dailyMission(S); if (daily) extra.push(daily); const here = new Set(residents(S).map((r) => r.id)); for (const m of SIDE) if (here.has(m.side)) extra.push(m);
    const xDone = (m) => (m.daily ? dailyDone(S, m) : !!S.done[m.id]);
    if (daily) { html += `<div class="chap">TODAY'S CONTRACT<span>One job a day off the open band. New at midnight UTC.</span></div><button class="mission" data-x="${daily.id}"><small>${esc(LEVELS[daily.level].name)} · ${esc(daily.name.replace('Contract — ', ''))}</small><b>Contract</b>${xDone(daily) ? '<span class="ok">DONE</span>' : ''}</button>`; }
    if (extra.length > (daily ? 1 : 0)) { html += '<div class="chap">REQUESTS<span>Favours for the people you brought down.</span></div>'; for (const m of extra) if (!m.daily) html += `<button class="mission" data-x="${m.id}"><small>${esc(LEVELS[m.level].name)} · ${esc((RESIDENTS.find((r) => r.id === m.side) || {}).n || '')}</small><b>${esc(m.name)}</b>${xDone(m) ? '<span class="ok">DONE</span>' : ''}</button>`; }
    if (this.selX && !extra.find((m) => m.id === this.selX)) this.selX = null;
    MISSIONS.forEach((m, i) => { if (m.chapter !== lastCh) { lastCh = m.chapter; const c = CHAPTERS[m.chapter]; html += `<div class="chap">${c.n} — ${c.t}<span>${esc(c.d)}</span></div>`; }
      const un = this.unlocked(i), dn = S.done[m.id]; if (un && !dn && firstOpen === null) firstOpen = i;
      html += `<button class="mission st ${un ? '' : 'lock'}" data-i="${i}"><small>${esc(LEVELS[m.level].name)}</small><b>${un ? esc(m.name) : '— — —'}</b>${dn ? '<span class="ok">DONE</span>' : ''}</button>`; });
    html += '</div></div><div class="col"><div class="list" id="brief"></div><div class="foot" id="go"></div></div>'; body.innerHTML = html;
    if (this.sel === null || !this.unlocked(this.sel)) this.sel = firstOpen !== null ? firstOpen : MISSIONS.length - 1;
    const showBrief = () => { const xm = this.selX ? extra.find((q) => q.id === this.selX) : null; const m = xm || MISSIONS[this.sel], lv = LEVELS[m.level], dn = xm ? xDone(xm) : S.done[m.id]; body.querySelectorAll('.mission').forEach((b) => b.classList.toggle('sel', xm ? b.dataset.x === xm.id : b.dataset.i === String(this.sel)));
      const rw = Object.keys(m.reward || {}).map((k) => `${m.reward[k]} ${ITEMS[k].n}`).join(', ');
      body.querySelector('#brief').innerHTML = `<div class="brief"><h4>${esc(m.name)}</h4><div class="meta">${esc(lv.name)} · ${esc(lv.sub)}${m.time ? ` · ${Math.round(m.time / 60)} min before the sweep` : ''}</div>${esc(m.brief)}${rw && !dn ? `\n\n<span style="color:var(--dim);font-size:12px;font-family:var(--sans)">${xm ? (xm.daily ? 'CONTRACT PAYS' : 'THEY OFFER') : 'ODILE PAYS'}: ${esc(rw)}${m.money ? ` · ${m.money} rations` : ''}</span>` : ''}</div>`;
      const eq = S.equip; const armed = eq.w1 || eq.w2;
      body.querySelector('#go').innerHTML = `<span class="info">${armed ? `Carrying: ${[eq.w1, eq.w2].filter(Boolean).map((w) => ITEMS[w].n).join(', ')}` : m.tutorial ? 'You go up with empty hands.' : 'No weapon equipped — Odile will lend you a pistol.'}${S.hungry ? ' · The Burrow is hungry: −15 max health.' : ''}</span>${dn && !m.finale && !xm ? '<button class="x" data-a="free">FREE RAID</button>' : ''}<button class="x pri" data-a="go">${dn ? 'REPLAY' : 'CLIMB'}</button>`;
      this.click(body, '[data-a=go]', () => this.app.deploy(m)); this.click(body, '[data-a=free]', () => this.app.deploy({ id: 'free_' + m.level, chapter: m.chapter, level: m.level, name: 'Free Raid', free: true, time: 900, steps: [], brief: '', reward: {} })); };
    this.click(body, '.mission.st', (b) => { const i = +b.dataset.i; if (!this.unlocked(i)) return; this.sel = i; this.selX = null; showBrief(); }); this.click(body, '[data-x]', (b) => { this.selX = b.dataset.x; showBrief(); }); showBrief();
  }

  _kit(body) {
    const S = this.S, eq = S.equip; const slots = eq.pack ? ITEMS[eq.pack].slots : 6;
    const slot = (k, label) => `<button class="slot ${eq[k] ? 'full' : ''}" data-s="${k}"><small>${label}</small>${eq[k] ? esc(ITEMS[eq[k]].n) : 'empty'}</button>`;
    const ids = Object.keys(S.stash).sort((a, b) => (ITEMS[a].cat + ITEMS[a].n).localeCompare(ITEMS[b].cat + ITEMS[b].n));
    body.innerHTML = `<div class="col"><h3><span>STASH</span><span>${ids.length} KINDS</span></h3><div class="list" id="st">${ids.length ? ids.map((id) => itemRow({ id, n: S.stash[id] }, ['weapon', 'armor', 'pack'].includes(ITEMS[id].cat) ? 'EQUIP' : ['quest', 'mat', 'val', 'alien'].includes(ITEMS[id].cat) ? '' : 'PACK')).join('') : '<div class="empty">The shelves are bare.</div>'}</div></div>
      <div class="col"><h3><span>GOING UP WITH YOU</span><span>${S.plan.length}/${slots} SLOTS</span></h3><div class="slots">${slot('w1', 'PRIMARY')}${slot('w2', 'SECONDARY')}${slot('armor', 'ARMOUR')}${slot('pack', 'PACK')}</div>
      <div class="list" id="pl">${S.plan.length ? S.plan.map((s) => itemRow({ id: s.id, n: s.n }, 'REMOVE', (S.stash[s.id] || 0) < s.n ? 'quest' : '')).join('') : '<div class="empty">Tap ammunition, medicine and gear in the stash to add it to your pack list. Whatever you carry up is lost if you die.</div>'}</div>
      <div class="foot"><span class="info">Pack list is refilled from the stash each climb. Highlighted rows are short.</span><button class="x" data-a="auto">AUTO-PACK</button></div></div>`;
    this.click(body, '#st .it', (b, i) => { const id = ids[i], d = ITEMS[id];
      if (d.cat === 'weapon') { const k = !eq.w1 ? 'w1' : !eq.w2 ? 'w2' : 'w1'; if (eq[k]) stashAdd(S.stash, eq[k], 1); stashTake(S.stash, id, 1); eq[k] = id; }
      else if (d.cat === 'armor' || d.cat === 'pack') { const k = d.cat; if (eq[k]) stashAdd(S.stash, eq[k], 1); stashTake(S.stash, id, 1); eq[k] = id; }
      else if (['quest', 'mat', 'val', 'alien'].includes(d.cat)) return;
      else { const p = S.plan.find((x) => x.id === id && x.n < d.stack); const add = Math.min(d.stack, d.cat === 'ammo' ? d.stack : 1); if (p) p.n = Math.min(d.stack, p.n + add); else if (S.plan.length < slots) S.plan.push({ id, n: add }); else this.app.hud.toast('Pack list is full'); }
      this.app.save.save(); this.hub(); }, 'item_equip');
    this.click(body, '[data-s]', (b) => { const k = b.dataset.s; if (eq[k]) { stashAdd(S.stash, eq[k], 1); eq[k] = null; if (k === 'pack') S.plan.length = Math.min(S.plan.length, 6); this.app.save.save(); this.hub(); } }, 'item_drop');
    this.click(body, '#pl .it', (b, i) => { S.plan.splice(i, 1); this.app.save.save(); this.hub(); }, 'item_drop');
    this.click(body, '[data-a=auto]', () => { this.autoPack(); this.hub(); });
  }
  autoPack() {
    const S = this.S, eq = S.equip; const best = (cat, score) => { let b = null, bs = -1; for (const id in S.stash) if (ITEMS[id].cat === cat) { const s = score(ITEMS[id]); if (s > bs) { bs = s; b = id; } } return b; };
    if (!eq.pack) { const b = best('pack', (d) => d.slots); if (b) { stashTake(S.stash, b, 1); eq.pack = b; } }
    if (!eq.armor) { const b = best('armor', (d) => d.armor); if (b) { stashTake(S.stash, b, 1); eq.armor = b; } }
    for (const k of ['w1', 'w2']) if (!eq[k]) { const b = best('weapon', (d) => (d.weapon === 'amr' && !S.stash.a50 ? 0 : d.v)); if (b) { stashTake(S.stash, b, 1); eq[k] = b; } }
    const slots = eq.pack ? ITEMS[eq.pack].slots : 6; const plan = []; const add = (id, n) => { if (plan.length < slots - 2 && (S.stash[id] || 0) > 0) plan.push({ id, n: Math.min(n, S.stash[id], ITEMS[id].stack) }); };
    for (const k of ['w1', 'w2']) if (eq[k]) { const a = WEAPONS[ITEMS[eq[k]].weapon].ammo; if (!plan.find((p) => p.id === a)) { add(a, ITEMS[a].stack); if ((S.stash[a] || 0) > ITEMS[a].stack) add(a, ITEMS[a].stack); } }
    add('bandage', 3); add('medkit', 1); add('emp', 2); add('flare', 2); add('stim', 1); S.plan = plan; this.app.save.save();
  }

  _bench(body) {
    const S = this.S, lv = S.upgrades.workshop; const rs = RECIPES;
    body.innerHTML = `<div class="col"><h3><span>WORKBENCH · TIER ${lv}</span><span></span></h3><div class="list">${rs.map((r) => { const ok = r.tier <= lv; const af = canAfford(S.stash, r.cost); return `<div class="up" style="${ok ? '' : 'opacity:.4'}"><b>${esc(ITEMS[r.out].n)}${r.n > 1 ? ' ×' + r.n : ''}</b><span class="lv">${S.stash[r.out] || 0} held</span><p>${esc(ITEMS[r.out].d || 'Weapon.')}</p><div class="foot"><span class="info cost">${ok ? costStr(r.cost, S.stash) : 'Needs workshop tier ' + r.tier}</span><button class="x ${af && ok ? 'pri' : ''}" data-r="${r.id}" ${af && ok ? '' : 'disabled'}>MAKE</button></div></div>`; }).join('')}</div></div>`;
    this.click(body, '[data-r]', (b) => { const r = rs.find((x) => x.id === b.dataset.r); if (!canAfford(S.stash, r.cost)) return; pay(S.stash, r.cost); stashAdd(S.stash, r.out, r.n); this.app.save.save(); this.hub(); }, 'item_equip');
  }
  _trade(body) {
    const S = this.S, tier = Math.max(0, this.chapterReached() - 1); const unit = (id) => (ITEMS[id].cat === 'ammo' ? Math.min(ITEMS[id].stack, 10) : 1); const buyP = (id) => Math.ceil(ITEMS[id].v * 2.2 * unit(id));
    const sellable = Object.keys(S.stash).filter((id) => ITEMS[id].v > 0 && ITEMS[id].cat !== 'quest');
    body.innerHTML = `<div class="col"><h3><span>ODILE SELLS</span><span>${S.money} RATIONS</span></h3><div class="list" id="buy">${TRADER_STOCK.filter(([, t]) => t <= tier).map(([id]) => itemRow({ id, n: unit(id) }, buyP(id) + ' R', S.money < buyP(id) ? '' : 'sel')).join('')}</div></div>
      <div class="col"><h3><span>ODILE BUYS</span><span>TAP TO SELL ONE</span></h3><div class="list" id="sell">${sellable.length ? sellable.map((id) => itemRow({ id, n: S.stash[id] }, '+' + ITEMS[id].v * unit(id) + ' R')).join('') : '<div class="empty">You have nothing she wants.</div>'}</div></div>`;
    const stock = TRADER_STOCK.filter(([, t]) => t <= tier);
    this.click(body, '#buy .it', (b, i) => { const id = stock[i][0]; const p = buyP(id); if (S.money < p) { this.app.audio.play('ui_error'); return; } S.money -= p; stashAdd(S.stash, id, unit(id)); this.app.save.save(); this.hub(); }, 'item_pickup');
    this.click(body, '#sell .it', (b, i) => { const id = sellable[i]; const n = Math.min(unit(id), S.stash[id]); stashTake(S.stash, id, n); S.money += ITEMS[id].v * n; this.app.save.save(); this.hub(); }, 'item_drop');
  }
  _burrow(body) {
    const S = this.S; const pk = perks(S), res = residents(S), nx = nextResident(S), saved = S.rescued || 0, r = rep(S);
    const people = res.map((p) => `<div class="up"><b>${esc(p.n)}</b><span class="lv">${esc(p.role)}</span><p>${esc(p.text)}</p></div>`).join('') + (nx ? `<div class="up" style="opacity:.55"><b>An empty bunk</b><span class="lv">${saved}/${nx.at}</span><p>Open a collector's baskets — an EMP, or fire on the latch — and the people inside find their own way down. ${nx.at - saved} more and someone new stays.</p></div>` : '');
    body.innerHTML = `<div class="col"><div class="list">${Object.keys(UPGRADES).map((k) => { const u = UPGRADES[k], lv = S.upgrades[k]; const cost = u.cost[lv]; const af = cost && canAfford(S.stash, cost); return `<div class="up"><b>${esc(u.n)}</b><span class="lv">${lv}/${u.max}</span><p>${esc(u.d[lv])}${cost ? `<br><span style="color:var(--ink)">Next: ${esc(u.d[lv + 1])}</span>` : ''}</p>${cost ? `<div class="foot"><span class="info cost">${costStr(cost, S.stash)}</span><button class="x ${af ? 'pri' : ''}" data-u="${k}" ${af ? '' : 'disabled'}>BUILD</button></div>` : '<div class="cost">Complete.</div>'}</div>`; }).join('')}</div></div>
      <div class="col"><div class="list"><div class="brief"><h4>${61 + saved} people</h4><div class="meta">Day ${S.day} · ${S.stats.raids} climbs · ${S.stats.extracts} returns · ${S.stats.deaths} lost kits · ${S.stats.tripods} machines felled · ${saved} brought down from the baskets${S.stats.escapes ? ' · walked out of the Pens ' + S.stats.escapes + '×' : ''}${S.runner > 1 ? ' · you are runner no. ' + S.runner : ''}</div>The Burrow eats ${Math.max(0, 3 - S.upgrades.garden - pk.foodLess)} tinned food and drinks ${pk.waterFree ? 'from Marek\'s condenser' : '1 clean water'} for every day you spend on the surface.\n\nThe Magpies: ${esc(repWord(r))}. ${r >= 3 ? 'Dace leaves you a cache at the stairs and her crews hold their fire.' : r <= -3 ? 'Dace\'s crews shoot on sight, and no truce of hers covers you.' : 'Lower your weapon and hail them; trade fair; cut their people out of the baskets. Or don\'t. Dace keeps count either way.'}\n\n${S.hungry ? 'The stores ran out. People are going without. You climb weaker for it.' : 'Tonight, everybody ate.'}\n\nEvery climb costs a day. Every death costs everything you carried, except what fits in your secure pouch (${2 + S.upgrades.lockers} most valuable stacks). If a collector takes you alive you wake in the Pens with nothing: walk out and you keep your life; die there and the next runner takes your bunk.</div>${people}</div></div>`;
    this.click(body, '[data-u]', (b) => { const k = b.dataset.u, u = UPGRADES[k], lv = S.upgrades[k]; if (!u.cost[lv] || !canAfford(S.stash, u.cost[lv])) return; pay(S.stash, u.cost[lv]); S.upgrades[k]++; this.app.save.save(); this.app.audio.play('item_rare'); this.hub(); }, 'ui_confirm');
  }
  _journal(body) {
    const S = this.S; const voices = residents(S); body.innerHTML = `<div class="col"><h3><span>FOUND PAGES</span><span>${S.pages.length}/${PAGES.length}</span></h3><div class="list">${voices.length ? '<div class="chap">VOICES<span>What the people from the baskets remember.</span></div>' + voices.map((p) => `<button class="mission" data-v="${p.id}"><small>${esc(p.voice[0])}</small><b style="font-size:14px;font-style:italic">${esc(p.voice[1].slice(0, 60))}…</b></button>`).join('') + '<div class="chap">PAGES<span></span></div>' : ''}${PAGES.map((p, i) => (S.pages.includes(i) ? `<button class="mission" data-p="${i}"><small>${esc(p[0])}</small><b style="font-size:14px;font-style:italic">${esc(p[1].slice(0, 60))}…</b></button>` : '<div class="mission lock"><small>Not yet found</small><b>— — —</b></div>')).join('')}</div></div><div class="col"><div class="list" id="pg"><div class="empty">Pages turn up in crates, lockers and dead men's packs. Somebody wrote them down so they would not be lost.</div></div></div>`;
    this.click(body, '[data-v]', (b) => { const p = RESIDENTS.find((x) => x.id === b.dataset.v).voice; body.querySelector('#pg').innerHTML = `<div class="page" style="margin:0"><h5>${esc(p[0])}</h5><p>${esc(p[1])}</p></div>`; }, 'ui_tab');
    this.click(body, '[data-p]', (b) => { const p = PAGES[+b.dataset.p]; body.querySelector('#pg').innerHTML = `<div class="page" style="margin:0"><h5>${esc(p[0])}</h5><p>${esc(p[1])}</p></div>`; }, 'ui_tab');
  }

  // ------------------------------------------------------------ result
  result(r, done) {
    const good = r.ok; const rows = (r.list || []).map((s) => itemRow(s, '')).join('');
    const el = this.mount('panel hub result', `<div class="p-head"><h2 class="${good ? 'good' : 'bad'}">${r.head || (good ? (r.complete ? 'MISSION COMPLETE' : 'EXTRACTED') : r.taken ? 'TAKEN' : 'LOST ON THE SURFACE')}</h2><span class="sub">${esc(r.sub || '')}</span></div>
      <div class="cols"><div class="col"><h3><span>${r.col || (good ? 'BROUGHT HOME' : r.taken ? 'STILL IN YOUR HANDS' : 'SAVED IN YOUR SECURE POUCH')}</span><span>${r.value ? r.value + ' R VALUE' : ''}</span></h3><div class="list">${rows || `<div class="empty">${good ? 'You came back with empty hands. But you came back.' : 'Nothing. It all stayed up there.'}</div>`}</div></div>
      <div class="col"><div class="list"><div class="brief">${esc(r.text)}</div></div></div></div><div class="foot"><button class="x pri">${r.btn || (good ? 'GO BELOW' : r.taken ? 'OPEN YOUR EYES' : 'WAKE IN THE BURROW')}</button></div>`);
    this.click(el, '.x', done);
  }
  pause(resume, abandon) {
    const el = this.mount('panel glass', '<div class="dlg"><div class="who" style="color:var(--dim)">PAUSED — THE SURFACE WAITS</div><button class="x pri" data-a="r">RESUME</button><button class="x" data-a="s">SETTINGS</button><button class="x" data-a="q">ABANDON RAID (lose everything carried)</button></div>');
    this.click(el, '[data-a]', (b) => { const a = b.dataset.a; if (a === 'r') { this.clear(); resume(); } else if (a === 's') this.settings(() => this.pause(resume, abandon)); else this.confirm('Abandon the raid? Everything you are carrying will be lost.', () => { this.clear(); abandon(); }, () => this.pause(resume, abandon)); });
  }
  settings(back) {
    const s = this.S.settings, keep = this.cur && this.cur.querySelector('.set-list'), top = keep ? keep.scrollTop : 0; // (a tap redraws the screen: stay where the player had scrolled to)
    const seg = (k, names, cur) => `<div class="seg" data-k="${k}">${names.map((n, i) => `<button class="${cur === i ? 'on' : ''}" data-v="${i}">${n}</button>`).join('')}</div>`;
    const row = (label, ctl, note) => `<div class="set"><span>${label}${note ? `<small>${note}</small>` : ''}</span>${ctl}</div>`, head = (t) => `<div class="set-h">${t}</div>`;
    const el = this.mount('panel glass', `<div class="p-head"><h2>SETTINGS</h2><span class="sub"></span><button class="x" data-a="b">BACK</button></div><div class="list set-list" style="margin-top:10px;max-width:680px">
      ${head('CONTROLS')}
      ${row('Aim assist', seg('assist', ['OFF', 'LOW', 'MEDIUM', 'HIGH'], s.assist | 0), 'Touch and controller. Machines and AI only, never other players.')}
      ${row('Auto-fire', seg('autoFire', ['OFF', 'ON'], s.autoFire ? 1 : 0), 'Touch: fires when the crosshair rests on a hostile in range.')}
      ${row('Crouch button', seg('holdCrouch', ['TOGGLE', 'HOLD'], s.holdCrouch ? 1 : 0))}
      ${row('Aim button', seg('holdAim', ['TOGGLE', 'HOLD'], s.holdAim ? 1 : 0))}
      ${row('Gyro aiming', seg('gyro', ['OFF', 'WHILE AIMING', 'ALWAYS'], s.gyro | 0), 'Tilt the phone for fine aim. Needs a motion sensor.')}
      ${row('Gyro sensitivity', `<input type="range" min="0.2" max="2.5" step="0.05" value="${s.gyroSens ?? 1}" data-k="gyroSens">`)}
      ${row('Touch controls', '<button class="x" data-a="edit">EDIT CONTROLS</button>', 'Move and resize every button, opacity, left-handed.')}
      ${row('Controller look', seg('invertY', ['NORMAL', 'INVERTED'], s.invertY || 0))}
      ${row('Look sensitivity', `<input type="range" min="0.4" max="2.2" step="0.05" value="${s.sens}" data-k="sens">`)}
      ${head('ACCESSIBILITY')}
      ${row('HUD text', seg('textSize', ['NORMAL', 'LARGE'], s.textSize ? 1 : 0))}
      ${row('Colour-blind marks', seg('cb', ['OFF', 'ON'], s.cb ? 1 : 0), 'Hostile, friendly and objective marks in magenta, blue and amber.')}
      ${row('Reduce shake and flash', seg('calm', ['OFF', 'ON'], s.calm ? 1 : 0))}
      ${head('PICTURE AND SOUND')}
      ${row('Graphics', seg('quality', ['PERFORMANCE', 'BALANCED', 'CINEMATIC'], s.quality))}
      ${row('TV mode', seg('tv', ['WITH CONTROLLER', 'ALWAYS', 'NEVER'], s.tv || 0))}
      ${row('TV picture', seg('tvRes', ['STANDARD', 'SHARP', 'NATIVE'], s.tvRes ?? 1))}
      ${row('Music', `<input type="range" min="0" max="1" step="0.05" value="${s.music}" data-k="music">`)}
      ${row('Sound effects', `<input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-k="sfx">`)}
      <div class="set"><span style="color:var(--dim);font-size:12px">Controls — left thumb moves, right thumb looks. Hold FIRE and drag to track a target. Push the stick far forward to sprint. Keyboard: WASD, mouse, Shift sprint, C crouch, R reload, E use, Q medical, G throw, X next throwable, V hide (beside a vehicle, bin or locker), F swap, Tab pack.</span></div>
      <div class="set"><span style="color:var(--dim);font-size:12px">${esc(PAD_HELP)} TV picture: Sharp draws more pixels and crisps the edges; Native draws at the screen's full resolution (hotter, and the game lowers it again by itself if the frame rate sags). To play on a TV: mirror the phone's screen (Control Centre → Screen Mirroring) or use a USB-C to HDMI cable, which has less lag, and pair a controller in Bluetooth settings.</span></div></div>`);
    el.querySelector('.set-list').scrollTop = top;
    this.click(el, '[data-a=b]', back, 'ui_back'); this.click(el, '[data-a=edit]', () => this.app.opts.edit(() => this.settings(back)));
    this.click(el, '.seg button', (b) => { const k = b.parentElement.dataset.k; s[k] = +b.dataset.v; if (k === 'gyro' && s.gyro) this.app.opts.gyroAsk(); this.app.applySettings(); if (this.app.pad) this.app.pad.applyTv(); this.app.save.save(); this.settings(back); }); // (gyroAsk here: iOS only grants motion from inside a tap)
    el.querySelectorAll('input[type=range]').forEach((inp) => { inp.oninput = () => { s[inp.dataset.k] = parseFloat(inp.value); this.app.applySettings(); }; inp.onchange = () => this.app.save.save(); });
  }
}
