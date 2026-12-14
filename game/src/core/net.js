// Thin transport for two-player co-op. In a published artifact it uses the platform's live "room";
// on localhost it falls back to BroadcastChannel so two tabs can be tested against each other.
import { Peer } from 'peerjs';
const TOPIC = 'co';
const PREFIX = 'harrow-coop-v1-', ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O
const qs = (k) => { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } };
export class Net {
  constructor() { this.ok = false; this.me = null; this.handlers = {}; this.pres = {}; this.q = []; this.sent = 0; this.peerCb = null; this.dev = null; this.room = null; this._peers = []; this.p2p = false; this.peer = null; this.conn = null; this.code = null; this.hosting = false; this.lastRx = 0; }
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
        setInterval(() => { bc.postMessage({ k: 'p', from: this.me, pres: this.pres }); const now = performance.now(); let ch = false; for (const [k, v] of seen) if (now - v.at > 20000) { seen.delete(k); this._left(k); ch = true; } if (ch) { this._peers = [...seen.values()]; this.peerCb && this.peerCb(); } }, 500);
        window.addEventListener('pagehide', () => bc.postMessage({ k: 'bye', from: this.me }));
        this.ok = true;
      }
      else if (typeof RTCPeerConnection !== 'undefined') this.p2p = true; // plain web host: peer-to-peer with a room code
    } catch (e) { this.ok = false; }
    if (this.ok || this.p2p) setInterval(() => this._flush(), 50);
    if (this.p2p) setInterval(() => { const c = this.conn; if (!c) return; try { c.send({ k: 'h' }); } catch (e) { /* closing */ } if (performance.now() - this.lastRx > 15000) this._drop(); }, 2000);
    return this.ok;
  }
  // ---- peer-to-peer rooms (WebRTC data channel; a public broker only introduces the two players)
  _peerOpts() { const o = { debug: 0 }; const sig = /^(localhost|127\.)/.test(location.hostname) && qs('sig'); if (sig) { const [h, pt] = sig.split(':'); o.host = h; o.port = +pt || 9000; o.path = '/'; o.secure = false; } return o; }
  p2pHost() {
    this.p2pLeave(); const code = Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
    return new Promise((res, rej) => { let done = false; const peer = this.peer = new Peer(PREFIX + code, this._peerOpts());
      const to = setTimeout(() => { if (!done) { done = true; this.p2pLeave(); rej(new Error('timeout')); } }, 15000);
      peer.on('open', (id) => { if (done) return; done = true; clearTimeout(to); this.me = id; this.code = code; this.hosting = true; this.ok = true; this.peerCb && this.peerCb(); res(code); });
      peer.on('connection', (c) => { if (this.conn) { c.on('open', () => c.close()); return; } this._wire(c); });
      peer.on('error', (e) => { if (!done) { done = true; clearTimeout(to); this.p2pLeave(); rej(e); } }); });
  }
  p2pJoin(raw) {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (code.length !== 4) return Promise.reject(new Error('code'));
    this.p2pLeave();
    return new Promise((res, rej) => { let done = false; const peer = this.peer = new Peer(this._peerOpts()); const fail = (e) => { if (done) return; done = true; clearTimeout(to); this.p2pLeave(); rej(e); };
      const to = setTimeout(() => fail(new Error('timeout')), 20000);
      peer.on('open', (id) => { this.me = id; const c = peer.connect(PREFIX + code, { reliable: true }); this._wire(c, () => { if (done) return; done = true; clearTimeout(to); this.code = code; this.ok = true; res(code); }); });
      peer.on('error', (e) => fail(e)); });
  }
  _wire(c, onOpen) {
    const open = () => { if (this.peer !== c.provider) return; this.conn = c; this.lastRx = performance.now(); this._peers = [{ id: c.peer, pres: {} }]; try { c.send({ k: 'p', patch: this.pres }); } catch (e) { /* retried by the next presence */ } onOpen && onOpen(); this.peerCb && this.peerCb(); };
    if (c.open) open(); else c.on('open', open);
    c.on('data', (m) => { if (this.conn !== c || !m || typeof m !== 'object') return; this.lastRx = performance.now();
      if (m.k === 'p' && m.patch && typeof m.patch === 'object') { const pres = { ...this._peers[0].pres }; for (const k of ['g', 'p', 'w']) if (k in m.patch) { if (m.patch[k] === null) delete pres[k]; else pres[k] = m.patch[k]; } this._peers = [{ id: c.peer, pres }]; if ('g' in m.patch) this.peerCb && this.peerCb(); }
      else if (m.k === 'e') this._recv(m.data, c.peer); });
    c.on('close', () => { if (this.conn === c) this._drop(); }); c.on('error', () => { if (this.conn === c) this._drop(); });
  }
  _drop() { const c = this.conn; if (!c) return; this.conn = null; this._peers = []; try { c.close(); } catch (e) { /* gone */ } this._left(c.peer); if (!this.hosting) this.p2pLeave(); this.peerCb && this.peerCb(); }
  p2pLeave() { const c = this.conn, p = this.peer; this.conn = null; this.peer = null; this.code = null; this.hosting = false; this.q.length = 0; if (this.p2p) this.ok = false; if (c) { this._peers = []; try { c.close(); } catch (e) { /* gone */ } this._left(c.peer); } if (p) { try { p.destroy(); } catch (e) { /* gone */ } } this.peerCb && this.peerCb(); }
  _left(id) { const h = this.handlers.left; if (h) h({}, id); }
  _recv(data, from) { if (!data || typeof data !== 'object') return; if (data.to && data.to !== this.me) return; const h = this.handlers[data.t]; if (h) { try { h(data.d || {}, from); } catch (e) { console.warn('net handler', data.t, e); } } }
  on(type, fn) { this.handlers[type] = fn; }
  off(type) { delete this.handlers[type]; }
  peers() { return this._peers; }
  // queued, rate limited (the room allows roughly 40 messages a second including presence)
  send(t, d, to) { if (!this.ok) return; if (this.q.length > 120) this.q.splice(0, 40); this.q.push(to ? { t, d, to } : { t, d }); }
  _flush() { let n = 0; const max = this.p2p ? 30 : 1; if (this.p2p && !this.conn) { this.q.length = 0; return; } while (this.q.length && n < max) { const m = this.q.shift(); n++; try { if (this.conn) this.conn.send({ k: 'e', data: m }); else if (this.room) { const p = this.room.emit(TOPIC, m); if (p && p.catch) p.catch(() => {}); } else if (this.dev) this.dev.postMessage({ k: 'e', from: this.me, data: m }); } catch (e) { /* dropped */ } } }
  presence(patch) { Object.assign(this.pres, patch); for (const k in patch) if (patch[k] === null) delete this.pres[k]; if (!this.ok) return; try { if (this.conn) this.conn.send({ k: 'p', patch }); else if (this.room) { const p = this.room.presence(patch); if (p && p.catch) p.catch(() => {}); } else if (this.dev && (patch.p || patch.w)) this.dev.postMessage({ k: 'p', from: this.me, pres: this.pres }); } catch (e) { /* ignore */ } }
}
