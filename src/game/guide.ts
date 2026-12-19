// The new-player guide: which tip to show right now, and when each tip is done.
// The words are in src/data/guide.json. No drawing here (that's src/scenes/GuideScene.ts).
import GUIDE from '../data/guide.json';
import { hoursText } from './economy';
import { needsCare } from './growLogic';
import type { GameState } from './types';

export type GuidePlace = 'cabin' | 'map';

export interface GuideStep {
  id: string;
  cabin?: string;
  map?: string;
  gotIt?: boolean;
}

export interface Tip {
  id: string;
  text: string;
  gotIt: boolean;
}

export const GUIDE_TEXT = GUIDE as { title: string; skipLabel: string; gotItLabel: string; steps: GuideStep[]; extras: GuideStep[] };

function has(s: GameState, flag: string): boolean {
  return !!s.guide?.done.includes(flag);
}

/** Remembers something the player did (a step finished, Mist tapped, went outside...). */
export function mark(s: GameState, flag: string) {
  if (s.guide && !s.guide.done.includes(flag)) s.guide.done.push(flag);
}

/** Turns the tips off for this game. */
export function skipAll(s: GameState) {
  if (s.guide) s.guide.off = true;
}

const anyGrow = (s: GameState) => s.grows.some((g) => g);
const harvested = (s: GameState) => s.harvests.length > 0;
const anyReady = (s: GameState) => s.grows.some((g) => g?.stage === 'ready');
const anyOpen = (s: GameState) => s.grows.some((g) => !!g && needsCare(g));
const growing = (s: GameState) => s.grows.some((g) => g && g.stage !== 'spent' && g.stage !== 'lost');
const kitsLeft = (s: GameState) => Object.values(s.kitStock).some((n) => n > 0);
// A first kit that was lost before it was ever picked: skip ahead to the store tip
const firstKitGone = (s: GameState) => !harvested(s) && anyGrow(s) && !growing(s) && !kitsLeft(s);
const grownInBasket = (s: GameState) => s.basket.some((l) => !l.wild);
const pastSealed = (s: GameState) => s.grows.some((g) => g && g.stage !== 'colonizing') || harvested(s);

/** When each step counts as done. Later milestones also finish earlier steps, so nobody gets stuck. */
const DONE: Record<string, (s: GameState) => boolean> = {
  open_kit: (s) => anyGrow(s) || harvested(s),
  wait: pastSealed,
  care: (s) => (has(s, 'mist') && has(s, 'fan')) || harvested(s) || firstKitGone(s),
  daily: (s) => has(s, 'daily') || anyReady(s) || harvested(s) || firstKitGone(s),
  harvest: (s) => harvested(s) || firstKitGone(s),
  sell: (s) => (harvested(s) && !grownInBasket(s)) || firstKitGone(s),
};

/** Steps that wait for the right moment before showing (no tip shows in the meantime). */
const READY: Record<string, (s: GameState) => boolean> = {
  care: anyOpen,
  harvest: anyReady,
};

/** When one-off tips show (besides not being dismissed yet). */
const EXTRA: Record<string, (s: GameState, place: GuidePlace) => boolean> = {
  explore: (s, place) => place === 'map' && !has(s, 'finale'),
  mold: (s, place) => place === 'cabin' && s.grows.some((g) => g?.contamination),
  goals: (s) => Object.values(s.stats?.seen ?? {}).some((n) => n > 0),
};

/** Call when the player goes to bed: after the Mist and Fan tip, one night's sleep finishes the daily-routine tip. */
export function slept(s: GameState) {
  if (DONE.care(s) && anyGrow(s)) mark(s, 'daily');
}

function fill(text: string): string {
  return text.replace('{market}', hoursText('market'));
}

/** The tip to show in this place right now, or null for none. */
export function currentTip(s: GameState, place: GuidePlace): Tip | null {
  const g = s.guide;
  if (!g || g.off) return null;
  // One-off tips for special moments come first
  for (const x of GUIDE_TEXT.extras) {
    const text = x[place];
    if (text && !has(s, x.id) && EXTRA[x.id]?.(s, place)) return { id: x.id, text: fill(text), gotIt: !!x.gotIt };
  }
  for (const step of GUIDE_TEXT.steps) {
    const done = DONE[step.id] ?? ((st: GameState) => has(st, step.id));
    if (done(s)) continue;
    if (READY[step.id] && !READY[step.id](s)) return null;
    const text = step[place];
    return text ? { id: step.id, text: fill(text), gotIt: !!step.gotIt } : null;
  }
  return null;
}

/** The player tapped Got it on a tip. */
export function dismiss(s: GameState, id: string) {
  mark(s, id);
}

/** A mold tip that was never dismissed counts as learned once the mold is cleaned up. */
export function tidy(s: GameState) {
  if (s.guide && has(s, 'mold_seen') && !s.grows.some((x) => x?.contamination)) mark(s, 'mold');
  if (s.guide && s.grows.some((x) => x?.contamination)) mark(s, 'mold_seen');
}
