// Things runners say to each other without a microphone: a short list of calls, shown over the head of whoever made
// them to anyone close enough to have heard. Raid and HQ Defense carry them on the old `hail` event (open.js); story
// co-op has its own (`em`). A shout is a shout: the loud ones are heard by Scavengers and machines too.
// The first three are the old hails, in their old places: an older build picks one of those whatever number arrives.
export const SAY = [
  { t: 'Don\'t shoot!', loud: 1 }, { t: 'Friendly — passing through.', loud: 1 }, { t: 'Truce? There is a machine about.', loud: 1 },
  { t: 'I need meds.', loud: 1 }, { t: 'Follow me.' }, { t: 'Thank you.' }, { t: 'Wait. Hold here.' }, { t: 'Machine! Get down!', loud: 1 },
];
// the wheel: what each button says (FRIENDLY picks one of the three hails)
export const WHEEL = [{ k: 'friendly', n: 'FRIENDLY', s: 'Don\'t shoot', i: [0, 1, 2] }, { k: 'meds', n: 'NEED MEDS', s: 'I need meds', i: [3] }, { k: 'follow', n: 'FOLLOW ME', s: 'quiet', i: [4] }, { k: 'thanks', n: 'THANKS', s: 'quiet', i: [5] }, { k: 'wait', n: 'WAIT', s: 'quiet', i: [6] }, { k: 'machine', n: 'MACHINE!', s: 'Get down', i: [7] }];
export const HEAR = 45; // metres a call carries to another runner
const lineOf = (i) => SAY[Math.max(0, i | 0) % SAY.length];
// you say it: sent to everyone in the raid (they decide whether they were near enough), and heard by the world if it was loud
export function say(raid, k) {
  const p = raid.player, w = WHEEL.find((x) => x.k === k); if (!w || p.dead || raid.over) return false; if (raid.time - (raid.sayAt || -9) < 2.5) return false; raid.sayAt = raid.time; // (no spamming)
  const i = w.i[Math.floor(Math.random() * w.i.length)], L = SAY[i];
  if (raid.ow) raid.ow.net.send('hail', { i }); else if (raid.coop) raid.coop.send('em', { i });
  raid.toast('You ' + (L.loud ? 'call out' : 'sign') + ': “' + L.t + '”'); if (L.loud) raid.noise(p.pos, 30, 0.4, p); raid.audio.play('radio_blip', { vol: 0.35 }); return true;
}
// somebody said it: shown over their head if they are close and not dead
export function hear(raid, d, from) {
  const rp = raid.coop && raid.coop.partners.get(from); if (!rp || rp.dead || !d || typeof d !== 'object') return; const p = raid.player; if (Math.hypot(rp.pos.x - p.pos.x, rp.pos.z - p.pos.z) > HEAR) return;
  if (!rp.F) rp.F = { n: 'crew' }; /* (the bark's second line: story partners have no faction of their own) */ raid.hud.bark(rp, lineOf(d.i).t); raid.audio.play('radio_blip', { pos: rp.pos, max: 50, vol: 0.5 });
}
// story co-op: listen for the crew (Raid and HQ Defense already listen for `hail`)
export function attachSay(raid) { if (raid.coop && !raid.ow && raid.coop.net && raid.coop.net.on) raid.coop.net.on('em', (d, from) => hear(raid, d, from)); }
