// Static game data: items, weapons, loot tables, crafting, upgrades.

export const ITEMS = {
  // ---- ammo
  a9: { n: '9mm rounds', cat: 'ammo', stack: 60, w: 0.012, v: 2, d: 'Common pistol and SMG ammunition.' },
  a556: { n: '5.56 rounds', cat: 'ammo', stack: 60, w: 0.012, v: 4, d: 'Carbine ammunition. Army leftovers.' },
  a12: { n: '12-gauge shells', cat: 'ammo', stack: 20, w: 0.04, v: 5, d: 'Buckshot. Loud, final.' },
  a308: { n: '.308 rounds', cat: 'ammo', stack: 20, w: 0.025, v: 8, d: 'Full-power rifle cartridges.' },
  a50: { n: '.50 AP rounds', cat: 'ammo', stack: 6, w: 0.12, v: 60, d: 'Armour piercing. The only bullet a Tripod notices.' },
  // special rounds: `round` says which plain calibre it loads in place of and what it changes (dmg, noise, range, mach: against machines). USE in the pack loads it.
  a9s: { n: '9mm Subsonic', cat: 'ammo', stack: 60, w: 0.013, v: 4, use: 'load', round: { of: 'a9', dmg: 0.85, noise: 0.35, range: 0.7, quiet: 1 }, d: 'Slow and heavy. A third of the noise, a little less punch, shorter reach. USE to load it.' },
  a556ap: { n: '5.56 AP Rounds', cat: 'ammo', stack: 60, w: 0.013, v: 9, use: 'load', round: { of: 'a556', dmg: 0.95, mach: 3 }, d: 'Steel-cored. Three times the bite on a machine\'s hull. USE to load it.' },
  // ---- meds
  tourniquet: { n: 'Tourniquet', cat: 'med', stack: 2, w: 0.1, v: 28, use: 'tourniquet', d: 'Stops heavy bleeding, and any other. 1.5s.' },
  splint: { n: 'Splint', cat: 'med', stack: 2, w: 0.4, v: 32, use: 'splint', d: 'Sets a broken leg or arm. 4s.' },
  map: { n: 'District Map', cat: 'gear', stack: 1, w: 0.05, v: 30, use: 'map', d: 'A survey sheet somebody has pencilled the tunnel hatches onto. USE to unfold it. It does not show where you are.' },
  pills: { n: 'Painkillers', cat: 'med', stack: 4, w: 0.05, v: 26, use: 'pills', d: 'Two and a half minutes without pain. A broken leg will run on them, badly.' },
  bandage: { n: 'Bandage', cat: 'med', stack: 4, w: 0.1, v: 14, use: 'bandage', d: 'Stops a light bleed; a heavy one it only slows. Restores 15 health. 2.5s.' },
  medkit: { n: 'Trauma Kit', cat: 'med', stack: 2, w: 0.6, v: 60, use: 'medkit', d: 'Stops bleeding. Restores 60 health. 5s.' },
  stim: { n: 'Adrenal Shot', cat: 'med', stack: 2, w: 0.1, v: 75, use: 'stim', d: 'Unlimited stamina and steady hands for 30s.' },
  // ---- supplies
  food: { n: 'Tinned Food', cat: 'supply', stack: 6, w: 0.4, v: 12, use: 'eat', d: 'Feeds the Burrow. Eat in the field to restore stamina reserve.' },
  water: { n: 'Clean Water', cat: 'supply', stack: 4, w: 0.5, v: 12, use: 'drink', d: 'The Burrow drinks six litres a day. Every bottle counts.' },
  // ---- materials
  scrap: { n: 'Scrap Metal', cat: 'mat', stack: 10, w: 0.5, v: 5, d: 'Bent, burnt, useful.' },
  elec: { n: 'Electronics', cat: 'mat', stack: 8, w: 0.2, v: 16, d: 'Boards and capacitors the pulse did not cook.' },
  cloth: { n: 'Cloth', cat: 'mat', stack: 10, w: 0.1, v: 3, d: 'Becomes bandages, filters, blankets.' },
  chem: { n: 'Chemicals', cat: 'mat', stack: 6, w: 0.4, v: 14, d: 'Cleaning fluid, fertiliser, powder.' },
  fuel: { n: 'Fuel Can', cat: 'mat', stack: 3, w: 2.0, v: 30, d: 'Diesel. The generator eats it and keeps the lights on.' },
  rebar: { n: 'Rebar', cat: 'mat', stack: 8, w: 0.8, v: 12, d: 'Steel bar out of Ashgrove\'s broken slabs. The ramparts are built of it.' },
  timber: { n: 'Cut Timber', cat: 'mat', stack: 6, w: 1.0, v: 12, d: 'Squared pine from the Hollow Pines yards. Bracing for the walls.' },
  alloy: { n: 'Quarry Steel', cat: 'mat', stack: 6, w: 0.9, v: 20, d: 'Drill-grade alloy from Kestrel Ridge. The turret mast eats it.' },
  tools: { n: 'Tool Set', cat: 'mat', stack: 2, w: 1.2, v: 40, d: 'Proper tools. Rare now.' },
  // ---- valuables
  strongbox: { n: 'Sealed Strongbox', cat: 'val', stack: 1, w: 6, v: 400, d: 'Bank it. Every crew on the map heard it was found.' },
  watch: { n: 'Wristwatch', cat: 'val', stack: 5, w: 0.1, v: 35, d: 'Mechanical. Still ticking. The Quartermaster pays for these.' },
  meds_rx: { n: 'Antibiotics', cat: 'val', stack: 4, w: 0.1, v: 80, d: 'Worth more than gold. Worth more than you.' },
  battery: { n: 'Car Battery', cat: 'val', stack: 2, w: 4.0, v: 55, d: 'Heavy. Powers the radio room for a week.' },
  jewelry: { n: 'Jewellery', cat: 'val', stack: 5, w: 0.05, v: 45, d: 'Someone wore this to dinner once.' },
  // ---- alien
  shard: { n: 'Lattice Shard', cat: 'alien', stack: 6, w: 0.3, v: 70, d: 'A splinter of the Bloom. It hums in a key you feel in your teeth.' },
  lens: { n: 'Colossus Lens', cat: 'alien', stack: 2, w: 3.0, v: 900, d: 'The eye of a heat ray, still warm. Alien tech: the HQ can build with it.' },
  coil: { n: 'Reaper Coil', cat: 'alien', stack: 2, w: 3.0, v: 900, d: 'A tendon that lifts what it holds. Alien tech: the HQ can build with it.' },
  heart: { n: 'Storm Heart', cat: 'alien', stack: 2, w: 3.0, v: 900, d: 'It ticks on any counter you bring near. Alien tech: the HQ can build with it.' },
  core: { n: 'Tripod Core', cat: 'alien', stack: 1, w: 5.0, v: 600, d: 'Warm. Heavy. It turns to face north, always.' },
  // ---- gear
  emp: { n: 'EMP Charge', cat: 'gear', stack: 2, w: 2.5, v: 220, use: 'emp', d: 'Throw it at a Tripod. Twelve seconds of silence. Make them count.' },
  flare: { n: 'Signal Flare', cat: 'gear', stack: 3, w: 0.2, v: 25, use: 'flare', d: 'Draws every eye and every lens. Tripods walk to the light.' },
  decoy: { n: 'Rattler', cat: 'gear', stack: 3, w: 0.3, v: 20, use: 'decoy', d: 'A wind-up alarm in a biscuit tin. Throw it: machines and people walk to the noise for fifteen seconds.' },
  smoke: { n: 'Smoke Canister', cat: 'gear', stack: 2, w: 0.5, v: 35, use: 'smoke', d: 'Twenty seconds of thick smoke. Nothing sees through it: not eyes, not lenses.' },
  knife: { n: 'Field Knife', cat: 'gear', stack: 2, w: 0.3, v: 30, use: 'knife', d: 'A spare blade. Yours is good for five quiet kills from behind, then it snaps. Use it to swap a worn one out.' },
  mask: { n: 'Cloth Mask', cat: 'gear', stack: 3, w: 0.1, v: 18, d: 'Rag, charcoal and vinegar. Goes on by itself when you breathe black smoke: nine seconds of air, then it is spent. The smoke lies low — climb.' },
  // ---- weapons (as items)
  w_pistol: { n: 'Service Pistol', cat: 'weapon', stack: 1, w: 1.0, v: 90, weapon: 'pistol' },
  w_smg: { n: 'Courier SMG', cat: 'weapon', stack: 1, w: 2.6, v: 260, weapon: 'smg' },
  w_carbine: { n: 'Patrol Carbine', cat: 'weapon', stack: 1, w: 3.2, v: 420, weapon: 'carbine' },
  w_shotgun: { n: 'Pump Shotgun', cat: 'weapon', stack: 1, w: 3.4, v: 280, weapon: 'shotgun' },
  w_rifle: { n: 'Deer Rifle', cat: 'weapon', stack: 1, w: 4.0, v: 380, weapon: 'hunting_rifle' },
  w_amr: { n: 'Longbow AMR', cat: 'weapon', stack: 1, w: 12.0, v: 1500, weapon: 'amr' },
  // ---- armour / packs
  ar_jacket: { n: 'Padded Jacket', cat: 'armor', stack: 1, w: 2, v: 80, armor: 0.15, d: 'Absorbs 15% of bullet damage.' },
  ar_vest: { n: 'Police Vest', cat: 'armor', stack: 1, w: 4, v: 240, armor: 0.3, d: 'Absorbs 30% of bullet damage.' },
  ar_plate: { n: 'Plate Carrier', cat: 'armor', stack: 1, w: 8, v: 620, armor: 0.45, d: 'Absorbs 45% of bullet damage. Heavy.' },
  pk_satchel: { n: 'Satchel', cat: 'pack', stack: 1, w: 0.5, v: 30, slots: 8, d: '8 slots.' },
  pk_day: { n: 'Daypack', cat: 'pack', stack: 1, w: 1, v: 140, slots: 12, d: '12 slots.' },
  pk_ruck: { n: 'Rucksack', cat: 'pack', stack: 1, w: 2, v: 380, slots: 18, d: '18 slots.' },
  pk_exp: { n: 'Expedition Pack', cat: 'pack', stack: 1, w: 3, v: 800, slots: 24, d: '24 slots.' },
  // ---- keepsakes (campaign rewards that are worth nothing and are kept: not quest items, so no mission takes them back; value 0, so Odile will not buy them)
  k_handset: { n: 'Tomas\'s Handset', cat: 'val', stack: 1, w: 0.3, v: 0, d: 'It does not work. Keep it.' },
  // ---- quest
  q_medicine: { n: 'Insulin Cooler', cat: 'quest', stack: 3, w: 1, v: 0, d: 'For Tomas. For as long as it lasts.' },
  q_radio: { n: 'Radio Component', cat: 'quest', stack: 4, w: 0.5, v: 0, d: 'Valves and crystals for the long-wave set.' },
  q_supplies: { n: 'Burrow Supply Crate', cat: 'quest', stack: 3, w: 3, v: 0, d: 'Stencilled in Odile\'s handwriting. Ours.' },
  q_generator: { n: 'Generator Part', cat: 'quest', stack: 3, w: 2, v: 0, d: 'An injector pump, a regulator, a belt.' },
  q_recorder: { n: 'Hymn Recording', cat: 'quest', stack: 3, w: 0.2, v: 0, d: 'Tape. Three notes, over and over, and something underneath.' },
  q_tags: { n: 'Runner\'s Tags', cat: 'quest', stack: 4, w: 0.05, v: 0, d: 'Scratched steel. A name you knew.' },
  q_sample: { n: 'Bloom Sample', cat: 'quest', stack: 4, w: 0.5, v: 0, d: 'Sealed in a jar. It is still growing.' },
  q_beacon: { n: 'Pulse Beacon', cat: 'quest', stack: 3, w: 3, v: 0, d: 'Wren\'s machine. Plays the Hymn backwards.' },
  q_pharma: { n: 'Dispensary Stock', cat: 'quest', stack: 3, w: 0.4, v: 0, d: 'Sealed boxes with Ines\'s handwriting on the labels.' },
  q_cache: { n: 'Aubrey\'s Cache', cat: 'quest', stack: 2, w: 2, v: 0, d: 'An ammunition tin, soldered shut. Somebody meant to come back for it.' },
  q_seed: { n: 'Seed Stock', cat: 'quest', stack: 3, w: 0.3, v: 0, d: 'Paper packets, dry and labelled. Next year, in a tin.' },
  // (the campaign "The Smallest Things": what Odile's lists ask for. Shells, sacks and stretchers are carried in the arms: director loads, not items.)
  q_oil: { n: 'Lamp Oil', cat: 'quest', stack: 2, w: 2, v: 0, d: 'A can of paraffin. The lower platform has been dark for three nights.' },
  q_cloth: { n: 'Bale of Respirator Cloth', cat: 'quest', stack: 1, w: 8, v: 0, d: 'Civil defence issue, by the bale. Tomas says we will want it.' },
  q_fever: { n: 'Fever Powders', cat: 'quest', stack: 3, w: 1, v: 0, d: 'A case from the Marlow clinic. Something to bring the heat down.' },
  q_spuds: { n: 'Seed Potatoes', cat: 'quest', stack: 3, w: 6, v: 0, d: 'A sack, chitted. Mrs Adeyemi says forty people off a platform.' },
  q_filter: { n: 'Filter Candle', cat: 'quest', stack: 1, w: 1.5, v: 0, d: 'Waterworks stock. Red water is not water.' },
  q_pack: { n: 'Your Pack', cat: 'quest', stack: 1, w: 1, v: 0, d: 'Off the strip heap. The knife, one mask, a handset that does not work.' },
  q_canteen: { n: 'Canteen Case', cat: 'quest', stack: 4, w: 6, v: 0, d: 'Office canteen stores. Two and a half days, thin.' },
  q_coat: { n: 'White Coat and Handbell', cat: 'quest', stack: 1, w: 1, v: 0, d: 'The Choir will not lend them.' },
  note: { n: 'Found Page', cat: 'quest', stack: 20, w: 0, v: 0, d: 'Somebody wrote this down so it would not be lost.' },
};

