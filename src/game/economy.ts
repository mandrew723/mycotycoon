// Money rules: selling at the market, buying at the store, odd jobs, opening hours.
// All numbers live in src/data/economy.json.
import * as Yard from './yard';
import { lampClose } from './lamps';
import { noteSale } from './land';
import { ECON, addSpots, advanceClock, clockText, log, room, roomsOwned, species, supplies, installPlace, needsInstall } from './growLogic';
import { findConfig, speciesName } from './forage';
import { fresh, hoursLeft, melts } from './melt';
import { activeOrder, countsForOrder } from './orders';
import { type MarketId, TOWNS, buyerBanText, contractOrder, gateOrders, hollisbend, hoursOf, isOpenAt, marketHours, onlyBeaBuys, payFactor, priceAtMarket, weeklyOrder } from './towns';
import { LEVELS, type TownId, addTownXp, townLevel } from './townLevels';
import { recordFresh, recordSale } from './stats';
import { TRUFFLES, addFeed, feedBin, feedOnSale } from './truffles';
import { addStanding } from './coopRank';
import { menuKeeps } from './signature';
import { plateHold } from './lab';
import { eveningMarket, harbour, pinkOrders } from './harbour';
import type { BasketLot, GameState, Grade, OddJob, ShopItem } from './types';

export function lotValue(lot: BasketLot): number {
  const per100 = ECON.prices[lot.speciesId]?.perHundredGrams ?? findConfig(lot.speciesId)?.perHundredGrams ?? 0;
  return Math.round((lot.grams / 100) * per100 * ECON.gradeMultiplier[lot.grade] * (lot.priceFactor ?? 1));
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
    const extra = (lot.priceFactor ?? 1) > 1;
    const key = `${lot.speciesId}:${lot.grade}:${extra}`;
    const name = speciesName(lot.speciesId) + (extra ? ' (extra blue)' : '');
    const g = groups.get(key) ?? { name, grade: lot.grade, grams: 0, value: 0 };
    g.grams += lot.grams;
    g.value += lotValue(lot);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => a.grade.localeCompare(b.grade));
}

export type Place = 'market' | 'store';

/** Opening hours in Port Bellows: later once the street lamps are lit. */
export function placeHours(place: Place, s: GameState): { openHour: number; closeHour: number } {
  const h = place === 'market' ? ECON.market : ECON.store;
  return { openHour: h.openHour, closeHour: lampClose(s, place, h.closeHour) };
}

export function isOpen(place: Place, s: GameState): boolean {
  const h = placeHours(place, s);
  return s.minutes >= h.openHour * 60 && s.minutes < h.closeHour * 60;
}

export function hoursText(place: Place, s: GameState): string {
  const h = placeHours(place, s);
  return `${clockText(h.openHour * 60)} to ${clockText(h.closeHour * 60)}`;
}

/**
 * Splits the basket into what's kept back for an open order (best grades first, up to the order's size)
 * and what's free to sell.
 */
export function splitForOrder(s: GameState, basket: BasketLot[] = s.basket): { keep: BasketLot[]; sell: BasketLot[]; short: OrderShortfall[] } {
  // Marge's order, Tess's weekly orders, Gus's contract, Bea at the lodge, and Saltmere's harbour (each keeps back its own mushrooms)
  const orders: Held[] = [activeOrder(s)?.cfg, weeklyOrder(s)?.cfg, plateHold(s), contractOrder(s), ...gateOrders(s), ...menuKeeps(s), ...pinkOrders(s)].filter((c) => !!c);
  let sell: BasketLot[] = [...basket];
  const keep: BasketLot[] = [];
  const short: OrderShortfall[] = [];
  for (const cfg of orders) {
    let need = cfg.grams;
    const rest: BasketLot[] = [];
    for (const lot of [...sell].sort((x, y) => x.grade.localeCompare(y.grade))) {
      const counts = countsForOrder(lot, cfg) && (!cfg.sameDay || fresh(s, lot));
      if (!counts || need <= 0) { rest.push(lot); continue; }
      const take = Math.min(lot.grams, need);
      need -= take;
      keep.push({ ...lot, grams: take });
      if (lot.grams > take) rest.push({ ...lot, grams: lot.grams - take });
    }
    if (need > 0) short.push({ from: cfg.from, speciesId: cfg.speciesId, needGrams: cfg.grams, missing: need });
    sell = rest;
  }
  return { keep, sell, short };
}

