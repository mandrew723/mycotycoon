// The mushroom catalog (journal) and the basket, as cards: what each mushroom looks like,
// whether you've discovered it yet, what it usually sells for, and how much you have to sell.
// The list of pages and their pictures lives in src/data/catalog.json. Nothing about drawing here.
import catalogData from '../data/catalog.json';
import { ECON, derivedFrom, growableSpecies, room, species, speciesLock } from './growLogic';
import { FORAGE, RARITY_LABEL, findConfig, forageState, speciesName } from './forage';
import { lotValue, splitForOrder } from './economy';
import { fresh, hoursLeft, meltText, melts } from './melt';
import type { BasketLot, GameState, Grade } from './types';

interface CatalogConfig {
  recognizeAfterConfirmed: boolean;
  pages: { id: string; art?: string }[]; // no art yet = a plain card
}
export const CATALOG = catalogData as unknown as CatalogConfig;

/** The picture for a species (a texture key), if it has one. */
export function artFor(id: string): string | undefined {
  return CATALOG.pages.find((p) => p.id === id)?.art;
}

/** Every picture the catalog and basket use, so a screen can load them. */
export function allArt(): string[] {
  return [...new Set(CATALOG.pages.map((p) => p.art).filter((a): a is string => !!a))];
}

/** You know a mushroom once you've grown it or Wren has confirmed one for you. */
export function knows(s: GameState, id: string): boolean {
  forageState(s);
  return !!s.journal[id] || !!s.found![id];
}

/** Grade A price per 100 g, or undefined if it isn't sold. */
function topPrice(id: string): number | undefined {
  if (ECON.prices[id]) return ECON.prices[id].perHundredGrams;
  const wild = findConfig(id);
  return wild?.kind === 'edible' || wild?.kind === 'fantastical' ? wild.perHundredGrams : undefined;
}

/** "Usually $4 to $8 per 100 g" (grade C to grade A), or why it isn't sold. */
export function priceRange(id: string): string {
  const top = topPrice(id);
  if (top === undefined) {
    return 'Collection only';
  }
  const grades = Object.values(ECON.gradeMultiplier);
  const lo = Math.round(top * Math.min(...grades));
  const hi = Math.round(top * Math.max(...grades));
  return lo === hi ? `$${hi} per 100 g` : `$${lo} to $${hi} per 100 g`;
}

export interface CatalogCard {
  id: string;
  art?: string;
  known: boolean;
  name: string; // '???' until discovered
  tag: string; // rarity and where it comes from
  price: string; // usual price range, hidden until discovered
  status: string; // what you've done with it
  about?: string; // shown when you tap a discovered card
}

export function catalogCards(s: GameState): CatalogCard[] {
  forageState(s);
  const growable = new Set(growableSpecies());
  return CATALOG.pages.map(({ id, art }) => {
    const wild = findConfig(id);
    const known = knows(s, id);
    const where = [growable.has(id) ? 'grow kit' : '', wild ? 'wild' : ''].filter(Boolean).join(' & ');
    const tag = wild ? `${RARITY_LABEL[wild.rarity]} · ${where}` : `Grow kit`;
    if (!known) {
      const lock = growable.has(id) ? speciesLock(s, id) : undefined;
      return { id, art, known, name: '???', tag, price: '$ ?', status: lock ? (ECON.shop.some((i) => i.soldAt === 'lab' && i.speciesId === id) ? 'Not discovered yet' : species(id).rooms ? soldWhere(id) : 'Locked at the store') : wild ? 'Not found yet' : 'Not grown yet' };
    }
    const grown = s.journal[id]?.timesHarvested ?? 0;
    const found = s.found![id] ?? 0;
    const status = [grown ? `grown ${grown}×` : '', found ? `found ${found}×` : ''].filter(Boolean).join(', ');
    const derived = derivedFrom(id); // portobello
    const about = [growable.has(id) ? species(id).flavor : derived?.flavor ?? '', wild?.expertLine ?? ''].filter(Boolean).join('\n\n');
    return { id, art, known, name: speciesName(id), tag, price: priceRange(id), status: status[0].toUpperCase() + status.slice(1), about };
  });
}

export interface BasketCard {
  id: string;
  art?: string;
  name: string;
  grams: number;
  grades: string; // "Grade A", or "Grades A, B, and C"
  value: number; // what the sellable part would fetch now
  kept: number; // grams held back for an open order
  melts?: string; // "melts in 5 h", for the ones that don't keep
  unconfirmed?: boolean;
}

