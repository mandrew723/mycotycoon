// Your land (Andrew, 30 Dec, Q-90): where buildings stand, how big they've grown, what the crew is working on, and which
// plots of woods you've bought. Numbers and words are in src/data/yard.json; the screen is src/scenes/YardScene.ts.
import data from '../data/yard.json';
import mapData from '../data/map.json';
import { ECON, addSpots, log, onMorning, placeFactor, spotsIn, supplies } from './growLogic';
import { TRUFFLES, barnLevel, truffleState } from './truffles';
import type { GameState, ShedPlace, ShopItem, YardWork } from './types';

export interface Plot { id: string; name: string; box: [number, number, number, number]; about: string; find?: { text: string; money?: number; straw?: number; compost?: number } }
export const YARD = data as unknown as {
  plots: Plot[]; prices: number[]; days: Record<'shed' | 'move' | 'pigbarn', number>; moveFee: Record<'shed' | 'perRack' | 'pigbarn', number>;
  damp: { fromX: number; dryFactor: number; moldFactor: number }; crowded: { moldFactor: number };
  moreSheds: { id: string; name: string; price: number; rackPrices: number[] }[]; words: Record<string, string>;
};
export const W = (key: string, vars: Record<string, string | number> = {}) =>
  Object.entries(vars).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, String(v)), YARD.words[key] ?? '');

export interface Rect { x: number; y: number; w: number; h: number }
export interface Spot { x: number; y: number }
/** Something you can put down or move: a shed (by its id) or the pig barn. */
export type BuildingId = string;
interface Obj { id: string; sprite: string; x: number; y: number; w: number; h: number; door?: number[]; action?: string; label: string; prompt?: string; show?: string }
interface Base { rows: string[]; objects: Obj[] }

const MAP = mapData as unknown as Base;
/** Your land on the map: everything west of the river, south of the mossy woods. */
export const LAND = { x0: 0, y0: 21, x1: 20, y1: 44 };
const HOME: Spot = { x: 6, y: 28 }; // the square in front of the cabin
const ROAD: Spot = { x: 19, y: 34 }; // where the road leaves for the bridge
const OLD_SHED = MAP.objects.find((o) => o.id === 'shed')!;
const PIG = 'pigbarn';
const PIG_SIZE = 3;
export const MAX_RACKS = 5;
const WALK = new Set(['.', ',', '*', '=', 'b']);
const PLANTS = new Set(['T', 'u', 'o', 'm']);

export const yard = (s: GameState): NonNullable<GameState['yard']> => (s.yard ??= { plots: [], sheds: [], work: [] });
export const shedOf = (s: GameState, id: string): ShedPlace | undefined => yard(s).sheds.find((k) => k.id === id);
/** The buildings in the towns that also grow, by the id their racks are sold under. */
const TOWN_BUILDINGS: Record<string, string> = { barn: 'The big red barn', loft: 'The net loft', logyard: 'The log yard' };
export const shedName = (id: string): string => TOWN_BUILDINGS[id] ?? YARD.moreSheds.find((k) => k.id === id)?.name ?? 'The old shed';
/** The same in the middle of a sentence. */
export const shedNameIn = (id: string): string => shedName(id).replace(/^The /, 'the ');
/** Which shed a rack is in: "shed3" is in "shed", "shedb2" in "shedb". */
export const buildingOf = (roomId: string): string => roomId.replace(/\d+$/, '');
export const racksOf = (k: ShedPlace) => 1 + k.left + k.right;
/** Finished racks (one may still be going up). */
export const racksDone = (s: GameState, id: string) => [1, 2, 3, 4, 5].filter((n) => spotsIn(s, n === 1 ? id : `${id}${n}`).length > 0).length;

