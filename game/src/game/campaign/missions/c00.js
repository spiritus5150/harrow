// c00 — PUNCTUAL (Prologue, Day 0–1). Bible: BIBLE.md lines 361–435 (spec), 1683–1688 (the opening cards either side of it).
// No weapons, no radio, no brief: the mission begins from intro cards 1–2 (lore.INTRO) and cards 3–5 follow it.
// Shape: CUT 1 the tenth star over your own roof -> the slow walk out with the neighbours (move / look, the Hendersons'
// two clues) -> `look` at the cylinder -> CUT 2 "Manners" -> the ray round the ring, in control (crouch) -> the ditch
// home -> THIRTY HOURS LATER -> your kitchen (search / take, P01) -> the Lamplighter over the house (hide) -> the road
// (it sees what moves) -> the cellar of No. 9, CUT 3 "Bless you".
// Nothing here can really kill: every fail is a soft one (white, black, one line, back to the set piece's first frame),
// and `checkpoint` 1 (the ring) / 2 (the bedroom) are for a run that was abandoned. Host rules live in c00_fx.js.
// Places are heath's (LEVELS_API): the close runs north along x = -30 to Common Road (z = -60), the lane goes on over the
// common, the ditch lies east of the lane (x = -21.5) from the pit's lip to the corner; your house is
// No. 6 (`W.home`), the Hendersons' No. 5 is opposite with their car in front of it, No. 9 is the last on their side (steps down: STEPS9).
import { MISSION_META } from '../hub.js';
import { registerScene } from '../../director/index.js';
import { fx, rayPass, rayOff, light, lightOff, plant, kill, hit, markAt } from './c00_fx.js';
import { tellBeat } from './tell.js';

const PIT = [14, 34], LID = [15, 5.2, 34], LENS = [6, 11], P0 = [-16.3, 11.1], GATE = [-36.4, -95], BED = 'home_up_3', EAST = [34, -0.6];
const ARC = [[-19.2, 11.6], [-14.3, 5.7], [-6, -0.6], [3.6, -4.6], [14, -6], [24.4, -4.6], [34, -0.6]]; // the ring of people: the south-west arc of the rim, 40 m out (the ditch cuts its west end)
// CUT 3 is stood in heath's shut cellar room (anchor `cellar_room`, centre (-128, -134)): the lantern on the floor a little off its middle, the faces
// on the far side of it from the eye. cel(dx, dz[, height]) is in the shot's own frame (the eye looks along -dz), turned and shrunk into the room
const CEL = [-127.8, -133.7], cel = (dx, dz, y) => (y === undefined ? [CEL[0] - dx * 0.8, CEL[1] - dz * 0.8] : [CEL[0] - dx * 0.8, y, CEL[1] - dz * 0.8]);
const STEPS9 = 'cellar_no9'; // the outside cellar steps of No. 9, wherever tonight's heath has them (an anchor: a name finds the anchor before a prop)
// the tenth star. Nearer and lower than the game's own (320 m out, 110 m up) and 22 s on its way, so that it is a thing
// with a size: it crosses your own roof 13.6 s in, 57 m up, and is on the common 8.4 s after that
const STAR = { a: 'cylinder', at: 'pit', fall: 22, from: 205, high: 110, far: 320, pit: false, smoke: 0, quiet: true };
const touch = (D, R) => !!R.input.touch, keys = (D, R) => !R.input.touch;
const cap2 = (a, b, t) => [{ a: 'caption', text: a, t, if: touch }, { a: 'caption', text: b, t, if: keys }]; // the one place the prologue names a control: by thumb, or by key
const pose = (v) => [{ a: 'player.pose', crouch: v }];
const upstairs = (D, R) => R.player.pos.y > 2.4;
// a nudge for a runner in the bedroom who has room behind them for their own camera: turned with their back to a wall, it would be put in the bricks
const roomy = (to) => (D, R) => { const p = R.player.pos, dx = p.x - to[0], dz = p.z - to[2], d = Math.hypot(dx, dz) || 1, x = p.x + dx / d * 2.4, z = p.z + dz / d * 2.4; return p.y > 2.4 && x > -50 && x < -41.6 && z > -99.4 && z < -90.6; };
const upLook = (to, t, k, hold) => ({ a: 'if', if: roomy(to), then: [{ a: 'nudge', to, t, ...(k ? { fov: k, hold } : {}) }] }); // (from the kitchen it would be a look at the ceiling)
const FAIL = { ring: 'It burns what stands.\n\nGet down the moment it turns your way.', road: 'It burns what stands.\n\nDown in the ditch, and stay down, all the way home.', room: 'The light found you.\n\nDown, and still. It sees what stands and what moves.', street: 'It sees what moves.\n\nCross when the light is at the far end. If it comes back, stand still.' };
const failCard = (k) => [{ a: 'fade', to: 'white', t: 0.35, wait: true }, { a: 'fade', to: 'black', t: 0.5, wait: true }, { a: 'sound.stop', fade: 0.4 }, { a: 'card', title: '', sub: FAIL[k], t: 2.6, in: 0.4, out: 0.4, wait: true }];

// your own kitchen, and nobody else's: what the level's seed put in the houses is put away (the world before had no
// rifles in the larder), your cupboards hold what the bible says, and the meter book is on the table
const stock = { a: 'call', fn: (D, R) => { const W = R.world, h = W.home; if (!h || R.c00stock) return; R.c00stock = true; const mine = [];
  for (const c of W.loot) { if (c.dropped) continue; if (mine.length < 3 && Math.abs(c.x - h.x) < 6.3 && Math.abs(c.z - h.z) < 6.5 && c.y < 1) mine.push(c); else { c.items = []; c.opened = true; } }
  const sets = [[{ id: 'food', n: 1 }, { id: 'water', n: 1 }], [{ id: 'food', n: 1 }, { id: 'cloth', n: 1 }], [{ id: 'food', n: 1 }, { id: 'knife', n: 1 }]], table = [{ id: 'note', n: 1 }];
  mine.forEach((c, i) => { c.items = sets[i]; c.opened = false; c.kind = 'food'; }); /* (`kind` is what the HUD names it by) */ for (let i = mine.length; i < 3; i++) table.push(...sets[i]); /* (a house with fewer than three cupboards: the rest is on the table) */
  if (R.coop) for (const c of W.loot) if (!c.dropped) R.coop.sendLoot(c);
  const t = R.dropLoot(h.x - 0.9, h.z - 2.75, 'food', table, 'The kitchen table', { yaw: 0 }); if (t) t.c00 = true; } }; // (heath's kitchen table is at home (-1.55, -2.75): the book lies at its east side)
