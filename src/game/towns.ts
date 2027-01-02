// Coast towns beyond Port Bellows, and how much each market will buy (its demand).
// All numbers live in src/data/towns.json.
import { lampClose } from './lamps';
import fantastic from '../data/fantastic.json';
import stallData from '../data/stall.json';
import townsData from '../data/towns.json';
import { ECON, clockText, growableSpecies, log, onMorning, room, roomOf, species, speciesLock } from './growLogic';
import { findConfig, speciesName } from './forage';
import { melts } from './melt';
import { TRUFFLES, isTruffle } from './truffles';
import { countsForOrder, dueDayFor, gramsReady, orderPay, orderText, weekday, wildNote } from './orders';
import { LEVELS, addTownXp, demandScale, grocerBonus, listWords, townLevel } from './townLevels';
import { celebrate, recordOrder, recordSale } from './stats';
import { extraDemand, marketClose, priceBoost } from './harbour';
import { coopDemandBonus, coopPriceBonus } from './coopRank';
import type { Audit, BasketLot, ContractOffer, GameState, Grade, GrocerContract, Licence, OrderConfig } from './types';

export type MarketId = 'port_bellows' | 'saltmere' | 'fernhollow' | 'hollisbend' | 'cinderridge';

interface Hours { openHour: number; closeHour: number }
interface TownsConfig {
  overflowFactor: number;
  surges?: { chancePerDay: number; priceFactor: number; bigChance?: number; bigFactor?: number; species: string[]; notice: string };
  wildDemand: { max: number; perDay: number }; // each market's limit for a wild kind that isn't in its 'demand' list
  demand: Record<MarketId, Record<string, { max: number; perDay: number; needs?: 'buyers' }>>; // needs buyers: nobody here wants it until the lab launches it
  saltmere: {
    market: Hours & { name: string; vendorLines: string[] };
    permit: { name: string; price: number };
    cafe: Hours & {
      name: string;
      owner: string;
      trial: { grams: number; minGrade: Grade; payFactor: number; ask: string; thanks: string };
      after: string[];
      weekly: Omit<OrderConfig, 'id' | 'from'> & { missed: string };
    };
  };
  fernhollow: {
    market: Hours & { name: string; vendorLines: string[] };
    letter: { selfIds: number; give: string; hint: string };
    membership: { name: string; price: number };
    owner: string;
    hello: string;
    after: string[];
  };
  hollisbend: {
    office: Hours & { name: string; inspector: string; hello: string; pass: string; fail: string };
    certificate: { name: string; price: number; retryDays: number };
    grocer: Hours & { name: string; owner: string; crateGrams: number; priceFactor: number; hello: string; wildNote: string; vendorLines: string[] };
    contract: {
      offerWeekday: string; dueWeekday: string; minDays: number; choices: number; fromTop: number; startCrates: number; stepCrates: number; maxCrates: number;
      payFactor: number; streakBonus: number; maxBonus: number;
      barn: { speciesId: string; payFactor: number; minDays: number; learnAsk: string; pickAsk: string }; // what he asks barn owners for, at a better price
      news: string; waiting: string; offerLine: string; pickTitle: string; pickAsk: string; picked: string; thanks: string; missed: string; none: string;
    };
    feedStore: Hours & { name: string; owner: string; hello: string };
  };
  cinderridge: {
    lodge: Hours & {
      name: string; owner: string; hello: string; vendorLines: string[]; after: string[]; banned: string; closedGate: string;
      gate: { kinds: number; wild: number; grams: number; minGrade: Grade; ask: string; needCertificate: string; needLicence: string; thanks: string; short: string; wildHint: string };
      truffle: { grams: number; kinds: number; minGrade: Grade; ask: string; short: string; thanks: string };
      stages: { name: string }[]; whiteOffer: string;
      market: { priceFactor: number; fullGrams: number; perDay: number; rareBonus: number };
    };
    tradingPost: Hours & { name: string; owner: string; hello: string };
    mine: { note: string; leaseNote: string; openTitle: string; openAbout: string; forSale: string };
    licence: {
      name: string; price: number; visitDays: number[]; retryDays: number; who: string; booked: string; rebooked: string; warn: string; pass: string;
      licensed: string; fail: string; needCertificate: string; waiting: string; retry: string;
    };
  };
  audits: {
    everyDays: number; warnDays: number; banDays: number;
    gus: AuditWords; bea: AuditWords;
    deepClean: { perRackWithCleaner: number; perRack: number; thanks: string; booked: string; short: string; none: string; done: string };
  };
}
interface AuditWords { who: string; place: string; warn: string; pass: string; fail: string; banned: string; short: string }

export const TOWNS = townsData as unknown as TownsConfig;
export const SALT = TOWNS.saltmere;
export const FERN = TOWNS.fernhollow;
export const HOLLIS = TOWNS.hollisbend;
export const RIDGE = TOWNS.cinderridge;
export const AUDITS = TOWNS.audits;

// ---------- Opening hours ----------

export function marketHours(m: MarketId, s: GameState): Hours & { name: string; vendorLines: string[] } {
  // Saltmere's market stays open into the evening once the harbour lights are on
  return m === 'saltmere' ? { ...SALT.market, closeHour: marketClose(s, SALT.market.closeHour) } : m === 'fernhollow' ? FERN.market : m === 'hollisbend' ? HOLLIS.grocer : m === 'cinderridge' ? RIDGE.lodge : { ...ECON.market, closeHour: lampClose(s, 'market', ECON.market.closeHour) };
}

export function isOpenAt(h: Hours, minutes: number) {
  return minutes >= h.openHour * 60 && minutes < h.closeHour * 60;
}

export function hoursOf(h: Hours) {
  return `${clockText(h.openHour * 60)} to ${clockText(h.closeHour * 60)}`;
}

// ---------- Demand ----------

/** Grams of a mushroom this market still buys at full price today. Undefined = no limit. */
export function demandLeft(s: GameState, m: MarketId, speciesId: string): number | undefined {
  const usual = usualDemandLeft(s, m, speciesId);
  return usual === undefined ? undefined : usual + signDemand(s, m, speciesId);
}

/** The extra full-price grams today's stall sign brings to Port Bellows (the visiting stall, src/data/stall.json). */
function signDemand(s: GameState, m: MarketId, speciesId: string): number {
  if (m !== 'port_bellows' || s.stall?.day !== s.day || !s.stall.sign) return 0;
  const extra = stallData.stalls.find((v) => v.id === 'sign')?.extraDemand ?? 0;
  const max = (TOWNS.demand[m]?.[speciesId]?.max ?? 0) * demandScale(s, m);
  return Math.max(0, Math.round(max * extra) - (s.stall.signSold?.[speciesId] ?? 0));
}

/** A lab mushroom this market hasn't heard of yet (the lab's 'find buyers' step fixes that). */
const unknownHere = (s: GameState, base: { needs?: 'buyers' }, id: string) => base.needs === 'buyers' && !s.lab?.[id]?.buyers;

function usualDemandLeft(s: GameState, m: MarketId, speciesId: string): number | undefined {
  // The lodge takes the same small amount of every kind at its luxury price
  const base = m === 'cinderridge' ? { max: RIDGE.lodge.market.fullGrams, perDay: RIDGE.lodge.market.perDay } : TOWNS.demand[m]?.[speciesId] ?? (m !== 'hollisbend' && findConfig(speciesId)?.kind === 'edible' ? TOWNS.wildDemand : undefined);
  if (!base) return undefined;
  if (unknownHere(s, base, speciesId)) return 0;
  // A bigger town (town level) takes more at full price
  // Co-op rank (Q-67): Otis takes more from members in good standing
  const k = m === 'saltmere' ? demandScale(s, m) * (1 + extraDemand(s)) : demandScale(s, m) + (m === 'fernhollow' ? coopDemandBonus(s) : 0);
  const cfg = { max: Math.round(base.max * k), perDay: Math.round(base.perDay * k) };
  const d = s.demand?.[m];
  if (!d || d.left[speciesId] === undefined) return cfg.max;
  return Math.min(cfg.max, d.left[speciesId] + cfg.perDay * Math.max(0, s.day - d.day));
}

