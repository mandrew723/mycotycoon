// Wandering townsfolk: who is out and about, and what they say when you talk to them.
// All words and numbers live in src/data/townsfolk.json. Nothing about drawing here.
import { oakUp } from './oak';
import data from '../data/townsfolk.json';
import { speciesName } from './forage';
import { weekday, activeOrder } from './orders';
import { auditNotices, lodgeSupplier, weeklyOrder } from './towns';
import { roadOpen } from './roads';
import { townLevel } from './townLevels';
import type { TownId } from './townLevels';
import { folkWanted } from './fantastic';
import { HARBOUR, built, type JobId } from './harbour';
import type { GameState } from './types';

export interface Person {
  id: string;
  name: string;
  town: string; // map area id: town, saltmere, fernhollow, hollisbend, cinderridge
  likes: string[];
  story: string[];
  needs?: JobId; // a visitor, who only comes once this harbour job is done
}

interface Gate { id: string; town: string; lines: string[] }
interface Hint {
  fromDay?: number; toDay?: number; aboveF?: number; withinDays?: number;
  lines?: string[]; here?: string[]; byTown?: Record<string, string[]>; gates?: Gate[];
}
interface Reaction { lines?: string[]; byTown?: Record<string, string[]>; people?: Record<string, string[]> }
interface Config {
  reactWeight: number;
  reactions: Record<string, Reaction>;
  hours: { from: number; until: number };
  shuffleHours: number;
  perTown: number[];
  visitors: number[]; // most visitors in Saltmere at once: with the terrace, then with the ferry
  stepSeconds: number[];
  standStillChance: number;
  spawnRadius: number;
  likeWeight: number;
  people: Person[];
  townStory: Record<string, string[]>;
  hints: Record<string, Hint>;
}

export const FOLK = data as unknown as Config;
const TOWN_NAMES: Record<string, string> = { town: 'Port Bellows', saltmere: 'Saltmere', fernhollow: 'Fernhollow', hollisbend: 'Hollis Bend', cinderridge: 'Cinder Ridge' };
const MARKET_OF: Record<string, string> = { town: 'port_bellows', saltmere: 'saltmere', fernhollow: 'fernhollow', hollisbend: 'hollisbend', cinderridge: 'cinderridge' };
export const FOLK_TOWNS = Object.keys(TOWN_NAMES);


// ---------- Who is out ----------

/** A small repeatable random-number maker, so the same people are out all through one block of hours. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which block of hours it is (changes every 'shuffleHours'), or -1 when nobody is out. */
export function blockOf(minutes: number): number {
  const h = minutes / 60;
  if (h < FOLK.hours.from || h >= Math.max(FOLK.hours.until, HARBOUR.lights.closeHour)) return -1;
  return Math.floor((h - FOLK.hours.from) / FOLK.shuffleHours);
}

/** The people out in each town right now. Same answer all through a block of hours. */
export function whoIsOut(s: GameState): Person[] {
  const block = blockOf(s.minutes);
  if (block < 0) return [];
  const out: Person[] = [];
  const wanted = folkWanted(s);
  FOLK_TOWNS.forEach((town, ti) => {
    // Folk go in for the night, except in Saltmere once the harbour lights are on
    if (s.minutes >= FOLK.hours.until * 60 && !(town === 'saltmere' && built(s, 'lights'))) return;
    const here = FOLK.people.filter((p) => p.town === town && !p.needs);
    const rnd = seeded(s.day * 7919 + block * 104729 + ti * 31 + 17);
    const [lo, hi] = FOLK.perTown;
    const count = Math.min(here.length, lo + Math.floor(rnd() * (hi - lo + 1)));
    const pool = [...here];
    const picked: Person[] = [];
    for (let i = 0; i < count; i++) picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    // Someone who holds a clue you need is always out, in place of the last person picked (src/game/fantastic.ts)
    for (const p of here) if (!picked.includes(p) && wanted.some((x) => x.id === p.id)) picked.splice(-1, 1, p);
    if (!picked.length && here.length && wanted.some((x) => x.town === town)) picked.push(here[0]);
    out.push(...picked);
    // Visitors come on top: three with the terrace, five with the ferry
    const away = FOLK.people.filter((p) => p.town === town && p.needs && built(s, p.needs));
    const visiting = FOLK.visitors[away.some((p) => p.needs === 'lighthouse') ? 1 : 0];
    for (let i = 0; i < visiting && away.length; i++) out.push(away.splice(Math.floor(rnd() * away.length), 1)[0]);
  });
  return out;
}

