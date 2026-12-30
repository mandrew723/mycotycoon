// Builds the ready-made games for test mode (?test). What each one contains is in src/data/testStarts.json.
// Anything the game's own data decides (town level money, Bea's tasting, audit timing) is read from that data,
// so the starting points stay right when it is tuned.
import { LEDGER, quietPages } from './ledger';
import data from '../data/testStarts.json';
import { CAVE_IDS, cave, freeSpot, mushroom, type CaveId } from './fantastic';
import { visitGroves } from './truffles';
import { CONTAM, ECON, addSpots, newGame, room, roomsOwned, spotsIn, supplies } from './growLogic';
import { markReached } from './goals';
import { GUIDE_TEXT } from './guide';
import { checkOpenings } from './roads';
import { LEVELS, type TownId } from './townLevels';
import { AUDITS, RIDGE } from './towns';
import { stats } from './stats';
import { seedYard } from './yard';
import { arrive, skipAhead } from './island';
import { updateForecast } from './weather';
import type { GameState, Grade, Stage } from './types';

interface Lot { speciesId: string; grams: number; grade: Grade; wild?: boolean }

/** One starting point. 'from' builds on an earlier one: lists add up, groups merge, and single values are replaced. */
export interface TestStart {
  id: string;
  name: string;
  blurb: string;
  from?: string;
  boxed?: string[]; // automation bought but still in its box
  at: string; // where you appear: a key of 'start' in map.json
  day: number;
  minutes: number;
  money: number;
  totalEarned: number;
  buy: string[]; // item ids from economy.json
  visited: string[];
  roads: string[]; // locked roads already open (ids under 'roads' in towns.json)
  seen: string[]; // cards and welcomes already behind you (ids in milestones.json)
  townLevels: Partial<Record<TownId, number>>;
  towns: GameState['towns'];
  selfIds: string[];
  grown: string[]; // mushrooms already in the journal
  kitStock: Record<string, number>;
  basket: Lot[];
  firstBag?: boolean; // day 1 again: the first kit is sealed, the other spot is empty, and no home-made bag yet (sets off the first-bag tour)
  opening?: boolean; // a brand-new game: your uncle's ledger, then naming the business
  tasting?: boolean; // fill the basket with what Bea's delivery asks for
  truffles?: GameState['truffles']; // groves, barn, pigs and pens
  mold?: boolean; // a couple of bags have mold to clean
  island?: boolean; // you've just landed on Hush Island
  islandWoken?: string[]; // you're back home from there, with these knots awake
  islandHome?: string[]; // and these new mushrooms carried home
  lab?: GameState['lab']; // how far the lab has got
  harbour?: GameState['harbour']; // how far Tess's harbour plan in Saltmere has got
  loftCrop?: string; // grows this in the net loft instead
  rained?: boolean; // it rained yesterday, so there are morels on the burned ridge
  licenceIn?: number; // licence inspections are booked, the first this many days away
  deepChamberOpen?: boolean; // Bea's crew has broken through the back wall of the mine
  found: string[]; // found in the wild (without the field guide puzzle being done)
  // The deep chamber: mushrooms whose clues you have, whose puzzles you've solved, that you've grown before,
  // and what's planted ('age' in days, 'knock' for a waiting Doug)
  cave: { clued?: string[]; solved?: string[]; harvested?: string[]; growing?: { id: string; age: number; knock?: string }[] };
  staff: { id: string; place: string }[];
  pantry: { recipeId: string; grade: Grade; count: number }[];
  yard?: GameState['yard']; // where your buildings stand and which land you own (left out: as an older save would have it)
  land?: Partial<NonNullable<GameState['land']>>; // growers' standing orders, the driver, and the manager (game/land.ts)
}

const FILE = data as unknown as {
  text: { title: string; about: string; resume: string; leave: string };
  crops: Record<string, string[]>; // what grows in each building's spots
  tastingKinds: string[];
  wildKind: string;
  starts: (Partial<TestStart> & { id: string; name: string; blurb: string })[];
};

export const TEST_TEXT = FILE.text;

const isGroup = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Lays one starting point's values over the one it builds on. The basket is what you carry now, so it is replaced. */
function layer(base: Record<string, unknown>, over: Record<string, unknown>): Record<string, unknown> {
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const old = out[k];
    if (Array.isArray(v) && Array.isArray(old) && k !== 'basket') out[k] = [...old, ...v];
    else if (isGroup(v) && isGroup(old)) out[k] = layer(old, v);
    else out[k] = v;
  }
  return out;
}

