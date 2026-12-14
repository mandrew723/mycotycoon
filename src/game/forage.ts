// Foraging rules: forage spots in the woods, rare finds, the expert, and the collection journal.
// All numbers live in src/data/forage.json. Nothing about drawing here.
import forageData from '../data/forage.json';
import { advanceClock, growableSpecies, log, species, speciesLock } from './growLogic';
import * as Wx from './weather';
import type { GameState } from './types';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'special';
export interface FindConfig {
  id: string;
  name: string;
  rarity: Rarity;
  kind: 'edible' | 'curiosity' | 'fantastical';
  grams: [number, number];
  perHundredGrams?: number;
  found: string;
  expertLine: string;
}
interface ForageConfig {
  spotsPerDay: number;
  extraSpotsWhen: Record<string, number>;
  pickMinutes: number;
  uncommonEvery: number;
  rareEvery: number;
  rarityWeights: Record<Rarity, number>;
  finderBonus: Record<Rarity, number>;
  expert: { name: string; title: string; minutes: number; hello: string; nothing: string };
  safetyNote: string;
  finds: FindConfig[];
}

export const FORAGE = forageData as unknown as ForageConfig;
const RANK: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, special: 3 };
export const RARITY_LABEL: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', special: 'Very rare' };

export function findConfig(id: string): FindConfig | undefined {
  return FORAGE.finds.find((f) => f.id === id);
}

/** A mushroom's display name, whether it's grown on the shelf or found in the woods. */
export function speciesName(id: string): string {
  return species(id)?.name ?? findConfig(id)?.name ?? id;
}

/** Makes sure the forage state exists (older saves don't have it). */
export function forageState(s: GameState) {
  s.forage ??= { day: 0, spots: [], sinceUncommon: 0, sinceRare: 0 };
  s.finds ??= [];
  s.found ??= {};
  return s.forage;
}

/**
 * Each morning, scatters fresh forage spots over the given woods tiles.
 * Rain and fog bring out more mushrooms.
 */
export function refreshSpots(s: GameState, candidates: [number, number][]) {
  const f = forageState(s);
  if (f.day === s.day) return;
  const wx = Wx.today(s);
  const count = Math.min(candidates.length, FORAGE.spotsPerDay + (FORAGE.extraSpotsWhen[wx.type] ?? 0));
  const pool = [...candidates];
  f.spots = [];
  for (let i = 0; i < count; i++) {
    const k = Math.floor(Math.random() * pool.length);
    f.spots.push(pool.splice(k, 1)[0]);
  }
  f.day = s.day;
}

export function spotAt(s: GameState, x: number, y: number): boolean {
  return forageState(s).spots.some(([sx, sy]) => sx === x && sy === y);
}

/** Rolls which mushroom is at a spot, with bad-luck protection so nobody goes too long without something good. */
function rollFind(s: GameState): FindConfig {
  const f = forageState(s);
  let minRank = 0;
  if (f.sinceUncommon + 1 >= FORAGE.uncommonEvery) minRank = 1;
  if (f.sinceRare + 1 >= FORAGE.rareEvery) minRank = 2;
  const pool = FORAGE.finds.filter((x) => RANK[x.rarity] >= minRank);
  // Pick a rarity by weight, then a species of that rarity
  const rarities = [...new Set(pool.map((x) => x.rarity))];
  const total = rarities.reduce((n, r) => n + FORAGE.rarityWeights[r], 0);
  let roll = Math.random() * total;
  let rarity = rarities[0];
  for (const r of rarities) {
    roll -= FORAGE.rarityWeights[r];
    if (roll < 0) { rarity = r; break; }
  }
  const options = pool.filter((x) => x.rarity === rarity);
  return options[Math.floor(Math.random() * options.length)];
}

/** Picks the mushroom at a forage spot. Returns what to show, or undefined if there's no spot here. */
export function pick(s: GameState, x: number, y: number): { message: string; rarity: Rarity; bedtime: boolean } | undefined {
  const f = forageState(s);
  const i = f.spots.findIndex(([sx, sy]) => sx === x && sy === y);
  if (i < 0) return undefined;
  f.spots.splice(i, 1);
  const find = rollFind(s);
  const rank = RANK[find.rarity];
  f.sinceUncommon = rank >= 1 ? 0 : f.sinceUncommon + 1;
  f.sinceRare = rank >= 2 ? 0 : f.sinceRare + 1;
  const [lo, hi] = find.grams;
  const grams = Math.round((lo + Math.random() * (hi - lo)) / 5) * 5;
  s.finds!.push({ id: find.id, grams, day: s.day });
  const bedtime = advanceClock(s, FORAGE.pickMinutes);
  const wow = rank >= 3 ? 'Whoa! ' : rank === 2 ? 'A rare find! ' : rank === 1 ? 'Ooh, something different. ' : '';
  const message = `${wow}${find.found} (${grams} g, unconfirmed: take it to ${FORAGE.expert.name} in Port Bellows to identify it.)`;
  log(s, `Foraged: ${find.found} Unconfirmed until ${FORAGE.expert.name} checks it.`);
  return { message, rarity: find.rarity, bedtime };
}

