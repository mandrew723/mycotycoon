// The guide that runs the whole game: starter tips, milestones ("well done, here's the next step") and town welcomes.
// WHICH card shows right now, and when each one is done, is decided here. The words are in src/data/milestones.json,
// the full list is context-library/milestones.md. No drawing here (that's src/scenes/GuideScene.ts).
import MS from '../data/milestones.json';
import MAPDATA from '../data/map.json';
import { LAMP_PRICE, lampsLit } from './lamps';
import { hoursText, isOpen, oddJobHoursOk, oddJobsLeftToday } from './economy';
import { TOUR_TEXT, bagCost, canFinish, tourOwed, tourRecap } from './bagTour';
import { needsCare, ECON, species, spotsIn } from './growLogic';
import { LEVELS, townLevel, townProgress, type TownId } from './townLevels';
import * as T from './towns';
import * as Tr from './truffles';
import * as Sig from './signature';
import { clockText } from './growLogic';
import * as Fa from './fantastic';
import { speciesName } from './forage';
import { activeOrder } from './orders';
import * as Harbour from './harbour';
import * as Isle from './island';
import { labOpen, onBench, stage } from './lab';
import { hoursOf } from './towns';
import { ROADS, keyMet, levelTowns, roadOpen } from './roads';
import { STAFF, hired, unlocked as staffUnlocked } from './staff';
import * as L from './land';
import type { GameState } from './types';

export type GuidePlace = 'cabin' | 'map';

export interface GuideEntry {
  id: string;
  name?: string;
  tip?: boolean; // titled "Tip" rather than "Milestone"
  text?: string;
  cabin?: string;
  map?: string;
  point?: string;
  gotIt?: boolean;
}

export interface WelcomePage { title: string; text: string; point?: string }
interface WelcomeEntry { id: string; area: string; name: string; pages: WelcomePage[] }

export interface Tip {
  id: string;
  kind: 'tip' | 'milestone';
  text: string;
  gotIt: boolean;
  point?: string;
  walk: boolean; // offer a Take me there button
  toward?: string; // no button yet (a town not walked to): the town's name, written by the arrow that points there
}

export interface Welcome { id: string; name: string; host?: string; pages: WelcomePage[] }

export const GUIDE_TEXT = MS as unknown as {
  title: string; milestoneTitle: string; skipLabel: string; skipConfirm: string; gotItLabel: string; walkLabel: string; walkThereNote: string; caughtUp: string;
  welcomeButtons: { back: string; next: string; done: string; pageOf: string; readAgain: string };
  steps: GuideEntry[]; extras: GuideEntry[]; welcomes: WelcomeEntry[];
  goals: Record<string, string>;
  hosts?: Record<string, { name: string; greeting: string }>;
};

function has(s: GameState, flag: string): boolean {
  return !!s.guide?.done.includes(flag);
}

/** The player stepped outside. Only counts once the first kit is started, so the "Kit started" tip isn't skipped. */
export function wentOutside(s: GameState) {
  if (anyGrow(s) || harvested(s)) mark(s, 'went_outside');
}

/** Remembers something the player did (a step finished, Mist tapped, went outside...). */
export function mark(s: GameState, flag: string) {
  if (s.guide && !s.guide.done.includes(flag)) s.guide.done.push(flag);
}

/** Turns the tips and milestones off for this game. The Journey tab keeps working. */
export function skipAll(s: GameState) {
  if (s.guide) s.guide.off = true;
}

// While a town welcome is open the clock stands still (reading is never a penalty).
let holdClock = false;
export const setClockHeld = (v: boolean) => { holdClock = v; };
export const clockHeld = () => holdClock;

// MapScene asks for a town welcome here; the guide shows it as soon as nothing else is in the way.
let wanted = '';
export const requestWelcome = (id: string) => { wanted = id; };

// The map area the player is standing in (the map keeps this up to date as you walk).
let here = '';
export const setHere = (areaId: string) => { here = areaId; };