function resolve(id: string): TestStart {
  const t = FILE.starts.find((x) => x.id === id);
  if (!t) throw new Error(`No test start called ${id}`);
  const base = t.from ? resolve(t.from) : {
    at: 'cabin', day: 1, minutes: 600, money: 0, totalEarned: 0, buy: [], visited: [], roads: [], seen: [], townLevels: {}, towns: {},
    selfIds: [], grown: [], kitStock: {}, basket: [], staff: [], pantry: [], found: [], cave: {},
  };
  // 'tasting' and 'firstBag' belong to the one start that has them, not to the ones built on it
  return layer({ ...base, tasting: false, firstBag: false, opening: false }, t as unknown as Record<string, unknown>) as unknown as TestStart;
}

export const STARTS: TestStart[] = FILE.starts.map((t) => resolve(t.id));

const STAGES: (Stage | null)[] = ['ready', 'fruiting', 'pinning', 'colonizing', null, 'fruiting', 'colonizing', null];

/** Gives you a shop item without the shop's checks (hours, level, what comes first). */
function give(s: GameState, id: string) {
  const item = ECON.shop.find((i) => i.id === id);
  if (!item) throw new Error(`Test start: no shop item called ${id}`);
  if (!s.owned.includes(id)) s.owned.push(id);
  if (item.kind === 'slot') for (const r of [item.room ?? 'shelf', ...(item.alsoRooms ?? [])]) addSpots(s, r, item.addsSpots ?? 1);
}

/** Puts bags in some of your spots, a few at each stage, leaving a couple empty. */
function plant(s: GameState, loftCrop?: string) {
  for (const r of roomsOwned(s)) {
    const kind = r.replace(/\d+$/, '');
    const crops = loftCrop && kind === 'loft' ? [loftCrop] : FILE.crops[kind];
    if (!crops) throw new Error(`Test start: no crop listed for ${room(r).name}`);
    spotsIn(s, r).forEach((i, k) => {
      const stage = STAGES[k % STAGES.length];
      s.grows[i] = stage && {
        speciesId: crops[k % crops.length], stage, daysInStage: stage === 'ready' ? 0 : 1, flush: 0, humidity: 80, freshAir: 80,
        quality: 100, dryHours: 0, wetHours: 0, stuffyHours: 0, cleanliness: 90, contamination: null,
      };
    });
  }
}

/** Fills in the deep chamber: clues, puzzles solved, and what's on its shelves. */
function chamber(s: GameState, t: TestStart) {
  s.deepChamberOpen = true;
  const c = cave(s), { clued = [], solved = [], harvested = [], growing = [] } = t.cave;
  for (const id of new Set([...clued, ...solved, ...harvested])) for (const clue of mushroom(id).clues) c.clues[clue.id] = s.day - 1;
  c.solved = CAVE_IDS.filter((id) => solved.includes(id) || harvested.includes(id));
  for (const id of harvested) {
    c.harvested[id] = 1;
    stats(s).firstFantasticalHarvest ??= s.day - 1;
  }
  if (CAVE_IDS.every((id) => harvested.includes(id))) s.islandSighted ??= s.day - 1; // all five grown: the island is on the map
  for (const g of growing) {
    const planted = s.day - g.age;
    c.spots[freeSpot(s, g.id as CaveId)] = {
      id: g.id, planted, ripeDay: planted + mushroom(g.id).grow.days, quality: 100, peeks: 0,
      knock: g.knock ? { signal: g.knock, until: s.day + 1 } : undefined,
      wakeHour: g.id === 'puffball_mcgee' && g.age >= mushroom(g.id).grow.days ? Math.floor(s.minutes / 60) + 1 : undefined,
    };
  }
}