const shedRect = (k: Pick<ShedPlace, 'x' | 'y' | 'left' | 'right'>): Rect => ({ x: k.x - k.left, y: k.y, w: 2 + k.left + k.right, h: 2 });
const pigRect = (p: Spot): Rect => ({ x: p.x, y: p.y, w: PIG_SIZE, h: PIG_SIZE });
const inBox = (b: Plot['box'], x: number, y: number) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];

// ---------- Land ----------

export const plotOwned = (s: GameState, id: string) => id === 'clearing' || yard(s).plots.includes(id);
export const plotAt = (x: number, y: number): Plot | undefined => YARD.plots.find((p) => inBox(p.box, x, y));
const ownTile = (s: GameState, x: number, y: number) => { const p = plotAt(x, y); return !!p && plotOwned(s, p.id); };
/** What the next piece of land costs, whichever one you pick (undefined once you own it all). */
export const nextPlotPrice = (s: GameState): number | undefined => YARD.prices[yard(s).plots.length];

export function buyPlot(s: GameState, id: string): string {
  const p = YARD.plots.find((k) => k.id === id), price = nextPlotPrice(s);
  if (!p || plotOwned(s, id) || price === undefined) return '';
  if (s.money < price) return `You need $${price - s.money} more.`;
  s.money -= price;
  yard(s).plots.push(id);
  if (p.find?.money) s.money += p.find.money;
  if (p.find?.straw) supplies(s).straw += p.find.straw;
  if (p.find?.compost) supplies(s).compost += p.find.compost;
  const msg = `${p.name} is yours for $${price}. ${p.find?.text ?? ''}`.trim();
  log(s, msg);
  return msg;
}

/** The map's rows with your land cleared: bought plots lose their trees, and so does the ground under a building. */
export function groundRows(s: GameState): string[] {
  const rows = MAP.rows.map((r) => [...r]);
  const clear = (x: number, y: number) => { if (PLANTS.has(rows[y]?.[x])) rows[y][x] = (x * 7 + y * 5) % 6 === 0 ? ',' : '.'; };
  for (const p of YARD.plots) {
    if (p.id === 'clearing' || !plotOwned(s, p.id)) continue;
    for (let y = p.box[1]; y <= p.box[3]; y++) for (let x = p.box[0]; x <= p.box[2]; x++) clear(x, y);
  }
  for (const b of standing(s)) {
    for (let y = b.r.y; y < b.r.y + b.r.h; y++) for (let x = b.r.x; x < b.r.x + b.r.w; x++) clear(x, y);
    if (b.door) clear(b.door.x, b.door.y);
  }
  return rows.map((r) => r.join(''));
}

// ---------- What stands where ----------

interface Block { id: string; r: Rect; door?: Spot; building?: boolean }

/** Everything on your land that takes up ground: the cabin and signs, your buildings, and spots kept for a move. */
function standing(s: GameState): Block[] {
  const y = yard(s);
  const out: Block[] = MAP.objects.filter((o) => o.x <= LAND.x1 && o.y >= LAND.y0 && o.id !== 'shed' && o.id !== 'home-barn')
    .map((o) => ({ id: o.id, r: { x: o.x, y: o.y, w: o.w, h: o.h }, door: o.door && { x: o.door[0], y: o.door[1] }, building: o.id === 'cabin' }));
  for (const k of y.sheds) out.push({ id: k.id, r: shedRect(k), door: { x: k.x, y: k.y + 2 }, building: true });
  if (!shedOf(s, 'shed')) out.push({ id: 'shed', r: { x: OLD_SHED.x, y: OLD_SHED.y, w: 2, h: 2 }, door: { x: OLD_SHED.x, y: OLD_SHED.y + 2 }, building: true });
  if (y.pigbarn) out.push({ id: PIG, r: pigRect(y.pigbarn), door: { x: y.pigbarn.x + 1, y: y.pigbarn.y + PIG_SIZE }, building: true });
  for (const w of y.work) {
    if (w.what !== 'move' || w.x === undefined || w.y === undefined) continue;
    const to = { x: w.x, y: w.y };
    if (w.id === PIG) out.push({ id: PIG, r: pigRect(to), door: { x: to.x + 1, y: to.y + PIG_SIZE }, building: true });
    else out.push({ id: w.id, r: shedRect({ ...to, left: 0, right: racksOf(shedOf(s, w.id)!) - 1 }), door: { x: to.x, y: to.y + 2 }, building: true });
  }
  return out;
}

