// All grow-loop rules live here, separate from what's drawn on screen,
// so the visuals can later become pixel art without touching the rules.
import speciesData from '../data/species.json';
import timeData from '../data/time.json';
import activityData from '../data/activities.json';
import contaminationData from '../data/contamination.json';
import economyData from '../data/economy.json';
import roomData from '../data/rooms.json';
import homemadeData from '../data/homemade.json';
import yardData from '../data/yard.json';
import * as Wx from './weather';
import { meltCheck, stampPicked } from './melt';
import { recordHarvest, stats } from './stats';
import * as Gear from './gear';
import type { ChoreStep, DayWeather, ContaminantConfig, ContaminationConfig, EconomyConfig, GameState, Grade, Grow, RoomConfig, SpeciesConfig } from './types';

const SPECIES = speciesData as unknown as Record<string, SpeciesConfig>;
export const CONTAM = contaminationData as unknown as ContaminationConfig;
const LOG_LIMIT = 40;
export const ECON = economyData as unknown as EconomyConfig;
export const ROOMS = (roomData as unknown as { rooms: Record<string, RoomConfig> }).rooms;

/**
 * The sheds you can add once the first is full (Andrew, 30 Dec; prices in src/data/yard.json). Each is a copy of the old
 * shed with sealed walls: five racks, the same gear, and its own air filter.
 */
{
  const later: [string, RoomConfig][] = [];
  const gear = ECON.shop.filter((i) => i.room === 'shed' && i.perExtraRoom !== undefined);
  const filter = ECON.shop.find((i) => i.id === 'shed_cleanroom')!;
  const drafty = ECON.shop.find((i) => i.id === 'shed_walls')!.humidityDropFactor ?? 1;
  let before = 'shed_rack5';
  for (const k of yardData.moreSheds) {
    const ids = [1, 2, 3, 4, 5].map((n) => (n === 1 ? k.id : `${k.id}${n}`));
    ids.forEach((id, i) => {
      later.push([id, { ...ROOMS.shed, name: `${k.name}, rack ${i + 1}`, short: i ? `${k.name} · ${i + 1}` : k.name, place: k.name, dryFactor: ROOMS.shed.dryFactor * drafty }]);
      const itemId = i ? `${k.id}_rack${i + 1}` : k.id;
      ECON.shop.push({
        id: itemId, name: i ? `Rack ${i + 1}` : k.name, price: i ? k.rackPrices[i - 1] : k.price, kind: 'slot', soldAt: i ? k.id : 'yard', room: id, addsSpots: 8,
        requires: before, buildDays: i ? 1 : 2, grows: k.id, description: i ? `Another section on the side of ${k.name}, with a rack of 8 bags.` : 'One rack and sealed walls. Worth it when your markets want more than you can grow.',
      });
      before = itemId;
    });
    for (const g of gear) g.rooms!.push(...ids);
    ECON.shop.push({ ...filter, id: `${k.id}_cleanroom`, name: `Air filter for ${k.name}`, room: k.id, rooms: ids, requires: k.id });
  }
  // Keep each building's racks together, in the order the place tabs show them
  const rest = Object.entries(ROOMS);
  const at = rest.findIndex(([id]) => id === 'shed5') + 1;
  for (const id of Object.keys(ROOMS)) delete ROOMS[id];
  Object.assign(ROOMS, Object.fromEntries([...rest.slice(0, at), ...later, ...rest.slice(at)]));
}
/** Every rack in the sheds you can add later (staff count them as part of your land). */
export const LATER_SHED_ROOMS: string[] = Object.keys(ROOMS).filter((id) => yardData.moreSheds.some((k) => id.startsWith(k.id)));

/** What the ground a building stands on does to its racks (set in yard.ts). 1 = no change. */
export const placeFactor = { dry: (_s: GameState, _roomId: string): number => 1, mold: (_s: GameState, _roomId: string): number => 1 };

/**
 * Automation follows you only where you pay for it (Andrew, 20 Dec): a humidifier, fan or climate system with
 * 'perExtraRoom' works in its own space, and every other space in its 'rooms' list gets an add-on item at that price
 * ("Shed climate system: add Shed 2"), sold at the store and the co-op once you own that space.
 */
export function addOnId(gearId: string, roomId: string): string {
  return `${gearId}+${roomId}`;
}
for (const item of [...ECON.shop]) {
  if (item.perExtraRoom === undefined || !item.rooms) continue;
  const home = item.room ?? 'shelf';
  const extra = item.rooms.filter((r) => r !== home);
  item.rooms = [home];
  const base = item.name.replace(/\s*\(.*\)$/, '');
  for (const r of extra) {
    ECON.shop.push({
      id: addOnId(item.id, r), name: `${base}: add ${ROOMS[r]?.short ?? r}`, price: item.perExtraRoom, kind: 'gear',
      room: r, rooms: [r], requires: item.id, addOnFor: r,
      ...(item.autoHumidity ? { autoHumidity: item.autoHumidity } : {}), ...(item.autoFreshAir ? { autoFreshAir: item.autoFreshAir } : {}),
      description: `Fits your ${base.toLowerCase()} to ${ROOMS[r]?.name.toLowerCase() ?? r} too.`,
    });
  }
}
/** Home-made bags: straw, compost and spawn numbers (see the note in src/data/homemade.json). */
export const HOMEMADE = homemadeData as {
  bigHeapMax: number;
  scoopsPerSpentKit: number; heapMax: number; richMax: number; strawPerBag: number; species: string[]; moldFactor: number;
  bedding: { species: string[]; scoops: number; yieldFactor: number }; // cremini trays: the big user of compost
  boost: { scoops: number; yieldFactor: number }; // any other kit or bag: a small boost
  compostBuyers: Record<'dell' | 'coop', { name: string; pricePerScoop: number; maxPerDay: number }>;
  farmer: { name: string; stall: string; hello: string; strawPrice: number; maxCarry: number };
};

/** How many scoops the compost heap and its bin hold: more once you've bought the bigger heap. */
export const heapMax = (s: GameState): number => (installed(s, 'compost_big') ? HOMEMADE.bigHeapMax : HOMEMADE.heapMax);
export const binMax = (s: GameState): number => (installed(s, 'compost_big') ? HOMEMADE.bigHeapMax : HOMEMADE.richMax);

/** Your straw, straw bags, compost and spawn (filled in for saves from before home-made bags). */
export function supplies(s: GameState): NonNullable<GameState['supplies']> {
  s.supplies ??= { straw: 0, strawBags: 0, heap: 0, compost: 0, spawn: {} };
  s.supplies.spawn ??= {};
  return s.supplies;
}

export const TIME = timeData as { dayStartHour: number; bedtimeHour: number; realSecondsPerGameHour: number; displayStepMinutes: number; sleepAnimationSeconds: number; sleepFromHour: number; tooEarly: string; fastForward: { stepPercent: number; maxPercent: number; title: string; about: string; normal: string } };
const DAY_START = TIME.dayStartHour * 60;
const BEDTIME = TIME.bedtimeHour * 60;

export function species(id: string): SpeciesConfig {
  return SPECIES[id];
}

/** Can this mushroom grow in that grow space? (Chestnuts only in the net loft, golden oysters anywhere but the log yard; the mine takes only enoki and nameko.) */
export function growsIn(id: string, roomId: string): boolean {
  const sp = SPECIES[id];
  const only = room(roomId)?.onlyGrows;
  return (!sp.rooms || sp.rooms.includes(roomId)) && !sp.notRooms?.includes(roomId) && (!only || only.includes(id));
}

