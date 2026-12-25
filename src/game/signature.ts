// Bea's signature menu (stage 3 at the Cinder Ridge lodge): the big delivery that opens the deep chamber,
// her weekly tasting-menu order, truffle oil sales, and the white truffle auction.
// All numbers and words are in src/data/signature.json. Nothing about drawing here.
import data from '../data/signature.json';
import canneryData from '../data/cannery.json';
import { clockText, log, onMorning } from './growLogic';
import { speciesName } from './forage';
import { dueDayFor, weekday } from './orders';
import { celebrate, recordOrder, recordSale } from './stats';
import { addTownXp } from './townLevels';
import { AUDITS, RIDGE, banDay, cinderridge, hoursOf, isOpenAt, kg, lodgeFactor, lodgeSupplier, lotValueOf, whiteGrams, whiteValue } from './towns';
import { TRUFFLES } from './truffles';
import type { BasketLot, GameState, Grade, MenuState, OrderConfig } from './types';

interface Mix { oil: number; mushroomGrams: number; truffleGrams: number }
export const SIG = data as unknown as {
  oilRecipe: string;
  mushrooms: string[];
  truffles: string[];
  ask: Mix & { mushroomGrade: Grade; truffleGrade: Grade };
  weekly: { offerWeekday: string; dueWeekday: string; payFactor: number; streakBonus: number; maxBonus: number; grade: Grade; menus: Mix[] };
  oilPrice: number;
  oil: { weeklyMax: number };
  auction: { fromHour: number; bids: number[] };
  words: {
    ask: string; askNote: string; askReady: string; short: string; thanks: string; news: string; done: string; offered: string; firstLater: string;
    delivered: string; missed: string; needs: string; none: string; oilNone: string; oilSold: string;
    auctionTitle: string; auctionIntro: string; auctionBids: string[]; auctionSold: string; auctionLater: string; auctionDone: string;
    breakTitle: string; breakLines: string[]; breakButton: string;
  };
};
export const WORDS = SIG.words;

const menu = (s: GameState): MenuState => (cinderridge(s).menu ??= {});
const menuOf = (s: GameState): MenuState | undefined => s.towns?.cinderridge?.menu;

/** You're on the signature menu. */
export const onTheMenu = (s: GameState): boolean => !!menuOf(s)?.done;
/** Bea is asking for the signature menu delivery (truffle stage done, not yet delivered). */
export const menuAsked = (s: GameState): boolean => lodgeSupplier(s) && !!s.towns?.cinderridge?.mineLease && !onTheMenu(s);

// ---------- Counting what you have ----------

export const oilCount = (s: GameState): number => (s.pantry ?? []).filter((p) => p.recipeId === SIG.oilRecipe).reduce((n, p) => n + p.count, 0);

const fits = (l: BasketLot, ids: string[], minGrade: Grade) => ids.includes(l.speciesId) && l.grade <= minGrade; // 'A' < 'B' < 'C'
const have = (s: GameState, ids: string[], minGrade: Grade) => s.basket.filter((l) => fits(l, ids, minGrade)).reduce((n, l) => n + l.grams, 0);

/** Which lots would go to Bea: up to 'grams' from these kinds, best grades first. */
function pick(s: GameState, ids: string[], grams: number, minGrade: Grade): { lot: BasketLot; take: number }[] {
  let need = grams;
  const out: { lot: BasketLot; take: number }[] = [];
  for (const lot of s.basket.filter((l) => fits(l, ids, minGrade)).sort((a, b) => a.grade.localeCompare(b.grade))) {
    if (need <= 0) break;
    const take = Math.min(lot.grams, need);
    need -= take;
    out.push({ lot, take });
  }
  return out;
}

export interface MixLine { done: boolean; text: string; missing?: string }