const hits = (a: Rect, x: number, y: number) => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h;
/** Side by side with no gap (corners don't count). */
function touching(a: Rect, b: Rect): boolean {
  const across = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), down = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return (across === 0 && down > 0) || (down === 0 && across > 0);
}

/** Checks spots against the land as it is now. Made once, then asked about many spots. */
export function checker(s: GameState, ignore: string) {
  const others = standing(s).filter((b) => b.id !== ignore);
  const rows = groundRows(s);
  const solid = (x: number, y: number) => others.some((b) => hits(b.r, x, y));
  const solids = new Set<number>();
  const key = (x: number, y: number) => y * 100 + x;
  for (let y = LAND.y0; y <= LAND.y1; y++) for (let x = LAND.x0; x <= LAND.x1; x++) if (solid(x, y)) solids.add(key(x, y));
  const doors = [HOME, ROAD, ...others.flatMap((b) => (b.door ? [b.door] : []))];
  const walk = (x: number, y: number, r: Rect, door: Spot) => x >= LAND.x0 && x <= LAND.x1 && y >= LAND.y0 && y <= LAND.y1
    && !hits(r, x, y) && !solids.has(key(x, y)) && (WALK.has(rows[y][x]) || (x === door.x && y === door.y) || doors.some((d) => d.x === x && d.y === y));
  return {
    others,
    fits(r: Rect, door: Spot): boolean {
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!ownTile(s, x, y) || solids.has(key(x, y)) || rows[y][x] === '=' || doors.some((d) => d.x === x && d.y === y)) return false;
      }
      if (solids.has(key(door.x, door.y)) || !(ownTile(s, door.x, door.y) || WALK.has(rows[door.y]?.[door.x]))) return false;
      // Nothing may be walled in: every door, and the road to town, can still be walked to
      const seen = new Set([key(HOME.x, HOME.y)]), edge = [HOME];
      while (edge.length) {
        const at = edge.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = at.x + dx, y = at.y + dy;
          if (seen.has(key(x, y)) || !walk(x, y, r, door)) continue;
          seen.add(key(x, y));
          edge.push({ x, y });
        }
      }
      return [door, ...doors].every((d) => seen.has(key(d.x, d.y)));
    },
  };
}

/** The ground a building would cover with its corner at a spot. */
function rectAt(s: GameState, id: BuildingId, at: Spot): { r: Rect; door: Spot } {
  if (id === PIG) return { r: pigRect(at), door: { x: at.x + 1, y: at.y + PIG_SIZE } };
  const k = shedOf(s, id);
  return { r: shedRect({ ...at, left: 0, right: k ? racksOf(k) - 1 : 0 }), door: { x: at.x, y: at.y + 2 } };
}

export interface Reading { rect: Rect; damp: boolean; crowded: boolean; room: number }
const isDamp = (r: Rect) => r.x + (r.w - 1) / 2 >= YARD.damp.fromX;

/** Every spot where this building fits. */
export function spotsFor(s: GameState, id: BuildingId): Spot[] {
  const c = checker(s, id), out: Spot[] = [];
  for (let y = LAND.y0; y <= LAND.y1; y++) for (let x = LAND.x0; x <= LAND.x1; x++) {
    const { r, door } = rectAt(s, id, { x, y });
    if (c.fits(r, door)) out.push({ x, y });
  }
  return out;
}

