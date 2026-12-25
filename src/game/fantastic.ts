// The deep chamber and the five made-up mushrooms (Q-80, build brief Cinder Ridge 3, part C): clues, puzzles solved,
// growing, fortunes, and the island that appears once all five have been grown.
// Every word and number is in src/data/fantastic.json. Nothing about drawing here (that's src/scenes/CaveScene.ts).
import data from '../data/fantastic.json';
import { ECON, advanceClock, attentionList, clockText, log, onMorning, roomOf, room, speciesLock } from './growLogic';
import { findConfig, forageState, speciesName } from './forage';
import { celebrate, recordHarvest, stats } from './stats';
import { listWords } from './townLevels';
import type { BasketLot, CaveGrow, CaveState, GameState, Grade } from './types';

export type CaveId = keyof typeof data.mushrooms;
export interface Clue { id: string; at: string; from: string; where: string; text: string }
interface GrowNumbers {
  days: number; grams?: number; about: string; ready: string;
  knockDays?: number[]; knockWait?: number; missQuality?: number;
  trayPrice?: number;
  peekLoss?: number; minShare?: number;
  startGrams?: number; burstOver?: number; wakeFrom?: number; wakeTo?: number; regrowDays?: number; burst?: string;
}
interface Mushroom { town: string; find: string; puzzle: string; clues: Clue[]; grow: GrowNumbers; growPage: string }

export const CAVE = data;
export const CAVE_IDS = data.order as CaveId[];
/** Mother Mossy's own nook comes after the ordinary spots. */
export const MOSSY: CaveId = 'old_mother_mossy';
export const MOSSY_SPOT = data.spots;

export const mushroom = (id: string): Mushroom => (data.mushrooms as unknown as Record<string, Mushroom>)[id];
const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (m, k: string) => String(vars[k] ?? m));

export const chamberOpen = (s: GameState): boolean => !!s.deepChamberOpen;

/** The chamber's part of the save, made the first time it's needed. */
export function cave(s: GameState): CaveState {
  const c = (s.cave ??= { clues: {}, misses: {}, solved: [], spots: [], harvested: {} });
  while (c.spots.length < data.spots + 1) c.spots.push(null);
  return c;
}

// ---------- Clues ----------

export const foundWild = (s: GameState, id: string): boolean => (forageState(s), (s.found![id] ?? 0) > 0);
export const cluesHave = (s: GameState, id: string): Clue[] => mushroom(id).clues.filter((c) => s.cave?.clues[c.id] !== undefined);
export const hasAllClues = (s: GameState, id: string): boolean => cluesHave(s, id).length === mushroom(id).clues.length;
export const solved = (s: GameState, id: string): boolean => !!s.cave?.solved.includes(id);
export const puzzleReady = (s: GameState, id: string): boolean => chamberOpen(s) && foundWild(s, id) && hasAllClues(s, id) && !solved(s, id);
export const totalClues = (s: GameState): number => Object.keys(s.cave?.clues ?? {}).length;

/** The clue waiting at a place, if the chamber is open and you don't have it yet. */
export function clueAt(s: GameState, ...at: string[]): { id: CaveId; clue: Clue } | undefined {
  if (!chamberOpen(s)) return undefined;
  for (const id of CAVE_IDS) {
    const clue = mushroom(id).clues.find((c) => at.includes(c.at) && s.cave?.clues[c.id] === undefined);
    if (clue) return { id, clue };
  }
  return undefined;
}

/** Writes a clue down. Returns what to show. */
export function learn(s: GameState, id: CaveId, clue: Clue): { title: string; text: string } {
  const w = data.words, name = speciesName(id);
  cave(s).clues[clue.id] = s.day;
  const n = cluesHave(s, id).length;
  const note = !hasAllClues(s, id) ? w.clueSaved : foundWild(s, id) ? w.clueAll : w.clueAllNoFind;
  log(s, `A clue about ${name}, from ${clue.from[0].toLowerCase() === 'a' ? clue.from[0].toLowerCase() + clue.from.slice(1) : clue.from}.`);
  return { title: fill(w.clueTitle, { name }), text: `${clue.text}\n\n${fill(note, { n, name, find: mushroom(id).find + '.' })}` };
}