/** The signature delivery, or this week's order, as a checklist. */
export function checklist(s: GameState): MixLine[] {
  const o = menuOf(s)?.order;
  const mix = onTheMenu(s) ? (o ? SIG.weekly.menus[o.menu] : undefined) : SIG.ask;
  if (!mix) return [];
  const grades = gradesNow(s);
  const oil = oilCount(s), mush = have(s, SIG.mushrooms, grades.mushroom), truf = have(s, SIG.truffles, grades.truffle);
  const names = SIG.mushrooms.map((id) => speciesName(id).toLowerCase()).join(' or ');
  const line = (label: string, has: number, need: number, show: (n: number) => string, what: string): MixLine => ({
    done: has >= need, text: `${label}: ${show(Math.min(has, need))} of ${show(need)}`, missing: has >= need ? undefined : `${show(need - has)} ${what}`,
  });
  const g = (n: number) => `${n} g`;
  return [
    line('Truffle oil', oil, mix.oil, (n) => `${n}`, 'bottles of truffle oil'),
    line(`${names[0].toUpperCase()}${names.slice(1)}${grades.mushroom === 'C' ? '' : `, grade ${grades.mushroom}+`}`, mush, mix.mushroomGrams, kg, `of ${names}`),
    line(`Truffle, grade ${grades.truffle}+`, truf, mix.truffleGrams, g, 'of truffle'),
  ];
}

const gradesNow = (s: GameState) => (onTheMenu(s) ? { mushroom: SIG.weekly.grade, truffle: SIG.weekly.grade } : { mushroom: SIG.ask.mushroomGrade, truffle: SIG.ask.truffleGrade });

export const ready = (s: GameState): boolean => {
  const list = checklist(s);
  return list.length > 0 && list.every((l) => l.done);
};

/**
 * Mushrooms kept back in the basket for Bea, so they aren't sold by mistake. Before the signature delivery they're
 * only held once the oil is ready (so your truffles stay free for making it). White truffles wait for the auction.
 */
export function menuKeeps(s: GameState): { from: string; speciesId: string; grams: number; minGrade: Grade; wildOk: boolean }[] {
  const from = RIDGE.lodge.owner;
  const keeps: ReturnType<typeof menuKeeps> = [];
  if (onTheMenu(s)) for (const id of TRUFFLES.beaOnly) keeps.push({ from, speciesId: id, grams: whiteGrams(s), minGrade: 'C', wildOk: true });
  const order = menuOf(s)?.order;
  const mix = order ? SIG.weekly.menus[order.menu] : menuAsked(s) && oilCount(s) >= SIG.ask.oil ? SIG.ask : undefined;
  if (!mix) return keeps.filter((k) => k.grams > 0);
  const grades = gradesNow(s);
  const take = [...pick(s, SIG.mushrooms, mix.mushroomGrams, grades.mushroom), ...pick(s, SIG.truffles, mix.truffleGrams, grades.truffle)];
  const by = new Map<string, number>();
  for (const t of take) by.set(t.lot.speciesId, (by.get(t.lot.speciesId) ?? 0) + t.take);
  for (const [speciesId, grams] of by) keeps.push({ from, speciesId, grams, minGrade: speciesId.includes('truffle') ? grades.truffle : grades.mushroom, wildOk: true });
  return keeps.filter((k) => k.grams > 0);
}

// ---------- Handing over ----------

/** What the lodge pays for a lot at its normal price (including the wild and rare bonus). */
function lodgeValue(lot: BasketLot, grams: number): number {
  return lotValueOf({ ...lot, grams }) * lodgeFactor(lot);
}

/** What a mix would fetch from the basket and pantry as they stand, at the lodge price. */
function mixValue(s: GameState, mix: Mix): number {
  const grades = gradesNow(s);
  const lots = [...pick(s, SIG.mushrooms, mix.mushroomGrams, grades.mushroom), ...pick(s, SIG.truffles, mix.truffleGrams, grades.truffle)];
  let pay = lots.reduce((n, { lot, take }) => n + lodgeValue(lot, take), 0);
  let left = mix.oil;
  for (const p of oilRows(s)) {
    const n = Math.min(p.count, left);
    left -= n;
    pay += n * oilUnit(p.grade);
  }
  return pay;
}

function handOver(s: GameState, mix: Mix) {
  const grades = gradesNow(s);
  for (const { lot, take } of [...pick(s, SIG.mushrooms, mix.mushroomGrams, grades.mushroom), ...pick(s, SIG.truffles, mix.truffleGrams, grades.truffle)]) lot.grams -= take;
  s.basket = s.basket.filter((l) => l.grams > 0);
  takeOil(s, mix.oil);
}

const oilRows = (s: GameState) => (s.pantry ?? []).filter((p) => p.recipeId === SIG.oilRecipe).sort((a, b) => a.grade.localeCompare(b.grade));
const oilUnit = (g: Grade) => Math.round(SIG.oilPrice * canneryData.gradeMultiplier[g]);