/** What an order keeps back. 'sameDay': only mushrooms picked today count (pink oysters). */
type Held = { from: string; speciesId: string; grams: number; minGrade: Grade; wildOk?: boolean; sameDay?: boolean };

/** An open order that the mushrooms in a basket can't fully cover. */
export interface OrderShortfall { from: string; speciesId: string; needGrams: number; missing: number }

/** What 'Sell all' would earn right now at this market, after its demand for today (leaving any order's mushrooms in the basket). */
export function sellableValue(s: GameState, m: MarketId = 'port_bellows'): number {
  const sell = splitForOrder(s).sell.filter((l) => m === 'cinderridge' || !onlyBeaBuys(l.speciesId));
  return priceAtMarket(s, m, sell, lotValue).value;
}

/** Sell everything in the basket, except mushrooms kept back for an open order. */
export function sellAll(s: GameState, m: MarketId = 'port_bellows'): string {
  const h = marketHours(m, s);
  if (s.basket.length === 0) return 'Your basket is empty. Harvest some mushrooms first.';
  if (!isOpenAt(h, s.minutes)) return `The market is closed. It's open ${hoursOf(h)}.`;
  const stopped = buyerBanText(s, m);
  if (stopped) return stopped;
  const split = splitForOrder(s);
  const beaOnly = m === 'cinderridge' ? [] : split.sell.filter((l) => onlyBeaBuys(l.speciesId));
  const sell = split.sell.filter((l) => !beaOnly.includes(l));
  const keep = [...split.keep, ...beaOnly];
  if (sell.length === 0) return 'Everything in your basket is kept back for an order. Deliver it instead.';
  const grams = sell.reduce((n, l) => n + l.grams, 0);
  const { value, cheapGrams } = priceAtMarket(s, m, sell, lotValue, true);
  const kept = keep.reduce((n, l) => n + l.grams, 0);
  const first = s.totalEarned === 0;
  s.money += value;
  s.totalEarned += value;
  s.basket = keep;
  recordSale(s, value);
  countFresh(s, m, sell);
  const chat = h.vendorLines[Math.floor(Math.random() * h.vendorLines.length)];
  const held = kept ? ` (You keep ${kept} g back for orders.)` : '';
  const glut = cheapGrams > 0 ? ` This market already had plenty, so ${cheapGrams} g went for less.` : '';
  const msg = first
    ? `Your first sale! You sell ${grams} g of mushrooms for $${value}. The hobby just earned its first money.${held}${glut} ${chat}`
    : `You sell ${grams} g of mushrooms for $${value}.${held}${glut} ${chat}`;
  log(s, msg);
  const grew = addTownXp(s, m, value);
  const up = m === 'fernhollow' ? addStanding(s, value) : undefined;
  return [msg, grew, up, noteSale(s, m, sell)].filter(Boolean).join(' ');
}

/** True when an item needs a building (shed, loft, log yard, cannery) you don't own yet, so shops keep it off the shelf. */
function needsUnownedBuilding(s: GameState, item: ShopItem): boolean {
  let at: ShopItem | undefined = item;
  for (let n = 0; at?.requires && n < 8; n++) {
    at = ECON.shop.find((i) => i.id === at!.requires);
    if (at && at.soldAt && !s.owned.includes(at.id)) return true;
  }
  return false;
}