/** What a spot is like for this building: damp or dry, touching a neighbour or not, and how many more racks would fit. */
export function read(s: GameState, id: BuildingId, at: Spot, c = checker(s, id)): Reading {
  const { r, door } = rectAt(s, id, at);
  let grown = r, room = 0;
  const most = id === PIG ? 0 : MAX_RACKS - (r.w - 1);
  while (room < most) {
    const next = [{ ...grown, w: grown.w + 1 }, { ...grown, x: grown.x - 1, w: grown.w + 1 }].find((k) => c.fits(k, door));
    if (!next) break;
    grown = next;
    room++;
  }
  return { rect: r, damp: isDamp(r), crowded: c.others.some((b) => b.building && touching(b.r, r)), room };
}

/** A good spot to offer first: a gap all round, dry, and the most room to grow. Your uncle's shed is offered where it stands. */
export function suggest(s: GameState, id: BuildingId, spots = spotsFor(s, id)): Spot | undefined {
  if (id === 'shed' && !shedOf(s, id)) return spots.find((p) => p.x === OLD_SHED.x && p.y === OLD_SHED.y) ?? spots[0];
  let best: Spot | undefined, most = -Infinity;
  const c = checker(s, id);
  for (const p of spots) {
    const k = read(s, id, p, c);
    const score = k.room * 10 - (k.crowded ? 25 : 0) - (k.damp ? 4 : 0) - (Math.abs(p.x - HOME.x) + Math.abs(p.y - HOME.y)) * 0.1;
    if (score > most) { most = score; best = p; }
  }
  return best;
}

// ---------- How a spot treats the bags inside ----------

export function shedState(s: GameState, id: string): { damp: boolean; crowded: boolean } {
  const k = shedOf(s, id);
  if (!k) return { damp: false, crowded: false };
  const r = shedRect(k);
  return { damp: isDamp(r), crowded: standing(s).some((b) => b.building && b.id !== id && touching(b.r, r)) };
}
placeFactor.dry = (s, roomId) => (roomId.startsWith('shed') && shedState(s, buildingOf(roomId)).damp ? YARD.damp.dryFactor : 1);
placeFactor.mold = (s, roomId) => {
  if (!roomId.startsWith('shed')) return 1;
  const k = shedState(s, buildingOf(roomId));
  return (k.damp ? YARD.damp.moldFactor : 1) * (k.crowded ? YARD.crowded.moldFactor : 1);
};

// ---------- Building work ----------

export const workOn = (s: GameState, id: string): YardWork | undefined => yard(s).work.find((w) => w.id === id);
export const itemUnderway = (s: GameState, itemId: string): boolean => !!s.yard?.work.some((w) => w.item === itemId);
export function whenText(s: GameState, w: YardWork): string {
  const n = Math.max(1, w.done - s.day);
  return n === 1 ? W('tomorrow') : W('inDays', { n });
}
/** "The crew is adding a rack to the old shed. Ready tomorrow morning." */
export function workText(s: GameState, w: YardWork): string {
  const key = w.id === 'barn' ? 'crewBarn' : w.what === 'move' ? 'crewMove' : w.id === PIG ? 'crewPig' : w.what === 'shed' ? 'crewShed' : 'crewRack';
  return W(key, { name: w.id === PIG ? 'the pig barn' : shedNameIn(w.id), when: whenText(s, w) });
}

/** Which side of a shed a new rack can go on, a side with a gap first. */
function growSide(s: GameState, k: ShedPlace): 'left' | 'right' | undefined {
  const c = checker(s, k.id), door = { x: k.x, y: k.y + 2 };
  const ways = (['right', 'left'] as const).map((side) => ({ side, r: shedRect({ ...k, [side]: k[side] + 1 }) })).filter((w) => c.fits(w.r, door));
  return (ways.find((w) => !c.others.some((b) => b.building && touching(b.r, w.r))) ?? ways[0])?.side;
}

