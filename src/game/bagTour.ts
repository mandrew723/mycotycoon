// The first-bag tour (Andrew, 22 Dec): a forced, step-by-step walk through making your first grow bag.
// WHEN it starts, which step it's on and when it's done are decided here. The words are in src/data/bagTour.json,
// and the drawing (the card, the glow, the dimmed screen) is in src/scenes/GuideScene.ts.
//
// The player can never get stuck in it: the step is worked out from what they own, the clock stands still
// while it runs (so shops can't close and the day can't end), and it only starts when every step can be finished.
// If something still goes wrong, it lets go and waits for another chance.
import TOUR from '../data/bagTour.json';
import { hoursText, isOpen } from './economy';
import { ECON, HOMEMADE, hoursLeftToday, species, speciesLock, spotsIn, ACTIVITIES } from './growLogic';
import type { GameState } from './types';

export type TourStep = 'intro' | 'straw' | 'spawn' | 'prep' | 'plant' | 'done';
/** The steps that are numbered on the card. */
const NUMBERED: TourStep[] = ['straw', 'spawn', 'prep', 'plant'];
/** Which building each step happens in (ids from map.json). */
export const TOUR_PLACE: Partial<Record<TourStep, string>> = { straw: 'market', spawn: 'store', prep: 'cabin', plant: 'cabin' };
export const TOUR_TEXT = TOUR;

const SPAWN = ECON.shop.find((i) => i.kind === 'spawn' && i.speciesId === HOMEMADE.species[0])!;
const PREP_HOURS = ACTIVITIES.find((a) => a.id === 'prep')!.hours;

const hasStraw = (s: GameState) => (s.supplies?.strawBags ?? 0) > 0 || (s.supplies?.straw ?? 0) >= HOMEMADE.strawPerBag;
const hasSpawn = (s: GameState) => HOMEMADE.species.some((id) => (s.supplies?.spawn[id] ?? 0) > 0 && !speciesLock(s, id));

/** The tour is running: the clock stands still and only the glowing thing can be used. */
export const tourOn = (s: GameState): boolean => s.guide?.tour === 'on' && !s.guide.off;

/** What the straw and spawn you still need cost. */
export function bagCost(s: GameState): number {
  return (hasStraw(s) ? 0 : HOMEMADE.farmer.strawPrice * HOMEMADE.strawPerBag) + (hasSpawn(s) ? 0 : SPAWN.price);
}

/** This game still owes the player the tour (older saves never do), and there's an empty shelf spot for the bag. */
export function tourOwed(s: GameState): boolean {
  return s.guide?.tour === 'waiting' && s.homemadeStarted === 0 && spotsIn(s, 'shelf').some((i) => !s.grows[i]);
}

/** Every step still to come can be done right now: shops open, enough money, enough of the day left, an empty spot. */
export function canFinish(s: GameState): boolean {
  return s.money >= bagCost(s)
    && (hasStraw(s) || isOpen('market', s))
    && (hasSpawn(s) || isOpen('store', s))
    && ((s.supplies?.strawBags ?? 0) > 0 || hoursLeftToday(s) >= PREP_HOURS)
    && spotsIn(s, 'shelf').some((i) => !s.grows[i]);
}

export function startTour(s: GameState) {
  s.guide!.tour = 'on';
  s.room = 'shelf'; // the bag goes on the cabin shelf, so that's the room you'll walk into
}

export function tourStep(s: GameState): TourStep {
  if ((s.homemadeStarted ?? 0) > 0) return 'done';
  if (!s.guide?.done.includes('tour_go')) return 'intro';
  if (!hasStraw(s)) return 'straw';
  if (!hasSpawn(s)) return 'spawn';
  return (s.supplies?.strawBags ?? 0) > 0 ? 'plant' : 'prep';
}

/** The card's button on the first and last card. */
export function tourNext(s: GameState) {
  if (tourStep(s) === 'done') s.guide!.tour = 'done';
  else s.guide!.done.push('tour_go');
}

/** Lets go of a tour that can't be finished right now (it waits for another chance). True if it did. */
export function releaseIfStuck(s: GameState): boolean {
  if (tourStep(s) === 'done' || canFinish(s)) return false;
  s.guide!.tour = 'waiting';
  return true;
}

function fill(text: string, s: GameState): string {
  return text
    .replace('{market}', hoursText('market', s)).replace('{store}', hoursText('store', s))
    .replace('{bags}', String(ECON.storeKitsAfterHomemade ?? 0))
    .replace('{days}', String(species(HOMEMADE.species[0]).colonizeDays));
}

export function tourTitle(step: TourStep): string {
  const n = NUMBERED.indexOf(step);
  return n < 0 ? TOUR.name : TOUR.title.replace('{n}', String(n + 1)).replace('{total}', String(NUMBERED.length));
}

/** The words for this step at this moment ('walk', 'door', or the button to tap). */
export function tourWords(s: GameState, step: TourStep, moment: string): string {
  if (step === 'intro' || step === 'done') return fill(TOUR[step], s);
  return fill((TOUR.steps[step] as Record<string, string>)[moment] ?? TOUR.walking, s);
}

/** What the Journey tab keeps, so the steps can be looked up again. */
export const tourRecap = (s: GameState): string => fill(TOUR.recap, s);
