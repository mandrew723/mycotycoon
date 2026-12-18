// Coast towns beyond Port Bellows, and how much each market will buy (its demand).
// All numbers live in src/data/towns.json.
import townsData from '../data/towns.json';
import { ECON, clockText, log, room, roomOf, speciesLock } from './growLogic';
import { speciesName } from './forage';
import { countsForOrder, dueDayFor, gramsReady, orderPay, orderText, wildNote } from './orders';
import type { BasketLot, GameState, Grade, OrderConfig } from './types';

export type MarketId = 'port_bellows' | 'saltmere' | 'fernhollow' | 'hollisbend';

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
    letter: { species: number; give: string; hint: string };
    membership: { name: string; price: number };
    owner: string;
    hello: string;
    after: string[];
  };
  hollisbend: {
    office: Hours & { name: string; inspector: string; hello: string; pass: string; fail: string };
    certificate: { name: string; price: number; retryDays: number };
    grocer: Hours & { name: string; owner: string; crateGrams: number; priceFactor: number; hello: string; wildNote: string; vendorLines: string[] };
    feedStore: Hours & { name: string; owner: string; hello: string };
  };
}

export const TOWNS = townsData as unknown as TownsConfig;
export const SALT = TOWNS.saltmere;
export const FERN = TOWNS.fernhollow;
export const HOLLIS = TOWNS.hollisbend;

// ---------- Opening hours ----------

export function marketHours(m: MarketId): Hours & { name: string; vendorLines: string[] } {
  return m === 'saltmere' ? SALT.market : m === 'fernhollow' ? FERN.market : m === 'hollisbend' ? HOLLIS.grocer : ECON.market;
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

// ---------- Demand spikes ----------

const TOWN_NAMES: Record<MarketId, string> = { port_bellows: 'Port Bellows', saltmere: 'Saltmere', fernhollow: 'Fernhollow', hollisbend: 'Hollis Bend' };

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
    return { value: Math.round(lots.reduce((n, l) => n + value(l), 0) * HOLLIS.grocer.priceFactor), cheapGrams: 0 };
  }
  const left = new Map<string, number>();
  let total = 0, cheapGrams = 0;
  // Best grades go first, so the full-price share goes to the best mushrooms
  for (const lot of [...lots].sort((a, b) => a.grade.localeCompare(b.grade))) {
    if (!left.has(lot.speciesId)) left.set(lot.speciesId, demandLeft(s, m, lot.speciesId) ?? Infinity);
    const room = left.get(lot.speciesId)!;
    const full = Math.min(room, lot.grams);
    left.set(lot.speciesId, room - full);
    const perGram = lot.grams ? (value(lot) / lot.grams) * surgeFactor(s, m, lot.speciesId) : 0;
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
  log(s, `You delivered Tess's weekly chestnuts for $${pay}.`);
  return `${cfg.thanks} (+$${pay})`;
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

/**
 * At Wren's cottage: once your journal has enough wild species, she writes you a letter for Otis.
 * Returns what she says when she hands it over, if she does it now.
 */
export function maybeGiveLetter(s: GameState): string | undefined {
  const t = fernhollow(s);
  if (t.letter || speciesFound(s) < FERN.letter.species) return undefined;
  t.letter = true;
  log(s, "Wren wrote you a letter of introduction for Otis at the Fernhollow river co-op.");
  return FERN.letter.give;
}

/** The letter's progress line ("You have 3 of 5"). */
export function letterHint(s: GameState): string {
  return FERN.letter.hint.replace('{need}', String(FERN.letter.species)).replace('{have}', String(speciesFound(s)));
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
