// All grow-loop rules live here, separate from what's drawn on screen,
// so the visuals can later become pixel art without touching the rules.
import speciesData from '../data/species.json';
import timeData from '../data/time.json';
import activityData from '../data/activities.json';
import type { GameState, Grade, Grow, SpeciesConfig } from './types';

const SPECIES = speciesData as unknown as Record<string, SpeciesConfig>;
const LOG_LIMIT = 40;
export const TIME = timeData as { dayStartHour: number; bedtimeHour: number; realSecondsPerGameHour: number; displayStepMinutes: number };
const DAY_START = TIME.dayStartHour * 60;
const BEDTIME = TIME.bedtimeHour * 60;

export function species(id: string): SpeciesConfig {
  return SPECIES[id];
}

export function newGame(): GameState {
  const s: GameState = { version: 1, day: 1, minutes: DAY_START, grow: null, basketGrams: 0, harvests: [], journal: {}, log: [] };
  log(s, 'You arrive at the cabin near Port Bellows. A pearl oyster grow kit sits on the shelf.');
  return s;
}

function log(s: GameState, text: string) {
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

export function startKit(s: GameState, speciesId = 'pearl_oyster'): string {
  if (s.grow) return 'The shelf is already in use.';
  const sp = species(speciesId);
  s.grow = { speciesId, stage: 'colonizing', daysInStage: 0, flush: 0, humidity: 50, freshAir: 50, quality: 100, dryHours: 0, wetHours: 0, stuffyHours: 0 };
  const msg = `You start the ${sp.kitName}. The white fuzz (mycelium) needs about ${sp.colonizeDays} days, sealed in its bag, to fill it. Nothing to do but wait.`;
  log(s, msg);
  return msg;
}

export function mist(s: GameState): string {
  const g = s.grow;
  if (!g) return 'Nothing to mist.';
  if (!needsCare(g)) {
    return g.stage === 'colonizing' || g.stage === 'resting'
      ? 'No need yet. The bag is sealed and stays moist inside.'
      : 'This kit is spent. Misting won\'t help.';
  }
  g.humidity = clamp(g.humidity + species(g.speciesId).humidity.mistAmount);
  return g.humidity >= species(g.speciesId).humidity.tooWet
    ? 'Dripping wet! Too much water can cause rot overnight.'
    : 'Psst psst. The air feels damp.';
}

export function fan(s: GameState): string {
  const g = s.grow;
  if (!g) return 'Nothing to fan.';
  if (!needsCare(g)) {
    return g.stage === 'colonizing' || g.stage === 'resting'
      ? 'No need yet. Mycelium likes still, stale air while it grows.'
      : 'This kit is spent. Fanning won\'t help.';
  }
  const sp = species(g.speciesId);
  g.freshAir = 100;
  g.humidity = clamp(g.humidity - sp.freshAir.fanHumidityCost);
  return 'Fresh air in. It dries the air a little, too.';
}

export function harvest(s: GameState): string {
  const g = s.grow;
  if (!g || !canHarvest(g)) return 'Nothing ready to pick.';
  const sp = species(g.speciesId);
  const h = sp.harvest;

  let timing = 1;
  let timingNote = 'picked at the perfect moment';
  if (g.stage === 'fruiting') {
    timing = h.earlyFactor;
    timingNote = 'picked early, so they were still small';
  } else if (g.daysInStage === 1) {
    timing = h.gettingOldFactor;
    timingNote = 'a day past their best, edges curling';
  } else if (g.daysInStage >= 2) {
    timing = h.overripeFactor;
    timingNote = 'overripe and dropping white spore dust';
  }

  const flushFactor = sp.flushYield[g.flush] ?? sp.flushYield[sp.flushYield.length - 1];
  const grams = Math.max(5, Math.round((sp.baseYieldGrams * flushFactor * timing * (g.quality / 100)) / 5) * 5);
  const grade: Grade = g.quality >= h.gradeA ? 'A' : g.quality >= h.gradeB ? 'B' : 'C';

  s.basketGrams += grams;
  s.harvests.push({ day: s.day, speciesId: g.speciesId, grams, grade });
  const j = s.journal[g.speciesId];
  if (!j) s.journal[g.speciesId] = { timesHarvested: 1, bestGrade: grade };
  else {
    j.timesHarvested++;
    if (grade < j.bestGrade) j.bestGrade = grade; // 'A' < 'B' < 'C'
  }

  const first = !j;
  g.flush++;
  let next: string;
  if (g.flush >= sp.flushes) {
    g.stage = 'spent';
    next = 'The kit is spent now. Compost it to free the shelf.';
  } else {
    g.stage = 'resting';
    next = `The kit will rest ${sp.restDays} days, then fruit again.`;
  }
  g.daysInStage = 0;
  g.quality = 100; // each flush starts fresh

  const msg = `Harvested ${grams} g of ${sp.name} (grade ${grade}), ${timingNote}.${first ? ' New journal entry!' : ''} ${next}`;
  log(s, msg);
  return msg;
}

export function compost(s: GameState): string {
  if (!s.grow || s.grow.stage !== 'spent') return 'Nothing to compost.';
  s.grow = null;
  const msg = 'You compost the spent kit. The shelf is free for a new one.';
  log(s, msg);
  return msg;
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
  const g = s.grow;
  if (!g || !needsCare(g)) return;
  const sp = species(g.speciesId);
  if (g.humidity < sp.humidity.goodMin) g.dryHours++;
  else if (g.humidity >= sp.humidity.tooWet) g.wetHours++;
  if (g.freshAir < sp.freshAir.goodMin) g.stuffyHours++;
  g.humidity = clamp(g.humidity - sp.humidity.hourlyDrop);
  g.freshAir = clamp(g.freshAir - sp.freshAir.hourlyDrop);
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

/** Ends the day. Returns the lines of the next morning's report. */
export function sleep(s: GameState): string[] {
  const report: string[] = [];
  const g = s.grow;

  // Going to bed early doesn't pause the shelf: the rest of the day still plays out.
  advanceClock(s, BEDTIME - s.minutes);

  if (g && needsCare(g)) {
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
    if (g.quality === before) report.push('The mushrooms had a good day yesterday.');

    g.humidity = clamp(g.humidity - sp.humidity.nightlyDrop);
    g.freshAir = clamp(g.freshAir - sp.freshAir.nightlyDrop);
  }

  s.day++;
  s.minutes = DAY_START;

  if (g) {
    g.dryHours = 0;
    g.wetHours = 0;
    g.stuffyHours = 0;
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
      report.push('The pins have become baby oyster clusters. You could pick them now, but they\'d be small.');
    } else if (g.stage === 'fruiting' && g.daysInStage >= sp.fruitDays) {
      g.stage = 'ready';
      g.daysInStage = 0;
      report.push('The clusters are full-sized with flat caps: ready to harvest! Pick today for the best yield.');
    } else if (g.stage === 'ready') {
      report.push(g.daysInStage === 1
        ? 'The cap edges are starting to curl up. Harvest soon.'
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
  }

  if (report.length === 0) report.push('A quiet night. The shelf is empty.');
  // The notebook shows newest first, so add lines in reverse to keep them in reading order.
  for (const line of [...report].reverse()) log(s, line);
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
      return { title: 'Fruiting', detail: `Growing. Day ${g.daysInStage + 1} of ${sp.fruitDays}.` };
    case 'ready':
      return g.daysInStage === 0
        ? { title: 'Ready!', detail: 'Perfect size. Harvest today.' }
        : g.daysInStage === 1
          ? { title: 'Getting old', detail: 'Edges curling. Harvest soon.' }
          : { title: 'Overripe', detail: 'Dropping spores. Still edible.' };
    case 'resting':
      return { title: 'Resting', detail: `Recovering for the next flush. Day ${g.daysInStage + 1} of ${sp.restDays}.` };
    case 'spent':
      return { title: 'Spent', detail: 'No more flushes. Compost it.' };
  }
}

/** What the Sleep button should say. When there's nothing to look after, one tap sleeps until something changes. */
export function sleepLabel(s: GameState): string {
  const g = s.grow;
  if (g?.stage === 'colonizing') return 'Sleep until it\'s ready';
  if (g?.stage === 'resting') return 'Sleep until it regrows';
  return 'Sleep';
}

/**
 * Sleeps one night, or, while the kit is sealed (colonizing or resting) and needs no care,
 * keeps sleeping until it changes stage. Returns the nights slept and the morning report.
 */
export function sleepUntilSomethingHappens(s: GameState): { nights: number; report: string[] } {
  const skippable = (g: Grow | null) => !!g && (g.stage === 'colonizing' || g.stage === 'resting');
  const startStage = s.grow?.stage;
  let nights = 0;
  let report: string[] = [];
  do {
    report = sleep(s);
    nights++;
  } while (skippable(s.grow) && s.grow?.stage === startStage && nights < 30);
  return { nights, report };
}

// ---------- Activities between care tasks ----------

export interface Activity {
  id: string;
  name: string;
  hours: number;
  status: string;
  results: string[];
}

export const ACTIVITIES = (activityData as { activities: Activity[] }).activities;

export function hoursLeftToday(s: GameState): number {
  return Math.floor((BEDTIME - s.minutes) / 60);
}

/** Spends the activity's hours. Returns the message, and whether bedtime was reached. */
export function doActivity(s: GameState, id: string): { message: string; bedtime: boolean } {
  const a = ACTIVITIES.find((x) => x.id === id);
  if (!a) return { message: 'Nothing happens.', bedtime: false };
  if (hoursLeftToday(s) < a.hours) {
    return { message: `It's too late in the day for that (${a.hours} h needed).`, bedtime: false };
  }
  const bedtime = advanceClock(s, a.hours * 60);
  const result = a.results[Math.floor(Math.random() * a.results.length)];
  const message = `${a.name} (${a.hours} h): ${result}`;
  log(s, message);
  return { message, bedtime };
}