export const WEAPONS = {
  pistol: { item: 'w_pistol', model: 'pistol', ammo: 'a9', mag: 12, dmg: 26, rpm: 330, auto: false, spread: 1.6, adsSpread: 0.5, recoil: 1.6, reload: 1.6, noise: 70, range: 60, sfx: 'pistol_shot', hold: 'pistol', move: 1.0, tripodMul: 0.03 },
  smg: { item: 'w_smg', model: 'smg', ammo: 'a9', mag: 30, dmg: 19, rpm: 780, auto: true, spread: 2.4, adsSpread: 0.9, recoil: 0.9, reload: 2.1, noise: 75, range: 55, sfx: 'smg_shot', hold: 'rifle', move: 0.97, tripodMul: 0.03 },
  carbine: { item: 'w_carbine', model: 'carbine', ammo: 'a556', mag: 30, dmg: 30, rpm: 640, auto: true, spread: 1.8, adsSpread: 0.35, recoil: 1.1, reload: 2.4, noise: 110, range: 110, sfx: 'carbine_shot', hold: 'rifle', move: 0.94, tripodMul: 0.06 },
  shotgun: { item: 'w_shotgun', model: 'shotgun', ammo: 'a12', mag: 5, dmg: 13, pellets: 9, rpm: 70, auto: false, spread: 5.5, adsSpread: 3.8, recoil: 4.2, reload: 0.55, shellReload: true, noise: 120, range: 32, sfx: 'shotgun_shot', pump: true, hold: 'rifle', move: 0.94, tripodMul: 0.04 },
  hunting_rifle: { item: 'w_rifle', model: 'hunting_rifle', ammo: 'a308', mag: 5, dmg: 92, rpm: 48, auto: false, spread: 2.6, adsSpread: 0.08, recoil: 3.6, reload: 3.0, noise: 140, range: 220, sfx: 'rifle_shot', bolt: true, zoom: 2.6, hold: 'rifle', move: 0.92, tripodMul: 0.2 },
  amr: { item: 'w_amr', model: 'amr', ammo: 'a50', mag: 3, dmg: 260, rpm: 30, auto: false, spread: 4.0, adsSpread: 0.06, recoil: 7.0, reload: 4.2, noise: 200, range: 300, sfx: 'amr_shot', bolt: true, zoom: 3.2, hold: 'rifle', move: 0.78, tripodMul: 1.0 },
};

