// Foraging rules: forage spots in the woods, rare finds, the expert, and the collection journal.
// All numbers live in src/data/forage.json. Nothing about drawing here.
import forageData from '../data/forage.json';
import catalogData from '../data/catalog.json';
import { advanceClock, derivedName, log, species } from './growLogic';
import * as Wx from './weather';
import { melts, stampPicked } from './melt';
import { recordWildPick } from './stats';
import type { GameState } from './types';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'special';
export interface FindConfig {
  id: string;
  name: string;
  rarity: Rarity;
  kind: 'edible' | 'curiosity' | 'fantastical';
  grams: [number, number];
  perHundredGrams?: number;
  onlyAt?: string; // only grows at one place (hen of the woods: the old oak), never at ordinary forage spots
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
  headland: Zone;
  mosswood: Zone;
  oak: { tile: [number, number]; everyDays: number; staysDays: number; find: string; note: string; upNote: string; nextNote: string };
}
/** A patch with its own forage spots and finds (the headland, the mossy woods). */
interface Zone { spotsPerDay: number; extraSpotsWhen: Record<string, number>; finds: { id: string; grams: [number, number]; weight?: number }[] }

export const FORAGE = forageData as unknown as ForageConfig;
const RANK: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, special: 3 };
export const RARITY_LABEL: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', special: 'Very rare' };

export function findConfig(id: string): FindConfig | undefined {
  return FORAGE.finds.find((f) => f.id === id);
}

/** A mushroom's display name, whether it's grown on the shelf or found in the woods. */
export function speciesName(id: string): string {
  return species(id)?.name ?? findConfig(id)?.name ?? derivedName(id) ?? id;
}

/** Makes sure the forage state exists (older saves don't have it). */
export function forageState(s: GameState) {
  s.forage ??= { day: 0, spots: [], sinceUncommon: 0, sinceRare: 0 };
  s.forage.headSpots ??= [];
  s.forage.mossSpots ??= [];
  s.finds ??= [];
  s.found ??= {};
  return s.forage;
}

