// What nobody tells a new runner, said once, when it first matters: a line on the radio (the one thing on the HUD
// that wraps and waits to be read), never two at once, never while something is hunting you or you are in a fight.
// Each lesson is a flag in the save (`seen.t_*`) so it is said once per player, not once per raid. The same matter,
// in full, is the FIELD MANUAL (MANUAL below; menus.js draws it from the title, the Burrow menu and the pause menu).
import { ITEMS } from './data.js';
import { TIPS_VOICE, wireSpeaker, manualBurrow } from './campaign/lore.js';
import { isCampaign } from './campaign/missions/index.js';
import { bagCount } from './inv.js';
import { hurts, nextTreatment } from './wounds.js';

const GAP = 22, FIRST = 9; // seconds between lessons, and into a raid before the first
const by = (I, touch, kb, pad) => (I.padActive ? pad : I.touch ? touch : kb);
const near = (R, p, kind, d) => R.al.list.some((a) => a.kind === kind && !a.dead && Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < d);
// [flag, is it the moment?, what is said]. In order of what a runner meets first; the first unsaid one whose moment it is, is said.
const LESSONS = [
  ['ammo', (R, p) => !!p.weapon && !R.app.save.data.settings.ammoExact, (I) => 'There is no round count. Nobody counts in a fight. ' + by(I, 'Tap the ammo readout', 'Press B', 'Hold X') + ' to check the magazine: you get a word for it, not a number.'],
  ['body', (R, p) => !!p.wd.last, (I) => 'The small figure by your health is you. Amber where you have been hit, red where it is broken or bleeding hard. ' + by(I, 'Tap it', 'Press J', 'Press Back') + ' to see what will treat it.'],
  ['med', (R, p) => { const n = nextTreatment(p); return !!n && n !== 'bandage' && n !== 'medkit'; }, (I) => by(I, 'MED', 'Q', 'RB') + ' reaches for whatever the worst wound needs: tourniquet, splint, painkillers. You need not choose.'],
  ['noise', (R, p) => !!p.action && p.action.kind === 'heal', () => 'Treating a wound is heard nine metres off, and a hit stops it. Get behind something first.'],
  ['pain', (R, p) => hurts(p.wd), () => 'That shake in your hands is pain. Painkillers hold it off for two and a half minutes. Treating what causes it lasts longer.'],
  ['thirst', (R, p) => p.wd.water < 55, () => 'A long raid dries you out, and running dries you twice as fast. Under a third of your water the stamina bar shortens until you drink.'],
  ['weight', (R, p) => !!(p.enc && p.enc.n), () => 'Weight tells. Past 20 kilos you are slower and heard further. Past 32, worse. Past 44 you rattle and cannot run. Leave something.'],
  ['rounds', (R, p) => p.bag.some((s) => ITEMS[s.id] && ITEMS[s.id].round), () => 'Those are special rounds. USE them from the pack to load them, and again to go back to plain. Subsonic is quiet. Steel core bites a machine.'],
  ['wheel', (R) => !!R.hud._hl, (I) => by(I, 'HAIL', 'H', 'Click the right stick') + ': six calls, no microphone. A sign is silent. A shout is heard, and not only by your friends.'],
  ['map', (R, p) => bagCount(p.bag, 'map') > 0, (I) => 'That is a survey sheet. ' + by(I, 'PACK, then USE it', 'Press N', 'Hold Back') + ' to unfold it. The hatches are pencilled on. You are not: read the streets.'],
  ['mask', (R, p) => bagCount(p.bag, 'mask') > 0, () => 'A cloth mask goes on by itself when you breathe black smoke. Nine seconds of air, then it is spent. Use them to climb.'],
  ['censer', (R, p) => near(R, p, 'censer', 70), () => 'The squat one with the tube is a Censer. It throws black smoke where people are seen or heard. The smoke lies low: one floor up is clean air. The tube glows before it fires.'],
  ['sower', (R, p) => near(R, p, 'sower', 60), () => 'A Sower. It throws banks of earth across the roads and seeds the weed in them. It will not fight you. Mind your road home: it may not be there.'],
  ['listener', (R, p) => near(R, p, 'listener', 55), () => 'A Listener, on its tether. No eye: it hears. Crouch past and it hears nothing. Run or shoot and it fills, tolls, and a Tripod walks to the sound.'],
  ['weed', (R, p) => !!p.inWeed, () => 'The weed hides you while you crouch in it. Not standing. And not from a Tripod within twelve metres: that close, it sees you all the same.'],
];
// who gives the lesson: Tomas until the last boats (c06), then Wren, who has his headphones; whoever was carried out of
// the Pens once that is decided; and Wren on any night Tomas is not on the wire (mission.noTomas)
// (in co-op the campaign is the host's: a guest's lessons come in the voice the host's story has reached. main.js campDoneNow / campFlags)
const tipVoice = (S, m, app) => { const d = (app && app.campDoneNow && app.campDoneNow()) || S.done || {}, f = (app && app.campFlags && app.campFlags()) || (S.camp && S.camp.flags) || {}; return d.c09 ? wireSpeaker(f) : m.noTomas || d[TIPS_VOICE.until] ? TIPS_VOICE.after : TIPS_VOICE.before; };
// Who says one of the game's stock radio lines (raid.stock) tonight. Outside the campaign: whoever the line was written for.
// Inside it: the voice the story has reached, never someone the runner has not met or has buried. '' = nobody is on the
// wire yet (c01, until Tomas hands over a handset): the line is not said.
export function stockVoice(raid, who) {
  const m = raid.mission || {}, S = (raid.app.save && raid.app.save.data) || {}; if (!isCampaign(m) || (who !== 'tomas' && who !== 'wren')) return who;
  return m.id === 'c01' && m.noTomas ? '' : tipVoice(S, m, raid.app);
}
// once a frame from the HUD; it looks twice a second
export function tipTick(raid, dt) {
  raid._tipT = (raid._tipT || 0) - dt; if (raid._tipT > 0) return; raid._tipT = 0.5; raid._tipCd = (raid._tipCd === undefined ? FIRST : raid._tipCd) - 0.5; if (raid._tipCd > 0) return;
  const m = raid.mission || {}, p = raid.player, S = raid.app.save && raid.app.save.data; if (!S || !p || raid.tutorial || m.pen || m.silent || raid.over || raid.uiOpen) return;
  if (p.dead || p.downed || p.grabbed || p.caged || (raid.al && raid.al.grip) || p.combatT > 0 || raid.combatT > 0 || p.detect >= 0.45 || raid.radioQ.length || raid.radioT > 0) return; // (not now: something else has the runner's attention)
  const seen = S.seen || (S.seen = {}), I = raid.input;
  // (a mission that teaches a thing in its own words says which stock lessons to leave unsaid: `noTips: true`, or `noTips: ['body', …]` by lesson id. They are not marked as learned: another night may still say them.)
  if (m.noTips === true || !stockVoice(raid, 'tomas')) return; const skip = Array.isArray(m.noTips) ? m.noTips : null;
  for (const L of LESSONS) { if (seen['t_' + L[0]] || (skip && skip.includes(L[0])) || !L[1](raid, p)) continue; seen['t_' + L[0]] = 1; raid._tipCd = GAP; raid.radio([[tipVoice(S, m, raid.app), L[2](I)]]); return; }
}

