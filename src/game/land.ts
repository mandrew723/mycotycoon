// The farm that runs itself (Q-81): growers keep racks planted, a driver sells on shop shelves, and a manager
// looks after it all. Also counts the days the team could have managed without you.
// Numbers are in src/data/staff.json ('land'). Nothing about drawing here.
import staffData from '../data/staff.json';
import { bookDeepClean, deepCleanOffer } from './deepClean';
import { lotValue, splitForOrder } from './economy';
import { pinkOrders } from './harbour';
import { W as labWords, plateHold } from './lab';
import { fresh, melts } from './melt';
import { ECON, ROOMS, addCompost, boxedGear, gearRunning, growsIn, growableSpecies, heapMax, log, newKit, onMorning, readyPhase, room, roomsOwned, species, speciesLock, spotsIn, supplies } from './growLogic';
import { STAFF, growerLimit, hired, person, places, shift, wageFor, pickPortobellos } from './staff';
import { buyerBanText, demandLeft, kg, lodgeSupplier, onlyBeaBuys, priceAtMarket, type MarketId } from './towns';
import type { BasketLot, GameState, LandState } from './types';

export const LAND = (staffData as unknown as { land: { wagonMarkup: number; shopCut: number; stock: { grams: number; kinds: number; towns: number }; managerPay: number; days: number; racks: Record<string, number>; boatRepair: number; minNightly: number } }).land;

export function land(s: GameState): LandState {
  return (s.land ??= { orders: {}, stocked: [], keep: [], days: 0, profits: [], missing: [] });
}

/** Can you hire a grower yet? (One after your first Gus contract, more later: see growerLimit in staff.ts.) */
export const growersOpen = (s: GameState): boolean => growerLimit(s) > 0;
/** The driver, the manager, and the farm that runs itself come after your first made-up mushroom from the deep chamber. */
export const farmOpen = (s: GameState): boolean => s.stats?.firstFantasticalHarvest !== undefined;

export const growerAt = (s: GameState, place: string) => hired(s).find((h) => h.place === place && person(h.id)?.role === 'grower');
export const hasGrower = (s: GameState): boolean => hired(s).some((h) => person(h.id)?.role === 'grower');
export const growerEverywhere = (s: GameState): boolean => places(s).every((p) => !!growerAt(s, p.id));

/** Latches the moment every place has a grower (after your first made-up mushroom): from then on the shops are watching. */
export function refreshLand(s: GameState) {
  if (farmOpen(s) && !s.land?.driverOpen && growerEverywhere(s)) land(s).driverOpen = true;
}

/** Which place (your land, the net loft...) a rack is in. */
export const placeOfRoom = (roomId: string): string | undefined => Object.keys(STAFF.places).find((p) => STAFF.places[p].rooms.includes(roomId));

/** What a grower can be told to plant on a rack: kinds you know, that grow there, and that come as a kit. */
export function orderChoices(s: GameState, roomId: string): string[] {
  return growableSpecies().filter((id) => growsIn(id, roomId) && !speciesLock(s, id) && !!kitFor(id));
}
const kitFor = (speciesId: string) => ECON.shop.find((i) => i.kind === 'kit' && (i.speciesId ?? 'pearl_oyster') === speciesId);
export const wagonPrice = (speciesId: string): number => Math.round((kitFor(speciesId)?.price ?? 0) * LAND.wagonMarkup);

export function setOrder(s: GameState, roomId: string, speciesId: string | undefined): string {
  const l = land(s);
  if (!speciesId) {
    delete l.orders[roomId];
    return `${room(roomId).short}: left to you.`;
  }
  l.orders[roomId] = speciesId;
  const g = growerAt(s, placeOfRoom(roomId) ?? '');
  return `${room(roomId).short}: ${g ? person(g.id)!.name : 'Your grower'} will keep it planted with ${species(speciesId).name.toLowerCase()}.`;
}

// ---------- Shops ----------

export const SHOPS: { id: MarketId; town: string; point: string; open: (s: GameState) => boolean }[] = [
  { id: 'port_bellows', town: 'Port Bellows', point: 'market', open: () => true },
  { id: 'saltmere', town: 'Saltmere', point: 'salt-market', open: (s) => !!s.towns?.saltmere?.permit },
  { id: 'fernhollow', town: 'Fernhollow', point: 'fern-coop', open: (s) => !!s.towns?.fernhollow?.member },
  { id: 'hollisbend', town: 'Hollis Bend', point: 'hollis-grocer', open: (s) => !!s.towns?.hollisbend?.certified },
  { id: 'cinderridge', town: 'Cinder Ridge', point: 'ridge-lodge', open: lodgeSupplier },
];

