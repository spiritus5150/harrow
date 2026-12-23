// Thin transport for two-player co-op. In a published artifact it uses the platform's live "room";
// on localhost it falls back to BroadcastChannel so two tabs can be tested against each other.
import { Peer } from 'peerjs';
const TOPIC = 'co';
const MAX_ROOM = 4; // players in one room
const PREFIX = 'harrow-coop-v2-', ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O
const qs = (k) => { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } };
export class Net {
  constructor() { this.ok = false; this.me = null; this.handlers = {}; this.pres = {}; this.q = []; this.sent = 0; this.peerCb = null; this.dev = null; this.room = null; this._peers = []; this.p2p = false; this.peer = null; this.hub = null; this.conns = new Map(); this.rp = new Map(); this.code = null; this.hosting = false; this.hubRx = 0; }
  async init() {
    try {
      if (window.claude && window.claude.use) {
        const room = await window.claude.use('room'); if (!room) return false; this.room = room;
        room.on(TOPIC, (m) => { if (m.isMe) return; this._recv(m.data, m.peer); }, () => { this.ok = false; });
        room.onPeers((ch) => { for (const p of ch.peers) if (p.isMe && p.sameTab) this.me = p.peer; this._peers = ch.peers.filter((p) => !(p.isMe && p.sameTab) && p.kind === 'viewer').map((p) => ({ id: p.peer, pres: p.presence || {} })); for (const p of ch.left) this._left(p.peer); this.peerCb && this.peerCb(); }, () => { this.ok = false; });
        this.ok = true;
      } else if (typeof BroadcastChannel !== 'undefined' && /^(localhost|127\.)/.test(location.hostname) && !qs('p2p')) {
        const bc = this.dev = new BroadcastChannel('harrow-coop'); this.me = 'dev' + Math.random().toString(36).slice(2, 9); const seen = new Map();
        bc.onmessage = (ev) => { const m = ev.data; if (!m || m.from === this.me) return;
          if (m.k === 'p') { seen.set(m.from, { id: m.from, pres: m.pres, at: performance.now() }); this._peers = [...seen.values()]; this.peerCb && this.peerCb(); }
          else if (m.k === 'bye') { seen.delete(m.from); this._peers = [...seen.values()]; this._left(m.from); this.peerCb && this.peerCb(); }
          else if (m.k === 'e') this._recv(m.data, m.from); };
        setInterval(() => { bc.postMessage({ k: 'p', from: this.me, pres: this.pres }); const now = performance.now(); let ch = false; for (const [k, v] of seen) if (now - v.at > 60000) { seen.delete(k); this._left(k); ch = true; } if (ch) { this._peers = [...seen.values()]; this.peerCb && this.peerCb(); } }, 500);
        window.addEventListener('pagehide', () => bc.postMessage({ k: 'bye', from: this.me }));
        this.ok = true;
      }
      else if (typeof RTCPeerConnection !== 'undefined') this.p2p = true; // plain web host: peer-to-peer with a room code
    } catch (e) { this.ok = false; }
    if (this.ok || this.p2p) setInterval(() => this._flush(), 50);
    if (this.p2p) { setInterval(() => this._beat(), 2000); window.addEventListener('pagehide', () => { if (!this.peer) return; if (this.hosting) for (const [, x] of this.conns) this._tx(x.c, { k: 'bye', from: this.me }); else if (this.hub) this._tx(this.hub, { k: 'bye' }); }); }
    return this.ok;
  }
  // ---- peer-to-peer rooms (WebRTC data channels; a public broker only introduces the players).
  // A star: everyone connects to the player who opened the room, who passes messages and presence between the others.
  get linked() { return this.hosting ? this.conns.size > 0 : !!this.hub; }
  _peerOpts() { const o = { debug: 0 }; const sig = /^(localhost|127\.)/.test(location.hostname) && qs('sig'); if (sig) { const [h, pt] = sig.split(':'); o.host = h; o.port = +pt || 9000; o.path = '/'; o.secure = false; } return o; }
  _refresh(cb) { this._peers = [...this.rp].map(([id, pres]) => ({ id, pres })); if (cb && this.peerCb) this.peerCb(); }
  _merge(id, patch) { const pres = { ...(this.rp.get(id) || {}) }; const out = {}; for (const k of ['g', 'p', 'w']) if (k in patch) { out[k] = patch[k]; if (patch[k] === null) delete pres[k]; else pres[k] = patch[k]; } this.rp.set(id, pres); this._refresh('g' in out); return out; }
  _tx(c, m) { try { c.send(m); } catch (e) { /* closing */ } }
  // position and world updates are absolute, so on a slow link a stale one is dropped rather than queued behind the others
  _txState(c, m) { const dc = c.dataChannel; if (!('g' in m.patch) && dc && dc.bufferedAmount > 24000) return; this._tx(c, m); }
  p2pHost() {
    this.p2pLeave(); const code = Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
    return new Promise((res, rej) => { let done = false; const peer = this.peer = new Peer(PREFIX + code, this._peerOpts());
      const to = setTimeout(() => { if (!done) { done = true; this.p2pLeave(); rej(new Error('timeout')); } }, 15000);
      peer.on('open', (id) => { if (done) return; done = true; clearTimeout(to); this.me = id; this.code = code; this.hosting = true; this.ok = true; this.peerCb && this.peerCb(); res(code); });
      peer.on('connection', (c) => c.on('open', () => { if (this.peer !== peer) return; if (this.conns.size >= MAX_ROOM - 1) { this._tx(c, { k: 'full' }); setTimeout(() => { try { c.close(); } catch (e) { /* gone */ } }, 500); return; } this._admit(c); }));
      peer.on('error', (e) => { if (!done) { done = true; clearTimeout(to); this.p2pLeave(); rej(e); } }); });
  }
  _admit(c) { // room host: a new player
    const id = c.peer; this.conns.set(id, { c, rx: performance.now() }); this._tx(c, { k: 'p', from: this.me, patch: this.pres }); for (const [o, pres] of this.rp) this._tx(c, { k: 'p', from: o, patch: pres }); this.rp.set(id, {}); this._refresh(true);
    c.on('data', (m) => { const e = this.conns.get(id); if (!e || e.c !== c || !m || typeof m !== 'object') return; e.rx = Math.max(e.rx, performance.now());
      if (m.k === 'bye') { this._kick(id); return; }
      if (m.k === 'h' && m.hold) e.rx = performance.now() + 70000;
      if (m.k === 'p' && m.patch && typeof m.patch === 'object') { const patch = this._merge(id, m.patch); for (const [o, x] of this.conns) if (o !== id) this._txState(x.c, { k: 'p', from: id, patch }); }
      else if (m.k === 'e' && m.data && typeof m.data === 'object') { const to = m.data.to; if (to && to !== this.me) { const x = this.conns.get(to); if (x) this._tx(x.c, { k: 'e', from: id, data: m.data }); } else { if (!to) for (const [o, x] of this.conns) if (o !== id) this._tx(x.c, { k: 'e', from: id, data: m.data }); this._recv(m.data, id); } } });
    const gone = () => { const e = this.conns.get(id); if (e && e.c === c) this._kick(id); }; c.on('close', gone); c.on('error', gone);
  }
  _kick(id) { const e = this.conns.get(id); if (!e) return; this.conns.delete(id); this.rp.delete(id); try { e.c.close(); } catch (x) { /* gone */ } for (const [, x] of this.conns) this._tx(x.c, { k: 'bye', from: id }); this._left(id); this._refresh(true); }
  p2pJoin(raw) {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (code.length !== 4) return Promise.reject(new Error('code'));
    this.p2pLeave();
    return new Promise((res, rej) => { let done = false; const peer = this.peer = new Peer(this._peerOpts()); const fail = (e) => { if (done) return; done = true; clearTimeout(to); this.p2pLeave(); rej(e); };
      const to = setTimeout(() => fail(new Error('timeout')), 20000);
      peer.on('open', (id) => { this.me = id; const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        c.on('data', (m) => { if (this.peer !== peer || !m || typeof m !== 'object') return; this.hubRx = Math.max(this.hubRx, performance.now() + (m.k === 'h' && m.hold ? 70000 : 0));
          if (!done) { if (m.k === 'full') { fail(new Error('full')); return; } done = true; clearTimeout(to); this.hub = c; this.code = code; this.ok = true; this._tx(c, { k: 'p', patch: this.pres }); res(code); }
          const from = typeof m.from === 'string' ? m.from : null; if (!from || from === this.me) return;
          if (m.k === 'p' && m.patch && typeof m.patch === 'object') this._merge(from, m.patch); else if (m.k === 'e') this._recv(m.data, from); else if (m.k === 'bye') { if (from === c.peer) { this.p2pLeave(); return; } this.rp.delete(from); this._left(from); this._refresh(true); } });
        const gone = () => { if (this.peer !== peer) return; if (!done) fail(new Error('closed')); else this.p2pLeave(); }; c.on('close', gone); c.on('error', gone); });
      peer.on('error', (e) => fail(e)); });
  }
  // about to block this device for a while (building a level): ask the room not to count the silence as a disconnect
  busy() { if (!this.p2p) return; if (this.hosting) for (const [, x] of this.conns) this._tx(x.c, { k: 'h', from: this.me, hold: 1 }); else if (this.hub) this._tx(this.hub, { k: 'h', hold: 1 }); }
  _beat() { const now = performance.now(); if (this.hosting) { for (const [id, e] of [...this.conns]) { this._tx(e.c, { k: 'h', from: this.me }); if (now - e.rx > 25000) this._kick(id); } } else if (this.hub) { this._tx(this.hub, { k: 'h' }); if (now - this.hubRx > 25000) this.p2pLeave(); } }
  p2pLeave() { const p = this.peer, ids = [...this.rp.keys()]; this.peer = null; this.hub = null; this.conns = new Map(); this.rp = new Map(); this._peers = []; this.code = null; this.hosting = false; this.q.length = 0; if (this.p2p) this.ok = false; for (const id of ids) this._left(id); if (p) { try { p.destroy(); } catch (e) { /* gone */ } } this.peerCb && this.peerCb(); }
  _p2pSend(m) { if (this.hosting) { if (m.to) { const x = this.conns.get(m.to); if (x) this._tx(x.c, { k: 'e', from: this.me, data: m }); } else for (const [, x] of this.conns) this._tx(x.c, { k: 'e', from: this.me, data: m }); } else if (this.hub) this._tx(this.hub, { k: 'e', data: m }); }
  _p2pPres(patch) { if (this.hosting) { for (const [, x] of this.conns) this._txState(x.c, { k: 'p', from: this.me, patch }); } else if (this.hub) this._txState(this.hub, { k: 'p', patch }); }
  _left(id) { const h = this.handlers.left; if (h) h({}, id); }
  _recv(data, from) { if (!data || typeof data !== 'object') return; if (data.to && data.to !== this.me) return; const h = this.handlers[data.t]; if (h) { try { h(data.d || {}, from); } catch (e) { console.warn('net handler', data.t, e); } } }
  on(type, fn) { this.handlers[type] = fn; }
  off(type) { delete this.handlers[type]; }
  peers() { return this._peers; }
  // queued, rate limited (the room allows roughly 40 messages a second including presence)
  // `to` is a peer's id. Anything else (a function, once) cannot cross the wire and would vanish without a word, so it is said aloud.
  // A queue that backs up gives up what the next one replaces or nobody misses; a thing said once (a join's answer, a mission's beats) is only lost when even that leaves 3000 waiting.
  send(t, d, to) {
    if (!this.ok) return; if (to && typeof to !== 'string') { console.error('net: not a peer id', t, typeof to); return; }
    const q = this.q; if (q.length > 600 && q.length % 40 === 0) { let k = 0, cut = 0; for (let i = 0; i < q.length; i++) { const m = q[i]; if (cut < 80 && (m.t === 'shot' || m.t === 'noise' || (m.t === 'dir' && m.d && m.d.k === 'n'))) cut++; else q[k++] = m; } q.length = k; if (k > 3000) q.splice(0, 40); }
    q.push(to ? { t, d, to } : { t, d });
  }
  _flush() { let n = 0; const now = performance.now(); this.tok = Math.min(20, (this.tok || 0) + (now - (this.flT || now)) * 0.02); this.flT = now; // the live room allows about 40 sends a second: spend at most 20 a second on events, however rarely this timer fires
    const max = this.room ? Math.floor(this.tok) : 60; if (this.room) this.tok -= Math.min(max, this.q.length); if (this.p2p && !this.linked) { this.q.length = 0; return; } while (this.q.length && n < max) { const m = this.q.shift(); n++; try { if (this.p2p) this._p2pSend(m); else if (this.room) { const p = this.room.emit(TOPIC, m); if (p && p.catch) p.catch(() => {}); } else if (this.dev) this.dev.postMessage({ k: 'e', from: this.me, data: m }); } catch (e) { /* dropped */ } } }
  presence(patch) { Object.assign(this.pres, patch); for (const k in patch) if (patch[k] === null) delete this.pres[k]; if (!this.ok) return; try { if (this.p2p) this._p2pPres(patch); else if (this.room) { const p = this.room.presence(patch); if (p && p.catch) p.catch(() => {}); } else if (this.dev && (patch.p || patch.w)) this.dev.postMessage({ k: 'p', from: this.me, pres: this.pres }); } catch (e) { /* ignore */ } }
}
