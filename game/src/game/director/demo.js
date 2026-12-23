// A showcase of the director on the Marlow street by the east hatch: one of everything, in about ninety seconds.
// Play it with ?scene=demo, or window.__dbg.director.play('demo') in any Marlow raid. It is also what test/director.js
// drives, and the worked example CAMPAIGN_API.md points at. Coordinates are Marlow's own (its layout is fixed by seed):
// the east-west road is z = 16, the runner comes up at [119, 18], house b:79 stands at [133, 34], b:59 at [82, -3].
import { registerScene, SCENES } from './index.js';

const ROAD_W = [30, 16], HOUSE = 'b:79';
registerScene('demo', { do: [
  { a: 'mark', id: 'pit', at: ROAD_W },
  { a: 'cutscene', id: 'arrival', face: ROAD_W, do: [
    { a: 'cam.cut', pos: [124, 5.5, 24], look: [40, 30, 16], fov: 50 },
    { a: 'crowd', id: 'folk', n: 120, at: [74, 16], r: 10, seed: 9 },
    { a: 'npc', id: 'mara', name: 'MARA', at: [112, 14], yaw: -90, tint: 'red' },
    { a: 'npc.face', id: 'mara', at: 'pit' },
    { a: 'caption', text: 'Marlow Heights. The ninth night.', type: true, t: 3 },
    { a: 'battle', dir: 250, arc: 40, intensity: 0.8 },
    1.2,
    { a: 'cylinder', at: 'pit', fall: 3.2, yaw: 60, wait: true },
    { a: 'slowmo', k: 0.3, t: 1.2 },
    { a: 'crowd.flee', id: 'folk', from: 'pit', dist: 34, then: 'cower' },
    { a: 'cam.move', pos: [96, 3.2, 22], look: [40, 4, 16], fov: 42, t: 3.5, ease: 'io', wait: true },
    { a: 'card', title: 'THE NINTH CYLINDER', sub: 'It was still warm when they walked out to look at it.', t: 2.2, veil: false, wait: true },
  ] },
  { a: 'cutscene', id: 'walker', face: [60, 16], do: [
    { a: 'tripod', id: 'pyre', at: [-8, 16], yaw: 90 },
    { a: 'cam.cut', pos: [92, 2.2, 10], look: 'pyre', fov: 46 },
    { a: 'cam.track', at: 'pyre', lag: 3 },
    { a: 'cam.shake', hand: 0.6 },
    { a: 'tripod.walk', id: 'pyre', to: [44, 16], speed: 6, wait: true },
    { a: 'tripod.horn', id: 'pyre', phrase: 'horn' },
    { a: 'npc.walk', id: 'mara', to: [128, 30], run: true },
    { a: 'crowd.run', id: 'folk', path: [[150, 16]], then: 'vanish', sel: { frac: 0.4 }, w: 6 },
    2,
    { par: [
      [{ a: 'tripod.fire', id: 'pyre', crowd: 'folk', t: 5, frac: 0.7, wait: true }],
      [{ a: 'cam.move', pos: [100, 7, 26], t: 5, ease: 'io' }, 2.5, { a: 'lamps', on: false, at: [99, 16], r: 90, t: 3 }],
    ] },
    { a: 'cam.cut', pos: [104, 3, 14], look: 'b:59', fov: 50 },
    { a: 'cam.track', at: { of: 'b:59', up: 4 }, lag: 2 },
    { a: 'tripod.raze', id: 'pyre', b: 'b:59', wait: true },
    { a: 'prop', id: 'train', model: 'train_boxcar', n: 8, path: [[146, -210], [146, 210]], speed: 26 },
    { a: 'cam.cut', pos: [126, 2.4, 10], look: [146, 3, 30], fov: 55 },
    { a: 'player.walk', to: [133, 33], run: true },
    3.5,
    { a: 'fade', to: 'black', t: 0.6, wait: true },
    { a: 'player.place', at: [133, 33] }, { a: 'player.pose', crouch: true },
    { a: 'fade', to: 'clear', t: 0.8 },
  ] },
  // playable: the runner is in the house and has the stick again, but cannot run or shoot, while it comes to the window
  { a: 'playable', slow: true, noWeapons: true, do: [
    { a: 'say', who: 'wren', text: 'It is coming down your street. Stay off the window wall. Do not run.' },
    { a: 'tripod.loom', id: 'pyre', b: HOUSE, side: [100, 16], speed: 5, t: 5, wait: true },
    { a: 'nudge', to: 'pyre', t: 2 },
    { a: 'tripod.horn', id: 'pyre', phrase: 'lost' },
    { a: 'tripod.rise', id: 'pyre', wait: true },
  ] },
  { a: 'choice', id: 'demo_mara', prompt: 'Mara is at the back door with a child that is not hers.\nThere is room below for one more.', options: [
    { id: 'take', text: 'Bring them both down', hint: 'Two more mouths. The Burrow will remember.' },
    { id: 'leave', text: 'Point her at the church and go', hint: 'You will not see her again.' },
  ] },
  { a: 'if', if: { flag: 'demo_mara', eq: 'take' }, then: [{ a: 'npc.follow', id: 'mara', who: 'player' }, { a: 'say', who: 'you', text: 'Stay on my heels. Step where I step.' }], else: [{ a: 'npc.walk', id: 'mara', to: [123, 52], run: true }] },
  { a: 'tripod.walk', id: 'pyre', to: [70, 16], speed: 5, wait: true },
  { a: 'shell', at: 'pyre', spread: 14, from: [0, -400] }, 0.9, { a: 'shell', at: 'pyre', spread: 8, from: [0, -400] }, 2.4,
  { a: 'tripod.fall', id: 'pyre', dir: 200, wait: true },
  { a: 'battle', off: true },
  { a: 'flag.set', flag: 'demo_done' },
] });