/** What a mushroom is, if it only comes from another one left to grow up (portobello from cremini). */
export function derivedFrom(id: string): SpeciesConfig['ripens'] {
  for (const sp of Object.values(SPECIES)) if (typeof sp === 'object' && sp.ripens?.speciesId === id) return sp.ripens;
  return undefined;
}

/** The name a mushroom goes by in the basket and the catalog, if it only comes from another one. */
export function derivedName(id: string): string | undefined {
  return derivedFrom(id)?.name;
}

/** Every mushroom you can grow on a shelf, in the order the data file lists them. */
export function growableSpecies(): string[] {
  return Object.keys(SPECIES).filter((k) => !k.startsWith('_'));
}

/** How many unopened kits are in the cupboard (all species). */
export function kitsTotal(s: GameState): number {
  return Object.values(s.kitStock).reduce((n, k) => n + k, 0);
}

/** The species you have kits for, e.g. ['pearl_oyster', 'blue_oyster']. */
export function kitsInStock(s: GameState): string[] {
  return growableSpecies().filter((id) => (s.kitStock[id] ?? 0) > 0);
}

/**
 * Why a species can't be grown yet, in words (undefined when it can).
 * Money unlocks species (Andrew, 2 Dec): buy its growing guide at the store.
 */
export function speciesLock(s: GameState, id: string): string | undefined {
  const kit = ECON.shop.find((i) => i.kind === 'kit' && i.speciesId === id);
  if (!kit?.requires || s.owned.includes(kit.requires)) return undefined;
  const guide = ECON.shop.find((i) => i.id === kit.requires);
  if (!guide) return undefined;
  if (guide.soldAt === 'lab') return 'Nobody knows how to grow this yet.';
  const before = guide.requires && !s.owned.includes(guide.requires) ? ECON.shop.find((i) => i.id === guide.requires) : undefined;
  return `Buy the ${guide.name.toLowerCase()} at the general store ($${guide.price})${before ? `, after the ${before.name.toLowerCase()} ($${before.price})` : ''}.`;
}

/** "2 pearl oyster, 1 blue oyster" */
export function kitsText(s: GameState): string {
  return kitsInStock(s).map((id) => `${s.kitStock[id]} ${species(id).name.toLowerCase()}`).join(', ');
}

export function newGame(): GameState {
  // The cabin shelf starts with 2 spots and one starter kit (Andrew, 20 Dec: 4 was too many). The old "Second shelf
  // spot" purchase counts as owned so it never shows in the shop; the shelving rack ($40) adds the other 2.
  const spots = room('shelf').baseSpots;
  const s: GameState = {
    version: 1, day: 1, minutes: DAY_START, grows: Array(spots).fill(null), spotRooms: Array(spots).fill('shelf'), room: 'shelf', selected: 0, kitStock: { pearl_oyster: ECON.startingKits },
    money: ECON.startingMoney, basket: [], owned: ['second_spot'], visited: ['cabin'], totalEarned: 0, forecast: [], harvests: [], journal: {}, log: [],
    guide: { done: [], log: [], tour: 'waiting' }, homemadeStarted: 0, gearPerRoom: true, yard: { plots: [], sheds: [], work: [] },
  };
  stats(s); // goals start counting from day 1
  Wx.updateForecast(s);
  log(s, 'You arrive at the cabin near Port Bellows. A pearl oyster grow kit sits on the shelf.');
  return s;
}

/** The grow in the shelf spot the player has selected (null if that spot is empty). */
export function cur(s: GameState): Grow | null {
  return s.grows[s.selected] ?? null;
}

// ---------- Grow spaces (shelf, tent) ----------

export function roomOf(s: GameState, i: number): string {
  return s.spotRooms?.[i] ?? 'shelf';
}

export function room(id: string): RoomConfig {
  return ROOMS[id] ?? ROOMS.shelf;
}

/** The spot numbers (indexes into s.grows) in a grow space, in order. */
export function spotsIn(s: GameState, roomId: string): number[] {
  return s.grows.map((_, i) => i).filter((i) => roomOf(s, i) === roomId);
}

/** Spaces inside the cabin (the shelf, the kitchen shelf and the grow tents), as opposed to the shed, loft, log yard and barn racks. */
export function isCabinRoom(id: string): boolean {
  return id === 'shelf' || id === 'kitchen' || id.startsWith('tent');
}

/** The grow spaces you have, in the order they're listed in rooms.json. */
export function roomsOwned(s: GameState): string[] {
  return Object.keys(ROOMS).filter((r) => spotsIn(s, r).length > 0);
}

/** Which town a grow space is in. */
export function townOfRoom(roomId: string): string {
  return ROOMS[roomId]?.town ?? 'home';
}

/** The town of the building you walked into (the cabin's land unless you're in the net loft, log yard or barn). */
export function townInside(s: GameState): string {
  return s.inside === 'loft' ? 'saltmere' : s.inside === 'logyard' ? 'fernhollow' : s.inside === 'barn' ? 'hollisbend' : s.inside === 'mine' ? 'cinderridge' : 'home';
}

/** Grow spaces you own in the town you're in: the only ones the place tabs switch between. */
export function roomsHere(s: GameState): string[] {
  return roomsOwned(s).filter((r) => townOfRoom(r) === townInside(s));
}

/** How warm it is in a grow space today. */
function tempIn(s: GameState, roomId: string): number {
  return room(roomId).steadyF ?? Wx.today(s).tempF + (room(roomId).warmthF ?? 0);
}

/** How much today's weather speeds up (or slows) a space's drying and staling: not at all where the weather never reaches. */
function weatherIn(wx: DayWeather, roomId: string): { dry: number; stale: number } {
  return room(roomId).steadyF !== undefined ? { dry: 1, stale: 1 } : { dry: Wx.humidityDropFactor(wx), stale: Wx.airDropFactor(wx) };
}

/** The grow space on screen right now. */
export function currentRoom(s: GameState): string {
  return s.room && spotsIn(s, s.room).length ? s.room : 'shelf';
}

/** Adds empty spots to a grow space, keeping each space's spots together. */
export function addSpots(s: GameState, roomId: string, n: number) {
  s.spotRooms ??= s.grows.map(() => 'shelf');
  const mine = spotsIn(s, roomId);
  let at = mine.length ? mine[mine.length - 1] + 1 : s.grows.length;
  for (let k = 0; k < n; k++, at++) {
    s.grows.splice(at, 0, null);
    s.spotRooms.splice(at, 0, roomId);
    if (s.selected >= at) s.selected++;
  }
}

/** "Kit 2" on the shelf alone, "Tent 3" once you have more than one space, "Your kit" with one spot. */
export function spotName(s: GameState, i: number): string {
  const r = roomOf(s, i);
  const n = spotsIn(s, r).indexOf(i) + 1;
  if (roomsOwned(s).length > 1) return `${room(r).short} spot ${n}`; // "Shed 2 spot 1", not "Shed 2 1"
  return s.grows.length > 1 ? `Kit ${n}` : 'Your kit';
}

/** The short name written under a spot on the grow screen: "Kit 2", or "Shed 2 · 1" once you have more than one space. */
export function spotLabel(s: GameState, i: number): string {
  return roomsOwned(s).length > 1 ? spotTag(s, i) : spotName(s, i);
}

/** A short corner tag for a spot's card: "Cabin · 1", "Shed 2 · 5" (the space's short name, then the spot's number in it). */
export function spotTag(s: GameState, i: number): string {
  const r = roomOf(s, i);
  return `${room(r).short} · ${spotsIn(s, r).indexOf(i) + 1}`;
}