// Loot tables: [itemId, weight, min, max]
export const LOOT = {
  crate: [['scrap', 10, 1, 3], ['cloth', 9, 1, 3], ['food', 8, 1, 2], ['water', 6, 1, 2], ['a9', 7, 6, 18], ['chem', 4, 1, 2], ['elec', 4, 1, 2], ['bandage', 4, 1, 1], ['tools', 1, 1, 1], ['fuel', 2, 1, 1], ['flare', 2, 1, 1], ['decoy', 2.5, 1, 1], ['smoke', 1, 1, 1]],
  food: [['food', 14, 1, 3], ['water', 10, 1, 2], ['chem', 2, 1, 1], ['cloth', 2, 1, 2], ['watch', 1, 1, 1]],
  medical: [['bandage', 12, 1, 2], ['tourniquet', 5, 1, 1], ['splint', 4, 1, 1], ['pills', 5, 1, 2], ['medkit', 5, 1, 1], ['meds_rx', 3, 1, 1], ['stim', 3, 1, 1], ['chem', 4, 1, 2], ['cloth', 5, 1, 3], ['mask', 3, 1, 2]],
  weapon: [['a9', 10, 8, 24], ['a556', 8, 8, 24], ['a9s', 2, 8, 20], ['a556ap', 1.5, 6, 16], ['tourniquet', 1.5, 1, 1], ['a12', 6, 3, 8], ['a308', 5, 3, 8], ['w_pistol', 3, 1, 1], ['w_smg', 1.4, 1, 1], ['w_shotgun', 1.4, 1, 1], ['w_carbine', 0.9, 1, 1], ['w_rifle', 0.9, 1, 1], ['ar_jacket', 2, 1, 1], ['ar_vest', 1, 1, 1], ['a50', 0.7, 1, 2], ['emp', 0.4, 1, 1], ['pk_day', 1, 1, 1], ['smoke', 1.5, 1, 1]],
  locker: [['map', 1.5, 1, 1], ['cloth', 8, 1, 3], ['watch', 4, 1, 1], ['jewelry', 3, 1, 1], ['a9', 5, 4, 12], ['bandage', 4, 1, 1], ['pk_satchel', 2, 1, 1], ['pk_day', 1, 1, 1], ['ar_jacket', 2, 1, 1], ['food', 4, 1, 1], ['elec', 3, 1, 1], ['knife', 1.5, 1, 1], ['mask', 2, 1, 1]],
  tool: [['scrap', 10, 2, 4], ['elec', 8, 1, 3], ['tools', 4, 1, 1], ['fuel', 5, 1, 1], ['battery', 3, 1, 1], ['chem', 4, 1, 2], ['a12', 2, 2, 5], ['knife', 1.5, 1, 1]],
  safe: [['jewelry', 10, 1, 3], ['watch', 8, 1, 2], ['meds_rx', 4, 1, 2], ['a308', 3, 4, 8], ['w_pistol', 2, 1, 1], ['stim', 2, 1, 1]],
  alien: [['shard', 10, 1, 3], ['elec', 3, 2, 3]],
  core: [['core', 1, 1, 1]],
  body: [['map', 1, 1, 1], ['a9', 8, 4, 16], ['a556', 4, 6, 18], ['a12', 3, 2, 5], ['bandage', 6, 1, 1], ['pills', 2, 1, 1], ['tourniquet', 1.5, 1, 1], ['splint', 1, 1, 1], ['a9s', 1, 6, 12], ['food', 6, 1, 1], ['water', 4, 1, 1], ['scrap', 4, 1, 2], ['cloth', 4, 1, 2], ['watch', 2, 1, 1], ['medkit', 1.5, 1, 1], ['jewelry', 1.5, 1, 1], ['elec', 2, 1, 1], ['decoy', 1.5, 1, 1], ['knife', 1.2, 1, 1]],
};
// which prop model shows for a loot kind
export const LOOT_MODELS = {
  crate: ['loot_crate', 'loot_duffel'], food: ['loot_fridge', 'loot_crate'], medical: ['loot_medical'], weapon: ['loot_military'],
  locker: ['loot_locker'], tool: ['loot_toolbox'], safe: ['loot_safe'], alien: ['loot_alien_core'], core: ['loot_alien_core'], body: ['loot_backpack'],
};
export const LOOT_NAMES = { crate: 'Supply Crate', food: 'Pantry', medical: 'Medical Cabinet', weapon: 'Military Case', locker: 'Locker', tool: 'Tool Chest', safe: 'Safe', alien: 'Alien Growth', core: 'Tripod Core Cradle', body: 'Dropped Pack' };

