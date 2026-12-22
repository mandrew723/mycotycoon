// Coast towns beyond Port Bellows, and how much each market will buy (its demand).
// All numbers live in src/data/towns.json.
import stallData from '../data/stall.json';
import townsData from '../data/towns.json';
import { ECON, clockText, growableSpecies, log, onMorning, room, roomOf, species, speciesLock } from './growLogic';
import { findConfig, speciesName } from './forage';
import { countsForOrder, dueDayFor, gramsReady, orderPay, orderText, weekday, wildNote } from './orders';
import { LEVELS, addTownXp, demandScale, grocerBonus, townLevel } from './townLevels';
import { celebrate, recordOrder, recordSale } from './stats';
import { coopDemandBonus, coopPriceBonus } from './coopRank';
import type { Audit, BasketLot, GameState, Grade, GrocerContract, OrderConfig } from './types';

export type MarketId = 'port_bellows' | 'saltmere' | 'fernhollow' | 'hollisbend' | 'cinderridge';

interface Hours { openHour: number; closeHour: number }
interface TownsConfig {
  overflowFactor: number;
  surges?: { chancePerDay: number; priceFactor: number; bigChance?: number; bigFactor?: number; species: string[]; notice: string };
  demand: Record<MarketId, Record<string, { max: number; perDay: number }>>;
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
      offerWeekday: string; dueWeekday: string; startCrates: number; stepCrates: number; maxCrates: number;
      payFactor: number; streakBonus: number; maxBonus: number; news: string; ask: string; thanks: string; missed: string; none: string;
    };
    feedStore: Hours & { name: string; owner: string; hello: string };
  };
  cinderridge: {
    lodge: Hours & {
      name: string; owner: string; hello: string; vendorLines: string[]; after: string[]; banned: string; closedGate: string;
      gate: { kinds: number; grams: number; minGrade: Grade; ask: string; needCertificate: string; thanks: string; short: string };
      market: { priceFactor: number; fullGrams: number; perDay: number; rareBonus: number };
    };
    tradingPost: Hours & { name: string; owner: string; hello: string };
    mine: { note: string };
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

export function marketHours(m: MarketId): Hours & { name: string; vendorLines: string[] } {
  return m === 'saltmere' ? SALT.market : m === 'fernhollow' ? FERN.market : m === 'hollisbend' ? HOLLIS.grocer : m === 'cinderridge' ? RIDGE.lodge : ECON.market;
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
  const usual = usualDemandLeft(s, m, speciesId);
  return usual === undefined ? undefined : usual + signDemand(s, m, speciesId);
}

/** The extra full-price grams today's stall sign brings to Port Bellows (the visiting stall, src/data/stall.json). */
function signDemand(s: GameState, m: MarketId, speciesId: string): number {
  if (m !== 'port_bellows' || s.stall?.day !== s.day || !s.stall.sign) return 0;
  const extra = stallData.stalls.find((v) => v.id === 'sign')?.extraDemand ?? 0;
  const max = TOWNS.demand[m]?.[speciesId]?.max ?? 0; // the town level 1 limit: the sign's extra doesn't grow with the town
  return Math.max(0, Math.round(max * extra) - (s.stall.signSold?.[speciesId] ?? 0));
}

function usualDemandLeft(s: GameState, m: MarketId, speciesId: string): number | undefined {
  // The lodge takes the same small amount of every kind at its luxury price
  const base = m === 'cinderridge' ? { max: RIDGE.lodge.market.fullGrams, perDay: RIDGE.lodge.market.perDay } : TOWNS.demand[m]?.[speciesId];
  if (!base) return undefined;
  // A bigger town (town level) takes more at full price
  // Co-op rank (Q-67): Otis takes more from members in good standing
  const k = demandScale(s, m) + (m === 'fernhollow' ? coopDemandBonus(s) : 0);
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
  const ids = new Set([...Object.keys(TOWNS.demand[m] ?? {}), ...Object.keys(s.demand[m]?.left ?? {})]); // (the lodge has no fixed list: it remembers each kind sold)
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
    const perGram = lot.grams ? (value(lot) / lot.grams) * surgeFactor(s, m, lot.speciesId) * (m === 'cinderridge' ? lodgeFactor(lot) : 1) : 0;
    total += perGram * full + perGram * (lot.grams - full) * TOWNS.overflowFactor;
    cheapGrams += lot.grams - full;
    if (commit && Number.isFinite(room)) useDemand(s, m, lot.speciesId, lot.grams);
  }
  // Co-op rank (Q-67): ranked members get a little more for everything sold at the co-op
  if (m === 'fernhollow') total *= 1 + coopPriceBonus(s);
  // Catch-up price: a town that's behind pays a little more until it has caught up
  total *= 1 + catchUpBonus(s, m);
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
  if (!isOpenAt(SALT.market, s.minutes)) return `The market office is closed. It's open ${hoursOf(SALT.market)}.`;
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
    return [o.pass];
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
  const c = CONTRACT();
  const base = contractLots(s).reduce((n, { lot, take }) => n + fullValue({ ...lot, grams: take }), 0);
  return Math.round(base * c.payFactor * (1 + contractBonus(s)));
}

