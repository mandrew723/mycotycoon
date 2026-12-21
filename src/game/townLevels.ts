// Towns that grow (Q-55): each market town has a level from 1 to 5, raised by the money you earn
// selling there plus the orders you deliver there. Bigger towns buy more. Numbers in src/data/towns.json ('townLevels').
import townsData from '../data/towns.json';
import { log } from './growLogic';
import { celebrate, stats } from './stats';
import type { GameState } from './types';

export type TownId = 'port_bellows' | 'saltmere' | 'fernhollow' | 'hollisbend' | 'cinderridge';

interface LevelsConfig {
  thresholds: number[]; // money needed for level 2, 3, 4, 5
  demandPerLevel: number; // each level above 1 adds this share to the market's full-price limits
  grocerPerLevel: number; // each level above 1 adds this to the grocer's share of the price
  catchUp: { towns: TownId[]; perLevel: number; max: number; tag: string; now: string; about: string; news: string }; // the catch-up price (rules in towns.ts)
  names: Record<TownId, string>;
  news: Record<TownId, string>;
}

export const LEVELS = (townsData as unknown as { townLevels: LevelsConfig }).townLevels;

/** "a", "a and b", "a, b, and c". */
export function listWords(w: string[]): string {
  return w.length < 3 ? w.join(' and ') : `${w.slice(0, -1).join(', ')}, and ${w[w.length - 1]}`;
}

/** A town's level, 1 to 5. */
export function townLevel(s: GameState, t: TownId): number {
  const xp = s.stats?.townXp[t] ?? 0;
  return 1 + LEVELS.thresholds.filter((n) => xp >= n).length;
}

/** Where a town stands: its level, and how far along it is to the next one (undefined at the top). */
export function townProgress(s: GameState, t: TownId): { level: number; xp: number; from: number; to?: number } {
  const level = townLevel(s, t);
  return { level, xp: Math.round(s.stats?.townXp[t] ?? 0), from: LEVELS.thresholds[level - 2] ?? 0, to: LEVELS.thresholds[level - 1] };
}

/** How much more a town's market takes at full price than at level 1 (1.25 at level 2). */
export function demandScale(s: GameState, t: TownId): number {
  return 1 + LEVELS.demandPerLevel * (townLevel(s, t) - 1);
}

/** What the Hollis Bend grocer adds to its share of the price for the town's level (0.02 per level). */
export function grocerBonus(s: GameState): number {
  return LEVELS.grocerPerLevel * (townLevel(s, 'hollisbend') - 1);
}

/** Money earned in a town (sales or an order). Returns the news line if the town grew a level. */
export function addTownXp(s: GameState, t: TownId, amount: number): string | undefined {
  if (amount <= 0) return undefined;
  const st = stats(s);
  const before = townLevel(s, t);
  st.townXp[t] = (st.townXp[t] ?? 0) + amount;
  const after = townLevel(s, t);
  if (after === before) return undefined;
  const line = LEVELS.news[t].replace('{level}', String(after));
  log(s, line);
  celebrate(s, `${LEVELS.names[t]} is now town level ${after}!`);
  return line;
}