/** Records a sale, so the market wants that much less until it recovers. */
function useDemand(s: GameState, m: MarketId, speciesId: string, grams: number) {
  s.demand ??= {};
  // Bring every species up to today first, so the recovery isn't counted twice
  const left: Record<string, number> = {};
  const ids = new Set([...Object.keys(TOWNS.demand[m] ?? {}), ...Object.keys(s.demand[m]?.left ?? {}), speciesId]); // (the lodge and wild finds have no fixed list: each kind is remembered once sold)
  for (const id of ids) left[id] = usualDemandLeft(s, m, id) ?? 0;
  // The stall sign's extra customers buy first, so they don't use up the market's usual appetite
  const extra = Math.min(grams, signDemand(s, m, speciesId));
  if (extra > 0) (s.stall!.signSold ??= {})[speciesId] = (s.stall!.signSold?.[speciesId] ?? 0) + extra;
  left[speciesId] = Math.max(0, (left[speciesId] ?? 0) - (grams - extra));
  s.demand[m] = { day: s.day, left };
}

// ---------- Demand spikes ----------

const TOWN_NAMES: Record<MarketId, string> = { port_bellows: 'Port Bellows', saltmere: 'Saltmere', fernhollow: 'Fernhollow', hollisbend: 'Hollis Bend', cinderridge: 'Cinder Ridge' };

/**
 * Each morning, maybe one market wants one mushroom more than usual, for that day only.
 * Returns the morning-news line, if there is one.
 */
export function rollSurge(s: GameState): string[] {
  const cfg = TOWNS.surges;
  if (!cfg || s.surge?.day === s.day) return [];
  s.surge = undefined;
  const markets: MarketId[] = ['port_bellows'];
  if (saltmere(s).permit) markets.push('saltmere');
  if (fernhollow(s).member) markets.push('fernhollow');
  const kinds = cfg.species.filter((id) => ECON.prices[id] && !speciesLock(s, id));
  if (!kinds.length || Math.random() >= cfg.chancePerDay) return [];
  const market = markets[Math.floor(Math.random() * markets.length)];
  const speciesId = kinds[Math.floor(Math.random() * kinds.length)];
  // Now and then it's a big day
  const factor = cfg.bigFactor && Math.random() < (cfg.bigChance ?? 0) ? cfg.bigFactor : cfg.priceFactor;
  s.surge = { day: s.day, market, speciesId, factor };
  const line = cfg.notice
    .replace('{mushroom}', speciesName(speciesId))
    .replace('{town}', TOWN_NAMES[market])
    .replace('{factor}', String(factor));
  log(s, line);
  return [line];
}

/** Price multiplier for a mushroom at a market today (1 unless there's a demand spike). */
export function surgeFactor(s: GameState, m: MarketId, speciesId: string): number {
  const u = s.surge;
  return u && u.day === s.day && u.market === m && u.speciesId === speciesId ? u.factor : 1;
}

// ---------- Catch-up price (Andrew, 21 Dec, Q-79: towns grow alongside each other) ----------

/** What a market pays on top because its town is behind the biggest one you sell in (0.1 = 10% more). */
export function catchUpBonus(s: GameState, m: MarketId): number {
  const cfg = LEVELS.catchUp;
  const selling = cfg.towns.filter((t) => t === 'port_bellows' || (t === 'saltmere' ? saltmere(s).permit : fernhollow(s).member));
  if (!selling.includes(m)) return 0;
  const behind = Math.max(...selling.map((t) => townLevel(s, t))) - townLevel(s, m);
  return Math.min(cfg.max, behind * cfg.perLevel);
}

/** Morning: one line when a town has newly fallen behind (or further behind), so you hear about the better price. */
function catchUpNews(s: GameState): string[] {
  const cfg = LEVELS.catchUp;
  const before = s.catchUpSeen ?? {};
  const now: Record<string, number> = {};
  for (const t of cfg.towns) now[t] = catchUpBonus(s, t);
  s.catchUpSeen = now;
  const fresh = cfg.towns.filter((t) => now[t] > (before[t] ?? 0));
  return fresh.map((t) => cfg.news.replace('{town}', LEVELS.names[t]).replace('{percent}', String(Math.round(now[t] * 100))));
}
onMorning(catchUpNews);

export function kg(grams: number) {
  return grams >= 1000 ? `${(grams / 1000).toFixed(1)} kg` : `${Math.round(grams)} g`;
}

/** The same to the nearest 10 g, for limits you sell right up to: "1.35 kg". */
export const kgFine = (grams: number): string => (grams >= 1000 ? `${Number((grams / 1000).toFixed(2))} kg` : `${Math.round(grams)} g`);

/** One line: how much of each grown mushroom this market takes at full price today. */
export function demandLine(s: GameState, m: MarketId): string {
  const parts = Object.keys(TOWNS.demand[m] ?? {})
    .filter((id) => ECON.prices[id] && !unknownHere(s, TOWNS.demand[m][id], id) && !(melts(id)?.fades && speciesLock(s, id))) // (lab crops stay a surprise)
    .map((id) => `${speciesName(id).toLowerCase()} ${kg(demandLeft(s, m, id) ?? 0)}`);
  return `Full price today for up to: ${parts.join(', ')}. Past that, ${Math.round(TOWNS.overflowFactor * 100)}% of the price. Wants grow back each morning.`;
}

/** Everything that lifts or lowers a mushroom's price at this market right now, before any "had plenty" cut. */
export function payFactor(s: GameState, m: MarketId, lot: BasketLot, shelf = false): number {
  if (m === 'hollisbend') return grocerFactor(s);
  let k = shelf ? 1 : surgeFactor(s, m, lot.speciesId);
  if (m === 'cinderridge') k *= lodgeFactor(lot) * guestFactor(s); // (guest: one of Mother Mossy's fortunes, a famous guest at the lodge)
  if (m === 'saltmere') k *= priceBoost(s, lot);
  // Co-op rank (Q-67): ranked members get a little more for everything sold at the co-op
  if (m === 'fernhollow') k *= 1 + coopPriceBonus(s);
  // Catch-up price: a town that's behind pays a little more until it has caught up
  return k * (1 + catchUpBonus(s, m));
}

/**
 * What a batch of mushrooms fetches at this market, using up its demand as it goes.
 * With `commit` the sale is recorded; without, it's just a price check.
 */
