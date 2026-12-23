// Death that teaches: what killed you, from where, in what state you were, what you carried and what was covered, and
// one thing to do differently. Words only: there is no replay. Built at the moment of death (the pack is emptied right
// after), shown on the card while a Raid runner waits to wake inside the walls, and on the screen after any raid.
import { ITEMS } from './data.js';
import { isCampaign } from './campaign/missions/index.js';
import { woundLine } from './wounds.js';

const COMPASS = ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'];
const ZONE = { head: 'the head', torso: 'the body', arm: 'an arm', leg: 'a leg' };
const TIPS = {
  heat: 'A heat ray cannot follow you through a wall. When HEAT RAY shows, put a building between you and the eye before anything else.',
  stomp: 'A Tripod\'s feet kill outright. Never cross under one: go round, or go indoors until it has passed.',
  taken: 'A collector\'s arm lets go if you tear at it at once, or if somebody shoots the arm. An EMP opens a closed basket.',
  rad: 'The glow around a Stormwalker is poison for thirty metres. Fight it from further off, or not at all.',
  crush: 'A machine that has chased you indoors will bring the building down. Leave by the far door before it reaches the wall.',
  fall: 'A long fall breaks a leg before it kills. Use the stairs, and carry a splint.',
  choke: 'Black smoke lies low and does not climb. Go up a floor, or onto high ground, and wait: it thins in under a minute. A cloth mask buys nine seconds.',
  bleed: 'Bleeding does not stop by itself. A bandage for a light bleed; a tourniquet or a trauma kit for a heavy one. Treat it behind cover before you run.',
  runner: 'Another runner got the first shot. Use FRIENDLY on the call wheel when you see someone first, stay off the road, and bank often.',
  rival: 'They heard you before they saw you. Crouch near camps, travel light, and keep a wall between you and the shots.',
  kit: 'The scavenger kit is for getting out with something, not for winning fights. Loot the edges and leave by the nearest hatch.',
  sweep: 'The sweep takes everything still outside. Head for a hatch when the three-minute warning comes, not after.',
  other: 'Slow is quiet and quiet is alive. Check the compass for the nearest hatch before you need it.',
};
const top = (t, n) => Object.keys(t).filter((k) => ITEMS[k] && t[k] > 0).sort((a, b) => ITEMS[b].v * t[b] - ITEMS[a].v * t[a]).slice(0, n).map((k) => (t[k] > 1 ? t[k] + ' ' : '') + ITEMS[k].n).join(', ');
// info: what the killing blow was (as takeDamage had it). x: { cause, insured: { id: n }, kept: [{ id, n }], kit, sweep }
export function deathReport(raid, info = {}, x = {}) {
  const p = raid.player, L = p.lastHurt, recent = L && raid.time - L.t < 25 ? L : null, src = (info.from && info.from.pos ? info.from : null) || (recent && recent.x !== undefined ? { pos: { x: recent.x, z: recent.z } } : null), type = info.type === 'bleed' && recent ? recent.type : info.type;
  const rows = [['WHAT HAPPENED', x.cause || 'Killed']];
  if (src) { const dx = src.pos.x - p.pos.x, dz = src.pos.z - p.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) /* (the compass in the HUD: +z is north, +x is west) */, k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; rows.push(['FROM', (d < 3 ? 'right beside you' : 'the ' + COMPASS[k] + ', ' + Math.round(d) + ' m away') + (recent && recent.zone && (type === 'bullet') ? ' · hit in ' + ZONE[recent.zone] : '')]); }
  const st = woundLine(p); if (st) rows.push(['YOUR STATE', st.toLowerCase() + (info.type === 'bleed' ? ' · you bled out untreated' : '')]);
  const car = raid.carried(), val = Object.keys(car).reduce((a, k) => a + (ITEMS[k] ? ITEMS[k].v * car[k] : 0), 0), n = Object.keys(car).length;
  rows.push(['YOU CARRIED', n ? top(car, 3) + (n > 3 ? ' and ' + (n - 3) + ' more' : '') /* (three: the card on a phone is short) */ + (isCampaign(raid.mission) ? '' /* (a story night: RATIONS there are days of food, not money) */ : ' · worth ' + val + ' rations') : 'nothing']);
  if (x.kept && x.kept.length) rows.push(['SECURE POUCH KEPT', x.kept.map((s) => (s.n > 1 ? s.n + ' ' : '') + ITEMS[s.id].n).join(', ')]);
  const ins = x.insured && Object.keys(x.insured).length ? top(x.insured, 6) : ''; rows.push(['INSURED', x.kit ? 'a scavenger kit run insures nothing, and risks nothing of yours' : ins || 'nothing was insured']);
  const tip = x.sweep ? TIPS.sweep : type === 'beam' || type === 'heat' ? TIPS.heat : TIPS[type] || (info.type === 'bleed' ? TIPS.bleed : type === 'bullet' ? (x.kit ? TIPS.kit : src && info.from && info.from.isRival ? TIPS.rival : info.from && info.from.netName ? TIPS.runner : TIPS.rival) : TIPS.other);
  rows.push(['NEXT TIME', info.type === 'bleed' && type !== 'bleed' ? TIPS.bleed : tip]);
  return { rows, type: type || 'other' };
}