/** "3 crates of cremini by Saturday (day 12)" */
export function contractText(s: GameState): string {
  const k = contract(s);
  if (!k) return '';
  const left = k.dueDay - s.day;
  const when = left === 0 ? 'today' : left === 1 ? 'tomorrow' : `${weekday(k.dueDay)} (day ${k.dueDay})`;
  const bonus = contractBonus(s);
  return `${k.crates} crate${k.crates === 1 ? '' : 's'} of ${species(k.speciesId).name.toLowerCase()} by ${when}, full price${bonus ? ` +${Math.round(bonus * 100)}% streak bonus` : ''}`;
}

/** Which mushroom Gus asks for: cremini once you own the barn, otherwise one you have the growing guide for. */
function contractSpecies(s: GameState): string | undefined {
  if (s.owned.includes('barn_buy') && ECON.prices.cremini) return 'cremini';
  const kinds = growableSpecies().filter((id) => ECON.prices[id] && ECON.shop.some((i) => i.kind === 'kit' && i.speciesId === id) && !speciesLock(s, id) && !species(id).rooms?.includes('barn'));
  return kinds.length ? kinds[Math.floor(Math.random() * kinds.length)] : undefined;
}

/** Each morning: a contract past its day is missed (streak back to zero, no cost); on Mondays Gus offers a new one. */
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
  if (!t.contract && weekday(s.day) === c.offerWeekday) {
    const speciesId = contractSpecies(s);
    if (speciesId) {
      const crates = Math.min(c.maxCrates, c.startCrates + c.stepCrates * (t.contractStreak ?? 0));
      let dueDay = s.day;
      while (weekday(dueDay) !== c.dueWeekday) dueDay++;
      t.contract = { speciesId, crates, dueDay };
      const line = c.news.replace('{crates}', String(crates)).replace('{mushroom}', species(speciesId).name.toLowerCase());
      log(s, line);
      lines.push(line);
    }
  }
  return lines;
}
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

/** The kinds that are ready for Bea's tasting: at least 500 g each (up to three, the best-stocked first). */
export function gateReadyKinds(s: GameState): string[] {
  const g = RIDGE.lodge.gate;
  return gateStock(s).filter((k) => k.grams >= g.grams).slice(0, g.kinds).map((k) => k.speciesId);
}

/** Is Bea's gate waiting for a delivery (you've heard her ask and aren't a supplier yet)? */
export function gateOpen(s: GameState): boolean {
  return !!s.towns?.cinderridge?.asked && !lodgeSupplier(s) && !!s.towns?.hollisbend?.certified;
}

/** Bea's tasting kept back in the basket, like an order: one 500 g share for each kind that's ready. */
export function gateOrders(s: GameState): { from: string; speciesId: string; grams: number; minGrade: Grade; wildOk: boolean }[] {
  if (!gateOpen(s)) return [];
  const g = RIDGE.lodge.gate;
  return gateReadyKinds(s).map((speciesId) => ({ from: RIDGE.lodge.owner, speciesId, grams: g.grams, minGrade: g.minGrade, wildOk: true }));
}