/** Spots next to this one in its grow space (left, right, above, below), for spreading mold. */
function neighbours(s: GameState, i: number): number[] {
  const r = roomOf(s, i);
  const spots = spotsIn(s, r);
  const k = spots.indexOf(i);
  if (room(r).spread?.mode === 'room') return spots.filter((j) => j !== i);
  const cols = room(r).cols;
  const out: number[] = [];
  if (k % cols > 0) out.push(spots[k - 1]);
  if (k % cols < cols - 1 && k + 1 < spots.length) out.push(spots[k + 1]);
  if (k - cols >= 0) out.push(spots[k - cols]);
  if (k + cols < spots.length) out.push(spots[k + cols]);
  return out;
}

/** Is any bag next to this one carrying mold that could spread tonight? */
export function moldyNeighbour(s: GameState, i: number): string | undefined {
  if (!room(roomOf(s, i)).spread) return undefined;
  const n = neighbours(s, i).find((j) => s.grows[j]?.contamination || s.grows[j]?.stage === 'lost');
  return n === undefined ? undefined : spotName(s, n);
}

/** The grows that exist, skipping empty spots. */
function allGrows(s: GameState): Grow[] {
  return s.grows.filter((g): g is Grow => !!g);
}

const inRoom = (roomId: string) => (i: { room?: string; rooms?: string[] }) => (i.rooms ?? [i.room ?? 'shelf']).includes(roomId);

/** Gear like the shed's air filter makes mold less likely in its spaces. */
export function roomMoldFactor(s: GameState, roomId: string): number {
  let f = placeFactor.mold(s, roomId);
  for (const item of ECON.shop.filter(inRoom(roomId))) if (installed(s, item.id) && item.moldFactor) f *= item.moldFactor;
  return f;
}

/** The humidity tent (and the grow tent itself) slow how fast the air dries out in their space. */
function humidityDropFactor(s: GameState, roomId: string): number {
  let f = room(roomId).dryFactor * placeFactor.dry(s, roomId);
  for (const item of ECON.shop.filter(inRoom(roomId))) if (installed(s, item.id) && item.humidityDropFactor) f *= item.humidityDropFactor;
  return f;
}

/** Everything on a shop's Gear tab arrives boxed and needs installing (Andrew, 26 Dec). Hand tools sold elsewhere (the rake) don't. */
export const needsInstall = (i: { kind: string; soldAt?: string }) => i.kind === 'gear' && !i.soldAt;

/** True once something is yours and in place (saves from before boxes have everything in place). */
export const installed = (s: GameState, id: string): boolean => s.owned.includes(id) && !s.boxed?.includes(id);

/** What a piece of gear does, in a few words. */
export function gearEffect(i: { id: string; autoHumidity?: unknown; autoFreshAir?: unknown; moldFactor?: number; humidityDropFactor?: number }): string {
  if (i.autoHumidity && i.autoFreshAir) return 'Mists and airs out for you.';
  if (i.autoHumidity) return 'Mists for you.';
  if (i.autoFreshAir) return 'Airs out for you.';
  if (i.moldFactor) return 'Makes mold less likely.';
  if (i.humidityDropFactor) return 'Holds the damp in, so you mist less.';
  if (i.id === 'compost_big') return 'Holds more compost.';
  if (i.id === 'cannery_dehumidifier') return 'Stops damp days spoiling your drying.';
  return 'Ready to use.';
}

/** Installed gear in a grow space that does a care job by itself (humidifier, timer fan, climate controller). */
export function ownedGear(s: GameState, roomId: string) {
  return ECON.shop.filter((i) => inRoom(roomId)(i) && installed(s, i.id) && (i.autoHumidity || i.autoFreshAir));
}

/** Gear bought for a grow space and still in its box. */
export function boxedGear(s: GameState, roomId: string) {
  return ECON.shop.filter((i) => inRoom(roomId)(i) && s.boxed?.includes(i.id));
}

/** Where to go to install something: "the cabin shelf", "the old shed, rack 2". */
export function installPlace(roomId: string): string {
  if (roomId === 'cannery') return 'the cannery';
  if (isCabinRoom(roomId) && !roomId.startsWith('tent')) return 'the cabin';
  const name = room(roomId).name;
  return /^the /i.test(name) ? `the${name.slice(3)}` : `the ${name[0].toLowerCase()}${name.slice(1)}`;
}

/** Puts everything boxed for this space in place. */
export function installGear(s: GameState, roomId: string): string {
  const items = boxedGear(s, roomId);
  if (!items.length) return '';
  s.boxed = s.boxed!.filter((id) => !items.some((i) => i.id === id));
  const msg = `Installed in ${installPlace(roomId)}! ${[...new Set(items.map(gearEffect))].join(' ')}${items.some((i) => i.autoHumidity || i.autoFreshAir) ? ` ${Gear.words('tap')}` : ''}`;
  log(s, msg);
  return msg;
}

/** Which gear is helping in a grow space, for the screen: e.g. { humidity: 'humidifier on', air: 'timer fan on' }. */
export function gearRunning(s: GameState, roomId = 'shelf'): { humidity?: string; air?: string; tent: boolean; controller: boolean } {
  const gear = ownedGear(s, roomId);
  const tent = ECON.shop.some((i) => inRoom(roomId)(i) && installed(s, i.id) && i.humidityDropFactor);
  const controller = gear.some((i) => i.autoHumidity && i.autoFreshAir);
  if (controller) return { humidity: 'controller on', air: 'controller on', tent, controller };
  const humid = gear.some((i) => i.autoHumidity);
  return {
    humidity: humid && tent ? 'tent + humidifier' : humid ? 'humidifier on' : tent ? 'tent on' : undefined,
    air: gear.some((i) => i.autoFreshAir) ? 'timer fan on' : undefined,
    tent,
    controller,
  };
}

/**
 * Owned gear does the routine care: tops fresh air and humidity back up for every kit that's fruiting.
 * Picking and cleaning always stay by hand.
 */
function runGear(s: GameState, g: Grow, roomId: string) {
  if (!needsCare(g)) return;
  const sp = species(g.speciesId);
  const gear = ownedGear(s, roomId);
  for (const i of gear) {
    if (!i.autoFreshAir) continue;
    // Like a real timer fan: it runs now and then (when the air is nearly stuffy), not every hour.
    const fan = Gear.fanFor(Gear.levelOf(s, roomId, 'air'), sp.freshAir.goodMin, i.autoFreshAir);
    if (fan && g.freshAir < fan.below) {
      g.freshAir = Math.min(100, fan.to);
      g.humidity = clamp(g.humidity - fan.cost); // fanning dries the air a little
    }
  }
  for (const i of gear) {
    if (!i.autoHumidity) continue;
    const target = Gear.dampFor(Gear.levelOf(s, roomId, 'damp'), sp, i.autoHumidity.aboveGoodMin);
    if (target !== undefined && g.humidity < target) g.humidity = target;
  }
}