/** A brand-new game, filled in as if you had played your way to this point. */
export function buildStart(id: string): GameState {
  const t = resolve(id);
  const s = newGame();
  s.day = t.day;
  s.minutes = t.minutes;
  s.money = t.money;
  s.totalEarned = t.totalEarned;
  s.homemadeStarted = ECON.storeKitsAfterHomemade ?? 0;
  s.log = [];
  t.buy.forEach((item) => give(s, item));
  if (t.boxed) { t.boxed.forEach((item) => give(s, item)); s.boxed = [...t.boxed]; }
  s.visited.push(...t.visited);
  s.towns = structuredClone(t.towns);
  s.truffles = t.truffles ? structuredClone(t.truffles) : undefined;
  s.yard = t.yard ? structuredClone(t.yard) : undefined;
  seedYard(s);
  for (const p of s.truffles?.pigs ?? []) Object.assign(p, { arrivesDay: s.day - 10, fedDay: s.day });
  if (s.truffles?.seen) { const seen = s.truffles.seen; s.truffles.seen = false; visitGroves(s); s.truffles.seen = seen; }
  if (t.licenceIn !== undefined) {
    const first = s.day + t.licenceIn;
    (s.towns!.cinderridge ??= {}).licence = { paid: true, visits: RIDGE.licence.visitDays.map((d) => first + d - RIDGE.licence.visitDays[0]) };
  }
  // Buyers who check on you: their next visit is a full round away
  if (s.towns?.hollisbend?.certified) s.towns.hollisbend.audit = { next: s.day + AUDITS.everyDays };
  if (s.towns?.cinderridge?.supplier) s.towns.cinderridge.audit = { next: s.day + AUDITS.everyDays };
  s.selfIds = [...t.selfIds];
  for (const sp of t.selfIds) {
    (s.found ??= {})[sp] = 1;
    (s.recognized ??= {})[sp] = true;
  }
  for (const sp of t.found) (s.found ??= {})[sp] = 1;
  for (const sp of t.grown) {
    s.journal[sp] = { timesHarvested: 3, bestGrade: 'A' };
    s.harvests.push({ day: s.day - 1, speciesId: sp, grams: 300, grade: 'A' });
  }
  plant(s, t.loftCrop);
  if (t.deepChamberOpen) chamber(s, t);
  if (t.mold) s.grows.filter((g) => g && g.stage !== 'colonizing').slice(0, 2).forEach((g) => { g!.contamination = { type: Object.keys(CONTAM.contaminants)[0], spottedDay: s.day }; });
  s.kitStock = { ...t.kitStock };
  supplies(s);
  // Bea's delivery: enough grown kinds, and the last one wild
  const lots: Lot[] = t.tasting
    ? [...FILE.tastingKinds.slice(0, RIDGE.lodge.gate.kinds - RIDGE.lodge.gate.wild), FILE.wildKind]
      .map((speciesId) => ({ speciesId, grams: RIDGE.lodge.gate.grams, grade: RIDGE.lodge.gate.minGrade, wild: speciesId === FILE.wildKind }))
    : t.basket;
  s.basket = lots.map((l) => ({ ...l, day: s.day }));
  s.staff = t.staff.map((p) => ({ ...p, daysWorked: 20 }));
  s.pantry = t.pantry.map((p) => ({ ...p }));
  if (t.land) s.land = { orders: {}, stocked: [], keep: [], days: 0, profits: [], missing: [], ...structuredClone(t.land) };
  s.nextOrderDay = s.day + 1;

  const st = stats(s);
  for (const [town, level] of Object.entries(t.townLevels) as [TownId, number][]) st.townXp[town] = level > 1 ? LEVELS.thresholds[level - 2] : 0;
  markReached(s);
  for (const track of Object.keys(st.seen)) st.claimed[track] = st.seen[track];

  // Cards: the first-day steps are long done, plus whatever this start says is behind you.
  // Anything else (new features, too) still shows when its moment comes.
  s.guide = { done: [...GUIDE_TEXT.steps.map((x) => x.id), ...t.seen, 'went_outside', 'opened_cards', 'opened_guide'], log: [] };
  // Open the roads that got you here, without announcing them again
  s.roadsOpened = [...t.roads];
  checkOpenings(s);
  s.log = [{ day: s.day, text: `Test start: ${t.name}.` }];
  if (t.firstBag) {
    s.homemadeStarted = 0;
    s.guide.tour = 'waiting';
    // The kit is only just started, so the tips from here on (Mist and Fan, harvest, first sale...) are still to come
    const early = ['open_kit', 'wait'];
    s.guide.done = s.guide.done.filter((id) => early.includes(id) || !GUIDE_TEXT.steps.some((x) => x.id === id));
    s.grows = s.grows.map((g, i) => (i === 0 && g ? { ...g, stage: 'colonizing' as const, daysInStage: 0 } : null));
  }
  updateForecast(s);
  if (t.lab) s.lab = structuredClone(t.lab);
  if (t.harbour) s.harbour = structuredClone(t.harbour);
  if (t.islandWoken) skipAhead(s, t.islandWoken, t.islandHome ?? []);
  if (t.island) arrive(s);
  if (t.rained) s.yesterdayWeather = 'rainy';
  // The ledger: pages you'd have read by now are read, and the business has a name
  if (t.opening) return { ...newGame(), ledger: { found: [], unread: [], opening: true } };
  s.company = LEDGER.nameIdeas[0];
  quietPages(s);
  return s;
}
