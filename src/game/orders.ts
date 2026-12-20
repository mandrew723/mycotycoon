// Orders from townsfolk: "300 g of grade A pearl oysters by Saturday, pays double".
// All numbers and words live in src/data/orders.json. Nothing about drawing here.
import ordersData from '../data/orders.json';
import { ECON, log, species } from './growLogic';
import { addTownXp } from './townLevels';
import { recordOrder, recordSale } from './stats';
import type { ActiveOrder, BasketLot, GameState, Grade, OrderConfig } from './types';

interface OrdersFile {
  firstDay: string;
  gapDays: number;
  orders: OrderConfig[];
  repeat: OrderConfig[];
  /** Marge's door: orders are handed in here, not at the market (Andrew, 20 Dec). */
  cottage: { name: string; subtitle: string; noOrder: string; firstSale: string; hasOrder: string };
}

export const ORDERS = ordersData as unknown as OrdersFile;
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const FIRST = Math.max(0, WEEK.indexOf(ORDERS.firstDay));

/** "Saturday" for a game day (day 1 is a Monday). */
export function weekday(day: number): string {
  return WEEK[(FIRST + day - 1) % 7];
}

/** "Sat" */
export function weekdayShort(day: number): string {
  return weekday(day).slice(0, 3);
}

export function orderConfig(id: string): OrderConfig | undefined {
  return [...ORDERS.orders, ...ORDERS.repeat].find((o) => o.id === id);
}

/** The order waiting to be filled, if any. */
export function activeOrder(s: GameState): { order: ActiveOrder; cfg: OrderConfig } | undefined {
  if (!s.order) return undefined;
  const cfg = orderConfig(s.order.id);
  return cfg ? { order: s.order, cfg } : undefined;
}

const gradeOk = (lot: BasketLot, min: Grade) => lot.grade <= min; // 'A' < 'B' < 'C'

/** Only mushrooms you grew count toward an order (except Bea's tasting at the Cinder Ridge lodge, which takes wild finds too): the right kind, at the right grade, and not foraged (Andrew, 17 Dec). */
export function countsForOrder(lot: BasketLot, cfg: { speciesId: string; minGrade: Grade; wildOk?: boolean }): boolean {
  return (!lot.wild || !!cfg.wildOk) && lot.speciesId === cfg.speciesId && gradeOk(lot, cfg.minGrade);
}

/** Grams of wild-picked mushrooms of the order's kind in the basket (they don't count). */
function wildGrams(s: GameState, speciesId: string): number {
  return s.basket.filter((l) => l.wild && l.speciesId === speciesId).reduce((n, l) => n + l.grams, 0);
}

/** A short note when wild mushrooms of the order's kind are in the basket, so it's clear why they don't count. */
export function wildNote(s: GameState, speciesId: string): string {
  return wildGrams(s, speciesId) > 0 ? ' Wild-picked ones don\'t count: orders want mushrooms you grew.' : '';
}

/** Grams in the basket that count towards the order. */
export function gramsReady(s: GameState, cfg: OrderConfig): number {
  return s.basket.filter((l) => countsForOrder(l, cfg)).reduce((n, l) => n + l.grams, 0);
}

/** What the order pays when delivered. */
export function orderPay(cfg: OrderConfig): number {
  const per100 = ECON.prices[cfg.speciesId]?.perHundredGrams ?? 0;
  return Math.round((cfg.grams / 100) * per100 * cfg.payFactor);
}

/** "300 g of pearl oyster, grade A, by Saturday" */
export function orderText(s: GameState, cfg: OrderConfig, dueDay: number): string {
  const grade = cfg.minGrade === 'A' ? 'grade A' : `grade ${cfg.minGrade} or better`;
  const left = dueDay - s.day;
  const when = left === 0 ? 'today' : left === 1 ? 'tomorrow' : `${weekday(dueDay)} (day ${dueDay})`;
  return `${cfg.grams} g of ${species(cfg.speciesId).name.toLowerCase()}, ${grade}, by ${when}: pays $${orderPay(cfg)}`;
}

/** The first day on or after (day + minDays) that falls on the wanted weekday. */
export function dueDayFor(day: number, cfg: OrderConfig): number {
  let d = day + cfg.minDays;
  while (weekday(d) !== cfg.dueWeekday) d++;
  return d;
}