export function log(s: GameState, text: string) {
  s.log.unshift({ day: s.day, text });
  if (s.log.length > LOG_LIMIT) s.log.length = LOG_LIMIT;
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** True while the mushrooms are out of the bag and need moisture and fresh air. */
export function needsCare(g: Grow | null): boolean {
  return !!g && (g.stage === 'pinning' || g.stage === 'fruiting' || g.stage === 'ready');
}

export function canHarvest(g: Grow | null): boolean {
  return !!g && (g.stage === 'fruiting' || g.stage === 'ready');
}

// ---------- Player actions. Each returns a short message for the screen. ----------

/**
 * Mixes your own rich compost into the grow just started in the selected spot, if you have enough:
 * a big dose (bedding) for cremini trays, a small one for every other kit or bag. Returns a sentence, or '' if none was used.
 */
export function addCompost(s: GameState, speciesId: string, spot = s.selected): string {
  const sup = supplies(s);
  const tray = HOMEMADE.bedding.species.includes(speciesId);
  const { scoops, yieldFactor } = tray ? HOMEMADE.bedding : HOMEMADE.boost;
  const grow = s.grows[spot];
  if (!grow || sup.compost < scoops) return '';
  sup.compost -= scoops;
  grow.rich = true;
  const pct = Math.round((yieldFactor - 1) * 100);
  const n = `${scoops} scoop${scoops === 1 ? '' : 's'}`;
  return tray ? `You spread ${n} of your own rich compost under it as bedding (about ${pct}% more mushrooms).` : `You mix in ${n} of rich compost (about ${pct}% more mushrooms).`;
}

/** How much bigger a grow's harvests are for the compost in it (1 = none). */
export function compostFactor(g: Grow): number {
  if (!g.rich) return 1;
  return HOMEMADE.bedding.species.includes(g.speciesId) ? HOMEMADE.bedding.yieldFactor : HOMEMADE.boost.yieldFactor;
}

export function startKit(s: GameState, speciesId = kitsInStock(s)[0], useCompost = true): string {
  if (cur(s)) return 'That shelf spot is already in use.';
  if (!speciesId || (s.kitStock[speciesId] ?? 0) <= 0) return 'No grow kits left. Buy more at a store, or make your own in Activities.';
  const sp = species(speciesId);
  // Some mushrooms only grow in one place (chestnuts need the net loft's sea air)
  if (!growsIn(speciesId, roomOf(s, s.selected))) {
    return sp.rooms
      ? `${sp.name} only grows in ${room(sp.rooms[0]).place ?? sp.rooms.map((r) => room(r).short).join(' or ')}. Start this one there.`
      : `${sp.name} won't grow in ${room(roomOf(s, s.selected)).place ?? 'here'}. Start it in a bag space somewhere else.`;
  }
  const vessel = sp.rooms?.[0] === 'mine' ? 'bottle' : 'bag';
  s.kitStock[speciesId]--;
  s.grows[s.selected] = newKit(speciesId);
  const rich = useCompost ? addCompost(s, speciesId) : '';
  const msg = `You start the ${sp.kitName}.${rich ? ` ${rich}` : ''} The white fuzz (mycelium) needs about ${sp.colonizeDays} days, sealed in its ${vessel}, to fill it. Keep the shelf clean so mold can't sneak in.`;
  log(s, msg);
  return msg;
}

/** A freshly started kit. */
export function newKit(speciesId: string): Grow {
  return { speciesId, stage: 'colonizing', daysInStage: 0, flush: 0, humidity: 50, freshAir: 50, quality: 100, dryHours: 0, wetHours: 0, stuffyHours: 0, cleanliness: 100, contamination: null };
}

export function mist(s: GameState): string {
  const g = cur(s);
  if (!g) return 'Nothing to mist.';
  if (!needsCare(g)) {
    return g.stage === 'colonizing' || g.stage === 'resting'
      ? 'No need yet. The bag is sealed and stays moist inside.'
      : g.stage === 'lost' ? 'The kit is ruined. Throw it out.' : 'This kit is spent. Misting won\'t help.';
  }
  const sp = species(g.speciesId);
  g.humidity = clamp(g.humidity + sp.humidity.mistAmount);
  let bruise = '';
  if (sp.mistBruise) {
    g.quality = Math.max(sp.penalties.qualityFloor, g.quality - sp.mistBruise);
    bruise = ` The drips leave little brown bruises on the ${sp.name.toLowerCase()} (quality ${g.quality}%). A humidifier keeps it damp without touching it.`;
  }
  return g.humidity >= Gear.careLines(sp).wet
    ? `Dripping wet! Too much water can cause rot overnight.${bruise}`
    : `Psst psst. Humidity now ${g.humidity}%.${bruise}`;
}

export function fan(s: GameState): string {
  const g = cur(s);
  if (!g) return 'Nothing to fan.';
  if (!needsCare(g)) {
    return g.stage === 'colonizing' || g.stage === 'resting'
      ? 'No need yet. Mycelium likes still, stale air while it grows.'
      : g.stage === 'lost' ? 'The kit is ruined. Throw it out.' : 'This kit is spent. Fanning won\'t help.';
  }
  const sp = species(g.speciesId);
  g.freshAir = clamp(g.freshAir + sp.freshAir.fanAmount);
  g.humidity = clamp(g.humidity - sp.freshAir.fanHumidityCost);
  return g.freshAir >= 100 ? `Plenty of fresh air (100%). Humidity dips to ${g.humidity}%.` : `Fresh air now ${g.freshAir}%. Humidity dips to ${g.humidity}%.`;
}

/**
 * How far along a ready mushroom is. Normally perfect, then getting old, then overripe. Cremini (see 'ripens' in
 * species.json) get a 'ripe' day in between when their caps open into portobellos, and overripe comes a day later.
 */
export function readyPhase(g: Grow): 'perfect' | 'old' | 'ripe' | 'overripe' {
  const after = species(g.speciesId).ripens?.afterDays;
  const d = g.daysInStage;
  if (after !== undefined) return d > after ? 'overripe' : d === after ? 'ripe' : d >= 1 ? 'old' : 'perfect';
  return d >= 2 ? 'overripe' : d >= 1 ? 'old' : 'perfect';
}

export function harvest(s: GameState, spot = s.selected): string {
  const g = s.grows[spot] ?? null;
  if (!g || !canHarvest(g)) return 'Nothing ready to pick.';
  const sp = species(g.speciesId);
  const h = sp.harvest;

  let timing = 1;
  let timingNote = 'picked at the perfect moment';
  // Cremini whose caps have opened are portobellos: a different, pricier mushroom
  let productId = g.speciesId;
  let productName = sp.name;
  let yieldFactor = 1;
  const phase = g.stage === 'fruiting' ? undefined : readyPhase(g);
  if (g.stage === 'fruiting') {
    timing = h.earlyFactor;
    timingNote = 'picked early, so they were still small';
  } else if (phase === 'old') {
    timing = h.gettingOldFactor;
    timingNote = 'a day past their best, edges curling';
  } else if (phase === 'ripe') {
    timingNote = 'picked just as the caps opened';
  } else if (phase === 'overripe') {
    timing = h.overripeFactor;
    timingNote = 'overripe and dropping white spore dust';
  }
  if (sp.ripens && (phase === 'ripe' || phase === 'overripe')) {
    productId = sp.ripens.speciesId;
    productName = sp.ripens.name;
    yieldFactor = sp.ripens.yieldFactor;
  }
  // Golden oysters picked on a hot day come out heavier (the barn runs warmer than the weather outside)
  const hot = sp.warmBonus && tempIn(s, roomOf(s, spot)) >= sp.warmBonus.minTempF ? sp.warmBonus : undefined;
  if (hot) yieldFactor *= hot.yieldFactor;

  // Enoki like stale air, and nameko like it soaking: the right gear setting makes them heavier
  const suit = Gear.suitFactor(g, sp);
  yieldFactor *= suit;
  const suited = sp.likes && suit - 1 >= (sp.likes.yieldFactor - 1) / 2 ? ` ${sp.likes.text}` : '';

  const flushFactor = sp.flushYield[g.flush] ?? sp.flushYield[sp.flushYield.length - 1];
  const richFactor = compostFactor(g); // your own rich compost mixed in
  const roomFactor = room(roomOf(s, spot)).harvestFactor ?? 1; // hand-tended bags at the cabin grow bigger
  const grams = Math.max(5, Math.round((sp.baseYieldGrams * flushFactor * timing * richFactor * roomFactor * yieldFactor * (g.quality / 100)) / 5) * 5);
  const grade: Grade = g.quality >= h.gradeA ? 'A' : g.quality >= h.gradeB ? 'B' : 'C';
  const quality = g.quality;

  // Blue oysters picked on a cool day come out extra blue and sell for more.
  const cool = sp.coolBonus && (room(roomOf(s, spot)).steadyF ?? Wx.today(s).tempF) <= sp.coolBonus.maxTempF ? sp.coolBonus : undefined;
  s.basket.push(stampPicked(s, { day: s.day, speciesId: productId, grams, grade, ...(cool ? { priceFactor: cool.priceFactor } : {}) }));
  s.harvests.push({ day: s.day, speciesId: productId, grams, grade });
  recordHarvest(s, grams, grade);
  const j = s.journal[productId];
  if (!j) s.journal[productId] = { timesHarvested: 1, bestGrade: grade };
  else {
    j.timesHarvested++;
    if (grade < j.bestGrade) j.bestGrade = grade; // 'A' < 'B' < 'C'
  }

  const first = !j;
  g.flush++;
  let next: string;
  if (g.flush >= sp.flushes) {
    g.stage = 'spent';
    g.contamination = null; // a finished kit can't carry mold: nothing cleans it, so an auditor would fail you over it
    next = 'The kit is spent now. Compost it to free the shelf.';
  } else {
    g.stage = 'resting';
    next = `The kit will rest ${sp.restDays} days, then fruit again.`;
  }
  g.daysInStage = 0;
  g.quality = 100; // each flush starts fresh
  g.openHours = undefined;
  g.suitHours = undefined;

  // Say why the grade isn't A, so a perfectly timed pick doesn't look like a contradiction.
  const why = grade === 'A' ? '' : ` Grade ${grade} because of dry or stuffy spells while they grew (quality ${quality}%). Keep both bars above their lines for grade A.`;
  const msg = `Harvested ${grams} g of ${productName} (grade ${grade}), ${timingNote}.${why} Into the basket to sell in town.${cool ? ` ${cool.text}` : ''}${hot ? ` ${hot.text}` : ''}${suited}${sp.ripens && productId === sp.ripens.speciesId ? ` ${sp.ripens.text}` : ''}${first ? ' New journal entry!' : ''} ${next}`;
  log(s, msg);
  return msg;
}

export function compost(s: GameState): string {
  const g = cur(s);
  if (!g || (g.stage !== 'spent' && g.stage !== 'lost')) return 'Nothing to compost.';
  const lost = g.stage === 'lost';
  s.grows[s.selected] = null;
  const n = kitsTotal(s);
  const next = n > 0 ? `You have ${n} kit${n > 1 ? 's' : ''} ready to start (${kitsText(s)}).` : 'You\'re out of kits: the general store in Port Bellows sells them.';
  // A spent kit goes on the compost heap; tend the heap and it becomes rich compost for home-made bags
  let heap = '';
  if (!lost) {
    const sup = supplies(s);
    if (sup.heap < heapMax(s)) {
      sup.heap = Math.min(heapMax(s), sup.heap + HOMEMADE.scoopsPerSpentKit);
      heap = ` It goes on the compost heap (${sup.heap} scoop${sup.heap === 1 ? '' : 's'}). Tend the heap (Activities) to turn it into rich compost.`;
    } else heap = ' The compost heap is full: tend it (Activities) to turn it into rich compost.';
  }
  const msg = lost
    ? `You bag up the ruined kit and take it far from the cabin, so the mold can't spread. The spot is free. ${next}`
    : `You compost the spent kit.${heap} The spot is free. ${next}`;
  log(s, msg);
  return msg;
}

// ---------- Cleaning and contamination ----------

export function contaminant(id: string): ContaminantConfig {
  return CONTAM.contaminants[id];
}

/** Can mold still get in? Not once the kit is finished. */
function canContaminate(g: Grow | null): g is Grow {
  return !!g && g.stage !== 'spent' && g.stage !== 'lost';
}

/** Wipe down the whole shelf, cutting out any mold spots. Takes clock time. */
export function clean(s: GameState): { message: string; bedtime: boolean } {
  const r = currentRoom(s);
  const where = r === 'shelf' ? 'shelf' : room(r).name.toLowerCase();
  const kits = spotsIn(s, r).map((i) => s.grows[i]).filter(canContaminate);
  if (kits.length === 0) return { message: `Nothing in the ${where} needs cleaning.`, bedtime: false };
  const spotted = kits.filter((g) => g.contamination);
  if (spotted.length === 0 && kits.every((g) => g.cleanliness >= 100)) return { message: `The ${where} is already spotless.`, bedtime: false };
  const mins = room(r).cleanMinutes ?? CONTAM.cleanMinutes;
  let message: string;
  if (spotted.length) {
    const c = contaminant(spotted[0].contamination!.type);
    for (const g of spotted) {
      g.contamination = null;
      if (needsCare(g)) g.quality = Math.max(species(g.speciesId).penalties.qualityFloor, g.quality - CONTAM.cutOutQualityCost);
    }
    const n = spotted.length > 1 ? ` on ${spotted.length} bags` : '';
    message = `You carefully cut out the ${c.name.toLowerCase()}${n} and scrub the ${where} (${mins} min). Caught it in time! ${c.lesson}`;
    log(s, message);
  } else {
    message = `You wipe down the ${where} and wash your hands (${mins} min). Spotless.`;
  }
  for (const g of kits) g.cleanliness = 100;
  const bedtime = advanceClock(s, mins);
  return { message, bedtime };
}

/** Tonight's chance of a contamination spot, plus which kind is most likely and why. */
export function contaminationRisk(g: Grow | null, factor = 1): { chance: number; level: 'Low' | 'Medium' | 'High'; likely: string; reason: string } {
  if (!canContaminate(g)) return { chance: 0, level: 'Low', likely: 'green_mold', reason: '' };
  const c = CONTAM.chance;
  const fromDirt = c.fromDirt * (100 - g.cleanliness) / 100;
  const fromWet = c.perWetHour * g.wetHours;
  const sealed = g.stage === 'colonizing' || g.stage === 'resting';
  const home = g.homemade ? HOMEMADE.moldFactor : 1; // home-made bags aren't quite as clean as store kits
  const chance = Math.min(c.max, (c.base + fromDirt + fromWet) * (sealed ? c.sealedBagFactor : 1) * factor * home);
  const level = chance >= CONTAM.riskLevels.high ? 'High' : chance >= CONTAM.riskLevels.medium ? 'Medium' : 'Low';
  const likely = fromWet > fromDirt ? 'bacterial_blotch' : 'green_mold';
  const reasons: string[] = [];
  if (g.cleanliness < 100) reasons.push(g.cleanliness <= 40 ? 'dirty shelf' : 'dusty shelf');
  if (g.wetHours > 0) reasons.push('wet caps');
  if (sealed) reasons.push('sealed bag helps');
  if (factor < 1) reasons.push('air filter helps');
  if (g.homemade) reasons.push('home-made bag');
  return { chance, level, likely, reason: reasons.join(', ') };
}

/**
 * Overnight: an untreated spot spreads and ruins the kit; otherwise mold might appear.
 * Returns report lines, and whether the kit was lost.
 */
function overnightContamination(s: GameState, g: Grow, roomId: string): { lines: string[]; lost: boolean } {
  if (!canContaminate(g)) return { lines: [], lost: false };
  if (g.contamination) {
    const c = contaminant(g.contamination.type);
    g.stage = 'lost';
    g.lostTo = g.contamination.type;
    g.contamination = null;
    g.daysInStage = 0;
    s.kitsLost = (s.kitsLost ?? 0) + 1;
    return { lines: [c.lostText, `Lesson: ${c.lesson}`, 'Throw it out to free the shelf. Next time, a spot caught on the day it appears can be cut out.'], lost: true };
  }
  const risk = contaminationRisk(g, roomMoldFactor(s, roomId));
  if (Math.random() < risk.chance) {
    g.contamination = { type: risk.likely, spottedDay: s.day + 1 };
    return { lines: [contaminant(risk.likely).spotText], lost: false };
  }
  return { lines: [], lost: false };
}

// ---------- The clock ----------

/** "9:40 AM" */
export function clockText(minutes: number): string {
  const step = TIME.displayStepMinutes;
  const m = Math.floor(minutes / step) * step;
  const h24 = Math.floor(m / 60) % 24;
  const mm = String(m % 60).padStart(2, '0');
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${h24 < 12 ? 'AM' : 'PM'}`;
}

/** One in-game hour passes: conditions drift, and bad hours are counted. */
function passHour(s: GameState) {
  const wx = Wx.today(s);
  for (const [i, g] of s.grows.entries()) {
    if (!g || !needsCare(g)) continue;
    const r = roomOf(s, i);
    const { dry: damp, stale } = weatherIn(wx, r);
    const dry = humidityDropFactor(s, r) * damp;
    const sp = species(g.speciesId);
    const line = Gear.careLines(sp);
    if (g.humidity < line.dry) g.dryHours++;
    else if (g.humidity >= line.wet) g.wetHours++;
    if (g.freshAir < line.stale) g.stuffyHours++;
    Gear.countHour(g, sp);
    g.humidity = clamp(g.humidity - Math.round(sp.humidity.hourlyDrop * dry));
    g.freshAir = clamp(g.freshAir - Math.round(sp.freshAir.hourlyDrop * stale));
    runGear(s, g, r);
  }
  const melted = meltCheck(s);
  if (melted.length) {
    (s.news ??= []).push(...melted);
    for (const line of melted) log(s, line);
  }
}

/**
 * Moves the clock forward. Returns true when it reaches bedtime
 * (the caller should then put the player to bed).
 */
export function advanceClock(s: GameState, gameMinutes: number): boolean {
  const target = Math.min(BEDTIME, s.minutes + gameMinutes);
  while (Math.floor(s.minutes / 60) < Math.floor(target / 60)) {
    s.minutes = (Math.floor(s.minutes / 60) + 1) * 60;
    passHour(s);
  }
  s.minutes = target;
  return s.minutes >= BEDTIME;
}

// ---------- Sleeping: ends the day, checks overnight conditions, grows things. ----------

/** Things that happen each morning outside the grow spaces (staff working, cannery batches finishing). */
type MorningHook = (s: GameState) => string[];
const morningHooks: Record<'first' | 'normal' | 'last', MorningHook[]> = { first: [], normal: [], last: [] };
/**
 * Adds a morning step. Its lines go in the morning report. (Lets staff and the cannery live in their own files.)
 * 'when' matters if one step depends on another: the auditor comes 'last', after your cleaners have finished.
 * (Without it the order depended on which file loaded first, and the auditor beat the cleaners: Andrew, 21 Dec.)
 */
export function onMorning(hook: MorningHook, when: 'first' | 'normal' | 'last' = 'normal') {
  morningHooks[when].push(hook);
}
/** Runs every morning step in order. The 'last' ones (audit news) are the big news, so their lines come first. */
function runMorning(s: GameState): string[] {
  const run = (hooks: MorningHook[]) => hooks.flatMap((hook) => hook(s));
  const first = run(morningHooks.first), normal = run(morningHooks.normal), last = run(morningHooks.last);
  return [...last, ...first, ...normal];
}

/** Ends the day. Returns the lines of the next morning's report. */
export function sleep(s: GameState): string[] {
  // Going to bed early doesn't pause the shelf: the rest of the day still plays out.
  advanceClock(s, BEDTIME - s.minutes);

  const multi = s.grows.length > 1;
  // Which bags could spread mold tonight (in a space that shares its air), before the night changes them
  const sources = s.grows.map((g, i) => (g && room(roomOf(s, i)).spread && (g.contamination ? 'spot' : g.stage === 'lost' ? 'ruined' : '')) || '');
  const nights = s.grows.map((g, i) => (g ? nightForGrow(s, g, i) : { before: [] as string[], after: [] as string[], lost: false }));
  const spreadLines = spreadMold(s, sources);

  s.day++;
  s.minutes = DAY_START;
  const surprise = Wx.reviseForecast(s);

  const report: string[] = [];
  s.grows.forEach((g, i) => {
    if (!g) return;
    const lines = [...nights[i].before, ...(spreadLines[i] ?? []), ...morningForGrow(s, g, nights[i].lost, roomOf(s, i))];
    for (const l of lines) report.push(multi ? `${spotName(s, i)}: ${l}` : l);
  });

  if (report.length === 0) report.push('A quiet night. The shelf is empty.');
  report.push(...meltCheck(s, true));
  // Staff and the cannery (see onMorning) go first, so their news isn't cut off the short morning summary
  report.unshift(...runMorning(s));
  s.news = []; // the morning report covers anything that happened yesterday
  const wx = Wx.today(s);
  report.push(`${surprise ? surprise + ' ' : ''}Weather today: ${Wx.describe(wx)}. ${Wx.tip(wx)}`);
  // The notebook shows newest first, so add lines in reverse to keep them in reading order.
  for (const line of [...report].reverse()) log(s, line);
  return report;
}

/** The night's checks for one kit: mold, then how yesterday's care went. */
function nightForGrow(s: GameState, g: Grow, i: number): { before: string[]; after: string[]; lost: boolean } {
  const report: string[] = [];
  // Mold check happens first, using today's wet hours and shelf cleanliness.
  const contam = overnightContamination(s, g, roomOf(s, i));
  report.push(...contam.lines);
  const spread = room(roomOf(s, i)).spread;
  if (spread && g.contamination && !contam.lost) report.push(spread.warning);

  if (needsCare(g)) {
    const sp = species(g.speciesId);
    const before = g.quality;
    const p = sp.penalties;
    const hrs = (n: number) => (n === 1 ? '1 hour' : `${n} hours`);
    if (g.dryHours >= p.hoursBeforeDamage) {
      g.quality -= g.dryHours >= p.hoursBeforeDamage * 3 ? p.dry * 2 : p.dry;
      report.push(`The caps look dry and cracked after ${hrs(g.dryHours)} of dry air. Mist whenever humidity drops below the line.`);
    }
    if (g.wetHours >= p.hoursBeforeWetDamage) {
      g.quality -= p.wet;
      report.push(`Water sat on the caps for ${hrs(g.wetHours)} and some went soggy. A little less misting next time.`);
    }
    if (g.stuffyHours >= p.hoursBeforeDamage) {
      g.quality -= g.stuffyHours >= p.hoursBeforeDamage * 3 ? p.stuffy * 2 : p.stuffy;
      report.push(`The stems grew long and leggy after ${hrs(g.stuffyHours)} of stale air. Fan them during the day.`);
    }
    g.quality = Math.max(p.qualityFloor, g.quality);
    if (g.quality === before && !g.contamination) report.push('The mushrooms had a good day yesterday.');

    const wx = Wx.today(s);
    // A kit that goes to bed in good shape holds there overnight: it can drift down to its good line, never below.
    // (Playtest fix, 16 Dec: waking up already dried out felt like a punishment for sleeping.)
    const overnight = (v: number, drop: number, good: number) => clamp(Math.max(v - drop, v >= good ? Math.min(v, good + 5) : 0));
    const line = Gear.careLines(sp);
    const wasLow = g.humidity < line.dry || g.freshAir < line.stale;
    g.humidity = overnight(g.humidity, Math.round(sp.humidity.nightlyDrop * humidityDropFactor(s, roomOf(s, i)) * weatherIn(wx, roomOf(s, i)).dry), sp.humidity.goodMin);
    g.freshAir = overnight(g.freshAir, Math.round(sp.freshAir.nightlyDrop * weatherIn(wx, roomOf(s, i)).stale), line.stale);
    if (wasLow) report.push('Tip: mist and fan before bed. A kit that goes to bed above both lines stays there overnight.');
  }
  return { before: report, after: [], lost: contam.lost };
}

/**
 * In a space that shares its air (the tent), mold that wasn't cut out can drift to the bags next to it.
 * It only ever gives them a spot (a warning they can cut out the next day), never ruins them outright.
 * Returns report lines per spot.
 */
function spreadMold(s: GameState, sources: string[]): string[][] {
  const lines: string[][] = s.grows.map(() => []);
  sources.forEach((kind, i) => {
    if (!kind) return;
    const spread = room(roomOf(s, i)).spread!;
    const from = s.grows[i]!;
    const type = from.lostTo ?? 'green_mold';
    for (const j of neighbours(s, i)) {
      const g = s.grows[j];
      if (!canContaminate(g) || g.contamination) continue;
      const sealed = g.stage === 'colonizing' || g.stage === 'resting';
      const chance = (kind === 'spot' ? spread.neighbourChance : spread.fromRuinedChance) * (sealed ? spread.sealedFactor : 1) * roomMoldFactor(s, roomOf(s, j));
      if (Math.random() >= chance) continue;
      g.contamination = { type, spottedDay: s.day + 1 };
      const near = spread.mode === 'room' ? 'on the same rack' : 'next to it';
      const why = kind === 'spot' ? `the moldy bag ${near}` : `the ruined bag ${near}`;
      lines[j].push(`Spores drifted over from ${spotName(s, i)} (${why}): a ${contaminant(type).name.toLowerCase()} spot. Cut it out today.`);
    }
  });
  return lines;
}

/** The next morning for one kit: reset the day's counters and grow to the next stage. */
function morningForGrow(s: GameState, g: Grow, lost: boolean, roomId: string): string[] {
  const report: string[] = [];
  g.dryHours = 0;
  g.wetHours = 0;
  g.stuffyHours = 0;
  if (canContaminate(g)) {
    const overripe = g.stage === 'ready' && g.daysInStage >= 1;
    g.cleanliness = Math.max(0, g.cleanliness - CONTAM.dirtPerDay - (overripe ? CONTAM.overripeExtraDirt : 0));
  }
  if (lost) return report;

  const sp = species(g.speciesId);
  g.daysInStage++;
  if (g.stage === 'colonizing' && g.daysInStage >= sp.colonizeDays) {
    g.stage = 'pinning';
    g.daysInStage = 0;
    g.humidity = sp.humidity.afterOpening;
    g.freshAir = sp.freshAir.afterOpening;
    report.push('The bag is fully white! You cut it open and tiny pins are forming. From now on they need moist air and fresh air every day.');
  } else if (g.stage === 'pinning' && g.daysInStage >= sp.pinDays) {
    g.stage = 'fruiting';
    g.daysInStage = 0;
    report.push(sp.stageText?.babies ?? 'The pins are growing into baby mushrooms. You could pick them now, but they\'d be small.');
  } else if (g.stage === 'fruiting' && g.daysInStage >= sp.fruitDays) {
    g.stage = 'ready';
    g.daysInStage = 0;
    report.push(sp.stageText?.ready ?? 'The mushrooms are full-sized: ready to harvest! Pick today for the best yield.');
  } else if (g.stage === 'ready') {
    const phase = readyPhase(g);
    report.push(phase === 'old'
      ? (sp.ripens ? 'The caps are starting to open. Pick now for cremini, or wait one more day for portobellos (heavier and worth more, with more risk of mold).' : 'The cap edges are starting to curl up. Harvest soon.')
      : phase === 'ripe' ? `${sp.ripens!.text} Pick today: any longer and they go over.`
      : 'White spore dust covers the shelf. They\'re overripe.');
  } else if (g.stage === 'resting' && g.daysInStage >= sp.restDays) {
    g.stage = 'pinning';
    g.daysInStage = 0;
    g.humidity = sp.humidity.afterOpening;
    g.freshAir = sp.freshAir.afterOpening;
    report.push('New pins are forming for another flush. Back to misting and fanning.');
  } else if (g.stage === 'colonizing') {
    const pct = Math.round((g.daysInStage / sp.colonizeDays) * 100);
    report.push(`The mycelium has spread through about ${pct}% of the bag.`);
  }
  runGear(s, g, roomId); // gear keeps running overnight, so the morning starts in range
  return report;
}

/** A short line describing where the grow is, for the card on screen. */
export function stageLabel(g: Grow | null): { title: string; detail: string } {
  if (!g) return { title: 'Empty shelf', detail: 'Start a grow kit to begin.' };
  const sp = species(g.speciesId);
  switch (g.stage) {
    case 'colonizing':
      return { title: 'Colonizing', detail: `Day ${g.daysInStage + 1} of ${sp.colonizeDays}. Sealed bag, just wait.` };
    case 'pinning':
      return { title: 'Pinning', detail: 'Tiny pins forming. Keep it damp and airy.' };
    case 'fruiting':
      return { title: 'Fruiting', detail: `Growing. Day ${g.daysInStage + 1} of ${sp.fruitDays}. Not full size yet: wait for Ready!` };
    case 'ready': {
      const phase = readyPhase(g);
      return phase === 'perfect'
        ? { title: 'Ready!', detail: sp.ripens ? 'Perfect little buttons. Pick now for cremini, or wait 2 more days and they open into portobellos.' : 'Perfect size. Harvest today.' }
        : phase === 'old'
          ? { title: 'Getting old', detail: sp.ripens ? 'Caps starting to open. Pick for cremini, or wait 1 more day for portobellos.' : 'Edges curling. Harvest soon.' }
          : phase === 'ripe'
            ? { title: `${sp.ripens!.name}!`, detail: 'Caps wide open: heavier and worth more. Pick today, or they go over.' }
            : { title: 'Overripe', detail: 'Dropping spores. Still edible.' };
    }
    case 'resting':
      return { title: 'Resting', detail: `Recovering for the next flush. Day ${g.daysInStage + 1} of ${sp.restDays}.` };
    case 'spent':
      return { title: 'Spent', detail: 'No more flushes. Compost it.' };
    case 'lost':
      return { title: 'Ruined', detail: `Lost to ${contaminant(g.lostTo ?? 'green_mold').name.toLowerCase()}. Throw it out.` };
  }
}

/**
 * True when nothing needs looking after: every kit is sealed in its bag (colonizing or resting),
 * no mold spots, and no empty spot you could start a kit in.
 */
function canSleepThrough(s: GameState): boolean {
  const grows = allGrows(s);
  if (grows.length === 0) return false;
  if (grows.length < s.grows.length && kitsTotal(s) > 0) return false; // a kit could be started
  return grows.every((g) => (g.stage === 'colonizing' || g.stage === 'resting') && !g.contamination);
}

/** Sleep (and Skip days) only work from 6 PM (Andrew, 20 Dec); falling asleep at midnight always happens. */
export const canSleepNow = (s: GameState): boolean => s.minutes >= TIME.sleepFromHour * 60;

/** What the Sleep button should say. When there's nothing to look after, one tap sleeps until something changes. */
export function sleepLabel(s: GameState): string {
  void s;
  return 'Sleep'; // greyed before sleepFromHour, with no time on it (Andrew, 20 Dec); a tap then says tooEarlyText()
}

/** What a tap on the greyed Sleep button says: go explore, come back around 6 PM. */
export function tooEarlyText(): string {
  const h = TIME.sleepFromHour;
  return TIME.tooEarly.replace('{hour}', `${h > 12 ? h - 12 : h} ${h >= 12 ? 'PM' : 'AM'}`);
}

/**
 * Sleeps one night, or, while every kit is sealed and needs no care,
 * keeps sleeping until one changes stage. Returns the nights slept and the morning report.
 */
/** Is the Hollis Bend inspector due this morning? (Skipping days stops here, so she sees things as they are.) */
function inspectorDue(s: GameState): boolean {
  const b = s.towns?.hollisbend?.booked;
  return b !== undefined && s.day >= b;
}

export function sleepUntilSomethingHappens(s: GameState): { nights: number; report: string[] } {
  const skip = canSleepThrough(s);
  const stages = () => s.grows.map((g) => g?.stage ?? '').join(',');
  const start = stages();
  let nights = 0;
  let report: string[] = [];
  do {
    report = sleep(s);
    nights++;
  } while (skip && canSleepThrough(s) && stages() === start && nights < 30 && !inspectorDue(s) && s.auditNoteDay !== s.day && s.cave?.newsDay !== s.day && s.yard?.newsDay !== s.day && s.harbour?.book?.day !== s.day); // (an audit heads-up or result stops a long sleep so you see it, and so does Pink Night)
  return { nights, report };
}

// ---------- Activities between care tasks ----------

export interface Activity {
  id: string;
  name: string;
  hours: number;
  status: string;
  variants: { result: string; steps: ChoreStep[] }[];
}

export const ACTIVITIES = (activityData as { activities: Activity[] }).activities;

export function hoursLeftToday(s: GameState): number {
  return Math.floor((BEDTIME - s.minutes) / 60);
}

/** Picks which way a chore goes this time (each variant has its own mini-game and result). */
export function pickVariant(a: Activity): number {
  return Math.floor(Math.random() * a.variants.length);
}

/** Why a chore can't be done right now, in a few words (undefined when it can). */
export function activityBlocked(s: GameState, id: string): string | undefined {
  const sup = supplies(s);
  if (id === 'prep' && sup.straw < HOMEMADE.strawPerBag) return 'needs straw';
  if (id === 'compost' && sup.heap <= 0) return 'heap is empty';
  if (id === 'compost' && sup.heapTurned) return 'turned today';
  return undefined;
}

/** What a chore needs, for the activities list: e.g. "Straw: 2 bundles, 1 bag ready". */
export function activityNote(s: GameState, id: string): string {
  const sup = supplies(s);
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  if (id === 'prep') {
    return sup.straw > 0
      ? `You have ${n(sup.straw, 'straw bundle', 'straw bundles')} and ${n(sup.strawBags, 'straw bag', 'straw bags')} ready.`
      : `Needs straw: ${HOMEMADE.farmer.name} sells it at the Port Bellows market ($${HOMEMADE.farmer.strawPrice}). ${n(sup.strawBags, 'straw bag', 'straw bags')} ready.`;
  }
  if (id === 'compost') {
    const bin = `${n(sup.compost, 'scoop', 'scoops')} of rich compost`;
    if (sup.heapTurned) return `Turned today: ready tomorrow morning. You have ${bin}.`;
    return sup.heap > 0 ? `${n(sup.heap, 'scoop', 'scoops')} on the heap. You have ${bin}.` : `The heap is empty: compost a spent kit to start it. You have ${bin}.`;
  }
  return '';
}

/** Spends the activity's hours, after its mini-game. Returns the message, and whether bedtime was reached. */
export function doActivity(s: GameState, id: string, variant = 0): { message: string; bedtime: boolean } {
  const a = ACTIVITIES.find((x) => x.id === id);
  if (!a) return { message: 'Nothing happens.', bedtime: false };
  if (hoursLeftToday(s) < a.hours) {
    return { message: `It's too late in the day for that (${a.hours} h needed).`, bedtime: false };
  }
  const blocked = activityBlocked(s, id);
  if (blocked) return { message: `${a.name}: ${activityNote(s, id)}`, bedtime: false };
  const bedtime = advanceClock(s, a.hours * 60);
  let result = (a.variants[variant] ?? a.variants[0]).result;
  const sup = supplies(s);
  if (id === 'prep') {
    sup.straw -= HOMEMADE.strawPerBag;
    sup.strawBags++;
    result += ` You now have ${sup.strawBags} straw bag${sup.strawBags === 1 ? '' : 's'} ready. Tap + on an empty spot to start a home-made bag (you'll need grain spawn from the general store).`;
  } else if (id === 'compost') {
    sup.heapTurned = true;
    result += ` By tomorrow morning the heap's ${sup.heap} scoop${sup.heap === 1 ? '' : 's'} will be rich compost.`;
  }
  const message = `${a.name} (${a.hours} h): ${result}`;
  log(s, message);
  return { message, bedtime };
}