// ---------- Talking ----------

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function fill(line: string, vars: Record<string, string>) {
  return line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

/** The first forecast day, from 'fromDay' to 'toDay' days ahead, that matches. */
function forecastDay(s: GameState, from: number, to: number, test: (d: GameState['forecast'][number]) => boolean) {
  for (let i = from; i <= to; i++) {
    const d = s.forecast?.[i];
    if (d && test(d)) return d;
  }
  return undefined;
}

/** The step you haven't done yet, in order: Saltmere, Fernhollow, Hollis Bend, Cinder Ridge. */
function nextGateId(s: GameState): string | undefined {
  if (!s.towns?.saltmere?.trial) return 'saltmere';
  if (!s.towns?.fernhollow?.letter && !s.towns?.fernhollow?.member) return 'fernhollow';
  if (!s.towns?.hollisbend?.certified) return 'hollisbend';
  if (!roadOpen(s, 'ridge')) return 'cinderridge';
  return undefined;
}

/** Every hint that fits right now, each already worded, as [kind, line]. */
function fittingHints(s: GameState, p: Person): [string, string][] {
  const H = FOLK.hints;
  const found: [string, string][] = [];
  const add = (kind: string, lines: string[], vars: Record<string, string> = {}) => {
    if (lines.length) found.push([kind, fill(pick(lines), vars)]);
  };

  const rain = forecastDay(s, H.rainSoon.fromDay!, H.rainSoon.toDay!, (d) => d.type === 'rainy');
  if (rain) add('rainSoon', H.rainSoon.lines!, { weekday: weekday(rain.day) });

  if (s.forecast?.[0]?.type === 'rainy') add('afterRain', [...H.afterRain.lines!, ...(H.afterRain.byTown?.[p.town] ?? [])]);

  const hot = forecastDay(s, H.hotDry.fromDay!, H.hotDry.toDay!, (d) => d.tempF > H.hotDry.aboveF! || d.wind === 'windy');
  if (hot) add('hotDry', H.hotDry.lines!, { weekday: weekday(hot.day) });

  if (s.forecast?.[1]?.type === 'foggy') add('foggy', H.foggy.lines!);

  const u = s.surge;
  if (u && u.day === s.day) {
    const mushroom = speciesName(u.speciesId).toLowerCase();
    if (u.market === MARKET_OF[p.town]) add('surge', H.surge.here!, { mushroom });
    else add('surge', H.surge.lines!, { mushroom, town: TOWN_NAMES[u.market === 'port_bellows' ? 'town' : u.market] });
  }

  const within = H.orderDue.withinDays!;
  const marge = activeOrder(s);
  const tess = weeklyOrder(s);
  const due = marge && marge.order.dueDay - s.day <= within && marge.order.dueDay >= s.day
    ? { who: marge.cfg.from, day: marge.order.dueDay }
    : tess && tess.dueDay - s.day <= within && tess.dueDay >= s.day ? { who: tess.cfg.from, day: tess.dueDay } : undefined;
  if (due) add('orderDue', H.orderDue.lines!, { who: due.who, weekday: weekday(due.day) });

  if (s.grows?.some((g) => g?.contamination)) add('mold', H.mold.lines!);

  const t = s.towns?.hollisbend;
  if (t?.booked !== undefined && !t.certified) add('inspection', H.inspection.lines!);

  if (oakUp(s) && H.oak) add('oak', H.oak.lines!);

  // Cinder Ridge (21 Dec): the lodge, the auditors, and what's up the mountain
  const ridgeUp = roadOpen(s, 'ridge');
  if (ridgeUp && !lodgeSupplier(s) && H.lodge) add('lodge', H.lodge.lines!);
  if (H.audit && auditNotices(s).length) add('audit', H.audit.lines!);
  if (ridgeUp && H.ridgeLore) add('ridgeLore', H.ridgeLore.byTown?.[p.town] ?? H.ridgeLore.lines ?? []);

  const gate = H.nextGate.gates!.find((g) => g.id === nextGateId(s));
  if (gate && gate.town !== p.town) add('nextGate', gate.lines);

  return found;
}

/** Does this kind of reaction fit how the game is going right now? (The words live in townsfolk.json 'reactions'.) */
function reactionApplies(s: GameState, p: Person, kind: string): boolean {
  const st = s.stats;
  const hour = s.minutes / 60;
  const town = MARKET_OF[p.town] as TownId;
  switch (kind) {
    case 'newcomer': return s.day <= 4 && !(st?.grownGrams);
    case 'grower': return (st?.grownGrams ?? 0) > 0;
    case 'forager': return (st?.wildPicked ?? 0) >= 3;
    case 'seller': return (st?.market.cur ?? 0) >= 3;
    case 'tidy': return (st?.clean.cur ?? 0) >= 5;
    case 'townGrew': return townLevel(s, town) >= 2;
    case 'townBig': return townLevel(s, town) >= 4;
    case 'veteran': return s.day >= 40;
    case 'wellOff': return s.totalEarned >= 3000;
    case 'badLuck': return (s.kitsLost ?? 0) >= 2;
    case 'saltLights': return built(s, 'lights') && !built(s, 'terrace');
    case 'saltTerrace': return built(s, 'terrace') && !built(s, 'lighthouse');
    case 'saltFerry': return built(s, 'lighthouse');
    case 'evening': return hour >= 17;
    case 'morning': return hour < 10;
    default: return false;
  }
}

/** Every reaction line that fits the player's progress, for this person. */
function reactionLines(s: GameState, p: Person): string[] {
  const out: string[] = [];
  for (const [kind, r] of Object.entries(FOLK.reactions ?? {})) {
    if (!reactionApplies(s, p, kind)) continue;
    out.push(...(r.lines ?? []), ...(r.byTown?.[p.town] ?? []), ...(r.people?.[p.id] ?? []));
  }
  return out;
}

// The last few story lines said, so people don't repeat themselves right away
const recent: string[] = [];

/** Their own story line, a line about their town, or a line that notices how your game is going. */
function storyLine(s: GameState, p: Person): string {
  const weight = FOLK.reactWeight ?? 3;
  const react = reactionLines(s, p);
  const pool = [...p.story, ...(FOLK.townStory[p.town] ?? [])];
  let bag = [...pool];
  for (const l of react) for (let i = 0; i < weight; i++) bag.push(l);
  const fresh = bag.filter((l) => !recent.includes(l));
  if (fresh.length) bag = fresh;
  const line = pick(bag);
  recent.push(line);
  if (recent.length > 12) recent.shift();
  return line;
}

/**
 * Talk to someone. The first time each day they give a hint that fits what's going on
 * (the kinds they like are more likely); after that, a story line. Takes no game time.
 */
export function talk(s: GameState, p: Person): { name: string; text: string; hint: boolean } {
  if (!s.talked || s.talked.day !== s.day) s.talked = { day: s.day, ids: [] };
  const already = s.talked.ids.includes(p.id);
  if (!already) {
    s.talked.ids.push(p.id);
    const options = fittingHints(s, p);
    if (options.length) {
      // Liked kinds count several times over, so people lean towards their favourites without all saying the same thing
      const bag: [string, string][] = [];
      for (const o of options) for (let i = 0; i < (p.likes.includes(o[0]) ? FOLK.likeWeight : 1); i++) bag.push(o);
      return { name: p.name, text: pick(bag)[1], hint: true };
    }
  }
  return { name: p.name, text: storyLine(s, p), hint: false };
}