const own = (s: GameState, id: string) => s.owned.includes(id);
const anyGrow = (s: GameState) => s.grows.some((g) => g);
const harvested = (s: GameState) => s.harvests.length > 0;
const anyReady = (s: GameState) => s.grows.some((g) => g?.stage === 'ready');
const anyOpen = (s: GameState) => s.grows.some((g) => !!g && needsCare(g));
const growing = (s: GameState) => s.grows.some((g) => g && g.stage !== 'spent' && g.stage !== 'lost');
const kitsLeft = (s: GameState) => Object.values(s.kitStock).some((n) => n > 0);
// A first kit that was lost before it was ever picked: skip ahead to the store tip
const firstKitGone = (s: GameState) => !harvested(s) && anyGrow(s) && !growing(s) && !kitsLeft(s);
const grownInBasket = (s: GameState) => s.basket.some((l) => !l.wild);
const pastSealed = (s: GameState) => s.grows.some((g) => g && g.stage !== 'colonizing') || harvested(s);
// First day only: once the clock reaches 9 PM (Andrew, 20 Dec) the guide suggests sleeping, never before
const bedtimeNow = (s: GameState) => s.day === 1 && s.minutes >= 21 * 60;
// The first kit is still sealed and nothing has been grown yet: the time when there's little else to do (Andrew, 20 Dec). Not tied to day 2: sleeping skips the sealed days when there's nothing to do, so day 2 may never come.
const sealedFirst = (s: GameState) => has(s, 'went_outside') && anyGrow(s) && !pastSealed(s) && !harvested(s);
// The bedtime tip is waiting to show (day 1, 9 PM, not slept yet): the "while you wait" cards hold back so it isn't buried under them
const bedtimePending = (s: GameState) => bedtimeNow(s) && !DONE.bedtime(s) && !has(s, 'bedtime');
// The first kit is gone (lost to mold) before it was ever picked, and nothing new is growing yet
const firstLost = (s: GameState) => !harvested(s) && anyGrow(s) && !growing(s);
const wildInBasket = (s: GameState) => s.basket.some((l) => l.wild);
// Any grain spawn on hand (a straw bag needs one to become a home-made grow bag)
const hasSpawn = (s: GameState) => Object.values(s.supplies?.spawn ?? {}).some((n) => n > 0);
const strawLeft = (s: GameState) => (s.supplies?.straw ?? 0) + (s.supplies?.strawBags ?? 0);
const trial = (s: GameState) => !!s.towns?.saltmere?.trial;
const booked = (s: GameState) => s.towns?.hollisbend?.booked;
const certified = (s: GameState) => !!s.towns?.hollisbend?.certified;
// A failed inspection books itself a week ahead; a fresh booking is for tomorrow
const inspectionFailed = (s: GameState) => { const b = booked(s); return b !== undefined && b > s.day + 1; };
// Port Bellows reaching level 2 also fixes the coast bridge: that one card (coast_open) says both, so the
// "a town grows" card waits for the next town instead of saying the same thing twice
const coastCovers = (s: GameState) => !!s.guide?.log?.some((l) => l.id === 'coast_open')
  || (!!s.roadsOpened?.includes('coast') && !has(s, 'coast_open') && !CLOSE.coast_open(s));
const grownTown = (s: GameState): TownId | undefined => (Object.keys(LEVELS.names) as TownId[])
  .find((t) => townLevel(s, t) >= 2 && !(t === 'port_bellows' && coastCovers(s)));

/** When each starter step counts as done. Later steps also finish earlier ones, so nobody gets stuck. */
const DONE: Record<string, (s: GameState) => boolean> = {
  open_kit: (s) => anyGrow(s) || harvested(s),
  wait: (s) => pastSealed(s) || has(s, 'went_outside') || bedtimeNow(s),
  bedtime: (s) => has(s, 'slept') || s.day > 1 || pastSealed(s) || firstKitGone(s),
  care: (s) => (has(s, 'mist') && has(s, 'fan')) || harvested(s) || firstKitGone(s),
  daily: (s) => has(s, 'daily') || anyReady(s) || harvested(s) || firstKitGone(s),
  harvest: (s) => harvested(s) || firstKitGone(s),
  sell: (s) => (harvested(s) && !grownInBasket(s)) || firstKitGone(s),
  store: (s) => has(s, 'store') || has(s, 'went_store'),
};

/** Steps that wait for the right moment before showing (no card shows in the meantime). */
const READY: Record<string, (s: GameState) => boolean> = {
  wait: anyGrow, // tapping Got it on "Your first kit" must not bring up "Kit started!" before a kit is started
  bedtime: bedtimeNow,
  care: anyOpen,
  daily: anyOpen, // it's about misting and fanning, so there has to be an open bag to do it to
  harvest: anyReady,
  sell: harvested, // tapping Got it on the harvest card early must not bring up "You've harvested your first bag!"
  store: harvested, // "First sale!" only once something has been picked (a first kit lost to mold gets the first_lost card instead)
};

/**
 * A good moment for the first-bag tour: you've seen round Port Bellows, and there's nothing more pressing to do
 * (the first kit is sealed, or its harvest is sold, or it was lost).
 */
const tourMoment = (s: GameState) => tourOwed(s) && has(s, 'welcome_town')
  && (sealedFirst(s) || firstKitGone(s) || (harvested(s) && !anyReady(s) && !grownInBasket(s)));

// Cards the tour may take over from: they say less about the same thing, or can wait
const TOUR_REPLACES = ['d2_forage', 'd2_jobs', 'store', 'finale'];

/** Start the first-bag tour now? Only in Port Bellows, when every step can be finished, and never over another card. */
export function tourDue(s: GameState, place: GuidePlace, current = ''): boolean {
  if (place !== 'map' || here !== 'town' || !s.guide || s.guide.off || !tourMoment(s) || !canFinish(s)) return false;
  const tip = pick(s, place, false, current);
  return !tip || TOUR_REPLACES.includes(tip.id);
}