/** Why a shed's next rack can't be built, or undefined: nowhere to grow, or the crew is busy with this shed. */
export function growLock(s: GameState, item: ShopItem): string | undefined {
  if (!item.grows || item.id === 'shed_roof') return undefined;
  const k = shedOf(s, item.grows);
  if (!k) return undefined;
  const busy = workOn(s, k.id);
  if (busy) return workText(s, busy);
  return growSide(s, k) ? undefined : W('growBlocked');
}

/** Puts the crew to work on something bought (already paid for). A new shed goes at 'spot', or at the suggested one. */
export function startWork(s: GameState, item: ShopItem, spot?: Spot): boolean {
  const y = yard(s), done = s.day + (item.buildDays ?? 1);
  if (!item.grows) { y.work.push({ what: 'rack', id: item.soldAt ?? item.id, item: item.id, done }); return true; }
  const k = shedOf(s, item.grows);
  if (!k) {
    const spots = spotsFor(s, item.grows);
    const at = spot && spots.some((p) => p.x === spot.x && p.y === spot.y) ? spot : suggest(s, item.grows, spots);
    if (!at) return false;
    y.sheds.push({ id: item.grows, x: at.x, y: at.y, left: 0, right: 0 });
    y.work.push({ what: 'shed', id: item.grows, item: item.id, done });
    return true;
  }
  const side = growSide(s, k);
  if (!side) return false;
  k.order = [...sidesOf(k), side];
  k[side]++;
  y.work.push({ what: 'rack', id: k.id, item: item.id, side, done });
  return true;
}

export const pigBarnPrice = () => TRUFFLES.barn.price;
export function buildPigBarn(s: GameState, at: Spot): string {
  if (barnLevel(s) || yard(s).pigbarn) return '';
  if (s.money < pigBarnPrice()) return `You need $${pigBarnPrice() - s.money} more.`;
  s.money -= pigBarnPrice();
  yard(s).pigbarn = { ...at };
  const w: YardWork = { what: 'shed', id: PIG, done: s.day + YARD.days.pigbarn };
  yard(s).work.push(w);
  const msg = workText(s, w);
  log(s, msg);
  return msg;
}

export const moveFee = (s: GameState, id: BuildingId): number =>
  id === PIG ? YARD.moveFee.pigbarn : YARD.moveFee.shed + YARD.moveFee.perRack * (racksOf(shedOf(s, id)!) - 1);

/** Moves a building overnight. Everything growing inside goes with it. */
export function moveBuilding(s: GameState, id: BuildingId, at: Spot): string {
  const fee = moveFee(s, id);
  if (workOn(s, id)) return workText(s, workOn(s, id)!);
  if (s.money < fee) return `You need $${fee - s.money} more.`;
  s.money -= fee;
  const w: YardWork = { what: 'move', id, x: at.x, y: at.y, done: s.day + YARD.days.move };
  yard(s).work.push(w);
  const msg = workText(s, w);
  log(s, msg);
  return msg;
}

/** Hands over everything the crew has finished by this morning. */
export function finishWork(s: GameState): string[] {
  const y = yard(s), lines: string[] = [], opened: string[] = [];
  for (const w of y.work.filter((k) => s.day >= k.done)) {
    y.work.splice(y.work.indexOf(w), 1);
    const item = w.item ? ECON.shop.find((i) => i.id === w.item) : undefined;
    if (item && !s.owned.includes(item.id)) {
      s.owned.push(item.id);
      for (const r of [item.room ?? 'shelf', ...(item.alsoRooms ?? [])]) addSpots(s, r, item.addsSpots ?? 1);
    }
    if (w.id === PIG) {
      if (w.what === 'move') y.pigbarn = { x: w.x!, y: w.y! };
      else truffleState(s).barn = 1;
      lines.push(w.what === 'move' ? W('doneMove', { name: 'Your pig barn' }) : W('donePig'));
    } else if (w.what === 'move') {
      const k = shedOf(s, w.id)!;
      Object.assign(k, { x: w.x!, y: w.y!, left: 0, right: racksOf(k) - 1, order: undefined });
      lines.push(W('doneMove', { name: shedName(w.id) }));
    } else if (w.item === 'barn_buy') lines.push(W('doneBarn'));
    else lines.push(W(w.what === 'shed' ? 'doneShed' : 'doneRack', { name: w.what === 'shed' ? shedName(w.id) : shedNameIn(w.id) }));
    y.newsDay = s.day;
    if (w.what !== 'move') opened.push(w.id);
  }
  y.opened = opened.length ? opened : undefined;
  return lines;
}
onMorning(finishWork, 'first');

