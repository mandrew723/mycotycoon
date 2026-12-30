// Foraging rules: forage spots in the woods, rare finds, the expert, and the collection journal.
// All numbers live in src/data/forage.json. Nothing about drawing here.
import forageData from '../data/forage.json';
import catalogData from '../data/catalog.json';
import { advanceClock, derivedName, log, onMorning, species } from './growLogic';
import * as Wx from './weather';
import { melts, stampPicked } from './melt';
import { recordWildPick } from './stats';
import idData from '../data/idkey.json';
const ID = idData.words;
import type { GameState } from './types';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'special';
export interface FindConfig {
  id: string;
  name: string;
  rarity: Rarity;
  kind: 'edible' | 'curiosity' | 'fantastical';
  grams: [number, number];
  perHundredGrams?: number;
  tint?: string; // colour for the stand-in picture until the real art arrives
  zoneOnly?: boolean; // only grows in a town's own forage patch (FORAGE.zones), never at the cabin woods' spots
  onlyAt?: string; // only grows at one place (hen of the woods: the old oak), never at ordinary forage spots
  found: string;
  expertLine: string;
}
interface ForageConfig {
  spotsPerDay: number;
  extraSpotsWhen: Record<string, number>;
  pickMinutes: number;
  uncommonEvery: number;
  fairLuck: { picks: number; patches: Record<string, string> };
  morelNews: string;
  rareEvery: number;
  rarityWeights: Record<Rarity, number>;
  expert: { name: string; title: string; minutes: number; hello: string; nothing: string };
  safetyNote: string;
  finds: FindConfig[];
  headland: Zone;
  mosswood: Zone;
  zones: Record<string, Zone>; // the towns' own forage patches (Saltmere, Fernhollow, Hollis Bend)
  oak: { tile: [number, number]; everyDays: number; staysDays: number; find: string; note: string; upNote: string; nextNote: string };
}
/** A patch with its own forage spots and finds (the headland, the mossy woods). */
interface Zone { onlyAfterRain?: boolean; spotsPerDay: number; extraSpotsWhen: Record<string, number>; finds: { id: string; grams: [number, number]; weight?: number }[] }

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
  s.forage.zoneSpots ??= {};
  s.finds ??= [];
  s.found ??= {};
  // Saves from before the ID puzzle: what you'd already found stays recognized, and Wren won't pay you again
  if (!s.wrenVisits) s.wrenVisits = { ...s.found };
  if (!s.recognized) s.recognized = Object.fromEntries(Object.keys(s.found).filter((k) => s.found![k] > 0).map((k) => [k, true]));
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
export function refreshSpots(s: GameState, woods: [number, number][], headland: [number, number][] = [], moss: [number, number][] = [], zones: Record<string, [number, number][]> = {}) {
  // A save from before a town's patch existed gets today's spots right away, not tomorrow
  const had = new Set(Object.keys(s.forage?.zoneSpots ?? {}));
  const f = forageState(s);
  const wx = Wx.today(s);
  const roll = (id: string) => {
    const z = FORAGE.zones[id];
    const count = z.onlyAfterRain && s.yesterdayWeather !== 'rainy' ? 0 : z.spotsPerDay + (z.extraSpotsWhen[wx.type] ?? 0);
    f.zoneSpots![id] = scatter(zones[id] ?? [], count);
  };
  if (f.day === s.day) {
    for (const id of Object.keys(FORAGE.zones)) if (!had.has(id)) roll(id);
    return;
  }
  f.spots = scatter(woods, FORAGE.spotsPerDay + (FORAGE.extraSpotsWhen[wx.type] ?? 0));
  const h = FORAGE.headland;
  f.headSpots = scatter(headland, h.spotsPerDay + (h.extraSpotsWhen[wx.type] ?? 0));
  const mw = FORAGE.mosswood;
  f.mossSpots = scatter(moss, mw.spotsPerDay + (mw.extraSpotsWhen[wx.type] ?? 0));
  for (const id of Object.keys(FORAGE.zones)) roll(id);
  f.day = s.day;
}