/**
 * What the general store and the co-op sell (Andrew, 18 Dec): every kit, guide and piece of gear, for any of your
 * buildings. The buildings themselves (repairs, racks, the loft, the yard) are bought on the map. Gear for a building
 * you don't own yet stays off the shelf.
 */
export function storeItems(s: GameState): ShopItem[] {
  const have = roomsOwned(s);
  const list = ECON.shop.filter((i) => !i.soldAt && !needsUnownedBuilding(s, i) && (i.kind !== 'feed' || feedOnSale(s)) && !(i.hideUntilRequired && missingRequirement(s, i)) && !(i.hideWhenOwned && s.owned.includes(i.id))
    && !(i.afterGrowers && s.stats?.firstFantasticalHarvest === undefined)
    // An automation add-on only shows once you own both the gear and the space it fits it to
    && !(i.addOnFor && (!have.includes(i.addOnFor) || !s.owned.includes(i.requires ?? ''))));
  // The Pocket field guide leads the list until it's bought, then leaves the shop (Andrew, 20 Dec)
  return [...list.filter((i) => i.id === 'field_guide'), ...list.filter((i) => i.id !== 'field_guide')];
}

/** How many home-made bags open the store's kits (economy.json 'storeKitsAfterHomemade'). */
export function homemadeNeeded(): number {
  return ECON.storeKitsAfterHomemade ?? 0;
}

/** True while store kits are still locked because you haven't made enough bags of your own (Andrew, 20 Dec). */
export function storeKitsLocked(s: GameState): boolean {
  return s.homemadeStarted !== undefined && s.homemadeStarted < homemadeNeeded();
}

/** Why a kit can't be bought yet, or undefined: "Make 3 grow bags of your own first (1 of 3 made)." */
export function kitLock(s: GameState, item: ShopItem): string | undefined {
  if (item.kind !== 'kit' || !storeKitsLocked(s)) return undefined;
  const n = homemadeNeeded();
  return `Make ${n} grow bags of your own first (${s.homemadeStarted ?? 0} of ${n} made).`;
}

export function shopItem(id: string): ShopItem | undefined {
  return ECON.shop.find((i) => i.id === id);
}

/** Gear, guides and shelf spots can only be bought once; kits and spawn as many times as you like. */
export function alreadyOwned(s: GameState, item: ShopItem): boolean {
  return item.kind !== 'kit' && item.kind !== 'spawn' && item.kind !== 'feed' && (s.owned.includes(item.id) || Yard.itemUnderway(s, item.id));
}

/** The item you still need to own before you can buy this one (e.g. the second spot before the rack). */
export function missingRequirement(s: GameState, item: ShopItem): ShopItem | undefined {
  const need = [item.requires, ...(item.alsoRequires ?? [])].find((id) => id && !s.owned.includes(id));
  return need ? shopItem(need) : undefined;
}

/** "First you need: grow tent ($150)", or (for store gear that needs a shed repair) "First fix up the old shed (roof $150)". */
export function needText(need: ShopItem, item?: ShopItem, s?: GameState): string {
  if (s && Yard.itemUnderway(s, need.id)) return `The crew is still working on this: ${need.name.toLowerCase()}`;
  return need.soldAt === 'shed' && item?.soldAt !== 'shed' ? `First fix up the old shed (roof $${need.price})` : `First you need: ${need.name.toLowerCase()} ($${need.price})`;
}

const TOWN_OF_PLACE: Record<string, TownId> = { home: 'port_bellows', saltmere: 'saltmere', fernhollow: 'fernhollow', hollisbend: 'hollisbend', cinderridge: 'cinderridge' };

/**
 * Expansions need their town to have grown (19 Dec): returns the town's name, the level the item needs and the level it is
 * now, or undefined when there's no lock (or it's open). The town comes from the item's room; the cannery is in Port Bellows.
 */
