// c13 — CLEAN HANDS (Act V, Day 79). Bible: BIBLE.md lines 1244–1316 (spec; 1296–1314 is the hub scene THE LAST ROAD,
// CHOICE 5, in ../hub.js as HUB_SCENES `last_road`: it sets flags.path and gates c14 / c15b).
// Who walks: everything. The Almoner (a Reaper, under script) standing over St Brannock's; 1 Pyre on a round; 1 Vigil;
// 1 Censer; 1 Sower; 2 Listeners; 2 Menders; 2 Lanterns. The Choir (10) in a cordon round the church: people of the
// script, whose eyes are c13_fx.js (they see a stranger without a coat; in a white coat nobody looks twice, until the
// cordon becomes a search). In the pews: nine "offerings". In the chancel: Corin, and Brother Amias.
// The town is fixed (seed 21): the hatch is the south-east corner (127, −107), the two office ruins stand just north of
// it on the east side of the x = 117 street (b:23 at z −89, b:22 at z −56: two cases in each), and St Brannock's is 125 m
// up that street, its door facing it.
// The level (camplevels cradleSets) says it plainly: the church model is one sealed nave; a vestry, a crypt and a coal
// chute would need doors cut in it and are not there. So: Corin is in the pocket north of the chancel, Amias in the south
// one, the nine sit in the front pews, and there are three ways in: the gap in the cordon on the north side (for the coal
// chute; crouched: past the new graves, along the north wall, round the tower porch and in behind the man on the door); the
// roof of the church hall (the level's hall_stair on its north wall, outside the line, and hall_drop on the church side of
// it); or the doorman's coat (the knife, from behind, never shown). The cordon's ten stand at this file's own places. What the church has not got is put
// in by c13_fx.js (`c13.church`): candles on the pew ends, Amias's table and ledger, and a door. "The vestry door" is that one,
// the church's own: it is what they carry him out on, and what is seen closing if it is the knife.
// Flags read: saved (WIRE; Corin's lines). Flags set: rations (+2.5 days for each canteen case, as it is lifted: the
// shell takes them back if the night is not finished), crypt (strangers who reached the hatch, 0 / 5 / 9: SOULS +1 each;
// trust reads >= 3), amias ('exposed' | 'spared' | 'killed'), choirKilled.
// Pages: P45 (Amias's ledger), P46 (Corin's chalk tally), P47 (an offering's note to herself): each pinned to its place.
// Taste note (bible line 1293): Amias is a sick, frightened man and the scene must play as that. The knife is never shown.
// Co-op: both carry; either may be given the coat (one coat covers the pair: the bible gives one); the host chooses.
import { MISSION_META } from '../hub.js';
import { cache, taken, left, give, cached } from './c13_kit.js';
import { SENT, eyes } from './c13_fx.js';
import { tellBeat } from './tell.js';

const CH = [90, 14], CORIN = [82.4, 16.2], AMIAS = [81.2, 11.3], WHITE = [1, 1, 0.97], CACHE = [123.6, -105.2] /* (a few steps off the hatch: the hatch's own prompt is the way out) */, XROAD = [117, 50];
const CASES = [[132.5, -88.5], [143.5, -90], [132.5, -55], [142, -55.5]];
// the cordon: [x, z, the way they face (degrees: 0 north, 90 east)]. ch1 is the man on the door
const POST = [[104.2, 13.6, 90], [110, 19, 90], [108, 3, 135], [93, 41, 0], [76, 23, -60], [74, 13.5, -90], [77, 3, -135], [91, 3.6, 180], [112, 8, 90], [112, 30, 60]];
const OUT = POST.map(([x, z, d]) => [x + Math.sin(d * Math.PI / 180) * 15, z + Math.cos(d * Math.PI / 180) * 15]); // where each one's search takes them: fifteen metres out, and back
const FACE = [83.7, 1.24, 12.0], FLOOK = [81.55, 1.08, 10.62] /* (where the question is put to him from: he is left of the panel) */, BEAR = ['ch2', 'ch3', 'ch4', 'ch10'], ASIDE = [['ch9', 105.4, 9.6, 20], ['ch8', 103.2, 9.2, 40], ['ch5', 103.8, 19.4, 140], ['ch7', 105.6, 20.4, 160], ['ch6', 102.4, 8.2, 45]];
const RUN = [[99, 13.6], [107, 13.6], [117, 6], [117, -94], [126.5, -108]]; // the nave, the door, the street, the hatch
const wire = (text) => [{ a: 'radio', lines: [['halloran', text]], if: { flag: 'saved', eq: 'halloran' } }, { a: 'radio', lines: [['wren', text]], if: { not: { flag: 'saved', eq: 'halloran' } } }];
const cases = (D) => taken(D, 'c13_case', 'q_canteen');
const bells = (...ids) => ids.map((id) => ({ a: 'sound.handbell', at: id, strokes: 3, vol: 0.9 }));
const guarded = { any: [{ flag: 'amias', eq: 'spared' }, 'c13_search', 'c13_alarm'] };

