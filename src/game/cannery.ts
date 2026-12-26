// The old cannery on the Port Bellows dock: turn mushrooms into dried packs, teas and broth,
// then sell them at the apothecary. All numbers live in src/data/cannery.json (prices of the
// building and its gear in economy.json, 'soldAt': 'cannery').
import canneryData from '../data/cannery.json';
import { advanceClock, clockText, log, onMorning } from './growLogic';
import { speciesName } from './forage';
import { splitForOrder } from './economy';
import { today } from './weather';
import { demandScale } from './townLevels';
import { kg } from './towns';
import type { BasketLot, ChoreStep, GameState, Grade } from './types';

export interface Recipe {
  id: string;
  frame: number; // picture in products.png
  name: string;
  short: string;
  kind: 'dry' | 'tea' | 'infuse';
  speciesId: string;
  speciesIds?: string[]; // any of these will do (truffle oil); 'speciesId' is the one pictured
  what?: string; // what to call the ingredient ('truffle')
  art?: string; // a picture of its own, instead of a frame in products.png
  grams: number;
  supplies: number;
  makes: number;
  days: number;
  price: number;
  lore: string;
}
export type StationKind = Recipe['kind'];
interface Station { id: string; name: string; kind: StationKind; needs: string }
interface CanneryConfig {
  gradeMultiplier: Record<Grade, number>;
  dampWeather: string[];
  dampChance: number;
  stations: Station[];
  recipes: Recipe[];
  loadMinutes: number;
  ovenDaysSaved: number;
  steps: Record<StationKind, ChoreStep[]>;
  apothecary: {
    name: string; owner: string; openHour: number; closeHour: number; overflowFactor: number;
    weeklyMax: Record<string, number>; hello: string; noLicence: string; noCannery: string; thanks: string[]; note: string;
  };
}

export const CAN = canneryData as unknown as CanneryConfig;
export const APO = CAN.apothecary;
const GRADES: Grade[] = ['A', 'B', 'C'];

export function owns(s: GameState) {
  return s.owned.includes('cannery_buy');
}
export function licensed(s: GameState) {
  return s.owned.includes('kitchen_licence');
}
export function hasOven(s: GameState) {
  return s.owned.includes('cannery_oven');
}
/** Nights a recipe takes to finish: the drying oven saves a night on dried packs (never less than one). */
export function nightsFor(s: GameState, r: Recipe): number {
  return r.kind === 'dry' && hasOven(s) ? Math.max(1, r.days - CAN.ovenDaysSaved) : r.days;
}
/** Nights a dried pack takes right now (all dried recipes take the same). */
export function dryNights(s: GameState): number {
  const r = CAN.recipes.find((x) => x.kind === 'dry');
  return r ? nightsFor(s, r) : 1;
}
export function recipe(id: string): Recipe | undefined {
  return CAN.recipes.find((r) => r.id === id);
}

function batches(s: GameState) {
  s.cannery ??= { batches: {} };
  return s.cannery.batches;
}

/** The stations you've bought (the drying rack and tea table come with the cannery). */
export function stations(s: GameState): Station[] {
  return CAN.stations.filter((st) => s.owned.includes(st.needs));
}

export type StationState =
  | { state: 'empty' }
  | { state: 'working'; recipe: Recipe; readyDay: number; grade: Grade }
  | { state: 'ready'; recipe: Recipe; grade: Grade };

export function stationState(s: GameState, id: string): StationState {
  const b = batches(s)[id];
  const r = b && recipe(b.recipeId);
  if (!b || !r) return { state: 'empty' };
  return s.day >= b.readyDay ? { state: 'ready', recipe: r, grade: b.grade } : { state: 'working', recipe: r, readyDay: b.readyDay, grade: b.grade };
}

/** Grams of a mushroom in the basket that a recipe may use (never the share kept back for orders). */
export function gramsFor(s: GameState, r: Recipe): number {
  return usable(s, r).reduce((n, l) => n + l.grams, 0);
}

/** The basket lots a recipe can take. Melting mushrooms are no good, except truffles, which only need to be still fresh. */
function usable(s: GameState, r: Recipe): BasketLot[] {
  const ids = r.speciesIds ?? [r.speciesId];
  return splitForOrder(s).sell.filter((l) => ids.includes(l.speciesId) && (r.speciesIds || !l.pickedAt));
}

export const ingredient = (r: Recipe): string => r.what ?? speciesName(r.speciesId).toLowerCase();

/** The recipes a station can make, and whether you have enough mushrooms for each. */
export function recipesFor(s: GameState, kind: StationKind) {
  return CAN.recipes.filter((r) => r.kind === kind).map((r) => ({ recipe: r, have: gramsFor(s, r) }));
}