// ---------- Which shed you can build next ----------

/** The next shed on offer: the one before it has to be full and finished. */
export function nextShed(s: GameState): ShopItem | undefined {
  const next = YARD.moreSheds.find((k) => !shedOf(s, k.id));
  const item = next && ECON.shop.find((i) => i.id === next.id);
  return item && s.owned.includes(item.requires!) ? item : undefined;
}
/** The pig barn is on offer once you've walked the truffle groves. */
export const pigBarnOffered = (s: GameState): boolean => !!s.truffles?.seen && !barnLevel(s) && !yard(s).pigbarn;

// ---------- The walking map ----------

/** One room added to a building: which picture, whether the crew is still on it, and whether it's the outside end. */
export interface Wing { dx: number; sprite: string; frame: number; crew?: boolean; end?: boolean }
/** 'crew' = scaffolding all over it, 'site' = still marked-out ground, 'flags' = finished this morning, 'frame' = which picture in its sheet. */
export interface YardObject extends Obj { wings?: Wing[]; artDx?: number; crew?: boolean; site?: boolean; flags?: boolean; frame?: number }

/** The pictures for one of your sheds: each has its own look, and four rooms to match. */
export const shedArt = (id: string) => ({ main: id === 'shed' ? 'map-shed-fixed' : `map-${id}`, wings: `map-${id}-wings` });
/** Which side each rack after the first went on, oldest first (right, then left, in saves from before the rooms had their own looks). */
const sidesOf = (k: ShedPlace): ('left' | 'right')[] =>
  k.order ?? [...Array<'right'>(k.right).fill('right'), ...Array<'left'>(k.left).fill('left')];
/** The rooms on a shed. The second rack is always the crate room, the third the stove, and so on, whichever side they're on. */
function shedWings(k: ShedPlace, building: boolean): Wing[] {
  let l = 0, r = 0;
  const sides = sidesOf(k), sprite = shedArt(k.id).wings;
  return sides.map((side, i) => {
    const dx = side === 'left' ? k.left - ++l : k.left + 2 + r++;
    return { dx, sprite, frame: i, crew: building && i === sides.length - 1, end: dx === 0 || dx === 1 + k.left + k.right };
  });
}
/** Rooms along the right side of a building in a town: the ones finished, and the one going up. */
const rowWings = (from: number, sprite: string, done: number, building: boolean, order = [0, 1, 2, 3, 4]): Wing[] =>
  Array.from({ length: done + (building ? 1 : 0) }, (_, i) => ({ dx: from + i, sprite, frame: order[i], crew: i >= done, end: i === done + (building ? 1 : 0) - 1 }));
/** The barn's pictures in the order its rooms are sold: hayloft, stalls, milking parlour, silo room, hay barn. */
const BARN_ROOMS = [0, 1, 3, 2, 4];
/** How many squares tall the net loft is at each stage: run-down, then one to five racks. */
const LOFT_TALL = [2, 2, 3, 3, 4, 4];

