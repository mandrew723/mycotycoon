// Truffles and truffle pigs (Q-80, build brief step 2): the two groves, the rake, the home barn, pigs,
// pens, Dell's trailer and the hunt. All numbers and words are in src/data/truffles.json. Nothing about drawing here.
import data from '../data/truffles.json';
import MAPDATA from '../data/map.json';
import { ECON, advanceClock, log, onMorning } from './growLogic';
import { findConfig, forageState, recognizes, speciesName } from './forage';
import { stampPicked } from './melt';
import { recordWildPick } from './stats';
import { townLevel } from './townLevels';
import type { ChoreStep, GameState, Grade, Pig, TruffleSpot, TruffleState } from './types';

export type GroveId = 'firpasture' | 'orchard';
interface Grove { fromX: number; toX: number; fromY: number; toY: number; species: Record<string, number> }

export const TRUFFLES = data as unknown as {
  groveNames: Record<GroveId, string>;
  groves: Record<GroveId, Grove>;
  spots: number; growChance: number; rotDays: number; startDays: number;
  grams: Record<string, [number, number]>;
  beaOnly: string[];
  rake: { item: string; chance: number; minutes: number; unripeChance: number };
  barn: { price: number; stalls: number; level2Price: number; level2Stalls: number; level2TownLevel: number };
  pig: { price: number; trainDays: number; names: string[]; trainStep: ChoreStep };
  feedItem: string;
  pen: { price: number };
  trailer: { price: number; trailerScoops: number };
  hunt: { smell: number; findsPerDay: number; digSeconds: number; lateShare: number; dugDays: number };
  rested: { finds: number; days: number };
  words: Record<string, string>;
};

export const GROVE_IDS = Object.keys(TRUFFLES.groves) as GroveId[];
export const W = (key: string, vars: Record<string, string | number> = {}): string =>
  TRUFFLES.words[key].replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

export const isTruffle = (id: string): boolean => id in TRUFFLES.grams;

export function truffleState(s: GameState): TruffleState {
  return (s.truffles ??= {});
}

/** Which grove a map tile is in, if any. */
export function groveAt(x: number, y: number): GroveId | undefined {
  return GROVE_IDS.find((id) => { const g = TRUFFLES.groves[id]; return x >= g.fromX && x <= g.toX && y >= g.fromY && y <= g.toY; });
}

/** Tiles in a grove that a truffle can hide under: open ground you can stand on. */
function groundTiles(id: GroveId): [number, number][] {
  const g = TRUFFLES.groves[id];
  const rows = (MAPDATA as unknown as { rows: string[] }).rows;
  const out: [number, number][] = [];
  for (let y = g.fromY; y <= g.toY; y++) for (let x = g.fromX; x <= g.toX; x++) if ('.,*'.includes(rows[y]?.[x] ?? 'T')) out.push([x, y]);
  return out;
}

function spotsOf(s: GameState, id: GroveId): TruffleSpot[] {
  const t = truffleState(s);
  t.spots ??= {};
  if (!t.spots[id]) {
    const pool = groundTiles(id);
    const list: TruffleSpot[] = [];
    while (list.length < TRUFFLES.spots && pool.length) {
      const [x, y] = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      list.push({ x, y });
    }
    t.spots[id] = list;
  }
  return t.spots[id];
}

function rollSpecies(id: GroveId): string {
  const weights = Object.entries(TRUFFLES.groves[id].species);
  let roll = Math.random() * weights.reduce((n, [, w]) => n + w, 0);
  for (const [sp, w] of weights) { roll -= w; if (roll < 0) return sp; }
  return weights[weights.length - 1][0];
}

/** One morning in the groves: old truffles rot, new ones ripen. */
function growGroves(s: GameState, day: number) {
  for (const id of GROVE_IDS) for (const p of spotsOf(s, id)) {
    if (p.species && day - p.day! >= TRUFFLES.rotDays) { p.species = undefined; p.day = undefined; }
    if (p.species || (p.dugUntil ?? 0) > day) continue;
    if (Math.random() < TRUFFLES.growChance) { p.species = rollSpecies(id); p.day = day; }
  }
}

/** The first step into a grove: it has been quietly growing for a few days already. */
export function visitGroves(s: GameState): boolean {
  const t = truffleState(s);
  if (t.seen) return false;
  t.seen = true;
  for (let d = TRUFFLES.startDays - 1; d >= 0; d--) growGroves(s, s.day - d);
  log(s, 'You found the truffle groves below Cinder Ridge.');
  return true;
}

