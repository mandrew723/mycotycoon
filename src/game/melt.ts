// Mushrooms that melt: shaggy manes turn to black ink within hours of picking.
// Settings live under "melting" in src/data/forage.json. Nothing about drawing here.
import forageData from '../data/forage.json';
import speciesData from '../data/species.json';
import type { BasketLot, GameState } from './types';

interface MeltConfig { freshHours: number; inkHours: number; lowestPrice: number; overnight?: boolean; goneText?: string; keeps?: boolean; fades?: number } // keeps: goes off over days (truffles), not melting into ink // overnight false: it doesn't all melt at bedtime (golden oysters)
const MELT = (forageData as unknown as { melting?: Record<string, MeltConfig> }).melting ?? {};
const NAMES = new Map((forageData.finds as { id: string; name: string }[]).map((f) => [f.id, f.name]));
const nameOf = (id: string) => NAMES.get(id) ?? (speciesData as unknown as Record<string, { name?: string }>)[id]?.name ?? id;

/** Mushrooms that only sell well the day they're picked (pink oysters): still today's? */
export const fresh = (s: GameState, lot: BasketLot) => lot.day === s.day;

export function melts(speciesId: string): MeltConfig | undefined {
  return MELT[speciesId];
}

/** Minutes since the start of the game, so picking times can be compared across days. */
export function nowMinutes(s: GameState): number {
  return s.day * 24 * 60 + s.minutes;
}

/** "melts in 5 h", or for things that keep for days: "keeps 3 days". */
export function meltText(speciesId: string, hours: number): string {
  if (MELT[speciesId]?.keeps) {
    const days = Math.ceil(hours / 24);
    return days <= 1 ? 'goes off today!' : `keeps ${days} days`;
  }
  if (MELT[speciesId]?.fades) return 'best the day you pick it';
  return hours < 1 ? 'melting now!' : `melts in ${Math.floor(hours)} h`;
}

/** Notes when a mushroom that melts went into the basket. */
export function stampPicked(s: GameState, lot: BasketLot): BasketLot {
  if (MELT[lot.speciesId]) lot.pickedAt = nowMinutes(s);
  return lot;
}

/** Hours left before a basket lot melts, or undefined if it never melts. */
export function hoursLeft(s: GameState, lot: BasketLot): number | undefined {
  const m = MELT[lot.speciesId];
  if (!m) return undefined;
  const age = (nowMinutes(s) - (lot.pickedAt ?? nowMinutes(s))) / 60;
  return Math.max(0, m.inkHours - age);
}

/**
 * Called every game hour (and overnight with overnight = true). Melting mushrooms lose price
 * after their fresh hours and vanish into ink at the end. Returns a line for each one that melted.
 */
export function meltCheck(s: GameState, overnight = false): string[] {
  const gone = new Map<string, number>();
  const now = nowMinutes(s);
  s.basket = s.basket.filter((lot) => {
    const m = MELT[lot.speciesId];
    if (!m) return true;
    lot.pickedAt ??= now; // older saves: the clock starts now
    const hours = (now - lot.pickedAt) / 60;
    if ((overnight && m.overnight !== false) || hours >= m.inkHours) {
      gone.set(lot.speciesId, (gone.get(lot.speciesId) ?? 0) + lot.grams);
      return false;
    }
    const slide = hours <= m.freshHours ? 0 : (hours - m.freshHours) / (m.inkHours - m.freshHours);
    // Pink oysters lose most of their price the first night, all at once
    lot.priceFactor = m.fades && !fresh(s, lot) ? m.fades : Math.round(Math.max(m.lowestPrice, 1 - (1 - m.lowestPrice) * slide) * 100) / 100;
    return true;
  });
  return [...gone].map(([id, grams]) =>
    MELT[id].goneText?.replace('{grams}', String(grams))
    ?? `Your ${nameOf(id).toLowerCase()} (${grams} g) melted into a puddle of black ink${overnight ? ' overnight' : ''}. Sell them the day you pick them.`);
}
