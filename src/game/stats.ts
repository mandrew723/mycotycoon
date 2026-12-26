// Counters for goals, badges, streaks and town levels. Small on purpose, with no game rules,
// so every other rules file can record things here without tangling imports.
import type { GameState, Grade, Stats } from './types';

/** The counters, created for saves from before goals existed (seeded from what the save already knows). */
export function stats(s: GameState): Stats {
  if (!s.stats) {
    const grown = s.harvests ?? [];
    s.stats = {
      grownGrams: grown.reduce((n, h) => n + h.grams, 0),
      gradeA: grown.filter((h) => h.grade === 'A').length,
      wildPicked: Object.values(s.found ?? {}).reduce((n, k) => n + k, 0),
      ordersFilled: 0,
      market: { cur: 0, best: 0, last: -1 },
      clean: { cur: 0, best: 0 },
      soldToday: { day: s.day, amount: 0 },
      bestDay: 0,
      claimed: {},
      seen: {},
      badges: [],
      townXp: {},
      pending: [],
    };
  }
  return s.stats;
}

/** A harvest from your own kits. */
export function recordHarvest(s: GameState, grams: number, grade: Grade) {
  const st = stats(s);
  st.grownGrams += grams;
  if (grade === 'A') st.gradeA++;
}

/** A wild mushroom picked in the woods (known or not). */
export function recordWildPick(s: GameState) {
  stats(s).wildPicked++;
}

/** An order delivered (Marge, Tess, a grocer contract). */
export function recordOrder(s: GameState) {
  stats(s).ordersFilled++;
}

/** A sale at a market or the grocer: keeps the market-day streak and today's takings. */
export function recordSale(s: GameState, amount: number) {
  const st = stats(s);
  const m = st.market;
  if (m.last !== s.day) {
    m.cur = m.last === s.day - 1 ? m.cur + 1 : 1;
    m.last = s.day;
    m.best = Math.max(m.best, m.cur);
  }
  if (st.soldToday.day !== s.day) st.soldToday = { day: s.day, amount: 0 };
  st.soldToday.amount += amount;
  st.bestDay = Math.max(st.bestDay, st.soldToday.amount);
}

/** Grams of a lab mushroom sold on the day it was picked. */
export function recordFresh(s: GameState, speciesId: string, grams: number) {
  const l = ((s.lab ??= {})[speciesId] ??= {});
  l.fresh = (l.fresh ?? 0) + grams;
}

/** The market-day streak as it stands today (a run ends once a whole day passes with no sale). */
export function marketRunNow(s: GameState): number {
  const m = stats(s).market;
  return m.last >= s.day - 1 ? m.cur : 0;
}

/** Queue a banner (goal reached, new badge, town level up) for the next screen update. */
export function celebrate(s: GameState, line: string) {
  stats(s).pending.push(line);
}