export function townLevelLock(s: GameState, item: ShopItem): { town: string; need: number; have: number } | undefined {
  if (!item.townLevel) return undefined;
  const t = TOWN_OF_PLACE[room(item.room ?? 'shelf').town ?? 'home'] ?? 'port_bellows';
  const have = townLevel(s, t);
  return have >= item.townLevel ? undefined : { town: LEVELS.names[t], need: item.townLevel, have };
}

/** The line shown on a locked item: "Needs Saltmere town level 3 (you're level 2)." */
export function townLevelText(l: { town: string; need: number; have: number }): string {
  return `Needs ${l.town} town level ${l.need} (you're level ${l.have}).`;
}

/** True when an item is only for certified growers and you don't have the Hollis Bend certificate yet. */
export function needsCertificate(s: GameState, item: ShopItem): boolean {
  return !!item.requiresCertificate && !hollisbend(s).certified;
}

export const CERTIFICATE_LOCK = 'a food-safety certificate (book the inspection at the Hollis Bend county office)';

export function buy(s: GameState, id: string, where: 'store' | 'coop' = 'store', spot?: Yard.Spot): string {
  const item = shopItem(id);
  if (!item) return 'Not for sale.';
  if (!item.soldAt && where === 'store' && !isOpen('store', s)) return `The store is closed. It's open ${hoursText('store', s)}.`;
  if (alreadyOwned(s, item)) return `You already have the ${item.name.toLowerCase()}.`;
  const need = missingRequirement(s, item);
  if (need) return `${needText(need, item, s)}.`;
  const lock = townLevelLock(s, item);
  if (lock) return `Not yet: ${townLevelText(lock)} Selling there makes it grow.`;
  const kits = kitLock(s, item);
  if (kits) return `Not yet: ${kits} Straw comes from the farmer at the market, spawn from here, then Prep the next batch in Activities.`;
  if (needsCertificate(s, item)) return `Not yet: the ${item.name.toLowerCase()} is for certified growers. You need ${CERTIFICATE_LOCK}.`;
  const space = Yard.growLock(s, item);
  if (space) return space;
  if (s.money < item.price) return `You need $${item.price - s.money} more for the ${item.name.toLowerCase()}.`;
  if (item.buildDays) {
    // A crew builds it: you pay now, and it's yours on the morning they finish (Andrew, 30 Dec)
    if (!Yard.startWork(s, item, spot)) return Yard.W('noSpot');
    s.money -= item.price;
    const work = Yard.yard(s).work.find((w) => w.item === item.id)!;
    const said = `${item.name} ($${item.price}): the crew starts today. ${Yard.whenText(s, work)}`;
    log(s, said);
    return said;
  }
  s.money -= item.price;
  let msg: string;
  if (item.kind === 'kit') {
    const id = item.speciesId ?? 'pearl_oyster';
    s.kitStock[id] = (s.kitStock[id] ?? 0) + 1;
    msg = species(id).rooms
      ? `You buy a ${item.name.toLowerCase()} for $${item.price}. Start it on a rack in ${room(species(id).rooms![0]).place ?? 'its building'}.`
      : species(id).notRooms
      ? `You buy a ${item.name.toLowerCase()} for $${item.price}. It grows in any bag space except the log yard and the mine: the barn runs hottest.`
      : `You buy a ${item.name.toLowerCase()} for $${item.price}. Start it on the shelf back at the cabin.`;
  } else if (item.kind === 'spawn') {
    const id = item.speciesId ?? 'pearl_oyster';
    const sup = supplies(s);
    sup.spawn[id] = (sup.spawn[id] ?? 0) + 1;
    msg = `You buy a bag of ${item.name.toLowerCase()} for $${item.price} (${sup.spawn[id]} at home). Mix it with a straw bag to start a home-made bag: tap + on an empty spot.${sup.strawBags + sup.straw === 0 ? ' Straw comes from the farmer\'s hay cart at the Port Bellows market.' : ''}`;
  } else if (item.kind === 'feed') {
    addFeed(s, 1);
    msg = `You buy a scoop of pig feed for $${item.price} (${feedBin(s)} in your barn bin).`;
  } else if (item.kind === 'guide') {
    s.owned.push(item.id);
    const kit = ECON.shop.find((i) => i.kind === 'kit' && i.requires === item.id);
    msg = `You buy the ${item.name.toLowerCase()} for $${item.price} and read it cover to cover.${kit ? ` ${kit.soldAt ? 'Kits are sold right here' : `The store and the co-op now stock ${kit.name.toLowerCase()}s`} ($${kit.price}).` : ` ${item.description}`}`;
  } else if (item.kind === 'slot') {
    s.owned.push(item.id);
    const r = item.room ?? 'shelf';
    addSpots(s, r, item.addsSpots ?? 1);
    for (const more of item.alsoRooms ?? []) addSpots(s, more, item.addsSpots ?? 1);
    msg = item.soldAt
      ? `${item.name} ($${item.price}): done! ${item.description}`
      : r === 'shelf'
      ? `You buy a ${item.name.toLowerCase()} for $${item.price}. Now you can grow ${s.grows.length} kits at once!`
      : `You buy a ${item.name.toLowerCase()} for $${item.price}. ${item.description} Now you can grow ${s.grows.length} kits at once!`;
  } else {
    s.owned.push(item.id);
    msg = item.soldAt && item.soldAt !== 'tradingpost'
      ? `${item.name} ($${item.price}): done! ${item.description}`
      : `You buy the ${item.name.toLowerCase()} for $${item.price}. ${item.description}`;
    if (needsInstall(item)) {
      // It arrives in a box: it does nothing until you install it in its room (Andrew, 26 Dec)
      (s.boxed ??= []).push(item.id);
      msg = `You buy the ${item.name.toLowerCase()} for $${item.price}. It's in a box: go into ${installPlace(item.room ?? 'shelf')} to install it.`;
    }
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

/** Today's job on the board. The same job all day, so checking back can't reroll a better one. */
export function todaysJob(s: GameState): OddJob {
  const jobs = ECON.oddJobs.jobs;
  return jobs[(s.day * 7 + 3) % jobs.length];
}

/** A few hours of work in town for a little money: the safety net if you're ever broke.
 *  Called after the player finishes the job's mini-game. */
export function oddJob(s: GameState): { message: string; bedtime: boolean } {
  const j = ECON.oddJobs;
  if (oddJobsLeftToday(s) <= 0) return { message: 'No more jobs on the board today. Check back tomorrow.', bedtime: false };
  if (!oddJobHoursOk(s)) return { message: `It's too late in the day for a ${j.hours}-hour job.`, bedtime: false };
  s.oddJobsToday = s.oddJobDay === s.day ? (s.oddJobsToday ?? 0) + 1 : 1;
  s.oddJobDay = s.day;
  const pay = j.payMin + Math.floor(Math.random() * (j.payMax - j.payMin + 1));
  const bedtime = advanceClock(s, j.hours * 60);
  s.money += pay;
  const message = `Odd job (${j.hours} h): ${todaysJob(s).result} You earn $${pay}.`;
  log(s, message);
  return { message, bedtime };
}

// ---------- Choosing what to sell (Andrew, 16 Dec: pick how much of each mushroom, then Sell) ----------

/** One kind of mushroom you can sell: a species at one grade (extra-blue oysters count separately). */
export interface SellGroup {
  key: string;
  speciesId: string;
  grade: Grade;
  gradeText?: string; // e.g. "A, B" when a grocer crate pools several grades
  name: string;
  grams: number; // everything of this kind in the basket (orders only warn, they don't lock mushrooms)
  lots: BasketLot[];
  meltsIn?: number; // hours until the oldest of these melts into ink (shaggy manes)
}

// The wholesale grocer packs crates from every grade of a mushroom together (otherwise 1.5 kg of A and 1 kg of B never add up to a crate)
const groupKey = (l: BasketLot, m?: MarketId) => `${l.speciesId}:${m === 'hollisbend' ? '*' : l.grade}:${(l.priceFactor ?? 1) > 1}:${faded(l)}`;
/** Yesterday's pink oysters: worth far less, so they're never mixed in with today's. */
const faded = (l: BasketLot) => !!melts(l.speciesId)?.fades && (l.priceFactor ?? 1) < 1;

/** Counts what was sold on the day it was picked, for the lab's goals. */
function countFresh(s: GameState, m: MarketId, lots: BasketLot[]) {
  for (const l of lots) if (melts(l.speciesId)?.fades && fresh(s, l)) {
    recordFresh(s, l.speciesId, l.grams);
    if (m === 'saltmere' && eveningMarket(s)) harbour(s).evening = true;
  }
}

/** What you can sell right now, grouped by mushroom and grade. */
export function sellGroups(s: GameState, m?: MarketId, holdForOrders = false): SellGroup[] {
  const groups = new Map<string, SellGroup>();
  // By default everything in the basket can be sold, even mushrooms an order is waiting for (Andrew, 18 Dec:
  // the game warns you instead, see orderShortfalls). Wild finds go first, since orders only take grown ones.
  const lots = holdForOrders ? splitForOrder(s).sell : [...s.basket].sort((a, b) => Number(!!b.wild) - Number(!!a.wild));
  for (const lot of lots) {
    if (m !== 'cinderridge' && onlyBeaBuys(lot.speciesId)) continue;
    if (m === 'hollisbend' && lot.wild) continue; // the wholesale grocer only buys what you grew (food safety)
    const key = groupKey(lot, m);
    const extra = (lot.priceFactor ?? 1) > 1;
    const g = groups.get(key) ?? { key, speciesId: lot.speciesId, grade: lot.grade, name: speciesName(lot.speciesId) + (extra ? ' (extra blue)' : faded(lot) ? ' (faded)' : ''), grams: 0, lots: [] };
    g.grams += lot.grams;
    g.lots.push(lot);
    const left = hoursLeft(s, lot);
    if (left !== undefined) g.meltsIn = Math.min(g.meltsIn ?? left, left);
    if (lot.grade < g.grade) g.grade = lot.grade; // best grade shown first
    groups.set(key, g);
  }
  if (m === 'hollisbend') {
    for (const g of groups.values()) {
      g.lots.sort((a, b) => a.grade.localeCompare(b.grade)); // best grades go into the crates first
      g.gradeText = [...new Set(g.lots.map((l) => l.grade))].sort().join(', ');
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name) || a.grade.localeCompare(b.grade));
}

/** Takes sold lots out of a basket (lots in one group are interchangeable; wild finds go first). */
function removeSold(basket: BasketLot[], sold: BasketLot[], m: MarketId) {
  const order = [...basket].sort((a, b) => Number(!!b.wild) - Number(!!a.wild));
  for (const one of sold) {
    let left = one.grams;
    for (const lot of order) {
      if (left <= 0) break;
      if (groupKey(lot) !== groupKey(one) || (m === 'hollisbend' && lot.wild)) continue;
      const take = Math.min(left, lot.grams);
      lot.grams -= take;
      left -= take;
    }
  }
}

/**
 * Orders you would be short on if you sold the chosen amounts (only the ones this sale makes worse).
 * Selling is always allowed; the market screen uses this to warn first (Andrew, 18 Dec).
 */
export function orderShortfalls(s: GameState, m: MarketId, groups: SellGroup[], chosen: Record<string, number>): OrderShortfall[] {
  const sold = groups.flatMap((g) => takeFrom(g, chosen[g.key] ?? 0));
  if (!sold.length) return [];
  const before = splitForOrder(s).short;
  const left = s.basket.map((l) => ({ ...l }));
  removeSold(left, sold, m);
  const was = (a: OrderShortfall) => before.find((b) => b.from === a.from && b.speciesId === a.speciesId)?.missing ?? 0;
  return splitForOrder(s, left.filter((l) => l.grams > 0)).short.filter((a) => a.missing > was(a));
}

/** The basket lots that make up `grams` of a group. */
function takeFrom(group: SellGroup, grams: number): BasketLot[] {
  const out: BasketLot[] = [];
  let need = Math.min(grams, group.grams);
  for (const lot of group.lots) {
    if (need <= 0) break;
    const take = Math.min(need, lot.grams);
    out.push({ ...lot, grams: take });
    need -= take;
  }
  return out;
}

/** Today's price here for 100 g of a mushroom: at full price, and once this market has had plenty (the grocer never does). */
export function priceTag(s: GameState, m: MarketId, lot: BasketLot): { full: number; plenty: number } {
  const per100 = ECON.prices[lot.speciesId]?.perHundredGrams ?? findConfig(lot.speciesId)?.perHundredGrams ?? 0;
  const full = per100 * ECON.gradeMultiplier[lot.grade] * (lot.priceFactor ?? 1) * payFactor(s, m, lot);
  return { full, plenty: m === 'hollisbend' ? full : full * TOWNS.overflowFactor };
}
/** A price in dollars and cents, without the cents when there are none: "$11", "$9.90". */
export const priceText = (n: number): string => { const r = Math.round(n * 100) / 100; return `$${Number.isInteger(r) ? r : r.toFixed(2)}`; };

/** What a chosen amount of each group would fetch here today (after the market's demand). */
export function priceChoice(s: GameState, m: MarketId, groups: SellGroup[], chosen: Record<string, number>) {
  const lots = groups.flatMap((g) => takeFrom(g, chosen[g.key] ?? 0));
  const grams = lots.reduce((n, l) => n + l.grams, 0);
  return { grams, ...priceAtMarket(s, m, lots, lotValue) };
}

/** Sell the chosen grams of each group. */
export function sellChosen(s: GameState, m: MarketId, chosen: Record<string, number>): string {
  const h = marketHours(m, s);
  if (!isOpenAt(h, s.minutes)) return `The market is closed. It's open ${hoursOf(h)}.`;
  const stopped = buyerBanText(s, m);
  if (stopped) return stopped;
  const crate = m === 'hollisbend' ? TOWNS.hollisbend.grocer.crateGrams : 0;
  // The grocer only takes whole crates
  const want = (g: SellGroup) => (crate ? Math.floor((chosen[g.key] ?? 0) / crate) * crate : chosen[g.key] ?? 0);
  const lots = sellGroups(s, m).flatMap((g) => takeFrom(g, want(g)));
  const grams = lots.reduce((n, l) => n + l.grams, 0);
  if (grams <= 0) return 'Pick how much of each mushroom to sell first.';
  const { value, cheapGrams } = priceAtMarket(s, m, lots, lotValue, true);
  removeSold(s.basket, lots, m);
  s.basket = s.basket.filter((l) => l.grams > 0);
  const first = s.totalEarned === 0;
  s.money += value;
  s.totalEarned += value;
  recordSale(s, value);
  countFresh(s, m, lots);
  const chat = h.vendorLines[Math.floor(Math.random() * h.vendorLines.length)];
  const glut = cheapGrams > 0 ? ` This market already had plenty, so ${cheapGrams} g went for less.` : '';
  const msg = first
    ? `Your first sale! You sell ${grams} g of mushrooms for $${value}. The hobby just earned its first money.${glut} ${chat}`
    : `You sell ${grams} g of mushrooms for $${value}.${glut} ${chat}`;
  log(s, msg);
  const grew = addTownXp(s, m, value);
  const up = m === 'fernhollow' ? addStanding(s, value) : undefined;
  return [msg, grew, up, noteSale(s, m, lots)].filter(Boolean).join(' ');
}