export const RECIPES = [
  { id: 'r_bandage', out: 'bandage', n: 2, cost: { cloth: 3 }, tier: 0 },
  { id: 'r_tourniquet', out: 'tourniquet', n: 1, cost: { cloth: 2, scrap: 1 }, tier: 0 },
  { id: 'r_splint', out: 'splint', n: 1, cost: { scrap: 2, cloth: 2 }, tier: 0 },
  { id: 'r_a9s', out: 'a9s', n: 16, cost: { scrap: 2, chem: 2 }, tier: 1 },
  { id: 'r_a556ap', out: 'a556ap', n: 20, cost: { scrap: 4, chem: 2, shard: 1 }, tier: 2 },
  { id: 'r_medkit', out: 'medkit', n: 1, cost: { bandage: 2, chem: 1, meds_rx: 1 }, tier: 1 },
  { id: 'r_a9', out: 'a9', n: 20, cost: { scrap: 2, chem: 1 }, tier: 0 },
  { id: 'r_a12', out: 'a12', n: 8, cost: { scrap: 2, chem: 1 }, tier: 1 },
  { id: 'r_a556', out: 'a556', n: 20, cost: { scrap: 3, chem: 2 }, tier: 1 },
  { id: 'r_a308', out: 'a308', n: 10, cost: { scrap: 3, chem: 2 }, tier: 2 },
  { id: 'r_a50', out: 'a50', n: 3, cost: { scrap: 5, chem: 3, shard: 1 }, tier: 3 },
  { id: 'r_decoy', out: 'decoy', n: 2, cost: { scrap: 1, elec: 1 }, tier: 0 },
  { id: 'r_knife', out: 'knife', n: 1, cost: { scrap: 2, cloth: 1 }, tier: 0 },
  { id: 'r_smoke', out: 'smoke', n: 2, cost: { chem: 2, cloth: 1 }, tier: 1 },
  { id: 'r_mask', out: 'mask', n: 2, cost: { cloth: 3, chem: 1 }, tier: 0 },
  { id: 'r_flare', out: 'flare', n: 2, cost: { chem: 1, cloth: 1 }, tier: 0 },
  { id: 'r_stim', out: 'stim', n: 1, cost: { chem: 2, meds_rx: 1 }, tier: 2 },
  { id: 'r_emp', out: 'emp', n: 1, cost: { battery: 1, elec: 4, shard: 2 }, tier: 2 },
  { id: 'r_pk_ruck', out: 'pk_ruck', n: 1, cost: { cloth: 10, scrap: 4, pk_day: 1 }, tier: 1 },
  { id: 'r_ar_vest', out: 'ar_vest', n: 1, cost: { cloth: 6, scrap: 8, ar_jacket: 1 }, tier: 2 },
  { id: 'r_amr', out: 'w_amr', n: 1, cost: { scrap: 20, tools: 2, w_rifle: 1, core: 1 }, tier: 3 },
];