// ---------- What needs the player's attention ----------

export interface Attention {
  slot: number;
  key: 'spot' | 'dry' | 'stuffy' | 'ready' | 'spent' | 'lost';
  text: string;
  short: string; // a few words, for the warning chip
}

/** Every kit problem the player should know about right now, most urgent first. */
export function attentionList(s: GameState): Attention[] {
  const out: Attention[] = [];
  s.grows.forEach((g, i) => {
    if (!g) return;
    const who = spotName(s, i);
    // Where to go to look after it: "Head to the barn and mist it."
    const r = roomOf(s, i);
    const where = room(r).place ?? (r.startsWith('shed') ? 'the shed' : 'the cabin');
    if (g.contamination) out.push({ slot: i, key: 'spot', text: `${who} has a mold spot! Cut it out today or it spreads.`, short: `${who} has a mold spot` });
    if (g.stage === 'lost') out.push({ slot: i, key: 'lost', text: `${who} is ruined. Throw it out to free the spot.`, short: `${who} is ruined` });
    if (g.stage === 'spent') out.push({ slot: i, key: 'spent', text: `${who} is spent. Compost it to free the spot.`, short: `${who} is spent` });
    if (g.stage === 'ready') out.push({ slot: i, key: 'ready', text: `${who} is ready to harvest!`, short: `${who} is ready to pick` });
    if (needsCare(g)) {
      const sp = species(g.speciesId);
      const line = Gear.careLines(sp);
      if (g.humidity < line.dry) out.push({ slot: i, key: 'dry', text: `${who} is drying out. Head to ${where} and mist it.`, short: `${who} needs misting` });
      if (g.freshAir < line.stale) out.push({ slot: i, key: 'stuffy', text: `${who} needs fresh air. Head to ${where} and fan it.`, short: `${who} needs fresh air` });
    }
  });
  return out;
}