/** Picks `count` random tiles from the candidates. */
function scatter(candidates: [number, number][], count: number): [number, number][] {
  const pool = [...candidates];
  const out: [number, number][] = [];
  for (let i = 0; i < Math.min(count, pool.length); i++) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

/**
 * Each morning, scatters fresh forage spots over the woods tiles and the headland's grass.
 * Rain and fog bring out more mushrooms.
 */
export function refreshSpots(s: GameState, woods: [number, number][], headland: [number, number][] = [], moss: [number, number][] = []) {
  const f = forageState(s);
  if (f.day === s.day) return;
  const wx = Wx.today(s);
  f.spots = scatter(woods, FORAGE.spotsPerDay + (FORAGE.extraSpotsWhen[wx.type] ?? 0));
  const h = FORAGE.headland;
  f.headSpots = scatter(headland, h.spotsPerDay + (h.extraSpotsWhen[wx.type] ?? 0));
  const mw = FORAGE.mosswood;
  f.mossSpots = scatter(moss, mw.spotsPerDay + (mw.extraSpotsWhen[wx.type] ?? 0));
  f.day = s.day;
}

/** Every forage spot showing today, in the woods and on the headland. */
export function allSpots(s: GameState): [number, number][] {
  const f = forageState(s);
  return [...f.spots, ...f.headSpots!, ...f.mossSpots!];
}

export function spotAt(s: GameState, x: number, y: number): boolean {
  return allSpots(s).some(([sx, sy]) => sx === x && sy === y);
}

/** Rolls which mushroom is at a spot, with bad-luck protection so nobody goes too long without something good. */
function rollFind(s: GameState): FindConfig {
  const f = forageState(s);
  let minRank = 0;
  if (f.sinceUncommon + 1 >= FORAGE.uncommonEvery) minRank = 1;
  if (f.sinceRare + 1 >= FORAGE.rareEvery) minRank = 2;
  const pool = FORAGE.finds.filter((x) => !x.onlyAt && RANK[x.rarity] >= minRank);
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

/** Picks one of a zone's finds, by weight (all equal if no weights are given). */
function rollZone(z: Zone) {
  const total = z.finds.reduce((n, x) => n + (x.weight ?? 1), 0);
  let roll = Math.random() * total;
  for (const x of z.finds) {
    roll -= x.weight ?? 1;
    if (roll < 0) return x;
  }
  return z.finds[z.finds.length - 1];
}

/** True when you'd know this mushroom on sight: Wren has confirmed one before, or you've grown it. */
export function recognizes(s: GameState, id: string): boolean {
  if (!catalogData.recognizeAfterConfirmed) return false;
  forageState(s);
  return !!s.found![id] || !!s.journal[id];
}

/** Picks the mushroom at a forage spot. Returns what to show, or undefined if there's no spot here. */
export function pick(s: GameState, x: number, y: number): { message: string; rarity: Rarity; bedtime: boolean; speciesId: string } | undefined {
  const f = forageState(s);
  const same = ([sx, sy]: [number, number]) => sx === x && sy === y;
  let find: FindConfig;
  let size: [number, number];
  const h = f.headSpots!.findIndex(same);
  const mw = f.mossSpots!.findIndex(same);
  if (h >= 0 || mw >= 0) {
    // The headland (bigger clumps of shaggy mane) or the mossy woods (chanterelles and look-alikes).
    // These have their own finds and don't touch the woods' bad-luck counters.
    if (h >= 0) f.headSpots!.splice(h, 1);
    else f.mossSpots!.splice(mw, 1);
    const pickOne = rollZone(h >= 0 ? FORAGE.headland : FORAGE.mosswood);
    find = findConfig(pickOne.id)!;
    size = pickOne.grams;
  } else {
    const i = f.spots.findIndex(same);
    if (i < 0) return undefined;
    f.spots.splice(i, 1);
    find = rollFind(s);
    size = find.grams;
    const r = RANK[find.rarity];
    f.sinceUncommon = r >= 1 ? 0 : f.sinceUncommon + 1;
    f.sinceRare = r >= 2 ? 0 : f.sinceRare + 1;
  }
  recordWildPick(s);
  const rank = RANK[find.rarity];
  const [lo, hi] = size;
  const grams = Math.round((lo + Math.random() * (hi - lo)) / 5) * 5;
  const wow = rank >= 3 ? 'Whoa! ' : rank === 2 ? 'A rare find! ' : rank === 1 ? 'Ooh, something different. ' : '';
  // Already in your catalog (Wren confirmed one before, or you've grown it)? You know it on sight.
  if (recognizes(s, find.id)) {
    s.found![find.id] = (s.found![find.id] ?? 0) + 1;
    const edible = find.kind === 'edible';
    if (edible) s.basket.push(stampPicked(s, { day: s.day, speciesId: find.id, grams, grade: 'A', wild: true }));
    const melting = melts(find.id);
    const where = edible && melting ? `Into your basket. Sell it today: it melts into ink in ${melting.inkHours} hours.` : edible ? 'Into your basket, ready to sell.' : find.kind === 'curiosity' ? 'One more for your collection.' : 'Another one for your catalog.';
    log(s, `Foraged: ${find.name}, ${grams} g. You knew it on sight.`);
    const bedtime = advanceClock(s, FORAGE.pickMinutes);
    return { message: `${wow}${find.name}! You know this one from your catalog. ${grams} g. ${where}`, rarity: find.rarity, bedtime, speciesId: find.id };
  }
  s.finds!.push({ id: find.id, grams, day: s.day });
  const bedtime = advanceClock(s, FORAGE.pickMinutes);
  const message = `${wow}${find.found} (${grams} g. Something new: take it to ${FORAGE.expert.name} in Port Bellows to identify it.)`;
  log(s, `Foraged: ${find.found} Unconfirmed until ${FORAGE.expert.name} checks it.`);
  return { message, rarity: find.rarity, bedtime, speciesId: find.id };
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
    // A melting mushroom's clock starts once Wren hands it back
    if (cfg.kind === 'edible') s.basket.push(stampPicked(s, { day: item.day, speciesId: item.id, grams: item.grams, grade: 'A', wild: true }));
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
