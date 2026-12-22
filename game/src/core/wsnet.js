// Open-world transport: the game server keeps accounts, squads and stashes (HTTP) and relays one raid's traffic (WebSocket).
// WsNet has the same surface as Net (core/net.js), so the co-op layer runs on either.
import { clock } from '../game/home.js';
const qs = (k) => { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } };
const local = () => /^(localhost|127\.)/.test(location.hostname);
// The deployed game server (game/server, `npx wrangler deploy`). On localhost a local `wrangler dev` is used instead.
export const SERVER_URL = 'https://harrow-server.spiritus5150.workers.dev';
export function serverUrl() {
  if (typeof window === 'undefined') return '';
  if (window.claude) return ''; // a published artifact cannot reach outside hosts
  const o = local() ? qs('srv') : null; if (o && /^https?:\/\/[a-z0-9.:-]+$/i.test(o)) return o;
  return local() ? 'http://127.0.0.1:8787' : SERVER_URL;
}
const rid = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); };

// Account + squad + stash calls. The device makes up its own id and key the first time and keeps them.
export class Api {
  constructor(store) { this.store = store; this.url = serverUrl(); this.state = null; this.busy = 0; }
  get ok() { return !!this.url; }
  ident() { const S = this.store; if (!S.id || !/^[a-z0-9]{8,24}$/.test(S.id)) { S.id = rid(12); S.key = rid(16); } return S; }
  async call(op, x = {}) {
    if (!this.url) return { err: 'Raid is not online yet.' }; const I = this.ident(); this.busy++;
    try { const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 12000); const r = await fetch(this.url + '/api', { method: 'POST', body: JSON.stringify({ op, v: 2, id: I.id, key: I.key, ...(clock.off ? { clk: clock.off } : {}), ...x }), signal: ctl.signal }); clearTimeout(to); const j = await r.json(); if (j && j.ok) { this.state = j; if (j.warPaid) this.paid = j.warPaid; if (j.insPaid) this.insPaid = j.insPaid; } /* (the war effort's reward is announced once: keep it for the lobby) */ return j && typeof j === 'object' ? j : { err: 'The server sent something unreadable.' }; }
    catch (e) { return { err: 'Could not reach the server. Check your signal.' }; } finally { this.busy--; }
  }
}

export class WsNet {
  constructor() { this.ok = false; this.ws = null; this.me = null; this.handlers = {}; this.pres = {}; this.rp = new Map(); this._peers = []; this.roster = []; this.kills = {}; this.hi = null; this.peerCb = null; this.onSys = null; this.sent = 0; this.rxT = 0; this.wsMode = true; this.sh = 0; this.srvHost = null; }
  connect(url, match, id) {
    return new Promise((res, rej) => {
      let done = false; const ws = this.ws = new WebSocket(url.replace(/^http/, 'ws') + '/match/' + match.id + '?id=' + encodeURIComponent(id) + '&t=' + encodeURIComponent(match.ticket));
      const to = setTimeout(() => { if (!done) { done = true; try { ws.close(); } catch (e) { /* gone */ } rej(new Error('timeout')); } }, 12000);
      ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (!m || typeof m !== 'object') return; this.rxT = performance.now();
        if (m.k === 'hi') { this.me = String(m.me); this.hi = m; this.sh = m.sh ? 1 : 0; this.srvHost = typeof m.host === 'string' ? m.host : null; /* (sh: this server says who runs the AI, here and in `host` messages; an older one leaves it to the devices) */ this.roster = Array.isArray(m.roster) ? m.roster : []; this.kills = m.kills && typeof m.kills === 'object' ? m.kills : {}; this.ok = true; if (!done) { done = true; clearTimeout(to); res(m); } return; }
        const from = typeof m.from === 'string' ? m.from : null;
        if (m.k === 'p' && from && from !== this.me && m.patch && typeof m.patch === 'object') { const pres = { ...(this.rp.get(from) || {}) }; for (const k of ['g', 'p', 'w']) if (k in m.patch) { if (m.patch[k] === null) delete pres[k]; else pres[k] = m.patch[k]; } this.rp.set(from, pres); this._peers = [...this.rp].map(([pid, pr]) => ({ id: pid, pres: pr })); }
        else if (m.k === 'e' && from && from !== this.me) this._recv(m.data, from);
        else if (m.k === 'bye' && from) { this.rp.delete(from); this._peers = [...this.rp].map(([pid, pr]) => ({ id: pid, pres: pr })); const h = this.handlers.left; if (h) h({}, from); }
        else if (m.k === 'roster' && Array.isArray(m.roster)) { this.roster = m.roster; this.onSys && this.onSys('roster', m); }
        else if (m.k === 'kills') { if (m.kills && typeof m.kills === 'object') this.kills = m.kills; this.onSys && this.onSys('kills', m); }
        else if (m.k === 'host') this.srvHost = typeof m.host === 'string' ? m.host : null;
        else if (m.k === 'over') this.onSys && this.onSys('over', m);
        else if (m.k === 'h' && typeof m.left === 'number') this.left = m.left; };
      ws.onclose = () => { const was = this.ok; this.ok = false; if (!done) { done = true; clearTimeout(to); rej(new Error('closed')); } else if (was && this.ws === ws) this.onSys && this.onSys('lost', {}); };
      ws.onerror = () => { /* onclose follows */ };
      this.beat = setInterval(() => this._tx({ k: 'h' }), 20000);
    });
  }
  close() { clearInterval(this.beat); const ws = this.ws; this.ws = null; this.ok = false; this.rp = new Map(); this._peers = []; if (ws) { try { ws.close(1000, 'bye'); } catch (e) { /* gone */ } } }
  _tx(m) { const ws = this.ws; if (!ws || ws.readyState !== 1) return; if (ws.bufferedAmount > 200000 && m.k === 'p' && !('g' in m.patch)) return; try { ws.send(JSON.stringify(m)); this.sent++; } catch (e) { /* closing */ } }
  _recv(data, from) { if (!data || typeof data !== 'object') return; const h = this.handlers[data.t]; if (h) { try { h(data.d && typeof data.d === 'object' ? data.d : {}, from); } catch (e) { console.warn('net handler', data.t, e); } } }
  on(type, fn) { this.handlers[type] = fn; }
  off(type) { delete this.handlers[type]; }
  peers() { return this._peers; }
  send(t, d, to) { if (!this.ok) return; this._tx({ k: 'e', data: to ? { t, d, to } : { t, d } }); }
  presence(patch) { Object.assign(this.pres, patch); for (const k in patch) if (patch[k] === null) delete this.pres[k]; if (this.ok) this._tx({ k: 'p', patch }); }
  busy() {}
  who(id) { return this.roster.find((r) => r.id === id) || null; }
}