export const stockedEnough = (s: GameState): boolean => (s.land?.stocked.length ?? 0) >= LAND.stock.towns;

/** After you sell by hand: was it big and varied enough to win that town's shop over? Returns a sentence, or ''. */
export function noteSale(s: GameState, m: MarketId, lots: BasketLot[]): string {
  refreshLand(s);
  const l = s.land;
  if (!l?.driverOpen || l.driver || l.stocked.includes(m)) return '';
  const grown = lots.filter((x) => !x.wild);
  if (grown.reduce((n, x) => n + x.grams, 0) < LAND.stock.grams || new Set(grown.map((x) => x.speciesId)).size < LAND.stock.kinds) return '';
  l.stocked.push(m);
  const left = LAND.stock.towns - l.stocked.length;
  return left > 0
    ? `The shop in ${SHOPS.find((x) => x.id === m)!.town} likes what it sees: ${l.stocked.length} of ${LAND.stock.towns} towns stocked.`
    : 'The shops want your mushrooms every day. Hire a driver at the job board.';
}

export function hireDriver(s: GameState, id: string): string {
  const p = person(id);
  if (!p || !stockedEnough(s)) return 'The shops aren\'t asking yet.';
  land(s).driver = id;
  const msg = `${p.name} will drive for you, for $${p.wage} a day. ${STAFF.roles.driver.does}`;
  log(s, msg);
  return msg;
}

export function fireDriver(s: GameState): string {
  const name = person(land(s).driver ?? '')?.name ?? 'your driver';
  land(s).driver = undefined;
  const msg = `You let ${name} go. No hard feelings.`;
  log(s, msg);
  return msg;
}

export function toggleKeep(s: GameState, speciesId: string) {
  const l = land(s);
  l.keep = l.keep.includes(speciesId) ? l.keep.filter((x) => x !== speciesId) : [...l.keep, speciesId];
}

/** Pinks a picker left for an order that you didn't take in time: the driver sells them for what they'll fetch. */
const faded = (s: GameState, l: BasketLot) => l.team !== undefined && !!melts(l.speciesId)?.fades && !fresh(s, l);

/** The driver sells what the pickers picked this morning. Returns what reached you after the shops' cut. */
function deliver(s: GameState): number {
  const l = land(s);
  const split = splitForOrder(s);
  const goes = split.sell.filter((x) => (x.team === s.day || faded(s, x)) && !x.wild && !onlyBeaBuys(x.speciesId) && !l.keep.includes(x.speciesId));
  if (!goes.length) return 0;
  const shops = SHOPS.filter((x) => x.open(s) && !buyerBanText(s, x.id));
  let takings = 0;
  for (const lot of goes.sort((a, b) => b.day - a.day)) { // (today's first, while the shops still want them)
    let left = lot.grams;
    while (left > 0) {
      // The shop that pays the most per gram for the next part; a shop's full-price share runs out, then it pays less
      let best: { m: MarketId; grams: number; value: number } | undefined;
      for (const { id } of shops) {
        const roomLeft = demandLeft(s, id, lot.speciesId) ?? Infinity;
        const grams = roomLeft > 0 ? Math.min(left, roomLeft) : left;
        const value = priceAtMarket(s, id, [{ ...lot, grams }], lotValue, false, true).value;
        if (!best || value / grams > best.value / best.grams) best = { m: id, grams, value };
      }
      if (!best) break;
      takings += priceAtMarket(s, best.m, [{ ...lot, grams: best.grams }], lotValue, true, true).value;
      left -= best.grams;
    }
  }
  s.basket = [...split.keep, ...split.sell.filter((x) => !goes.includes(x))];
  const paid = Math.round(takings * (1 - LAND.shopCut));
  s.money += paid;
  s.totalEarned += paid;
  if (paid > 0) l.delivered = true;
  return paid;
}

/** What the driver left behind for Tess and her harbour: pinks only count the day they're picked, so say so this morning. */
function heldToday(s: GameState, name: string): string {
  const pinks = [plateHold(s), ...pinkOrders(s)].filter((o) => !!o);
  const grams = splitForOrder(s).keep.filter((l) => l.team === s.day && pinks.some((o) => o.speciesId === l.speciesId)).reduce((n, l) => n + l.grams, 0);
  return grams ? labWords('driverKept', { name, n: grams, who: listAnd(pinks.map((o) => o.from)) }) : '';
}