/** When milestones show (besides not being closed yet). */
const DUE: Record<string, (s: GameState, place: GuidePlace) => boolean> = {
  // Day 2 onwards while the first kit is sealed: a walk through what else there is to do (one card at a time, in this order)
  d2_forage: (s) => sealedFirst(s) && (s.stats?.wildPicked ?? 0) === 0,
  d2_market: (s) => sealedFirst(s) && wildInBasket(s) && has(s, 'first_wild'), // after Wren's card
  // Your first bag starts to pin (or still needs its first Mist and Fan) while you're out: come and see.
  // The Mist and Fan tip itself waits in the cabin (Andrew, 22 Dec)
  pins_out: (s, place) => place === 'map' && anyOpen(s) && !anyReady(s) && !DONE.care(s) && !has(s, 'care'),
  // In Port Bellows, when straw and spawn for your first bag cost more than you have and you've nothing to sell (22 Dec)
  d2_jobs: (s, place) => place === 'map' && here === 'town' && tourMoment(s) && s.money < bagCost(s) && s.basket.length === 0
    && oddJobsLeftToday(s) > 0 && oddJobHoursOk(s),
  // Only for saves from before the first-bag tour, which teaches all of this step by step (Andrew, 22 Dec)
  d2_straw: (s) => !s.guide?.tour && sealedFirst(s) && s.visited.includes('town') && strawLeft(s) === 0,
  mold: (s, place) => place === 'cabin' && s.grows.some((g) => g?.contamination),
  need_spawn: (s) => (s.supplies?.strawBags ?? 0) > 0 && !hasSpawn(s),
  compost_heap: (s) => (s.supplies?.heap ?? 0) > 0,
  compost_ready: (s) => (s.supplies?.compost ?? 0) > 0,
  goals: (s) => Object.values(s.stats?.seen ?? {}).some((n) => n > 0),
  first_order: (s) => !!s.order || (s.ordersDone?.length ?? 0) > 0,
  order_done: (s) => (s.stats?.ordersFilled ?? 0) > 0 && (s.ordersDone?.length ?? 0) > 0,
  first_wild: (s) => (s.stats?.wildPicked ?? 0) > 0,
  field_guide: (s) => own(s, 'field_guide'),
  first_lost: firstLost,
  two_kits: (s) => !own(s, 'shelf_rack') && s.grows.filter((g) => g && g.stage !== 'spent' && g.stage !== 'lost').length >= 2,
  // Not right after buying the rack (Andrew retired that, 20 Dec), but once its new spots are filled (Andrew, 21 Dec)
  rack: (s) => own(s, 'shelf_rack') && !own(s, 'grow_tent') && spotsIn(s, 'shelf').every((i) => s.grows[i]),
  tent: (s) => own(s, 'grow_tent'),
  shed: (s) => own(s, 'shed_roof'),
  shed_sealed: (s) => own(s, 'shed_walls'),
  // After the market shuts, once more shelf space is dealt with, so the lamps never compete with the first rack (30 Dec)
  street_lamps: (s, place) => place === 'map' && here === 'town' && lampsLit(s) === 0 && s.money >= LAMP_PRICE && harvested(s)
    && (own(s, 'shelf_rack') || has(s, 'two_kits')) && !tourOwed(s) && !isOpen('market', s) && s.minutes >= 12 * 60,
  town_level: (s) => !!grownTown(s),
  road_closed: () => false, // retired (Andrew, 20 Dec): the sign panel already says what opens the road, so the card only repeated it
  coast_open: (s) => !!s.roadsOpened?.includes('coast'),
  // Friends couldn't find the café (26 Dec): points them there until Tess has told them about her order
  tess_asks: (s) => s.visited.includes('saltmere') && !has(s, 'tess_asked') && !trial(s) && !s.towns?.saltmere?.permit,
  tess_done: trial,
  permit: (s) => !!s.towns?.saltmere?.permit,
  loft: (s) => own(s, 'loft_buy'),
  // The next time you're outdoors after your first second-town building (net loft or log yard, whichever comes first) and its card:
  // you can hire help now (Andrew, 20 Dec)
  hire_help: (s) => staffUnlocked(s) && (has(s, 'loft') || has(s, 'logyard') || own(s, 'barn_buy')) && !(s.staff?.length),
  letter: (s) => !!s.towns?.fernhollow?.letter,
  letter_ready: (s) => T.selfIdCount(s) >= T.FERN.letter.selfIds && !s.towns?.fernhollow?.letter,
  member: (s) => !!s.towns?.fernhollow?.member,
  valley_open: (s) => !!s.roadsOpened?.includes('valley') && keyMet(s, 'valley'), // (not for older saves whose road opened with membership alone)
  logyard: (s) => own(s, 'logyard_buy'),
  booked: (s) => booked(s) !== undefined && !inspectionFailed(s),
  failed: inspectionFailed,
  certified,
  barn: (s) => own(s, 'barn_buy'),
  contract: () => false, // retired (26 Dec, Q-86): the 'certified' card now says it, since Gus's first offer comes the same morning
  // Cinder Ridge (21 Dec): the mountain road, Bea's tasting and the audits
  ridge_hint: (s) => T.contractsDone(s) >= 1 && !roadOpen(s, 'ridge'),
  ridge_open: (s) => !!s.roadsOpened?.includes('ridge'),
  lodge_ask: (s) => has(s, 'lodge_asked') && !T.lodgeSupplier(s),
  lodge_supplier: T.lodgeSupplier,
  licence_booked: (s) => !!s.towns?.cinderridge?.licence?.visits?.length,
  licence_passed: (s) => !!s.towns?.cinderridge?.licence?.passed && !T.lodgeSupplier(s),
  // Truffles and pigs (Q-80)
  grove_first: (s) => !!s.truffles?.seen,
  raked_first: (s) => (s.truffles?.raked ?? 0) > 0,
  barn_built: (s) => Tr.barnLevel(s) > 0,
  pig_trained: (s) => !!trainedPig(s),
  pig_hunt: (s) => !!pennedPig(s),
  pig_first: (s) => (s.truffles?.pigFinds ?? 0) > 0,
  mine_ready: (s) => !!s.towns?.cinderridge?.mineLease && !own(s, 'mine_lease'),
  mine_open: (s) => own(s, 'mine_lease'),
  // The island's mushrooms come home (Q-84)
  lab_open: labOpen,
  lab_learn: (s) => labAt(s) === 'learn',
  lab_grown: (s) => labAt(s) === 'buyers',
  // Saltmere comes back to life (25 Dec): Tess's plan, then what each finished job lets you do
  harbour_plan: Harbour.planUp,
  harbour_lights: (s) => Harbour.built(s, 'lights'),
  island_more: (s) => !!s.island && Isle.between(s.island) && Isle.goalpostMet(s),
  pink_night: (s) => Harbour.built(s, 'terrace'),
  harbour_ferry: (s) => Harbour.built(s, 'lighthouse'),
  menu_ask: (s) => Sig.menuAsked(s) && own(s, 'mine_lease'),
  menu_order: (s) => !!Sig.menuOrder(s),
  // The deep chamber (Q-80): the clues, the first puzzle, the first harvest, and the island
  cave_air: Fa.chamberOpen,
  cave_puzzle: (s) => !!puzzleWaiting(s) && !s.cave?.solved.length,
  cave_first: (s) => !!grownFirst(s),
  island_seen: (s) => !!s.islandSighted,
  // Growers and the farm that runs itself (Q-81, Q-86): each card waits for the one before it
  growers_open: (s) => L.growersOpen(s) && (has(s, 'ridge_hint') || roadOpen(s, 'ridge')),
  growers_all: (s) => L.farmOpen(s) && has(s, 'cave_first') && !s.island && !L.growerEverywhere(s),
  standing_order: (s) => L.growersOpen(s) && L.hasGrower(s),
  driver_open: (s) => !!s.land?.driverOpen && !L.stockedEnough(s),
  driver_hire: (s) => !!s.land?.driverOpen && L.stockedEnough(s),
  manager_open: (s) => !!s.land?.delivered,
  runs_itself: L.managing,
  ready_to_sail: (s) => (s.land?.days ?? 0) >= L.LAND.days && !!s.islandSighted && !s.island,
  audit_soon: auditWarned,
  audit_failed: (s) => T.banDay(s, 'gus') !== undefined || T.banDay(s, 'bea') !== undefined,
};

