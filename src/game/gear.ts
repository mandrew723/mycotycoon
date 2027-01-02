// Fan and humidifier settings (Andrew, 1 Jan): each rack's gear can be off, low, normal, or high.
// A few mushrooms do better on another setting. Numbers and words: src/data/gear.json. Nothing about drawing here.
import data from '../data/gear.json';
import type { GameState, Grow, SpeciesConfig } from './types';

export type Level = 'off' | 'low' | 'normal' | 'high';
export type Dial = 'air' | 'damp';
export const LEVELS: Level[] = ['off', 'low', 'normal', 'high'];
const B = data.bands;

export const words = (key: keyof typeof data.words, vars: Record<string, string> = {}) => data.words[key].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
export const dialName = (dial: Dial) => words(dial === 'air' ? 'fan' : 'humidifier');

export const levelOf = (s: GameState, roomId: string, dial: Dial): Level => s.gearLevels?.[roomId]?.[dial] ?? 'normal';

export function setLevel(s: GameState, roomId: string, dial: Dial, level: Level) {
  const room = ((s.gearLevels ??= {})[roomId] ??= {});
  if (level === 'normal') delete room[dial];
  else room[dial] = level;
}

/** The lines a mushroom needs to stay between. One that likes stale or soaking air has wider ones. */
export function careLines(sp: SpeciesConfig): { dry: number; wet: number; stale: number } {
  const air = sp.likes?.air;
  return {
    dry: sp.humidity.goodMin,
    wet: sp.likes?.damp === 'high' ? 101 : sp.humidity.tooWet, // (101: it can't be too wet)
    stale: air === 'off' ? 0 : air === 'low' ? Math.max(0, sp.freshAir.goodMin + B.airLowFrom) : sp.freshAir.goodMin,
  };
}

/** The part of the air or humidity bar where it grows heavier, if it has one. */
export function likedBand(sp: SpeciesConfig, dial: Dial): [number, number] | undefined {
  if (dial === 'damp') return sp.likes?.damp ? [B.dampHighOver, 100] : undefined;
  if (sp.likes?.air === 'off') return [0, B.airOffUnder];
  return sp.likes?.air === 'low' ? [careLines(sp).stale, sp.freshAir.goodMin - 1] : undefined;
}

/** Does this bag have the air it likes right now? */
export function suits(g: Grow, sp: SpeciesConfig): boolean {
  const within = (v: number, band?: [number, number]) => !band || (v >= band[0] && v <= band[1]);
  return !!sp.likes && within(g.freshAir, likedBand(sp, 'air')) && within(g.humidity, likedBand(sp, 'damp'));
}

/** Counted every hour a bag is open. */
export function countHour(g: Grow, sp: SpeciesConfig) {
  if (!sp.likes) return;
  g.openHours = (g.openHours ?? 0) + 1;
  if (suits(g, sp)) g.suitHours = (g.suitHours ?? 0) + 1;
}

/** How much heavier this flush gets for the air it's had (1 = no extra). */
export function suitFactor(g: Grow, sp: SpeciesConfig): number {
  if (!sp.likes || !g.openHours) return 1;
  return 1 + (sp.likes.yieldFactor - 1) * Math.min(1, (g.suitHours ?? 0) / g.openHours / B.fullAt);
}

/** When the fan starts and stops for this mushroom on this setting, or undefined when it's off. */
export function fanFor(level: Level, goodMin: number, gear: { turnOnBelow: number; fillTo: number; humidityCost: number }): { below: number; to: number; cost: number } | undefined {
  if (level === 'off') return undefined;
  if (level === 'normal') return { below: goodMin + gear.turnOnBelow, to: goodMin + gear.fillTo, cost: gear.humidityCost };
  const L = data.air[level];
  return { below: goodMin + L.startAt, to: Math.max(5, goodMin + L.stopAt), cost: gear.humidityCost * L.dries };
}

/** What the humidifier holds the air at on this setting, or undefined when it's off. */
export function dampFor(level: Level, sp: SpeciesConfig, above: number): number | undefined {
  if (level === 'off') return undefined;
  if (level === 'high') return 100;
  if (level === 'low') return sp.humidity.goodMin + data.damp.low.holdAt;
  return Math.min(sp.humidity.tooWet - 1, sp.humidity.goodMin + above);
}

/** How a mushroom gets on with a rack's settings. 'has' = which gear the rack owns (the rest you do by hand). */
export function verdict(s: GameState, roomId: string, sp: SpeciesConfig, has: Record<Dial, boolean>): { text: string; mood: 'loves' | 'fine' | 'bad' } {
  const lines = careLines(sp);
  const air = has.air ? levelOf(s, roomId, 'air') : undefined;
  const damp = has.damp ? levelOf(s, roomId, 'damp') : undefined;
  const say = (key: 'loves' | 'fine' | 'stuffy' | 'dry' | 'wet', mood: 'loves' | 'fine' | 'bad') => ({ text: words(key, { name: sp.name }), mood });
  const lowAir = Math.max(0, sp.freshAir.goodMin + data.air.low.startAt);
  if ((air === 'off' && lines.stale > 0) || (air === 'low' && lowAir < lines.stale)) return say('stuffy', 'bad');
  if (damp === 'off' || damp === 'low') return say('dry', 'bad');
  if (damp === 'high' && lines.wet <= 100) return say('wet', 'bad');
  const want: [Dial, Level] | undefined = sp.likes?.air ? ['air', sp.likes.air] : sp.likes?.damp ? ['damp', sp.likes.damp] : undefined;
  if (!want || !has[want[0]]) return say('fine', 'fine');
  if (levelOf(s, roomId, want[0]) === want[1]) return say('loves', 'loves');
  return { text: words('could', { name: sp.name, gear: dialName(want[0]), level: words(want[1]).toLowerCase() }), mood: 'fine' };
}