/**
 * The expert identifies every unconfirmed find. Edible ones go in the basket to sell;
 * curiosities and fantastical finds go in the journal only. First finds earn a finder's bonus.
 */
export function confirmFinds(s: GameState): { lines: string[]; bedtime: boolean } {
  forageState(s);
  const finds = s.finds!;
  if (finds.length === 0) return { lines: [FORAGE.expert.nothing], bedtime: false };
  const lines = [FORAGE.expert.hello];
  let bonus = 0;
  const seen = new Set<string>();
  for (const item of finds) {
    const cfg = findConfig(item.id);
    if (!cfg) continue;
    const first = !s.found![item.id];
    s.found![item.id] = (s.found![item.id] ?? 0) + 1;
    if (cfg.kind === 'edible') s.basket.push({ day: item.day, speciesId: item.id, grams: item.grams, grade: 'A' });
    if (seen.has(item.id)) continue; // say each species once
    seen.add(item.id);
    const count = finds.filter((x) => x.id === item.id).length;
    let line = first ? `• ${cfg.expertLine}` : `• ${cfg.name}${count > 1 ? ` ×${count}` : ''}, no doubt about it.`;
    if (first) {
      const b = FORAGE.finderBonus[cfg.rarity];
      bonus += b;
      line += ` New journal page! (+$${b} finder's bonus)`;
    }
    lines.push(line);
  }
  const edible = finds.filter((x) => findConfig(x.id)?.kind === 'edible');
  if (edible.length) lines.push(`The edible ones (${edible.reduce((n, x) => n + x.grams, 0)} g) go in your basket to sell at the market.`);
  if (bonus) {
    s.money += bonus;
    s.totalEarned += bonus;
  }
  s.finds = [];
  log(s, `${FORAGE.expert.name} identified your finds.${bonus ? ` Finder's bonus: $${bonus}.` : ''}`);
  const bedtime = advanceClock(s, FORAGE.expert.minutes);
  return { lines, bedtime };
}

/** The collection journal: every mushroom, with unfound ones hidden as "???". */
export function journalText(s: GameState): string {
  forageState(s);
  const lines: string[] = [];
  lines.push('GROWN BY YOU');
  for (const id of growableSpecies()) {
    const j = s.journal[id];
    const lock = speciesLock(s, id);
    if (j) lines.push(`  ✓ ${speciesName(id)}: harvested ${j.timesHarvested}×, best grade ${j.bestGrade}`);
    else if (lock) lines.push(`  🔒 ${speciesName(id)}: ${lock}`);
    else lines.push(`  · ${speciesName(id)}: not harvested yet`);
  }
  const total = FORAGE.finds.length;
  const have = FORAGE.finds.filter((f) => s.found![f.id]).length;
  lines.push('', `FOUND IN THE WOODS  (${have} of ${total})`);
  const missing = new Map<string, number>();
  for (const f of FORAGE.finds) {
    const n = s.found![f.id];
    const tag = RARITY_LABEL[f.rarity];
    if (!n) missing.set(tag, (missing.get(tag) ?? 0) + 1);
    else {
      const what = f.kind === 'edible' ? '' : f.kind === 'curiosity' ? ', collection only' : ', a piece kept alive for growing one day';
      lines.push(`  ✓ ${f.name}  (${tag}): found ${n}×${what}`);
    }
  }
  if (missing.size) lines.push(`  ? Still to find: ${[...missing].map(([tag, n]) => `${n} ${tag.toLowerCase()}`).join(', ')}`);
  const waiting = s.finds!.length;
  if (waiting) lines.push('', `${waiting} unconfirmed find${waiting > 1 ? 's' : ''} waiting for ${FORAGE.expert.name} in Port Bellows.`);
  lines.push('', FORAGE.safetyNote);
  return lines.join('\n');
}
