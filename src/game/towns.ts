// Coast towns beyond Port Bellows, and how much each market will buy (its demand).
// All numbers live in src/data/towns.json.
import townsData from '../data/towns.json';
import { ECON, clockText, log } from './growLogic';
import { speciesName } from './forage';
import type { BasketLot, GameState, Grade } from './types';

export type MarketId = 'port_bellows' | 'saltmere';

interface Hours { openHour: number; closeHour: number }
interface TownsConfig {
  overflowFactor: number;
  demand: Record<MarketId, Record<string, { max: number; perDay: number }>>;
  saltmere: {
    market: Hours & { name: string; vendorLines: string[] };
    permit: { name: string; price: number };
    cafe: Hours & {
      name: string;
      owner: string;
      trial: { grams: number; minGrade: Grade; payFactor: number; ask: string; thanks: string };
      after: string[];
    };
  };
}

export const TOWNS = townsData as unknown as TownsConfig;
export const SALT = TOWNS.saltmere;

// ---------- Opening hours ----------

export function marketHours(m: MarketId): Hours & { name: string; vendorLines: string[] } {
  return m === 'saltmere' ? SALT.market : ECON.market;
}

export function isOpenAt(h: Hours, minutes: number) {
  return minutes >= h.openHour * 60 && minutes < h.closeHour * 60;
}

export function hoursOf(h: Hours) {
  return `${clockText(h.openHour * 60)} to ${clockText(h.closeHour * 60)}`;
}

// ---------- Demand ----------

/** Grams of a mushroom this market still buys at full price today. Undefined = no limit (wild finds). */
export function demandLeft(s: GameState, m: MarketId, speciesId: string): number | undefined {
  const cfg = TOWNS.demand[m]?.[speciesId];
  if (!cfg) return undefined;
  const d = s.demand?.[m];
  if (!d || d.left[speciesId] === undefined) return cfg.max;
  return Math.min(cfg.max, d.left[speciesId] + cfg.perDay * Math.max(0, s.day - d.day));
}

/** Records a sale, so the market wants that much less until it recovers. */
function useDemand(s: GameState, m: MarketId, speciesId: string, grams: number) {
  s.demand ??= {};
  // Bring every species up to today first, so the recovery isn't counted twice
  const left: Record<string, number> = {};
  for (const id of Object.keys(TOWNS.demand[m] ?? {})) left[id] = demandLeft(s, m, id) ?? 0;
  left[speciesId] = Math.max(0, (left[speciesId] ?? 0) - grams);
  s.demand[m] = { day: s.day, left };
}

export function kg(grams: number) {
  return grams >= 1000 ? `${(grams / 1000).toFixed(1)} kg` : `${Math.round(grams)} g`;
}

/** One line: how much of each grown mushroom this market takes at full price today. */
export function demandLine(s: GameState, m: MarketId): string {
  const parts = Object.keys(TOWNS.demand[m] ?? {})
    .filter((id) => ECON.prices[id])
    .map((id) => `${speciesName(id).toLowerCase()} ${kg(demandLeft(s, m, id) ?? 0)}`);
  return `Full price today for up to: ${parts.join(', ')}. Past that, ${Math.round(TOWNS.overflowFactor * 100)}% of the price. Wants grow back each morning.`;
}

/**
 * What a batch of mushrooms fetches at this market, using up its demand as it goes.
 * With `commit` the sale is recorded; without, it's just a price check.
 */
export function priceAtMarket(s: GameState, m: MarketId, lots: BasketLot[], value: (l: BasketLot) => number, commit = false) {
  const left = new Map<string, number>();
  let total = 0, cheapGrams = 0;
  // Best grades go first, so the full-price share goes to the best mushrooms
  for (const lot of [...lots].sort((a, b) => a.grade.localeCompare(b.grade))) {
    if (!left.has(lot.speciesId)) left.set(lot.speciesId, demandLeft(s, m, lot.speciesId) ?? Infinity);
    const room = left.get(lot.speciesId)!;
    const full = Math.min(room, lot.grams);
    left.set(lot.speciesId, room - full);
    const perGram = lot.grams ? value(lot) / lot.grams : 0;
    total += perGram * full + perGram * (lot.grams - full) * TOWNS.overflowFactor;
    cheapGrams += lot.grams - full;
    if (commit && Number.isFinite(room)) useDemand(s, m, lot.speciesId, lot.grams);
  }
  return { value: Math.round(total), cheapGrams };
}

// ---------- Saltmere: Tess's trial order and the stall permit ----------

export function saltmere(s: GameState) {
  s.towns ??= {};
  return (s.towns.saltmere ??= {});
}

/** Mushrooms you grew yourself (not wild finds) at a good enough grade for Tess's trial. */
function trialLots(s: GameState) {
  const t = SALT.cafe.trial;
  return s.basket.filter((l) => ECON.prices[l.speciesId] && l.grade <= t.minGrade);
}

export function trialGramsReady(s: GameState) {
  return trialLots(s).reduce((n, l) => n + l.grams, 0);
}

/** Hand over Tess's trial order. Takes the best mushrooms first. */
export function deliverTrial(s: GameState): string {
  const t = SALT.cafe.trial;
  const town = saltmere(s);
  if (town.trial) return 'Tess already vouched for you.';
  const have = trialGramsReady(s);
  if (have < t.grams) return `You need ${t.grams} g of grade ${t.minGrade} mushrooms you grew. You have ${have} g.`;
  let need = t.grams, pay = 0;
  for (const lot of trialLots(s).sort((a, b) => a.grade.localeCompare(b.grade))) {
    if (need <= 0) break;
    const take = Math.min(need, lot.grams);
    pay += (take / 100) * (ECON.prices[lot.speciesId]?.perHundredGrams ?? 0) * t.payFactor;
    lot.grams -= take;
    need -= take;
  }
  s.basket = s.basket.filter((l) => l.grams > 0);
  const money = Math.round(pay);
  s.money += money;
  s.totalEarned += money;
  town.trial = true;
  log(s, `You filled Tess's trial order in Saltmere for $${money}. She'll vouch for you at the market.`);
  return `${t.thanks} (+$${money})`;
}

export function buyPermit(s: GameState): string {
  const p = SALT.permit;
  const town = saltmere(s);
  if (town.permit) return 'You already have a stall here.';
  if (!town.trial) return 'The harbour master shakes his head. "Somebody local needs to vouch for you first. Try Tess at the café."';
  if (!isOpenAt(SALT.market, s.minutes)) return `The market office is closed. It's open ${hoursOf(SALT.market)}.`;
  if (s.money < p.price) return `You need $${p.price - s.money} more for the permit.`;
  s.money -= p.price;
  town.permit = true;
  const msg = `You pay $${p.price} for a ${p.name.toLowerCase()}. The harbour master hands you a little painted sign for your stall. You can sell in Saltmere now!`;
  log(s, msg);
  return msg;
}