export function priceAtMarket(s: GameState, m: MarketId, lots: BasketLot[], value: (l: BasketLot) => number, commit = false, shelf = false) {
  // 'shelf': sold on a shop's shelf by your driver, so today's demand spikes don't count (selling by hand only)
  // The wholesale grocer: no daily limit and no demand spikes, every crate pays a flat share of the price
  if (m === 'hollisbend') {
    return { value: Math.round(lots.reduce((n, l) => n + value(l), 0) * grocerFactor(s)), cheapGrams: 0 };
  }
  const left = new Map<string, number>();
  let total = 0, cheapGrams = 0;
  // Best grades go first, so the full-price share goes to the best mushrooms
  for (const lot of [...lots].sort((a, b) => a.grade.localeCompare(b.grade))) {
    if (!left.has(lot.speciesId)) left.set(lot.speciesId, demandLeft(s, m, lot.speciesId) ?? Infinity);
    const room = left.get(lot.speciesId)!;
    const full = Math.min(room, lot.grams);
    left.set(lot.speciesId, room - full);
    const perGram = lot.grams ? (value(lot) / lot.grams) * payFactor(s, m, lot, shelf) : 0;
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
  return s.basket.filter((l) => !l.wild && ECON.prices[l.speciesId] && l.grade <= t.minGrade);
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
  recordOrder(s);
  log(s, `You filled Tess's trial order in Saltmere for $${money}. She'll vouch for you at the market.`);
  const grew = addTownXp(s, 'saltmere', money);
  return `${t.thanks} (+$${money})${grew ? ' ' + grew : ''}`;
}

export function buyPermit(s: GameState): string {
  const p = SALT.permit;
  const town = saltmere(s);
  if (town.permit) return 'You already have a stall here.';
  if (!town.trial) return 'The harbour master shakes his head. "Somebody local needs to vouch for you first. Try Tess at the café."';
  const hours = marketHours('saltmere', s);
  if (!isOpenAt(hours, s.minutes)) return `The market office is closed. It's open ${hoursOf(hours)}.`;
  if (s.money < p.price) return `You need $${p.price - s.money} more for the permit.`;
  s.money -= p.price;
  town.permit = true;
  const msg = `You pay $${p.price} for a ${p.name.toLowerCase()}. The harbour master hands you a little painted sign for your stall. You can sell in Saltmere now!`;
  log(s, msg);
  return msg;
}

// ---------- Tess's weekly chestnut order (once you can grow chestnuts) ----------

/** Tess's weekly order as an order config, so it works with the order helpers. */
export function weeklyConfig(): OrderConfig {
  return { ...SALT.cafe.weekly, id: 'tess_weekly', from: SALT.cafe.owner };
}

/** The weekly order, if Tess has one open (she starts once you own the chestnut notes). */
export function weeklyOrder(s: GameState): { cfg: OrderConfig; dueDay: number } | undefined {
  const t = s.towns?.saltmere;
  const cfg = weeklyConfig();
  if (!t?.weeklyDue || (cfg.requires && !s.owned.includes(cfg.requires))) return undefined;
  return { cfg, dueDay: t.weeklyDue };
}

/**
 * Visiting the café: starts the weekly order if it's time, or notes a missed one.
 * Returns what Tess says, if anything new.
 */
export function cafeCheck(s: GameState): string | undefined {
  const cfg = weeklyConfig();
  if (cfg.requires && !s.owned.includes(cfg.requires)) return undefined;
  const t = saltmere(s);
  let said = '';
  if (t.weeklyDue && s.day > t.weeklyDue) {
    said = SALT.cafe.weekly.missed + ' ';
    t.weeklyDue = undefined;
  }
  if (!t.weeklyDue) {
    t.weeklyDue = dueDayFor(s.day, cfg);
    said += cfg.ask;
  }
  return said || undefined;
}

export function weeklyText(s: GameState): string {
  const w = weeklyOrder(s);
  if (!w) return '';
  return `📋 Tess's weekly order: ${orderText(s, w.cfg, w.dueDay)}.\nYou have ${gramsReady(s, w.cfg)} g that counts.`;
}

/** Hand in Tess's weekly chestnuts. Takes the best grades first. */
export function deliverWeekly(s: GameState): string {
  const w = weeklyOrder(s);
  if (!w) return 'Tess has no order open right now.';
  const { cfg } = w;
  const have = gramsReady(s, cfg);
  if (have < cfg.grams) return `You need ${cfg.grams} g you grew. You have ${have} g that counts.${wildNote(s, cfg.speciesId)}`;
  let need = cfg.grams;
  for (const lot of [...s.basket].sort((a, b) => a.grade.localeCompare(b.grade))) {
    if (need <= 0) break;
    if (!countsForOrder(lot, cfg)) continue;
    const take = Math.min(need, lot.grams);
    lot.grams -= take;
    need -= take;
  }
  s.basket = s.basket.filter((l) => l.grams > 0);
  const pay = orderPay(cfg);
  s.money += pay;
  s.totalEarned += pay;
  const t = saltmere(s);
  t.weeklyDue = undefined;
  t.weeklyDone = (t.weeklyDone ?? 0) + 1;
  recordOrder(s);
  log(s, `You delivered Tess's weekly chestnuts for $${pay}.`);
  const grew = addTownXp(s, 'saltmere', pay);
  return `${cfg.thanks} (+$${pay})${grew ? ' ' + grew : ''}`;
}

// ---------- Fernhollow: Wren's letter and the river co-op ----------

export function fernhollow(s: GameState) {
  s.towns ??= {};
  return (s.towns.fernhollow ??= {});
}

/** How many different wild mushrooms Wren has confirmed for you (the journal's wild pages). */
export function speciesFound(s: GameState): number {
  return Object.values(s.found ?? {}).filter((n) => n > 0).length;
}

/** Different wild mushrooms you've identified yourself with the field guide (what Wren's letter asks for, Andrew 20 Dec). */
export function selfIdCount(s: GameState): number {
  return s.selfIds?.length ?? 0;
}

/**
 * At Wren's cottage: once your journal has enough wild species, she writes you a letter for Otis.
 * Returns what she says when she hands it over, if she does it now.
 */
export function maybeGiveLetter(s: GameState): string | undefined {
  const t = fernhollow(s);
  if (t.letter || selfIdCount(s) < FERN.letter.selfIds) return undefined;
  t.letter = true;
  log(s, "Wren wrote you a letter of introduction for Otis at the Fernhollow river co-op.");
  return FERN.letter.give;
}

/** The letter's progress line ("You have 3 of 5"). */
export function letterHint(s: GameState): string {
  return FERN.letter.hint.replace('{need}', String(FERN.letter.selfIds)).replace('{have}', String(selfIdCount(s)));
}

/** Join the co-op: needs Wren's letter and the membership share. */
export function joinCoop(s: GameState): string {
  const p = FERN.membership;
  const t = fernhollow(s);
  if (t.member) return "You're already a member.";
  if (!t.letter) return `${FERN.owner} shakes his head. "Members only, and I only take folks somebody vouches for. Wren in Port Bellows knows every forager on this coast."`;
  if (!isOpenAt(FERN.market, s.minutes)) return `The co-op is closed. It's open ${hoursOf(FERN.market)}.`;
  if (s.money < p.price) return `You need $${p.price - s.money} more for the membership share.`;
  s.money -= p.price;
  t.member = true;
  const msg = `You pay $${p.price} for a ${p.name}. ${FERN.owner} reads Wren's letter twice, smiles, and writes your name in a big green ledger. You can sell at the co-op now!`;
  log(s, msg);
  return msg;
}

// ---------- Hollis Bend: the food-safety inspection and the wholesale grocer ----------

export function hollisbend(s: GameState) {
  s.towns ??= {};
  return (s.towns.hollisbend ??= {});
}

/** The two steps to selling at the Hollis Bend grocer, as a checklist. */
export function inspectionSteps(s: GameState): string {
  const t = hollisbend(s);
  const tick = (done?: boolean) => (done ? '✔' : '☐');
  const booked = t.booked !== undefined && !t.certified ? `\n      Inspector Maple is coming on day ${t.booked}. Keep every grow space free of mold until then.` : '';
  return `${tick(t.certified || t.booked !== undefined)} 1. Book the inspection at the county office: $${HOLLIS.certificate.price}, once.\n`
    + `${tick(t.certified)} 2. Pass it: no mold in any of your grow spaces on the morning she visits.${booked}`;
}

/** Pay once to book the inspector. She comes the next morning. */
export function bookInspection(s: GameState): string {
  const t = hollisbend(s);
  const o = HOLLIS.office, c = HOLLIS.certificate;
  if (t.certified) return "You're already certified.";
  if (t.booked !== undefined) return `${o.inspector} is already booked for day ${t.booked}.`;
  if (!isOpenAt(o, s.minutes)) return `The office is closed. It's open ${hoursOf(o)}.`;
  if (s.money < c.price) return `You need $${c.price - s.money} more for the inspection.`;
  s.money -= c.price;
  t.booked = s.day + 1;
  const msg = `You pay $${c.price} for the ${c.name} inspection. ${o.inspector} will come by first thing tomorrow morning and look at every place you grow.`;
  log(s, msg);
  return msg;
}

/** Morning: if the inspector is due, she passes you (no mold anywhere) or books herself again for free. */
export function inspectionMorning(s: GameState): string[] {
  const t = s.towns?.hollisbend;
  if (!t || t.certified || t.booked === undefined || s.day < t.booked) return [];
  const o = HOLLIS.office;
  const moldy = s.grows.map((g, i) => (g?.contamination ? i : -1)).filter((i) => i >= 0);
  if (!moldy.length) {
    t.certified = true;
    t.booked = undefined;
    t.audit ??= { next: s.day + AUDITS.everyDays }; // Gus's 30-day audit clock starts with the certificate
    log(s, o.pass);
    return [o.pass, ...offerContract(s)]; // Gus's first contract comes with the certificate
  }
  const names = [...new Set(moldy.map((i) => room(roomOf(s, i)).name))];
  const where = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  t.booked = s.day + HOLLIS.certificate.retryDays;
  const line = o.fail.replace('{room}', where).replace('{day}', String(t.booked));
  log(s, line);
  return [line];
}

/** The grocer's share of the normal price: 70%, plus a little per town level. */
export function grocerFactor(s: GameState): number {
  return HOLLIS.grocer.priceFactor + grocerBonus(s);
}

// ---------- Hollis Bend: Gus's weekly contracts (build brief step 4) ----------

const CONTRACT = () => HOLLIS.contract;

/** The open contract, if Gus has one waiting. */
export function contract(s: GameState): GrocerContract | undefined {
  return s.towns?.hollisbend?.contract;
}

/** Contracts delivered on time in a row. */
export function contractStreak(s: GameState): number {
  return s.towns?.hollisbend?.contractStreak ?? 0;
}

/**
 * Gus's contracts delivered on time, in all (never reset). It opens the Cinder Ridge road (Andrew, 20 Dec).
 * Saves from before this counter start from the streak they already have.
 */
export function contractsDone(s: GameState): number {
  const t = s.towns?.hollisbend;
  return t?.contractsDone ?? t?.contractStreak ?? 0;
}

/** The bonus share for the next contract delivered (0.2 = +20%). */
export function contractBonus(s: GameState): number {
  const c = CONTRACT();
  return Math.min(c.maxBonus, c.streakBonus * contractStreak(s));
}

/** The contract as an order, so the basket keeps its mushrooms back and the order helpers work with it. */
export function contractOrder(s: GameState): { from: string; speciesId: string; grams: number; minGrade: Grade } | undefined {
  const k = contract(s);
  return k ? { from: HOLLIS.grocer.owner, speciesId: k.speciesId, grams: k.crates * HOLLIS.grocer.crateGrams, minGrade: 'C' } : undefined;
}

/** What a mushroom lot is worth at the full price (its grade and any extra-blue bonus count). */
function fullValue(l: BasketLot): number {
  return (l.grams / 100) * (ECON.prices[l.speciesId]?.perHundredGrams ?? 0) * ECON.gradeMultiplier[l.grade] * (l.priceFactor ?? 1);
}

/** The basket lots that would go into the contract, best grades first. */
function contractLots(s: GameState): { lot: BasketLot; take: number }[] {
  const o = contractOrder(s);
  if (!o) return [];
  let need = o.grams;
  const out: { lot: BasketLot; take: number }[] = [];
  for (const lot of s.basket.filter((l) => countsForOrder(l, o)).sort((a, b) => a.grade.localeCompare(b.grade))) {
    if (need <= 0) break;
    const take = Math.min(need, lot.grams);
    out.push({ lot, take });
    need -= take;
  }
  return out;
}

export function contractGramsReady(s: GameState): number {
  const o = contractOrder(s);
  return o ? Math.min(o.grams, s.basket.filter((l) => countsForOrder(l, o)).reduce((n, l) => n + l.grams, 0)) : 0;
}

/** What delivering the contract would pay with the basket as it is (full price plus the streak bonus). */
export function contractPay(s: GameState): number {
  const base = contractLots(s).reduce((n, { lot, take }) => n + fullValue({ ...lot, grams: take }), 0);
  return Math.round(base * contractRate(contract(s)?.speciesId) * (1 + contractBonus(s)));
}

/** How many times the full price Gus pays in a contract: more for what only the barn grows (30 Dec). */
export const contractRate = (speciesId?: string): number => (speciesId === CONTRACT().barn.speciesId ? CONTRACT().barn.payFactor : CONTRACT().payFactor);
const timesWord = (n: number) => (n === 2 ? 'double' : n === 3 ? 'triple' : `${n} times`);
/** "full price", or "double price" for barn mushrooms. */
export const contractPriceText = (speciesId: string): string => (contractRate(speciesId) === 1 ? 'full price' : `${timesWord(contractRate(speciesId))} price`);

/** You own the barn and know how to grow what Gus wants from it. */
const barnReady = (s: GameState): boolean => s.owned.includes('barn_buy') && !speciesLock(s, CONTRACT().barn.speciesId);

/** "3 crates of cremini by Saturday (day 12)" */
export function contractText(s: GameState): string {
  const k = contract(s);
  if (!k) return '';
  const left = k.dueDay - s.day;
  const when = left === 0 ? 'today' : left === 1 ? 'tomorrow' : `${weekday(k.dueDay)} (day ${k.dueDay})`;
  const bonus = contractBonus(s);
  return `${k.crates} crate${k.crates === 1 ? '' : 's'} of ${species(k.speciesId).name.toLowerCase()} by ${when}, ${contractPriceText(k.speciesId)}${bonus ? ` +${Math.round(bonus * 100)}% streak bonus` : ''}`;
}

/** The mushrooms Gus chooses from: the kinds you grow the most of (on your racks or in the basket), most first. */
function contractKinds(s: GameState): string[] {
  const sold = growableSpecies().filter((id) => ECON.prices[id] && ECON.shop.some((i) => i.kind === 'kit' && i.speciesId === id) && !speciesLock(s, id) && !species(id).rooms?.includes('mine') && id !== CONTRACT().barn.speciesId && !melts(id)?.fades);
  const grams = (id: string) => s.grows.reduce((n, g) => n + (g?.speciesId === id && g.stage !== 'spent' && g.stage !== 'lost' ? species(id).baseYieldGrams : 0), 0)
    + s.basket.reduce((n, l) => n + (l.speciesId === id && !l.wild ? l.grams : 0), 0);
  const have = new Map(sold.map((id) => [id, grams(id)]));
  const growing = sold.filter((id) => have.get(id)! > 0).sort((x, y) => have.get(y)! - have.get(x)!);
  // Growing fewer kinds than he offers? Fill up with ones you know and could plant anywhere
  const others = sold.filter((id) => !have.get(id) && !species(id).rooms);
  return [...growing.slice(0, CONTRACT().fromTop), ...others].slice(0, Math.max(CONTRACT().choices, Math.min(growing.length, CONTRACT().fromTop)));
}

/** Gus's offer, waiting for you to pick a mushroom. */
export function contractOffer(s: GameState): ContractOffer | undefined {
  return contract(s) ? undefined : s.towns?.hollisbend?.contractOffer;
}

const orWords = (ids: string[]) => ids.map((id) => species(id).name.toLowerCase()).join(' or ');

/** Gus puts a new offer on the table. Returns the news line. */
function offerContract(s: GameState): string[] {
  const t = hollisbend(s);
  const c = CONTRACT();
  const pool = contractKinds(s);
  const barn = barnReady(s);
  while (pool.length > c.choices - (barn ? 1 : 0)) pool.splice(Math.floor(Math.random() * pool.length), 1);
  if (barn) pool.push(c.barn.speciesId); // barn owners can always choose what the barn grows
  if (!pool.length) return [];
  t.contractOffer = { speciesIds: pool, crates: Math.min(c.maxCrates, c.startCrates + c.stepCrates * (t.contractStreak ?? 0)) };
  t.contractOffered = true;
  const line = c.news.replace('{crates}', String(t.contractOffer.crates)).replace('{mushrooms}', orWords(pool));
  log(s, line);
  return [line];
}

/** The day a contract picked today would be due: the first Saturday with enough days to grow it (barn trays take longer). */
export function contractDueDay(s: GameState, speciesId?: string): number {
  const c = CONTRACT();
  let due = s.day + (speciesId === c.barn.speciesId ? c.barn.minDays : c.minDays);
  while (weekday(due) !== c.dueWeekday) due++;
  return due;
}

const dueText = (day: number) => `${weekday(day)}, day ${day}`;

/** What the grocer screen says while an offer waits, and what Gus says on the picking screen. */
export function offerText(s: GameState, which: 'offerLine' | 'pickAsk'): string {
  const o = contractOffer(s);
  if (!o) return '';
  const b = CONTRACT().barn;
  const text = which === 'pickAsk' && s.owned.includes('barn_buy') ? (o.speciesIds.includes(b.speciesId) ? b.pickAsk : b.learnAsk) : CONTRACT()[which];
  return text.replace('{crates}', String(o.crates)).replace('{mushrooms}', orWords(o.speciesIds)).replace('{mushroom}', species(b.speciesId).name.toLowerCase()).replace('{times}', timesWord(b.payFactor));
}

/** Take Gus's offer for one of its mushrooms. The clock starts today. */
export function pickContract(s: GameState, speciesId: string): string {
  const o = contractOffer(s);
  if (!o?.speciesIds.includes(speciesId)) return CONTRACT().none;
  if (banDay(s, 'gus') !== undefined) return AUDITS.gus.banned.replace('{day}', String(banDay(s, 'gus')));
  const t = hollisbend(s);
  t.contract = { speciesId, crates: o.crates, dueDay: contractDueDay(s, speciesId) };
  t.contractOffer = undefined;
  const line = CONTRACT().picked.replace('{crates}', String(o.crates)).replace('{mushroom}', species(speciesId).name.toLowerCase()).replace('{due}', dueText(t.contract.dueDay));
  log(s, line);
  return line;
}

/** What helps you choose: what you have, what's growing, how long a new pack takes, and roughly what it pays. */
export function contractChoice(s: GameState, speciesId: string): { have: number; growing: number; days: number; need: number; pay: number; due: string } {
  const sp = species(speciesId);
  const need = (contractOffer(s)?.crates ?? 0) * HOLLIS.grocer.crateGrams;
  return {
    have: s.basket.reduce((n, l) => n + (l.speciesId === speciesId && !l.wild ? l.grams : 0), 0),
    growing: s.grows.filter((g) => g?.speciesId === speciesId && g.stage !== 'spent' && g.stage !== 'lost').length,
    days: sp.colonizeDays + sp.pinDays + sp.fruitDays,
    need,
    pay: Math.round((need / 100) * (ECON.prices[speciesId]?.perHundredGrams ?? 0) * ECON.gradeMultiplier.A * contractRate(speciesId) * (1 + contractBonus(s))),
    due: dueText(contractDueDay(s, speciesId)),
  };
}

/** Each morning: a contract past its day is missed (streak back to zero, no cost); on Mondays Gus makes a new offer. */
function contractMorning(s: GameState): string[] {
  const t = s.towns?.hollisbend;
  if (!t?.certified) return [];
  // While Gus has stopped buying after a failed audit, no contract is offered or due, and the week doesn't count as missed
  if (banDay(s, 'gus') !== undefined) return [];
  const c = CONTRACT();
  const lines: string[] = [];
  if (t.contract && s.day > t.contract.dueDay) {
    t.contract = undefined;
    t.contractStreak = 0;
    log(s, c.missed);
    lines.push(c.missed);
  }
  // The barn was finished while an offer waited: it's one of the choices from this morning
  const waiting = t.contractOffer?.speciesIds;
  if (waiting && barnReady(s) && !waiting.includes(c.barn.speciesId)) waiting.splice(c.choices - 1, waiting.length, c.barn.speciesId);
  // The first morning you can grow cremini in the barn, Gus comes to you: no waiting for Monday
  const barnNews = barnReady(s) && !t.barnAsked;
  if (barnNews && !t.contract) t.barnAsked = true;
  // Certified before Gus made offers, and never had a contract? Then the first one comes right away
  const first = !t.contractOffered && !contractsDone(s);
  if (!t.contract && !t.contractOffer && (first || barnNews || weekday(s.day) === c.offerWeekday)) lines.push(...offerContract(s));
  return lines;
}
onMorning(licenceMorning, 'last');
onMorning(auditMorning, 'last'); // after your cleaners' shift, and before the contracts, so a failed audit clears the day's offer
onMorning(contractMorning, 'last');

/** Deliver Gus's contract at the grocer. */
export function deliverContract(s: GameState): string {
  const k = contract(s);
  const c = CONTRACT();
  if (!k) return c.none;
  if (banDay(s, 'gus') !== undefined) return AUDITS.gus.banned.replace('{day}', String(banDay(s, 'gus')));
  if (!isOpenAt(HOLLIS.grocer, s.minutes)) return `The grocer is closed. It's open ${hoursOf(HOLLIS.grocer)}.`;
  const o = contractOrder(s)!;
  const have = contractGramsReady(s);
  if (have < o.grams) return `You need ${kg(o.grams - have)} more ${species(k.speciesId).name.toLowerCase()} you grew for the contract.${wildNote(s, k.speciesId)}`;
  const pay = contractPay(s);
  for (const { lot, take } of contractLots(s)) lot.grams -= take;
  s.basket = s.basket.filter((l) => l.grams > 0);
  const t = hollisbend(s);
  t.contract = undefined;
  t.contractsDone = contractsDone(s) + 1;
  t.contractStreak = (t.contractStreak ?? 0) + 1;
  s.money += pay;
  s.totalEarned += pay;
  recordOrder(s);
  recordSale(s, pay);
  log(s, `You delivered Gus's contract (${k.crates} crates of ${species(k.speciesId).name.toLowerCase()}) for $${pay}. Contracts in a row: ${t.contractStreak}.`);
  if (t.contractStreak > 1) celebrate(s, `Contract streak: ${t.contractStreak} in a row!`);
  const grew = addTownXp(s, 'hollisbend', pay);
  return `${c.thanks} (+$${pay}) That's ${t.contractStreak} in a row.${grew ? ' ' + grew : ''}`;
}


// ---------- Cinder Ridge: Bea's lodge, the supplier gate and the luxury market (Q-72, Andrew 20 Dec) ----------

export function cinderridge(s: GameState) {
  s.towns ??= {};
  return (s.towns.cinderridge ??= {});
}

/** Has Bea taken you on as a supplier? */
export function lodgeSupplier(s: GameState): boolean {
  return !!s.towns?.cinderridge?.supplier;
}

const gradeOk = (l: BasketLot) => l.grade <= RIDGE.lodge.gate.minGrade; // 'A' < 'B' < 'C'
const isRareLot = (l: BasketLot) => !!l.wild || ['rare', 'special'].includes(findConfig(l.speciesId)?.rarity ?? '');

/** White truffles and the made-up mushrooms sell at the lodge and nowhere else. */
export const onlyBeaBuys = (speciesId: string): boolean => TRUFFLES.beaOnly.includes(speciesId) || findConfig(speciesId)?.kind === 'fantastical';

/** Bea pays more while a famous guest is in town (one of Mother Mossy's fortunes, src/data/fantastic.json). */
const guestFactor = (s: GameState): number => ((s.cave?.guestUntil ?? 0) >= s.day ? 1 + (fantastic.fortunes.find((f) => f.id === 'guest')?.bonus ?? 0) : 1);

/** What the lodge pays for a lot, as a multiple of the normal price: luxury, plus a bonus for wild and rare finds. */
export function lodgeFactor(l: BasketLot): number {
  const m = RIDGE.lodge.market;
  return m.priceFactor * (isRareLot(l) ? 1 + m.rareBonus : 1);
}

/** Grams of each kind of mushroom you have at the gate grade, best-stocked kinds first (grown and wild both count). */
export function gateStock(s: GameState): { speciesId: string; grams: number }[] {
  const by = new Map<string, number>();
  for (const l of s.basket) if (gradeOk(l)) by.set(l.speciesId, (by.get(l.speciesId) ?? 0) + l.grams);
  return [...by].map(([speciesId, grams]) => ({ speciesId, grams })).sort((a, b) => b.grams - a.grams);
}

/** The restaurant licence, if you've booked or passed it. */
export function licenceOf(s: GameState): Licence {
  return (cinderridge(s).licence ??= {});
}

/** Licensed for good (old saves that are already Bea's supplier never needed it). */
export function licensed(s: GameState): boolean {
  return !!s.towns?.cinderridge?.licence?.passed || lodgeSupplier(s);
}

const dayList = (days: number[]) => days.map((d) => `day ${d}`).join(', ').replace(/, ([^,]*)$/, ', and $1');

/** Book the county inspections: the county office in Hollis Bend and the lodge both do it. */
export function bookLicence(s: GameState): string {
  const c = RIDGE.licence;
  if (licensed(s)) return "You're already licensed.";
  if (!s.towns?.hollisbend?.certified) return c.needCertificate;
  const l = licenceOf(s);
  if (l.visits?.length) return c.waiting.replace('{days}', dayList(l.visits));
  if (l.retryDay !== undefined && s.day < l.retryDay) return c.retry.replace('{day}', String(l.retryDay));
  if (!l.paid && s.money < c.price) return `You need $${c.price - s.money} more for the licence.`;
  const again = l.paid;
  if (!l.paid) s.money -= c.price;
  l.paid = true;
  l.retryDay = undefined;
  l.warned = undefined;
  l.visits = c.visitDays.map((n) => s.day + n);
  const msg = (again ? c.rebooked : c.booked).replace('{days}', dayList(l.visits));
  log(s, msg);
  return msg;
}

/** Why the licence can't be booked right now (undefined when it can). */
export function licenceBlock(s: GameState): string | undefined {
  const c = RIDGE.licence;
  if (licensed(s)) return undefined;
  if (!s.towns?.hollisbend?.certified) return c.needCertificate;
  const l = s.towns?.cinderridge?.licence;
  if (l?.visits?.length) return c.waiting.replace('{days}', dayList(l.visits));
  if (l?.retryDay !== undefined && s.day < l.retryDay) return c.retry.replace('{day}', String(l.retryDay));
  return undefined;
}

export const licencePrice = (s: GameState): number => (s.towns?.cinderridge?.licence?.paid ? 0 : RIDGE.licence.price);

/** The upcoming visit days, as words: "day 12, day 15, and day 18". */
export const licenceDays = (s: GameState): string => dayList(s.towns?.cinderridge?.licence?.visits ?? []);

/** Each morning: a heads-up two days before each visit, then the visit itself. */
function licenceMorning(s: GameState): string[] {
  const l = s.towns?.cinderridge?.licence;
  if (!l?.visits?.length) return [];
  const c = RIDGE.licence;
  const lines: string[] = [];
  if (s.day >= l.visits[0]) {
    const moldy = s.grows.map((g, i) => (g?.contamination ? i : -1)).filter((i) => i >= 0);
    l.warned = undefined;
    if (!moldy.length) {
      l.visits.shift();
      if (!l.visits.length) {
        l.passed = true;
        l.visits = undefined;
        lines.push(c.licensed);
        celebrate(s, c.licensed);
      } else {
        const left = l.visits.length;
        lines.push(c.pass.replace('{left}', `${left} visit${left === 1 ? '' : 's'}`));
      }
    } else {
      const names = [...new Set(moldy.map((i) => room(roomOf(s, i)).name))];
      const where = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
      l.visits = undefined;
      l.retryDay = s.day + c.retryDays;
      lines.push(c.fail.replace('{room}', where).replace('{day}', String(l.retryDay)));
    }
  }
  const next = l.visits?.[0];
  if (next !== undefined && l.warned !== next && s.day >= next - AUDITS.warnDays) {
    l.warned = next;
    const line = c.warn.replace('{weekday}', weekday(next)).replace('{day}', String(next));
    lines.push(line);
    celebrate(s, line);
  }
  for (const line of lines) log(s, line);
  if (lines.length) s.auditNoteDay = s.day;
  return lines;
}

// ---------- Stage 1: the big delivery ----------

/** Grams of this mushroom at the gate grade that are wild finds. */
const wildGrams = (s: GameState, id: string) => s.basket.filter((l) => l.wild && l.speciesId === id && gradeOk(l)).reduce((n, l) => n + l.grams, 0);

/**
 * The kinds that are ready for Bea's delivery, at least 1 kg each: first the wild one (1 kg of it all wild),
 * then the best-stocked of the rest. Without a wild kind, one place stays open for it.
 */
export function gateReadyKinds(s: GameState): string[] {
  const g = RIDGE.lodge.gate;
  const ready = gateStock(s).filter((k) => k.grams >= g.grams && !onlyBeaBuys(k.speciesId)).map((k) => k.speciesId);
  const wild = ready.filter((id) => wildGrams(s, id) >= g.grams).slice(0, g.wild);
  const rest = ready.filter((id) => !wild.includes(id)).slice(0, g.kinds - Math.max(wild.length, g.wild));
  return [...wild, ...rest];
}

/** Whether one of the ready kinds is the wild one. */
export const gateHasWild = (s: GameState): boolean => gateReadyKinds(s).some((id) => wildGrams(s, id) >= RIDGE.lodge.gate.grams);

/** Is Bea's delivery waiting (you've heard her ask and aren't a supplier yet)? */
export function gateOpen(s: GameState): boolean {
  return !!s.towns?.cinderridge?.asked && !lodgeSupplier(s) && !!s.towns?.hollisbend?.certified;
}

/** What Bea's current ask keeps back in the basket, like an order. */
export function gateOrders(s: GameState): { from: string; speciesId: string; grams: number; minGrade: Grade; wildOk: boolean }[] {
  const from = RIDGE.lodge.owner;
  if (gateOpen(s)) {
    const g = RIDGE.lodge.gate;
    return gateReadyKinds(s).map((speciesId) => ({ from, speciesId, grams: g.grams, minGrade: g.minGrade, wildOk: true }));
  }
  if (lodgeSupplier(s) && !s.towns?.cinderridge?.mineLease) {
    return truffleTake(s).map((t) => ({ from, speciesId: t.speciesId, grams: t.grams, minGrade: RIDGE.lodge.truffle.minGrade, wildOk: true }));
  }
  return [];
}

export interface CheckLine { done: boolean; text: string }

/** Bea's stage 1 as a checklist: the certificate, the licence, and five kinds (one of them wild). */
export function gateChecklist(s: GameState): CheckLine[] {
  const g = RIDGE.lodge.gate;
  const ready = gateReadyKinds(s);
  const stock = gateStock(s).filter((k) => !ready.includes(k.speciesId) && !isTruffle(k.speciesId));
  const hasWild = gateHasWild(s);
  const l = s.towns?.cinderridge?.licence;
  const lines: CheckLine[] = [
    { done: !!s.towns?.hollisbend?.certified, text: 'Food-safety certificate' },
    { done: licensed(s), text: l?.visits?.length ? `Restaurant licence: ${l.visits.length} visit${l.visits.length === 1 ? '' : 's'} left` : `Restaurant licence ($${RIDGE.licence.price})` },
  ];
  for (let i = 0; i < g.kinds; i++) {
    const id = ready[i];
    if (id) {
      lines.push({ done: true, text: `${speciesName(id)}: 1 kg${wildGrams(s, id) >= g.grams ? ' (wild)' : ''}` });
      continue;
    }
    // One place is kept for the wild kind until you have it
    if (!hasWild && i === ready.length) {
      const best = gateStock(s).filter((k) => !isTruffle(k.speciesId)).map((k) => ({ id: k.speciesId, grams: wildGrams(s, k.speciesId) })).sort((a, b) => b.grams - a.grams)[0];
      lines.push({ done: false, text: best?.grams ? `${speciesName(best.id)} (wild): ${best.grams} of ${g.grams} g` : `A wild mushroom: ${g.grams} g` });
      continue;
    }
    const next = stock.filter((k) => wildGrams(s, k.speciesId) < g.grams).shift();
    if (next) stock.splice(stock.indexOf(next), 1);
    lines.push({ done: false, text: next ? `${speciesName(next.speciesId)}: ${next.grams} of ${g.grams} g` : `Another kind: ${g.grams} g` });
  }
  return lines;
}

/** Hand over stage 1: five kinds, 1 kg each, one of them wild. Pays the lodge price. */
export function deliverGate(s: GameState): string {
  const g = RIDGE.lodge.gate;
  const t = cinderridge(s);
  if (t.supplier) return "You're already Bea's supplier.";
  if (!s.towns?.hollisbend?.certified) return g.needCertificate;
  if (!licensed(s)) return g.needLicence;
  if (!isOpenAt(RIDGE.lodge, s.minutes)) return RIDGE.lodge.closedGate.replace('{hours}', hoursOf(RIDGE.lodge));
  const kinds = gateReadyKinds(s);
  if (kinds.length < g.kinds || !gateHasWild(s)) return g.short.replace(/\{kinds\}/g, String(g.kinds)).replace('{wild}', String(g.wild)).replace('{grams}', String(g.grams)).replace('{ready}', String(kinds.length));
  const wild = kinds.find((id) => wildGrams(s, id) >= g.grams);
  let pay = 0;
  for (const id of kinds) pay += takeForBea(s, id, g.grams, id === wild);
  const money = Math.round(pay);
  s.money += money;
  s.totalEarned += money;
  t.supplier = true;
  t.audit = { next: s.day + AUDITS.everyDays };
  recordOrder(s);
  recordSale(s, money);
  log(s, `You delivered Bea's five mushrooms to the Cinder Ridge lodge for $${money}. You're her supplier now.`);
  celebrate(s, "You're Bea's supplier at the Cinder Ridge lodge!");
  const grew = addTownXp(s, 'cinderridge', money);
  return `${g.thanks} (+$${money})${grew ? ' ' + grew : ''}`;
}

/** Takes grade A mushrooms of one kind out of the basket and returns what the lodge pays for them. */
function takeForBea(s: GameState, id: string, grams: number, wildOnly = false): number {
  let need = grams, pay = 0;
  for (const lot of s.basket.filter((l) => l.speciesId === id && gradeOk(l) && (!wildOnly || l.wild))) {
    if (need <= 0) break;
    const take = Math.min(need, lot.grams);
    pay += lotValueOf({ ...lot, grams: take }) * lodgeFactor(lot);
    lot.grams -= take;
    need -= take;
  }
  s.basket = s.basket.filter((l) => l.grams > 0);
  return pay;
}

// ---------- Stage 2: truffles (the mine lease) ----------

/** Grade A truffles in the basket by kind (white truffles are a treat, not part of the supply). */
export function truffleStock(s: GameState): { speciesId: string; grams: number }[] {
  return gateStock(s).filter((k) => isTruffle(k.speciesId) && !TRUFFLES.beaOnly.includes(k.speciesId));
}

/** How much of each kind goes into stage 2's delivery: enough of two kinds, up to the amount asked. */
function truffleTake(s: GameState): { speciesId: string; grams: number }[] {
  const need = RIDGE.lodge.truffle.grams;
  const stock = truffleStock(s);
  if (!stock.length) return [];
  // Take a fair share of the second kind first, then fill up from the biggest
  const out = new Map<string, number>();
  let left = need;
  stock.slice(1, RIDGE.lodge.truffle.kinds).forEach((k) => {
    const n = Math.min(k.grams, Math.floor(need / RIDGE.lodge.truffle.kinds), left);
    out.set(k.speciesId, n);
    left -= n;
  });
  for (const k of stock) {
    const n = Math.min(k.grams - (out.get(k.speciesId) ?? 0), left);
    if (n > 0) { out.set(k.speciesId, (out.get(k.speciesId) ?? 0) + n); left -= n; }
  }
  return [...out].map(([speciesId, grams]) => ({ speciesId, grams }));
}

export function truffleReady(s: GameState): boolean {
  const take = truffleTake(s);
  return take.length >= RIDGE.lodge.truffle.kinds && take.reduce((n, t) => n + t.grams, 0) >= RIDGE.lodge.truffle.grams;
}

export function truffleChecklist(s: GameState): CheckLine[] {
  const t = RIDGE.lodge.truffle;
  const stock = truffleStock(s);
  const total = stock.reduce((n, k) => n + k.grams, 0);
  return [
    { done: total >= t.grams, text: `Grade A truffles: ${Math.min(total, t.grams)} of ${t.grams} g` },
    { done: stock.length >= t.kinds, text: `Kinds: ${Math.min(stock.length, t.kinds)} of ${t.kinds}` },
  ];
}

export function deliverTruffles(s: GameState): string {
  const t = RIDGE.lodge.truffle;
  const town = cinderridge(s);
  if (town.mineLease) return 'Bea already has her truffles.';
  if (!isOpenAt(RIDGE.lodge, s.minutes)) return RIDGE.lodge.closedGate.replace('{hours}', hoursOf(RIDGE.lodge));
  const stopped = banDay(s, 'bea');
  if (stopped !== undefined) return AUDITS.bea.banned.replace('{day}', String(stopped));
  if (!truffleReady(s)) return t.short.replace('{grams}', String(t.grams)).replace('{kinds}', String(t.kinds));
  let pay = 0;
  for (const k of truffleTake(s)) pay += takeForBea(s, k.speciesId, k.grams);
  const money = Math.round(pay);
  s.money += money;
  s.totalEarned += money;
  town.mineLease = true;
  recordOrder(s);
  recordSale(s, money);
  log(s, `You brought Bea her truffles for $${money}. The mine lease is yours.`);
  const grew = addTownXp(s, 'cinderridge', money);
  return `${t.thanks} (+$${money})${grew ? ' ' + grew : ''}`;
}

// ---------- White truffles: Bea buys them any day, supplier or not ----------

const whiteLots = (s: GameState) => s.basket.filter((l) => TRUFFLES.beaOnly.includes(l.speciesId));
export const whiteGrams = (s: GameState): number => whiteLots(s).reduce((n, l) => n + l.grams, 0);
export const whiteValue = (s: GameState): number => Math.round(whiteLots(s).reduce((n, l) => n + lotValueOf(l) * lodgeFactor(l), 0) * guestFactor(s));

export function sellWhite(s: GameState): string {
  const grams = whiteGrams(s);
  if (!grams) return '';
  if (!isOpenAt(RIDGE.lodge, s.minutes)) return RIDGE.lodge.closedGate.replace('{hours}', hoursOf(RIDGE.lodge));
  const money = whiteValue(s);
  s.basket = s.basket.filter((l) => !TRUFFLES.beaOnly.includes(l.speciesId));
  s.money += money;
  s.totalEarned += money;
  recordSale(s, money);
  log(s, `Bea bought your white truffle (${grams} g) for $${money}.`);
  const grew = addTownXp(s, 'cinderridge', money);
  return `${RIDGE.lodge.whiteOffer} (+$${money})${grew ? ' ' + grew : ''}`;
}

/** The value of a lot at the normal price (a copy of economy.lotValue: this file can't import economy). */
export function lotValueOf(lot: BasketLot): number {
  const per100 = ECON.prices[lot.speciesId]?.perHundredGrams ?? findConfig(lot.speciesId)?.perHundredGrams ?? 0;
  return (lot.grams / 100) * per100 * ECON.gradeMultiplier[lot.grade] * (lot.priceFactor ?? 1);
}

/** The lodge desk's line while she has stopped buying. */
export function lodgeBanText(s: GameState): string | undefined {
  const day = banDay(s, 'bea');
  return day === undefined ? undefined : RIDGE.lodge.banned.replace('{day}', String(day));
}

// ---------- Audits (Andrew, 20 Dec): Gus and Bea each check your food safety every 30 days ----------

type Buyer = 'gus' | 'bea';

function auditOf(s: GameState, b: Buyer): Audit | undefined {
  return b === 'gus' ? s.towns?.hollisbend?.audit : s.towns?.cinderridge?.audit;
}

/** The day a buyer starts buying again, if they've stopped after a failed audit (otherwise undefined). */
export function banDay(s: GameState, b: Buyer): number | undefined {
  const a = auditOf(s, b);
  return a?.banUntil !== undefined && s.day < a.banUntil ? a.banUntil : undefined;
}

/** Each morning: heads-up two days before, then the check itself. Returns the morning-report lines. */
function auditMorning(s: GameState): string[] {
  const lines: string[] = [];
  // Gus's clock starts the first morning he's on the books (a game that's already certified, or a fresh certificate)
  const gus = s.towns?.hollisbend;
  if (gus?.certified && !gus.audit) gus.audit = { next: s.day + AUDITS.everyDays };
  for (const b of ['gus', 'bea'] as Buyer[]) {
    const a = auditOf(s, b);
    if (!a) continue;
    const w = AUDITS[b];
    if (s.day >= a.next) {
      const moldy = s.grows.map((g, i) => (g?.contamination ? i : -1)).filter((i) => i >= 0);
      a.warned = false;
      if (!moldy.length) {
        a.passed = (a.passed ?? 0) + 1;
        a.banUntil = undefined;
        a.next = s.day + AUDITS.everyDays;
        lines.push(w.pass);
      } else {
        const names = [...new Set(moldy.map((i) => room(roomOf(s, i)).name))];
        const where = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
        a.banUntil = s.day + AUDITS.banDays;
        a.next = a.banUntil; // she looks again the morning the week is up
        if (b === 'gus' && gus) gus.contract = undefined; // no contract due this week, and it isn't a miss
        lines.push(w.fail.replace('{room}', where).replace('{day}', String(a.banUntil)));
      }
    } else if (!a.warned && s.day >= a.next - AUDITS.warnDays) {
      a.warned = true;
      const line = w.warn.replace('{weekday}', weekday(a.next)).replace('{day}', String(a.next));
      lines.push(line);
      celebrate(s, line);
    }
  }
  for (const l of lines) log(s, l);
  if (lines.length) s.auditNoteDay = s.day;
  return lines;
}

/** The next visit that has been announced (its two-day heads-up is out), soonest first. */
export function nextAnnouncedAudit(s: GameState): { who: string; day: number } | undefined {
  const visit = s.towns?.cinderridge?.licence?.visits?.[0];
  const due = (['gus', 'bea'] as Buyer[])
    .map((b) => ({ who: AUDITS[b].who as string, day: auditOf(s, b)?.next ?? Infinity }))
    .concat(visit !== undefined ? [{ who: RIDGE.licence.who, day: visit }] : [])
    .filter((a) => s.day < a.day && s.day >= a.day - AUDITS.warnDays);
  return due.sort((x, y) => x.day - y.day)[0];
}

/** Audit news for the Orders page: when an auditor is coming, and who has stopped buying. */
export function auditNotices(s: GameState): string[] {
  const out: string[] = [];
  if (contractOffer(s) && banDay(s, 'gus') === undefined) out.push(CONTRACT().waiting);
  // Licence visits show as soon as they're booked
  if (s.towns?.cinderridge?.licence?.visits?.length) out.push(RIDGE.licence.waiting.replace('{days}', licenceDays(s)));
  for (const b of ['gus', 'bea'] as Buyer[]) {
    const a = auditOf(s, b);
    if (!a) continue;
    const ban = banDay(s, b);
    if (ban !== undefined) out.push(AUDITS[b].banned.replace('{day}', String(ban)));
    if (s.day >= a.next - AUDITS.warnDays) out.push(AUDITS[b].warn.replace('{weekday}', weekday(a.next)).replace('{day}', String(a.next)));
  }
  return out;
}

/** True after a passed audit (for the "first audit passed" badge). */
export function auditsPassed(s: GameState): number {
  return (s.towns?.hollisbend?.audit?.passed ?? 0) + (s.towns?.cinderridge?.audit?.passed ?? 0);
}

/** Why a market won't buy right now after a failed audit (Gus's grocer or Bea's lodge), if it won't. */
export function buyerBanText(s: GameState, m: MarketId): string | undefined {
  const b: Buyer | undefined = m === 'hollisbend' ? 'gus' : m === 'cinderridge' ? 'bea' : undefined;
  const day = b ? banDay(s, b) : undefined;
  return b && day !== undefined ? AUDITS[b].banned.replace('{day}', String(day)) : undefined;
}