// ---------------------------------------------------------------- the field manual
// Sections of short entries: [heading, text]. Numbers are the game's own (wounds.js, extras.js PALL, the machines' files).
export const MANUAL = [
  { k: 'wounds', n: 'WOUNDS', rows: [
    ['The figure', 'The small figure by your health bar is you: head, body, arms, legs. Grey is sound. Amber has been hit. Red is broken, or bleeding hard. Tap it (J on keys, Back on a controller) for what is wrong and what treats it.'],
    ['Where it lands', 'A shot in the head costs you double and rings your ears: blurred edges and drifting aim for nine seconds. Legs take a little less. A hard hit to a leg or an arm may break it. So does a long fall.'],
    ['Bleeding', 'A light bleed: a bandage stops it. A heavy bleed drains you fast: a tourniquet (1.5 s) or a trauma kit (5 s) stops it. A bandage only turns it into a light one. Left alone, neither stops.'],
    ['Broken', 'A broken leg limps and cannot run. A broken arm shakes your aim and slows your reloads. A splint (4 s) sets either. Painkillers let you run on a broken leg, badly.'],
    ['Pain', 'Pain rises with every hit and stays while wounds go untreated. Past a point your hands shake. Painkillers hold it off for two and a half minutes.'],
    ['Thirst', 'A long raid dries you out; running, twice as fast. Under a third of your water the stamina bar shortens until you drink.'],
    ['The MED button', 'MED (Q, RB) reaches for whatever the worst wound needs. You need not choose. Its badge counts every bandage, kit, tourniquet, splint and pill you carry.'],
    ['It is heard', 'Treating takes time, a hard hit stops it, and it is heard nine metres off. Do it behind a wall.'],
    ['Down', 'Once a raid, alone and about to die, you go down instead and can drag yourself up: hurt, bleeding and loud. A heat ray, a foot, a falling building or a machine\'s poison does not give you that.'],
  ] },
  { k: 'weight', n: 'WEIGHT & NOISE', rows: [
    ['Four steps', 'Under 20 kg you move as you are. LOADED, from 20: a little slower, heard a little further. HEAVY, from 32: slower, louder, and running tires you fast. OVERLOADED, from 44: you rattle as you walk and cannot run.'],
    ['What is heard', 'Running, shots, treating a wound, dead white weed underfoot, a cough in the smoke. Crouching is quietest. Rain covers some of it. Indoors is not silent.'],
    ['Attention', 'Shots, sprinting and alarms wake the district. The bar under the compass fills; at each quarter more comes looking, and the hatch takes longer to open.'],
    ['Leave it', 'What you cannot carry quietly you cannot carry home. Drop from the pack. Take what is worth most for its weight.'],
  ] },
  { k: 'ammo', n: 'AMMO', rows: [
    ['No count', 'Nobody counts rounds in a fight, so the screen does not. The number shown is what is in your pack, not in the gun.'],
    ['Checking', 'Tap the ammo readout (B on keys, hold X on a controller). It takes a second and gives a word: FULL, NEARLY FULL, ABOUT HALF, LOW, ALMOST EMPTY. Fire again and you are guessing again.'],
    ['If you must', 'Settings → Ammo counter → EXACT puts the number back.'],
    ['Special rounds', 'USE them from the pack to load them; USE again to go back to plain. Subsonic 9 mm: a third of the noise, a little less punch, shorter reach. Steel-cored 5.56: three times the bite on a machine\'s hull.'],
    ['The knife', 'From behind, on a person: silent. A blade is good for five, then it snaps.'],
  ] },
  { k: 'machines', n: 'THE MACHINES', rows: [
    ['Pyre', 'The fighting-machine. It patrols, and what it sees it burns. HEAT RAY on your screen means it has you: put a building between you and the eye. The ray does not follow through walls. The eye opens to fire, and an open eye is the place to hit it. Stay indoors too long and it brings the building down. Never cross under one: the feet kill outright.'],
    ['Gleaner', 'The collector. It does not burn you, it takes you. Its eye-stalk goes in through doors and windows: crouch, keep still, stay out of its light, or shoot the head off it. When the arm reaches, break its line; when it has you, tap FIRE and do not stop. A closed basket opens to an EMP or to gunfire on the latch.'],
    ['Stunned', 'An EMP charge is twelve seconds of silence and springs every basket latch. A stunned machine takes a quarter more. Small arms on the hull do little; the eye is the place.'],
    ['The great ones', 'The Colossus: a Pyre half again the size. The Reaper: a Gleaner that reaches further. The Stormwalker: the ground is poison for thirty metres round it. All three are sealed until you strip the armour bands from two legs. Then it kneels and hangs its core out: shoot that. It rises angrier, with a slam. Three times, at the least.'],
    ['Lantern', 'A small scout with a lamp. If it sees you it calls a Tripod. Kill it quickly, and remember every shot carries.'],
    ['Mender', 'Low, five-legged, the machines\' hands. It mends stunned and damaged Tripods, and it goes where they cannot: through a door, across a ground floor, to whoever is hiding or lying hurt. It sees at 16 metres and smells a hiding place at 9. It drags you out toward the nearest machine. It cannot climb: go up the stairs. Shoot it, or USE to cut loose with a knife.'],
    ['Censer', 'A squat carriage with a tube on its back. It throws black smoke where people are seen or heard, 10 to 110 metres off, one canister every sixteen seconds. The tube rises and glows before each shot. It is slow.'],
    ['Black smoke', 'Heavier than air. It spreads eleven metres from where it burst, lies forty seconds, and stays under the first storey: an upper floor or high ground is clean. In it you have a second and a half of held breath, then it costs eleven health a second, and the coughing is heard. A cloth mask goes on by itself: nine seconds. A Tripod walking through blows it off.'],
    ['Vigil', 'The flying-machine: a dark ray high over the district with one cone of pale light. It does not fight. Stand in the light about a second (two, crouched and still) and it holds you, and every Tripod within 280 metres knows where you are. A roof breaks it. Smoke breaks it. Rifle fire brings it down; an EMP drops it.'],
    ['Sower', 'A long crawler that works along the roads, throwing a bank of earth across the carriageway every half minute and seeding red weed in it. Up to four banks: a road you came in by that you will not go out by, and a wall to crouch behind. It does not fight; hurt, it calls. Its armour is thick, except while it digs: the open maw takes double.'],
    ['Listener', 'A Lantern with no eye, hung on a tether. You cannot hide from it, only be quiet near it: it hears to 70 metres. Running and gunfire fill it; full, it tolls and the nearest Tripod walks to the sound. Crouch past. A Rattler deafens it while it rings. One clean burst kills it. An EMP burns it out.'],
  ] },
  { k: 'land', n: 'THE LAND', rows: [
    ['Red weed', 'It grows wherever there is water. Crouch in a thick stand and it hides you: not standing, not from a Tripod within twelve metres. It drags at your legs, and it rustles.'],
    ['White weed', 'Dead weed. It goes white from the root and breaks like glass: loud underfoot, heard streets off, and it hides nothing. Go round.'],
    ['Black powder', 'What the smoke leaves when it settles. It keeps your footprints, and crews read them and follow. Walk round it.'],
    ['Signs', 'Birds going up: something tall is walking where they came from. A dog barking at nothing hears one first. Lamps gutter when a machine is near.'],
    ['Hiding', 'Beside a vehicle, a bin or a locker: HIDE (V). Hold FIRE to hold your breath when they come close. If it watched you go under, it knows.'],
    ['The map', 'A district map, if you find one: N on keys, hold Back on a controller, or USE it from the pack. North is up. Hatches are pencilled on. It does not show where you are.'],
    ['The sweep', 'When the clock runs out the sky goes dark and everything still outside is taken. Be at a hatch before it.'],
  ] },
  { k: 'hq', n: 'YOUR HQ', rows: [
    ['The Burrow', manualBurrow(), 'souls'], // (menus.js redraws this row with the board's own SOULS figure: manualBurrow(souls))
    ['The compound', 'HQ Defense and Raid. Inside your own walls nothing can hurt you, and the infirmary sets every wound right in three seconds. The stash keeps what you bank; the secure pouch keeps your best stacks when you die.'],
    ['The flag', 'Give materials at the flag to raise the defences: ramparts, bracing crews, a heat-ray turret, floodlights, pulse mines. The BUILD table lays out the yard. Rebar, cut timber and quarry steel each come from their own district.'],
    ['The siege', 'On Sunday the machines come for the compound. Hold the walls for three minutes. A drill can be run any day. Hold, and you are paid in XP and supplies. Fall, and the defences are in ruins and things are gone from the stash.'],
    ['Calls', 'With a crew: the call wheel (HAIL, H, click the right stick). Six calls. Signs are silent; shouts are heard by everything. FRIENDLY first, when you see a stranger first.'],
  ] },
];
