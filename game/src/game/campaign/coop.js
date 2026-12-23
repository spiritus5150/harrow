// Co-op wording for the campaign "The Smallest Things". Pure text functions: no imports, safe on the server and in tests.
//
// The bible's one co-op text rule: the save, the board and every choice are the host's; in the fiction the two players are
// "the two from Alder Close". "You" is written to read as singular or plural, so almost every line needs nothing. Where a
// line has a singular noun for the player it is swapped by ONE table (SWAP below) and nothing else changes; a handful of
// lines have their own co-op wording (COOP_VARIANTS). Nothing is stored twice: every campaign string carries tokens and is
// passed through coopText() on its way to the screen.
//
// ---- TOKENS (all in braces) ---------------------------------------------------------------------------------------
//   {the runner}            a row of SWAP: solo text as written, co-op text from the table. A capital first letter is kept:
//                           {The runner} -> 'The runners'.
//   {solo text|co-op text}  an explicit variant. Either side may be empty: 'sixty-two{| between you}' adds words in co-op only.
//   {boarded}               a number read from the save (vars), written as digits with a thousands comma: cards, toasts, pages.
//   {boarded:w}             the same number in words, for speech ('seventeen'); {boarded:W} with a capital ('Seventeen').
// A number token whose value is missing from `vars` is left exactly as written, so a caller that forgot to pass the save
// shows up in tests (test/camptext.js checks that nothing in braces survives).

// the bible's table, verbatim: singular (solo) -> plural (co-op)
export const SWAP = {
  'the runner': 'the runners',
  'a runner': 'two runners',
  'the healthiest thing': 'the healthiest pair',
  'your name': 'your names',
  'one back': 'two backs',
  'One.': 'Two.',
};

const ONES = ['nought', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** A whole number 0–999,999 in the campaign's English: 'nought', 'sixty-two', 'nine thousand three hundred and eighty-four'. */
export function numWords(n) {
  n = Math.round(Number(n)); if (!isFinite(n)) return ''; if (n < 0) return 'minus ' + numWords(-n); if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + numWords(n % 100) : '');
  if (n < 1e6) { const r = n % 1000; return numWords(Math.floor(n / 1000)) + ' thousand' + (r ? (r < 100 ? ' and ' : ' ') + numWords(r) : ''); }
  return String(n);
}
/** Digits as the board writes them: 9,384. */
export function numDigits(n) { n = Math.round(Number(n)); return isFinite(n) ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''; }
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const TOKEN = /\{([^{}]*)\}/g;

/**
 * Resolve every token in a campaign string.
 * @param {string} str  text with tokens (anything that is not a string is returned untouched)
 * @param {boolean} coop  true when a second player is in the session (the wording is the host's and the guest's alike)
 * @param {object} [vars]  numbers from the save, by flag name: camp.flags, or { boarded: 17, souls: 31, … }
 * @returns {string}
 */
export function coopText(str, coop, vars) {
  if (typeof str !== 'string' || str.indexOf('{') < 0) return str;
  return str.replace(TOKEN, (all, body) => {
    if (body.indexOf('|') >= 0) { const i = body.indexOf('|'); return coop ? body.slice(i + 1) : body.slice(0, i); }
    if (SWAP[body] !== undefined) return coop ? SWAP[body] : body;
    const low = body[0] ? body[0].toLowerCase() + body.slice(1) : body; if (low !== body && SWAP[low] !== undefined) return coop ? cap(SWAP[low]) : body;
    const m = /^([A-Za-z_]\w*)(?::([wW]))?$/.exec(body); if (!m || !vars || typeof vars !== 'object') return all;
    const v = vars[m[1]]; if (typeof v !== 'number' || !isFinite(v)) return all;
    return m[2] === 'w' ? numWords(v) : m[2] === 'W' ? cap(numWords(v)) : numDigits(v);
  });
}