export const UPGRADES = {
  workshop: { n: 'Workshop', max: 3, d: ['Bench and a vice. Basic recipes.', 'Reloading press. Rifle ammunition, vests, medkits.', 'Machine tools. EMP charges, heavy calibres.', 'Wren\'s forge. Alien alloys.'],
    cost: [{ scrap: 8, tools: 1 }, { scrap: 16, elec: 6, tools: 1 }, { scrap: 24, elec: 10, shard: 4 }] },
  infirmary: { n: 'Infirmary', max: 3, d: ['A cot and a candle.', '+10 max health.', '+20 max health. Free bandage each raid.', '+30 max health. Bleeding is slower.'],
    cost: [{ cloth: 8, bandage: 2 }, { cloth: 14, chem: 5, meds_rx: 2 }, { medkit: 2, meds_rx: 4, elec: 6 }] },
  garden: { n: 'Mushroom Beds', max: 3, d: ['Bare tunnel wall.', 'The Burrow eats one less ration a day.', 'Two fewer rations a day.', 'The Burrow feeds itself.'],
    cost: [{ water: 4, chem: 2, scrap: 6 }, { water: 8, chem: 5, tools: 1 }, { water: 12, chem: 8, fuel: 3 }] },
  radio: { n: 'Radio Room', max: 2, d: ['A dead set on a desk.', 'Extraction points are marked from the start. Rival movements appear on the compass.', 'Tripod patrols are marked when they call.'],
    cost: [{ elec: 8, battery: 1 }, { elec: 14, battery: 2, shard: 2 }] },
  lockers: { n: 'Kit Lockers', max: 2, d: ['Two secure pouch slots.', 'Three secure pouch slots.', 'Four secure pouch slots.'],
    cost: [{ scrap: 10, cloth: 8 }, { scrap: 20, tools: 2, jewelry: 3 }] },
};