function takeOil(s: GameState, count: number): number {
  let left = count, pay = 0;
  for (const p of oilRows(s)) {
    const n = Math.min(p.count, left);
    p.count -= n;
    left -= n;
    pay += n * oilUnit(p.grade);
  }
  s.pantry = (s.pantry ?? []).filter((p) => p.count > 0);
  return pay;
}

function cantDeliver(s: GameState): string | undefined {
  if (!isOpenAt(RIDGE.lodge, s.minutes)) return RIDGE.lodge.closedGate.replace('{hours}', hoursOf(RIDGE.lodge));
  const stopped = banDay(s, 'bea');
  if (stopped !== undefined) return AUDITS.bea.banned.replace('{day}', String(stopped));
  return undefined;
}

function earn(s: GameState, money: number): string {
  s.money += money;
  s.totalEarned += money;
  recordSale(s, money);
  const grew = addTownXp(s, 'cinderridge', money);
  return `(+$${money})${grew ? ' ' + grew : ''}`;
}

/** The signature menu delivery. Opens the deep chamber. Returns whether it went through, and what Bea says. */
export function deliverSignature(s: GameState): { ok: boolean; message: string } {
  if (onTheMenu(s)) return { ok: false, message: '' };
  const why = cantDeliver(s);
  if (why) return { ok: false, message: why };
  if (!menuAsked(s) || !ready(s)) {
    const a = SIG.ask;
    return { ok: false, message: WORDS.short.replace('{oil}', String(a.oil)).replace('{mushrooms}', kg(a.mushroomGrams)).replace('{truffle}', `${a.truffleGrams} g`) };
  }
  const money = Math.round(mixValue(s, SIG.ask));
  handOver(s, SIG.ask);
  menu(s).done = true;
  s.deepChamberOpen = true;
  recordOrder(s);
  const paid = earn(s, money);
  log(s, `You delivered Bea's signature menu for $${money}. Her crew broke through into the deep chamber!`);
  celebrate(s, WORDS.news);
  return { ok: true, message: `${WORDS.thanks} ${paid}` };
}

// ---------- The weekly tasting-menu order ----------

export const menuOrder = (s: GameState) => menuOf(s)?.order;
export const menuStreak = (s: GameState): number => menuOf(s)?.streak ?? 0;
export const menuBonus = (s: GameState): number => Math.min(SIG.weekly.maxBonus, SIG.weekly.streakBonus * menuStreak(s));

export function mixText(mix: Mix): string {
  const names = SIG.mushrooms.map((id) => speciesName(id).toLowerCase()).join(' or ');
  return `${mix.oil} bottles of truffle oil, ${kg(mix.mushroomGrams)} of ${names}, and ${mix.truffleGrams} g of truffle`;
}

export function orderPayNow(s: GameState): number {
  const o = menuOrder(s);
  return o ? Math.round(mixValue(s, SIG.weekly.menus[o.menu]) * SIG.weekly.payFactor * (1 + menuBonus(s))) : 0;
}

export function deliverOrder(s: GameState): string {
  const o = menuOrder(s);
  if (!o) return WORDS.none;
  const why = cantDeliver(s);
  if (why) return why;
  if (!ready(s)) return WORDS.needs.replace('{missing}', checklist(s).flatMap((l) => l.missing ?? []).join(', '));
  const mix = SIG.weekly.menus[o.menu];
  const money = orderPayNow(s);
  handOver(s, mix);
  const m = menu(s);
  m.order = undefined;
  m.streak = menuStreak(s) + 1;
  recordOrder(s);
  const paid = earn(s, money);
  log(s, `You delivered Bea's tasting menu for $${money}. Weeks in a row: ${m.streak}.`);
  if (m.streak > 1) celebrate(s, `Tasting menu streak: ${m.streak} weeks in a row!`);
  return `${WORDS.delivered} ${paid} That's ${m.streak} in a row.`;
}