/** The map's buildings and signs, with yours where you put them and as big as they've grown. */
export function mapObjects<T extends Obj>(s: GameState, objects: T[]): (T & YardObject)[] {
  const y = yard(s), out: (T & YardObject)[] = [];
  const old = objects.find((o) => o.id === 'shed')!;
  const opened = (id: string) => y.newsDay === s.day && !!y.opened?.includes(id);
  const racks = (id: string, from: number, to: number) => { let n = 0; for (let k = from; k <= to; k++) if (s.owned.includes(`${id}${k}`)) n++; return n; };
  for (const o of objects) {
    if (o.id === 'shed') {
      if (!y.sheds.length) out.push(o);
      for (const k of y.sheds) {
        const r = shedRect(k), w = workOn(s, k.id);
        // A brand-new shed is marked-out ground until its last day, then it stands behind scaffolding
        const rebuilt = k.id === 'shed', up = w?.what === 'shed', site = up && !rebuilt && w.done - s.day > 1;
        out.push({
          ...old, id: k.id, ...r, door: [k.x, k.y + 2], artDx: k.left, wings: shedWings(k, w?.what === 'rack'), crew: up && !site, site, flags: opened(k.id),
          sprite: site ? 'map-site' : rebuilt && !s.owned.includes('shed_roof') ? 'map-shed' : shedArt(k.id).main,
          label: k.id === 'shed' ? old.label : shedName(k.id), prompt: `${w?.what === 'shed' ? 'Look at' : 'Go into'} ${shedNameIn(k.id)}`,
        });
      }
    } else if (o.id === 'home-barn') {
      const at = y.pigbarn;
      if (at) out.push({ ...o, x: at.x, y: at.y, door: [at.x + 1, at.y + PIG_SIZE], show: undefined, crew: workOn(s, PIG)?.what === 'shed', flags: opened(PIG) });
    } else if (o.id === 'hollis-barn') {
      const w = workOn(s, 'barn'), wings = rowWings(o.w, 'map-barn-wings', racks('barn_level', 3, 7), !!w && w.item !== 'barn_buy', BARN_ROOMS);
      out.push({ ...o, w: o.w + wings.length, wings, crew: w?.item === 'barn_buy', flags: opened('barn') });
    } else if (o.id === 'fern-logyard') {
      const wings = rowWings(o.w, 'map-logyard-wings', racks('logyard_rack', 2, 5), !!workOn(s, 'logyard'));
      out.push({ ...o, w: o.w + wings.length, wings, flags: opened('logyard') });
    } else if (o.id === 'salt-loft') {
      // The net loft grows upward: its feet stay put, and each stage has its own picture
      const stage = s.owned.includes('loft_buy') ? 1 + racks('loft_rack', 2, 5) : 0, h = LOFT_TALL[stage];
      out.push({ ...o, sprite: 'map-netloft', frame: stage, y: o.y + o.h - h, h, crew: !!workOn(s, 'loft'), flags: opened('loft') });
    } else out.push(o);
  }
  return out;
}

/** The square you step out onto from one of your sheds. */
export const shedDoor = (s: GameState, id: string): [number, number] | undefined => { const k = shedOf(s, id); return k && [k.x, k.y + 2]; };

// ---------- Older saves ----------

/** A save from before land: buildings stay where they are, at the size already paid for. Land a big shed needs comes free. */
export function seedYard(s: GameState) {
  if (s.yard) return;
  const y = yard(s);
  if (barnLevel(s)) y.pigbarn = { x: 10, y: 27 };
  if (s.owned.includes('shed_roof')) {
    const racks = Math.max(1, racksDone(s, 'shed'));
    // Three racks fit in the clearing without touching the cabin; more run east into the riverside
    if (racks > 3) y.plots.push('riverside');
    const left = racks === 3 ? 1 : 0;
    y.sheds.push({ id: 'shed', x: OLD_SHED.x, y: OLD_SHED.y, left, right: racks - 1 - left });
  }
  // The barn starts with two racks now, so a one-rack barn gets its second free
  if (s.owned.includes('barn_buy') && !spotsIn(s, 'barn2').length) addSpots(s, 'barn2', 8);
}
