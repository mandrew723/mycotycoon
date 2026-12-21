// The ID puzzle (Q-70): from the third find of a wild mushroom, with the Pocket Field Guide, you can identify it yourself.
// Only solving it teaches the game to recognise the mushroom on sight. It pays nothing. All words and the key live in src/data/idkey.json.
import idData from '../data/idkey.json';
import { advanceClock, log } from './growLogic';
import { findConfig, forageState } from './forage';
import { stampPicked } from './melt';
import type { GameState } from './types';

export interface IdRow { underside: string; grows: string; look: string; grewNote: string; cap: string; under: string; knock?: boolean; flipFrame?: number }
export const ID = idData as unknown as {
  words: Record<string, string | number>;
  questions: Record<string, { prompt: string }>;
  undersides: { id: string; label: string; frame?: number; short?: string }[];
  growsOptions: { id: string; label: string; frame?: number }[];
  species: Record<string, IdRow>;
};
export const W = (k: string): string => String(ID.words[k]);
export const MAX_MISSES = Number(ID.words.maxMisses);
export const MISS_MINUTES = Number(ID.words.missMinutes);

export type QuestionId = 'underside' | 'grows' | 'look';
export interface Answers { underside?: string; grows?: string; look?: string }
export interface Question { id: QuestionId; prompt: string; options: { id: string; label: string; frame?: number; short?: string }[] }

/** Species the book covers that still fit the answers so far. */
export function candidates(a: Answers, knocked = false): string[] {
  return Object.keys(ID.species).filter((id) => {
    const r = ID.species[id];
    if (knocked) return !!r.knock;
    return (!a.underside || r.underside === a.underside)
      && (!a.grows || r.grows === 'any' || r.grows === a.grows)
      && (!a.look || r.look === a.look);
  });
}

/** The next picture question: underside, then where it grew, then colour and shape only if more than one is left. */
export function nextQuestion(a: Answers, knocked: boolean): Question | undefined {
  const left = candidates(a, knocked);
  if (left.length <= 1) return undefined;
  if (!a.underside) return { id: 'underside', prompt: ID.questions.underside.prompt, options: ID.undersides };
  if (!a.grows) return { id: 'grows', prompt: ID.questions.grows.prompt, options: ID.growsOptions };
  if (!a.look) {
    const looks = [...new Set(left.map((id) => ID.species[id].look))];
    return { id: 'look', prompt: ID.questions.look.prompt, options: looks.map((l) => ({ id: l, label: l })) };
  }
  return undefined;
}

/** Is this answer true for the mushroom in your hand? */
export function isRight(speciesId: string, q: QuestionId, value: string): boolean {
  const r = ID.species[speciesId];
  if (!r) return false;
  if (q === 'grows') return r.grows === 'any' || r.grows === value;
  return r[q] === value;
}

/** A wrong answer: time passes, and after the third miss this find has to go to Wren. */
export function recordMiss(s: GameState, findIdx: number): { misses: number; mustWren: boolean; bedtime: boolean } {
  forageState(s);
  const f = s.finds![findIdx];
  f.misses = (f.misses ?? 0) + 1;
  const bedtime = advanceClock(s, MISS_MINUTES);
  return { misses: f.misses, mustWren: f.misses >= MAX_MISSES, bedtime };
}

/**
 * You got it. This find (and any other waiting finds of the species) is confirmed on the spot: edible ones go in the basket,
 * the species is added to your catalog and later finds are recognised. No money (Andrew, 20 Dec).
 */
export function solve(s: GameState, findIdx: number): string {
  forageState(s);
  const f = s.finds![findIdx];
  const id = f.id;
  const name = findConfig(id)?.name ?? id;
  const mine = s.finds!.filter((x) => x.id === id);
  for (const x of mine) {
    s.found![id] = (s.found![id] ?? 0) + 1;
    if (findConfig(id)?.kind === 'edible') s.basket.push(stampPicked(s, { day: x.day, speciesId: id, grams: x.grams, grade: 'A', wild: true }));
  }
  s.finds = s.finds!.filter((x) => x.id !== id);
  s.recognized![id] = true;
  if (!(s.selfIds ??= []).includes(id)) s.selfIds.push(id);
  log(s, `You identified ${name} yourself with the field guide.`);
  return W('right').replace('{name}', name);
}
