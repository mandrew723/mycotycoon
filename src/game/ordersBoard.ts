// The Orders page (Andrew, 19 Dec): every open order in one list, with how much of it you already have in the
// basket, how much is on its way from what's growing now, and how much is still left to grow.
// Nothing here changes the game: it only reads the basket and the grow spots.
import { compostFactor, room, roomOf, species } from './growLogic';
import { orderPay, weekday, activeOrder, countsForOrder } from './orders';
import { auditNotices, contract, contractBonus, contractOffer, contractOrder, contractPriceText, weeklyOrder } from './towns';
import { fresh } from './melt';
import { suitFactor } from './gear';
import { plate, plateOrder } from './lab';
import type { BasketLot, GameState, Grade } from './types';

export interface OrderRow {
  from: string;
  town: string;
  speciesId: string;
  speciesName: string;
  grams: number; // what the order asks for
  gradeText: string; // "grade B or better"
  dueDay: number;
  daysLeft: number;
  dueText: string; // "Saturday (day 12), in 3 days"
  payText: string; // "$62" or "full price +10%"
  have: number; // grams in the basket that count (best grades first, shared out between orders in turn)
  onTheWay: number; // grams from bags you're growing now that should be ready before it's due
  late: number; // grams from bags that will be ready, but after it's due
  stillToGrow: number; // what's left after the basket and the bags that will make it in time
  kitsToStart: number; // about how many more kits to start to cover that
  kitDays: number; // days a new kit takes to give its first harvest
  kitMakesIt: boolean; // a kit started today would be ready by the due day
  kitInStock: number; // kits of this mushroom you already own and haven't started
  note: string; // a short line saying what to do
}

const grade = (q: number, sp: { harvest: { gradeA: number; gradeB: number } }): Grade => (q >= sp.harvest.gradeA ? 'A' : q >= sp.harvest.gradeB ? 'B' : 'C');

/** Days until a growing bag can be picked (0 = it can be picked now), and how much that harvest will weigh. */
function nextHarvest(g: NonNullable<GameState['grows'][number]>, roomFactor: number): { days: number; grams: number; grade: Grade } | undefined {
  const sp = species(g.speciesId);
  let days = 0;
  let flush = g.flush;
  switch (g.stage) {
    case 'ready': break;
    case 'fruiting': days = Math.max(0, sp.fruitDays - g.daysInStage); break;
    case 'pinning': days = Math.max(0, sp.pinDays - g.daysInStage) + sp.fruitDays; break;
    case 'colonizing': days = Math.max(0, sp.colonizeDays - g.daysInStage) + sp.pinDays + sp.fruitDays; break;
    case 'resting': days = Math.max(0, sp.restDays - g.daysInStage) + sp.pinDays + sp.fruitDays; flush++; break;
    default: return undefined; // spent or lost
  }
  const f = sp.flushYield[flush];
  if (f === undefined) return undefined; // no more flushes
  const grams = Math.round((sp.baseYieldGrams * f * (g.quality / 100) * compostFactor(g) * roomFactor * suitFactor(g, sp)) / 5) * 5;
  return { days, grams, grade: grade(g.quality, sp) };
}

/** The first harvest a new kit would give, and how long it takes. */
function kitFacts(speciesId: string) {
  const sp = species(speciesId);
  return { days: sp.colonizeDays + sp.pinDays + sp.fruitDays, grams: Math.round((sp.baseYieldGrams * (sp.flushYield[0] ?? 1) * 0.9) / 5) * 5 };
}

interface Raw { sameDay?: boolean; from: string; town: string; speciesId: string; grams: number; minGrade: Grade; dueDay: number; payText: string }

