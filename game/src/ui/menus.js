import { ITEMS, RECIPES, UPGRADES, TRADER_STOCK, WEAPONS } from '../game/data.js';
import { MISSIONS, LEVELS, PAGES, PAGE_COUNT, pagesFound, pageText, SPEAKERS, TITLE, TAGLINE, TRAINING, manualBurrow } from '../game/story.js';
import { stashAdd, stashTake, canAfford, pay } from '../game/inv.js';
import { itemRow } from './hud.js';
import { RESIDENTS, residents, nextResident, perks, SIDE, rep, repWord, dailyMission, dailyDone } from '../game/people.js';
import { LocalApi, Progress, UNLOCKS, FEATS, MAX_RANK } from '../game/roam.js';
import { Home, DEFS, DEF_KEYS, siegeTitle } from '../game/home.js';
import { OPEN_MAPS, MAP0, DISTRICTS, ptDay } from '../game/opendata.js';
import { PAD_HELP } from '../core/gamepad.js';
import { MANUAL } from '../game/tips.js';
import { SCAV_KIT, INS, PRESTIGE, premium, listText, roman, genOf, genBonus, genLine, localProgress } from '../game/safety.js';
import { CampHub, isOldSave, campBegin, tinsPerDay } from './camphub.js';
const KIT_TEXT = 'a worn ' + ITEMS[WEAPONS[SCAV_KIT.w[0]].item].n.toLowerCase() + ', ' + SCAV_KIT.bag.map(([id, n]) => n + ' ' + ITEMS[id].n.toLowerCase()).join(', ') + ' and a blunt knife';
const LOCAL_LOST = 'your stash, your rations, the kit you have equipped and your pack list, every Burrow upgrade, your story progress (the missions begin again from the first), any insured kit still on its way back, and your HQ Defense stash and HQ upgrades.';
const LOCAL_KEPT = 'settings, journal pages, the people you brought down, your statistics and your standing with the Magpies, your HQ Defense rank, feats and bunk, and your Raid account.';

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const costStr = (cost, stash) => Object.keys(cost).map((k) => `<span class="${(stash[k] || 0) < cost[k] ? 'no' : ''}">${cost[k]} ${esc(ITEMS[k].n)}</span>`).join(' · ');

export class Menus {
  constructor(app) { this.app = app; this.ui = document.getElementById('ui'); this.cur = null; this.tab = 'missions'; this.sel = null; this.inStores = false; this.hubx = new CampHub(this); } // (hubx: the campaign shell, ui/camphub.js: shelter, people, journal, chapters, debrief, cards)
  get S() { return this.app.save.data; }
  clear() { if (this.cur) { this.cur.remove(); this.cur = null; } }
  mount(cls, html) { this.clear(); const el = document.createElement('div'); el.className = cls; el.innerHTML = html; this.ui.appendChild(el); this.cur = el; { const c = document.getElementById('coop'); if (c && this.app.chipOff) c.style.display = this.app.chipOff() ? 'none' : ''; } /* (the co-op chip keeps out of a panel's heading: main.js chipOff) */ return el; }
  click(el, sel, fn, sfx = 'ui_click') { el.querySelectorAll(sel).forEach((b, i) => { b.onclick = (e) => { this.app.audio.unlock(); this.app.audio.play(sfx, { vol: 0.7 }); fn(b, i, e); }; }); }