/** Same kind of mushroom lot: interchangeable when taking grams out of the basket. */
const lotKey = (l: BasketLot) => `${l.speciesId}:${l.grade}:${(l.priceFactor ?? 1) > 1}:${!!l.wild}`;

/**
 * Picks the mushrooms a batch uses: lowest grades first, so leftovers and grade C turn into products,
 * and never the share kept back for orders. With `commit` they come out of the basket.
 * Returns the batch's grade (the average of what went in), or undefined if there isn't enough.
 */
function takeLowestFirst(s: GameState, r: Recipe, commit: boolean): Grade | undefined {
  const free = usable(s, r)
    .sort((a, b) => b.grade.localeCompare(a.grade));
  if (free.reduce((n, l) => n + l.grams, 0) < r.grams) return undefined;
  let need = r.grams;
  let score = 0;
  const taken: BasketLot[] = [];
  for (const lot of free) {
    if (need <= 0) break;
    const take = Math.min(lot.grams, need);
    need -= take;
    score += take * GRADES.indexOf(lot.grade);
    taken.push({ ...lot, grams: take });
  }
  if (commit) {
    for (const t of taken) {
      let left = t.grams;
      for (const lot of s.basket) {
        if (left <= 0) break;
        if (lotKey(lot) !== lotKey(t)) continue;
        const take = Math.min(left, lot.grams);
        lot.grams -= take;
        left -= take;
      }
    }
    s.basket = s.basket.filter((l) => l.grams > 0);
  }
  return GRADES[Math.round(score / r.grams)];
}

export function previewGrade(s: GameState, r: Recipe): Grade | undefined {
  return takeLowestFirst(s, r, false);
}

/** Today is damp enough to spoil drying (rain or fog), and there's no dehumidifier. */
export function dampRisk(s: GameState): boolean {
  return CAN.dampWeather.includes(today(s).type) && (!s.owned.includes('cannery_dehumidifier') || !!s.boxed?.includes('cannery_dehumidifier'));
}

/** Can this recipe go in this station right now? Returns why not, or undefined if it can. */
export function cantLoad(s: GameState, stationId: string, r: Recipe): string | undefined {
  if (stationState(s, stationId).state !== 'empty') return 'That station is busy.';
  const have = gramsFor(s, r);
  if (have < r.grams) return `You need ${kg(r.grams)} of ${ingredient(r)} (you have ${kg(have)}).`;
  if (s.money < r.supplies) return `You need $${r.supplies} for ${r.kind === 'dry' ? 'bags' : r.kind === 'tea' ? 'boxes' : 'olive oil'}.`;
  if (s.minutes + CAN.loadMinutes > 24 * 60) return 'Too late in the day to start a batch.';
  return undefined;
}

/** Load a batch (after its mini-game). Returns the message and whether it got to bedtime. */
export function load(s: GameState, stationId: string, recipeId: string): { message: string; bedtime: boolean } {
  const r = recipe(recipeId);
  if (!r) return { message: 'Nothing happens.', bedtime: false };
  const why = cantLoad(s, stationId, r);
  if (why) return { message: why, bedtime: false };
  const grade = takeLowestFirst(s, r, true)!;
  s.money -= r.supplies;
  const damp = r.kind === 'dry' && dampRisk(s);
  batches(s)[stationId] = { recipeId, grade, readyDay: s.day + nightsFor(s, r), ...(damp ? { damp: true } : {}) };
  const bedtime = advanceClock(s, CAN.loadMinutes);
  const nights = nightsFor(s, r);
  const when = nights === 1 ? 'tomorrow morning' : `in ${nights} days`;
  const warn = damp ? ' It\'s a damp day: the batch might pick up a little mold while it dries. A dehumidifier would stop that.' : '';
  const message = `You load ${kg(r.grams)} of ${ingredient(r)} for ${r.name.toLowerCase()} ($${r.supplies} of supplies, ${CAN.loadMinutes} min). Ready ${when}, about grade ${grade}.${warn}`;
  log(s, message);
  return { message, bedtime };
}

/** Take a finished batch off its station and into the pantry. */
export function collect(s: GameState, stationId: string): string {
  const st = stationState(s, stationId);
  if (st.state !== 'ready') return 'Nothing ready yet.';
  delete batches(s)[stationId];
  addToPantry(s, st.recipe.id, st.grade, st.recipe.makes);
  const msg = `You pack up ${st.recipe.makes > 1 ? `${st.recipe.makes} × ` : ''}${st.recipe.name.toLowerCase()} (grade ${st.grade}) and put it in your pantry. Sell it at ${APO.name}.`;
  log(s, msg);
  return msg;
}