// short pieces the tests use on their own (and handy to copy from)
registerScene('demo_cut', { do: [
  { a: 'cutscene', id: 'cut', do: [
    { a: 'cam.cut', pos: [124, 6, 26], look: [100, 2, 16], fov: 48 },
    { a: 'crowd', id: 'c', n: 60, at: [100, 16], r: 7, seed: 3 },
    { a: 'npc', id: 'ned', name: 'NED', at: [116, 12] },
    { a: 'caption', text: 'They stood in the road and watched it come.', t: 3 },
    { a: 'npc.walk', id: 'ned', to: [104, 20] },
    { a: 'crowd.flee', id: 'c', from: [80, 16], dist: 20 },
    { a: 'cam.move', pos: [118, 3, 22], t: 3, wait: true },
    { a: 'crowd.kneel', id: 'c', sel: { frac: 0.5 } },
    2,
    { a: 'flag.set', flag: 'cut_seen' },
  ] },
  { a: 'flag.set', flag: 'cut_over' },
] });
registerScene('demo_tripod', { do: [
  { a: 'tripod', id: 'tame', at: [80, 16], yaw: 90 },
  { a: 'tripod.walk', id: 'tame', to: [104, 16], speed: 6, wait: true },
  { a: 'tripod.eye', id: 'tame', at: 'player' },
  { a: 'tripod.fire', id: 'tame', at: 'player', t: 2.5, charge: 0.8, wait: true },
  { a: 'flag.set', flag: 'fired_tame' },
] });
registerScene('demo_collect', { do: [
  { a: 'tripod', id: 'reap', caste: 'gleaner', at: [96, 16], yaw: 90 },
  { a: 'crowd', id: 'pen', n: 40, at: [108, 16], form: 'rows', cols: 8, yaw: -90, pose: 'kneel', seed: 5 },
  { a: 'tripod.lift', id: 'reap', crowd: 'pen', n: 4, every: 0.8, wait: true },
  { a: 'flag.set', flag: 'lifted' },
] });

export const DEMO_MISSION = {
  id: 'dir_demo', chapter: 1, level: 'marlow', name: 'Director Demo', time: 0, gleaners: 0, def: { tripods: 0, drones: 0, rivals: [] }, aliens: { listener: 0 }, steps: [], radio: { start: [], step: [] }, reward: {},
  cast: { mara: { n: 'Mara', role: 'Stranger', c: '#e0a08a' } },
  spawn: [119, 18, -90], script: [],
};
SCENES.demo.mission = DEMO_MISSION;