/** coopText over a whole structure: strings inside arrays and plain objects are resolved, everything else (functions, numbers) is kept. */
export function coopAll(v, coop, vars) {
  if (typeof v === 'string') return coopText(v, coop, vars);
  if (Array.isArray(v)) return v.map((x) => coopAll(x, coop, vars));
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) { const o = {}; for (const k of Object.keys(v)) o[k] = coopAll(v[k], coop, vars); return o; }
  return v;
}

/** The tokens still unresolved in a string (after coopText): [] when it is clean. Used by the tests and by a dev assert. */
export function leftover(str) { return typeof str === 'string' ? (str.match(TOKEN) || []) : []; }

// ---- EXPLICIT VARIANTS ---------------------------------------------------------------------------------------------
// The lines the bible words separately for two players, in one place, each as a tokenised string (so the two wordings
// cannot drift apart). Mission scripts may take theirs from here: coopVariant('c00_cellar', coop). Where the same line also
// lives in hub.js or lore.js it is written there with the same tokens; this table is the checklist.
export const COOP_VARIANTS = {
  who: '{the runner|the two from Alder Close}', // how the fiction names the player(s) where a noun is needed
  board_line: '{THE RUNNER|THE RUNNERS}', // Odile enters the pair as one line on the board; the three numbers do not change
  c00_cellar: '{Eleven|Twelve} of you. Somebody had brought a kettle.', // c00 CUT 3.1 caption
  c01_odile_62: 'Sixty-one. If I let you down these steps you make sixty-two{| between you: one line on my board}, and you eat what you bring.', // c01 outro
  c01_odile_healthy: 'Then you\'re {the healthiest thing} I\'ve seen in a month. Welcome to the Burrow.', // c01 outro
  c08_wren_day8: '{You never caught it. A week in a coal hole with me coughing on you, and not a sniffle. You must have a chest like a horse.|Neither of you caught it. A week in a coal hole with me coughing on you, and not a sniffle. You must have chests like horses.}', // c08 Day 8
  c10_map_pair: 'One of you or both. I can\'t tell which, and nor can the machines. So it\'s the pair of you on my map.', // the map scene: said in co-op only
  c12_brief_back: 'You have {one back}. I will not tell you what to put on it.', // c12 brief, last line
  c13_choice_alone: '{Alone.|The two of us.}', // the last road, first option
  c13_odile_alone: 'Then I\'ll walk you to the corner. I can count {one|two}.', // the last road, Odile's reply
  c14_odile_corner: '{One.}', // c14 Part A, at the corner
  c14_ramp_last: '{You are the last of the row. 1.|The two of you are last. 2. 1.}', // c14 Part C: the count's last tick(s)
  c15_alone: '{You are by yourself.|The two of you are by yourselves.}', // c15 start, the 'alone' ending
  end1_card11: 'Nobody learned {your name}. Wren called you {a runner|the runners}. Odile wrote {the runner}, and then the date.\n\nYou live at the edge of things,{| the two of you,} by your own choice, where you can do no harm. There is a tin on your step most mornings. Some mornings there are two.',
  end3_card6: '{You|The two of you} harmed nobody after Day 79. That was the whole of what you set out to do, and you did it.\n\nThere is a lamp on the point at dusk. A farm along the coast road puts a tin on its step.',
};
/** One of the bible's separately-worded co-op lines, resolved. Unknown keys give ''. */
export function coopVariant(key, coop, vars) { return typeof COOP_VARIANTS[key] === 'string' ? coopText(COOP_VARIANTS[key], coop, vars) : ''; }

// Rules that are not wording (for whoever wires the scenes; from the bible's conventions):
export const COOP_RULES = [
  'The save, the board and every choice are the host\'s; the guest sees each choice being made and its result.',
  'The host triggers; both players are locked and released together; a look or a use done by either counts.',
  'The carrier is "one of you, or both": both are treated as carriers and both walk in c14. Odile says so once, in the map scene.',
  'The board\'s numbers are the same in co-op: the pair is one line, THE RUNNERS.',
  'TALK scenes run for the host and are shown to the guest; two blankets at the far end of the hub.',
];