  // ------------------------------------------------------------ title
  title() {
    const X = this.hubx; this.inStores = false; if (isOldSave(this.app.save)) return X.notice(() => this.title()); // a save from the old campaign: told once, its stores kept
    if (this.app.save.restored) { const r = this.app.save.restored; this.app.save.restored = ''; return X.restored(r, () => this.title()); } // the save on this device did not read: say what was done about it, once
    // The campaign leads: one bright button (BEGIN on a new save, CONTINUE on any other), the other ways to play beside it,
    // and everything that is not playing in a smaller row underneath. A new campaign over an old one is down there too,
    // behind a confirmation: it is never the button under the thumb. BEGIN goes straight to the cards and the first night.
    const S = this.S, sm = 'style="padding:8px 14px;font-size:11px"', el = this.mount('title', `<h1>${TITLE}</h1><div class="tag">${esc(TAGLINE)}</div><div class="menu" id="t-main">
      ${S.started ? `<button class="x pri" data-a="cont">CONTINUE${X.contNote() ? `<small style="display:block;font-size:10px;letter-spacing:.12em;opacity:.75;margin-top:3px">${esc(X.contNote())}</small>` : ''}</button>` : '<button class="x pri" data-a="new">BEGIN</button>'}${X.hasChapters() ? '<button class="x" data-a="chap">CHAPTERS</button>' : ''}<button class="x" data-a="ow">HQ DEFENSE</button>${this.app.api && this.app.api.ok ? '<button class="x" data-a="open">RAID</button>' : ''}</div>
      <div class="menu" id="t-sub" style="margin-top:10px;gap:8px">${S.started ? `<button class="x" ${sm} data-a="new">NEW CAMPAIGN</button>` : ''}<button class="x" ${sm} data-a="train">TRAINING</button><button class="x" ${sm} data-a="set">SETTINGS</button><button class="x" ${sm} data-a="man">FIELD MANUAL</button><button class="x" ${sm} data-a="cred">CREDITS</button></div><div class="ver">Best in landscape, with headphones</div>`);
    this.click(el, '[data-a]', (b) => { const a = b.dataset.a; this.app.goFullscreen();
      if (a === 'cont') X.cont(); else if (a === 'new') { if (S.started) this.confirm('Begin a new campaign? The Burrow, your stash and everything that was decided will be lost. The endings you have seen are remembered.', () => X.begin(), () => this.title()); else X.begin(); }
      else if (a === 'chap') X.chapters('nights'); else if (a === 'ow') this.roam(); else if (a === 'open') this.app.toLobby(); else if (a === 'set') this.settings(() => this.title()); else if (a === 'man') this.manual(() => this.title());
      else if (a === 'train') this.confirm('Training: the yard behind Alder Close. Every control, at your own pace, with nothing at stake. Nothing in it touches your campaign, and the campaign does not need it.', () => this.app.deploy(TRAINING), () => this.title()); else this.credits(); });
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
        <div class="brief"><h4>Callsign${genOf(S.prestige) ? ' · Generation ' + roman(S.prestige) : ''}</h4><div class="room-row"><input class="room-in" id="rm-name" type="text" maxlength="16" placeholder="Runner" autocomplete="off" spellcheck="false"></div>
          <div class="meta">You always deploy with the quartermaster's free kit, and wake with it again if you die. Once an outing, alone and about to die, you go down instead and can drag yourself back up. Insure what you draw from your stash at the workbench: a fifth of its worth, back in the stash at your next outing if you die carrying it.${S.roam.claims && S.roam.claims.length ? ' Waiting for your next outing: ' + esc(listText(S.roam.claims.reduce((t, c) => { for (const id in c.it) t[id] = (t[id] || 0) + c.it[id]; return t; }, {}))) + '.' : ''}</div></div>
        <div class="list">${this.genCard()}</div>
      </div><div class="col"><h3><span>RANKS</span><span>${B.rank}/${MAX_RANK}</span></h3><div class="list rm-list">${unl}</div>
        <h3 style="margin-top:12px"><span>FEATS</span><span>${FEATS.filter((f) => d.feats[f.id]).length}/${FEATS.length}</span></h3><div class="list rm-list">${feats}</div></div></div>`);
    const inp = el.querySelector('#rm-name'); inp.value = S.open.name || ''; inp.onkeydown = (e) => e.stopPropagation(); inp.onkeyup = (e) => e.stopPropagation(); inp.oninput = () => { S.open.name = inp.value.replace(/[^\w '-]/g, '').slice(0, 16); app.save.save(); };
    this.click(el, '[data-map]', (b) => { const k = b.dataset.map; if (!P.mapOpen(k)) { app.audio.play('ui_error'); return; } S.roamMap = k; app.save.save(); this.roam(k); });
    this.click(el, '[data-a="back"]', () => this.title(), 'ui_back'); this.click(el, '[data-a="go"]', () => app.deployRoam({ map: sel }), 'ui_confirm'); this.click(el, '[data-a=gen]', () => this.genAsk(() => this.roam(sel)), 'ui_confirm');
  }
  // The field manual: what the game does not stop to explain, in six short sections (the text is tips.js MANUAL). Reached from
  // the title, the Burrow's menu and the pause menu; tabs across the top, one scrolling list under them (touch drags it, a
  // wheel or the right stick scrolls it, D-pad down from the tabs walks it).
  manual(back, tab) {
    const keep = this.cur && this.cur.classList.contains('man'), k = MANUAL.some((s) => s.k === tab) ? tab : (keep && this.manTab) || MANUAL[0].k, sec = MANUAL.find((s) => s.k === k); this.manTab = k;
    const el = this.mount('panel glass man', `<div class="p-head"><h2>FIELD MANUAL</h2><span class="sub"></span><button class="x" data-a="b">BACK</button></div>
      <div class="man-tabs">${MANUAL.map((s) => `<button class="x${s.k === k ? ' on' : ''}" data-t="${s.k}">${esc(s.n)}</button>`).join('')}</div>
      <div class="list">${sec.rows.map((r) => `<div class="man-row"><b>${esc(r[0])}</b><span>${esc(r[2] === 'souls' && this.hubx.active() ? manualBurrow(this.hubx.api.camp(this.app.save).souls) : r[1])}</span></div>`).join('')}${k === MANUAL[0].k && this.app.mode === 'title' ? '<div class="man-row"><b>Training</b><span>The yard behind Alder Close: every control, at your own pace, with nothing at stake. Nothing in it touches your campaign.</span></div><div class="foot"><button class="x" data-a="train">TRAINING</button></div>' : ''}</div>`);
    this.click(el, '[data-a=train]', () => { this.app.goFullscreen(); this.app.deploy(TRAINING); }, 'ui_confirm');
    this.click(el, '[data-a=b]', back, 'ui_back'); this.click(el, '[data-t]', (b) => this.manual(back, b.dataset.t), 'ui_tab');
  }
  credits() { const el = this.mount('panel glass', `<div class="p-head"><h2>CREDITS</h2><span class="sub"></span><button class="x">BACK</button></div><div class="list" style="margin-top:12px"><div class="brief" id="cr">Loading…</div></div>`); this.click(el, '.x', () => this.title(), 'ui_back'); fetch('credits.txt').then((r) => r.text()).then((t) => { const c = el.querySelector('#cr'); if (c) c.textContent = t; }).catch(() => {}); }

  // story cards: array of strings, tap to advance
  cards(list, done, opts) { this.hubx.cards(list, opts).then(() => done && done()); } // (the shared card player, camphub.js playCards: fade, hold to skip, reduced motion)
  dialog(lines, done) {
    if (!lines || !lines.length) return done();
    const el = this.mount('panel hub', `<div class="dlg">${lines.map(([w, t]) => { const sp = SPEAKERS[w] || SPEAKERS.sys; return `<div><div class="who" style="color:${sp.c}">${sp.n}${sp.role ? ' · ' + esc(sp.role) : ''}</div><p class="line">${esc(t)}</p></div>`; }).join('')}<div class="foot"><button class="x pri">CONTINUE</button></div></div>`);
    this.click(el, '.x', done);
  }

  // ------------------------------------------------------------ hub
  unlocked(i) { const D = this.S.done; return i === 0 || !!D[MISSIONS[i - 1].id] || MISSIONS.slice(i).some((m) => D[m.id]); }
  chapterReached() { let c = 0; MISSIONS.forEach((m, i) => { if (this.unlocked(i)) c = Math.max(c, m.chapter); }); return c; }
  hub(tab) {
    // In a campaign the landing is the shelter (camphub.js); these tabs are its STORES, opened from there (or by naming a tab).
    // Where the shelter has moved to may have no workbench or no beds: those tabs are gone with it (HUB.places[].off).
    const X = this.hubx, camp = X.active(), off = camp ? X.off() : []; if (tab) { this.tab = tab; this.inStores = true; } if (camp && !this.inStores) return X.shelter(); if (off.includes(this.tab)) this.tab = 'kit';
    const S = this.S; const need = Math.max(0, 3 - S.upgrades.garden - perks(S).foodLess);
    const tabs = [['missions', camp ? 'OTHER WORK' : 'THE SURFACE'], ['kit', 'KIT'], ['bench', 'WORKBENCH'], ['trade', 'QUARTERMASTER'], ['burrow', 'THE BURROW'], ['journal', 'JOURNAL']].filter(([k]) => !off.includes(k));
    const el = this.mount('panel hub', `<div class="p-head"><h2>THE BURROW</h2><span class="sub">Day ${S.day} · Marlow Line${genOf(S.prestige) ? ' · Generation ' + roman(S.prestige) : ''}</span><div class="res"><span title="${camp ? 'Your own ration chits: what Odile trades in. The shelter\'s RATIONS are on the board, in days.' : ''}">${camp ? 'CHITS' : 'RATIONS'} <b>${S.money}</b></span><span class="${(S.stash.food || 0) < need ? 'bad' : ''}">FOOD <b>${S.stash.food || 0}</b></span><span class="${(S.stash.water || 0) < 1 ? 'bad' : ''}">WATER <b>${S.stash.water || 0}</b></span></div>${camp ? '<button class="x" data-a="back">BACK</button>' : ''}<button class="x" data-a="menu">MENU</button></div>
      <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === this.tab ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}</div><div class="cols" id="body"></div>`);
    this.click(el, '.tab', (b) => this.hub(b.dataset.t), 'ui_tab'); this.click(el, '[data-a=menu]', () => this.pauseHub()); this.click(el, '[data-a=back]', () => { this.inStores = false; this.hub(); }, 'ui_back');
    const body = el.querySelector('#body'); this['_' + this.tab](body);
  }
  pauseHub() { const el = this.mount('panel glass', '<div class="dlg"><button class="x pri" data-a="back">BACK TO THE BURROW</button><button class="x" data-a="set">SETTINGS</button><button class="x" data-a="man">FIELD MANUAL</button><button class="x" data-a="title">TITLE SCREEN</button></div>'); this.click(el, '[data-a]', (b) => { const a = b.dataset.a; if (a === 'back') this.hub(); else if (a === 'set') this.settings(() => this.hub()); else if (a === 'man') this.manual(() => this.pauseHub()); else this.app.toTitle(); }); }

  _missions(body) {
    const S = this.S; let html = '<div class="col"><div class="list">'; let firstOpen = null;
    // extra work: today's contract, and what the people you brought down are asking for
    const extra = []; const daily = dailyMission(S); if (daily) extra.push(daily); const here = new Set(residents(S).map((r) => r.id)); for (const m of SIDE) if (here.has(m.side)) extra.push(m);
    const xDone = (m) => (m.daily ? dailyDone(S, m) : !!S.done[m.id]);
    if (daily) { html += `<div class="chap">TODAY'S CONTRACT<span>One job a day off the open band. New at midnight UTC.</span></div><button class="mission" data-x="${daily.id}"><small>${esc(LEVELS[daily.level].name)} · ${esc(daily.name.replace('Contract — ', ''))}</small><b>Contract</b>${xDone(daily) ? '<span class="ok">DONE</span>' : ''}</button>`; }
    if (extra.length > (daily ? 1 : 0)) { html += '<div class="chap">REQUESTS<span>Favours for the people you brought down.</span></div>'; for (const m of extra) if (!m.daily) html += `<button class="mission" data-x="${m.id}"><small>${esc(LEVELS[m.level].name)} · ${esc((RESIDENTS.find((r) => r.id === m.side) || {}).n || '')}</small><b>${esc(m.name)}</b>${xDone(m) ? '<span class="ok">DONE</span>' : ''}</button>`; }
    if (this.selX && !extra.find((m) => m.id === this.selX)) this.selX = null;
    // The story's nights are not on this list: tonight's is at the foot of the stairs (the shelter's DEPART, which is where
    // its gates are kept), and the ones behind you are under CHAPTERS on the title screen. What is here is the ground you
    // have already walked, open to go back over for whatever is left on it: one free raid a place.
    const WORK = []; for (const m of MISSIONS) if (S.done[m.id] && !m.finale && !m.bare && LEVELS[m.level] && !WORK.some((w) => w.level === m.level)) WORK.push({ id: 'free_' + m.level, chapter: m.chapter, level: m.level, name: 'Free Raid', free: true, time: 900, steps: [], brief: 'No list tonight. Nobody is waiting on it. Whatever you carry down is yours.', reward: {} });
    if (WORK.length) html += '<div class="chap">GROUND YOU KNOW<span>No list. What you find is yours.</span></div>';
    WORK.forEach((m, i) => { if (firstOpen === null) firstOpen = i; html += `<button class="mission st" data-i="${i}"><small>${esc(LEVELS[m.level].sub || '')}</small><b>${esc(LEVELS[m.level].name)}</b></button>`; });
    if (!WORK.length && !extra.length) html += '<div class="empty">Nothing on the slate but tonight\'s list. Places you have walked can be gone back over from here.</div>';
    html += '</div></div><div class="col"><div class="list" id="brief"></div><div class="foot" id="go"></div></div>'; body.innerHTML = html;
    if (this.sel === null || !WORK[this.sel]) this.sel = firstOpen !== null ? firstOpen : 0; if (!WORK.length && !this.selX && extra.length) this.selX = extra[0].id;
    const showBrief = () => { const xm = this.selX ? extra.find((q) => q.id === this.selX) : null; const m = xm || WORK[this.sel]; if (!m) return; const lv = LEVELS[m.level], dn = xm ? xDone(xm) : false; body.querySelectorAll('.mission').forEach((b) => b.classList.toggle('sel', xm ? b.dataset.x === xm.id : b.dataset.i === String(this.sel)));
      const rw = Object.keys(m.reward || {}).map((k) => `${m.reward[k]} ${ITEMS[k].n}`).join(', ');
      body.querySelector('#brief').innerHTML = `<div class="brief"><h4>${esc(m.name)}</h4><div class="meta">${esc(lv.name)} · ${esc(lv.sub)}${m.time ? ` · ${Math.round(m.time / 60)} min before the sweep` : ''}</div>${esc(m.brief)}${rw && !dn ? `\n\n<span style="color:var(--dim);font-size:12px;font-family:var(--sans)">${xm ? (xm.daily ? 'CONTRACT PAYS' : 'THEY OFFER') : 'ODILE PAYS'}: ${esc(rw)}${m.money ? ` · ${m.money} rations` : ''}</span>` : ''}</div>`;
      // no weapon to take: the climb is a scavenger kit run, and says so on the button. With one equipped, the kit is still on offer beside it.
      const eq = S.equip; const armed = eq.w1 || eq.w2, canArm = armed || Object.keys(S.stash).some((id) => ITEMS[id] && ITEMS[id].cat === 'weapon'), kitOnly = !armed && !m.tutorial, cov = listText(S.ins);
      body.querySelector('#go').innerHTML = `<span class="info">${armed ? `Carrying: ${[eq.w1, eq.w2].filter(Boolean).map((w) => ITEMS[w].n).join(', ')}${cov ? ' · insured: ' + esc(cov) : ''}` : m.tutorial ? 'You go up with empty hands.' : (canArm ? 'No weapon equipped' : 'Nothing on the shelves to fight with') + ' — you go up with the free scavenger kit: ' + KIT_TEXT + '. Nothing of yours is risked; there is no secure pouch; what you find is yours.'}${S.hungry ? ' · The Burrow is hungry: −15 max health.' : ''}</span>${dn && !m.finale && !xm ? '<button class="x" data-a="free">FREE RAID</button>' : ''}${armed && !m.tutorial ? '<button class="x" data-a="kit" title="' + KIT_TEXT + '">SCAVENGER KIT</button>' : ''}<button class="x pri" data-a="go">${(dn ? 'REPLAY' : 'CLIMB') + (kitOnly ? ' · SCAVENGER KIT' : '')}</button>`;
      this.click(body, '[data-a=go]', () => this.app.deploy(m)); this.click(body, '[data-a=kit]', () => this.app.deploy(m, { kit: true })); this.click(body, '[data-a=free]', () => this.app.deploy({ id: 'free_' + m.level, chapter: m.chapter, level: m.level, name: 'Free Raid', free: true, time: 900, steps: [], brief: '', reward: {} })); };
    this.click(body, '.mission.st', (b) => { const i = +b.dataset.i; if (!WORK[i]) return; this.sel = i; this.selX = null; showBrief(); }); this.click(body, '[data-x]', (b) => { this.selX = b.dataset.x; showBrief(); }); showBrief();
  }

  _kit(body) {
    const S = this.S, eq = S.equip; const slots = (eq.pack ? ITEMS[eq.pack].slots : 6) + genBonus(S.prestige).slots;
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
    const slots = (eq.pack ? ITEMS[eq.pack].slots : 6) + genBonus(S.prestige).slots; const plan = []; const add = (id, n) => { if (plan.length < slots - 2 && (S.stash[id] || 0) > 0) plan.push({ id, n: Math.min(n, S.stash[id], ITEMS[id].stack) }); };
    for (const k of ['w1', 'w2']) if (eq[k]) { const a = WEAPONS[ITEMS[eq[k]].weapon].ammo; if (!plan.find((p) => p.id === a)) { add(a, ITEMS[a].stack); if ((S.stash[a] || 0) > ITEMS[a].stack) add(a, ITEMS[a].stack); } }
    add('bandage', 3); add('medkit', 1); add('emp', 2); add('flare', 2); add('stim', 1); S.plan = plan; this.app.save.save();
  }

  _bench(body) {
    const S = this.S, lv = S.upgrades.workshop; const rs = RECIPES;
    body.innerHTML = `<div class="col"><h3><span>WORKBENCH · TIER ${lv}</span><span></span></h3><div class="list">${rs.map((r) => { const ok = r.tier <= lv; const af = canAfford(S.stash, r.cost); return `<div class="up" style="${ok ? '' : 'opacity:.4'}"><b>${esc(ITEMS[r.out].n)}${r.n > 1 ? ' ×' + r.n : ''}</b><span class="lv">${S.stash[r.out] || 0} held</span><p>${esc(ITEMS[r.out].d || 'Weapon.')}</p><div class="foot"><span class="info cost">${ok ? costStr(r.cost, S.stash) : 'Needs workshop tier ' + r.tier}</span><button class="x ${af && ok ? 'pri' : ''}" data-r="${r.id}" ${af && ok ? '' : 'disabled'}>MAKE</button></div></div>`; }).join('')}</div></div>`;
    this.click(body, '[data-r]', (b) => { const r = rs.find((x) => x.id === b.dataset.r); if (!canAfford(S.stash, r.cost)) return; pay(S.stash, r.cost); stashAdd(S.stash, r.out, r.n); this.app.save.save(); this.hub(); }, 'item_equip');
  }
  _trade(body) {
    if (this.insView) return this._insure(body);
    const S = this.S, tier = Math.max(0, this.chapterReached() - 1); const unit = (id) => (ITEMS[id].cat === 'ammo' ? Math.min(ITEMS[id].stack, 10) : 1); const buyP = (id) => Math.ceil(ITEMS[id].v * 2.2 * unit(id));
    const sellable = Object.keys(S.stash).filter((id) => ITEMS[id].v > 0 && ITEMS[id].cat !== 'quest');
    body.innerHTML = `<div class="col"><h3><span>ODILE SELLS</span><span>${S.money} RATIONS</span></h3><div class="list" id="buy">${TRADER_STOCK.filter(([, t]) => t <= tier).map(([id]) => itemRow({ id, n: unit(id) }, buyP(id) + ' R', S.money < buyP(id) ? '' : 'sel')).join('')}</div></div>
      <div class="col"><h3><span>ODILE BUYS</span><span>TAP TO SELL ONE</span></h3><div class="list" id="sell">${sellable.length ? sellable.map((id) => itemRow({ id, n: S.stash[id] }, '+' + ITEMS[id].v * unit(id) + ' R')).join('') : '<div class="empty">You have nothing she wants.</div>'}</div>
      <div class="foot"><span class="info">Odile insures what you carry up: ${Math.round(INS.rate * 100)}% of its worth, paid before the climb.${(S.claims || []).length ? ' On its way back: ' + esc(listText(this.claimSum())) + '.' : ''}</span><button class="x${Object.keys(S.ins || {}).length ? ' pri' : ''}" data-a="insv">INSURANCE</button></div></div>`;
    this.click(body, '[data-a=insv]', () => { this.insView = true; this.hub(); }, 'ui_tab');
    const stock = TRADER_STOCK.filter(([, t]) => t <= tier);
    this.click(body, '#buy .it', (b, i) => { const id = stock[i][0]; const p = buyP(id); if (S.money < p) { this.app.audio.play('ui_error'); return; } S.money -= p; stashAdd(S.stash, id, unit(id)); this.app.save.save(); this.hub(); }, 'item_pickup');
    this.click(body, '#sell .it', (b, i) => { const id = sellable[i]; const n = Math.min(unit(id), S.stash[id]); stashTake(S.stash, id, n); S.money += ITEMS[id].v * n; this.app.save.save(); this.hub(); }, 'item_drop');
  }
  // ---- insurance (the Quartermaster's second counter). What goes up with you, by item: equipped kit and the pack list as the stash can fill it.
  carrying() { const S = this.S, eq = S.equip, have = {}; for (const k of ['w1', 'w2', 'armor', 'pack']) if (eq[k] && ITEMS[eq[k]]) have[eq[k]] = (have[eq[k]] || 0) + 1; for (const p of S.plan) { const n = Math.min(p.n, S.stash[p.id] || 0); if (n > 0 && ITEMS[p.id]) have[p.id] = (have[p.id] || 0) + n; } return have; }
  claimSum() { const t = {}; for (const c of this.S.claims || []) for (const id in c.it) t[id] = (t[id] || 0) + c.it[id]; return t; }
  // insure every one of a thing you carry, or cancel it for the premium back; cover for something no longer carried is refunded
  insureItem(id) { const S = this.S, have = this.carrying(), ins = S.ins || (S.ins = {}); if (ins[id]) { S.money += premium(id, ins[id]); delete ins[id]; return true; } const n = have[id] || 0, p = premium(id, n); if (!n || !p || S.money < p) return false; S.money -= p; ins[id] = n; return true; }
  _insure(body) {
    const S = this.S, have = this.carrying(), ins = S.ins || (S.ins = {}); for (const id in ins) if (ins[id] !== (have[id] || 0)) { S.money += premium(id, ins[id]); delete ins[id]; this.app.save.save(); }
    const ids = Object.keys(have).filter((id) => premium(id, have[id]) > 0 && ITEMS[id].cat !== 'quest').sort((a, b) => ITEMS[b].v * have[b] - ITEMS[a].v * have[a]), due = this.claimSum();
    body.innerHTML = `<div class="col"><h3><span>GOING UP WITH YOU · TAP TO INSURE</span><span>${S.money} RATIONS</span></h3><div class="list" id="insl">${ids.length ? ids.map((id) => itemRow({ id, n: have[id] }, ins[id] ? 'INSURED · CANCEL' : premium(id, have[id]) + ' R', ins[id] ? 'sel' : '')).join('') : '<div class="empty">Nothing equipped and nothing on the pack list. The scavenger kit cannot be insured: it is not yours.</div>'}</div></div>
      <div class="col"><div class="list"><div class="brief"><h4>Odile's book</h4>Pay a fifth of a thing's worth before you climb. If you die up there, whatever of it you were still carrying when you fell comes back down after your next climb.\n\nShe writes it in the book at the hatch, for one climb, against what actually goes up. Not covered: the free scavenger kit, anything that came home in your secure pouch, rounds you fired and medicine you used. Taken alive by a collector, the cover holds only if you then die in the Pens.${Object.keys(due).length ? '\n\n<span style="color:var(--amber)">On its way back after your next climb: ' + esc(listText(due)) + '.</span>' : ''}</div></div>
      <div class="foot"><span class="info">${Object.keys(ins).length ? 'Insured for the next climb: ' + esc(listText(ins)) + '.' : 'Nothing insured.'}</span><button class="x" data-a="trade">BUY AND SELL</button></div></div>`;
    this.click(body, '#insl .it', (b, i) => { if (!this.insureItem(ids[i])) { this.app.audio.play('ui_error'); this.app.hud.toast('Not enough rations for the premium'); return; } this.app.save.save(); this.hub(); }, 'item_equip');
    this.click(body, '[data-a=trade]', () => { this.insView = false; this.hub(); }, 'ui_tab');
  }
  // ---- prestige: two steps, each spelling out what is lost and what is kept; the button that erases is never where the last tap was
  handOver(o) {
    const next = genOf(o.gen) + 1;
    const el = this.mount('panel glass', `<div class="dlg" id="gen1"><div class="who" style="color:var(--amber)">LEAVE THE BURROW TO THE NEXT GENERATION · STEP 1 OF 2</div><p class="line"><b>Lost for good:</b> ${esc(o.lost)}</p><p class="line"><b>Kept:</b> ${esc(o.kept)}</p><p class="line"><b>Gained for good:</b> the numeral ${roman(next)} by your name, and ${esc(genLine(next))} in all. This is generation ${next} of ${PRESTIGE.max}.</p><div class="foot"><button class="x pri" data-a="n">CANCEL</button><button class="x" data-a="y">I UNDERSTAND — CONTINUE</button></div></div>`);
    this.click(el, '[data-a]', (b) => { if (b.dataset.a !== 'y') return o.back();
      const e2 = this.mount('panel glass', `<div class="dlg" id="gen2"><div class="who" style="color:var(--red)">STEP 2 OF 2 · THIS CANNOT BE UNDONE</div><p class="line">The moment you confirm, this is erased: ${esc(o.lost)}</p><p class="line">Nobody is making you do this. There is no wipe coming.</p><div class="foot"><button class="x" data-a="y">LEAVE IT ALL TO THE NEXT GENERATION</button><button class="x pri" data-a="n">KEEP MY BURROW</button></div></div>`);
      this.click(e2, '[data-a]', (b2) => (b2.dataset.a === 'y' ? o.go(PRESTIGE.word) : o.back())); });
  }
  genCard() { const S = this.S, lp = localProgress(S), g = lp.gen; return `<div class="up" id="gencard"><b>The next generation</b><span class="lv">${g ? 'GENERATION ' + roman(g) : 'FIRST GENERATION'}</span><p>${g ? 'Yours for good: ' + esc(genLine(g)) + '.<br>' : ''}${g >= PRESTIGE.max ? 'Five generations have held this place. There is nothing further to hand on.' : 'No wipe is coming. When you have finished the story, or earned ' + lp.need + ' XP in HQ Defense since the last time (' + Math.min(lp.need, lp.xp) + ' so far), you may leave the Burrow to the next generation: start again with empty shelves, and keep a small edge and a numeral by your name.'}</p>${g >= PRESTIGE.max ? '' : `<div class="foot"><span class="info cost">${lp.ok ? 'Ready. Next: ' + esc(genLine(g + 1)) : 'Not yet'}</span><button class="x" data-a="gen" ${lp.ok ? '' : 'disabled'}>LEAVE THE BURROW…</button></div>`}</div>`; }
  genAsk(back) { const S = this.S; this.handOver({ gen: S.prestige, lost: LOCAL_LOST, kept: LOCAL_KEPT, back, go: (word) => { const g = this.app.save.prestige(word); if (g) { campBegin(this.app.save, S.hubc && S.hubc.endings); this.app.audio.sting('sting_chapter', 0.7); this.sel = null; this.app.hud.toast('Generation ' + roman(g) + ' takes the Burrow'); } back(); } }); }
  _burrow(body) {
    const S = this.S; const pk = perks(S), res = residents(S), nx = nextResident(S), saved = S.rescued || 0, r = rep(S);
    const people = res.map((p) => `<div class="up"><b>${esc(p.n)}</b><span class="lv">${esc(p.role)}</span><p>${esc(p.text)}</p></div>`).join('') + (nx ? `<div class="up" style="opacity:.55"><b>An empty bunk</b><span class="lv">${saved}/${nx.at}</span><p>Open a collector's baskets — an EMP, or fire on the latch — and the people inside find their own way down. ${nx.at - saved} more and someone new stays.</p></div>` : '');
    body.innerHTML = `<div class="col"><div class="list">${Object.keys(UPGRADES).map((k) => { const u = UPGRADES[k], lv = S.upgrades[k]; const cost = u.cost[lv]; const af = cost && canAfford(S.stash, cost); return `<div class="up"><b>${esc(u.n)}</b><span class="lv">${lv}/${u.max}</span><p>${esc(u.d[lv])}${cost ? `<br><span style="color:var(--ink)">Next: ${esc(u.d[lv + 1])}</span>` : ''}</p>${cost ? `<div class="foot"><span class="info cost">${costStr(cost, S.stash)}</span><button class="x ${af ? 'pri' : ''}" data-u="${k}" ${af ? '' : 'disabled'}>BUILD</button></div>` : '<div class="cost">Complete.</div>'}</div>`; }).join('')}${this.genCard()}</div></div>
      <div class="col"><div class="list"><div class="brief"><h4>${61 + saved} people</h4><div class="meta">Day ${S.day} · ${S.stats.raids} climbs · ${S.stats.extracts} returns · ${S.stats.deaths} lost kits · ${S.stats.tripods} machines felled · ${saved} brought down from the baskets${S.stats.escapes ? ' · walked out of the Pens ' + S.stats.escapes + '×' : ''}${S.runner > 1 ? ' · you are runner no. ' + S.runner : ''}</div>${this.hubx.active() ? `Every tin you carry down the hatch goes to the common stores: ${tinsPerDay(S)} tins are one day of RATIONS for everybody${S.upgrades.garden || pk.foodLess ? ' (the beds stretch them)' : ''}. Every night on the surface costs the days it took. Tins you buy from Odile, or keep on your own shelf, are yours: they are not on the board.` : `The Burrow eats ${Math.max(0, 3 - S.upgrades.garden - pk.foodLess)} tinned food and drinks ${pk.waterFree ? 'from Marek\'s condenser' : '1 clean water'} for every day you spend on the surface.`}\n\nThe Magpies: ${esc(repWord(r))}. ${r >= 3 ? 'Dace leaves you a cache at the stairs and her crews hold their fire.' : r <= -3 ? 'Dace\'s crews shoot on sight, and no truce of hers covers you.' : 'Lower your weapon and hail them; trade fair; cut their people out of the baskets. Or don\'t. Dace keeps count either way.'}\n\n${S.hungry ? 'The stores ran out. People are going without. You climb weaker for it.' : 'Tonight, everybody ate.'}\n\nEvery climb costs a day. Every death costs everything you carried, except what fits in your secure pouch (${2 + S.upgrades.lockers + genBonus(S.prestige).secure} most valuable stacks) and what Odile insured. Once a climb, alone and about to die, you go down instead and can drag yourself up: a heat ray or a second hit ends it. If a collector takes you alive you wake in the Pens with nothing: walk out and you keep your life; die there and the next runner takes your bunk.</div>${people}</div></div>`;
    this.click(body, '[data-u]', (b) => { const k = b.dataset.u, u = UPGRADES[k], lv = S.upgrades[k]; if (!u.cost[lv] || !canAfford(S.stash, u.cost[lv])) return; pay(S.stash, u.cost[lv]); S.upgrades[k]++; this.app.save.save(); this.app.audio.play('item_rare'); this.hub(); }, 'ui_confirm');
    this.click(body, '[data-a=gen]', () => this.genAsk(() => this.hub()), 'ui_confirm');
  }
  _journal(body) {
    if (this.hubx.active()) { this.tab = 'kit'; return this.hubx.journal(() => this.hub()); } // the campaign's journal: pages by place, the long-wave, people, decisions
    const S = this.S; const voices = residents(S); body.innerHTML = `<div class="col"><h3><span>FOUND PAGES</span><span>${pagesFound(S.pages)}/${PAGE_COUNT}</span></h3><div class="list">${voices.length ? '<div class="chap">VOICES<span>What the people from the baskets remember.</span></div>' + voices.map((p) => `<button class="mission" data-v="${p.id}"><small>${esc(p.voice[0])}</small><b style="font-size:14px;font-style:italic">${esc(p.voice[1].slice(0, 60))}…</b></button>`).join('') + '<div class="chap">PAGES<span></span></div>' : ''}${PAGES.map((p, i) => (S.pages.includes(p.id) ? `<button class="mission" data-p="${i}"><small>${esc(p.t)}</small><b style="font-size:14px;font-style:italic">${esc(pageText(p).slice(0, 60))}…</b></button>` : p.when === undefined ? '<div class="mission lock"><small>Not yet found</small><b>— — —</b></div>' : '')).join('')}</div></div><div class="col"><div class="list" id="pg"><div class="empty">Pages turn up in crates, lockers and dead men's packs. Somebody wrote them down so they would not be lost.</div></div></div>`;
    this.click(body, '[data-v]', (b) => { const p = RESIDENTS.find((x) => x.id === b.dataset.v).voice; body.querySelector('#pg').innerHTML = `<div class="page" style="margin:0"><h5>${esc(p[0])}</h5><p>${esc(p[1])}</p></div>`; }, 'ui_tab');
    this.click(body, '[data-p]', (b) => { const p = PAGES[+b.dataset.p]; body.querySelector('#pg').innerHTML = `<div class="page" style="margin:0"><h5>${esc(p.t)}</h5><p>${esc(pageText(p))}</p></div>`; }, 'ui_tab');
  }

  // ------------------------------------------------------------ result
  // main.js endRaid asks this as a raid ends, before the save is written: a campaign night gets the debrief's numbers (camphub.js), anything else null
  campResult(res, out, raid, m, haul) { try { return this.hubx.missionEnd(res, out, raid, m, haul); } catch (e) { console.error(e); return null; } }
  result(r, done) {
    this.inStores = false; if (r.camp) return this.hubx.debrief(r, done);
    const good = r.ok; const rows = (r.list || []).map((s) => itemRow(s, '')).join('');
    const el = this.mount('panel hub result', `<div class="p-head"><h2 class="${good ? 'good' : 'bad'}">${r.head || (good ? (r.complete ? 'MISSION COMPLETE' : 'EXTRACTED') : r.taken ? 'TAKEN' : 'LOST ON THE SURFACE')}</h2><span class="sub">${esc(r.sub || '')}</span></div>
      <div class="cols"><div class="col"><h3><span>${r.col || (good ? 'BROUGHT HOME' : r.taken ? 'STILL IN YOUR HANDS' : 'SAVED IN YOUR SECURE POUCH')}</span><span>${r.value ? r.value + ' R VALUE' : ''}</span></h3><div class="list">${rows || `<div class="empty">${good ? 'You came back with empty hands. But you came back.' : 'Nothing. It all stayed up there.'}</div>`}</div></div>
      <div class="col"><div class="list">${r.rep ? `<div class="drep" id="drep"><h3><span>WHAT HAPPENED</span></h3>${r.rep.slice(1).map((x) => `<div class="dr${x[0] === 'NEXT TIME' ? ' tip' : ''}"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>` : ''}<div class="brief">${esc(r.text)}</div></div></div></div><div class="foot"><button class="x pri">${r.btn || (good ? 'GO BELOW' : r.taken ? 'OPEN YOUR EYES' : 'WAKE IN THE BURROW')}</button></div>`);
    this.click(el, '.x', done);
  }
  pause(resume, abandon) {
    const el = this.mount('panel glass', '<div class="dlg"><div class="who" style="color:var(--dim)">PAUSED — THE SURFACE WAITS</div><button class="x pri" data-a="r">RESUME</button><button class="x" data-a="s">SETTINGS</button><button class="x" data-a="m">FIELD MANUAL</button><button class="x" data-a="q">ABANDON RAID (lose everything carried)</button></div>');
    this.click(el, '[data-a]', (b) => { const a = b.dataset.a; if (a === 'r') { this.clear(); resume(); } else if (a === 's') this.settings(() => this.pause(resume, abandon)); else if (a === 'm') this.manual(() => this.pause(resume, abandon)); else this.confirm('Abandon the raid? Everything you are carrying will be lost.', () => { this.clear(); abandon(); }, () => this.pause(resume, abandon)); });
  }
  // The save as text (core/save.js exportText / importText). EXPORT shows it, selected, with a COPY button; IMPORT takes a
  // pasted text, says exactly why if it will not read, and asks before it replaces anything. The save that was replaced
  // is kept as the backup generation. After an import the game goes back to the title, on the new save.
  saveText(imp, back) {
    const app = this.app, txt = imp ? '' : app.save.exportText(), area = 'width:100%;height:7.5em;font:12px/1.35 ui-monospace,Menlo,monospace;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.25);color:#fff;padding:8px;box-sizing:border-box;resize:none;-webkit-user-select:text;user-select:text;word-break:break-all';
    const el = this.mount('panel glass', `<div class="dlg" id="savetx"><div class="who" style="color:var(--amber)">${imp ? 'IMPORT A SAVE' : 'YOUR SAVE, AS TEXT'}</div><p class="line" style="font-size:14px">${imp ? 'Paste a save that was exported from HARROW. It replaces the save on this device: the campaign, the stash, HQ Defense and your Raid account.' : 'Copy all of this and keep it somewhere safe. IMPORT, here or on another device, brings it back exactly.'}</p><textarea id="sv-t" style="${area}" spellcheck="false" autocomplete="off" autocapitalize="off" ${imp ? 'placeholder="HARROW1.…"' : 'readonly'}></textarea><p class="line" id="sv-m" style="font-size:13px;color:var(--dim);min-height:1.4em"></p><div class="foot"><button class="x" data-a="n">BACK</button>${imp ? '<button class="x pri" data-a="go">IMPORT</button>' : '<button class="x pri" data-a="cp">COPY</button>'}</div></div>`);
    const ta = el.querySelector('#sv-t'), msg = el.querySelector('#sv-m'); ta.value = txt; ta.onkeydown = ta.onkeyup = (e) => e.stopPropagation(); if (!imp) { msg.textContent = txt ? Math.ceil(txt.length / 1024) + ' KB' : 'The save could not be written out.'; ta.onfocus = () => ta.select(); }
    this.click(el, '[data-a=n]', back, 'ui_back');
    this.click(el, '[data-a=cp]', () => { ta.focus(); ta.select(); const done = (ok) => { msg.textContent = ok ? 'Copied.' : 'Select the text and copy it by hand.'; }; try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => done(document.execCommand('copy'))); else done(document.execCommand('copy')); } catch (e) { done(false); } });
    this.click(el, '[data-a=go]', () => { const t = ta.value, probe = app.save.checkText(t); if (probe) { msg.style.color = 'var(--red)'; msg.textContent = probe; app.audio.play('ui_error'); return; }
      this.confirm('Replace the save on this device with the one you pasted? The save here now is kept as a backup, once.', () => { const why = app.save.importText(t); if (why) { this.saveText(true, back); const m2 = this.cur.querySelector('#sv-m'); if (m2) { m2.style.color = 'var(--red)'; m2.textContent = why; } return; } this.hubx.imported(); app.applySettings(); if (app.pad) app.pad.applyTv(); app.toTitle(); app.hud.toast('Save imported'); }, () => this.saveText(true, back)); }, 'ui_confirm');
  }
  settings(back) {
    const s = this.S.settings, keep = this.cur && this.cur.querySelector('.set-list'), top = keep ? keep.scrollTop : 0; // (a tap redraws the screen: stay where the player had scrolled to)
    const canSave = this.app.mode === 'title' || this.app.mode === 'hub'; // (never with a raid in hand: what it would bring home belongs to the save that went up)
    const seg = (k, names, cur) => `<div class="seg" data-k="${k}">${names.map((n, i) => `<button class="${cur === i ? 'on' : ''}" data-v="${i}">${n}</button>`).join('')}</div>`;
    const row = (label, ctl, note) => `<div class="set"><span>${label}${note ? `<small>${note}</small>` : ''}</span>${ctl}</div>`, head = (t) => `<div class="set-h">${t}</div>`;
    const el = this.mount('panel glass', `<div class="p-head"><h2>SETTINGS</h2><span class="sub"></span><button class="x" data-a="b">BACK</button></div><div class="list set-list" style="margin-top:10px;max-width:680px">
      ${head('CONTROLS')}
      ${row('Aim assist', seg('assist', ['OFF', 'LOW', 'MEDIUM', 'HIGH'], s.assist | 0), 'Touch and controller. Machines and AI only, never other players.')}
      ${row('Auto-fire', seg('autoFire', ['OFF', 'ON'], s.autoFire ? 1 : 0), 'Touch: fires when the crosshair rests on a hostile in range.')}
      ${row('Ammo counter', seg('ammoExact', ['ESTIMATE', 'EXACT'], s.ammoExact ? 1 : 0), 'Estimate: no number on screen. Check the magazine (B, or tap the ammo readout) for a word: full, about half, low.')}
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
      ${canSave ? head('YOUR SAVE') + row('Keep a copy', '<button class="x" data-a="exp">EXPORT</button><button class="x" data-a="imp">IMPORT</button>', 'The whole save as text: copy it somewhere safe, or paste it on another device. It is written to this device after every change' + (this.app.save.ok ? '.' : ' — but this browser is refusing to store it right now: export a copy.')) : ''}
      <div class="set"><span style="color:var(--dim);font-size:12px">Controls — left thumb moves, right thumb looks. Hold FIRE and drag to track a target. Push the stick far forward to sprint. Keyboard: WASD, mouse, Shift sprint, C crouch, R reload, E use, Q medical, G throw, X next throwable, V hide (beside a vehicle, bin or locker), F swap, Tab pack, B check the magazine, J wounds, N map (if you carry one), H call wheel (with other runners).</span></div>
      <div class="set"><span style="color:var(--dim);font-size:12px">Wounds — the small figure by your health shows where you are hurt; tap it (or J) for what is wrong and what treats it. A bandage stops a light bleed; a heavy one needs a tourniquet or a trauma kit. A broken leg limps and cannot run, a broken arm shakes your aim: both need a splint. Painkillers hold pain off for a while. Drink on a long raid or your stamina shortens. Treating takes time, stops if you are hit, and is heard. Weight — past 20 kg you are slower and louder; past 44 kg you rattle and cannot run. Special rounds (subsonic, armour-piercing) are loaded by using them from the pack.</span></div>
      <div class="set"><span style="color:var(--dim);font-size:12px">${esc(PAD_HELP)} TV picture: Sharp draws more pixels and crisps the edges; Native draws at the screen's full resolution (hotter, and the game lowers it again by itself if the frame rate sags). To play on a TV: mirror the phone's screen (Control Centre → Screen Mirroring) or use a USB-C to HDMI cable, which has less lag, and pair a controller in Bluetooth settings.</span></div></div>`);
    el.querySelector('.set-list').scrollTop = top;
    this.click(el, '[data-a=b]', back, 'ui_back'); this.click(el, '[data-a=edit]', () => this.app.opts.edit(() => this.settings(back)));
    this.click(el, '[data-a=exp]', () => this.saveText(false, () => this.settings(back))); this.click(el, '[data-a=imp]', () => this.saveText(true, () => this.settings(back)));
    this.click(el, '.seg button', (b) => { const k = b.parentElement.dataset.k; s[k] = +b.dataset.v; if (k === 'gyro' && s.gyro) this.app.opts.gyroAsk(); this.app.applySettings(); if (this.app.pad) this.app.pad.applyTv(); this.app.save.save(); this.settings(back); }); // (gyroAsk here: iOS only grants motion from inside a tap)
    el.querySelectorAll('input[type=range]').forEach((inp) => { inp.oninput = () => { s[inp.dataset.k] = parseFloat(inp.value); this.app.applySettings(); }; inp.onchange = () => this.app.save.save(); });
  }
}
