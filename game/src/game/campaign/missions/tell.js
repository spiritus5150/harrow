// A word to ONE runner. What a mission's own host-side eyes see (a searchlight, a cordon, the thing at the window) may be
// the guest, and the guest is on another device: `tell(D, who, i)` puts line i of the list on the screen of whoever it is
// about, and on nobody else's. The mission's script must hold the action once, so that it is numbered: `tellBeat`.
import { LEAF } from '../../director/index.js';
const SAY = [
  ['warn', 'THE LIGHT IS ON YOU. GET DOWN. KEEP STILL.', 1.2], ['warn', 'THE LIGHT IS ON YOU. STAND STILL.', 1.2],
  ['warn', 'THE CORDON HAS AN EDGE OF YOU. GET DOWN', 1.6], ['warn', 'THE CHOIR ARE LOOKING FOR YOU', 1.6],
  ['toast', 'It saw you in the open.'], ['toast', 'You moved in its light.'], ['toast', 'You stood up in its light.'], ['toast', 'It heard you breathe.'],
  ['warn', 'THE RAY IS ON THE GROUND FLOORS', 3],
];
const ACT = { a: 'tell.one' }, say = (D, i) => { const l = SAY[i | 0]; if (l) D.raid.hud[l[0]](l[1], l[2]); };
export const tellBeat = { id: 'tell_one', on: { event: 'tell:never' }, do: [ACT] };
export const TELL = Object.fromEntries(SAY.map((l, i) => [l[1], i]));
export function tell(D, who, i) { const R = D.raid; if (who === R.player) { say(D, i); return; } const u = D.uid.get(ACT); if (R.coop && u !== undefined) for (const [id, o] of R.coop.partners) if (o === who) D._send({ k: 'x', u, i: 0, d: i }, id); }
queueMicrotask(() => { LEAF['tell.one'] = { keep: false, host: false, fn: (D, p, inst, age, auth) => { if (!auth && !inst) say(D, D.in); } }; });