/** Every forage spot showing today, in the woods and on the headland. */
export function allSpots(s: GameState): [number, number][] {
  const f = forageState(s);
  return [...f.spots, ...f.headSpots!, ...f.mossSpots!, ...Object.values(f.zoneSpots!).flat()];
}

/** Something was built over a mushroom's spot: it comes up on the nearest open ground instead. */
export function moveBuriedSpots(s: GameState, free: (x: number, y: number) => boolean, cols: number) {
  const f = forageState(s);
  f.spots = f.spots.map(([x, y]) => {
    if (free(x, y)) return [x, y];
    for (let r = 1; r < cols; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(x + dx, y + dy) && !spotAt(s, x + dx, y + dy)) return [x + dx, y + dy];
    }
    return [x, y];
  });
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
  const pool = FORAGE.finds.filter((x) => !x.onlyAt && !x.zoneOnly && RANK[x.rarity] >= minRank);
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

/**
 * Fair luck for the made-up mushrooms: each has its own patch, and if it hasn't turned up by the 'picks'th pick
 * there, that pick is it. Returns its id when this pick should be it, so nobody waits on bad luck forever.
 */
function fairLuck(s: GameState, patch: string, rolled: string): string {
  const id = FORAGE.fairLuck.patches[patch];
  if (!id || (s.found?.[id] ?? 0) > 0 || s.finds?.some((x) => x.id === id)) return rolled;
  const luck = (forageState(s).fairLuck ??= {});
  const n = (luck[patch] ?? 0) + 1;
  const now = rolled === id || n >= FORAGE.fairLuck.picks;
  luck[patch] = now ? 0 : n;
  return now ? id : rolled;
}

/** The morning after rain, a word about the morels (once you know the way up the mountain). */
onMorning((s) => (s.visited.includes('cinderridge') && s.yesterdayWeather === 'rainy' ? [FORAGE.morelNews] : []));

/** True when you'd know this mushroom on sight: you solved its ID puzzle, or you've grown it. (Wren's checks no longer teach it: Andrew, 20 Dec.) */
export function recognizes(s: GameState, id: string): boolean {
  if (!catalogData.recognizeAfterConfirmed) return false;
  forageState(s);
  return !!s.recognized![id] || !!s.journal[id];
}

/** From the third find you can try to identify it yourself: you've taken this species to Wren on two separate visits. */
export function canTryId(s: GameState, id: string): boolean {
  forageState(s);
  return (s.wrenVisits![id] ?? 0) >= 2 && !recognizes(s, id);
}

/** A find you can't name yet: it waits for Wren (or for you to identify it). */
export function addUnknownFind(s: GameState, id: string, grams: number) {
  s.finds!.push({ id, grams, day: s.day });
  return s.finds!.length - 1;
}