/** Townsfolk who hold a clue you still need are always out and about in the daytime, so nobody waits on luck. */
export function folkWanted(s: GameState): { id?: string; town?: string }[] {
  if (!chamberOpen(s)) return [];
  return CAVE_IDS.flatMap((id) => mushroom(id).clues)
    .filter((c) => s.cave?.clues[c.id] === undefined)
    .flatMap((c): { id?: string; town?: string }[] => (c.at.startsWith('folk:') ? [{ id: c.at.slice(5) }] : c.at.startsWith('town:') ? [{ town: c.at.slice(5) }] : []));
}

// ---------- Puzzles ----------

/** This game's version of a puzzle: a number that stays the same, so leaving and coming back changes nothing. */
export function puzzleSeed(s: GameState, id: CaveId): number {
  const seeds = (cave(s).seeds ??= {});
  return (seeds[id] ??= 1 + Math.floor(Math.random() * 1e9));
}
export const stage = (s: GameState, id: CaveId): number => s.cave?.stage?.[id] ?? 0;
export function nextStage(s: GameState, id: CaveId): void {
  (cave(s).stage ??= {})[id] = stage(s, id) + 1;
  if (hintsHad(s, id) > 2) cave(s).hints![id] = 2; // the near-answer was for the last part
}

export const hintsHad = (s: GameState, id: string): number => s.cave?.hints?.[id] ?? 0;
/** Wren's next hint costs a little time. Returns true if that reached bedtime. */
export function takeHint(s: GameState, id: CaveId): boolean {
  (cave(s).hints ??= {})[id] = hintsHad(s, id) + 1;
  return advanceClock(s, data.wrongMinutes);
}

/** A wrong answer: ten minutes go by, and that's all. Returns true if that reached bedtime. */
export function wrongAnswer(s: GameState, id: CaveId): boolean {
  const c = cave(s);
  c.misses[id] = (c.misses[id] ?? 0) + 1;
  return advanceClock(s, data.wrongMinutes);
}

export function solve(s: GameState, id: CaveId): string {
  const c = cave(s);
  if (!c.solved.includes(id)) c.solved.push(id);
  const line = fill(data.words.solved, { name: speciesName(id) });
  log(s, line);
  return line;
}

// ---------- Growing ----------

export const spots = (s: GameState): (CaveGrow | null)[] => cave(s).spots;
const firstEmpty = (s: GameState): number => spots(s).findIndex((g, i) => !g && i !== MOSSY_SPOT);
export const freeSpot = (s: GameState, id: CaveId): number => (id === MOSSY ? (spots(s)[MOSSY_SPOT] ? -1 : MOSSY_SPOT) : firstEmpty(s));

/** What planting this one costs: only Pinchworth needs anything (a cremini tray). */
export function plantCost(s: GameState, id: CaveId): { kit: boolean; price: number } {
  if (id !== 'captain_pinchworth') return { kit: false, price: 0 };
  return (s.kitStock.cremini ?? 0) > 0 ? { kit: true, price: 0 } : { kit: false, price: mushroom(id).grow.trayPrice! };
}

export function plant(s: GameState, id: CaveId, spot: number): string {
  const g = mushroom(id).grow, name = speciesName(id), list = spots(s);
  if (!solved(s, id) || list[spot] || (id === MOSSY) !== (spot === MOSSY_SPOT)) return '';
  const cost = plantCost(s, id);
  if (s.money < cost.price) return `The tray is $${cost.price}. You have $${s.money}.`;
  if (cost.kit) s.kitStock.cremini--;
  s.money -= cost.price;
  list[spot] = { id, planted: s.day, ripeDay: s.day + g.days, quality: 100, peeks: 0 };
  log(s, `Planted ${name} in the deep chamber.`);
  return `${name} is planted: about ${g.days} days. ${fill(g.about, { days: g.days })}`;
}