// a run picked up at a checkpoint: the steps behind it are done
const resume = (n) => ({ a: 'call', fn: (D) => { D.setFlag('c00_walk', true); D.x.stepDone[1] = 1; if (n >= 2) D.setFlag('c00_home', true); } });
const finish = { a: 'mission.end', quiet: true };
// the machine's way to your house. Every stand is a sightline (a window seen from the middle of a room shows nothing higher than ten
// degrees up, and the hull is 17 m in the air): RISE, in the gap between the two houses opposite, as your kitchen window frames it: it stands
// up there out of the top of the glass; NEAR, astride the Hendersons' roof; KNEEL, in the road outside your bedroom, where it lets itself
// down until its lamp is level with the glass; OVER1, the hull above your front wall; REAR, past the house and turned round to look back in
const HOME = [-45.6, -95], RISE = [0, -107.5], NEAR = [-3, -98], KNEEL = [-25, -96.4], OVER1 = [-36.5, -92], REAR = [-72, -80], FOOT = [-39.5, 0, -96.9], FRONT = [-41.7, 4.9, -94.2]; // (FOOT: the shin leans in towards the hull as it goes up, and stands in the glass of the left-hand bedroom window; FRONT: between the two, over the runner's own head)
// the lamp on its flex in the bedroom, if tonight's house has one (heath: prop `home_lamp`)
const swing = (k) => ({ a: 'if', if: (D, R) => !!(R.world.prop && R.world.prop('home_lamp')), then: [{ a: 'prop.call', id: 'home_lamp', method: 'swing', args: [k] }] });
// a neighbour's line still on the screen is taken off it (a cut begins; nobody is talking now)
const hushLine = { a: 'call', fn: (D, R) => { const el = R.hud.$ && R.hud.$.radio; if (el) el.classList.remove('on'); } };

// the ring as the ray finds it: everyone on their feet, you among them. (Also the top of a second try.)
registerScene('c00_ringset', [
  { a: 'sound.dogs', off: true }, { a: 'despawn', id: 'neigh' }, { a: 'despawn', id: 'dep1' }, { a: 'despawn', id: 'dep2' }, { a: 'despawn', id: 'dep3' },
  { a: 'crowd', id: 'ring', n: 118, form: 'line', path: ARC, w: 7, seed: 11 }, { a: 'crowd.stand', id: 'ring', face: PIT },
  { a: 'alien', id: 'lens', kind: 'listener', at: LENS },
  { a: 'prop.call', id: 'cylinder', method: 'setOpen', args: [1] },
  { a: 'player.place', at: P0, yaw: 53 }, ...pose(false),
]);

// the ray is not seen and not heard: what is seen is where it has been. Flame stands up along the ring as the sweep
// passes each stretch of it, east to west, towards you (bearings from the pit; yours is 233)
const FLAME = [[34, -0.6, 150], [24.4, -4.6, 165], [14, -6, 180], [3.6, -4.6, 195], [-6, -0.6, 210]];
const sweepFx = (delay, dur, total) => { const out = []; let t = 0; for (const [x, z, b] of FLAME) { const at = delay + (b - 138) / 120 * dur; out.push(Math.round((at - t) * 100) / 100, { a: 'fire', at: [x, z], n: 2, t: 5.5, r: 2.6 }); t = at; } out.push(Math.round((total - t) * 100) / 100); return out; };
const ROADPASS =[{ a: 'sound.duck', t: 4.4, depth: 0.05 }, rayPass('road', 140, 262, 3.4, 1.3), { a: 'crowd.burn', id: 'ring', from: EAST, dur: 3.4, delay: 1.3, frac: 0.22 }, 4.7, 2.6];

