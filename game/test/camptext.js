// The campaign's text data (src/game/campaign/{coop,lore,pages,hub}.js): ids, cross-references, length limits, co-op
// tokens, the endings over every combination of the five choices, the count's rule, and the page migration.
// Plain node, no browser, no server:   node test/camptext.js
// BIBLE=/path/to/BIBLE.md also lists every spoken line and page that is not word for word in the bible (information, not a failure).
const fs = require('fs'), path = require('path');
let fails = 0, passes = 0; const ok = (c, msg, extra) => { if (c) passes++; else fails++; if (!c || process.env.V) console.log((c ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 400) : '')); };
const words = (s) => String(s).split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
const dup = (a) => a.filter((x, i) => a.indexOf(x) !== i);
(async () => {
  const dir = path.join(__dirname, '..', 'src', 'game', 'campaign');
  const C = await import(path.join(dir, 'coop.js')), L = await import(path.join(dir, 'lore.js')), P = await import(path.join(dir, 'pages.js')), H = await import(path.join(dir, 'hub.js'));
  const { coopText, leftover, numWords, numDigits } = C;
  const MIDS = L.MISSION_ORDER.map((m) => m.id), isM = (id) => MIDS.includes(id), SP = L.SPEAKERS, FL = L.FLAGS, castIds = H.CAST.map((c) => c.id);
  // numbers a line may ask for, at the values that make the longest text
  const VARS = { boarded: 17, souls: 27, column: 23, freed: 450, crypt: 7, lost10: 27, n: 77, battery: 7, count: 9384 };
  const both = (s, f) => { for (const co of [false, true]) f(coopText(s, co, VARS), co); };

  // ---- coop.js
  ok(coopText('{the runner}', false) === 'the runner' && coopText('{the runner}', true) === 'the runners' && coopText('{The runner}', true) === 'The runners', 'swap: the runner -> the runners (capital kept)');
  ok(coopText('{a runner}', true) === 'two runners' && coopText('{the healthiest thing}', true) === 'the healthiest pair' && coopText('{your name}', true) === 'your names' && coopText('{one back}', true) === 'two backs' && coopText('{One.}', true) === 'Two.' && coopText('{One.}', false) === 'One.', 'swap: every row of the bible\'s table');
  ok(coopText('a{| b}', false) === 'a' && coopText('a{| b}', true) === 'a b' && coopText('{x|y}', false) === 'x', 'explicit {solo|co-op} variants');
  ok(coopText('{boarded} {boarded:w} {boarded:W}', false, { boarded: 17 }) === '17 seventeen Seventeen' && coopText('{count}', false, { count: 9384 }) === '9,384', 'numbers: digits, words, capital words');
  ok(coopText('{boarded}', false) === '{boarded}' && leftover(coopText('{boarded}', false, {})).length === 1, 'a number the save does not have is left visible');
  ok(numWords(0) === 'nought' && numWords(62) === 'sixty-two' && numWords(9384) === 'nine thousand three hundred and eighty-four' && numWords(1704) === 'one thousand seven hundred and four' && numWords(2004) === 'two thousand and four' && numDigits(450) === '450', 'numWords / numDigits');
  ok(Object.keys(C.COOP_VARIANTS).every((k) => C.coopVariant(k, false) && C.coopVariant(k, true) && !leftover(C.coopVariant(k, true)).length && !leftover(C.coopVariant(k, false)).length), 'every explicit variant resolves in both modes');
  ok(C.coopVariant('c14_odile_corner', true) === 'Two.' && C.coopVariant('c13_choice_alone', true) === 'The two of us.' && /sixty-two between you: one line on my board, and/.test(C.coopVariant('c01_odile_62', true)) && /healthiest pair/.test(C.coopVariant('c01_odile_healthy', true)), 'the bible\'s own co-op wordings come out');

  // ---- ids
  const uniq = (name, a) => ok(dup(a).length === 0 && a.every((x) => typeof x === 'string' && x), 'unique ids: ' + name, dup(a));
  uniq('MISSION_ORDER', MIDS); uniq('PAGES', P.PAGES.map((p) => p.id)); uniq('CAST', castIds); uniq('HUB_TALKS', H.HUB_TALKS.map((t) => t.id)); uniq('HUB_SCENES', H.HUB_SCENES.map((t) => t.id));
  uniq('EPITAPHS', H.EPITAPHS.map((t) => t.id)); uniq('WALL_UNNAMED', H.WALL_UNNAMED.map((t) => t.id)); uniq('ENDINGS', L.ENDINGS.map((t) => t.id)); uniq('HUB_PLACES', H.HUB_PLACES.map((t) => t.id)); uniq('talks+scenes', H.HUB_TALKS.map((t) => t.id).concat(H.HUB_SCENES.map((t) => t.id)));
  for (const s of H.HUB_SCENES.concat(H.HUB_TALKS)) if (s.choice) uniq('options of ' + s.id, s.choice.options.map((o) => o.id));
  ok(JSON.stringify(MIDS) === JSON.stringify(['c00', 'c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08', 'c09', 'c10', 'c11', 'c12', 'c13', 'c14', 'c15', 'c15b']), 'seventeen missions in order');
  ok(L.CAMPAIGN.id === 'smallest' && L.CAMPAIGN.title === 'THE SMALLEST THINGS' && L.CAMPAIGN.tagline === 'They do not hate us. They are clearing a field.', 'CAMPAIGN');

  // ---- the c15b rule
  { const a = L.missionOrder({ path: 'alone' }), c = L.missionOrder({ path: 'column' }), n = L.missionOrder({ path: 'north' }), u = L.missionOrder({});
    ok(a.join() === u.join() && a.join() === c.join() && a.includes('c14') && a.includes('c15') && !a.includes('c15b') && a.length === 16, 'main line: c14, c15, no c15b');
    ok(n[n.length - 1] === 'c15b' && !n.includes('c14') && !n.includes('c15') && n.length === 15 && L.nextMission('c13', { path: 'north' }) === 'c15b' && L.nextMission('c13', { path: 'alone' }) === 'c14' && L.nextMission('c15b', { path: 'north' }) === null, 'long road: c15b replaces c14 and c15'); }
  ok(L.CHAPTERS.length === 6 && L.CHAPTERS.every((c) => c.n && c.t && c.d && c.missions.every(isM)) && MIDS.every((id) => L.CHAPTERS.filter((c) => c.missions.includes(id)).length === 1) && L.MISSION_ORDER.every((m) => L.CHAPTERS[m.chapter].missions.includes(m.id)), 'six chapters; every mission in exactly one, and its chapter index agrees');

  // ---- cross references: speakers, flags, missions, cast
  const spk = [], flg = [], mis = [], cst = [];
  const condWalk = (c, where) => {
    if (c === undefined || c === null || typeof c === 'boolean') return; if (typeof c === 'function') { if (!Array.isArray(c.flags)) ok(false, 'a function condition names its flags: ' + where); else for (const f of c.flags) flg.push([f, where]); return; }
    if (Array.isArray(c)) return c.forEach((x) => condWalk(x, where));
    if (typeof c === 'string') { const s = c[0] === '!' ? c.slice(1) : c; if (s === 'coop') return; if (s.startsWith('done:')) return void mis.push([s.slice(5), where]); if (s.startsWith('place:')) return void ok(H.HUB_PLACES.some((p) => p.id === s.slice(6)), 'place exists: ' + s); return void flg.push([s, where]); }
    if (c.all) return condWalk(c.all, where); if (c.any) return condWalk(c.any, where); if (c.not !== undefined) return condWalk(c.not, where);
    if (c.done !== undefined) return void mis.push([c.done, where]); if (c.place !== undefined) return void ok(H.HUB_PLACES.some((p) => p.id === c.place), 'place exists: ' + c.place);
    if (c.alive !== undefined || c.here !== undefined) return void cst.push([c.alive ?? c.here, where]); if (c.flag !== undefined) return void flg.push([c.flag, where]);
    ok(false, 'unknown condition shape: ' + where, c);
  };
  const season = (t, where) => { if (t.after) mis.push([t.after, where]); if (t.until) mis.push([t.until, where]); if (t.from) mis.push([t.from, where]); condWalk(t.when, where); };
  const HUBLINES = []; // [text, where] of everything spoken in the shelter
  const lineWalk = (list, where) => { for (const l of list || []) { ok(Array.isArray(l) && typeof l[0] === 'string' && typeof l[1] === 'string' && l[1].length > 0, 'a line is [speaker, text]: ' + where, l); spk.push([l[0], where]); HUBLINES.push([l[1], where]); condWalk(l[2], where); } };
  for (const t of H.HUB_TALKS.concat(H.HUB_SCENES)) {
    season(t, t.id); lineWalk(t.lines, t.id); if (t.who !== undefined) cst.push([t.who, t.id]); if (t.gates) mis.push([t.gates, t.id]);
    if (t.page) ok(!!P.pageById(t.page), 'scene page exists: ' + t.page); for (const w of t.wall || []) ok(H.EPITAPHS.some((e) => e.id === w), 'scene wall entry exists: ' + w); if (t.fx) for (const k of Object.keys(t.fx)) if (k !== 'why') flg.push([k, t.id]);
    if (t.choice) { flg.push([t.choice.id, t.id]); lineWalk(t.choice.after, t.id); for (const o of t.choice.options) { condWalk(o.when, t.id); lineWalk(o.reply, t.id); for (const k of Object.keys(o.set || {})) flg.push([k, t.id]); ok(typeof o.t === 'string' && o.t && typeof o.log === 'string' && o.log, 'option has text and a journal line: ' + t.id + '/' + o.id); } }
  }
  for (const k of Object.keys(H.HUB_LINES)) lineWalk(H.HUB_LINES[k], 'HUB_LINES.' + k);
  for (const id of Object.keys(H.DEBRIEF_LINES)) { mis.push([id, 'DEBRIEF_LINES']); const d = H.DEBRIEF_LINES[id]; if (d) { lineWalk(d.ok, 'DEBRIEF ' + id); lineWalk(d.fail, 'DEBRIEF ' + id); } }
  lineWalk(L.PEN_START, 'PEN_START');
  for (const c of H.CAST) { season(c, 'CAST ' + c.id); spk.push([c.speaker, 'CAST ' + c.id]); ok(typeof c.n === 'string' && typeof c.role === 'string' && typeof c.bio === 'string' && c.bio && c.fates && Object.keys(c.fates).every((k) => ['alone', 'column', 'north', 'all'].includes(k)), 'cast entry is whole: ' + c.id); for (const k of Object.keys(c.fates)) if (Array.isArray(c.fates[k])) for (const r of c.fates[k]) condWalk(r.when, 'fates ' + c.id); }
  for (const id of Object.keys(H.HUB_STATES)) { cst.push([id, 'HUB_STATES']); for (const r of H.HUB_STATES[id]) condWalk(r.when, 'HUB_STATES ' + id); ok(H.HUB_STATES[id][H.HUB_STATES[id].length - 1].when === undefined, 'states end on a row that always holds: ' + id); }
  for (const a of H.HUB_AMBIENT) season(a, 'HUB_AMBIENT'); for (const p of H.HUB_PLACES) season(p, 'HUB_PLACES'); for (const l of H.HUB.lines) { flg.push([l.flag, 'HUB.lines']); season(l, 'HUB.lines'); }
  for (const e of H.EPITAPHS.concat(H.WALL_UNNAMED)) { season(e, 'wall ' + e.id); if (e.cast) cst.push([e.cast, 'EPITAPHS']); if (e.flag) flg.push([e.flag, 'wall']); }
  for (const p of P.PAGES) { mis.push([p.m, p.id]); condWalk(p.when, p.id); }
  for (const id of Object.keys(H.RECAPS)) mis.push([id, 'RECAPS']); for (const id of Object.keys(H.HUB_CHANGES)) { mis.push([id, 'HUB_CHANGES']); for (const o of H.HUB_CHANGES[id]) { condWalk(o.when, 'HUB_CHANGES ' + id); if (o.flag) flg.push([o.flag, 'HUB_CHANGES']); if ((o.do === 'lose' || o.do === 'save') && /^[a-z]+$/.test(o.who)) cst.push([o.who, 'HUB_CHANGES']); } }
  for (const id of Object.keys(L.NUMBERS.after)) mis.push([id, 'NUMBERS']); for (const m of L.MISSION_ORDER) { if (m.needs) flg.push([m.needs, 'needs ' + m.id]); condWalk(m.when, 'MISSION_ORDER'); }
  mis.push([L.FRAGMENT_LAST.after, 'FRAGMENT_LAST'], [L.TIPS_VOICE.until, 'TIPS_VOICE'], [L.ALT_RULE.with, 'ALT_RULE'], ...L.ALT_RULE.replaces.map((x) => [x, 'ALT_RULE'])); flg.push([L.ALT_RULE.flag, 'ALT_RULE']); spk.push([L.TIPS_VOICE.before, 'TIPS'], [L.TIPS_VOICE.after, 'TIPS']);
  for (const k of Object.keys(H.DECISIONS)) flg.push([k, 'DECISIONS']);
  { const bad = spk.filter(([s]) => !SP[s]); ok(bad.length === 0, 'every speaker referenced exists in SPEAKERS (' + spk.length + ' references)', bad); }
  { const bad = flg.filter(([f]) => !FL[f]); ok(bad.length === 0, 'every flag referenced exists in FLAGS (' + flg.length + ' references)', bad); }
  { const bad = mis.filter(([m]) => !isM(m)); ok(bad.length === 0, 'every mission referenced exists in MISSION_ORDER (' + mis.length + ' references)', bad); }
  { const bad = cst.filter(([c]) => !castIds.includes(c)); ok(bad.length === 0, 'every person referenced exists in CAST (' + cst.length + ' references)', bad); }
  ok(Object.values(SP).every((s) => typeof s.n === 'string' && typeof s.role === 'string' && /^#[0-9a-f]{6}$/.test(s.c)), 'speakers are { n, role, c }');
  ok(SP.odile.c === '#e2b36b' && SP.wren.c === '#7fd6e0' && SP.tomas.c === '#b8c4a0' && SP.you.c === '#d8d8d8' && SP.magpie.c === '#c9a24a' && SP.sys.c === '#9aa3ad' && SP.band.c === '#8f9a86', 'the seven existing speakers keep story.js\'s colours');
  for (const id of ['odile', 'tomas', 'wren', 'magpie', 'garrick', 'aubrey', 'amias', 'corin', 'halloran', 'ines', 'pell', 'linnet', 'you']) ok(!!SP[id], 'the bible\'s speaker id exists: ' + id);
  ok(MIDS.every((id) => id in H.RECAPS && id in H.DEBRIEF_LINES && id in H.HUB_CHANGES) && MIDS.filter((m) => m !== 'c00' && m !== 'c15' && m !== 'c15b').every((id) => id in L.NUMBERS.after), 'every mission has a recap, a debrief entry, its board changes and its numbers');
  ok(L.MISSION_ORDER.filter((m) => m.hub).every((m) => H.DEBRIEF_LINES[m.id] && H.DEBRIEF_LINES[m.id].ok.length && H.DEBRIEF_LINES[m.id].ok[H.DEBRIEF_LINES[m.id].ok.length - 1][2] === undefined), 'every mission that returns to the shelter has a debrief line that always holds');
  for (const [flag, sc] of [['boats', 'boat_list'], ['told', 'the_map'], ['path', 'last_road']]) { const s = H.HUB_SCENES.find((x) => x.id === sc); ok(s && s.choice && s.choice.id === flag && L.MISSION_ORDER.some((m) => m.needs === flag), 'a hub scene answers the flag a mission needs: ' + flag); }
  { const s = H.HUB_SCENES.find((x) => x.id === 'the_map'), o = s.choice.options; ok(s.must === true && s.gates === 'c11' && o[0].set.told === true && o[1].set.told === false && s.cards.length === 1, 'the map: cannot be left, gates c11, sets told true/false, ends on its card');
    const r = H.HUB_SCENES.find((x) => x.id === 'last_road').choice.options; ok(r.map((x) => x.id).join() === 'alone,column,north' && r[1].when === 'told' && !r[0].when && !r[2].when && FL.path.values.join() === 'alone,column,north', 'the last road: alone / column (only if told) / north');
    ok(H.HUB_SCENES.find((x) => x.id === 'boat_list').choice.options.map((x) => x.id).join() === FL.boats.values.join(), 'the boat list: children / sick / strong'); }

  // ---- flags
  for (const k of ['tookStencil', 'bale', 'vargas', 'boats', 'boarded', 'saved', 'souls', 'told', 'battery', 'thresher', 'rations', 'c12pct', 'crypt', 'amias', 'choirKilled', 'path', 'column', 'freed', 'count', 'truce']) ok(FL[k] && ['bool', 'number', 'enum'].includes(FL[k].type) && 'def' in FL[k] && FL[k].set && FL[k].read && (FL[k].type !== 'enum' || FL[k].values.length >= 2), 'flag from the production summary: ' + k);
  ok(L.trust({}) === 0 && L.trust({ vargas: true, boats: 'children', truce: true, crypt: 3, c12pct: 85 }) === 5 && L.trust({ vargas: false, boats: 'sick', truce: false, crypt: 2, c12pct: 84 }) === 0, 'trust is 0–5');
  ok(L.columnSize({ told: false, souls: 30 }) === 0 && L.columnSize({ told: true, souls: 30, crypt: 2 }) === 12 && L.columnSize({ told: true, souls: 30, crypt: 2, vargas: true, boats: 'children', truce: true }) === 21 && L.columnSize({ told: true, souls: 14 }) === 11, 'column: everyone grown if told and trusted, else twelve (or all there are)');

  // ---- numbers
  ok(L.NUMBERS.countSeq.every(L.countValid) && L.NUMBERS.countSeq.every((v, i, a) => i === 0 || v < a[i - 1]) && L.NUMBERS.countSeq[L.NUMBERS.countSeq.length - 1] === 0, 'the count only goes down, always a multiple of twelve, to nought');
  ok(MIDS.every((id) => L.countAfter(id) === null || (L.countValid(L.countAfter(id)) && L.NUMBERS.countSeq.includes(L.countAfter(id)))) && L.countAfter('c01') === null && L.countAfter('c02') === 9384 && L.countAfter('c13') === 408 && L.countAfter('c14') === 0, 'the board\'s count after each mission');
  ok(Object.keys(H.HUB_CHANGES).every((id) => H.HUB_CHANGES[id].filter((o) => o.do === 'count').every((o) => o.n === L.countAfter(id))), 'HUB_CHANGES sets the same counts as NUMBERS');
  ok(L.soulsFixed({ vargas: true }).c04 === 63 && L.soulsFixed({ vargas: false }).c04 === 57 && L.soulsFixed({ vargas: true }).c06 === 42 && L.soulsFixed({}).c06 === 36 && H.HUB.souls === 62 && H.HUB.rations === 9 && H.HUB.count === null && H.HUB.day === 41, 'souls: 62; 63 or 57 after the fever; 42 or 36 after the boats');
  { let lo = 99, hi = 0; for (const boats of ['children', 'sick', 'strong']) for (const vargas of [true, false]) { const st = L.c10Stair({ boats, vargas }); hi = Math.max(hi, L.c10Souls(st)); lo = Math.min(lo, L.c10Souls(L.NUMBERS.c10.escortMin[boats])); ok(L.c10Dead({ vargas, souls: L.c10Souls(st) }) === (vargas ? 40 : 34) - st, 'c10 names to read: ' + boats + '/' + vargas); }
    ok(lo === 14 && hi === 35, 'c10 souls run 14–35', [lo, hi]); }
  ok(L.freedFor(0) === 60 && L.freedFor(3) === 450 && L.freedFor(9) === 450, 'freed: 60–450');

  // ---- lengths
  const lim = (s, n, what) => both(s, (t, co) => ok(t.length <= n, what + ' <= ' + n + ' chars' + (co ? ' (co-op)' : ''), [t.length, t]));
  const card = (s, what) => both(s, (t, co) => ok(words(t) <= 60, what + ' <= 60 words' + (co ? ' (co-op)' : ''), [words(t), t]));
  for (const [t, where] of HUBLINES) lim(t, 160, 'hub line (' + where + ')');
  for (const a of H.HUB_AMBIENT) lim(a.t, 160, 'ambient line'); for (const id of Object.keys(H.HUB_STATES)) for (const r of H.HUB_STATES[id]) lim(r.t, 90, 'state (' + id + ')');
  for (const s of H.HUB_SCENES.concat(H.HUB_TALKS)) if (s.choice) for (const o of s.choice.options) { lim(o.t, 90, 'choice text'); if (o.note) lim(o.note, 90, 'choice cost line'); lim(o.log, 240, 'choice journal line'); }
  for (const e of H.EPITAPHS) lim(e.epi, 160, 'epitaph'); for (const p of H.HUB_PLACES) lim(p.line, 240, 'place line'); for (const c of H.CAST) { lim(c.role, 60, 'cast role'); lim(c.bio, 160, 'cast bio'); }
  lim(H.haulLine(11, 1.8), 90, 'haul toast'); ok(H.haulLine(11, 1.8) === '11 kg of food. The Burrow eats for 1.8 more days.', 'the haul line reads as the bible\'s example');
  for (const c of L.INTRO_CARDS) card(c, 'intro card'); for (const s of H.HUB_SCENES) for (const c of s.cards || []) card(c, 'scene card (' + s.id + ')'); for (const id of Object.keys(H.RECAPS)) card(H.RECAPS[id], 'recap ' + id);
  for (const c of L.CHAPTERS) lim(c.d, 90, 'chapter subline'); for (const l of L.LOADING) lim(l, 120, 'loading line'); for (const f of L.fragments({ c15: 1 })) lim(f, 160, 'long-wave fragment');
  for (const k of Object.keys(L.RESIDENT_VOICES)) lim(L.RESIDENT_VOICES[k], 160, 'resident voice'); for (const k of Object.keys(H.DECISIONS)) for (const o of Object.keys(H.DECISIONS[k])) lim(H.DECISIONS[k][o], 240, 'decision line');
  for (const p of P.PAGES) { both(p.x, (t, co) => ok(words(t) <= 80, 'page ' + p.id + ' <= 80 words' + (co ? ' (co-op)' : ''), words(t))); lim(p.t, 60, 'page title'); ok(typeof p.where === 'string' && p.where.length > 3 && Number.isInteger(p.n), 'page has a placement hint and an order: ' + p.id); }
  ok(L.INTRO_CARDS.length === 5 && L.INTRO.before.length === 2 && L.INTRO.after.length === 3 && L.FRAGMENTS.length === 9 && L.fragments({}).length === 9 && L.fragments({ c15: 1 }).length === 10 && L.LOADING_NEW.length === 4 && L.LOADING.length === 18, 'five intro cards (2 + 3), nine fragments and a tenth after c15, eighteen loading lines');

  // ---- pages
  ok(P.PAGES.length === 51 && P.PAGE_COUNT === 50 && new Set(P.PAGES.map((p) => p.n)).size === 50 && P.PAGES.every((p, i, a) => i === 0 || p.n >= a[i - 1].n) && P.PAGES[0].n === 1 && P.PAGES[50].n === 50 && P.PAGES.every((p) => /^P\d\d(b)?$/.test(p.id)), 'fifty pages in order (P14 has two texts)');
  ok(P.pageById('P14').when === 'vargas' && P.pageById('P14b').when === '!vargas' && P.pageById('P14b').m === 'c10' && P.pageById('P48').when.eq === 'wren', 'the conditional pages carry their conditions');
  ok(/^17 of the ticks/.test(P.pageText('P21', false, { boarded: 17 }).split('tick. ')[1]) && /5 the runners, if they are back\.$/.test(P.pageText('P38', true)) && /5 the runner, if they are back\.$/.test(P.pageText('P38', false)), 'P21 reads the boarded number; P38 swaps the runner');
  ok(P.PAGE_THREADS.every((t) => t.pages.every((id) => !!P.pageById(id))) && P.pagesIn('c08').join() === 'P29,P30,P31', 'page threads and pagesIn');
  { const m = P.migratePages([0, 4, 'P07', 12, 'P07', 'nope', 'P14b', -1, 2.5], [4, 30]); ok(m.pages.join() === 'P07,P14b' && m.pagesOld.join() === '4,30,0,12' && P.pagesFound(['P14', 'P14b', 'P01', 3]) === 2 && P.PAGE_MIGRATION.rule.length >= 4, 'migration: ids stay, old positions move aside, nothing read by position', m); }

  // ---- endings over every combination of the five choices (and the two minor ones, and co-op)
  { let n = 0, bad = 0; const seen = new Set();
    for (const vargas of [true, false]) for (const boats of ['children', 'sick', 'strong']) for (const saved of ['wren', 'halloran']) for (const told of [true, false]) for (const path of ['alone', 'column', 'north']) for (const truce of [true, false]) for (const amias of ['exposed', 'spared', 'killed']) for (const coop of [false, true]) {
      const flags = { vargas, boats, saved, told, path, truce, amias, boarded: 14 + (n % 7), freed: 60 + 130 * (n % 4), column: path === 'column' ? 12 + (n % 20) : 0 }, e = L.endingFor(flags), cards = e.cards({ flags }, coop); n++;
      const want = path === 'alone' ? 12 : path === 'column' ? 13 : 7;
      const good = e.id === path && Array.isArray(cards) && cards.length >= 3 && cards.length === want && cards.every((c) => typeof c === 'string' && c && !leftover(c).length && words(c) <= 60 && !/\*/.test(c)) && /^HARROW\n\n/.test(cards[cards.length - 1]) && cards.join('|').includes(String(flags.boarded));
      if (!good) { bad++; if (bad < 4) ok(false, 'ending', { flags, coop, n: cards.length, long: cards.filter((c) => words(c) > 60), left: cards.filter((c) => leftover(c).length) }); }
      seen.add(cards.join('|'));
    }
    ok(bad === 0, 'endings: ' + n + ' combinations, each the right number of finished cards (12 / 13 / 7), every card <= 60 words, no tokens left'); ok(seen.size >= 400, 'the combinations really differ', seen.size); }
  { const f = { vargas: true, boats: 'children', saved: 'wren', told: true, path: 'alone', truce: true, amias: 'spared', boarded: 19, freed: 450, column: 0 }, a = L.ENDING.smallest.cards({ flags: f }, false), b = L.ENDING.smallest.cards(f, true);
    ok(/^Nobody learned your name\. Wren called you a runner\. Odile wrote the runner, and then the date\./.test(a[10]) && /^Nobody learned your names\. Wren called you the runners\. Odile wrote the runners, and then the date\.\n\nYou live at the edge of things, the two of you, by your own choice/.test(b[10]), 'ending I card 11: solo and co-op wording', [a[10], b[10]]);
    ok(/^450 people walked out/.test(a[2]) && /^19 of the Burrow's children/.test(a[3]) && /^Pell Varga/.test(a[4]) && /^Wren read out/.test(a[5]) && /north bank/.test(a[6]) && /rang it for an hour\.\n\nCorin washed/.test(a[7]) && /^Garrick walked out/.test(a[8]) && /another story, with guns in it\.$/.test(a[9]) && /Somebody had to carry them in\.$/.test(a[11]), 'ending I: the cards in the bible\'s order');
    const h = L.ENDING.smallest.cards({ flags: { ...f, saved: 'halloran' } }); ok(/It took him the winter\. In the spring he knocked at the set-room.*Wren let him in\.$/.test(a[7]) && /It took him the winter\. He sits with his sister most evenings\./.test(h[7]) && h.length === a.length, 'Corin and Wren meet, on his card, whichever way she lived', [a[7], h[7]]);
    const c = L.ENDING.column.cards({ flags: { ...f, path: 'column', column: 23 } }); ok(/Pen Eleven, row four/.test(c[2]) && /^Odile counted 23 into the baskets and 23 out/.test(c[10]) && /room of your own/.test(c[11]) && /carried in together\.$/.test(c[12]), 'ending II: its own cards 3, 11, 12, 13');
    const r = L.ENDING.road.cards({ flags: { ...f, path: 'north' } }, true), r1 = L.ENDING.road.cards({ flags: { ...f, path: 'north' } }, false); ok(/^19 of the Burrow's children[^]*\n\nNorth of the river they tell it differently/.test(r[4]) && /^The two of you harmed nobody after Day 79/.test(r[5]) && /^You harmed nobody after Day 79/.test(r1[5]) && /kept them from everyone you could\.$/.test(r[6]), 'ending III: boats card with the light on the point; co-op card 6');
    const e = L.ENDING.smallest.cards(null), e2 = L.ENDING.road.cards(undefined, true), e3 = L.ENDING.column.cards({}); ok(e.length >= 3 && e2.length >= 3 && e3.length >= 3 && e.concat(e2, e3).every((x) => !leftover(x).length), 'endings survive an empty save', [e.length, e2.length, e3.length]);
    ok(L.endingFor({}).id === 'alone' && L.ENDINGS.every((x) => x.n && x.d && x.title && typeof x.cards === 'function') && L.ENDING.smallest.id === 'alone' && L.ENDING.column.id === 'column' && L.ENDING.road.id === 'north', 'ENDINGS in the gallery\'s shape; ENDING by the campaign\'s keys'); }

  // ---- hubFor: a session's resolved copy
  for (const coop of [false, true]) { const R = H.hubFor(coop, { souls: 27, vargas: true, saved: 'wren' }), map = R.HUB_SCENES.find((s) => s.id === 'the_map'), pair = map.lines.filter((l) => /pair of you on my map/.test(l[1]));
    ok(pair.length === (coop ? 1 : 0) && pair.every((l) => l.length === 2), 'the map: "One of you or both" is said only in co-op (' + coop + ')');
    { const k = map.lines.findIndex((l) => l[0] === 'you'), lr = R.HUB_SCENES.find((s) => s.id === 'last_road').lines, am = ['exposed', 'spared', 'killed'].map((v) => lr.filter((l) => l[2] && l[2].flag === 'amias' && l[2].eq === v).length); ok(k > 0 && map.lines[k][1] === 'Tomas.' && !map.lines.slice(0, k).some((l) => /Tomas/.test(l[1])) && am.join() === '1,1,1', 'the map: the runner says the name before anyone else does; the last road: one line for each thing done with Brother Amias', am); }
    ok(R.HUB_SCENES.find((s) => s.id === 'last_road').choice.options[0].t === (coop ? 'The two of us.' : 'Alone.') && /I can count (one|two)\.$/.exec(R.HUB_SCENES.find((s) => s.id === 'last_road').choice.options[0].reply[0][1])[1] === (coop ? 'two' : 'one'), 'the last road: "Alone." / "The two of us."');
    ok(R.HUB_SCENES.find((s) => s.id === 'names_c10').lines[0][1] === 'Fifteen.', 'names after c10: the number is worked out and said in words', R.HUB_SCENES.find((s) => s.id === 'names_c10').lines[0]);
    const strs = []; const walk = (v) => { if (typeof v === 'string') strs.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk(R);
    ok(strs.length > 300 && strs.every((s) => !leftover(s).length), 'hubFor(' + coop + '): no token left in ' + strs.length + ' strings', strs.filter((s) => leftover(s).length).slice(0, 3));
    ok(R.CAST.length === H.CAST.length && R.HUB_TALKS.length === H.HUB_TALKS.length && R.HUB_SCENES.every((s, i) => s.id === H.HUB_SCENES[i].id) && typeof R.HUB_SCENES.find((s) => s.id === 'last_road').lines.find((l) => /worse queues/.test(l[1]))[2][1] === 'function', 'hubFor keeps ids, order and conditions'); }
  ok(H.debriefLine('c01', true, {}, true)[1].includes('between you') && !H.debriefLine('c01', true, {}, false)[1].includes('between you') && H.debriefLine('c03', true, { bale: true })[1].includes('And the bale') && H.debriefLine('c03', true, {})[1].includes('No bale') && H.debriefLine('c04', true, { vargas: true })[1].includes('Sixty-six') && H.debriefLine('c04', true, { vargas: false })[1].includes('a look') && H.debriefLine('c13', true, { crypt: 7 })[1].includes('seven strangers') && H.debriefLine('c13', true, { crypt: 1 })[1].includes('one stranger who') && !H.debriefLine('c13', true, { crypt: 0 })[1].includes('stranger') && H.debriefLine('c07', true, {}) === null && H.debriefLine('c02', false, {}) === null, 'debriefLine picks by outcome');
  ok(H.recap('c00', true).includes('Twelve of you') && H.recap('c00', false).includes('Eleven of you') && H.recap('nope') === '', 'recap resolves');

  // ---- nothing in braces survives anywhere, in either mode; and the old name is gone
  const all = []; const walkAll = (v, d) => { if (d > 12) return; if (typeof v === 'string') all.push(v); else if (Array.isArray(v)) v.forEach((x) => walkAll(x, d + 1)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walkAll(x, d + 1)); };
  for (const M of [C, L, P, H]) for (const k of Object.keys(M)) if (typeof M[k] !== 'function') walkAll(M[k], 0);
  { let left = []; for (const s of all) both(s, (t) => { if (leftover(t).length) left.push(t); }); ok(all.length > 800 && left.length === 0, 'no leftover {token} after coopText in either mode (' + all.length + ' strings)', left.slice(0, 4)); }
  { const src = ['coop.js', 'lore.js', 'pages.js', 'hub.js'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'); ok(!/ellie/i.test(src) && !all.some((s) => /ellie/i.test(s)) && /NELL — WE WAITED/.test(P.pageById('P02').x), 'no "Ellie": the girl is Nell');
    ok(!/from ['"](?!\.\/(coop|lore|pages|hub)\.js)/.test(src), 'the four modules import only each other'); ok(!all.some((s) => /\*[A-Za-z]/.test(s)), 'no markdown emphasis left in any string'); }
  // tone rule 9 (the game's own voice): the loading lines and cards never tell the player to hide a cough
  ok(!L.LOADING.concat(L.INTRO_CARDS).some((s) => /hide (it|a cough|your cough)|cough quietly|be ill quietly/i.test(s)), 'loading lines and intro cards give no advice about a cough');

  // ---- how much is word for word from the bible (information)
  if (process.env.BIBLE && fs.existsSync(process.env.BIBLE)) {
    const norm = (s) => s.replace(/\\n/g, '\n').replace(/\*/g, '').replace(/[“”]/g, '"').replace(/\s+/g, ' '), B = norm(fs.readFileSync(process.env.BIBLE, 'utf8'));
    const solo = (s) => norm(coopText(s, false, {})), parts = (s) => solo(s).split(/ (?=\()|(?<=\)) /).map((x) => x.trim()).filter(Boolean), miss = [];
    const chk = (s, where) => { const t = solo(s); if (B.includes(t)) return; const frag = s.split('\n\n').map(solo).filter((x) => x && !B.includes(x) && !B.includes(x.replace(/^\(|\)$/g, '')) && !/\{/.test(x)); if (frag.length) miss.push([where, frag.join(' / ').slice(0, 150)]); };
    void parts; for (const [t, w] of HUBLINES) chk(t, w); for (const p of P.PAGES) chk(p.x, p.id); for (const c of L.INTRO_CARDS) chk(c, 'intro'); for (const f of L.fragments({ c15: 1 })) chk(f, 'fragment'); for (const l of L.LOADING_NEW) chk(l, 'loading'); for (const k of Object.keys(L.RESIDENT_VOICES)) chk(L.RESIDENT_VOICES[k], 'voice ' + k);
    for (const a of H.HUB_AMBIENT) chk(a.t, 'ambient'); for (const c of L.CHAPTERS) chk(c.d, 'chapter'); for (const s of H.HUB_SCENES) { for (const c of s.cards || []) chk(c, 'card ' + s.id); if (s.choice) for (const o of s.choice.options) { chk(o.t, 'option ' + s.id); if (o.note) chk(o.note, 'note ' + s.id); } }
    const et = []; walkAll(L.ENDING_TEXT, 0); const walkE = (v) => { if (typeof v === 'string') et.push(v); else Object.values(v).forEach(walkE); }; walkE(L.ENDING_TEXT); for (const c of et) chk(c, 'ending');
    console.log('NOT WORD FOR WORD IN THE BIBLE (' + miss.length + '):'); for (const m of miss) console.log('  ' + m[0] + ': ' + m[1]);
  }

  // ---- the text inside a script (missions/index.js missionFor -> scriptText): settled when it is read, for the campaign
  // and the session as they are at that moment; the mission file is never changed; an action with nothing to settle is passed through
  { const ST = await import(path.join(dir, '..', 'story.js')); const base = ST.CAMPAIGN_MISSIONS.find((m) => m.id === 'c05'); let F = { boarded: 3, saved: 'tomas' }, co = false;
    const plainB = { id: 'p', on: { time: 1 }, do: [{ a: 'say', who: 'wren', text: 'No tokens here.' }] };
    const m = { ...base, script: [plainB, { id: 'x', on: { time: 2 }, do: [{ a: 'say', who: 'wire', text: '{boarded} aboard. {I|We} go.' }, { a: 'radio', lines: [['wire', 'On the wire.'], ['wren', 'Only if Tomas.', { flag: 'saved', eq: 'tomas' }], ['wren', 'Only if the Sergeant.', { flag: 'saved', eq: 'halloran' }]] },
      { a: 'cards', list: ['{boarded} boats.', { t: 'Gone.', if: { flag: 'saved', eq: 'halloran' } }, { t: 'Here {I|we} stand.' }] }, { a: 'choice', prompt: 'Burn {boarded}?', options: [{ id: 'a', label: '{I|We} burn', then: [{ a: 'say', who: 'wren', text: 'x{boarded}' }] }] }] }] };
    const r = ST.missionFor(m, () => F, false, () => co), d = r.script[1].do;
    ok(r.script[0] === plainB && r.script.length === 2 && r.script[1].id === 'x' && d.map((x) => x.a).join() === 'say,radio,cards,choice', 'script text: the script keeps its shape and order, and a beat with nothing to settle is the very same object');
    ok(d[0].text === '3 aboard. I go.' && d[0].who === 'wren' && d[3].prompt === 'Burn 3?' && d[3].options[0].label === 'I burn' && d[3].options[0].then[0].text === 'x3', 'script text: tokens in say, prompt, label and nested actions; who: wire is whoever is on the wire', [d[0].text, d[3].prompt]);
    ok(d[1].lines.length === 2 && d[1].lines[1][1] === 'Only if Tomas.' && d[2].list.length === 2 && d[2].list[0] === '3 boats.' && d[2].list[1].t === 'Here I stand.', 'script text: radio lines and cards keep their conditions', [d[1].lines, d[2].list]);
    F = { boarded: 7, saved: 'halloran' }; co = true;
    ok(d[0].text === '7 aboard. We go.' && d[0].who === 'halloran' && d[1].lines[0][0] === 'halloran' && d[1].lines[1][1] === 'Only if the Sergeant.' && d[2].list.length === 3 && d[2].list[2].t === 'Here we stand.', 'script text: read again after the campaign and the session changed, it says what is true now', [d[0].text, d[0].who, d[1].lines]);
    ok(m.script[1].do[0].text === '{boarded} aboard. {I|We} go.' && JSON.parse(JSON.stringify(d[0])).text === '7 aboard. We go.', 'script text: the mission file is untouched, and a settled action still serialises');
    ok(ST.missionFor(m, { boarded: 1 }, true).script[1].do[0].text === '1 aboard. We go.', 'missionFor still takes plain flags and a plain co-op value');
    // who says the game's own stock radio lines (game/tips.js stockVoice, used by raid.stock): the voice the story has reached
    { const T = await import(path.join(dir, '..', 'tips.js')), M = (id) => ST.CAMPAIGN_MISSIONS.find((x) => x.id === id), upTo = (id) => { const o = {}; for (const x of ST.CAMPAIGN_MISSIONS) { if (x.id === id) break; o[x.id] = true; } return o; };
      const R = (mm, flags) => ({ mission: mm, app: { save: { data: { done: upTo(mm.id), camp: { flags: flags || {} } } } } }), V = (mm, who, flags) => T.stockVoice(R(mm, flags), who);
      ok(V({ ...M('c01'), noTomas: true }, 'tomas') === '' && V({ ...M('c01'), noTomas: true }, 'wren') === '', 'stock voice: c01 before the handset, nobody is on the wire and the line is not said');
      ok(V({ ...M('c01'), noTomas: false }, 'tomas') === 'tomas' && V({ ...M('c01'), noTomas: false }, 'wren') === 'tomas', 'stock voice: c01 once Tomas has handed over a handset, it is Tomas, whoever the line was written for');
      ok(V(M('c05'), 'wren') === 'tomas' && V(M('c05'), 'tomas') === 'tomas', 'stock voice: c05, Tomas is still on the wire');
      ok(V(M('c07'), 'tomas') === 'wren' && V(M('c07'), 'wren') === 'wren', 'stock voice: c07, after the last boats, never Tomas: Wren has his headphones');
      ok(V(M('c10'), 'tomas', { saved: 'wren' }) === 'wren' && V(M('c10'), 'wren', { saved: 'halloran' }) === 'halloran' && V(M('c10'), 'tomas', { saved: 'halloran' }) === 'halloran' && V(M('c10'), 'tomas', {}) === 'wren', 'stock voice: c10, whoever was carried to the grate (Wren, or Halloran), and Wren if that was never decided');
      ok(V(M('c05'), 'odile') === 'odile' && T.stockVoice(R({ id: 'free_x', free: true }, {}), 'tomas') === 'tomas' && T.stockVoice({ mission: { id: 'm3' }, app: { save: { data: { done: { c06: true }, camp: { flags: {} } } } } }, 'tomas') === 'tomas', 'stock voice: other speakers, and anything outside the campaign, are left as written');
      // a co-op guest hears the voice the HOST's story has reached (main.js campDoneNow / campFlags)
      const g = R(M('c10'), {}); g.app.save.data.done = {}; g.app.campDoneNow = () => upTo('c10'); g.app.campFlags = () => ({ saved: 'halloran' });
      ok(T.stockVoice(g, 'tomas') === 'halloran', 'stock voice: a guest with no campaign of their own hears the host\'s wire'); }
    // the journal's DECISIONS page words an in-mission choice by the option id the mission records: every one that is saved has its line
    { const miss = [], seen = []; const walk = (v) => { if (Array.isArray(v)) return v.forEach(walk); if (!v || typeof v !== 'object') return; if (v.a === 'choice' && v.id && v.save !== false) { seen.push(v.id); for (const o of v.options || []) if (typeof ((H.DECISIONS[v.id] || {})[o.id]) !== 'string') miss.push(v.id + ':' + o.id); } for (const k of Object.keys(v)) if (v[k] && typeof v[k] === 'object') walk(v[k]); };
      for (const x of ST.CAMPAIGN_MISSIONS) walk(x.script); ok(seen.includes('vargas') && seen.includes('amias') && miss.length === 0 && ['wren', 'halloran'].every((k) => H.DECISIONS.saved[k]), 'every choice made inside a mission has its line in the journal, for every option', { seen, miss }); }
    // which page a paper is: pageOrder and pageNext
    const own = P.pagesIn('c03'); if (own.length >= 2) { const last = own[own.length - 1];
      ok(ST.pagePick({ id: 'c03' }, [], [], {}, {}) === own.map(P.pageById).filter((p) => p && !p.given)[0].id, 'pages come in id order by default');
      const giv = own.map(P.pageById).filter((p) => p && !p.given && p.when === undefined).map((p) => p.id); if (giv.length >= 2) { const l2 = giv[giv.length - 1];
        ok(ST.pagePick({ id: 'c03', pageOrder: [l2] }, [], [], {}, {}) === l2 && ST.pagePick({ id: 'c03', pageNext: l2 }, [], [], {}, {}) === l2 && ST.pagePick({ id: 'c03', pageNext: l2 }, [l2], [], {}, {}) === giv[0], 'pageOrder and pageNext choose which page a paper is; a page already held falls back to the order', [l2, last]); } }
  }

  // the long wave: every fragment once, in the order of the nights, never before its night
  { const heard = []; let n = 0; for (const id of MIDS) for (let k = 0; k < 9; k++) { const t = L.campaignFragment(id, n); if (!t) break; heard.push(id + ' ' + L.FRAGMENTS.indexOf(t)); n++; }
    ok(heard.length === L.FRAGMENTS.length && new Set(heard.map((h) => h.split(' ')[1])).size === 9, 'every long-wave fragment is heard once', heard.join(', '));
    ok(L.campaignFragment('c01', 2) === null && L.campaignFragment('c10', 8) === null && L.campaignFragment('c12', 8) !== null && L.campaignFragment('c13', 9) === null, 'a fragment waits for its night, and none repeats'); }
  console.log('COUNTS  missions ' + MIDS.length + ' · chapters ' + L.CHAPTERS.length + ' · speakers ' + Object.keys(SP).length + ' · flags ' + L.FLAG_NAMES.length + ' · intro cards ' + L.INTRO_CARDS.length + ' · loading ' + L.LOADING.length + ' (' + L.LOADING_NEW.length + ' new) · fragments ' + L.FRAGMENTS.length + '+1 · resident voices ' + Object.keys(L.RESIDENT_VOICES).length + ' · machines ' + Object.keys(L.MACHINES).length + ' · endings ' + L.ENDINGS.length
    + ' · pages ' + P.PAGE_COUNT + ' (' + P.PAGES.length + ' entries) · cast ' + H.CAST.length + ' · states ' + Object.values(H.HUB_STATES).reduce((n, a) => n + a.length, 0) + ' · talks ' + H.HUB_TALKS.length + ' · scenes ' + H.HUB_SCENES.length + ' · ambient ' + H.HUB_AMBIENT.length + ' · places ' + H.HUB_PLACES.length + ' · recaps ' + Object.keys(H.RECAPS).length
    + ' · debrief lines ' + Object.values(H.DEBRIEF_LINES).reduce((n, d) => n + (d ? d.ok.length : 0), 0) + ' · epitaphs ' + H.EPITAPHS.length + ' (+' + H.WALL_UNNAMED.length + ' unnamed) · co-op variants ' + Object.keys(C.COOP_VARIANTS).length + ' · spoken hub lines ' + HUBLINES.length);
  console.log('max lengths  hub line ' + Math.max(...HUBLINES.map(([t]) => coopText(t, true, VARS).length)) + ' chars · page ' + Math.max(...P.PAGES.map((p) => words(p.x))) + ' words · recap ' + Math.max(...Object.values(H.RECAPS).map(words)) + ' words · fragment ' + Math.max(...L.fragments({ c15: 1 }).map((f) => f.length)) + ' chars · loading ' + Math.max(...L.LOADING.map((f) => f.length)) + ' chars');
  console.log(fails ? fails + ' FAILED, ' + passes + ' passed' : 'ALL PASSED (' + passes + ' checks)'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