export const TRADER_STOCK = [
  ['a9', 0], ['bandage', 0], ['tourniquet', 0], ['splint', 0], ['pills', 1], ['map', 0], ['a9s', 1], ['a556ap', 2], ['food', 0], ['water', 0], ['flare', 0], ['decoy', 0], ['pk_satchel', 0], ['knife', 0], ['mask', 0], ['w_pistol', 0],
  ['a12', 1], ['a556', 1], ['smoke', 1], ['medkit', 1], ['pk_day', 1], ['ar_jacket', 1], ['w_shotgun', 1], ['w_smg', 1],
  ['a308', 2], ['stim', 2], ['w_carbine', 2], ['w_rifle', 2], ['ar_vest', 2], ['pk_ruck', 2],
  ['a50', 3], ['emp', 3], ['ar_plate', 3], ['pk_exp', 3],
];

export const FACTIONS = {
  magpie: { n: 'Magpies', color: 0x6b5a3a, tint: [0.62, 0.52, 0.34], hostile: 0.25, greed: 0.8, skill: 0.45,
    barks: { wary: ['Keep walking.', 'We saw it first.', 'Hands where I can see them.', 'Not your street.', 'Easy. Easy now.'], hostile: ['Drop the pack!', 'Take it off them!', 'They\'re loaded — go!', 'Nothing personal.'], flee: ['Legs! LEGS!', 'It\'s seen us — scatter!', 'Leave it, leave it!'], loot: ['Mine.', 'Check the lockers.', 'Quick. Before it comes back.'], truce: ['All right. Guns down.', 'Fine. Nobody shoots nobody.', 'You keep yours low, we keep ours.'], thanks: ['I owe you a breath, mole.', 'Out of the basket. God. Thank you.'], aid: ['Go! We\'ll pull it off you!', 'Shoot the arm! The ARM!', 'Light it up — get them loose!'] } },
  reaver: { n: 'Reavers', color: 0x5a2420, tint: [0.42, 0.16, 0.14], hostile: 1, greed: 1, skill: 0.62,
    barks: { wary: ['There.'], hostile: ['Runner. Kill it.', 'Strip the body after.', 'No one walks out.', 'Push! Push!'], flee: ['Machine! Back!', 'Break off!'], loot: ['Bag it.'], truce: [], thanks: ['...Didn\'t see that. Go.'], aid: [] } },
  choir: { n: 'The Choir', color: 0x8a8a92, tint: [0.72, 0.72, 0.78], hostile: 0.6, greed: 0.2, skill: 0.5,
    barks: { wary: ['It hears you.', 'Kneel, and be gathered.', 'You carry too much.'], hostile: ['Give them to the Tall!', 'Sing them in!', 'Hold them for the light!'], flee: ['Not yet — not us —'], loot: ['An offering.'], truce: ['Walk, then. The Tall will find you without us.', 'Peace. For an hour.'], thanks: ['It had me. It had me and you took me back.'], aid: ['Not this one! Not yet!'] } },
};

FACTIONS.scav = { n: 'Scavengers', color: 0x4a4f3a, tint: [0.4, 0.44, 0.3], hostile: 0.8, greed: 1, skill: 0.5,
  barks: { wary: ['Walk away.', 'That pack looks heavy.', 'Wrong street.'], hostile: ['Take the pack!', 'Drop them — strip them!', 'Fresh one! On them!', 'Circle round!'], flee: ['Machine! Scatter!', 'Leave it — RUN!'], loot: ['Check the pockets.', 'Still warm. Good boots.', 'Mine.'], truce: ['Fine. Keep walking.'], thanks: ['Did not expect that. Go.'], aid: [] } };
export const RIVAL_NAMES = ['Wick', 'Petra', 'Colm', 'Ines', 'Brandt', 'Yusuf', 'Marit', 'Oskar', 'Lena', 'Rook', 'Tamsin', 'Varga', 'Iben', 'Cato', 'Sorrel', 'Hale', 'Niko', 'Brea'];

export function itemName(id) { return ITEMS[id] ? ITEMS[id].n : id; }