const labAt = (s: GameState) => stage(s, onBench(s));
const puzzleWaiting = (s: GameState) => Fa.CAVE_IDS.find((id) => Fa.puzzleReady(s, id));
const grownFirst = (s: GameState) => Fa.CAVE_IDS.find((id) => (s.cave?.harvested[id] ?? 0) > 0);
const trainedPig = (s: GameState) => Tr.pigs(s).find(Tr.trained);
const pennedPig = (s: GameState) => Tr.pigs(s).find((p) => Tr.trained(p) && p.place !== 'barn' && !p.move);

function auditWarned(s: GameState): boolean {
  return !!s.towns?.hollisbend?.audit?.warned || !!s.towns?.cinderridge?.audit?.warned;
}

/** Milestones that close by themselves once their "next step" is done, even if the player never tapped Got it. */
const CLOSE: Record<string, (s: GameState) => boolean> = {
  d2_forage: (s) => (s.stats?.wildPicked ?? 0) > 0,
  d2_market: (s) => !wildInBasket(s),
  pins_out: (s) => DONE.care(s) || has(s, 'care'),
  d2_jobs: (s) => has(s, 'did_job'),
  d2_straw: (s) => strawLeft(s) > 0,
  need_spawn: (s) => hasSpawn(s) || (s.supplies?.strawBags ?? 0) === 0,
  compost_heap: (s) => !!s.supplies?.heapTurned || (s.supplies?.compost ?? 0) > 0 || (s.supplies?.heap ?? 0) === 0,
  first_order: (s) => (!s.order && (s.ordersDone?.length ?? 0) > 0) || has(s, 'went_marge'),
  field_guide: (s) => has(s, 'opened_guide'),
  goals: (s) => has(s, 'opened_cards'), // you've opened the Mycopedia
  first_wild: (s) => Object.keys(s.found ?? {}).length > 0, // Wren has confirmed a find
  first_lost: (s) => growing(s) || harvested(s),
  two_kits: (s) => own(s, 'shelf_rack'),
  street_lamps: (s) => lampsLit(s) > 0,
  rack: (s) => own(s, 'grow_tent'),
  tent: (s) => own(s, 'shed_roof'),
  shed: (s) => ['shed_humidifier', 'shed_fan', 'shed_climate'].some((id) => own(s, id) && !s.boxed?.includes(id)),
  shed_sealed: (s) => own(s, 'cannery_buy'),
  coast_open: (s) => s.visited.includes('saltmere') || has(s, 'read_coast'), // or you've read the open sign
  tess_asks: (s) => trial(s) || has(s, 'tess_asked'),
  tess_done: (s) => !!s.towns?.saltmere?.permit,
  hire_help: (s) => !!s.staff?.length,
  letter: (s) => s.visited.includes('fernhollow') || has(s, 'read_river'),
  letter_ready: (s) => !!s.towns?.fernhollow?.letter,
  member: (s) => own(s, 'logyard_buy') || has(s, 'read_valley'),
  valley_open: (s) => s.visited.includes('hollisbend') || has(s, 'read_valley'),
  booked: (s) => certified(s) || inspectionFailed(s),
  failed: (s) => certified(s) || !inspectionFailed(s),
  certified: (s) => !!T.contract(s) || T.contractsDone(s) > 0,
  ridge_hint: (s) => roadOpen(s, 'ridge') || s.visited.includes('cinderridge'),
  ridge_open: (s) => s.visited.includes('cinderridge') || has(s, 'read_ridge'),
  lodge_ask: T.lodgeSupplier,
  licence_booked: (s) => !s.towns?.cinderridge?.licence?.visits?.length,
  licence_passed: T.lodgeSupplier,
  grove_first: (s) => Tr.hasRake(s) || Tr.barnLevel(s) > 0,
  raked_first: (s) => Tr.barnLevel(s) > 0,
  barn_built: (s) => Tr.pigs(s).length > 0,
  pig_trained: (s) => !!pennedPig(s) || (s.truffles?.pigFinds ?? 0) > 0,
  pig_hunt: (s) => (s.truffles?.pigFinds ?? 0) > 0,
  audit_failed: (s) => T.banDay(s, 'gus') === undefined && T.banDay(s, 'bea') === undefined,
  mine_ready: (s) => own(s, 'mine_lease'),
  mine_open: (s) => spotsIn(s, 'mine').some((i) => s.grows[i]),
  lab_open: (s) => !['away', 'study'].includes(labAt(s)),
  lab_learn: (s) => !['away', 'study', 'studying', 'learn'].includes(labAt(s)),
  lab_grown: (s) => ['deliver', 'done'].includes(labAt(s)),
  harbour_plan: (s) => has(s, 'read_harbour'),
  harbour_lights: (s) => Harbour.built(s, 'terrace') || !!s.harbour?.evening,
  island_more: (s) => (s.island?.trip ?? 1) > 1,
  pink_night: (s) => (s.harbour?.nights ?? 0) > 0,
  harbour_ferry: (s) => (s.harbour?.festivals ?? 0) > 0,
  menu_ask: Sig.onTheMenu,
  menu_order: (s) => !Sig.menuOrder(s),
  cave_air: (s) => Fa.totalClues(s) > 0,
  cave_puzzle: (s) => !!s.cave?.solved.length,
  cave_first: (s) => !!s.islandSighted,
  growers_open: L.hasGrower,
  growers_all: L.growerEverywhere,
  standing_order: (s) => Object.keys(s.land?.orders ?? {}).length > 0,
  driver_open: (s) => !!s.land?.driver || L.stockedEnough(s),
  driver_hire: (s) => !!s.land?.driver,
  manager_open: L.managing,
  runs_itself: (s) => (s.land?.days ?? 0) >= L.LAND.days,
  ready_to_sail: (s) => !!s.island,
};

