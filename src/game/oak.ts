// Hen of the woods at the old oak in Hollis Bend (Andrew, 18 Dec: every 28 days, no seasons).
// Numbers and words in src/data/forage.json ('oak'). Nothing about drawing here.
import { advanceClock, log } from './growLogic';
import { FORAGE, addUnknownFind, canTryId, findConfig, forageState, recognizes } from './forage';
import { stampPicked } from './melt';
import { recordWildPick } from './stats';
import type { GameState } from './types';

import idData from '../data/idkey.json';
const ID_NOTE = idData.words.findNote;
export const OAK = FORAGE.oak;
const cycleOf = (day: number) => Math.floor(day / OAK.everyDays);

/** Once you've been to Hollis Bend, the first clump comes on the next day divisible by 28. */
function oakState(s: GameState) {
  s.oak ??= {};
  if (s.oak.firstCycle === undefined && s.visited.includes('hollisbend')) s.oak.firstCycle = cycleOf(s.day) + 1;
  return s.oak;
}

/** Is a hen of the woods clump at the oak's roots today? */
export function oakUp(s: GameState): boolean {
  const o = oakState(s);
  const c = cycleOf(s.day);
  return o.firstCycle !== undefined && c >= o.firstCycle && s.day % OAK.everyDays < OAK.staysDays && o.pickedCycle !== c;
}

/** The next day a clump is due (today if it's up). */
export function nextOakDay(s: GameState): number | undefined {
  const o = oakState(s);
  if (o.firstCycle === undefined) return undefined;
  if (oakUp(s)) return s.day;
  return Math.max(o.firstCycle, cycleOf(s.day) + 1) * OAK.everyDays;
}

/** What tapping the oak says. */
export function oakNote(s: GameState): string {
  if (oakUp(s)) return OAK.upNote;
  const next = nextOakDay(s);
  return (s.found?.[OAK.find] ?? 0) > 0 && next ? OAK.nextNote.replace('{day}', String(next)) : OAK.note;
}

export function isOakTile(x: number, y: number) {
  return x === OAK.tile[0] && y === OAK.tile[1];
}

/** Pick the clump. Like any wild find: known on sight once Wren has confirmed one, otherwise it goes to her. */
export function pickOak(s: GameState): { message: string; bedtime: boolean; speciesId: string; identify?: number } | undefined {
  if (!oakUp(s)) return undefined;
  const find = findConfig(OAK.find);
  if (!find) return undefined;
  forageState(s);
  s.oak!.pickedCycle = cycleOf(s.day);
  recordWildPick(s);
  const [lo, hi] = find.grams;
  const grams = Math.round((lo + Math.random() * (hi - lo)) / 10) * 10;
  let message: string;
  let identify: number | undefined;
  if (recognizes(s, find.id)) {
    s.found![find.id] = (s.found![find.id] ?? 0) + 1;
    s.basket.push(stampPicked(s, { day: s.day, speciesId: find.id, grams, grade: 'A', wild: true }));
    message = `A rare find! ${find.name}, ${grams} g, right where Wren said. Into your basket, ready to sell.`;
    log(s, `Foraged: ${find.name}, ${grams} g, at the old oak in Hollis Bend.`);
  } else {
    const idx = addUnknownFind(s, find.id, grams);
    if (canTryId(s, find.id)) identify = idx;
    message = `A rare find! ${find.found} (${grams} g. ${identify !== undefined ? ID_NOTE : `Something new: take it to ${FORAGE.expert.name} in Port Bellows to identify it.`})`;
    log(s, `Foraged: ${find.found} Unconfirmed until ${FORAGE.expert.name} checks it.`);
  }
  const bedtime = advanceClock(s, FORAGE.pickMinutes);
  return { message, bedtime, speciesId: find.id, identify };
}