/** The next order to offer, if one is ready: the list in order first, then repeats at random. */
function nextOrder(s: GameState): OrderConfig | undefined {
  const done = s.ordersDone ?? [];
  const allowed = (o: OrderConfig) => !o.requires || s.owned.includes(o.requires);
  const first = ORDERS.orders.find((o) => !done.includes(o.id) && allowed(o));
  if (first) return first;
  const pool = ORDERS.repeat.filter(allowed);
  if (!pool.length) return undefined;
  const last = done[done.length - 1];
  const fresh = pool.filter((o) => o.id !== last);
  const from = fresh.length ? fresh : pool;
  return from[Math.floor(Math.random() * from.length)];
}

/**
 * Called when the player visits the market: hands out a new order once the first sale is made
 * and the gap since the last order has passed. Returns the ask text if a new order was placed.
 */
export function maybeOfferOrder(s: GameState): string | undefined {
  if (s.order || s.totalEarned <= 0) return undefined;
  if (s.day < (s.nextOrderDay ?? 0)) return undefined;
  const cfg = nextOrder(s);
  if (!cfg) return undefined;
  s.order = { id: cfg.id, dueDay: dueDayFor(s.day, cfg) };
  log(s, `New order from ${cfg.from}: ${orderText(s, cfg, s.order.dueDay)}.`);
  return cfg.ask;
}

/** Hand the order in from the basket. */
export function deliverOrder(s: GameState): string {
  const a = activeOrder(s);
  if (!a) return 'No order to deliver.';
  const { cfg } = a;
  const have = gramsReady(s, cfg);
  if (have < cfg.grams) return `You need ${cfg.grams - have} g more ${species(cfg.speciesId).name.toLowerCase()} you grew, at the right grade.${wildNote(s, cfg.speciesId)}`;
  // Take the best-graded lots first, splitting the last one if needed.
  let need = cfg.grams;
  const lots = s.basket
    .filter((l) => countsForOrder(l, cfg))
    .sort((x, y) => x.grade.localeCompare(y.grade));
  for (const lot of lots) {
    if (need <= 0) break;
    const take = Math.min(lot.grams, need);
    lot.grams -= take;
    need -= take;
  }
  s.basket = s.basket.filter((l) => l.grams > 0);
  const pay = orderPay(cfg);
  s.money += pay;
  s.totalEarned += pay;
  finish(s, cfg.id);
  recordOrder(s);
  recordSale(s, pay);
  const msg = `${cfg.thanks} (+$${pay} for ${cfg.grams} g)`;
  log(s, `Order delivered to ${cfg.from}: +$${pay}.`);
  const grew = addTownXp(s, 'port_bellows', pay);
  return grew ? `${msg} ${grew}` : msg;
}

function finish(s: GameState, id: string) {
  s.ordersDone = [...(s.ordersDone ?? []), id];
  s.order = null;
  s.nextOrderDay = s.day + ORDERS.gapDays;
}

/** Each morning: an order past its day is missed. No penalty for now: the asker just shrugs. */
export function morningOrderCheck(s: GameState): string[] {
  const a = activeOrder(s);
  if (!a || s.day <= a.order.dueDay) return [];
  finish(s, a.cfg.id);
  const line = `You missed ${a.cfg.from}'s order. She shrugs it off: "Next time, love." She'll ask again in a few days.`;
  log(s, line);
  return [line];
}

/** A short line for the cabin screen, e.g. "Order: 300 g pearl oyster (A) by Sat · 120 g ready". */
export function orderShort(s: GameState): string {
  const a = activeOrder(s);
  if (!a) return '';
  const { cfg, order } = a;
  const left = order.dueDay - s.day;
  const when = left === 0 ? 'today!' : left === 1 ? 'tomorrow' : `by ${weekdayShort(order.dueDay)}`;
  const have = Math.min(cfg.grams, gramsReady(s, cfg));
  return `📋 ${cfg.from}'s order: ${cfg.grams} g ${species(cfg.speciesId).name.toLowerCase()} (${cfg.minGrade === 'A' ? 'A' : `${cfg.minGrade}+`}) ${when}  ·  ${have} g in basket`;
}