/** Call when the player goes to bed: after the Mist and Fan tip, one night's sleep finishes the daily-routine tip. */
export function slept(s: GameState) {
  mark(s, 'slept');
  if (DONE.care(s) && anyGrow(s)) mark(s, 'daily');
}

// ---------- The next big goal ----------

/** The one thing to work towards now, up to joining the Fernhollow co-op (later chapters: none yet). */
export function nextGoal(s: GameState): string | undefined {
  if (!harvested(s) && !s.visited.includes('saltmere')) return undefined;
  const say = (key: string, vars: Record<string, string | number> = {}) =>
    GUIDE_TEXT.goals[key].replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k]));
  const salt = s.towns?.saltmere, fern = s.towns?.fernhollow;
  if (fern?.member) return undefined;
  if (s.visited.includes('fernhollow')) return say('member', { price: T.FERN.membership.price });
  if (fern?.letter) return say('river');
  if (!s.visited.includes('saltmere')) {
    if (roadOpen(s, 'coast')) return say('coast');
    const { xp, to } = townProgress(s, 'port_bellows');
    return say('bridge', { left: Math.max(0, (to ?? xp) - xp) });
  }
  if (!salt?.permit) return salt?.trial ? say('permit', { price: T.SALT.permit.price }) : say('tess');
  const need = T.FERN.letter.selfIds, have = T.selfIdCount(s);
  if (have >= need) return say('letter');
  if (own(s, 'field_guide')) return say('names', { need, have });
  return say('guide', { need, price: ECON.shop.find((i) => i.id === 'field_guide')!.price });
}

// ---------- Words with real numbers in them ----------