export default {
  id: 'c13', chapter: 5, name: 'Clean Hands', level: 'cradle', time: 900, def: { env: 'silent', tripods: 1, drones: 2, rivals: [] }, gleaners: 0, aliens: { vigil: 1, censer: 1, sower: 1, listener: 2, mender: 2 }, ...MISSION_META.c13,
  noTomas: true, seed: 21, spawn: [127, -111, 0],
  brief: 'Two things, and one of them is food.\n\nTen days is what the last pen takes. Whoever waits up here has to eat for ten days. The offices round the Cradle had canteens. Four cases.\n\nThe other thing is at St Brannock\'s. A white coat and a handbell. The Choir will not lend them.\n\nThe Almoner stands over that church. It does not sleep. Nothing here sleeps.',
  steps: [
    { type: 'script', flag: 'c13_cases', n: 4, at: 'c13_case', label: 'A canteen case', text: 'Find four canteen cases: ten days of food' },
    { type: 'script', flag: 'c13_vestry', at: CORIN, label: 'St Brannock\'s', text: 'Get inside St Brannock\'s church' },
    { type: 'script', flag: 'c13_coat', at: CORIN, label: 'Corin', text: 'Take the white coat and the bell' },
  ],
  radio: {
    start: [['wire', 'Every kind of them is in there tonight. I\'ll call what I can hear. Mostly it\'ll be \'stop\'.']],
    step: [],
  },
  reward: {}, // none; everything goes on the board
  outro: [
    ['odile', 'Four cases. One coat. One bell. And {crypt:w} strangers who were told six o\'clock. Sit them by the window.', { flag: 'crypt', gte: 2 }],
    ['odile', 'Four cases. One coat. One bell. And one stranger who was told six o\'clock. Sit them by the window.', { all: [{ flag: 'crypt', gte: 1 }, { flag: 'crypt', lt: 2 }] }],
    ['odile', 'Four cases. One coat. One bell.', { flag: 'crypt', lt: 1 }],
    ['aubrey', 'Three signal rockets. At first light they go up east of the market, one a minute. Anything with a ray will go and look. Your street\'s clear, for a while. Sorry.'],
    ['odile', 'Don\'t hang that coat up. Put it on the chair, where we can both see it. It wants an answer before first light.'],
  ],
  script: [
    // ---- the Cradle tonight: the cases, the Almoner over the church, the cordon, the people inside
    tellBeat, { id: 'set', on: 'start', do: [
      { a: 'flag.set', flag: 'crypt', value: 0, save: true }, { a: 'flag.set', flag: 'choirKilled', value: false, save: true },
      ...CASES.map((at, i) => cache('c13_case' + (i + 1), { at, kind: 'crate', items: [{ id: 'q_canteen', n: 1 }], label: 'a canteen case' })),
      { a: 'mark', id: 'c13_case', at: CASES[0] },
      { a: 'usable', id: 'cache', at: CACHE, label: 'LEAVE THE CASES BY THE HATCH', time: 1.2, r: 1.5, repeat: true }, { a: 'prop.spawn', id: 'cachebox', kind: 'barricade', args: ['sandbags'], at: [122.6, -104.6], yaw: 40 },
      { a: 'tripod', id: 'almoner', caste: 'gleaner', boss: 'reaper', at: [86.4, CH[1] - 0.5] /* (its third foot clear of the chancel wall) */, yaw: 90, lod: 'auto', bar: false, name: 'The Almoner' }, /* (no bar: tonight it is not a fight) */
      { a: 'call', fn: (D) => { const T = D.tripod('almoner'); if (T) T.bossName = 'The Almoner'; } },
      { a: 'mark', id: 'c13_e', at: [128, 14] }, { a: 'mark', id: 'c13_n', at: [90, 62] }, { a: 'mark', id: 'c13_w', at: [52, 14] }, { a: 'mark', id: 'c13_s', at: [96, -34] },
      { a: 'fork', do: [{ a: 'repeat', n: 400, do: [{ a: 'tripod.eye', id: 'almoner', at: 'c13_e' }, 10, { a: 'tripod.eye', id: 'almoner', at: 'c13_n' }, 9, { a: 'tripod.eye', id: 'almoner', at: 'c13_w' }, 10, { a: 'tripod.eye', id: 'almoner', at: 'c13_s' }, 9] }] },
      ...POST.map(([x, z, yaw], i) => ({ a: 'npc', id: SENT[i], at: [x, z], yaw, outfit: 'overcoat', tint: WHITE, carry: 'handbell' })),
      { a: 'prop.spawn', id: 'bar_e', kind: 'barricade', args: ['carts'], at: [111.6, 12.6], yaw: 90 }, { a: 'prop.spawn', id: 'bar_n', kind: 'barricade', args: ['carts'], at: [98, 36.5], yaw: 0 }, { a: 'prop.spawn', id: 'bar_w', kind: 'barricade', args: ['sandbags'], at: [70, 13.5], yaw: 90 },
      // inside: a candle on every pew end, the altar's, and two lanterns; nobody in there is hiding
      { a: 'c13.church' }, { a: 'lamps', on: true, at: [81.7, 14.9], r: 2, t: 0 },
      { a: 'npc', id: 'corin', name: 'CORIN', at: CORIN, yaw: 120, outfit: 'overcoat', tint: WHITE, carry: 'handbell' },
      { a: 'npc', id: 'amias', name: 'BROTHER AMIAS', at: AMIAS, yaw: 90, outfit: 'overcoat', tint: WHITE, pose: 'kneel' }, /* (behind the table, that is a man sitting at it) */
      { a: 'prop.spawn', id: 'lamp_n', kind: 'carried', args: ['lantern'], at: [81.85, 12.3], y: 2.14, collide: false }, { a: 'prop.spawn', id: 'lamp_v', kind: 'carried', args: ['lantern'], at: [81.5, 17.1], y: 0.33, collide: false },
      { a: 'crowd', id: 'offer', n: 9, at: [84.95, 16.45], form: 'rows', cols: 3, gap: 0.92, pose: 'kneel', yaw: -90, seed: 47, push: false, kids: false, tint: [0.95, 0.92, 0.82] }, /* (the first three pews, in clean clothes) */
      eyes,
      { a: 'counter', id: 'cases', label: 'Cases', value: 0, max: 4 },
    ] },

    // ---- the cases: two and a half days each, counted as they are lifted
    { id: 'case', on: (D) => cases(D) > (+D.flag('c13_cases') || 0), once: false, cooldown: 0.2, do: [
      { a: 'flag.set', flag: 'c13_cases', add: 1 }, { a: 'flag.set', flag: 'rations', add: 2.5, save: true }, { a: 'counter', id: 'cases', add: 1, max: 4 },
      ...[3, 2, 1, 0].map((i) => ({ a: 'if', if: (D) => left(D, 'c13_case' + (i + 1), 'q_canteen'), then: [{ a: 'mark', id: 'c13_case', at: CASES[i] }] })),
    ] },
    { id: 'two', on: { flag: 'c13_cases', gte: 2 }, do: [1.2, ...wire('That\'s five days. I\'ve stopped thinking of it as food. It\'s days.')] },
    { id: 'four', on: { flag: 'c13_cases', gte: 4 }, do: [0.6, { a: 'radio', lines: [['odile', 'Four cases. Ten days, thin. We can do thin. We\'ll sit very still.']] }] }, /* (a beat and not the step's stock radio: that is held back round the church) */
    { id: 'cache', on: { event: 'use:cache' }, once: false, cooldown: 0.5, do: [cached('q_canteen', 'c13_cached')] },

    // ---- within 60 m of the church: handbells. The cordon
    { id: 'bells', on: { enter: { at: CH, r: 60 } }, do: [
      { a: 'quiet' }, /* (from here to the hatch: no banner, tip or long-wave over any of it) */
      ...bells('ch9', 'ch2'), 1.4, ...bells('ch3', 'ch4'), { a: 'nudge', to: { of: 'almoner', up: -4 }, t: 2.5, k: 1.3 },
      2, { a: 'say', who: 'amias', text: 'The evening bell is at six. The clean will be brought up. Nobody is left out.', wait: true },
    ] },
    // seen: the bells go, and the thing over the church comes down off it
    { id: 'alarm', on: 'c13_alarm', do: [
      { a: 'warn', text: 'THE CHOIR HAVE SEEN YOU', t: 3.5 }, ...bells('ch9', 'ch2', 'ch3', 'ch4', 'ch6', 'ch8'),
      { a: 'tripod.eye', id: 'almoner', at: 'host' }, { a: 'tripod.horn', id: 'almoner', phrase: 'alert' }, 1.6,
      { a: 'tripod.unleash', id: 'almoner', hunt: true },
    ] },
    // a search: every one of them walks out from the wall and back, and the coat is no help
    { id: 'search', on: 'c13_search', if: { not: 'c13_empty' }, do: [
      ...bells('ch2', 'ch4', 'ch6', 'ch8'),
      ...SENT.map((id, i) => (id === 'ch5' || id === 'ch8' ? 0 /* (these two hold the wall: they are the two who are put on the nine) */ : { a: 'fork', do: [i * 0.7, { a: 'repeat', n: 30, do: [{ a: 'npc.walk', id, to: OUT[i], speed: 2.2, wait: true, max: 40 }, 3, { a: 'npc.walk', id, to: [POST[i][0], POST[i][1]], speed: 2.2, wait: true, max: 40 }, 3] }] })),
    ] },

    // ---- the man on the door. A knife, from behind: silent, never shown. The cordon misses him after three minutes
    { id: 'doorman', on: { enter: { at: CH, r: 40 } }, do: [{ a: 'usable', id: 'knife', at: [102.9, 13.6], label: 'THE KNIFE', time: 0.9, r: 1.15 }] },
    { id: 'knife', on: { event: 'use:knife' }, if: { not: 'c13_alarm' }, do: [
      { a: 'fade', to: 'black', t: 0.25, wait: true }, { a: 'despawn', id: 'ch1' }, { a: 'c13.coat' }, 2.2,
      { a: 'flag.set', flag: 'choirKilled', value: true, save: true }, { a: 'flag.set', flag: 'c13_dress' },
      { a: 'fade', to: 'clear', t: 1.6 },
    ] },
    { id: 'missed', on: { after: 'knife', t: 180 }, if: { not: 'c13_empty' }, do: [{ a: 'flag.set', flag: 'c13_search' }] },
    { id: 'nodoor', on: { any: ['c13_alarm', 'c13_coat', 'c13_empty'] }, do: [{ a: 'usable', id: 'knife', off: true }] },

    // ---- the vestry. Corin: nineteen, a white coat too big for him, chalk on his cuffs. A bell in his hand; he does not ring it
    { id: 'vestry', on: { enter: { at: CORIN, r: 4.2 } }, do: [
      { a: 'flag.set', flag: 'c13_vestry' }, { a: 'npc.face', id: 'corin', at: 'host' },
      { a: 'usable', id: 'tally', at: [81.3, 17.1], label: 'READ THE CHALK TALLY', time: 0.8, r: 1.3 },
      { a: 'cutscene', id: 'corin', max: 90, do: [
      { a: 'player.place', who: 'host', at: [85.6, 14.1], yaw: -60, exact: true }, { a: 'player.place', who: 'guest', at: [86.8, 14.1], yaw: -70, exact: true }, /* (out of the picture, wherever they came in from: both of them, a guest's pack filled the frame) */
      { a: 'cam.cut', pos: [84.1, 1.5, 14.7], look: [82.3, 1.42, 16.3], fov: 42 }, { a: 'cam.move', pos: [83.8, 1.52, 14.95], look: [82.35, 1.5, 16.25], fov: 34, t: 26, ease: 'lin' },
      0.8,
      { a: 'say', who: 'corin', text: 'You\'re Burrow. You\'ve come about the chain. I put it on the east stair. Me. Nobody told me to.', wait: true },
      { a: 'say', who: 'corin', text: 'The fire\'s quick. The pens are ten days on your feet and then the ramp. I thought my sister was down there. I wanted her to have the quick one.', wait: true },
      1.2,
      { a: 'say', who: 'corin', text: 'Wren\'s in a row. Isn\'t she. I can see it in how you\'re stood. She was never in the tunnel at all. …Then I did it for nothing.', wait: true, if: { flag: 'saved', eq: 'halloran' } },
      { a: 'say', who: 'corin', text: 'Wren\'s alive. I can see it in how you\'re stood. She wasn\'t even in the tunnel. Thirty people, and she wasn\'t even—', wait: true, if: { not: { flag: 'saved', eq: 'halloran' } } },
      { a: 'say', who: 'corin', text: 'Take the coat. Take mine. Ring the bell steady, one a second. Walk in the middle of the road. When the Bellman bows, kneel, hands open.', wait: true },
      { a: 'say', who: 'corin', text: 'Don\'t sing. It doesn\'t care about the singing. That\'s just us.', wait: true },
      ] },
      { a: 'usable', id: 'coat', at: 'corin', label: 'TAKE THE COAT AND THE BELL', time: 1.4, r: 2.4 },
    ] },
    { id: 'tally', on: { event: 'use:tally' }, do: [{ a: 'page', id: 'P46' }] },
    { id: 'coat', on: { event: 'use:coat' }, do: [
      give('q_coat'), { a: 'c13.coat', from: 'corin' }, { a: 'npc.carry', id: 'corin', what: null }, { a: 'flag.set', flag: 'c13_coat' }, { a: 'flag.set', flag: 'c13_dress' },
      { a: 'toast', text: 'A WHITE COAT AND A BELL' }, { a: 'counter', id: 'cases', off: true },
    ] },

    // ---- the inner door. Incense, thick. Brother Amias, with a ledger of chalked doors: a tired man with a porter's hands
    { id: 'amias', on: { enter: { at: AMIAS, r: 3.9 } }, if: 'c13_coat', do: [
      { a: 'usable', id: 'ledger', at: [82.4, 11.1], label: 'READ THE LEDGER', time: 0.8, r: 1.4 },
      // at his table, by the lantern, and nearer as he goes on; the question is asked with him in front of you
      { a: 'cutscene', id: 'amias', max: 600, keepFade: true /* (the knife's black runs on into the next picture, which clears it) */, do: [
      { a: 'player.place', who: 'host', at: [84.6, 13.95], yaw: -125, exact: true }, { a: 'player.place', who: 'guest', at: [85.9, 14.1], yaw: -120, exact: true },
      { a: 'cam.cut', pos: [84.5, 1.6, 12.7], look: [81.7, 0.95, 11.35], fov: 44 }, { a: 'cam.move', pos: FACE, look: FLOOK, fov: 34, t: 24, ease: 'io' },
      0.8,
      { a: 'say', who: 'amias', text: 'Four hundred and six doors. I have them all here. Every one was someone\'s ward saved, someone\'s street.', wait: true },
      { a: 'say', who: 'amias', text: 'The fire for the fevered. The basket for the clean. I didn\'t make that. I only saw it first. I carried a man out of Ward Six so the ward would—', wait: true },
      { a: 'sound.cough', at: 'amias', kind: 'chesty', vol: 0.9 }, { a: 'npc.pose', id: 'amias', pose: 'cower' }, 2.6, { a: 'npc.pose', id: 'amias', pose: 'kneel' },
      { a: 'say', who: 'amias', text: '…Nine days. The incense is for that.', wait: true },
      { a: 'say', who: 'amias', text: 'If they knew, they\'d carry me out on a door. They\'d be right to. That\'s the rule. I wrote the rule.', wait: true },
      { a: 'choice', id: 'amias', prompt: '', side: 'right' /* (beside him, nothing over the picture: it has to be answered to his face) */, def: 1, options: [{ id: 'exposed', text: 'Ring the bell.' }, { id: 'spared', text: 'Leave him to it.' }, { id: 'killed', text: 'The knife.' }] },
      { a: 'fade', to: 'black', t: 0.2, wait: true, if: { flag: 'amias', eq: 'killed' } },
      ] },
      { a: 'flag.set', flag: 'c13_chosen' },
    ] },
    { id: 'ledger', on: { event: 'use:ledger' }, do: [{ a: 'page', id: 'P45' }] },
    // Ring the bell: the Choir come. They carry him out on the vestry door. The cordon empties to the crossroads
    { id: 'exposed', on: 'c13_chosen', if: { flag: 'amias', eq: 'exposed' }, do: [
      { a: 'cutscene', id: 'carried', max: 60, do: [
        { a: 'cam.cut', pos: FACE, look: FLOOK, fov: 34 }, { a: 'npc.pose', id: 'amias', pose: 'stand' }, { a: 'cam.move', look: [81.3, 1.4, 11.3], t: 2.5, ease: 'io' },
        { a: 'sound.handbell', at: 'host', strokes: 6, vol: 1 }, 1.8,
        { a: 'say', who: 'amias', text: 'Yes. Quite right. Nobody is left out.', wait: true },
        { a: 'flag.set', flag: 'c13_empty' },
        0.6, { a: 'fade', to: 'black', t: 0.8, wait: true }, { a: 'despawn', id: 'amias' }, 1.8,
        // the door is off its hinges; the four come out of the light with it between them, and the rest have turned round to look
        { a: 'c13.bier', by: BEAR, speed: 1.05, path: [[96.5, 14.1], [104, 14.1], [107.5, 17.5], [111, 21], [116, 26], [XROAD[0], XROAD[1] - 4]] },
        ...ASIDE.map(([id, x, z, yaw]) => ({ a: 'npc.place', id, at: [x, z], yaw })),
        { a: 'cam.cut', pos: [108.2, 1.35, 10.6], look: [101.4, 1.35, 14.2], fov: 42 },
        { a: 'fade', to: 'clear', t: 1.6 }, { a: 'cam.move', pos: [108.6, 1.5, 11.2], look: [104.2, 1.3, 15.2], fov: 42, t: 11, ease: 'io' },
        10.5,
      ] },
      ...SENT.map((id, i) => (BEAR.includes(id) ? 0 : { a: 'npc.walk', id, to: [XROAD[0] - 5 + (i % 5) * 2.4, XROAD[1] - 3 + (i >> 2) * 2.2], speed: 1.5 })),
    ] },
    // Leave him to it: two of the Choir are put on the nine
    { id: 'spared', on: 'c13_chosen', if: { flag: 'amias', eq: 'spared' }, do: [
      { a: 'cutscene', id: 'leave', max: 20, do: [{ a: 'cam.cut', pos: FACE, look: FLOOK, fov: 34 }, { a: 'cam.move', pos: [84.7, 1.6, 12.9], look: [81.8, 0.95, 11.35], fov: 42, t: 9, ease: 'io' }, 0.6,
        { a: 'say', who: 'amias', text: 'Then go and do whatever that coat is for. I\'ll ring the evening bell. I\'ve nothing else.', wait: true }, 1.2] },
      { a: 'npc.walk', id: 'ch8', to: [95, 13.1], speed: 1.6 }, { a: 'npc.walk', id: 'ch5', to: [95, 14.3], speed: 1.6 },
    ] },
    // The knife: no line. It is not shown. They find him in four minutes
    { id: 'killed', on: 'c13_chosen', if: { flag: 'amias', eq: 'killed' }, do: [
      // cut to the door closing, from outside: the candlelight goes to a line, and then there is no line
      { a: 'cutscene', id: 'shut', max: 20, keepFade: true, do: [
        { a: 'c13.door', to: 1, hush: true }, { a: 'despawn', id: 'amias' }, { a: 'npc.place', id: 'ch1', at: [104.6, 10.6], yaw: 90, if: { not: 'choirKilled' } },
        { a: 'cam.cut', pos: [105.6, 1.5, 14.15], look: [100.2, 1.35, 14.1], fov: 42 }, 0.5, { a: 'fade', to: 'clear', t: 0.3 }, 0.9,
        { a: 'c13.door', to: 0, t: 3 }, 2.8, { a: 'sound', name: 'thud', at: [100.2, 14], vol: 0.6 }, 2.4,
        { a: 'fade', to: 'black', t: 0.8, wait: true }, 1.4,
      ] },
      { a: 'c13.door', to: 0.8 }, { a: 'npc.place', id: 'ch1', at: [POST[0][0], POST[0][1]], yaw: POST[0][2], if: { not: 'choirKilled' } }, { a: 'fade', to: 'clear', t: 2 },
    ] },
    { id: 'found', on: { after: 'killed', t: 240 }, do: [{ a: 'flag.set', flag: 'c13_search' }] },

    // ---- the nine, in clean clothes, waiting to be brought up at six
    { id: 'pews', on: { enter: { at: [88, 14], r: 3.2 } }, do: [
      // their faces, by the candles, from where the altar is. One of them looks up
      { a: 'cutscene', id: 'nine', max: 16, do: [
        { a: 'cam.cut', pos: [82.5, 1.35, 14.75], look: [86, 0.8, 16.4], fov: 46 }, { a: 'cam.move', pos: [82.7, 1.3, 15.5], look: [86, 0.8, 16.5], fov: 42, t: 9, ease: 'lin' }, 1.4,
        { a: 'caption', who: 'offering', text: 'Is it time? They said six.', t: 4.5 }, 5.6,
      ] },
      { a: 'usable', id: 'hernote', at: [86.2, 14.8], label: 'READ THE NOTE IN HER HAND', time: 0.8, r: 1.2 }] },
    { id: 'hernote', on: { event: 'use:hernote' }, do: [{ a: 'page', id: 'P47' }] },
    { id: 'freeable', on: 'c13_chosen', do: [3, { a: 'usable', id: 'free', at: [84.6, 14.4], label: 'FREE THEM', time: 2, r: 1.6 }, { a: 'counter', id: 'crypt', label: 'The nine', value: 0, max: 9 }] },
    { id: 'free', on: { event: 'use:free' }, do: [
      { a: 'crowd.stand', id: 'offer', stagger: 1.2 }, 1.5,
      { a: 'if', if: guarded, then: [
        // under the Choir's eyes: the bells, and the four at the back do not get out of the pew
        { a: 'flag.set', flag: 'c13_alarm' },
        { a: 'crowd.run', id: 'offer', path: RUN, w: 1.5, then: 'vanish', sel: { first: 5 } }, { a: 'crowd.cower', id: 'offer', sel: { skip: 5 } },
        { a: 'flag.set', flag: 'c13_freed', value: 5 }, { a: 'flag.set', flag: 'crypt', value: 5, save: true }, // (free is free: a runner who is down the hatch before them does not lose them)
      ], else: [
        { a: 'crowd.run', id: 'offer', path: RUN, w: 1.5, then: 'vanish' },
        { a: 'flag.set', flag: 'c13_freed', value: 9 }, { a: 'flag.set', flag: 'crypt', value: 9, save: true },
      ] },
    ] },
    // each one who reaches the hatch is one more soul
    { id: 'home', on: (D) => !!D.flag('c13_freed') && !!D.crowds.offer && D.crowds.offer.count().gone >= D.flag('c13_freed'), do: [
      { a: 'counter', id: 'crypt', value: 5, max: 9, if: { flag: 'c13_freed', eq: 5 } }, { a: 'counter', id: 'crypt', value: 9, max: 9, if: { flag: 'c13_freed', eq: 9 } },
    ] },
  ],
};