export default {
  id: 'c00', chapter: 0, name: 'Punctual', level: 'heath', time: 0, def: { env: 'night' }, ...MISSION_META.c00,
  bare: true, // nothing in your hands: no weapon, no pack list, no scavenger kit
  silent: true, // no radio room yet: no tips, no long-wave
  quiet: true, // and none of the game's own banners: nobody has named anything yet
  outfit: 'cardigan', // the clothes you came out in (game/civilian.js)
  hud: 'plain', // a meter reader's HUD: no crosshair, no weapon box, no knife line
  brief: '',
  spawn: [-36, -95, 12],
  cast: { hend: { n: 'Mr Henderson', role: 'No. 5', c: '#d8c9a8' }, mrsh: { n: 'Mrs Henderson', role: 'No. 5', c: '#e0b8b0' }, kid: { n: 'A child', role: '', c: '#bcd6e8' }, tray: { n: 'A man with a tray', role: '', c: '#cfcabf' }, voice: { n: 'A voice', role: '', c: '#cfcabf' } },
  steps: [
    { type: 'script', flag: 'c00_walk', text: 'Follow the neighbours to the common' },
    { type: 'look', at: 'cylinder', t: 4, cone: 16, within: 90, from: [-10, 6, 22], label: 'The cylinder', text: 'Look at the cylinder' },
    { type: 'script', flag: 'c00_home', at: GATE, label: 'Home', text: 'Get home along the ditch' },
    { type: 'collect', item: 'food', n: 3, kind: 'food', text: 'Take three tins from your own kitchen' },
    { type: 'script', flag: 'c00_hide', text: 'Do not be seen' },
    { type: 'script', flag: 'c00_cellar', at: STEPS9, label: 'No. 9', text: 'Get to the cellar of No. 9' },
  ],
  radio: { start: [], step: [] },
  reward: {}, // the three tins are the reward: they are what you begin c01 with (you have eaten two by Day 41)
  outro: [],
  script: [
    tellBeat, { id: 'c00_stock', on: 'start', do: [stock, { a: 'c00.shut' },{ a: 'music', name: null, fade: 0.2 }, { a: 'env', ash: 0, rain: 0, t: 0 }] },
    // ------------------------------------------------------------------ CUT 1 — "The tenth" (25 s)
    { id: 'c00_open', on: 'start', if: { flag: 'cp', lt: 1 }, do: [
      { a: 'limits', slow: true },
      { a: 'cutscene', id: 'tenth', max: 46, face: [-30, -60], do: [
        { a: 'fade', to: 'black', t: 0 }, { a: 'cam.cut', pos: [-37.6, 0.5, -88.5], look: [-72.4, 64.8, -156.8], fov: 58 },
        { a: 'card', title: 'MARLOW, NORTH SIDE.', sub: 'THE TENTH NIGHT.', t: 2.6, in: 0.5, out: 0.7, wait: true }, // 1.1
        { a: 'env', green: 1, t: 0 }, { a: 'sound.dogs', vol: 0.8 }, STAR,
        { a: 'fade', to: 'clear', t: 1.4 },
        { a: 'cam.move', look: [-66.8, 77.1, -145.8], t: 11, ease: 'io' }, 1.6, // 1.2: low in your own front garden, up past the gutter: it climbs the sky towards you
        { a: 'caption', text: 'Slow. Not like a shooting star. More like something being lowered.', t: 5.6 }, 10.1,
        { a: 'cam.cut', pos: [-37.9, 0.4, -89.6], look: [-44.4, 28.4, -97], fov: 50 }, { a: 'sound', name: 'whine', at: [-45, 60, -95], vol: 0.5, max: 400 }, 1.9, // 1.3: on your back on your own grass, your gutter along the foot of the picture: it comes over it. (South-west, never straight up: the moon stands 37 degrees off the zenith to the north-east, and its halo was in the shot)
        { a: 'slowmo', k: 0.5, in: 0.2, t: 0.9, out: 0.3 }, 3.2,
        { a: 'cam.cut', pos: [-33.2, 1.5, -141], look: [-22, 13, -60], fov: 46 }, { a: 'cam.shake', hand: 0.5 }, 5.6, // 1.4: from the end of the close: down behind the roofs
        { a: 'sound.sting', kind: 'impact' }, { a: 'cam.shake', kick: 0.8 }, { a: 'lamps', on: false, t: 0.25 }, 1.1, { a: 'lamps', on: true, t: 0.7 }, { a: 'sound.alarm', at: [-26, -74] },
        { a: 'caption', text: 'Half a mile. The common.', t: 3.4 },
        { a: 'npc', id: 'hend', at: [-32.6, -91.4], yaw: -110, tint: 'brown' }, { a: 'npc', id: 'mrsh', at: [-31.4, -89.8], yaw: -120, tint: 'pale' },
        { a: 'npc', id: 'dad', at: [-27.4, -62], yaw: 0, tint: 'blue', carry: 'child' }, { a: 'npc', id: 'tray', at: [-24.4, 1.5], yaw: 200, tint: 'grey', carry: 'box' },
        { a: 'npc.face', id: 'hend', at: GATE }, { a: 'npc.face', id: 'mrsh', at: [-30, -60] },
        3.6, { a: 'cam.shake', hand: 0 },
        { a: 'crowd', id: 'neigh', n: 16, form: 'line', path: [[-32, -84], [-29, -58]], w: 4.5, seed: 5 }, // doors open down the close: twenty neighbours in dressing gowns and coats, already on their way
      ] },
      { a: 'env', green: 0.55, t: 30 },
      { a: 'emit', event: 'c00_walk_go' },
    ] },
    // ------------------------------------------------------------------ the walk out (step 1): move, look, and two clues nobody hears
    { id: 'c00_walk', on: { event: 'c00_walk_go' }, do: [
      { a: 'crowd', id: 'ring', n: 102, form: 'line', path: ARC, w: 7, seed: 11 }, { a: 'crowd.stand', id: 'ring', face: PIT }, { a: 'sound.crowdMurmur', level: 0.35, at: [-4, 2] },
      { a: 'crowd.walk', id: 'neigh', path: [[-30, -62], [-29.5, -12], [-23, 6], [-13, 9]], w: 4, speed: 1.75, stagger: 5, then: 'stand' },
      ...cap2('LEFT THUMB: move. RIGHT THUMB: look.', 'WASD: move. MOUSE: look.', 5), 1.2,
      { a: 'say', blip: false, who: 'hend', text: 'It\'ll be the gasworks. You\'d know. You were down our cellar Tuesday, reading the meter.', wait: true },
      { a: 'sound.alarm', off: true }, // (somebody has found their keys)
      { a: 'npc.walk', id: 'hend', to: [-30.6, -64], speed: 2.05 }, { a: 'npc.walk', id: 'mrsh', to: [-29, -63], speed: 2.05 },
      { a: 'until', until: { enter: [-30, -62, 9] }, max: 90 },
      { a: 'npc.walk', id: 'hend', to: [-30.4, -24], speed: 2.05 }, { a: 'npc.walk', id: 'mrsh', to: [-29, -26], speed: 2.05 },
      { a: 'until', until: { near: ['host', 'mrsh'], r: 6.5 }, max: 70 },
      { a: 'npc.face', id: 'mrsh', at: 'hend' }, { a: 'sound.sneeze', at: 'mrsh' },
      { a: 'say', blip: false, who: 'mrsh', text: 'Fetch a coat, Dennis, you\'ll catch your death. (She sneezes into her sleeve.) — Excuse me.', wait: true },
      { a: 'npc.walk', id: 'hend', to: [-12.4, 8.2], speed: 2.1 }, { a: 'npc.walk', id: 'mrsh', to: [-11.2, 6.8], speed: 2.1 }, { a: 'npc.face', id: 'mrsh', at: PIT }, { a: 'npc.face', id: 'hend', at: PIT },
    ] },
    { id: 'c00_kid', on: { all: [{ fired: 'c00_walk' }, { near: ['host', 'dad'], r: 6 }] }, do: [{ a: 'say', blip: false, who: 'kid', text: 'It\'s a star and it landed and I saw it first.', wait: true }, { a: 'npc.walk', id: 'dad', to: [-17.5, 4.6], speed: 2 }, { a: 'npc.face', id: 'dad', at: PIT }] },
    { id: 'c00_tray', on: { all: [{ fired: 'c00_walk' }, { near: ['host', 'tray'], r: 9 }] }, do: [{ a: 'npc.face', id: 'tray', at: 'host' }, { a: 'say', blip: false, who: 'tray', text: 'Ginger beer! A pound a bottle to see the end of the world!', wait: true }] },
    { id: 'c00_pit', on: { all: [{ fired: 'c00_walk' }, { enter: [-10, 6, 20] }] }, do: [{ a: 'flag.set', flag: 'c00_walk' }, { a: 'nudge', to: 'cylinder', t: 2.5 }, { a: 'caption', text: 'Hold your eyes on it.', t: 4 }] },
    // ------------------------------------------------------------------ CUT 2 — "Manners" (40 s)
    { id: 'c00_cut2', on: { step: 1 }, if: { flag: 'cp', lt: 1 }, do: [
      { a: 'cutscene', id: 'manners', max: 52, handback: 'cut', face: LENS, do: [
        hushLine, { a: 'sound.crowdMurmur', level: 0 }, { a: 'despawn', id: 'hend' }, { a: 'despawn', id: 'mrsh' }, { a: 'despawn', id: 'dad' }, { a: 'despawn', id: 'tray' }, // (they have gone home for a coat: they are in the cellar at the end)
        { a: 'npc', id: 'dep1', at: [7, -3.4], yaw: 15, tint: 'grey', carry: 'stick' }, { a: 'npc', id: 'dep2', at: [8.6, -4], yaw: 15, tint: 'brown' }, { a: 'npc', id: 'dep3', at: [5.6, -4.2], yaw: 15, tint: 'pale' },
        { a: 'cam.cut', pos: [39, 31, 47], look: LID, fov: 46 }, { a: 'cam.move', pos: [33.5, 25.5, 43.5], t: 7, ease: 'lin' }, // 2.1: a slow push on the end of it
        { a: 'prop.tween', id: 'cylinder', method: 'setOpen', from: 0, to: 0.72, t: 6.6, ease: false }, { a: 'prop.call', id: 'cylinder', method: 'setHeat', args: [0.5] }, { a: 'sound.ticking', rate: 3, level: 0.5 },
        1.2, { a: 'caption', text: 'It is being unscrewed. From the inside.', t: 4.6 }, 5.8,
        { a: 'prop.call', id: 'cylinder', method: 'setOpen', args: [0.72] }, { a: 'sound.ticking', level: 0 },
        { a: 'cam.cut', pos: [38, 3.2, 52], look: [22, 6, 36], fov: 40 }, { a: 'prop.tween', id: 'cylinder', method: 'setOpen', from: 0.72, to: 1, t: 2.2 }, 2.2, { a: 'prop.call', id: 'cylinder', method: 'setOpen', args: [1] }, // 2.2: the lid drops into the sand
        { a: 'sound', name: 'thud', at: LID, vol: 0.6 }, { a: 'cam.shake', kick: 0.25 }, 2.8,
        { a: 'cam.cut', pos: [-1.5, 2.6, -17.5], look: [11.5, 2.4, 6], fov: 46 }, { a: 'cam.move', pos: [-0.5, 2.9, -15], t: 10, ease: 'lin' }, // 2.3: wide, from behind the crowd
        { a: 'npc.walk', id: 'dep1', to: [11.4, 1.2], speed: 1.25 }, { a: 'npc.walk', id: 'dep2', to: [13, 0.4], speed: 1.2 }, { a: 'npc.walk', id: 'dep3', to: [9.8, 0.2], speed: 1.15 },
        2.4, { a: 'caption', text: 'To show them we knew what manners were.', t: 5 }, 7.6,
        { a: 'alien', id: 'lens', kind: 'listener', at: LENS }, { a: 'npc.wave', id: 'dep1', t: 6 },
        { a: 'cam.cut', pos: [4.3, 8.5, 14.1], look: [11.4, 1.2, 1.2], fov: 40 }, { a: 'cam.move', pos: [4.3, 6.55, 14.1], t: 4.4, ease: 'io' }, { a: 'sound.sting', kind: 'dread', vol: 0.8 }, 6, // 2.4: from inside the pit, over the rim at the three and the ring behind them; and the lens comes up into the picture between
        { a: 'cam.cut', pos: [-1.5, 2.9, -14], look: [11.5, 2.4, 4], fov: 40 }, { a: 'sound.duck', t: 4.4, depth: 0 }, 0.9, // 2.5: no sound at all
        { a: 'fade', to: 'white', t: 0.34, wait: true }, { a: 'npc.die', id: 'dep1' }, { a: 'npc.die', id: 'dep2' }, { a: 'npc.die', id: 'dep3' }, { a: 'fade', to: 'clear', t: 0.7 }, 2.8,
        { a: 'run', scene: 'c00_ringset' },
        { a: 'cam.cut', pos: [-20.4, 1.7, 9.2], look: [6, 4.6, 11], fov: 30 }, { a: 'cam.shake', hand: 1.3 }, { a: 'slowmo', k: 0.4, in: 0.5, t: 4.2, out: 0.4 }, // 2.6: handheld, in the crowd, at head height
        { a: 'sound.heartbeat', bpm: 92, level: 0.9 }, { a: 'cam.move', fov: 8, t: 3.4, ease: 'io' }, 1.2, // (its time is slowed with everything else's: over 5.4 it had come a third of the way when the cut ended)
        { a: 'caption', text: 'It makes no sound. Nobody tells you it makes no sound.', t: 5 }, 5.2, { a: 'cam.shake', hand: 0 },
      ] },
      { a: 'limits', off: true },
      { a: 'emit', event: 'c00_ray_go' },
    ] },
    { id: 'c00_resume1', on: 'start', if: { flag: 'cp', eq: 1 }, retry: false, do: [resume(1), { a: 'fade', to: 'black', t: 0 }, { a: 'env', green: 0.55, t: 0 }, { a: 'run', scene: 'c00_ringset' }, { a: 'sound.heartbeat', bpm: 92, level: 0.9 }, 0.6, { a: 'fade', to: 'clear', t: 0.8 }, { a: 'emit', event: 'c00_ray_go' }] },
    // ------------------------------------------------------------------ SET PIECE — the ray round the ring (90 s), then the ditch home (step 3)
    { id: 'c00_ray', on: { event: 'c00_ray_go' }, once: false, cooldown: 0, do: [
      { a: 'if', if: 'c00_retry', then: [{ a: 'run', scene: 'c00_ringset' }, { a: 'sound.heartbeat', bpm: 92, level: 0.9 }, { a: 'fade', to: 'clear', t: 0.7 }, 1.4] },
      { a: 'flag.set', flag: 'c00_retry' }, rayOff, { a: 'checkpoint', n: 1, toast: false },
      // the first pass: east end of the ring to the west, where you are. Five seconds to do one thing.
      ...cap2('GET DOWN. Tap CROUCH. It burns what stands.', 'GET DOWN. Press C to crouch. It burns what stands.', 6.2),
      { a: 'nudge', to: [22, -5], t: 1.8 }, // (your head turns to where it starts: the far end of the ring, coming this way)
      { a: 'sound.duck', t: 7, depth: 0.04 }, rayPass('ring', 138, 258, 5.4, 1.2), { a: 'crowd.burn', id: 'ring', from: EAST, dur: 5.4, delay: 1.2, frac: 0.36 },
      ...sweepFx(1.2, 5.4, 4.6), { a: 'fire', path: 'pine_ring', n: 14, t: 170 }, { a: 'smoke', at: [20, 76], t: 170, size: 2 }, { a: 'env', exposure: 1.18, t: 2.5 }, // the pines behind go up all at once
      2.4, { a: 'sound.crowdPanic', level: 0.8, at: [-4, 0] }, { a: 'crowd.cower', id: 'ring', sel: { frac: 0.55, salt: 2 }, stagger: 0.8 }, { a: 'crowd.run', id: 'ring', sel: { frac: 0.45, salt: 3 }, path: 'flee_home', w: 5, stagger: 1.5, then: 'vanish' },
      1.2, { a: 'sound.duck', t: 5.6, depth: 0.04 }, rayPass('ring', 138, 258, 4.4, 1.2), { a: 'crowd.burn', id: 'ring', from: EAST, dur: 4.4, delay: 1.2, frac: 0.4 }, // the second
      ...sweepFx(1.2, 4.4, 5.8), { a: 'caption', text: 'Along the ditch. Stay down. Go home.', t: 6 }, { a: 'nudge', to: [-21.5, 4], t: 2.2 }, { a: 'crowd.run', id: 'ring', path: 'flee_home', w: 5, stagger: 2.5, then: 'vanish' },
      2.4, { a: 'sound.duck', t: 5.6, depth: 0.04 }, rayPass('ring', 138, 258, 4.4, 1.2), { a: 'crowd.burn', id: 'ring', from: EAST, dur: 4.4, delay: 1.2, frac: 0.35 }, // the third
      ...sweepFx(1.2, 4.4, 6.6), { a: 'sound.crowdPanic', level: 0.45, at: [-30, -20] },
      // the long passes, down the lane and the road: only the ditch is under them
      ...ROADPASS, { a: 'fire', path: [[-29, 2], [-31, -22]], n: 5, t: 90 },
      ...ROADPASS, { a: 'fire', path: [[-31, -30], [-29, -50]], n: 4, t: 90 },
      { a: 'repeat', n: 30, do: ROADPASS },
    ] },
    { id: 'c00_rayfail', on: hit('ring'), once: false, cooldown: 0.3, do: [kill('c00_ray'), ...failCard('ring'), rayOff, { a: 'emit', event: 'c00_ray_go' }] },
    { id: 'c00_roadfail', on: hit('road'), once: false, cooldown: 0.3, do: [...failCard('road'), { a: 'player.place', at: [-21.5, 26] }, ...pose(true), { a: 'player.face', at: [-21.5, 0], cam: true }, rayOff, { a: 'sound.heartbeat', bpm: 92, level: 0.9 }, { a: 'fade', to: 'clear', t: 0.7 }] },
    { id: 'c00_home', on: { all: ['c00_retry', { enter: [-36.4, -95, 5.5] }] }, do: [
      kill('c00_ray', 'c00_rayfail', 'c00_roadfail'), rayOff, { a: 'flag.set', flag: 'c00_home' }, { a: 'fade', to: 'black', t: 1.6, wait: true }, { a: 'sound.stop', fade: 1 }, 0.6, { a: 'emit', event: 'c00_day2' },
    ] },
    // ------------------------------------------------------------------ THIRTY HOURS LATER: your own kitchen (step 4)
    { id: 'c00_day2', on: { any: [{ event: 'c00_day2' }, { flag: 'cp', eq: 2 }] }, do: [
      { a: 'if', if: { flag: 'cp', eq: 2 }, then: [resume(2), { a: 'fade', to: 'black', t: 0 }] },
      { a: 'despawn', id: 'ring' }, { a: 'despawn', id: 'lens' }, { a: 'despawn', id: 'neigh' }, { a: 'sound.crowdPanic', level: 0 }, { a: 'sound.heartbeat', bpm: 0, level: 0 }, { a: 'limits', off: true },
      { a: 'prop.call', id: 'cylinder', method: 'setOpen', args: [1] }, { a: 'lamps', on: false, t: 0 }, { a: 'env', mood: 'silent', green: 0.7, exposure: 1, t: 0 },
      { a: 'segment', at: BED, yaw: 90, title: 'Thirty hours later.', sub: 'At twelve minutes past four every clock, engine and light in Marlow stopped together. You have not gone outside to find out why.\n\nThe hammering on the common stopped an hour ago.', t: 9.5, cp: 2, wait: true },
      { a: 'fade', to: 'clear', t: 1.2 }, 1.5,
      { a: 'caption', text: 'Your kitchen. Take what you can carry. You will not be back.', t: 6 },
    ] },
    // ------------------------------------------------------------------ SET PIECE — over the house (70 s; step 5, `hide` 50 s)
    { id: 'c00_tin3', on: { step: 3 }, do: [{ a: 'until', until: (D, R) => !R.hud.pageEl && !R.hud.panel, max: 25 }, 1.5, { a: 'emit', event: 'c00_over_go' }] }, // (not while you are still reading your own meter book: the quiet comes first)
    { id: 'c00_over', on: { event: 'c00_over_go' }, once: false, cooldown: 0, do: [
      lightOff, { a: 'sound.alarm', off: true }, { a: 'despawn', id: 'second' }, { a: 'mark', id: 'c00_eye', at: [-26, 0, -103] },
      { a: 'mark', id: 'c00_car', at: [-24.5, 0, -92] }, markAt('c00_car', 'henderson_car', 1.6, 0, 0), { a: 'prop.call', id: 'henderson_car', method: 'setCrushed', args: [false] },
      { a: 'if', if: 'c00_again', then: [ // (a second try: it is already standing over the Hendersons' roof, and you are behind the bed)
        { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', name: false, at: NEAR, yaw: -90 }, { a: 'player.place', at: 'home_bed', yaw: 90, exact: true }, ...pose(true), { a: 'fade', to: 'clear', t: 0.7 }], else: [
        { a: 'tripod', id: 'lamplighter', nemesis: 'lamplighter', name: false, at: RISE, yaw: -90, kneel: true }, { a: 'tripod.eye', id: 'lamplighter', at: 'c00_eye' },
        { a: 'sound.rattle', at: HOME }, 1.2, { a: 'shake', amp: 0.3 }, { a: 'sound', name: 'thud', at: RISE, vol: 0.8 }, 1.5, { a: 'sound.rattle', at: HOME }, { a: 'shake', amp: 0.4 }, { a: 'sound', name: 'thud', at: RISE, vol: 0.9 }, 0.8, // the windows rattle. A thud. Another.
        // between the two houses opposite, in your own kitchen window: a lamp, low down. Then it goes up, and up, and out of the top of the glass
        { a: 'nudge', to: [RISE[0], 7, RISE[1]], t: 3 }, 1.8, { a: 'tripod.rise', id: 'lamplighter' }, { a: 'tripod.eye', id: 'lamplighter', at: 'c00_eye' }, { a: 'sound.sting', kind: 'dread', vol: 0.7 }, 3.6,
        light('look', [-26, 0, -103], [-41.5, 1.2, -98], 2.2), 2.4, // its light comes over the road, and in on you
        ...cap2('Upstairs. Away from the windows. Tap CROUCH and keep still.', 'Upstairs. Away from the windows. Press C to crouch and keep still.', 6.5), 0.5,
        light('look', [-41.5, 1.2, -98], [-32, 0, -124], 3)] }, // (and goes on: you have as long as it takes to climb a stair)
      { a: 'flag.set', flag: 'c00_again' }, { a: 'flag.set', flag: 'c00_over_on' },
      { a: 'until', until: upstairs, max: 14 },
      // it comes over the roofs opposite
      { a: 'sound.heartbeat', bpm: 78, level: 0.8 }, { a: 'tripod.walk', id: 'lamplighter', to: NEAR, speed: 3.6 }, 2.2, { a: 'sound.rattle', at: HOME }, { a: 'until', until: { arrived: 'lamplighter' }, max: 7 },
      { a: 'tripod.face', id: 'lamplighter', at: HOME, hold: true }, { a: 'tripod.eye', id: 'lamplighter', at: 'c00_eye' },
      light('room', [-37, 0.3, -88], [-49.4, 4.5, -90.8], 2.6), 1.8, upLook([-49.4, 4.4, -93.6], 2.6), 0.9, // the light comes up the front of the house and in at the window
      light('room', [-49.4, 4.5, -90.8], [-49.4, 4.3, -98.6], 6), 6.2, // once along the wall behind you, slowly
      // then nothing, and its feet; and it lets itself down in the road outside until the lamp is level with the glass
      lightOff, { a: 'tripod.eye', id: 'lamplighter', at: [-33, 0, -76] }, { a: 'tripod.walk', id: 'lamplighter', to: KNEEL, speed: 5 }, 2, upLook(FRONT, 3, 0.7, 19), { a: 'until', until: { arrived: 'lamplighter' }, max: 7 },
      { a: 'tripod.face', id: 'lamplighter', at: [-45.6, -96], hold: true }, { a: 'tripod.eye', id: 'lamplighter', at: [-41, 0.3, -96] }, { a: 'sound.duck', t: 4.6, depth: 0.1 }, { a: 'tripod.pose', id: 'lamplighter', pose: 'kneel' }, 4,
      { a: 'tripod.eye', id: 'lamplighter', at: 'c00_eye' }, light('room', [-41, 0.3, -96], [-49.2, 4.4, -97.6], 1.8), 1.8,
      { a: 'if', if: upstairs, then: [light('room', [-49.2, 4.4, -97.6], [-47.6, 3.5, -91], 6)], else: [light('room', [-49, 0.2, -98.5], [-41.4, 0.2, -91.5], 6)] }, 6.3, // and back, across the bed and the floor (a runner who stayed downstairs is looked for there)
      lightOff, { a: 'tripod.rise', id: 'lamplighter' }, { a: 'tripod.eye', id: 'lamplighter', at: [FOOT[0] + 0.4, 3.6, FOOT[2] + 1.4] }, 2.4, // (its lamp on the place where it means to tread: the shin is lit when it comes)
      // a foot comes down in the front garden, outside the window
      upLook(FRONT, 1.6, 0.7, 6), plant('lamplighter', FOOT, 14), { a: 'tripod.stomp', id: 'lamplighter', at: [FOOT[0], FOOT[2]], wait: true },
      { a: 'shake', amp: 0.9 }, { a: 'sound', name: 'thud', at: [FOOT[0], FOOT[2]], vol: 1 }, { a: 'sound.rattle', at: HOME }, { a: 'dust', at: [-42.5, 5.8, -92.4], r: 0.9, t: 2.4, n: 26 }, 2.2, // (and it stands there, lit, for as long as it takes to understand what it is)
      // the hull goes over the roof: plaster, the lamp on its flex, something dragged across the slates
      { a: 'tripod.eye', id: 'lamplighter', at: [-70, 0, -104] }, { a: 'tripod.walk', id: 'lamplighter', to: OVER1, speed: 2.4, turn: 0.5 }, 0.8, plant('lamplighter', FOOT, 0), 0.4, upLook([-42, 5.6, -92.8], 2.4), 0.6, // (the foot goes with it: held any longer, the shin leans in through the bedroom wall) // (up at the ceiling, but still to the front: a look the other way puts the camera through the partition)
      { a: 'shake', amp: 0.6 }, { a: 'sound', name: 'thud', at: HOME, vol: 0.6, rate: 1.6 }, swing(1), { a: 'dust', at: [-43.4, 5.8, -92.6], r: 1.5, t: 4, n: 80 }, 1.4, { a: 'sound.rattle', at: HOME },
      { a: 'until', until: { arrived: 'lamplighter' }, max: 4 },
      // the next foot: on the Hendersons' car, across the road (you hear it: you see it when you go out)
      { a: 'tripod.stomp', id: 'lamplighter', at: 'c00_car', wait: true },
      { a: 'prop.call', id: 'henderson_car', method: 'setCrushed', args: [true] }, { a: 'sound.alarm', at: 'c00_car' }, { a: 'shake', amp: 0.7 }, { a: 'sound', name: 'thud', at: 'c00_car', vol: 1 }, swing(0.8), 1,
      { a: 'tripod.walk', id: 'lamplighter', path: [HOME, REAR], speed: 4.4, turn: 0.6 }, 1.8, { a: 'shake', amp: 0.5 }, { a: 'sound', name: 'thud', at: HOME, vol: 0.6, rate: 1.5 }, { a: 'dust', at: [-43.4, 5.8, -92.8], r: 1.5, t: 3, n: 60 }, swing(1.2), 1.2,
      { a: 'sound.alarm', off: true }, { a: 'until', until: { arrived: 'lamplighter' }, max: 10 },
      // it stops. It turns round, and lets itself down again: the lamp comes down into the rear window, and stays
      { a: 'sound.duck', t: 12, depth: 0.06 }, { a: 'tripod.face', id: 'lamplighter', at: [-45.6, -93], hold: true, turn: 1 }, upLook([-49.6, 4.9, -92], 2.4, 0.7, 14), 1.8, { a: 'tripod.pose', id: 'lamplighter', pose: 'kneel' }, 3,
      { a: 'tripod.eye', id: 'lamplighter', at: 'c00_eye' }, light('room', [-54, 0.2, -88], [-43.4, 5.8, -93.2], 1.2, 2.5, true), 7,
      lightOff, { a: 'tripod.rise', id: 'lamplighter' }, { a: 'tripod.eye', id: 'lamplighter', at: [-66, 0, -78] }, 1.4, { a: 'caption', text: 'Do not look up.', t: 5 },
      { a: 'tripod.horn', id: 'lamplighter', phrase: 'horn', fall: true }, 2.4, { a: 'tripod.horn', id: 'lamplighter', phrase: 'horn', fall: true }, 2.4, { a: 'tripod.horn', id: 'lamplighter', phrase: 'horn', fall: true }, 3.4, // the horn, for the first time: three falling notes
      { a: 'tripod.walk', id: 'lamplighter', path: [[-66, -102], [-104, -96], [-160, -90]], speed: 3.2 }, 1.6, // it walks on, over the back gardens
      { a: 'tripod', id: 'second', at: [-29, -14], yaw: 180, kneel: true, lod: 0 }, { a: 'mark', id: 'c00_eye', at: [-30, 0, -40] }, 0.4, { a: 'tripod.rise', id: 'second' }, 3.4, // behind it, at the common, a second one stands up
      { a: 'sound.heartbeat', bpm: 0, level: 0 }, { a: 'flag.set', flag: 'c00_over_on', value: false }, { a: 'flag.set', flag: 'c00_hide' },
      { a: 'say', blip: false, who: 'hend', text: 'Number nine\'s got a cellar! Bring what you\'ve got! Number nine!', wait: true },
      { a: 'emit', event: 'c00_cross_go' },
    ] },
    { id: 'c00_overfail', on: (D, R) => hit('room')(D) || (!!D.flags.c00_over_on && !R.player.cine && !R.player.indoor && R.player.pos.y < 2 && Math.hypot(R.player.pos.x + 45.6, R.player.pos.z + 95) > 8.5), once: false, cooldown: 0.3, do: [
      kill('c00_over'), { a: 'flag.set', flag: 'c00_over_on', value: false }, ...failCard('room'), lightOff, { a: 'emit', event: 'c00_over_go' }] },
    // ------------------------------------------------------------------ the road (step 6): it sees movement first
    { id: 'c00_cross', on: { event: 'c00_cross_go' }, do: [
      { a: 'tripod.eye', id: 'second', at: 'c00_eye' },
      { a: 'repeat', n: 40, do: [light('street', [-30, 0, -64], [-30, 0, -138], 7, 6.5, false, 'second'), 7.7, light('street', [-30, 0, -138], [-30, 0, -64], 7, 6.5, false, 'second'), 7.7] }, // (the whole close, to its end: wherever tonight's No. 9 is)
    ] },
    { id: 'c00_streetfail', on: hit('street'), once: false, cooldown: 0.3, do: [...failCard('street'), { a: 'player.place', at: [-40.2, -95], yaw: 90 }, ...pose(false), lightOff, { a: 'fade', to: 'clear', t: 0.7 }] },
    // ------------------------------------------------------------------ CUT 3 — "Bless you" (20 s)
    { id: 'c00_bless', on: { all: ['c00_hide', { enter: STEPS9, who: 'all' }] }, do: [
      kill('c00_cross', 'c00_streetfail'), lightOff, { a: 'flag.set', flag: 'c00_in' },
      { a: 'cutscene', id: 'bless', max: 30, keepFade: true, hidePlayer: true, do: [
        { a: 'fade', to: 'black', t: 0.7, wait: true }, { a: 'despawn', id: 'lamplighter' }, { a: 'despawn', id: 'second' },
        { a: 'player.place', at: [CEL[0], -125.5], yaw: 180 }, // (unseen, outside its wall: a lamp is only lit within 70 m of the runner, and the steps are 113 m from this room)
        { a: 'prop.spawn', id: 'candle', kind: 'carried', args: ['lantern'], at: cel(0, 0), y: 0.34, collide: false },
        { a: 'npc', id: 'hend', at: cel(-1.5, -0.9), tint: 'brown', pose: 'kneel' }, { a: 'npc', id: 'mrsh', at: cel(-0.6, -1.6), tint: 'pale', pose: 'kneel' },
        { a: 'npc', id: 'dad', at: cel(0.6, -1.6), tint: 'blue', pose: 'kneel', carry: 'child' }, { a: 'npc', id: 'tray', at: cel(1.5, -0.9), tint: 'grey', pose: 'kneel' },
        { a: 'npc', id: 'n5', at: cel(-1.9, 0.3), tint: 'green', pose: 'crouch' }, { a: 'npc', id: 'n6', at: cel(1.9, 0.3), tint: 'red', pose: 'kneel' },
        { a: 'npc.face', id: 'hend', at: cel(0, 0) }, { a: 'npc.face', id: 'mrsh', at: cel(0, 0) }, { a: 'npc.face', id: 'dad', at: cel(0, 0) }, { a: 'npc.face', id: 'tray', at: cel(0, 0) }, { a: 'npc.face', id: 'n5', at: cel(0, 0) }, { a: 'npc.face', id: 'n6', at: cel(0, 0) },
        { a: 'crowd', id: 'rest', n: 5, form: 'line', path: [cel(-2.2, -2.0), cel(2.2, -2.0)], w: 0.5, seed: 3 }, { a: 'crowd.kneel', id: 'rest', face: cel(0, 0) },
        { a: 'env', exposure: 0.3, green: 0, t: 0 }, { a: 'lamps', on: true, at: cel(0, 0), r: 3.5, t: 0 }, // (the one light in Marlow. It has a street lamp's strength, a metre or two from eleven faces: the exposure is stopped down for it)
        { a: 'cam.cut', pos: cel(-1.4, 2.4, 1.0), look: cel(-1.7, -1, 0.8), fov: 44 }, { a: 'fade', to: 'clear', t: 1.4 }, // 3.1: candle. Eleven faces. A slow pan.
        { a: 'cam.move', pos: cel(-0.5, 2.4, 1.0), look: cel(1.0, -1, 0.8), t: 8, ease: 'io' }, 1.4, // (no further: the propped beams stand in the way)
        { a: 'caption', text: 'Eleven of you. Somebody had brought a kettle.', t: 5.4, if: { coop: false } }, { a: 'caption', text: 'Twelve of you. Somebody had brought a kettle.', t: 5.4, if: { coop: true } }, 6.6,
        { a: 'cam.cut', pos: cel(0.8, 1.3, 0.95), look: cel(-0.6, -1.6, 0.8), fov: 32 }, 0.9, // 3.2: Mrs Henderson sneezes
        { a: 'sound.sneeze', at: cel(-0.6, -1.6) }, 2.6, { a: 'caption', who: 'voice', text: 'Bless you.', t: 3 }, 3.5,
        { a: 'cam.cut', pos: cel(0.4, 1.7, 0.7), look: cel(0, 0, 0.32), fov: 30 }, { a: 'cam.move', fov: 24, t: 5, ease: 'lin' }, 3.6, // 3.3: hold on the candle
        { a: 'fade', to: 'black', t: 1.4, wait: true },
      ] },
      { a: 'flag.set', flag: 'c00_cellar' }, finish, // (the last step is ticked only now: a mission whose steps are all done ends itself)
    ] },
  ],
};
// (fx is imported so the ticker's module is the mission's own; it is started by the first `call` that needs it)
export const c00fx = fx;
