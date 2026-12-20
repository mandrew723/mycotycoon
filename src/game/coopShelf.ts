// Otis's shelf at the Fernhollow river co-op (Andrew, 20 Dec, Q-67): a members-only reason to sell there.
// Leave mushrooms you grew; each morning Otis sells what the co-op wants at full price, keeps a cut,
// and the rest waits in his ledger. Numbers and words live in src/data/towns.json (fernhollow.shelf).
import { ECON, log, onMorning } from './growLogic';
import { lotValue } from './economy';
import { speciesName } from './forage';
import { melts } from './melt';
import { FERN, demandLeft, fernhollow, hoursOf, isOpenAt, kg, priceAtMarket } from './towns';
import { addTownXp } from './townLevels';
import type { BasketLot, GameState, Grade } from './types';

interface ShelfConfig {
  capacityGrams: number;
  cut: number;
  words: Record<'button' | 'title' | 'about' | 'empty' | 'full' | 'morning' | 'collect' | 'closed', string>;
}
export const SHELF = (FERN as unknown as { shelf: ShelfConfig }).shelf;

/** What's sitting on the shelf. */
export function shelfLots(s: GameState): BasketLot[] {
  return (fernhollow(s).shelf ??= []);
}

export function shelfGrams(s: GameState): number {
  return shelfLots(s).reduce((n, l) => n + l.grams, 0);
}

/** Money Otis is holding for you. */
export function ledger(s: GameState): number {
  return fernhollow(s).ledger ?? 0;
}

/** Otis takes mushrooms you grew, but no wild finds and nothing that spoils fast. */
export function canShelve(l: BasketLot): boolean {
  return !l.wild && !!ECON.prices[l.speciesId] && !melts(l.speciesId);
}

const keyOf = (l: BasketLot) => `${l.speciesId}:${l.grade}:${(l.priceFactor ?? 1) > 1}`;

export interface ShelfRow { key: string; speciesId: string; grade: Grade; name: string; inBasket: number; onShelf: number }

/** One row for each kind of mushroom you could move: what's in the basket and what's on the shelf. */
export function shelfRows(s: GameState): ShelfRow[] {
  const rows = new Map<string, ShelfRow>();
  const add = (l: BasketLot, where: 'inBasket' | 'onShelf') => {
    const key = keyOf(l);
    const extra = (l.priceFactor ?? 1) > 1;
    const r = rows.get(key) ?? { key, speciesId: l.speciesId, grade: l.grade, name: speciesName(l.speciesId) + (extra ? ' (extra blue)' : ''), inBasket: 0, onShelf: 0 };
    r[where] += l.grams;
    rows.set(key, r);
  };
  for (const l of s.basket) if (canShelve(l)) add(l, 'inBasket');
  for (const l of shelfLots(s)) add(l, 'onShelf');
  return [...rows.values()].filter((r) => r.inBasket + r.onShelf > 0).sort((a, b) => a.name.localeCompare(b.name) || a.grade.localeCompare(b.grade));
}

/** Moves up to `grams` of one kind between two piles. Returns how much moved. */
function move(from: BasketLot[], to: BasketLot[], key: string, grams: number): number {
  let left = grams;
  for (const lot of from) {
    if (left <= 0) break;
    if (keyOf(lot) !== key || !canShelve(lot)) continue;
    const take = Math.min(left, lot.grams);
    lot.grams -= take;
    left -= take;
    const same = to.find((t) => keyOf(t) === key);
    if (same) same.grams += take;
    else to.push({ ...lot, grams: take, pickedAt: undefined });
  }
  return grams - left;
}

function closedText(s: GameState): string | undefined {
  return isOpenAt(FERN.market, s.minutes) ? undefined : SHELF.words.closed.replace('{hours}', hoursOf(FERN.market));
}

/** Leave some mushrooms with Otis (as much as fits). */
export function putOnShelf(s: GameState, key: string, grams: number): string {
  const closed = closedText(s);
  if (closed) return closed;
  const room = SHELF.capacityGrams - shelfGrams(s);
  if (room <= 0) return SHELF.words.full.replace('{cap}', kg(SHELF.capacityGrams));
  const moved = move(s.basket, shelfLots(s), key, Math.min(grams, room));
  s.basket = s.basket.filter((l) => l.grams > 0);
  return moved > 0 ? `You leave ${kg(moved)} with Otis.` : '';
}

/** Take mushrooms back off the shelf into your basket. */
export function takeFromShelf(s: GameState, key: string, grams: number): string {
  const closed = closedText(s);
  if (closed) return closed;
  const t = fernhollow(s);
  const moved = move(shelfLots(s), s.basket, key, grams);
  t.shelf = shelfLots(s).filter((l) => l.grams > 0);
  return moved > 0 ? `You take ${kg(moved)} back.` : '';
}

/** Collect what Otis is holding. */
export function collectLedger(s: GameState): string {
  const closed = closedText(s);
  if (closed) return closed;
  const pay = ledger(s);
  if (pay <= 0) return '';
  fernhollow(s).ledger = 0;
  s.money += pay;
  s.totalEarned += pay;
  const msg = SHELF.words.collect.replace('{pay}', String(pay));
  log(s, msg);
  return msg;
}

/**
 * Morning: Otis sells from the shelf whatever the co-op still wants at full price (best grades first),
 * keeps his cut, and writes the rest in the ledger.
 */
export function shelfMorning(s: GameState): string[] {
  const t = s.towns?.fernhollow;
  if (!t?.member || !t.shelf?.length) return [];
  const left = new Map<string, number>();
  const sold: BasketLot[] = [];
  for (const lot of [...t.shelf].sort((a, b) => a.grade.localeCompare(b.grade))) {
    if (!left.has(lot.speciesId)) left.set(lot.speciesId, Math.floor(demandLeft(s, 'fernhollow', lot.speciesId) ?? 0));
    const take = Math.min(lot.grams, left.get(lot.speciesId)!);
    if (take <= 0) continue;
    left.set(lot.speciesId, left.get(lot.speciesId)! - take);
    sold.push({ ...lot, grams: take });
    lot.grams -= take;
  }
  t.shelf = t.shelf.filter((l) => l.grams > 0);
  if (!sold.length) return [];
  const { value } = priceAtMarket(s, 'fernhollow', sold, lotValue, true);
  const pay = Math.round(value * (1 - SHELF.cut));
  if (pay <= 0) return [];
  t.ledger = (t.ledger ?? 0) + pay;
  const grams = sold.reduce((n, l) => n + l.grams, 0);
  const lines = [SHELF.words.morning.replace('{grams}', kg(grams)).replace('{pay}', String(pay))];
  const grew = addTownXp(s, 'fernhollow', pay);
  if (grew) lines.push(grew);
  return lines;
}

onMorning(shelfMorning);