/** Every open order, in the order the game keeps mushrooms back for them (Marge, Tess, Gus). */
export function orderRows(s: GameState): OrderRow[] {
  const raws: Raw[] = [];
  const a = activeOrder(s);
  if (a) raws.push({ from: a.cfg.from, town: 'Port Bellows', speciesId: a.cfg.speciesId, grams: a.cfg.grams, minGrade: a.cfg.minGrade, dueDay: a.order.dueDay, payText: `$${orderPay(a.cfg)}` });
  const w = weeklyOrder(s);
  if (w) raws.push({ from: w.cfg.from, town: 'Saltmere', speciesId: w.cfg.speciesId, grams: w.cfg.grams, minGrade: w.cfg.minGrade, dueDay: w.dueDay, payText: `$${orderPay(w.cfg)}` });
  const pl = plate(s);
  if (pl && plateOrder(s)) raws.push({ from: pl.cfg.from, town: 'Saltmere', speciesId: pl.cfg.speciesId, grams: pl.cfg.grams, minGrade: pl.cfg.minGrade, dueDay: pl.dueDay, payText: `$${orderPay(pl.cfg)}`, sameDay: true });
  const k = contract(s);
  const co = contractOrder(s);
  if (k && co) {
    const bonus = contractBonus(s);
    raws.push({ from: co.from, town: 'Hollis Bend', speciesId: co.speciesId, grams: co.grams, minGrade: co.minGrade, dueDay: k.dueDay, payText: `${contractPriceText(k.speciesId)}${bonus ? ` +${Math.round(bonus * 100)}%` : ''}` });
  }

  // Share the basket out the same way the game keeps mushrooms back: each order takes the best grades that fit it.
  let pool: BasketLot[] = s.basket.map((l) => ({ ...l }));
  const rows: OrderRow[] = [];
  const growing = new Map<string, ReturnType<typeof nextHarvest>[]>();
  s.grows.forEach((g, i) => {
    if (!g) return;
    const h = nextHarvest(g, room(roomOf(s, i)).harvestFactor ?? 1);
    if (!h) return;
    const key = g.speciesId;
    growing.set(key, [...(growing.get(key) ?? []), h]);
  });
  const claimed = new Set<ReturnType<typeof nextHarvest>>(); // a bag's harvest only counts toward one order
  for (const r of raws) {
    let need = r.grams;
    for (const lot of [...pool].sort((x, y) => x.grade.localeCompare(y.grade))) {
      if (need <= 0) break;
      if (!countsForOrder(lot, r) || (r.sameDay && !fresh(s, lot))) continue;
      const take = Math.min(lot.grams, need);
      lot.grams -= take;
      need -= take;
    }
    pool = pool.filter((l) => l.grams > 0);
    const have = r.grams - need;
    const daysLeft = r.dueDay - s.day;
    let onTheWay = 0;
    let late = 0;
    let bags = growing.get(r.speciesId) ?? [];
    if (r.sameDay) {
      // Only one day's picking counts: the best day before it's due (today's adds to what you've already picked today)
      const ready = bags.filter((h) => h && h.days <= daysLeft && h.grade <= r.minGrade);
      const onDay = (d: number) => ready.filter((h) => h!.days === d).reduce((n, h) => n + h!.grams, d === 0 ? have : 0);
      const best = [...new Set(ready.map((h) => h!.days))].sort((a, b) => onDay(b) - onDay(a) || a - b)[0];
      bags = ready.filter((h) => h!.days === best);
    }
    for (const h of bags) {
      if (!h || claimed.has(h) || h.grade > r.minGrade) continue; // 'A' < 'B' < 'C': a worse grade than asked doesn't count
      if (have + onTheWay >= r.grams) break;
      claimed.add(h);
      if (h.days <= daysLeft) onTheWay += h.grams;
      else late += h.grams;
    }
    const still = Math.max(0, r.grams - have - onTheWay);
    const kit = kitFacts(r.speciesId);
    const makes = kit.days <= daysLeft;
    const kitsToStart = still > 0 ? Math.ceil(still / kit.grams) : 0;
    const name = species(r.speciesId).name.toLowerCase();
    const inStock = s.kitStock?.[r.speciesId] ?? 0;
    let note: string;
    if (have >= r.grams) note = 'You have enough in the basket. Deliver it!';
    else if (still <= 0) note = 'Enough is on its way. Keep those bags healthy and pick them in time.';
    else if (!makes && late > 0) note = `Short, and a new kit takes ~${kit.days} days (due in ${Math.max(0, daysLeft)}). Pick what's growing the moment it's ready.`;
    else if (!makes) note = `A new kit takes ~${kit.days} days but it's due in ${Math.max(0, daysLeft)}: too late to start from scratch. Buy or grow ahead next time.`;
    else note = `Start about ${kitsToStart} more ${name} kit${kitsToStart === 1 ? '' : 's'} today (~${kit.days} days to the first harvest).${inStock ? ` You have ${inStock} unstarted.` : ''}`;
    if (r.sameDay) note = have >= r.grams ? 'Take it to her today: it has to be picked and delivered on the same day.' : `Only one day's picking counts, so start about ${Math.ceil(r.grams / kit.grams)} kits on the same day. Yesterday's don't count.`;
    rows.push({
      from: r.from, town: r.town, speciesId: r.speciesId, speciesName: species(r.speciesId).name, grams: r.grams,
      gradeText: r.minGrade === 'A' ? 'grade A' : r.minGrade === 'C' ? 'any grade' : `grade ${r.minGrade} or better`,
      dueDay: r.dueDay, daysLeft, dueText: `${weekday(r.dueDay)} (day ${r.dueDay}), ${daysLeft <= 0 ? 'today' : daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`}`,
      payText: r.payText, have, onTheWay, late, stillToGrow: still, kitsToStart, kitDays: kit.days, kitMakesIt: makes, kitInStock: inStock, note,
    });
  }
  return rows;
}

/** What to say when there are no open orders. */
export function noOrdersText(s: GameState): string {
  const lines = [];
  if (s.totalEarned <= 0) lines.push('Marge, at the next stall in Port Bellows, asks for mushrooms once you\'ve made your first sale.');
  else lines.push('Marge will ask again in a few days.');
  if (s.owned.includes('guide_chestnut')) lines.push('Tess at the Saltmere café starts a weekly chestnut order when you visit her.');
  if (s.towns?.hollisbend?.certified && !contractOffer(s)) lines.push('Gus at the Hollis Bend grocer offers a new contract on Mondays.');
  if (s.towns?.cinderridge?.menu?.done) lines.push('Bea asks for a new tasting menu every Monday.');
  lines.push(...auditNotices(s));
  return lines.join(' ');
}
