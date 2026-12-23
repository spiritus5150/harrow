// THE FIFTY PAGES of "The Smallest Things" (bible section 7), in the journal's order. Small plots: most have an answer
// somewhere later. Pure data; text carries the same tokens as everything else (./coop.js): two pages need them, P21
// ({boarded}) and P38 ({the runner}), so show a page with pageText(page, coop, flags), or lay pagesFor(coop, flags) over
// story.js PAGES.
//
// Each entry, in the shape camphub.js already reads for PAGES ({ id, t, x, m }) plus what the placing needs:
//   id     'P01'…'P50'. What a save stores (never a position in this array).
//   n      order index 1–50: the journal's order, and the number printed on the page.
//   t      title, as the journal shows it.
//   x      body.
//   m      the mission it is found in (the journal shelves pages by that mission's chapter).
//   where  the bible's placement hint for the level/mission engineer.
//   when   (optional) a condition in the hub's grammar: place or grant the page only if it holds.
//   given  (optional) handed over in a scene rather than picked up: { by, at }.
// P14 has two texts, one for each answer at the Vargas' door; they are two entries (P14 and P14b) with opposite `when`,
// so a save can only ever hold one of them and the journal's total stays fifty (PAGE_COUNT).
import { coopText } from './coop.js';

export const PAGE_COUNT = 50;
export const PAGES = [
  { id: 'P01', n: 1, t: 'Your meter book', m: 'c00', where: 'Your own kitchen table (step 4, the three cupboards).',
    x: 'ALDER CLOSE, north side. No. 3: cellar, key under pot. No. 5, Henderson: read Tues., she made tea. No. 7: dog. No. 9: cellar, dry, deep, good door. No. 11: nobody ever in. — I know every cellar on this side and not one thing about the people over them.' },
  { id: 'P02', n: 2, t: 'Taped to a lamp post, Cooper\'s Lane', m: 'c01', where: 'A lamp post on Cooper\'s Lane, near the standpipe.',
    x: 'NELL — WE WAITED UNTIL THE 14TH. I AM AT THE MARLOW LINE, UNDER THE STEPS. ASK FOR TOMAS. THE BACK DOOR KEY IS WHERE IT ALWAYS IS. I COME AND LOOK AT THIS POST EVERY WEEK. — DAD' },
  { id: 'P03', n: 3, t: 'A child\'s exercise book', m: 'c01', where: 'The corner house on Cooper\'s Lane (the house you hide in): a family from Alder Close got this far.',
    x: 'It stepped over our house. Dad said do not look up so I did not look up. Its foot was on the Hendersons\' car and the car was flat like paper. Mrs Henderson has a cold and she gave it to me.' },
  { id: 'P04', n: 4, t: 'Pressed in a field guide', m: 'c02', where: 'The bowling green, by the dead machine.',
    x: 'The weed round the dead one has gone white from the root and stands like coral. It is the same all down Cooper\'s Lane, wherever the houses were fullest. Something of ours is eating it. Something very small. I could have wept.' },
  { id: 'P05', n: 5, t: 'Clinic letterhead, Dr E. Halloran (1)', m: 'c02', where: 'In the shop row.',
    x: 'Day 8. I have signed the order closing the fever ward at St Brannock\'s to new admissions. Every district that reports a cluster of coughs is burned within the week. I do not know that the two are connected. I know which way I am betting ninety patients.' },
  { id: 'P06', n: 6, t: 'A Magpie slate', m: 'c02', where: 'No spot given in the bible; suggested: a house on the side of the street the Magpies are working.',
    x: 'RULES. 1 Take from the dead first. 2 Take from the Burrow second, they have a quartermaster. 3 Never take a fire to a roof. 4 We do NOT chalk. 5 If you hear the bell, legs. Loot is loot. Legs are legs. — D.' },
  { id: 'P07', n: 7, t: 'The Pryces\' kitchen calendar', m: 'c02', where: 'A burnt ringed house on Tomas\'s old street.',
    x: 'Mon: Bob\'s chest worse. Tues: ask T. next door for the loan of a kettle — he\'s been so good. Wed: Margaret to her sister\'s overnight. Thurs:\n\n(The rest is scorched.)' },
  { id: 'P08', n: 8, t: 'Standpipe rota, Tanner Row', m: 'c03', where: 'Tanner Row, at the standpipe.',
    x: 'ONE BUCKET A HOUSEHOLD. NO PUSHING. IF YOU HAVE A COUGH PLEASE STAND AT THE BACK — this is only manners. — The Committee.\n\nUnderneath, in another hand: "the back is the bottom of the hill."' },
  { id: 'P09', n: 9, t: 'A Choir handbill', m: 'c03', where: 'In the gutter on Tanner Row, with the handbell.',
    x: 'ARE YOU WELL? Then you have nothing to fear from the bell. IS YOUR NEIGHBOUR UNWELL? Then you have everything to fear from the fire, unless it knows which door. A ring of chalk is a kindness to the street. — St Brannock\'s.' },
  { id: 'P10', n: 10, t: 'Gunner\'s notebook, Kessler sidings', m: 'c03', where: 'Kessler sidings.',
    x: 'Day 9. We got one. Number three gun put a shell through the hood and it came down across the sidings like a tree. The other two did not hurry. They stooped over it a while. Then they turned the ray along our line like a man watering a border.' },
  { id: 'P11', n: 11, t: 'Dr Halloran (2), civil defence store', m: 'c03', where: 'In the civil defence store, beside the works depot.',
    x: 'Day 15. Post-mortem impossible; there is never a body. But the pattern holds in eleven districts: cough, then the collector comes and takes the well, then fire. It is triage. I have done triage. I recognise the handwriting.' },
  { id: 'P12', n: 12, t: 'Dr Halloran (3), clinic day-book', m: 'c04', where: 'Marlow clinic.',
    x: 'Day 22. It is an ordinary coryza. A cold. Seven days, a rash at the wrists in some. I have had it. Query: why would anything cross a void to be afraid of a cold? Answer I do not like: because it is not a cold to them.' },
  { id: 'P13', n: 13, t: 'Hymn sheet, reverse', m: 'c04', where: 'At the crossroads by the church.',
    x: 'Brother Amias says the Tall Ones are doctors with the gentleness burnt off. I held a door yesterday with a man on it. He thanked me when we set him down. He said: mind the step. He said it to US.' },
  { id: 'P14', n: 14, t: 'On the staff-room door, Marlow clinic', m: 'c04', when: 'vargas', where: 'On the staff-room door above the clinic, once the Vargas have left with you.',
    x: 'GONE TO THE MARLOW LINE WITH THE BURROW\'S RUNNER. ALL FIVE OF US COUNTING THE ONE WHO CAME FOR US. — I. Varga, district nurse.' },
  { id: 'P14b', n: 14, t: 'On the staff-room door, Marlow clinic', m: 'c10', when: '!vargas', where: 'On the clinic door in c10 (the family was refused in c04).',
    x: 'To whoever chalks this door a second time: there is a baby asleep in the top drawer. She has not got it. She has NOT got it. Please look before you — I. Varga.' },
  { id: 'P15', n: 15, t: 'District nurse\'s case book', m: 'c04', where: 'No spot given in the bible; suggested: Marlow clinic, upstairs.',
    x: 'The powder the smoke leaves takes a print like snow. I followed a child\'s feet through it this morning to the end of Cooper\'s Lane. They did not come back and they did not go on. I have decided he was picked up and carried.' },
  { id: 'P16', n: 16, t: 'A territorial\'s letter home', m: 'c05', where: 'The Battery. (Garrick\'s handwriting, though it does not say so.)',
    x: 'We have the guns dug in along the ridge and the major says the thing cannot climb out of its hole. So do not worry, Mam. We can hear them hammering down there all night. — Your Niall.\n\n(Unposted. Dated three nights before Day 0. Not continued.)' },
  { id: 'P17', n: 17, t: 'Friends of HMS Linnet, minutes', m: 'c05', where: 'No spot given in the bible; suggested: with the Battery, by the handcart.',
    x: 'Item 4. Mr Hobb reports both boilers will raise steam, as they have at every annual inspection since 1979 \'for the look of the thing\'. Item 5. The Chair asked whether the Friends are aware that the look of the thing is now the thing. Carried, 11–0.' },
  { id: 'P18', n: 18, t: 'Reaver wall scrawl', m: 'c05', where: 'The derailed ammunition train.',
    x: 'NO BURROWS. NO GODS. NO BOATS. EAT TODAY.' },
  { id: 'P19', n: 19, t: 'Engineer\'s log, Kessler', m: 'c05', where: 'The fallen machine.',
    x: 'The others come at night and stand round the fallen one for an hour. I thought: mourning. Then I saw them burn the ground it lay on, all round, to the width of a street, before they would go near. They were not mourning. They were being careful.' },
  { id: 'P20', n: 20, t: 'Ferry ticket, pencilled over', m: 'c06', where: 'No spot given in the bible; suggested: the quay gate.',
    x: 'They would not let the gangway up, so many were on it. Then the fog came apart and there it stood in the harbour to its knees, and everyone went quiet together as you do in church. I am writing this on the wrong side of the water.' },
  { id: 'P21', n: 21, t: 'Odile\'s list, wet', m: 'c06', where: 'Under the pier, floating against a pile beside a boat hook, on the way to the culvert hatch.',
    x: 'The twenty names of the chosen list, in a clerk\'s hand, each with a tick. {boarded} of the ticks are in pencil; the rest are blank. At the foot: "T. to count them on. He is not on the list. He asked not to be."' },
  { id: 'P22', n: 22, t: 'Friends of HMS Linnet: cleaning rota', m: 'c06', where: 'The quay, by the Linnet\'s berth.',
    x: 'SUNDAY — brass: Doreen, Pat. Awning: Mr Hobb. Wardroom teas: Enid (Chair). Guns: DO NOT POLISH THE BREECH BLOCKS, they are not ornamental. — E.L.' },
  { id: 'P23', n: 23, t: 'Luggage label, tied to a pram', m: 'c06', where: 'Tied to a pram on the exodus road.',
    x: 'IF FOUND: this is Alma, aged two, green coat. Her mother went back for the baby\'s things at Tanner Row and I could not hold the crowd. Take her NORTH. Do not wait for me as I did not wait.' },
  { id: 'P24', n: 24, t: 'A carter\'s tally book', m: 'c06', where: 'No spot given in the bible; suggested: a cart on the exodus road.',
    x: 'Six miles since dawn. A gentleman offered forty pounds for the cart, then a gold watch, then tried to take it. Left the piano at the crossroads. Left the old lady\'s trunk at the bridge. God forgive me, nearly left the old lady.' },
  { id: 'P25', n: 25, t: 'An angler\'s diary', m: 'c07', where: 'The mill race.',
    x: 'The brook was red by Day 15. By Day 40 it was white below the village and red above it. The white stops exactly at the last house. Upstream of people, it thrives. I have fished this water forty years and I never thought of us as something in it.' },
  { id: 'P26', n: 26, t: 'Dr Halloran (4), waterworks noticeboard', m: 'c07', where: 'The waterworks noticeboard. (Carries the Pen Four clue with P35 if the Magpies are hostile.)',
    x: 'Day 29. Two shelters burned that I can trace to one index case each, and the index case not among the dead. Alder Close. The school hall. There must be one who carries it and never sickens. I should very much like to meet them. I should like to shake their hand, and then wash mine.' },
  { id: 'P27', n: 27, t: 'A tobacco tin, allotment shed', m: 'c07', where: 'An allotment shed at Hollin Weir.',
    x: 'Dace — if you find this I got as far as the Weir. Sixty-nine in the queue and the old woman shut it at sixty-one. I\'m not angry. Somebody had to be sixty-two. Don\'t you go and be angry for me, you\'ll be at it for years. — Jo' },
  { id: 'P28', n: 28, t: 'An observer\'s sheet', m: 'c07', where: 'The waterworks roof.',
    x: 'Machine at the mill pool, 15th consecutive day. Gait impaired. Calls at 40-second intervals: the two rising notes. No answer recorded on any day. Others pass within a mile and alter course to avoid it. I had not known they could be lonely. I am not sure I wanted to.' },
  { id: 'P29', n: 29, t: 'Rent book, No. 3 Mill Row', m: 'c08', where: 'Found by searching the house; available in any segment.',
    x: 'Paid to Lady Day. Pump to be seen to. Trap to coal cellar sticks in wet weather — tenant to lift from the hinge side.' },
  { id: 'P30', n: 30, t: 'A child\'s drawing, pinned in the scullery', m: 'c08', where: 'Pinned in the scullery; available in any segment.',
    x: 'Three tall stick shapes on three legs. A sun. A small figure waving. In crayon: "THEY ARE WASHING THE FELDS."' },
  { id: 'P31', n: 31, t: 'Wren\'s log, a page with the corner torn off', m: 'c08', where: 'Found by searching the house; available in any segment.',
    x: 'Coughs, lower platform. D46 Tomas. D47 Mrs Adeyemi, Mr Leary. D48 six more. D49 twelve. Arrivals in the week before D46:\n\n(The corner is gone.)' },
  { id: 'P32', n: 32, t: 'Scratched on a stall post', m: 'c09', where: 'A stall post in Pen Nine.',
    x: 'ROW 9. TEN DAYS. DON\'T COUGH. IF YOU FEEL IT COMING, SWALLOW. SAY YOUR NAME. SAY YOUR STREET. KEEP SAYING IT.' },
  { id: 'P33', n: 33, t: 'A tally on cardboard, the strip heap', m: 'c09', where: 'The strip heap, past Pen Six.',
    x: 'They take your shoes and they are right to, I would run. Nine days. On the tenth they walk the row up to the big one. I have watched four rows go. I have not watched any come down. One more sleep.' },
  { id: 'P34', n: 34, t: 'In a child\'s hand, Pen Six', m: 'c09', where: 'Pen Six.',
    x: 'the lady next to me coughed and they took her to the round place. I held my breath all night after. I am very good at it now. mum said I could not hold it for a minute. I can.' },
  { id: 'P35', n: 35, t: 'Dr Halloran (5), on the back of a wrist-tag', m: 'c09', given: { by: 'the one you carried', at: 'c09 outro, in the drain' }, where: 'Given, not found: in the c09 outro Wren hands it over ("He pushed this into my hand as you lifted me"); if Halloran was carried, it is his own tag.',
    x: 'Pen Four burned whole, Day 19. Cough after cough, and never a first case. Those people had been near a carrier: one who gives it to everyone and never shows it. Ten days cannot catch that. If I were them it is the only human being I should fear. I should also like to buy that person a drink. — E.H., Row 8.' },
  { id: 'P36', n: 36, t: 'Corin to Wren, dropped with the chalk', m: 'c10', where: 'At the corner by the east stair, where the white coat dropped his chalk.',
    x: 'W — I have put the chain on the east stair so it is all of you at once and nobody is left for the pens. The fire is quick. I have seen both. Please believe that I have seen both. — C.' },
  { id: 'P37', n: 37, t: 'Odile\'s day-book, Day 51', m: 'c10', given: { by: 'odile', at: 'the Culvert, after the map scene' }, where: 'In the hub (the Culvert) once THE MAP has played: granted by the scene, not placed in a level.',
    x: 'Coughs: fourteen. Runner brought down 19 kg, more than the other four together. Runner arrived D41. First cough D46. I have looked at those two numbers for an hour. Rations as yesterday. I am not writing down what I think. That is a decision, and I am recording that I made it.' },
  { id: 'P38', n: 38, t: 'A Burrow child\'s list', m: 'c10', where: 'The east stair.',
    x: 'THINGS TO SAVE IF WE HAVE TO GO UP: 1 the board 2 Mrs A\'s mushrooms 3 Wren\'s radio 4 Tomas\'s stick 5 {the runner}, if they are back.' },
  { id: 'P39', n: 39, t: 'Service record, N. Garrick', m: 'c11', where: 'In Garrick\'s ammunition box at the Battery.',
    x: 'Territorial gunner. Absent from his battery from 0200 on the night of the 7th. Not charged; no officer surviving to charge him.\n\nOn the back, his own hand: "I heard them hammering and I ran. Everything since has been the walk back."' },
  { id: 'P40', n: 40, t: 'Cpl Aubrey\'s field notebook', m: 'c11', where: 'No spot given in the bible; suggested: the Battery\'s gun line.',
    x: 'He asked me once if I\'d tell them. I said the men stand straighter for it. He said: so do I. Small arms ineffective. Field gun effective on leg bands, three hits. Recommend all fire be held for the eye.' },
  { id: 'P41', n: 41, t: 'A rifleman\'s letter, unsent', m: 'c11', where: 'No spot given in the bible; suggested: among the riflemen\'s kit at the sidings.',
    x: 'The Sergeant-Major says we are not survivors, we are a garrison. It is the same culvert either way but I notice I shave.' },
  { id: 'P42', n: 42, t: 'A schoolmaster\'s diary', m: 'c12', where: 'The rise before the canal (the optional "Look back, once." spot unlocks its line).',
    x: 'I had thought the word for it would be army. It is not. I have watched a man harrow a field. He does not hate the field. He does not look at what turns up under the tines. He is thinking about the planting.' },
  { id: 'P43', n: 43, t: 'Painted on the canal barricade', m: 'c12', where: 'The Reavers\' barricade on the canal bridge.',
    x: 'TOLL. PAY OR SWIM.\n\nUnder it, small, in pencil: "we have a baby on this side as well you know"' },
  { id: 'P44', n: 44, t: 'A seed catalogue, the allotments', m: 'c12', where: 'The allotments on Long Acre.',
    x: 'Ordered for spring: King Edward, 3 st. Runner beans. Sweet peas for Jean.\n\nA receipt is pinned to it, dated the week before the first green star.' },
  { id: 'P45', n: 45, t: 'Brother Amias\'s ledger, first page', m: 'c13', where: 'The vestry of St Brannock\'s, on Amias\'s table.',
    x: 'Door 1. Ward Six, bed 14, Mr Tolley, porter\'s colleague of nineteen years. I carried him out myself so that it would not be done by somebody who did not know his name. The ward was spared. I have that. I have that.' },
  { id: 'P46', n: 46, t: 'Corin\'s chalk tally', m: 'c13', where: 'The vestry of St Brannock\'s, with Corin.',
    x: 'Rings drawn: 61. I keep count so I will know what I am when it is over. Sixty-one is how many live in my sister\'s tunnel. I did not plan that. It just came out the same.' },
  { id: 'P47', n: 47, t: 'An offering\'s note to herself, St Brannock\'s', m: 'c13', where: 'The crypt of St Brannock\'s.',
    x: 'I am Margaret Pryce of 14 Cooper\'s Lane. I was at my sister\'s the night our door was ringed. I saw who had chalk on his hands next morning. I never said. He had a little girl asleep the other side of our wall. I\'d have done it. God help me, I\'d have done it first.' },
  { id: 'P48', n: 48, t: 'A wrist-tag in the ash ring, Pen Nine', m: 'c14', when: { flag: 'saved', eq: 'wren' }, where: 'The ash ring of Pen Nine, in Part D. Only if Wren was carried out in c09 (Halloran was left).',
    x: 'E. HALLORAN · ROW 8 · PLACE 5.\n\nOn the back, small: "Coughed, Day 79. Not the cold: I had that in the spring. Forty years of a pipe. I had wondered whether they could tell the difference. They cannot. Noted."' },
  { id: 'P49', n: 49, t: 'Under glass, the north signpost', m: 'c15', where: 'Pinned under glass from a picture frame on the signpost NORTH ROAD · THE REACH 9.',
    x: 'DAD — I found your note on Cooper\'s Lane on the 74th. I went to the Marlow steps and there was only smoke. I am at Gran\'s by the railway. I will wait. I will wait as long as it takes. The key is where it always is. — N.' },
  { id: 'P50', n: 50, t: 'Lighthouse keeper\'s log', m: 'c15b', where: 'The lighthouse on the point.',
    x: 'Lamp lit at dusk as per regulations. No vessels. It occurs to me that a light is the one thing that says keep away and I am here in the same breath. Lamp lit at dusk. No vessels.' },
];