/** Puffball McGee on the morning he wakes: what he weighs this hour, and whether he has burst. */
export function mcgee(s: GameState, g: CaveGrow): { awake: boolean; burst: boolean; grams: number } {
  const n = mushroom('puffball_mcgee').grow;
  if (g.wakeHour === undefined || s.day < g.ripeDay) return { awake: false, burst: false, grams: 0 };
  const hours = Math.floor(s.minutes / 60) - g.wakeHour;
  const last = Math.ceil(Math.log2((n.burstOver! + 1) / n.startGrams!)); // the first hour he's over the limit
  if (s.day > g.ripeDay || hours > last) return { awake: false, burst: true, grams: 0 };
  return { awake: hours >= 0, burst: false, grams: hours >= 0 ? n.startGrams! * 2 ** hours : 0 };
}

export function ripe(s: GameState, g: CaveGrow): boolean {
  return g.id === 'puffball_mcgee' ? mcgee(s, g).awake : s.day >= g.ripeDay;
}

/** What you'd get by picking now. */
export function gramsNow(s: GameState, g: CaveGrow): number {
  const n = mushroom(g.id).grow;
  if (g.id === 'puffball_mcgee') return mcgee(s, g).grams;
  if (g.id === 'grumpus') return Math.round(n.grams! * Math.max(n.minShare!, 1 - n.peekLoss! * (g.peeks ?? 0)));
  return n.grams!;
}
export const gradeNow = (g: CaveGrow): Grade => (g.quality >= 85 ? 'A' : g.quality >= 60 ? 'B' : 'C');

/** Puts back any McGee who burst while nobody was looking. Returns the news. */
export function settle(s: GameState): string[] {
  const news: string[] = [];
  if (!s.cave) return news;
  for (const g of spots(s)) {
    if (g?.id !== 'puffball_mcgee' || !mcgee(s, g).burst) continue;
    const n = mushroom(g.id).grow;
    g.ripeDay = s.day + n.regrowDays!;
    g.wakeHour = undefined;
    const line = fill(n.burst!, { days: n.regrowDays! });
    log(s, line);
    news.push(line);
  }
  return news;
}

/** Lifting the cover off Grumpus to see how he's doing. */
export function peek(g: CaveGrow): void { g.peeks = (g.peeks ?? 0) + 1; }

/** Doug knocked and you answered. Right: he's happy. Wrong: ten minutes, and he knocks again. */
export function answerKnock(s: GameState, g: CaveGrow, signal: string): { right: boolean; bedtime: boolean } {
  if (g.knock?.signal !== signal) return { right: false, bedtime: advanceClock(s, data.wrongMinutes) };
  g.knock = undefined;
  return { right: true, bedtime: false };
}

/** Picks what's growing in a spot. Returns the news lines (and whether that reached bedtime). */
export function harvest(s: GameState, spot: number): { lines: string[]; bedtime: boolean; island: boolean } {
  const c = cave(s), g = c.spots[spot];
  if (!g || !ripe(s, g)) return { lines: [], bedtime: false, island: false };
  const id = g.id as CaveId, name = speciesName(id), grams = gramsNow(s, g), grade = gradeNow(g);
  c.spots[spot] = null;
  s.basket.push({ day: s.day, speciesId: id, grams, grade });
  s.harvests.push({ day: s.day, speciesId: id, grams, grade });
  recordHarvest(s, grams, grade);
  const j = s.journal[id];
  if (!j) s.journal[id] = { timesHarvested: 1, bestGrade: grade };
  else { j.timesHarvested++; if (grade < j.bestGrade) j.bestGrade = grade; }
  c.harvested[id] = (c.harvested[id] ?? 0) + 1;
  stats(s).firstFantasticalHarvest ??= s.day; // growers can be hired from here on (Q-81)
  const lines = [`You pick ${grams} g of ${name}, grade ${grade}. ${data.words.onlyBea}`];
  if (id === MOSSY) lines.push(fortune(s, c.harvested[id] - 1));
  for (const l of lines) log(s, l);
  // All five grown at least once: the island shows itself
  const island = !s.islandSighted && CAVE_IDS.every((k) => (c.harvested[k] ?? 0) > 0);
  if (island) {
    s.islandSighted = s.day;
    lines.push(data.words.island);
    log(s, data.words.island);
  }
  return { lines, bedtime: advanceClock(s, data.harvestMinutes), island };
}