// ---------- The manager ----------

export function chooseManager(s: GameState, id: string): string {
  const p = person(id);
  if (!p || !s.land?.delivered) return 'Not yet.';
  const l = land(s);
  l.manager = id;
  l.toured = false;
  l.tour = undefined;
  const msg = `${p.name} will run things, for $${LAND.managerPay} a day on top of their wage. Now walk them round: go inside every place you own today.`;
  log(s, msg);
  return msg;
}

/** Call when you walk into one of your buildings. Returns a line while you're showing a new manager round. */
export function visit(s: GameState, town: string): string {
  const l = s.land;
  if (!l?.manager || l.toured) return '';
  if (l.tour?.day !== s.day) l.tour = { day: s.day, places: [] };
  if (!l.tour.places.includes(town)) l.tour.places.push(town);
  const left = places(s).filter((p) => !l.tour!.places.includes(p.id));
  const name = person(l.manager)!.name;
  if (left.length) return `${name} has a look round. Still to show them today: ${listAnd(left.map((p) => p.short))}.`;
  l.toured = true;
  const msg = `${name} has seen it all, and starts as your manager tomorrow.`;
  log(s, msg);
  return msg;
}

export const managing = (s: GameState): boolean => !!s.land?.manager && !!s.land.toured;

// ---------- Did the farm run itself today? ----------

/** "A", "A and B", or "A, B, and C". */
export const listAnd = (a: string[]): string => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')}, and ${a[a.length - 1]}`);

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Why this morning doesn't count (empty = it does). Checked right after the team has worked. */
function missingToday(s: GameState, short: Set<string>, unpaid: string[], sales: number, costs: number): string[] {
  const out: string[] = [];
  const owned = roomsOwned(s);
  for (const [building, need] of Object.entries(LAND.racks)) {
    const have = owned.filter((r) => r.replace(/\d+$/, '') === building).length;
    if (have < need) out.push(`${room(building).short}: ${plural(have, 'rack')}, and it needs ${need}. Buy more at the building.`);
  }
  if (!owned.includes('mine') || !owned.includes('mine2')) out.push('The mine needs its tunnel and gallery open.');
  for (const p of places(s)) {
    const racks = owned.filter((r) => STAFF.places[p.id].rooms.includes(r));
    if (!growerAt(s, p.id)) out.push(`${p.short}: no grower. Hire one at the job board.`);
    const free = racks.filter((r) => !s.land?.orders[r]);
    if (free.length) out.push(`${p.short}: ${listAnd(free.map((r) => room(r).short))} ${free.length === 1 ? 'has' : 'have'} no standing order. Set one inside.`);
    const spots = racks.filter((r) => s.land?.orders[r]).flatMap((r) => spotsIn(s, r));
    const empty = spots.filter((i) => !s.grows[i]).length;
    if (empty && growerAt(s, p.id)) out.push(`${p.short}: ${plural(empty, 'empty spot')}. ${short.has(p.id) ? 'The grower ran out of money for kits.' : 'The grower fills them next morning.'}`);
    const all = racks.flatMap((r) => spotsIn(s, r)).map((i) => s.grows[i]);
    const ripe = all.filter((g) => g?.stage === 'ready' && !(species(g.speciesId).ripens && pickPortobellos(s) && ['perfect', 'old'].includes(readyPhase(g)))).length;
    if (ripe) out.push(`${p.short}: ${plural(ripe, 'ripe bag')} left. A picker would get them.`);
    const moldy = all.filter((g) => g?.contamination).length;
    if (moldy) out.push(`${p.short}: mold on ${plural(moldy, 'bag')}. A cleaner would catch it.`);
  }
  if (unpaid.length) out.push(`${listAnd(unpaid)} couldn't be paid.`);
  if (sales < costs || sales <= 0) {
    const bare = owned.filter((r) => { const gear = gearRunning(s, r); return !ROOMS[r].steadyF && (!gear.humidity || !gear.air); });
    const why = bare.length ? ` ${listAnd(bare.map((r) => room(r).short))} ${bare.length === 1 ? 'has' : 'have'} no ${bare.some((r) => boxedGear(s, r).length) ? 'installed ' : ''}climate gear, so little grows there.` : '';
    out.push(`Shop sales ($${sales}) didn't cover wages and supplies ($${costs}).${why}`);
  }
  return out;
}

// ---------- The morning ----------

