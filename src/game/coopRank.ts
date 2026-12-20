// Co-op standing (Andrew, 20 Dec, Q-67): selling at the Fernhollow co-op earns standing points, and the points
// fade a little every morning, so a member who stops selling there slips down the ranks. Higher ranks get a better
// price and more full-price demand at the co-op.
// Numbers and words live in src/data/towns.json (fernhollow.ranks). No imports from towns.ts, so towns.ts can use it.
import townsData from '../data/towns.json';
import { onMorning } from './growLogic';
import type { GameState } from './types';

export interface Rank { id: string; name: string; points: number; priceBonus: number; demandBonus: number }
interface RankConfig { fadePerDay: number; list: Rank[]; words: Record<'up' | 'down' | 'line' | 'top' | 'about', string> }
export const RANKS = (townsData as unknown as { fernhollow: { ranks: RankConfig } }).fernhollow.ranks;

/** Standing points with Otis (1 per dollar sold at the co-op, fading each morning). */
export function standing(s: GameState): number {
  return s.towns?.fernhollow?.standing ?? 0;
}

/** The rank a number of points earns (the first rank needs 0, so every member has one). */
export function rankFor(points: number): Rank {
  let r = RANKS.list[0];
  for (const x of RANKS.list) if (points >= x.points) r = x;
  return r;
}

export function rank(s: GameState): Rank {
  return rankFor(standing(s));
}

export function nextRank(s: GameState): Rank | undefined {
  return RANKS.list.find((x) => x.points > standing(s));
}

/** What the co-op pays on top of its price at your rank (0.1 = +10%). */
export function coopPriceBonus(s: GameState): number {
  return s.towns?.fernhollow?.member ? rank(s).priceBonus : 0;
}

/** How much more the co-op takes at full price at your rank (0.25 = 25% more). */
export function coopDemandBonus(s: GameState): number {
  return s.towns?.fernhollow?.member ? rank(s).demandBonus : 0;
}

/** Money made selling at the co-op adds standing. Returns a line if you went up a rank. */
export function addStanding(s: GameState, dollars: number): string | undefined {
  const t = s.towns?.fernhollow;
  if (!t?.member || dollars <= 0) return undefined;
  const before = rank(s);
  t.standing = (t.standing ?? 0) + dollars;
  const after = rank(s);
  return after.id !== before.id ? RANKS.words.up.replace('{rank}', after.name) : undefined;
}

/** Morning: standing fades. Returns a line if you slipped a rank. */
export function fadeStanding(s: GameState): string[] {
  const t = s.towns?.fernhollow;
  if (!t?.member || !t.standing) return [];
  const before = rank(s);
  t.standing = Math.floor(t.standing * (1 - RANKS.fadePerDay));
  const after = rank(s);
  return after.id !== before.id ? [RANKS.words.down.replace('{rank}', after.name)] : [];
}

/** One line for the co-op screens: your rank, points, and what the next rank needs. */
export function standingLine(s: GameState): string {
  const r = rank(s), n = nextRank(s), pts = standing(s).toLocaleString('en-US');
  const w = n ? RANKS.words.line.replace('{next}', n.name).replace('{need}', n.points.toLocaleString('en-US')) : RANKS.words.top;
  return w.replace('{rank}', r.name).replace('{points}', pts);
}

/** What each rank gives, for the standing popup. */
export function ranksTable(): string {
  return RANKS.list.map((r) => {
    const perks = r.priceBonus || r.demandBonus
      ? `pays ${Math.round(r.priceBonus * 100)}% more, takes ${Math.round(r.demandBonus * 100)}% more at full price`
      : 'normal prices';
    return `${r.name}${r.points ? ` (${r.points.toLocaleString('en-US')} points)` : ''}: ${perks}`;
  }).join('\n');
}

onMorning(fadeStanding);