/** Each morning: an order past its day ends the streak; on Mondays Bea asks for a new one. */
onMorning((s) => {
  if (!onTheMenu(s)) return [];
  const m = menu(s);
  // While Bea has stopped buying after a failed audit, nothing is due and the week doesn't count as missed
  if (banDay(s, 'bea') !== undefined) {
    m.order = undefined;
    return [];
  }
  const lines: string[] = [];
  if (m.order && s.day > m.order.dueDay) {
    m.order = undefined;
    m.streak = 0;
    lines.push(WORDS.missed);
  }
  const w = SIG.weekly;
  if (!m.order && weekday(s.day) === w.offerWeekday) {
    const i = (m.count ?? 0) % w.menus.length;
    m.count = (m.count ?? 0) + 1;
    m.order = { menu: i, dueDay: dueDayFor(s.day, { dueWeekday: w.dueWeekday, minDays: 1 } as OrderConfig) };
    lines.push(WORDS.offered.replace('{mix}', mixText(w.menus[i])).replace('{due}', `${w.dueWeekday} (day ${m.order.dueDay})`));
  }
  for (const line of lines) log(s, line);
  return lines;
}, 'last');

// ---------- Truffle oil over the counter ----------

const week = (day: number) => Math.floor((day - 1) / 7); // day 1 is a Monday

/** Bottles Bea still buys this week. */
export function oilLeft(s: GameState): number {
  const o = menuOf(s)?.oil;
  return Math.max(0, SIG.oil.weeklyMax - (o && o.week === week(s.day) ? o.sold : 0));
}

/** Bottles you could sell Bea right now (the ones kept for her delivery stay in the pantry). */
export function oilSpare(s: GameState): number {
  const order = menuOrder(s);
  const kept = order ? SIG.weekly.menus[order.menu].oil : menuAsked(s) ? SIG.ask.oil : 0;
  return Math.max(0, Math.min(oilLeft(s), oilCount(s) - kept));
}

export function oilSpareValue(s: GameState): number {
  let left = oilSpare(s), pay = 0;
  // The lowest grades are the spare ones: the best stay back for her menu
  for (const p of oilRows(s).reverse()) {
    const n = Math.min(p.count, left);
    left -= n;
    pay += n * oilUnit(p.grade);
  }
  return pay;
}

export function sellOil(s: GameState): string {
  const why = cantDeliver(s);
  if (why) return why;
  const count = oilSpare(s);
  if (count <= 0) return WORDS.oilNone;
  const price = oilSpareValue(s);
  let left = count;
  for (const p of oilRows(s).reverse()) {
    const n = Math.min(p.count, left);
    p.count -= n;
    left -= n;
  }
  s.pantry = (s.pantry ?? []).filter((p) => p.count > 0);
  menu(s).oil = { week: week(s.day), sold: SIG.oil.weeklyMax - oilLeft(s) + count };
  const paid = earn(s, price);
  const msg = `${WORDS.oilSold.replace('{count}', String(count)).replace('{s}', count === 1 ? '' : 's').replace('{price}', String(price))}${paid.replace(/^\(\+\$\d+\)/, '')}`;
  log(s, msg);
  return msg;
}

// ---------- The white truffle auction ----------

/** Why there's no auction right now (undefined when you can hold one). */
export function auctionBlock(s: GameState): string | undefined {
  if (menuOf(s)?.auctionDay === s.day) return WORDS.auctionDone;
  const why = cantDeliver(s);
  if (why) return why;
  if (s.minutes < SIG.auction.fromHour * 60) return WORDS.auctionLater.replace('{time}', clockText(SIG.auction.fromHour * 60));
  return undefined;
}

export const auctionBest = (s: GameState): number => menuOf(s)?.best ?? 0;

/** Sells every white truffle in the basket to the highest bidder. The bids come back lowest first, for the show. */
export function holdAuction(s: GameState): { bids: number[]; message: string } | { bids: undefined; message: string } {
  const why = auctionBlock(s);
  if (why || !onTheMenu(s) || !whiteGrams(s)) return { bids: undefined, message: why ?? '' };
  const value = whiteValue(s);
  const bids = [...SIG.auction.bids].sort((a, b) => a - b).map((k) => Math.round(value * k));
  const price = bids[bids.length - 1];
  s.basket = s.basket.filter((l) => !TRUFFLES.beaOnly.includes(l.speciesId));
  const m = menu(s);
  m.auctionDay = s.day;
  m.best = Math.max(auctionBest(s), price);
  earn(s, price);
  log(s, `Your white truffle went at auction for $${price}.`);
  return { bids, message: WORDS.auctionSold.replace('{price}', String(price)).replace('{best}', String(m.best)) };
}