/** Fills {placeholders} from the game's data. Returns null if one can't be filled (the card is then left out). */
function fill(text: string, s: GameState, id: string): string | null {
  const vars: Record<string, () => string | undefined> = {
    next_goal: () => nextGoal(s) ?? 'Happy growing!',
    market: () => hoursText('market', s),
    store: () => hoursText('store', s),
    bag_cost: () => `$${bagCost(s)}`,
    money: () => `$${s.money}`,
    lamp_price: () => `$${LAMP_PRICE}`,
    own_bags: () => String(ECON.storeKitsAfterHomemade ?? 0),
    saltmere_market: () => hoursOf(T.marketHours('saltmere', s)),
    cafe: () => hoursOf(T.SALT.cafe),
    coop: () => hoursOf(T.FERN.market),
    grocer: () => hoursOf(T.HOLLIS.grocer),
    evening_from: () => clockText(Harbour.HARBOUR.lights.eveningHour * 60),
    evening_more: () => `${Math.round((Harbour.HARBOUR.lights.eveningFactor - 1) * 100)}%`,
    night_day: () => Harbour.HARBOUR.night.weekday,
    night_from: () => clockText(Harbour.HARBOUR.night.fromHour * 60),
    night_grams: () => `${Harbour.HARBOUR.night.grams} g`,
    salt_pays: () => `${Math.round(Harbour.comeback(s).price * 100)}%`,
    salt_buys: () => `${Math.round(Harbour.comeback(s).demand * 100)}%`,
    permit: () => `$${T.SALT.permit.price}`,
    loft: () => { const p = ECON.shop.find((i) => i.id === 'loft_buy')?.price; return p === undefined ? undefined : `$${p}`; },
    membership: () => `$${T.FERN.membership.price}`,
    letter_ids: () => String(T.FERN.letter.selfIds),
    certificate: () => `$${T.HOLLIS.certificate.price}`,
    crate: () => `${T.HOLLIS.grocer.crateGrams / 1000} kg`,
    lodge: () => hoursOf(T.RIDGE.lodge),
    post: () => hoursOf(T.RIDGE.tradingPost),
    valley_towns: () => levelTowns('valley'),
    valley_level: () => String(Math.max(...Object.values(ROADS.valley.needs.townLevels ?? {}))),
    ridge_need: () => String(ROADS.ridge.needs.contracts),
    ridge_have: () => String(Math.min(ROADS.ridge.needs.contracts ?? 0, T.contractsDone(s))),
    audit_days: () => String(T.AUDITS.everyDays),
    ready_name: () => { const id = puzzleWaiting(s); return id && speciesName(id); },
    grown_name: () => { const id = grownFirst(s); return id && speciesName(id); },
    licence_days: () => T.licenceDays(s) || undefined,
    rake: () => `$${Tr.rakePrice()}`,
    piglet: () => `$${Tr.TRUFFLES.pig.price}`,
    feed: () => `$${Tr.feedPrice()}`,
    pig: () => (pennedPig(s) ?? trainedPig(s))?.name,
    rested_finds: () => String(Tr.TRUFFLES.rested.finds),
    rested_days: () => String(Tr.TRUFFLES.rested.days),
    truffle_grams: () => String(T.RIDGE.lodge.truffle.grams),
    infuser: () => { const p = ECON.shop.find((i) => i.id === 'cannery_infuser')?.price; return p === undefined ? undefined : `$${p}`; },
    menu_oil: () => String(Sig.SIG.ask.oil),
    menu_mush: () => T.kg(Sig.SIG.ask.mushroomGrams),
    menu_truffle: () => `${Sig.SIG.ask.truffleGrams} g`,
    menu_due: () => Sig.SIG.weekly.dueWeekday,
    auction_time: () => clockText(Sig.SIG.auction.fromHour * 60),
    tess_day: () => T.SALT.cafe.weekly.dueWeekday,
    town: () => { const t = grownTown(s); return t ? LEVELS.names[t] : undefined; },
    grams: () => (id === 'tess_asks' ? String(T.SALT.cafe.trial.grams) : id === 'first_order' ? String(activeOrder(s)?.cfg.grams ?? '') : undefined),
    grade: () => (id === 'tess_asks' ? T.SALT.cafe.trial.minGrade : id === 'first_order' ? activeOrder(s)?.cfg.minGrade : undefined),
    species: () => {
      if (id === 'first_order') { const c = activeOrder(s)?.cfg; return c ? species(c.speciesId).name.toLowerCase() : undefined; }
      return undefined;
    },
    day: () => {
      if (id === 'first_order') { const o = activeOrder(s)?.order; return o ? `day ${o.dueDay}` : undefined; }
      if (id === 'failed') { const b = booked(s); return b === undefined ? undefined : String(b); }
      return undefined;
    },
    stock: () => T.kg(L.LAND.stock.grams),
    stock_kinds: () => String(L.LAND.stock.kinds),
    stock_towns: () => String(L.LAND.stock.towns),
    self_days: () => String(L.LAND.days),
    boat_line: () => (s.land?.boat ? 'Your boat is ready on the dock.' : 'Repair the old boat on the dock.'),
    coast_note: () => (roadOpen(s, 'coast') ? 'The bridge is fixed, so the road is open.' : 'Its bridge is out until Port Bellows reaches town level 2, and every sale in town helps.'),
  };
  let ok = true;
  const out = text.replace(/\{(\w+)\}/g, (_m, k: string) => {
    const v = vars[k]?.();
    if (v === undefined || v === '') { ok = false; return ''; }
    return v;
  });
  return ok ? out : null;
}