export const pageById = (id) => PAGES.find((p) => p.id === id) || null;
/** The ids a mission can yield, in order: pagesIn('c04') -> ['P12', 'P13', 'P14', 'P15'] (conditions are on the entries). */
export const pagesIn = (m) => PAGES.filter((p) => p.m === m).map((p) => p.id);
/** A page's body for the screen: tokens resolved for this session ({boarded} from flags; co-op wording). */
export function pageText(page, coop, flags) { const p = typeof page === 'string' ? pageById(page) : page; return p ? coopText(p.x, !!coop, { boarded: 14, ...(flags || {}) }) : ''; }
/** PAGES with every body resolved: a drop-in for story.js PAGES in this session. */
export function pagesFor(coop, flags) { return PAGES.map((p) => ({ ...p, x: pageText(p, coop, flags) })); }

// The small plots: a page and the page (or scene) that answers it. For the journal ("see also") and for reviewers.
export const PAGE_THREADS = [
  { n: 'Nell', pages: ['P02', 'P49'] },
  { n: 'The Pryces\' door', pages: ['P07', 'P47'] },
  { n: 'Dr Halloran', pages: ['P05', 'P11', 'P12', 'P26', 'P35', 'P48'] },
  { n: 'Jo and Dace', pages: ['P06', 'P27'] },
  { n: 'The Linnet', pages: ['P17', 'P22'] },
  { n: 'Garrick', pages: ['P16', 'P10', 'P39', 'P40', 'P41'] },
  { n: 'Alder Close', pages: ['P01', 'P03', 'P26', 'P31', 'P37'] },
  { n: 'The Vargas', pages: ['P14', 'P14b', 'P15'] },
  { n: 'The Choir', pages: ['P09', 'P13', 'P36', 'P45', 'P46'] },
  { n: 'The Orphan', pages: ['P04', 'P19', 'P28'] },
];

