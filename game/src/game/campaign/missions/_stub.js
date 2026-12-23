// Scaffolding for the campaign's mission files while they are stubs. A stub must be PLAYABLE and FINISHABLE on any level,
// including the hand-built ones where nothing walks and no landmark site exists, so that the whole campaign can be walked
// end to end (test/campflow.js does) before a single set piece is written. Mission engineers: delete every use of these
// from your file as the real steps and beats go in; a finished mission imports nothing from here.
//
//   wait(flag, text, secs)   -> [step, beat]: a director `script` step that completes when `flag` is set, and the beat
//                               that sets it after `secs` on the mission clock. Stands in for look / hide / survive /
//                               escort / deliver / carry / walk until the real thing is scripted.
//   stubFlag(flag, value, secs) -> a beat that writes a CAMPAIGN flag (save: true) `secs` into the mission: the value a
//                               clean run would have earned (boarded 20, battery 10 …). The board, later missions and the
//                               endings read these, and the shell settles the board from them as the mission ends, so
//                               they must be set DURING the mission, never in an `on: { hub: true }` beat.
//   stubAdd(flag, n, secs)   -> the same, adding to a number (RATIONS +4.5 for three sacks carried).
//   stubChoice(flag, secs, prompt, options) -> a beat that asks one of the campaign's in-mission choices, bare, where
//                               the scene will one day be. options: [[text, optionId, value?]]; the flag becomes `value`
//                               when given (true / false), else the option id ('wren').
export function wait(flag, text, secs = 12) {
  return [{ type: 'script', flag, text }, { id: 'stub_' + flag, on: { time: secs }, do: [{ a: 'flag.set', flag }] }];
}
export const stubFlag = (flag, value, secs = 1) => ({ id: 'stub_set_' + flag, on: { time: secs }, do: [{ a: 'flag.set', flag, value, save: true }] });
export const stubAdd = (flag, n, secs = 1) => ({ id: 'stub_add_' + flag, on: { time: secs }, do: [{ a: 'flag.set', flag, add: n, save: true }] });
export const stubChoice = (flag, secs, prompt, options) => ({ id: 'stub_ask_' + flag, on: { time: secs },
  do: [{ a: 'choice', id: flag, prompt, options: options.map(([text, id, value]) => ({ id, text, do: value === undefined ? [] : [{ a: 'flag.set', flag, value, save: true }] })) }] });