function textFor(e: GuideEntry, place: GuidePlace | 'any'): string | undefined {
  return place === 'any' ? e.text ?? e.cabin ?? e.map : e[place] ?? e.text;
}

// Cards whose Take me there depends on where things stand: your grower's place, or the next shop to win over
const GROW_DOORS: Record<string, string> = { home: 'cabin', saltmere: 'salt-loft', fernhollow: 'fern-logyard', hollisbend: 'hollis-barn', cinderridge: 'ridge-mine' };
function pointOf(e: GuideEntry, s: GameState): string | undefined {
  if (e.point === 'grower_place') {
    const g = hired(s).find((h) => L.growerAt(s, h.place)?.id === h.id && STAFF.places[h.place]);
    return g ? GROW_DOORS[g.place] : undefined;
  }
  if (e.point === 'next_shop') return L.SHOPS.find((x) => x.open(s) && !s.land?.stocked.includes(x.id))?.point;
  return e.point;
}

function toTip(e: GuideEntry, s: GameState, place: GuidePlace | 'any'): Tip | null {
  const raw = textFor(e, place);
  let text = raw ? fill(raw, s, e.id) : null;
  // Until you've walked to a town, its cards ask you to walk there; Take me there comes after (Andrew, 22 Dec)
  const point = pointOf(e, s);
  const town = unvisitedTown(s, point);
  if (text && town) text += ' ' + GUIDE_TEXT.walkThereNote.replace('{place}', town);
  // Every card has a Got it button that dismisses it (Andrew, 20 Dec); the Journey tab still keeps it
  return text ? { id: e.id, kind: e.tip ? 'tip' : 'milestone', text, gotIt: true, point, walk: isPlace(point) && !town, toward: town } : null;
}

const dueHere = (e: GuideEntry, s: GameState, place: GuidePlace | 'any') =>
  !has(s, e.id) && !CLOSE[e.id]?.(s) && (place === 'any' ? DUE[e.id]?.(s, 'cabin') || DUE[e.id]?.(s, 'map') : DUE[e.id]?.(s, place));

/**
 * The card to show in this place right now, or null for none. With ignoreOff it also answers while cards are turned off (for the Journey tab).
 * 'current' is the milestone already on screen: it stays until it's closed (Got it, or its next step done), so a card
 * that comes due meanwhile waits its turn instead of pushing it off the screen half-read.
 */
function pick(s: GameState, place: GuidePlace | 'any', ignoreOff = false, current = ''): Tip | null {
  const g = s.guide;
  if (!g || (g.off && !ignoreOff)) return null;
  const cur = current ? GUIDE_TEXT.extras.find((e) => e.id === current) : undefined;
  if (cur && dueHere(cur, s, place)) {
    const tip = toTip(cur, s, place);
    if (tip) return tip;
  }
  // Milestones for special moments come first, in file order
  for (const e of GUIDE_TEXT.extras) {
    if (!dueHere(e, s, place)) continue;
    if (e.id.startsWith('d2_') && bedtimePending(s)) continue;
    const tip = toTip(e, s, place);
    if (tip) return tip;
  }
  for (const step of GUIDE_TEXT.steps) {
    const done = DONE[step.id] ?? ((st: GameState) => has(st, step.id));
    if (done(s) || has(s, step.id)) continue; // (has: the player tapped Got it)
    if (step.id === 'care' && place === 'map') continue; // waits in the cabin, but mustn't hold up "ready to pick" outdoors
    if (READY[step.id] && !READY[step.id](s)) return null;
    return toTip(step, s, place);
  }
  return null;
}

/** The card to show in this place right now, or null for none. */
export function currentTip(s: GameState, place: GuidePlace, current = ''): Tip | null {
  return pick(s, place, false, current);
}

/** The player tapped Got it on a card. */
export function dismiss(s: GameState, id: string) {
  mark(s, id);
}

/** Called each time a card first shows: adds it to the journey log (the Journey tab). */
export function shown(s: GameState, id: string) {
  if (!s.guide) return;
  const log = (s.guide.log ??= []);
  if (!log.some((l) => l.id === id)) log.push({ id, day: s.day });
}

/** A mold tip that was never dismissed counts as learned once the mold is cleaned up. Milestones whose next step is done close by themselves. */
export function tidy(s: GameState) {
  L.refreshLand(s);
  if (!s.guide) return;
  if (has(s, 'mold_seen') && !s.grows.some((x) => x?.contamination)) mark(s, 'mold');
  if (s.grows.some((x) => x?.contamination)) mark(s, 'mold_seen');
  // (Only ones that have come due: a milestone whose moment hasn't come yet isn't closed.)
  for (const e of GUIDE_TEXT.extras) {
    if (has(s, e.id) || !CLOSE[e.id]?.(s)) continue;
    if (DUE[e.id]?.(s, 'cabin') || DUE[e.id]?.(s, 'map') || s.guide.log?.some((l) => l.id === e.id)) mark(s, e.id);
  }
}

// ---------- Town welcomes ----------