/** One grower's morning: clear old packs, plant every spot on the racks with a standing order, turn the heap. */
function grow(s: GameState, place: string): { planted: number; supplies: number; short: boolean } {
  let planted = 0, spent = 0, short = false;
  for (const r of STAFF.places[place].rooms) {
    const want = s.land?.orders[r];
    if (!want) continue;
    for (const i of spotsIn(s, r)) {
      const g = s.grows[i];
      if (g && g.stage !== 'spent' && g.stage !== 'lost') continue;
      if (g) {
        // Ruined packs never go on the heap
        const sup = supplies(s);
        if (g.stage === 'spent') sup.heap = Math.min(heapMax(s), sup.heap + 1);
        s.grows[i] = null;
      }
      if (speciesLock(s, want)) continue;
      if ((s.kitStock[want] ?? 0) > 0) s.kitStock[want]--;
      else {
        const cost = wagonPrice(want);
        if (s.money < cost) { short = true; continue; }
        s.money -= cost;
        spent += cost;
      }
      s.grows[i] = newKit(want);
      addCompost(s, want, i);
      planted++;
    }
  }
  const sup = supplies(s);
  if (sup.heap > 0) sup.heapTurned = true;
  return { planted, supplies: spent, short };
}

/** The whole team's morning, in order: pickers and cleaners, then growers, the driver, and the manager. */
function crewMorning(s: GameState): string[] {
  const crew = hired(s);
  const lines: string[] = [];
  const unpaid: string[] = [];
  const short = new Set<string>();
  const problems: string[] = []; // lines the manager still passes on
  let wages = 0, spent = 0, planted = 0;
  for (const h of crew.filter((x) => person(x.id)?.role !== 'grower')) {
    const wage = wageFor(s, h);
    const line = shift(s, h);
    if (!line) continue;
    lines.push(line);
    if (h.off) { unpaid.push(person(h.id)!.name); problems.push(line); } else wages += wage;
    if (line.includes('They missed')) problems.push(line);
  }
  for (const h of crew.filter((x) => person(x.id)?.role === 'grower')) {
    const p = person(h.id)!;
    const wage = wageFor(s, h);
    h.off = s.money < wage;
    if (h.off) {
      unpaid.push(p.name);
      problems.push(`${p.name} took the day off: you couldn't pay the $${wage} wage.`);
      lines.push(problems[problems.length - 1]);
      continue;
    }
    s.money -= wage;
    wages += wage;
    h.daysWorked++;
    const did = grow(s, h.place);
    planted += did.planted;
    spent += did.supplies;
    const where = STAFF.places[h.place].name;
    lines.push(`${p.name} (grower, ${where}) ${did.planted ? `planted ${plural(did.planted, 'spot')}` : 'had nothing to plant'}. Paid $${wage}${did.supplies ? `, plus $${did.supplies} for delivered kits` : ''}.`);
    // Boxed gear does nothing, so the bags would fail and the grower would keep buying more
    const boxed = STAFF.places[h.place].rooms.some((r) => s.land?.orders[r] && boxedGear(s, r).some((i) => i.autoHumidity || i.autoFreshAir));
    if (boxed) {
      problems.push(`${p.name} says the gear at ${where} is still in its box. Go in and install it, or the bags may dry out.`);
      lines.push(problems[problems.length - 1]);
    }
    if (did.short) {
      short.add(h.place);
      problems.push(`${p.name} ran out of money for kits at ${where}.`);
      lines.push(problems[problems.length - 1]);
    }
  }
  const l = s.land;
  if (!l) return lines;
  let sales = 0;
  const driver = person(l.driver ?? '');
  if (driver) {
    if (s.money < driver.wage) {
      unpaid.push(driver.name);
      problems.push(`${driver.name} took the day off: you couldn't pay the $${driver.wage} wage.`);
      lines.push(problems[problems.length - 1]);
    } else {
      s.money -= driver.wage;
      wages += driver.wage;
      sales = deliver(s);
      const held = heldToday(s, driver.name);
      if (held) problems.push(held); // (the manager passes this on, too)
      lines.push(sales ? `${driver.name} delivered to the shops: $${sales} to you after their cut. Paid $${driver.wage}.` : `${driver.name} had nothing to deliver. Paid $${driver.wage}.`);
      if (held) lines.push(held);
    }
  }
  refreshLand(s);
  const boss = managing(s) ? person(l.manager!) : undefined;
  if (!boss) return lines;
  if (s.money < LAND.managerPay) {
    l.missing = [`${boss.name} couldn't be paid as manager.`];
    return [...lines, `${boss.name} didn't manage today: you couldn't pay the extra $${LAND.managerPay}.`];
  }
  s.money -= LAND.managerPay;
  wages += LAND.managerPay;
  // The manager books a deep clean before an auditor's visit
  const offer = deepCleanOffer(s);
  if (offer && !offer.booked && s.money >= offer.price) { bookDeepClean(s); problems.push(`Booked a deep clean for ${offer.who}'s auditor ($${offer.price}).`); }
  l.missing = missingToday(s, short, unpaid, sales, wages + spent);
  let verdict: string;
  if (l.missing.length) verdict = `Today didn't run itself. ${l.missing[0]}`;
  else {
    l.days++;
    l.profits = [...l.profits, sales - wages - spent].slice(-LAND.days);
    verdict = l.days <= LAND.days ? `The farm ran itself today (${l.days} of ${LAND.days}).` : 'The farm ran itself today.';
  }
  // One short report instead of everyone's
  return [`${boss.name} (manager): ${verdict} Planted ${planted}, sales $${sales}, wages and supplies $${wages + spent}.`, ...problems];
}
onMorning(crewMorning);

