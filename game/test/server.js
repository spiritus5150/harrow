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
  r = await A.api('find', { map: 'reach' }); const mA = r.match; ok(mA && mA.slot >= 0 && mA.slot < 4 && r.squad.hq.slot === mA.slot && r.squad.hq.day === r.day, 'find a raid: the squad gets today\'s HQ', mA);
  r = await B.api('find', { map: 'reach' }); const mB = r.match; ok(mB.id === mA.id && mB.slot === mA.slot && mB.seed === mA.seed, 'a squadmate lands in the same raid and HQ', mB);
  await C.api('hello', { name: 'Cy' }); r = await C.api('find', { map: 'nomap' }); const mC = r.match; ok(r.squad && r.squad.members.length === 1 && mC.map === 'reach', 'a solo player gets a squad of one; an unknown map falls back to the Reach', { map: mC.map, slot: mC.slot });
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
  // ---- home defence (the local server must run with `--var TEST:1`, which lets a test move the calendar)
  { const dow = (t) => { const d = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short' }).format(new Date(t)); return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(d); };
    const DAY = 86400000; let tue = 0; while (dow(Date.now() + tue) !== 1) tue += DAY; const sun = tue + 5 * DAY; const H = (P, clk, x) => P.api('home', { clk, ...x });
    r = await A.api('state', { clk: tue }); const pts0 = r.squad.pts, st0 = r.squad.stash; ok(r.squad.home === null || !Object.keys(r.squad.home.c).length, 'a squad starts with bare walls', r.squad.home);
    r = await H(A, tue, { a: 'give', k: 'wall', it: 'rebar', n: 8, src: 'pack' }); const wk = r.squad && r.squad.home ? Object.keys(r.squad.home.c)[0] : ''; ok(r.ok && /^\d{4}-\d\d-\d\d$/.test(wk) && r.squad.home.c[wk][A.id].d.wall === 48 && r.squad.home.c[wk][A.id].n === 'Ash b', 'materials from the pack go on the squad\'s ledger at the right worth', r.squad && r.squad.home);
    r = await H(A, tue, { a: 'give', k: 'wall', it: 'a9', n: 30, src: 'pack' }); r2.y = await H(A, tue, { a: 'give', k: 'nope', it: 'rebar', n: 1 }); ok(!!r.err && !!r2.y.err, 'things that are no use to a defence are refused', r.err);
    const have = st0.cloth || 0; r = await H(B, tue, { a: 'give', k: 'brace', it: 'cloth', n: have, src: 'stash' }); r2.z = await H(B, tue, { a: 'give', k: 'brace', it: 'cloth', n: 1, src: 'stash' }); ok(have > 0 && r.ok && !r.squad.stash.cloth && r.squad.home.c[wk][B.id].d.brace === have && !!r2.z.err, 'a squadmate gives out of the shared stash, never more than is there', { have, err: r2.z.err });
    r = await H(B, tue, { a: 'scout' }); ok(r.squad.home.c[wk][B.id].s === 1, 'scouting is written on the ledger');
    r = await H(A, tue, { a: 'resolve', held: 1 }); ok(r.ok && !r.squad.home.r[wk], 'a siege cannot be settled before Sunday', r.squad.home.r);
    r = await H(A, sun, { a: 'resolve', held: 1 }); ok(r.squad.home.r[wk] === 2 && r.squad.home.holds === 1 && r.squad.home.last.held && r.squad.home.last.pts === 360 && r.squad.pts === pts0 + 360 && r.squad.stash.a50 === (st0.a50 || 0) + 6 && r.squad.home.c[wk][A.id].f === 1, 'walls held on Sunday: recorded, season points and supplies paid once', { last: r.squad.home.last, pts: [pts0, r.squad.pts] });
    r = await H(B, sun, { a: 'resolve', held: 0 }); ok(r.ok && r.squad.home.r[wk] === 2 && r.squad.pts === pts0 + 360, 'a second report changes nothing');
    r = await H(A, sun, { a: 'give', k: 'wall', it: 'rebar', n: 2, src: 'pack' }); const wks = Object.keys(r.squad.home.c).sort(); ok(wks.length === 2 && wks[1] > wk && r.squad.home.c[wks[1]][A.id].d.wall === 12, 'after the siege, what is given goes toward next week', wks);
    const F = mk('Fen'); await F.api('hello', { name: 'Fen' }); await F.api('squad_new', { name: 'Thin Walls' }); await F.api('stash', { put: [['scrap', 40]] }); r = await H(F, tue, { a: 'give', k: 'wall', it: 'scrap', n: 1, src: 'stash' }); const fw = Object.keys(r.squad.home.c)[0];
    r = await F.api('state', { clk: tue + 7 * DAY }); ok(r.squad.home.r[fw] === 1 && r.squad.home.last && !r.squad.home.last.held && r.squad.stash.scrap === 39 - 3 && r.squad.home.last.lost === 3, 'walls left too weak fall by themselves when the week ends, and a tenth of the stash goes', { r: r.squad.home.r, scrap: r.squad.stash.scrap, last: r.squad.home.last }); }
  // ---- kinds of raid: Co-op (PvE) and Quick raids are rooms of their own; nobody is hurt or scored in a Co-op room
  { const DAY = 86400000, send = (s, t, d, to) => s.ws.send(JSON.stringify({ k: 'e', data: to ? { t, d, to } : { t, d } }));
    const P1 = mk('Pia'); await P1.api('hello', { name: 'Pia' }); r = await P1.api('find', { pve: 1 }); const e1 = r.match; ok(e1.pve === 1 && e1.quick === 0 && e1.len === 2700 && e1.id !== mA.id, 'a Co-op raid is a room of its own, still 45 minutes', e1);
    let s2 = null, X2 = null; for (let i = 0; i < 16 && !s2; i++) { const X = mk('pv' + i); await X.api('hello', { name: 'pv' + i }); const q = await X.api('find', { pve: 1 }); if (q.match.id === e1.id) { s2 = await sock(X, q.match); X2 = X; } }
    const s1 = await sock(P1, e1); ok(!!s2 && s1.hi.pve === 1 && s1.hi.quick === 0 && s1.hi.roster.length === 2, 'another crew joins the same Co-op room, and the room says what it is', { pve: s1.hi.pve, n: s1.hi.roster.length });
    send(s1, 'pvp', { d: 50 }, X2.id); await wait(300); send(s2, 'died', { by: P1.id }); await wait(500); const kf2 = s1.got.find((m) => m.k === 'kills'); r = await P1.api('state');
    ok(!s2.got.some((m) => m.k === 'e' && m.data.t === 'pvp') && kf2 && kf2.by === null && !kf2.bounty && r.me.kills === 0 && r.squad.kills === 0 && !Object.keys(kf2.pk).some((k) => kf2.pk[k] > 0), 'Co-op: no bullet is carried between runners, no kill is credited, nobody becomes wanted', kf2);
    r = await P1.api('stash', { put: [['jewelry', 4]], match: e1.id }); const want = Math.round(r.dv / 4 * 0.75); const lb = await P1.api('lb'); const row = lb.top.find((x) => x.mine);
    ok(r.dv > 0 && r.squad.pts === want && row && row.pve === want, 'points banked in a Co-op raid count for three quarters, and the board says how many came from Co-op', { dv: r.dv, pts: r.squad.pts, row });
    r = await P1.api('find', { quick: 1 }); const q1 = r.match; const r3 = await P1.api('find', { quick: 1, pve: 1 }); const q2 = r3.match;
    ok(q1.quick === 1 && q1.pve === 0 && q1.len === 900 && Math.abs(q1.ends - r.now - 900000) < 5000 && new Set([q1.id, q2.id, e1.id, mA.id]).size === 4 && q2.quick === 1 && q2.pve === 1 && q1.slot === e1.slot, 'a Quick Raid is fifteen minutes in a room of its own kind, PvP or Co-op; the HQ is the same one', { q1, q2: q2.id });
    const sq1 = await sock(P1, q1); ok(sq1.hi.quick === 1 && sq1.hi.pve === 0 && sq1.hi.left <= 900 && sq1.hi.left > 880, 'the Quick room runs a fifteen-minute clock', { left: sq1.hi.left }); sq1.ws.close(); s1.ws.close(); s2.ws.close();
    // ---- the war effort: a weekly tally for everybody, fed by the device that runs a raid's AI, counted when somebody banks
    r = await A.api('state', { goal: 12 }); const w0 = r.war; ok(/^\d{4}-W\d\d$/.test(w0.week) && w0.goal === 12 && w0.left > 0 && w0.left <= 7 * DAY && typeof w0.pts === 'number', 'the week\'s goal comes with every answer: ISO week, progress, time left', w0);
    send(sc, 'war', { k: 'tripod', n: 1 }); send(sa, 'war', { k: 'tripod', n: 50 }); send(sa, 'war', { k: 'tripod', n: 1 }); send(sa, 'war', { k: 'free', n: 99 }); send(sa, 'war', { k: 'boss' }); send(sa, 'war', { k: 'nonsense' }); await wait(600);
    r = await A.api('state', { goal: 12 }); ok(r.war.pts === w0.pts && !sc.got.some((m) => m.k === 'e' && m.data.t === 'war'), 'a raid\'s count is not on the board until somebody from it banks, and is never relayed', r.war);
    r = await (await fetch(URL_ + '/api', { method: 'POST', body: JSON.stringify({ op: 'm_stat', match: mA.id, secret: 'guessguessguess', war: { t: 8, b: 2, f: 24 } }) })).json(); ok(r.err === 'match', 'nobody outside the match can report for it', r);
    r = await A.api('stash', { put: [['scrap', 1]], match: mA.id, goal: 12 }); ok(r.war.t === w0.t + 1 && r.war.f === w0.f + 6 && r.war.pts === w0.pts + 5 + 6 + 10, 'banking puts it on the board: only the AI\'s device counted, one machine per report and no faster than they can fall, six captives a report', r.war);
    for (let i = 0; i < 10; i++) { send(sa, 'war', { k: 'tripod' }); send(sa, 'war', { k: 'boss' }); send(sa, 'war', { k: 'free', n: 6 }); await wait(340); } r = await A.api('claim', { match: mA.id, i: 1, goal: 12 });
    ok(r.ok && r.war.t === w0.t + 8 && r.war.f === w0.f + 24 && r.war.pts === w0.pts + 8 * 5 + 2 * 10 + 24, 'a raid\'s count is capped (8 machines, 2 bosses, 24 captives), and a paid contract also puts it on the board', r.war);
    r = await A.api('stash', { put: [['scrap', 1]], match: mA.id, goal: 12 }); const pts1 = r.war.pts; ok(pts1 === w0.pts + 84, 'nothing is counted twice', pts1);
    r = await A.api('state', { clk: 7 * DAY, goal: 1e9 }); const a0 = r.squad.stash.a556 || 0; // (moving the calendar may also settle a home-defence week, which can cost stash: read the stash after that)
    r = await A.api('state', { clk: 7 * DAY, goal: 12 }); ok(r.warPaid && r.warPaid.week === w0.week && r.warPaid.items.a556 === 30 && r.squad.stash.a556 === a0 + 30 && r.war.week !== w0.week && r.war.last.done && r.war.last.pts === pts1, 'the week after a goal is met, a runner who reports in gets supplies in the squad stash', { paid: r.warPaid, last: r.war.last });
    r = await A.api('hello', { clk: 7 * DAY, goal: 12 }); ok(!r.warPaid && r.squad.stash.a556 === a0 + 30, 'only once per account');
    r = await B.api('state', { clk: 7 * DAY, goal: 12 }); ok(r.warPaid && r.squad.stash.a556 === a0 + 60, 'each squadmate has their own share');
    const N = mk('Nel'); await N.api('hello', { name: 'Nel' }); r = await N.api('state', { clk: 7 * DAY, goal: 12 }); const r4 = await N.api('squad_new', { name: 'Late', clk: 7 * DAY, goal: 12 }); const r5 = await N.api('state', { clk: 7 * DAY, goal: 12 });
    ok(!r.warPaid && !r4.warPaid && r5.warPaid && r5.squad.stash.a556 === 30, 'a runner with no squad is paid once they have one', r5.warPaid);
    r = await C.api('state', { clk: 7 * DAY, goal: 1e9 }); ok(!r.warPaid && r.war.last && !r.war.last.done, 'a goal that was not met pays nothing', r.war.last); }
  r = await B.api('squad_leave'); ok(r.squad === null, 'leave a squad');
  sa.ws.close(); sc.ws.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