function viewWelcome(s: GameState, w: WelcomeEntry): Welcome | null {
  const pages: WelcomePage[] = [];
  for (const p of w.pages) {
    const text = fill(p.text, s, w.id);
    if (text === null) return null; // a number can't be filled in: leave the card out
    pages.push({ title: p.title, text, point: p.point });
  }
  // The town's key person leads the tour: their greeting is the first page
  const host = GUIDE_TEXT.hosts?.[w.area];
  if (host) pages.unshift({ title: w.name, text: host.greeting });
  return { id: w.id, name: w.name, host: host?.name, pages };
}

/** The welcome for a map area, if this game still owes it (not turned off, not seen yet). */
export function welcomeFor(s: GameState, areaId: string): Welcome | null {
  if (!s.guide || s.guide.off) return null;
  const w = GUIDE_TEXT.welcomes.find((x) => x.area === areaId && !has(s, x.id));
  return w ? viewWelcome(s, w) : null;
}

/** Any welcome by id, for reading again from the Journey tab. */
export function welcomeById(s: GameState, id: string): Welcome | null {
  const w = GUIDE_TEXT.welcomes.find((x) => x.id === id);
  return w ? viewWelcome(s, w) : null;
}

/** The welcome the map asked for, once, if it's still wanted. */
export function takeWelcomeRequest(s: GameState): Welcome | null {
  const id = wanted;
  wanted = '';
  if (!id || !s.guide || s.guide.off || has(s, id)) return null;
  return welcomeById(s, id);
}

// ---------- The Journey tab ----------

export interface JourneyRow { id: string; day: number; name: string; text: string | null; welcome: boolean }

/** The next step (or null if all caught up), and every card shown so far, newest first. Works with cards turned off. */
export function journey(s: GameState): { next: string | null; rows: JourneyRow[] } {
  const next = pick(s, 'cabin', true) ?? pick(s, 'map', true) ?? pick(s, 'any', true);
  const rows = [...(s.guide?.log ?? [])].reverse().map((l): JourneyRow => {
    if (l.id === 'bag_tour') return { id: l.id, day: l.day, name: TOUR_TEXT.name, text: tourRecap(s), welcome: false };
    const w = GUIDE_TEXT.welcomes.find((x) => x.id === l.id);
    if (w) return { id: l.id, day: l.day, name: `Welcome to ${w.name}`, text: null, welcome: true };
    const e = [...GUIDE_TEXT.extras, ...GUIDE_TEXT.steps].find((x) => x.id === l.id);
    const tip = e ? toTip(e, s, 'any') : null;
    return { id: l.id, day: l.day, name: e?.name ?? l.id, text: tip?.text ?? null, welcome: false };
  });
  return { next: next?.text ?? nextGoal(s) ?? null, rows };
}

// ---------- Old saves ----------

/**
 * Saves from before the guide: give them one, with everything they're already past marked done, so no flood of cards.
 * Town welcomes stay un-done, so each shows once on the next walk into that town.
 */
export function seed(s: GameState) {
  s.guide = { done: [], log: [] };
  const past = harvested(s);
  for (const step of GUIDE_TEXT.steps) {
    const done = DONE[step.id] ?? (() => false);
    if (past || done(s)) mark(s, step.id);
  }
  for (const e of GUIDE_TEXT.extras) {
    if (DUE[e.id]?.(s, 'cabin') || DUE[e.id]?.(s, 'map')) mark(s, e.id);
  }
}


// ---------- "Take me there": a card's button walks the player to the place it's about ----------

interface Area { id: string; name: string; fromX: number; toX?: number; fromY?: number; toY?: number }
const MAP = MAPDATA as unknown as { objects: { id: string; door?: number[] }[]; areas: Area[] };
const PLACES = new Map(MAP.objects.filter((o) => o.door).map((o) => [o.id, o.door!]));
// The map areas that are towns (your cabin and the roads between aren't)
const TOWNS = new Set(GUIDE_TEXT.welcomes.map((w) => w.area));

/** The name of the town this card points into, if the player hasn't walked there yet. */
function unvisitedTown(s: GameState, point?: string): string | undefined {
  const door = point ? PLACES.get(point) : undefined;
  if (!door) return undefined;
  const [x, y] = door;
  // Same order as the map: a boxed area first, else the last open-ended one that starts left of the door
  const area = MAP.areas.find((a) => a.toX !== undefined && x >= a.fromX && x <= a.toX && y >= (a.fromY ?? 0) && y <= (a.toY ?? Infinity))
    ?? MAP.areas.filter((a) => a.toX === undefined && x >= a.fromX).pop();
  return area && TOWNS.has(area.id) && !s.visited.includes(area.id) ? area.name : undefined;
}
/** Is this card point a building or sign on the map (so the player can be walked there)? */
export const isPlace = (point?: string): boolean => !!point && PLACES.has(point);

let walkWanted = '';
/** Asked for from the cabin: the map walks the player there once it opens. */
export const requestWalk = (point: string) => { walkWanted = point; };
export const takeWalkRequest = (): string => { const w = walkWanted; walkWanted = ''; return w; };

/** Is this card one of the one-off milestones (not a starter step)? Those only ever show once. */
export const isExtra = (id: string): boolean => GUIDE_TEXT.extras.some((e) => e.id === id);