// ---------- The boat ----------

/** The boat can cross once the island has appeared, it's repaired, and the farm has run itself. After your first trip it always can. */
export const canSail = (s: GameState): boolean => !!s.island || (!!s.islandSighted && !!s.land?.boat && s.land.days >= LAND.days);

/** What the farm pays for each night away: the average profit of the last days that ran themselves. Undefined with none yet. */
export function nightlyPay(s: GameState): number | undefined {
  const p = s.land?.profits ?? [];
  return p.length ? Math.max(LAND.minNightly, Math.round(p.reduce((a, b) => a + b, 0) / p.length)) : undefined;
}

export function repairBoat(s: GameState): string {
  if (s.land?.boat) return 'The boat is already repaired.';
  if (s.money < LAND.boatRepair) return `You need $${LAND.boatRepair - s.money} more to repair the boat.`;
  s.money -= LAND.boatRepair;
  land(s).boat = true;
  const msg = 'New planks, fresh tar, and a patched sail. Your boat is ready.';
  log(s, msg);
  return msg;
}

// ---------- The Goals checklist ----------

export interface SailLine { done: boolean; text: string }

/** "Sail to the island": every step, and what's still missing. */
export function sailChecklist(s: GameState): SailLine[] {
  const l = land(s);
  const spots = places(s);
  const growers = spots.filter((p) => growerAt(s, p.id)).length;
  const owned = roomsOwned(s);
  const built = Object.entries(LAND.racks).every(([b, need]) => owned.filter((r) => r.replace(/\d+$/, '') === b).length >= need) && owned.includes('mine') && owned.includes('mine2');
  const racks = owned.filter((r) => !!placeOfRoom(r));
  const ordered = racks.filter((r) => l.orders[r]).length;
  const got = Object.values(s.cave?.harvested ?? {}).filter((n) => n > 0).length;
  const driver = person(l.driver ?? '');
  const boss = person(l.manager ?? '');
  return [
    { done: built, text: `${LAND.racks.shed} racks in the shed, loft, log yard, and barn; mine gallery open` },
    { done: growers === spots.length, text: `A grower in every place (${growers} of ${spots.length})` },
    { done: ordered === racks.length, text: `A standing order on every rack (${ordered} of ${racks.length})` },
    { done: stockedEnough(s), text: `Shops stocked: ${kg(LAND.stock.grams)} in ${LAND.stock.kinds} kinds, sold in one go (${Math.min(l.stocked.length, LAND.stock.towns)} of ${LAND.stock.towns} towns)` },
    { done: !!driver, text: driver ? `${driver.name} drives for you` : 'Hire a driver at the job board' },
    { done: managing(s), text: managing(s) ? `${boss!.name} is your manager` : boss ? `Walk ${boss.name} round every place in one day` : 'Choose a manager at the job board' },
    { done: l.days >= LAND.days, text: `Days the farm ran itself (${Math.min(l.days, LAND.days)} of ${LAND.days})` },
    { done: got >= 5, text: `Five made-up mushrooms grown (${got} of 5)` },
    { done: !!l.boat || !!s.island, text: l.boat || s.island ? 'Your boat is ready on the Port Bellows dock' : `Repair the old boat on the Port Bellows dock ($${LAND.boatRepair.toLocaleString('en-US')})` },
  ];
}
