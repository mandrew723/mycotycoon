// Money rules: selling at the market, buying at the store, odd jobs, opening hours.
// All numbers live in src/data/economy.json.
import { ECON, advanceClock, clockText, log } from './growLogic';
import { findConfig, speciesName } from './forage';
import type { BasketLot, GameState, Grade, ShopItem } from './types';

export function lotValue(lot: BasketLot): number {
  const per100 = ECON.prices[lot.speciesId]?.perHundredGrams ?? findConfig(lot.speciesId)?.perHundredGrams ?? 0;
  return Math.round((lot.grams / 100) * per100 * ECON.gradeMultiplier[lot.grade]);
}

export function basketGrams(s: GameState): number {
  return s.basket.reduce((n, l) => n + l.grams, 0);
}

export function basketValue(s: GameState): number {
  return s.basket.reduce((n, l) => n + lotValue(l), 0);
}

/** The basket grouped by species and grade, for showing on screen. */
export function basketSummary(s: GameState): { name: string; grade: Grade; grams: number; value: number }[] {
  const groups = new Map<string, { name: string; grade: Grade; grams: number; value: number }>();
  for (const lot of s.basket) {
    const key = `${lot.speciesId}:${lot.grade}`;
    const g = groups.get(key) ?? { name: speciesName(lot.speciesId), grade: lot.grade, grams: 0, value: 0 };
    g.grams += lot.grams;
    g.value += lotValue(lot);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => a.grade.localeCompare(b.grade));
}

export type Place = 'market' | 'store';

export function isOpen(place: Place, minutes: number): boolean {
  const h = place === 'market' ? ECON.market : ECON.store;
  return minutes >= h.openHour * 60 && minutes < h.closeHour * 60;
}

export function hoursText(place: Place): string {
  const h = place === 'market' ? ECON.market : ECON.store;
  return `${clockText(h.openHour * 60)} to ${clockText(h.closeHour * 60)}`;
}

/** Sell everything in the basket. */
export function sellAll(s: GameState): string {
  if (s.basket.length === 0) return 'Your basket is empty. Harvest some mushrooms first.';
  if (!isOpen('market', s.minutes)) return `The market is closed. It's open ${hoursText('market')}.`;
  const grams = basketGrams(s);
  const value = basketValue(s);
  const first = s.totalEarned === 0;
  s.money += value;
  s.totalEarned += value;
  s.basket = [];
  const chat = ECON.market.vendorLines[Math.floor(Math.random() * ECON.market.vendorLines.length)];
  const msg = first
    ? `Your first sale! You sell ${grams} g of mushrooms for $${value}. The hobby just earned its first money. ${chat}`
    : `You sell ${grams} g of mushrooms for $${value}. ${chat}`;
  log(s, msg);
  return msg;
}

export function shopItem(id: string): ShopItem | undefined {
  return ECON.shop.find((i) => i.id === id);
}

/** Gear and shelf spots can only be bought once; kits as many times as you like. */
export function alreadyOwned(s: GameState, item: ShopItem): boolean {
  return item.kind !== 'kit' && s.owned.includes(item.id);
}

/** The item you still need to own before you can buy this one (e.g. the second spot before the rack). */
export function missingRequirement(s: GameState, item: ShopItem): ShopItem | undefined {
  if (!item.requires || s.owned.includes(item.requires)) return undefined;
  return shopItem(item.requires);
}

export function buy(s: GameState, id: string): string {
  const item = shopItem(id);
  if (!item) return 'Not for sale.';
  if (!isOpen('store', s.minutes)) return `The store is closed. It's open ${hoursText('store')}.`;
  if (alreadyOwned(s, item)) return `You already have the ${item.name.toLowerCase()}.`;
  const need = missingRequirement(s, item);
  if (need) return `You need the ${need.name.toLowerCase()} first.`;
  if (s.money < item.price) return `You need $${item.price - s.money} more for the ${item.name.toLowerCase()}.`;
  s.money -= item.price;
  let msg: string;
  if (item.kind === 'kit') {
    s.kits++;
    msg = `You buy a ${item.name.toLowerCase()} for $${item.price}. Start it on the shelf back at the cabin.`;
  } else if (item.kind === 'slot') {
    s.owned.push(item.id);
    for (let i = 0; i < (item.addsSpots ?? 1); i++) s.grows.push(null);
    msg = `You buy a ${item.name.toLowerCase()} for $${item.price}. Now you can grow ${s.grows.length} kits at once!`;
  } else {
    s.owned.push(item.id);
    msg = `You buy the ${item.name.toLowerCase()} for $${item.price}. ${item.description}`;
  }
  log(s, msg);
  return msg;
}

export function oddJobHoursOk(s: GameState): boolean {
  return s.minutes + ECON.oddJobs.hours * 60 <= 24 * 60;
}

/** Odd jobs are a safety net, not a career: only a few a day (one, for now). */
export function oddJobsLeftToday(s: GameState): number {
  const done = s.oddJobDay === s.day ? (s.oddJobsToday ?? 0) : 0;
  return Math.max(0, ECON.oddJobs.perDay - done);
}

/** A few hours of work in town for a little money: the safety net if you're ever broke. */
export function oddJob(s: GameState): { message: string; bedtime: boolean } {
  const j = ECON.oddJobs;
  if (oddJobsLeftToday(s) <= 0) return { message: 'No more jobs on the board today. Check back tomorrow.', bedtime: false };
  if (!oddJobHoursOk(s)) return { message: `It's too late in the day for a ${j.hours}-hour job.`, bedtime: false };
  s.oddJobsToday = s.oddJobDay === s.day ? (s.oddJobsToday ?? 0) + 1 : 1;
  s.oddJobDay = s.day;
  const pay = j.payMin + Math.floor(Math.random() * (j.payMax - j.payMin + 1));
  const bedtime = advanceClock(s, j.hours * 60);
  s.money += pay;
  const message = `Odd job (${j.hours} h): ${j.results[Math.floor(Math.random() * j.results.length)]} You earn $${pay}.`;
  log(s, message);
  return { message, bedtime };
}