/** The gate as a checklist: ☑ for each kind that's ready, ☐ for the rest, plus the certificate. */
export function gateChecklist(s: GameState): string {
  const g = RIDGE.lodge.gate;
  const tick = (done?: boolean) => (done ? '✔' : '☐');
  const ready = gateReadyKinds(s);
  const have = Math.min(g.kinds, ready.length);
  const stock = gateStock(s);
  const lines: string[] = [];
  for (let i = 0; i < g.kinds; i++) {
    const id = ready[i];
    const next = stock.filter((k) => !ready.includes(k.speciesId))[i - ready.length];
    lines.push(id
      ? `${tick(true)} ${speciesName(id)}: ${g.grams} g of grade ${g.minGrade}`
      : next ? `${tick(false)} Kind ${i + 1}: ${speciesName(next.speciesId).toLowerCase()} ${next.grams} of ${g.grams} g (grade ${g.minGrade})` : `${tick(false)} Kind ${i + 1}: ${g.grams} g of grade ${g.minGrade}, a different mushroom`);
  }
  lines.push(`${tick(!!s.towns?.hollisbend?.certified)} The Hollis Bend food-safety certificate`);
  return `${lines.join('\n')}\n${have} of ${g.kinds} kinds ready. Everything is handed over at once.`;
}

/** Hand over the tasting. Takes the best-stocked three kinds, 500 g of each, and pays the lodge price. */
export function deliverGate(s: GameState): string {
  const g = RIDGE.lodge.gate;
  const t = cinderridge(s);
  if (t.supplier) return "You're already Bea's supplier.";
  if (!s.towns?.hollisbend?.certified) return g.needCertificate;
  if (!isOpenAt(RIDGE.lodge, s.minutes)) return RIDGE.lodge.closedGate.replace('{hours}', hoursOf(RIDGE.lodge));
  const kinds = gateReadyKinds(s);
  if (kinds.length < g.kinds) return g.short.replace('{grams}', String(g.grams)).replace('{ready}', String(kinds.length)).replace('{kinds}', String(g.kinds));
  let pay = 0;
  for (const id of kinds) {
    let need = g.grams;
    // Grown and wild alike; take the worst of the grade-A lots first so any extra-fresh ones stay
    for (const lot of s.basket.filter((l) => l.speciesId === id && gradeOk(l))) {
      if (need <= 0) break;
      const take = Math.min(need, lot.grams);
      pay += lotValueOf({ ...lot, grams: take }) * lodgeFactor(lot);
      lot.grams -= take;
      need -= take;
    }
  }
  s.basket = s.basket.filter((l) => l.grams > 0);
  const money = Math.round(pay);
  s.money += money;
  s.totalEarned += money;
  t.supplier = true;
  t.audit = { next: s.day + AUDITS.everyDays };
  recordOrder(s);
  recordSale(s, money);
  log(s, `You delivered Bea's tasting at the Cinder Ridge lodge for $${money}. You're her supplier now.`);
  celebrate(s, "You're Bea's supplier at the Cinder Ridge lodge!");
  const grew = addTownXp(s, 'cinderridge', money);
  return `${g.thanks} (+$${money})${grew ? ' ' + grew : ''}`;
}

/** The value of a lot at the normal price (a copy of economy.lotValue: this file can't import economy). */
function lotValueOf(lot: BasketLot): number {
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
  const due = (['gus', 'bea'] as Buyer[])
    .map((b) => ({ who: AUDITS[b].who, day: auditOf(s, b)?.next ?? Infinity }))
    .filter((a) => s.day < a.day && s.day >= a.day - AUDITS.warnDays);
  return due.sort((x, y) => x.day - y.day)[0];
}

/** Audit news for the Orders page: when an auditor is coming, and who has stopped buying. */
export function auditNotices(s: GameState): string[] {
  const out: string[] = [];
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