/** Picks the mushroom at a forage spot. Returns what to show, or undefined if there's no spot here. */
export function pick(s: GameState, x: number, y: number): { message: string; rarity: Rarity; bedtime: boolean; speciesId: string; identify?: number } | undefined {
  const f = forageState(s);
  const same = ([sx, sy]: [number, number]) => sx === x && sy === y;
  let find: FindConfig;
  let size: [number, number];
  const h = f.headSpots!.findIndex(same);
  const mw = f.mossSpots!.findIndex(same);
  const zoneId = Object.keys(f.zoneSpots!).find((id) => f.zoneSpots![id].some(same));
  if (h >= 0 || mw >= 0 || zoneId) {
    // The headland (bigger clumps of shaggy mane), the mossy woods (chanterelles and look-alikes) or one of the towns' own patches (Saltmere, Fernhollow, Hollis Bend).
    // These have their own finds and don't touch the woods' bad-luck counters.
    if (h >= 0) f.headSpots!.splice(h, 1);
    else if (mw >= 0) f.mossSpots!.splice(mw, 1);
    else f.zoneSpots![zoneId!] = f.zoneSpots![zoneId!].filter((sp) => !same(sp));
    const zone = h >= 0 ? FORAGE.headland : mw >= 0 ? FORAGE.mosswood : FORAGE.zones[zoneId!];
    let pickOne = rollZone(zone);
    if (zoneId) {
      const id = fairLuck(s, zoneId, pickOne.id);
      pickOne = zone.finds.find((x) => x.id === id) ?? pickOne;
    }
    find = findConfig(pickOne.id)!;
    size = pickOne.grams;
  } else {
    const i = f.spots.findIndex(same);
    if (i < 0) return undefined;
    f.spots.splice(i, 1);
    find = rollFind(s);
    find = findConfig(fairLuck(s, 'woods', find.id))!;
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
  // Already known (Wren confirmed one before, or you've grown it)? You know it on sight.
  if (recognizes(s, find.id)) {
    s.found![find.id] = (s.found![find.id] ?? 0) + 1;
    const edible = find.kind === 'edible';
    if (edible) s.basket.push(stampPicked(s, { day: s.day, speciesId: find.id, grams, grade: 'A', wild: true }));
    const melting = melts(find.id);
    const where = edible && melting ? `Into your basket. Sell it today: it melts into ink in ${melting.inkHours} hours.` : edible ? 'Into your basket, ready to sell.' : find.kind === 'curiosity' ? 'One more for your collection.' : 'Another one for your journal.';
    log(s, `Foraged: ${find.name}, ${grams} g. You knew it on sight.`);
    const bedtime = advanceClock(s, FORAGE.pickMinutes);
    return { message: `${wow}${find.name}! You know this one on sight. ${grams} g. ${where}`, rarity: find.rarity, bedtime, speciesId: find.id };
  }
  const idx = addUnknownFind(s, find.id, grams);
  const bedtime = advanceClock(s, FORAGE.pickMinutes);
  const tryId = canTryId(s, find.id);
  const message = `${wow}${find.found} (${grams} g. ${tryId ? ID.findNote : `Something new: take it to ${FORAGE.expert.name} in Port Bellows to identify it.`})`;
  log(s, `Foraged: ${find.found} Unconfirmed until ${tryId ? 'identified' : `${FORAGE.expert.name} checks it`}.`);
  return { message, rarity: find.rarity, bedtime, speciesId: find.id, identify: tryId ? idx : undefined };
}

/**
 * The expert identifies every unconfirmed find. Edible ones go in the basket to sell;
 * curiosities and fantastical finds go in the journal only.
 */
export function confirmFinds(s: GameState): { lines: string[]; bedtime: boolean } {
  forageState(s);
  const finds = s.finds!;
  if (finds.length === 0) return { lines: [FORAGE.expert.nothing], bedtime: false };
  const lines = [FORAGE.expert.hello];
  const seen = new Set<string>();
  for (const item of finds) {
    const cfg = findConfig(item.id);
    if (!cfg) continue;
    s.found![item.id] = (s.found![item.id] ?? 0) + 1;
    // A melting mushroom's clock starts once Wren hands it back
    if (cfg.kind === 'edible') s.basket.push(stampPicked(s, { day: item.day, speciesId: item.id, grams: item.grams, grade: item.grade ?? 'A', wild: true }));
    if (cfg.onlyAt === 'grove') s.recognized![item.id] = true; // one look from Wren and you know a truffle
    if (seen.has(item.id)) continue; // say each species once
    seen.add(item.id);
    // Several of one species in one visit count as ONE find toward the "third find" (Andrew, 20 Dec)
    const first = !(s.wrenVisits![item.id] > 0);
    s.wrenVisits![item.id] = (s.wrenVisits![item.id] ?? 0) + 1;
    const count = finds.filter((x) => x.id === item.id).length;
    let line = first ? `• ${cfg.expertLine}` : `• ${cfg.name}${count > 1 ? ` ×${count}` : ''}, no doubt about it.`;
    // Wren checks finds for free: no finder's fee (Andrew, 20 Dec: too much money early pushed buying kits over making them)
    if (first) line += ' New journal page!';
    lines.push(line);
  }
  const edible = finds.filter((x) => findConfig(x.id)?.kind === 'edible');
  if (edible.length) lines.push(`The edible ones (${edible.reduce((n, x) => n + x.grams, 0)} g) go in your basket to sell at the market.`);
  s.finds = [];
  log(s, `${FORAGE.expert.name} identified your finds.`);
  const bedtime = advanceClock(s, FORAGE.expert.minutes);
  return { lines, bedtime };
}
