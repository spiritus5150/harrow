// Game server test (run `npx wrangler dev --port 8787` in game/server first): accounts, squads, HQ rotation, stash, matchmaking, relay, PvP rules.
const URL_ = process.env.SERVER || 'http://127.0.0.1:8787';
let fails = 0; const ok = (c, msg, extra) => { console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 300) : '')); if (!c) fails++; };
const rid = () => Math.random().toString(36).slice(2, 12).padEnd(10, 'x');
const mk = (name) => { const id = rid(), key = rid(); const api = async (op, x = {}) => (await fetch(URL_ + '/api', { method: 'POST', body: JSON.stringify({ op, id, key, ...x }) })).json(); return { id, key, name, api }; };
const sock = (P, m) => new Promise((res, rej) => { const ws = new WebSocket(URL_.replace('http', 'ws') + '/match/' + m.id + '?id=' + P.id + '&t=' + m.ticket); const got = []; ws.onmessage = (e) => { const d = JSON.parse(e.data); got.push(d); if (d.k === 'hi') res({ ws, got, hi: d }); }; ws.onerror = () => rej(new Error('ws')); ws.onclose = () => rej(new Error('closed')); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const A = mk('Ash'), B = mk('Bo'), C = mk('Cy'), D = mk('Dee');
  let r = await A.api('hello', { name: 'Ash <b>!!' }); ok(r.ok && r.me.name === 'Ash b' && r.squad === null, 'hello makes an account and cleans the name', r.me);
  r = await (await fetch(URL_ + '/api', { method: 'POST', body: JSON.stringify({ op: 'state', id: A.id, key: 'wrongwrong' }) })).json(); ok(r.err === 'key', 'a wrong key is refused', r);
  r = await A.api('squad_new', { name: 'Night Owls' }); const code = r.squad.code; ok(/^[A-Z]{4}$/.test(code) && r.squad.members.length === 1 && r.squad.leader, 'create a squad with a four-letter code', r.squad);
  await B.api('hello', { name: 'Bo' }); r = await B.api('squad_join', { code }); ok(r.ok && r.squad.members.length === 2, 'a second player joins by code', r.squad && r.squad.members);
  r = await B.api('squad_join', { code: 'ZZZZ' }); ok(!!r.err, 'a bad code is refused', r);
  // stash
  r = await A.api('stash', { put: [['scrap', 20], ['cloth', 10], ['a9', 30], ['nope', 5], ['q_medicine', 1]] }); ok(r.squad.stash.scrap === 20 && r.squad.stash.a9 === 30 && !r.squad.stash.nope && !r.squad.stash.q_medicine && r.dv > 0 && r.squad.banked === r.dv, 'stash takes real items only and counts banked value', { stash: r.squad.stash, dv: r.dv });
  const banked = r.squad.banked; r = await B.api('stash', { take: [['a9', 50], ['scrap', 2]] }); ok(JSON.stringify(r.got) === '[["a9",30],["scrap",2]]' && !r.squad.stash.a9 && r.squad.banked < banked, 'a squadmate can take out, never more than is there', { got: r.got, banked: r.squad.banked });
  r = await A.api('up', { k: 'vault' }); ok(r.ok && r.squad.up.vault === 1 && r.squad.stash.scrap === 10 && r.squad.cap === 36, 'upgrade spends materials from the stash', { up: r.squad.up, stash: r.squad.stash });
  r = await A.api('up', { k: 'vault' }); ok(!!r.err, 'no materials, no upgrade', r);
  r = await A.api('room', { room: { banner: 3, light: 99, kit: 2, motto: 'Stay <low>' } }); ok(r.me.room.banner === 3 && r.me.room.light === 4 && r.me.room.motto === 'Stay low' && r.squad.rooms[A.id].kit === 2, 'room customisation is stored and clamped', r.me.room);
  // matchmaking
  r = await A.api('find', { map: 'suburb' }); const mA = r.match; ok(mA && mA.slot >= 0 && mA.slot < 4 && r.squad.hq.slot === mA.slot && r.squad.hq.day === r.day, 'find a raid: the squad gets today\'s HQ', mA);
  r = await B.api('find', { map: 'suburb' }); const mB = r.match; ok(mB.id === mA.id && mB.slot === mA.slot && mB.seed === mA.seed, 'a squadmate lands in the same raid and HQ', mB);
  await C.api('hello', { name: 'Cy' }); r = await C.api('find', { map: 'forest' }); const mC = r.match; ok(r.squad && r.squad.members.length === 1 && mC.map === 'suburb', 'a solo player gets a squad of one; an unreleased map falls back to the live one', { map: mC.map, slot: mC.slot });
  ok(mC.slot !== mA.slot ? mC.id === mA.id : mC.id !== mA.id, 'another squad shares the raid only if its HQ is free there', { a: [mA.id, mA.slot], c: [mC.id, mC.slot] });
  const slots = new Set([mA.slot, mC.slot]); for (let i = 0; i < 6; i++) { const X = mk('x' + i); await X.api('hello', { name: 'x' + i }); const q = await X.api('find', {}); slots.add(q.match.slot); } ok(slots.size === 4, 'HQ assignments spread over all four bases', [...slots]);
  // relay
  r = await sock(A, { id: mA.id, ticket: 'nope' }).then(() => 'in', () => 'refused'); ok(r === 'refused', 'no ticket, no entry', r);
  const sa = await sock(A, mA); ok(sa.hi.me === A.id && sa.hi.host === null && sa.hi.seed === mA.seed && sa.hi.left > 1400 && sa.hi.roster.length === 1, 'first player in: no host yet, clock running', sa.hi);
  sa.ws.send(JSON.stringify({ k: 'p', patch: { g: { s: 'raid', host: 1, rid: mA.id }, p: [1, 2, 3] } })); await wait(200);
  const sb = await sock(B, mB); await wait(300); ok(sb.hi.host === A.id && sb.got.some((m) => m.k === 'p' && m.from === A.id && m.patch.p && m.patch.p[2] === 3) && sa.got.some((m) => m.k === 'roster' && m.roster.length === 2), 'second player is told who hosts the AI and gets the first one\'s state', { host: sb.hi.host });
  let sc = null; if (mC.id === mA.id) sc = await sock(C, mC); else { await D.api('hello', { name: 'Dee' }); for (let i = 0; i < 12 && !sc; i++) { const X = mk('y' + i); await X.api('hello', { name: 'y' + i }); const q = await X.api('find', {}); if (q.match.id === mA.id) { sc = await sock(X, q.match); sc.P = X; } } }
  ok(!!sc, 'a rival squad is in the same raid'); const cid = sc.hi.me;
  sb.ws.send(JSON.stringify({ k: 'e', data: { t: 'shot', d: { x: 1 } } })); sb.ws.send(JSON.stringify({ k: 'e', data: { t: 'dmg', d: { d: 5 }, to: A.id } })); await wait(300);
  ok(sa.got.some((m) => m.k === 'e' && m.data.t === 'shot' && m.from === B.id) && sc.got.some((m) => m.k === 'e' && m.data.t === 'shot') && sa.got.some((m) => m.k === 'e' && m.data.t === 'dmg') && !sc.got.some((m) => m.k === 'e' && m.data.t === 'dmg'), 'events go to everyone, or only to the player named');
  sa.ws.send(JSON.stringify({ k: 'e', data: { t: 'pvp', d: { d: 9999 }, to: B.id } })); sa.ws.send(JSON.stringify({ k: 'e', data: { t: 'pvp', d: { d: 9999, h: 1 }, to: cid } })); await wait(300);
  const pv = sc.got.find((m) => m.k === 'e' && m.data.t === 'pvp'); ok(!sb.got.some((m) => m.k === 'e' && m.data.t === 'pvp') && pv && pv.data.d.d === 160 && pv.from === A.id, 'PvP damage: never on a squadmate, capped per hit', pv && pv.data);
  sc.ws.send(JSON.stringify({ k: 'e', data: { t: 'died', d: { by: A.id } } })); await wait(500); const kf = sa.got.find((m) => m.k === 'kills'); r = await A.api('state'); ok(kf && kf.by === A.id && kf.of === cid && r.squad.kills === 1 && r.me.kills === 1 && r.squad.pts > 0, 'a kill is announced and scored for the squad', { kf, pts: r.squad.pts });
  sb.ws.close(); await wait(400); ok(sa.got.some((m) => m.k === 'bye' && m.from === B.id), 'leaving is announced');
  r = await A.api('claim', { match: mA.id, i: 0 }); const r2 = await A.api('claim', { match: mA.id, i: 0 }); ok(r.ok && r.paid && !!r2.err, 'a contract pays once', { paid: r.paid, again: r2.err });
  r = await A.api('lb'); ok(r.top.length >= 1 && r.top.some((x) => x.mine && x.name === 'Night Owls') && /^\d{4}-\d{2}$/.test(r.season), 'leaderboard lists this season\'s squads', r.top.slice(0, 2));
  r = await C.api('scav'); r2.x = await C.api('scav'); ok(r.ok && !!r2.x.err, 'scavenger runs have a cooldown');
  r = await B.api('squad_leave'); ok(r.squad === null, 'leave a squad');
  sa.ws.close(); sc.ws.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