const near = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** The closest ripe truffle within 'reach' tiles (a king's move counts as one). */
export function ripeNear(s: GameState, grove: GroveId, x: number, y: number, reach: number): TruffleSpot | undefined {
  return spotsOf(s, grove).filter((p) => p.species && near(p.x, p.y, x, y) <= reach)
    .sort((a, b) => near(a.x, a.y, x, y) - near(b.x, b.y, x, y))[0];
}

/** Every ripe truffle (rakers can see scratch marks near them). */
export function ripeSpots(s: GameState): TruffleSpot[] {
  if (!s.truffles?.seen) return [];
  return GROVE_IDS.flatMap((id) => spotsOf(s, id).filter((p) => p.species));
}

function rollGrams(sp: string): number {
  const [lo, hi] = TRUFFLES.grams[sp];
  return Math.round((lo + Math.random() * (hi - lo)) / 5) * 5;
}

/** A truffle out of the ground: into the basket if you know it, otherwise to Wren first. Returns a line to add. */
function takeTruffle(s: GameState, sp: string, grams: number, grade: Grade): string {
  forageState(s);
  recordWildPick(s);
  if (sp === 'white_truffle') truffleState(s).white = true;
  if (recognizes(s, sp)) {
    s.found![sp] = (s.found![sp] ?? 0) + 1;
    s.basket.push(stampPicked(s, { day: s.day, speciesId: sp, grams, grade, wild: true }));
    return '';
  }
  s.finds!.push({ id: sp, grams, day: s.day, grade });
  return W('toWren');
}

/** The words for a truffle you've just dug: only named once you know it. */
function nameFor(s: GameState, sp: string): string {
  if (!recognizes(s, sp) && !s.found?.[sp]) return 'a truffle';
  const name = speciesName(sp).toLowerCase().replace('oregon', 'Oregon');
  return `${/^[aeio]/i.test(name) ? 'an' : 'a'} ${name}`;
}

// ---------- The rake ----------

export const hasRake = (s: GameState) => s.owned.includes(TRUFFLES.rake.item);

export function rake(s: GameState, x: number, y: number): { message: string; bedtime: boolean; found: boolean } {
  const grove = groveAt(x, y);
  if (!grove || !hasRake(s)) return { message: W('noRake'), bedtime: false, found: false };
  const p = ripeNear(s, grove, x, y, 1);
  const bedtime = advanceClock(s, TRUFFLES.rake.minutes);
  if (!p || Math.random() >= TRUFFLES.rake.chance) return { message: W('rakeNothing'), bedtime, found: false };
  const sp = p.species!;
  const grade: Grade = Math.random() < TRUFFLES.rake.unripeChance ? 'C' : 'B';
  const grams = rollGrams(sp);
  p.species = undefined;
  p.day = undefined;
  const extra = takeTruffle(s, sp, grams, grade);
  truffleState(s).raked = (truffleState(s).raked ?? 0) + 1;
  const message = W('rakeFind', { species: nameFor(s, sp), grams, grade }) + extra;
  log(s, message);
  return { message, bedtime, found: true };
}

// ---------- The barn and the pigs ----------

export const barnLevel = (s: GameState) => s.truffles?.barn ?? 0;
export const stalls = (s: GameState) => (barnLevel(s) >= 2 ? TRUFFLES.barn.level2Stalls : barnLevel(s) ? TRUFFLES.barn.stalls : 0);
export const pigs = (s: GameState): Pig[] => s.truffles?.pigs ?? [];
export const feedBin = (s: GameState) => s.truffles?.feed ?? 0;
export const hasPen = (s: GameState, grove: GroveId) => !!s.truffles?.pens?.includes(grove);
export const trough = (s: GameState, grove: GroveId) => s.truffles?.trough?.[grove] ?? 0;

export function addFeed(s: GameState, n: number) {
  truffleState(s).feed = feedBin(s) + n;
}

export function buildBarn(s: GameState): string {
  const t = truffleState(s);
  const b = TRUFFLES.barn;
  const level = barnLevel(s);
  if (level >= 2) return '';
  const price = level ? b.level2Price : b.price;
  if (level === 1) {
    const have = townLevel(s, 'cinderridge');
    if (have < b.level2TownLevel) return W('barnLevel2Lock', { level: b.level2TownLevel, have });
  }
  if (s.money < price) return `You need $${price - s.money} more.`;
  s.money -= price;
  t.barn = level + 1;
  const msg = level ? W('barnLevel2') : W('barnBuilt');
  log(s, msg);
  return msg;
}

export function buyPiglet(s: GameState): string {
  if (!barnLevel(s)) return W('farmNoBarn');
  if (pigs(s).length >= stalls(s)) return W('farmNone');
  if (s.money < TRUFFLES.pig.price) return `You need $${TRUFFLES.pig.price - s.money} more.`;
  s.money -= TRUFFLES.pig.price;
  const t = truffleState(s);
  t.pigs ??= [];
  const used = new Set(t.pigs.map((p) => p.name));
  const name = TRUFFLES.pig.names.find((n) => !used.has(n)) ?? TRUFFLES.pig.names[0];
  t.pigs.push({ id: t.pigs.reduce((n, p) => Math.max(n, p.id), 0) + 1, name, place: 'barn', arrivesDay: s.day + 1, trained: 0 });
  const msg = W('bought', { name });
  log(s, msg);
  return msg;
}

/** The next name on the list (names are picked, not typed, so it works the same on phone and computer). */
export function nextName(s: GameState, pig: Pig) {
  const names = TRUFFLES.pig.names;
  const used = new Set(pigs(s).filter((p) => p !== pig).map((p) => p.name));
  for (let i = 1; i <= names.length; i++) {
    const n = names[(names.indexOf(pig.name) + i) % names.length];
    if (!used.has(n)) { pig.name = n; truffleState(s).named = true; return; }
  }
}

export const arrived = (s: GameState, p: Pig) => s.day >= p.arrivesDay;
export const trained = (p: Pig) => p.trained >= TRUFFLES.pig.trainDays;
export const fed = (s: GameState, p: Pig) => p.fedDay === s.day;
export const canTrain = (s: GameState, p: Pig) => arrived(s, p) && p.place === 'barn' && !p.move && !trained(p) && p.lastTrained !== s.day;

/** After today's little game with the rag. */
export function train(s: GameState, p: Pig): string {
  if (!canTrain(s, p)) return '';
  p.trained++;
  p.lastTrained = s.day;
  const msg = trained(p) ? W('trained', { name: p.name }) : W('trainedDay', { name: p.name, n: p.trained, days: TRUFFLES.pig.trainDays });
  log(s, msg);
  return msg;
}

/** Gives a hungry pig its scoop now (from the bin at home, or the trough at its pen). */
export function feed(s: GameState, p: Pig): boolean {
  if (fed(s, p) || !arrived(s, p)) return false;
  const t = truffleState(s);
  if (p.place === 'barn') {
    if (feedBin(s) < 1) return false;
    t.feed = feedBin(s) - 1;
  } else {
    const g = p.place as GroveId;
    if (trough(s, g) < 1) return false;
    (t.trough ??= {})[g] = trough(s, g) - 1;
  }
  p.fedDay = s.day;
  return true;
}

/** Tops up a pen's trough from your feed bin. */
export function fillTrough(s: GameState, grove: GroveId): number {
  const n = Math.max(0, Math.min(TRUFFLES.trailer.trailerScoops - trough(s, grove), feedBin(s)));
  if (!n) return 0;
  const t = truffleState(s);
  t.feed = feedBin(s) - n;
  (t.trough ??= {})[grove] = trough(s, grove) + n;
  for (const p of pigs(s)) if (p.place === grove && !p.move) feed(s, p);
  return n;
}

export function buildPen(s: GameState, grove: GroveId): string {
  if (hasPen(s, grove)) return '';
  if (s.money < TRUFFLES.pen.price) return `You need $${TRUFFLES.pen.price - s.money} more.`;
  s.money -= TRUFFLES.pen.price;
  (truffleState(s).pens ??= []).push(grove);
  log(s, W('penBuilt'));
  return W('penBuilt');
}

export const placeName = (place: string) => (place === 'barn' ? 'your barn' : TRUFFLES.groveNames[place as GroveId].replace(/^The/, 'the'));

/** Books Dell's trailer: the pig is there next morning, and he brings feed to a pen. */
export function sendPig(s: GameState, p: Pig, to: 'barn' | GroveId): string {
  if (p.move) return W('moving', { name: p.name, where: `at ${placeName(p.move.to)}` });
  if (s.money < TRUFFLES.trailer.price) return `You need $${TRUFFLES.trailer.price - s.money} more for Dell's trailer.`;
  s.money -= TRUFFLES.trailer.price;
  p.move = { to, day: s.day + 1 };
  if (to !== 'barn') fillTrough(s, to);
  const msg = W('moving', { name: p.name, where: `at ${placeName(to)}` });
  log(s, msg);
  return msg;
}

// ---------- The hunt ----------

/** Days of the rested bonus left, today included (0 = none). It only counts at a pen. */
export const restedDays = (s: GameState, p: Pig) => (p.place === 'barn' ? 0 : Math.max(0, (p.restedUntil ?? 0) - s.day + 1));
const findsPerDay = (s: GameState, p: Pig) => (restedDays(s, p) ? TRUFFLES.rested.finds : TRUFFLES.hunt.findsPerDay);

/** The line about the bonus for a pig's card, or '' when there's nothing to say. */
export function restedLine(s: GameState, p: Pig): string {
  const { finds, days } = TRUFFLES.rested;
  if (p.place === 'barn') return p.rested ? W('restedHome', { finds, days }) : '';
  const left = restedDays(s, p);
  return left ? W('restedPen', { finds, days: left, s: left === 1 ? '' : 's' }) : '';
}

export const findsLeft = (s: GameState, p: Pig) => Math.max(0, findsPerDay(s, p) - (p.hunts?.day === s.day ? p.hunts.finds : 0));

/** Why this pig can't hunt right now, or undefined if it can. */
export function huntBlock(s: GameState, p: Pig): string | undefined {
  if (!arrived(s, p)) return `${p.name} arrives tomorrow.`;
  if (p.move) return `${p.name} is waiting for Dell's trailer.`;
  if (p.place === 'barn') return `${p.name} is at home. Have Dell drive her to the pen.`;
  if (!trained(p)) return `${p.name} isn't trained yet (${p.trained} of ${TRUFFLES.pig.trainDays} days).`;
  if (!fed(s, p)) return `${p.name} is hungry. Fill the trough first.`;
  if (findsLeft(s, p) <= 0) return `${p.name} is tired out for today.`;
  return undefined;
}

/** The player tapped Dig (or the timer ran out: 'left' is 0). */
export function dig(s: GameState, p: Pig, spot: TruffleSpot, left: number): { message: string; eaten: boolean } {
  const h = TRUFFLES.hunt;
  if (p.hunts?.day !== s.day) p.hunts = { day: s.day, finds: 0 };
  p.hunts.finds++;
  const sp = spot.species!;
  spot.species = undefined;
  spot.day = undefined;
  if (left <= 0) {
    spot.dugUntil = s.day + h.dugDays;
    const message = W('eaten', { name: p.name });
    log(s, message);
    return { message, eaten: true };
  }
  const grade: Grade = left > h.lateShare ? 'A' : 'B';
  const grams = rollGrams(sp);
  const extra = takeTruffle(s, sp, grams, grade);
  truffleState(s).pigFinds = (truffleState(s).pigFinds ?? 0) + 1;
  const message = W('found', { species: nameFor(s, sp), grams, grade }) + extra;
  log(s, message);
  return { message, eaten: false };
}

// ---------- Mornings ----------

onMorning((s) => {
  const t = s.truffles;
  if (!t?.seen) return [];
  growGroves(s, s.day);
  const lines: string[] = [];
  for (const p of t.pigs ?? []) {
    if (p.arrivesDay === s.day) lines.push(W('arrived', { name: p.name }));
    // Last night was spent at home: she's rested (before the trailer, which leaves this morning)
    if (p.place === 'barn' && p.arrivesDay < s.day) p.rested = true;
    if (p.move && s.day >= p.move.day) {
      p.place = p.move.to;
      lines.push(p.place === 'barn' ? W('movedBarn', { name: p.name }) : W('movedPen', { name: p.name, where: placeName(p.place) }));
      p.move = undefined;
    }
    // The bonus days start once she's at a pen, so the trailer day isn't wasted
    if (p.rested && p.place !== 'barn') {
      p.rested = false;
      p.restedUntil = s.day + TRUFFLES.rested.days - 1;
    }
    if (!arrived(s, p)) continue;
    if (!feed(s, p)) lines.push(W('hungry', { name: p.name }));
  }
  for (const l of lines) log(s, l);
  return lines;
});

/** Shop entry checks: pig feed only shows once there's a barn for it. */
export const feedOnSale = (s: GameState) => barnLevel(s) > 0;
export const feedPrice = () => ECON.shop.find((i) => i.id === TRUFFLES.feedItem)?.price ?? 0;
export const rakePrice = () => ECON.shop.find((i) => i.id === TRUFFLES.rake.item)?.price ?? 0;
export type Pig_ = Pig;