/** Mother Mossy's fortunes, one per harvest, in turn. */
function fortune(s: GameState, n: number): string {
  const f = data.fortunes[n % data.fortunes.length];
  if (f.id === 'culture') {
    const kind = f.kinds!.find((k) => ECON.shop.some((i) => i.kind === 'kit' && i.speciesId === k) && !speciesLock(s, k)) ?? 'pearl_oyster';
    s.kitStock[kind] = (s.kitStock[kind] ?? 0) + f.kits!;
    return fill(f.text, { n: f.kits!, name: speciesName(kind).toLowerCase() });
  }
  if (f.id === 'spot') {
    const free = s.truffles?.spots?.orchard?.find((p) => !p.species && (p.dugUntil ?? 0) <= s.day);
    if (free) {
      free.species = 'white_truffle';
      free.day = s.day;
      return f.text;
    }
  }
  const g = data.fortunes.find((x) => x.id === 'guest')!;
  cave(s).guestUntil = s.day + g.days! - 1;
  return fill(g.text, { pct: Math.round(g.bonus! * 100), day: cave(s).guestUntil! });
}

// ---------- Each morning ----------

onMorning((s) => {
  if (!s.cave || !chamberOpen(s)) return [];
  const lines = settle(s);
  const say = (line: string, big = false) => { lines.push(line); if (big) celebrate(s, line); };
  for (const g of spots(s)) {
    if (!g) continue;
    const n = mushroom(g.id).grow, name = speciesName(g.id);
    if (g.knock && s.day > g.knock.until) {
      g.knock = undefined;
      g.quality -= n.missQuality!;
      say(`Nobody answered ${name}, so he's a little put out.`);
    }
    if (n.knockDays?.includes(s.day - g.planted) && s.day < g.ripeDay) {
      const asks = data.puzzles.doug.signals.filter((x) => x.id !== 'pick'); // three knocks only when he's ready
      g.knock = { signal: asks[Math.floor(Math.random() * asks.length)].id, until: s.day + n.knockWait! - 1 };
      say(`${name} is knocking in the deep chamber. He'd like an answer by the end of tomorrow.`, true);
    }
    if (s.day !== g.ripeDay) continue;
    if (g.id === 'puffball_mcgee') {
      g.wakeHour = n.wakeFrom! + Math.floor(Math.random() * (n.wakeTo! - n.wakeFrom! + 1));
      say(fill(n.ready, { grams: n.startGrams!, hour: clockText(g.wakeHour * 60) }), true);
    } else say(n.ready, true);
  }
  // Once you've grown a Doug, he keeps an ear on your other bags
  if (s.cave.harvested.doorbell_doug) {
    const need = attentionList(s).filter((a) => a.key === 'spot' || a.key === 'dry' || a.key === 'stuffy');
    const bags = new Set(need.map((a) => a.slot));
    if (bags.size) {
      const where = [...new Set([...bags].map((i) => room(roomOf(s, i)).name.toLowerCase()))];
      say(fill(data.words.dougKnocks, { n: bags.size, where: listWords(where) }).replace('1 of your bags need you', '1 of your bags needs you'));
    }
  }
  if (lines.length) s.cave.newsDay = s.day; // a long sleep stops here, so you see it
  return lines;
}, 'last');

/** "Grown 2 times", "Planted, about 4 days to go"... for the Cave air page. */
export function growStatus(s: GameState, id: string): string {
  const n = s.cave?.harvested[id] ?? 0;
  const g = s.cave?.spots.find((x) => x?.id === id);
  if (g) return ripe(s, g) ? 'Ready to pick!' : daysLeft(s, g);
  return n ? `Grown ${n === 1 ? 'once' : `${n} times`}` : solved(s, id) ? 'Ready to plant' : '';
}

export function daysLeft(s: GameState, g: CaveGrow): string {
  const d = g.ripeDay - s.day;
  if (d > 0) return `${d} day${d === 1 ? '' : 's'} to go`;
  return g.wakeHour !== undefined ? `Wakes at ${clockText(g.wakeHour * 60)}` : 'Any moment now';
}

/** True for the made-up mushrooms' lots. */
export const isFantastical = (l: Pick<BasketLot, 'speciesId'>): boolean => findConfig(l.speciesId)?.kind === 'fantastical';