const gradeList = (g: Grade[]) => (g.length === 1 ? `Grade ${g[0]}` : `Grades ${g.length === 2 ? g.join(' and ') : `${g.slice(0, -1).join(', ')}, and ${g[g.length - 1]}`}`);

/** One card per species in the basket, plus cards for finds still waiting for Wren. */
export function basketCards(s: GameState): BasketCard[] {
  forageState(s);
  const { keep } = splitForOrder(s);
  const cards = new Map<string, BasketCard & { byGrade: Record<string, number>; meltsIn?: number }>();
  for (const lot of s.basket) {
    const c = cards.get(lot.speciesId) ?? {
      id: lot.speciesId, art: artFor(lot.speciesId), name: speciesName(lot.speciesId), grams: 0, grades: '', value: 0, kept: 0, byGrade: {},
    } as BasketCard & { byGrade: Record<string, number>; meltsIn?: number };
    const left = hoursLeft(s, lot);
    if (left !== undefined) c.meltsIn = Math.min(c.meltsIn ?? left, left);
    c.grams += lot.grams;
    c.byGrade[lot.grade] = (c.byGrade[lot.grade] ?? 0) + lot.grams;
    if (!keep.includes(lot)) c.value += lotValue(lot);
    cards.set(lot.speciesId, c);
  }
  for (const lot of keep) {
    const c = cards.get(lot.speciesId);
    if (c) c.kept += lot.grams;
  }
  const out: BasketCard[] = [...cards.values()].map(({ byGrade, meltsIn, ...c }) => ({
    ...c,
    grades: gradeList((Object.keys(byGrade) as Grade[]).sort()),
    ...(meltsIn === undefined ? {} : { melts: meltText(c.id, meltsIn) }),
  }));
  // Finds that still need Wren: you can see them, but not what they are.
  const waiting = new Map<string, BasketCard>();
  for (const f of s.finds!) {
    const c = waiting.get(f.id) ?? { id: f.id, art: artFor(f.id), name: 'Unconfirmed', grams: 0, grades: '', value: 0, kept: 0, unconfirmed: true };
    c.grams += f.grams;
    waiting.set(f.id, c);
  }
  return [...out, ...waiting.values()];
}

export interface BasketPile { grade: Grade; note: string; grams: number; value: number; kept: number }

/** One mushroom's piles in the basket: each grade, split where the same grade sells differently (picked today, extra blue, wild). */
export function basketPiles(s: GameState, id: string): BasketPile[] {
  const noteFor = (l: BasketLot) => [
    (l.priceFactor ?? 1) > 1 ? 'extra blue' : '',
    melts(l.speciesId)?.fades ? (fresh(s, l) ? 'picked today' : 'faded') : hoursLeft(s, l) !== undefined ? meltText(l.speciesId, hoursLeft(s, l)!) : '',
    l.wild ? 'wild' : '',
  ].filter(Boolean).join(', ');
  const key = (l: BasketLot) => `${l.grade}:${noteFor(l)}`;
  const kept = new Map<string, number>();
  for (const l of splitForOrder(s).keep) if (l.speciesId === id) kept.set(key(l), (kept.get(key(l)) ?? 0) + l.grams);
  const piles = new Map<string, BasketPile>();
  for (const l of s.basket) {
    if (l.speciesId !== id) continue;
    const p = piles.get(key(l)) ?? { grade: l.grade, note: noteFor(l), grams: 0, value: 0, kept: kept.get(key(l)) ?? 0 };
    p.grams += l.grams;
    p.value += lotValue(l);
    piles.set(key(l), p);
  }
  return [...piles.values()].sort((a, b) => a.grade.localeCompare(b.grade) || b.value / b.grams - a.value / a.grams);
}

/** The one-line count on the grow screen. */
export function catalogSummary(s: GameState): string {
  forageState(s);
  const have = CATALOG.pages.filter((p) => knows(s, p.id)).length;
  const waiting = s.finds!.length;
  return `📖 Catalog: ${have} of ${CATALOG.pages.length} discovered${waiting ? `, ${waiting} waiting for ${FORAGE.expert.name}` : ''}.  Tap to open.`;
}

/** Where a mushroom that only grows in one place is sold (its notes and kits are sold at that building). */
function soldWhere(id: string): string {
  const r = room(species(id).rooms![0]);
  const town = r.town === 'saltmere' ? 'Saltmere' : r.town === 'fernhollow' ? 'Fernhollow' : r.town === 'hollisbend' ? 'Hollis Bend' : 'town';
  return `Sold at ${r.place ?? r.name} in ${town}`;
}