function addToPantry(s: GameState, recipeId: string, grade: Grade, count: number) {
  s.pantry ??= [];
  const p = s.pantry.find((x) => x.recipeId === recipeId && x.grade === grade);
  if (p) p.count += count;
  else s.pantry.push({ recipeId, grade, count });
}

export function pantryCount(s: GameState): number {
  return (s.pantry ?? []).reduce((n, p) => n + p.count, 0);
}

/** Overnight: damp batches may drop a grade, and anything finished says so in the morning report. */
onMorning((s) => {
  const lines: string[] = [];
  for (const [id, b] of Object.entries(s.cannery?.batches ?? {})) {
    const r = recipe(b.recipeId);
    if (!r || s.day !== b.readyDay) continue;
    if (b.damp) {
      delete b.damp;
      if (Math.random() < CAN.dampChance && b.grade !== 'C') {
        b.grade = GRADES[GRADES.indexOf(b.grade) + 1];
        lines.push(`Cannery: the damp got into the ${r.short.toLowerCase()} batch. It's grade ${b.grade} now. A dehumidifier keeps the drying room dry.`);
        continue;
      }
    }
    const st = CAN.stations.find((x) => x.id === id);
    lines.push(`Cannery: the ${r.short.toLowerCase()} on the ${st?.name.toLowerCase() ?? 'station'} is ready (grade ${b.grade}). Collect it at the cannery.`);
  }
  return lines;
});

// ---------- The apothecary ----------

export function apoOpen(minutes: number) {
  return minutes >= APO.openHour * 60 && minutes < APO.closeHour * 60;
}
export function apoHours() {
  return `${clockText(APO.openHour * 60)} to ${clockText(APO.closeHour * 60)}`;
}

/** Monday to Sunday: day 1 is a Monday. */
function week(day: number) {
  return Math.floor((day - 1) / 7);
}

function soldThisWeek(s: GameState) {
  if (!s.apothecary || s.apothecary.week !== week(s.day)) s.apothecary = { week: week(s.day), sold: {} };
  return s.apothecary.sold;
}

/** How many more of a product the apothecary takes at full price this week. */
export function fullPriceLeft(s: GameState, recipeId: string): number {
  // Ida takes more as Port Bellows grows: 25% more per town level, the same as the markets
  const max = Math.round((APO.weeklyMax[recipeId] ?? 0) * demandScale(s, 'port_bellows'));
  return Math.max(0, max - (soldThisWeek(s)[recipeId] ?? 0));
}

export function unitPrice(recipeId: string, grade: Grade): number {
  return Math.round((recipe(recipeId)?.price ?? 0) * CAN.gradeMultiplier[grade]);
}

/** What selling `chosen` (counts per pantry row, keyed recipeId:grade) would earn, after this week's limits. */
export function priceProducts(s: GameState, chosen: Record<string, number>) {
  const left: Record<string, number> = {};
  let value = 0, count = 0, cheap = 0;
  // Best grades first get the full-price share
  const rows = [...(s.pantry ?? [])].sort((a, b) => a.grade.localeCompare(b.grade));
  for (const p of rows) {
    const n = Math.min(p.count, chosen[`${p.recipeId}:${p.grade}`] ?? 0);
    if (n <= 0) continue;
    left[p.recipeId] ??= fullPriceLeft(s, p.recipeId);
    const full = Math.min(n, left[p.recipeId]);
    left[p.recipeId] -= full;
    const each = unitPrice(p.recipeId, p.grade);
    value += each * full + each * (n - full) * APO.overflowFactor;
    count += n;
    cheap += n - full;
  }
  return { value: Math.round(value), count, cheap };
}

export function sellProducts(s: GameState, chosen: Record<string, number>): string {
  if (!licensed(s)) return APO.noLicence;
  if (!apoOpen(s.minutes)) return `${APO.name} is closed. It's open ${apoHours()}.`;
  const { value, count, cheap } = priceProducts(s, chosen);
  if (count <= 0) return 'Pick what to sell first.';
  const sold = soldThisWeek(s);
  for (const p of s.pantry ?? []) {
    const n = Math.min(p.count, chosen[`${p.recipeId}:${p.grade}`] ?? 0);
    p.count -= n;
    sold[p.recipeId] = (sold[p.recipeId] ?? 0) + n;
  }
  s.pantry = (s.pantry ?? []).filter((p) => p.count > 0);
  s.money += value;
  s.totalEarned += value;
  const thanks = APO.thanks[Math.floor(Math.random() * APO.thanks.length)];
  const glut = cheap ? ` Ida already had plenty of some, so ${cheap} went for less.` : '';
  const msg = `You sell ${count} product${count === 1 ? '' : 's'} for $${value}.${glut} ${thanks}`;
  log(s, msg);
  return msg;
}