// ---------------------------------------------------------------- old saves
// The old campaign kept found pages as POSITIONS in the old 36-entry PAGES array (save.data.pages = [0, 4, 12, …]). None
// of those pages exists any more, and a position read against this array would open the wrong page. A safe scheme:
export const PAGE_MIGRATION = {
  field: 'pages', // new finds stay in save.data.pages, as the string ids above ('P07'); camphub.js already reads ids
  oldField: 'pagesOld', // the old positions are moved here untouched (nothing reads them; they are kept, not deleted)
  rule: [
    'New pages are stored by id (\'P01\'…\'P50\', \'P14b\'), never by position. The order of PAGES may change freely afterwards.',
    'On load, any NUMBER in save.data.pages is an old-campaign position: move every number to save.data.pagesOld and leave only known ids in save.data.pages (migratePages below does exactly this, and is safe to run on every load).',
    'camphub.js migrateOld() already empties save.data.pages for a pre-rewrite save; run migratePages first if the old finds are to be kept in pagesOld.',
    'Do not append these pages to the old array, and do not reuse the old positions: a save from the old campaign would then show new pages as already found.',
    'The journal counts PAGE_COUNT (50), not PAGES.length (51): P14 and P14b are one page with two texts.',
  ],
};
/**
 * Split a saved page list into what the new journal understands and what belongs to the old campaign.
 * @param {Array} list  save.data.pages as loaded
 * @param {Array} [oldList]  save.data.pagesOld as loaded, if any
 * @returns {{ pages: string[], pagesOld: number[] }}
 */
export function migratePages(list, oldList) {
  const pages = [], pagesOld = Array.isArray(oldList) ? oldList.filter((v) => Number.isInteger(v) && v >= 0) : [];
  for (const v of Array.isArray(list) ? list : []) { if (typeof v === 'string') { if (pageById(v) && !pages.includes(v)) pages.push(v); } else if (Number.isInteger(v) && v >= 0 && !pagesOld.includes(v)) pagesOld.push(v); }
  return { pages, pagesOld };
}
/** How many of the fifty a save has found (P14 and P14b count once). */
export function pagesFound(list) { const s = new Set(); for (const v of Array.isArray(list) ? list : []) { const p = typeof v === 'string' ? pageById(v) : null; if (p) s.add(p.n); } return s.size; }
