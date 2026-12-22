// Open-world lobby: callsign, squad (create / join by code), today's HQ, map choice, the kind of raid (PvP or Co-op, full
// or Quick), find a raid, scavenger run, the week's war effort, standings.
// Names and squad names come from other players: they only ever reach the page through textContent.
import { OPEN_MAPS, MAP0, HQ_NAMES, SQUAD_COL, SQUAD_MAX, HQ_UP, WAR, warLine } from '../game/opendata.js';
import { ITEMS } from '../game/data.js';
import { Home, DEFS, DEF_KEYS } from '../game/home.js';

const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
export class Lobby {
  constructor(app) { this.app = app; this.api = app.api; this.map = MAP0; this.msg = ''; this.lb = null; this.timer = null; this.el = null; this.busy = ''; }
  get S() { return this.app.save.data.open; }
  close() { clearInterval(this.timer); this.timer = null; this.el = null; }
  async open() {
    const app = this.app; this.close(); this.el = app.menus.mount('panel glass lobby', ''); this.render();
    if (!this.api.ok) return;
    this.busy = 'Raising the server…'; this.render(); const r = await this.api.call('hello', { name: this.S.name || '' }); this.busy = ''; if (r.err) this.msg = r.err; else if (!this.S.name) this.S.name = r.me.name; app.save.save(); this.render();
    this.api.call('lb').then((x) => { if (x && x.ok) { this.lb = x; this.render(); } });
    this.timer = setInterval(async () => { if (!this.el || !this.el.isConnected) { this.close(); return; } if (document.hidden || this.busy || this.typing()) return; const x = await this.api.call('state'); if (x && x.ok && this.el && !this.typing()) this.render(); }, 10000);
  }
  typing() { const a = document.activeElement; return !!a && a.tagName === 'INPUT' && !!this.el && this.el.contains(a); }
  async act(label, op, x, after) { if (this.busy) return; const app = this.app; this.busy = label; this.msg = ''; this.render(); const r = await this.api.call(op, x); this.busy = ''; if (r.err) { this.msg = r.err; app.audio.play('ui_error'); } else if (after) after(r); if (this.el && this.el.isConnected) this.render(); return r; }
  render() {
    const el = this.el; if (!el || !el.isConnected) return; const app = this.app, A = app.audio, st = this.api.state, sq = st && st.squad; el.textContent = '';
    const click = (b, fn) => { b.onclick = () => { A.unlock(); A.play('ui_click', { vol: 0.7 }); fn(); }; return b; };
    const head = mk('div', 'p-head'); head.appendChild(mk('h2', '', 'RAID')); head.appendChild(mk('span', 'sub', 'Sixteen runners · four crews · PvP or Co-op · raid bosses · one sweep')); head.appendChild(click(mk('button', 'x', 'BACK'), () => { this.close(); app.toTitle(); })); el.appendChild(head);
    const cols = mk('div', 'cols'); el.appendChild(cols); const L = mk('div', 'col'), R = mk('div', 'col'); cols.appendChild(L); cols.appendChild(R);
    const box = (parent, title) => { const b = mk('div', 'brief'); if (title) b.appendChild(mk('h4', '', title)); parent.appendChild(b); return b; };
    const input = (ph, val, max, up) => { const i = mk('input', 'room-in'); i.type = 'text'; i.placeholder = ph; i.value = val || ''; i.maxLength = max; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocorrect', 'off'); if (up) i.autocapitalize = 'characters'; i.onkeydown = (e) => e.stopPropagation(); i.onkeyup = (e) => e.stopPropagation(); return i; };
    if (!this.api.ok) { const b = box(L, 'Not online yet'); b.appendChild(mk('div', 'meta', window.claude ? 'Raid needs a game server, and a page shared this way cannot reach one. Open the web app version of HARROW to play it.' : 'The Raid server has not been switched on yet. The story and four-player co-op are unaffected.')); return; }
    if (this.busy || this.msg) { const m = mk('div', 'lob-msg' + (this.busy ? '' : ' bad'), this.busy || this.msg); el.insertBefore(m, cols); }
    // ---- who you are
    { const b = box(L, 'Callsign'); const row = mk('div', 'room-row'); const i = input('Your name', this.S.name, 16); row.appendChild(i); row.appendChild(click(mk('button', 'x', 'SET'), () => { this.S.name = i.value.trim(); app.save.save(); this.act('Writing your name on the board…', 'hello', { name: this.S.name }, (r) => { this.S.name = r.me.name; app.save.save(); }); })); b.appendChild(row); }
    // ---- squad
    { const b = box(L, sq ? 'Squad · ' + sq.name : 'Squad');
      if (sq) { const code = mk('div', 'room-code', sq.code); b.appendChild(code); b.appendChild(mk('div', 'meta', 'Give this code to up to ' + (SQUAD_MAX - 1) + ' friends. Everything banked goes into one shared stash.'));
        const list = mk('div', 'lob-mem'); sq.members.forEach((m, k) => list.appendChild(mk('span', k === 0 ? 'lead' : '', String(m.name).slice(0, 16)))); b.appendChild(list);
        const hq = sq.hq && st.day === sq.hq.day ? sq.hq.slot : null; const hl = mk('div', 'meta', hq === null ? 'Today\'s HQ is drawn when you first deploy. It is yours until midnight Pacific; tomorrow you are moved.' : 'Today\'s HQ: ' + HQ_NAMES[hq] + ' — yours until midnight Pacific.'); if (hq !== null) hl.style.borderLeft = '3px solid ' + SQUAD_COL[hq], hl.style.paddingLeft = '8px'; b.appendChild(hl);
        const kinds = Object.keys(sq.stash || {}).length; const ups = Object.keys(HQ_UP).map((k) => HQ_UP[k].n + ' ' + ((sq.up && sq.up[k]) | 0)).join(' · '); b.appendChild(mk('div', 'meta', 'Stash: ' + kinds + '/' + sq.cap + ' shelves · ' + (sq.banked || 0) + ' rations banked · ' + (sq.pts || 0) + ' points this season'));
        b.appendChild(mk('div', 'meta', ups)); { const hm = sq.home || {}; const H = new Home(null, { pid: st.me.id, c: hm.c, r: hm.r }), S = H.state(); b.appendChild(mk('div', 'meta', 'Home defence: ' + DEF_KEYS.map((k) => DEFS[k].n + ' ' + S.lv[k]).join(' · ') + '. ' + H.when() + ' Give materials at the flag in your HQ.')); } const top = Object.keys(sq.stash || {}).filter((k) => ITEMS[k]).sort((a, c) => ITEMS[c].v * sq.stash[c] - ITEMS[a].v * sq.stash[a]).slice(0, 6).map((k) => sq.stash[k] + ' ' + ITEMS[k].n).join(', '); if (top) b.appendChild(mk('div', 'meta', 'In the vault: ' + top + (kinds > 6 ? '…' : '')));
        const row = mk('div', 'room-row'); row.appendChild(click(mk('button', 'x', 'LEAVE SQUAD'), () => app.menus.confirm('Leave ' + sq.name + '? The stash stays with the squad.', () => { this.open().then(() => this.act('Leaving…', 'squad_leave')); }, () => this.open()))); b.appendChild(row); }
      else { b.appendChild(mk('div', 'meta', 'Go in alone, or run with up to three friends. A squad shares an HQ, a stash and a score.')); const row = mk('div', 'room-row'); row.appendChild(click(mk('button', 'x pri', 'CREATE A SQUAD'), () => this.act('Founding a squad…', 'squad_new', { name: '' }))); const i = input('CODE', '', 4, true); row.appendChild(i); row.appendChild(click(mk('button', 'x', 'JOIN'), () => this.act('Knocking…', 'squad_join', { code: i.value }))); b.appendChild(row); } }
    // ---- where
    { const b = box(R, 'Map'); const row = mk('div', 'lob-maps'); for (const k in OPEN_MAPS) { const M = OPEN_MAPS[k]; const c = mk('button', 'lob-map' + (this.map === k ? ' on' : '') + (M.live ? '' : ' soon')); c.appendChild(mk('b', '', M.n)); c.appendChild(mk('span', '', M.live ? M.sub : M.sub.split(' · ')[0] + ' · not open yet')); click(c, () => { if (M.live) { this.map = k; this.render(); } else { this.msg = M.n + ' is still being built.'; this.render(); } }); row.appendChild(c); } b.appendChild(row); }
    { const b = box(R, 'Deploy'); const S = this.S, pve = !!S.pve, quick = !!S.quick;
      // two switches, four kinds of raid; each kind has rooms of its own on the server
      const pick = (opts) => { const row = mk('div', 'lob-maps'); row.style.marginBottom = '8px'; for (const [on, k, title, sub, set] of opts) { const c = mk('button', 'lob-map' + (on ? ' on' : '')); c.dataset.k = k; c.appendChild(mk('b', '', title)); c.appendChild(mk('span', '', sub)); click(c, () => { set(); app.save.save(); this.render(); }); row.appendChild(c); } b.appendChild(row); };
      pick([[!pve, 'pvp', 'RAID · PVP', 'Other crews can shoot you', () => { S.pve = false; }], [pve, 'pve', 'RAID · CO-OP (PVE)', 'No runner can hurt another', () => { S.pve = true; }]]);
      pick([[!quick, 'full', 'FULL · 45 MIN', 'The whole Reach', () => { S.quick = false; }], [quick, 'quick', 'QUICK · 15 MIN', 'One corner of it', () => { S.quick = true; }]]);
      b.appendChild(mk('div', 'meta', (quick ? 'Fifteen minutes on one slice of the Reach, closed off by a burning cordon, with the four compounds at its corners. One raid boss walks in about half way.' : 'Forty-five minutes on one great map: Ashgrove town in the middle, Hollow Pines to the east, Kestrel Ridge to the west. Raid bosses walk in as the clock runs.') + (pve ? ' Co-op: every runner is on your side. Nobody can shoot anybody, nobody is ever WANTED, and anyone can pull anyone back up; the Scavengers and the machines are as dangerous as ever. Points banked here count for three quarters.' : ' Loot it, fight or avoid the other crews, the Scavengers and the machines.') + ' Bank what you find inside your own walls; bring a boss down and its alien tech can be built into your HQ. Die and your pack stays where you fell; you wake at your HQ with the free kit. When the sweep comes, anything not banked is gone.'));
      const row = mk('div', 'room-row'); row.appendChild(click(mk('button', 'x pri', 'FIND A RAID'), () => app.deployOpen(this.map, false)));
      const wait = st ? Math.max(0, 15 * 60000 - (st.now - (st.me.scavAt || 0))) : 0; const sb = mk('button', 'x' + (wait ? ' lock' : ''), wait ? 'SCAVENGER RUN · ' + Math.ceil(wait / 60000) + ' min' : 'SCAVENGER RUN'); row.appendChild(click(sb, () => { if (wait) { this.msg = 'The Scavengers will not take you again so soon.'; this.render(); } else app.deployOpen(this.map, true); })); b.appendChild(row);
      b.appendChild(mk('div', 'meta', 'Scavenger run: go in with a random gun, dressed as one of them. The Scavengers leave you alone until you shoot one. One life, no HQ; slip out through a tunnel hatch and whatever you carry goes to your squad\'s stash.')); }
    // ---- the war effort: one goal a week for every runner on the server
    if (st && st.war) { const w = st.war, b = box(R, 'The war effort · week ' + String(w.week).slice(-2)), f = Math.max(0, Math.min(1, w.pts / (w.goal || 1))); b.classList.add('lob-war');
      const bar = mk('div', 'lob-bar'); bar.style.cssText = 'height:10px;border:1px solid rgba(255,255,255,.25);border-radius:5px;overflow:hidden;margin:6px 0'; const fill = mk('div'); fill.style.cssText = 'height:100%;width:' + Math.round(f * 100) + '%;background:' + (f >= 1 ? '#8fca72' : '#e2b36b'); bar.appendChild(fill); b.appendChild(bar);
      b.appendChild(mk('div', 'meta', warLine(w))); b.appendChild(mk('div', 'meta', 'Every raid counts, PvP or Co-op, full or Quick: ' + WAR.tripod + ' for a Tripod, ' + (WAR.tripod + WAR.boss) + ' for a raid boss, ' + WAR.free + ' for each captive freed, once somebody from that raid has banked. Meet the goal and every runner gets supplies in their squad stash next week.'));
      const paid = this.api.paid; if (paid) { const m = mk('div', 'meta', 'Last week\'s goal was met. Your share is in the squad stash: ' + Object.keys(paid.items || {}).map((k) => paid.items[k] + ' ' + (ITEMS[k] ? ITEMS[k].n : k)).join(', ') + '.'); m.style.color = '#cfe3c4'; b.appendChild(m); }
      else if (w.last && w.last.done && !sq) b.appendChild(mk('div', 'meta', 'Last week\'s goal was met. Create or join a squad to collect your share.'));
      else if (w.last) b.appendChild(mk('div', 'meta', 'Last week: ' + w.last.pts + (w.last.done ? ' — goal met.' : ' — short of the goal.'))); }
    { const b = box(R, 'Season ' + (this.lb ? this.lb.season : '') + ' · standings'); const top = this.lb ? this.lb.top : null; if (!top) b.appendChild(mk('div', 'meta', 'Listening…')); else if (!top.length) b.appendChild(mk('div', 'meta', 'Nobody has banked anything yet this season.')); else top.slice(0, 8).forEach((r, k) => { const row = mk('div', 'lob-lb' + (r.mine ? ' mine' : '')); row.appendChild(mk('span', 'k', String(k + 1))); row.appendChild(mk('span', 'n', String(r.name).slice(0, 20))); row.appendChild(mk('span', 'p', (r.pts | 0) + ' pts' + (r.pve ? ' (' + (r.pve | 0) + ' co-op)' : '') + ' · ' + (r.kills | 0) + ' kills')); b.appendChild(row); });
      b.appendChild(mk('div', 'meta', 'Stash, upgrades and points reset when the month turns. Your bunk does not.')); }
  }
}
