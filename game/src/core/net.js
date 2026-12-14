// Thin transport for two-player co-op. In a published artifact it uses the platform's live "room";
// on localhost it falls back to BroadcastChannel so two tabs can be tested against each other.
const TOPIC = 'co';
export class Net {
  constructor() { this.ok = false; this.me = null; this.handlers = {}; this.pres = {}; this.q = []; this.sent = 0; this.peerCb = null; this.dev = null; this.room = null; this._peers = []; }
  async init() {
    try {
      if (window.claude && window.claude.use) {
        const room = await window.claude.use('room'); if (!room) return false; this.room = room;
        room.on(TOPIC, (m) => { if (m.isMe) return; this._recv(m.data, m.peer); }, () => { this.ok = false; });
        room.onPeers((ch) => { for (const p of ch.peers) if (p.isMe && p.sameTab) this.me = p.peer; this._peers = ch.peers.filter((p) => !(p.isMe && p.sameTab) && p.kind === 'viewer').map((p) => ({ id: p.peer, pres: p.presence || {} })); for (const p of ch.left) this._left(p.peer); this.peerCb && this.peerCb(); }, () => { this.ok = false; });
        this.ok = true;
      } else if (typeof BroadcastChannel !== 'undefined' && /^(localhost|127\.)/.test(location.hostname)) {
        const bc = this.dev = new BroadcastChannel('harrow-coop'); this.me = 'dev' + Math.random().toString(36).slice(2, 9); const seen = new Map();
        bc.onmessage = (ev) => { const m = ev.data; if (!m || m.from === this.me) return;
          if (m.k === 'p') { seen.set(m.from, { id: m.from, pres: m.pres, at: performance.now() }); this._peers = [...seen.values()]; this.peerCb && this.peerCb(); }
          else if (m.k === 'bye') { seen.delete(m.from); this._peers = [...seen.values()]; this._left(m.from); this.peerCb && this.peerCb(); }
          else if (m.k === 'e') this._recv(m.data, m.from); };
        setInterval(() => { bc.postMessage({ k: 'p', from: this.me, pres: this.pres }); const now = performance.now(); let ch = false; for (const [k, v] of seen) if (now - v.at > 20000) { seen.delete(k); this._left(k); ch = true; } if (ch) { this._peers = [...seen.values()]; this.peerCb && this.peerCb(); } }, 500);
        window.addEventListener('pagehide', () => bc.postMessage({ k: 'bye', from: this.me }));
        this.ok = true;
      }
    } catch (e) { this.ok = false; }
    if (this.ok) setInterval(() => this._flush(), 50);
    return this.ok;
  }
  _left(id) { const h = this.handlers.left; if (h) h({}, id); }
  _recv(data, from) { if (!data || typeof data !== 'object') return; if (data.to && data.to !== this.me) return; const h = this.handlers[data.t]; if (h) { try { h(data.d || {}, from); } catch (e) { console.warn('net handler', data.t, e); } } }
  on(type, fn) { this.handlers[type] = fn; }
  off(type) { delete this.handlers[type]; }
  peers() { return this._peers; }
  // queued, rate limited (the room allows roughly 40 messages a second including presence)
  send(t, d, to) { if (!this.ok) return; if (this.q.length > 120) this.q.splice(0, 40); this.q.push(to ? { t, d, to } : { t, d }); }
  _flush() { let n = 0; while (this.q.length && n < 1) { const m = this.q.shift(); n++; try { if (this.room) { const p = this.room.emit(TOPIC, m); if (p && p.catch) p.catch(() => {}); } else if (this.dev) this.dev.postMessage({ k: 'e', from: this.me, data: m }); } catch (e) { /* dropped */ } } }
  presence(patch) { if (!this.ok) return; Object.assign(this.pres, patch); for (const k in patch) if (patch[k] === null) delete this.pres[k]; try { if (this.room) { const p = this.room.presence(patch); if (p && p.catch) p.catch(() => {}); } else if (this.dev && (patch.p || patch.w)) this.dev.postMessage({ k: 'p', from: this.me, pres: this.pres }); } catch (e) { /* ignore */ } }
}
