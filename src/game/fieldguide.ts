// The Pocket Field Guide: a book with a page for every wild mushroom (how to know it, where to look, look-alikes).
// You buy it at the general store; then the Mycopedia shows a Field guide tab. Words live in src/data/fieldguide.json.
// The ID-it-yourself puzzle is not built yet (Andrew, 20 Dec: reading pages first).
import guideData from '../data/fieldguide.json';
import { FORAGE, forageState, findConfig, RARITY_LABEL, canTryId, recognizes } from './forage';
import { shopItem } from './economy';
import { artFor, knows } from './catalog';
import { CAVE_IDS, chamberOpen, mushroom, solved, type CaveId } from './fantastic';
import type { GameState } from './types';

export interface FieldGuidePageConfig {
  id: string;
  latin: string;
  kind: string;
  where: string;
  look: string;
  find: string;
  lookalikes: string;
  grow: string;
  rumour?: boolean;
  rumourText?: string;
}

interface FieldGuideConfig {
  book: string;
  title: string;
  intro: string;
  locked: { title: string; text: string };
  sections: { look: string; find: string; lookalikes: string; grow: string };
  foundYes: string;
  foundGrown: string;
  foundNo: string;
  canIdTag: string;
  canIdLine: string;
  knowItLine: string;
  weatherTip: string;
  growChamber: string;
  pages: FieldGuidePageConfig[];
  summary: string;
}

export const FIELD_GUIDE = guideData as unknown as FieldGuideConfig;

/** True once you've bought the field guide. */
export function hasFieldGuide(s: GameState): boolean {
  return s.owned.includes(FIELD_GUIDE.book);
}

/** The book's price at the store (for the "you don't have it yet" page). */
export function fieldGuidePrice(): number {
  return shopItem(FIELD_GUIDE.book)?.price ?? 0;
}

export interface FieldGuidePage extends FieldGuidePageConfig {
  name: string;
  art?: string;
  rarity: string; // "Common", "Rare"...
  hidden: boolean; // a rumour you haven't found yet: shadow picture, no name
  found: string; // "Found 3×" or "Not found yet"
  known: boolean;
  canId: boolean; // Wren has checked it twice: the next find can be identified yourself (Andrew, 20 Dec: show it in the guide)
  knowIt: boolean; // solved its puzzle (or grown it): known on sight
}

export function fieldGuidePages(s: GameState): FieldGuidePage[] {
  forageState(s);
  return FIELD_GUIDE.pages.map((p) => {
    const cfg = findConfig(p.id);
    const known = knows(s, p.id);
    const n = s.found![p.id] ?? 0;
    return {
      ...p,
      // Once you've solved a made-up mushroom's puzzle, its page says how it grows
      grow: CAVE_IDS.includes(p.id as CaveId) ? (solved(s, p.id) ? mushroom(p.id).growPage : chamberOpen(s) ? FIELD_GUIDE.growChamber : p.grow) : p.grow,
      name: cfg?.name ?? p.id,
      art: artFor(p.id),
      rarity: cfg ? RARITY_LABEL[cfg.rarity] : '',
      hidden: !!p.rumour && !known,
      found: n ? FIELD_GUIDE.foundYes.replace('{n}', String(n)) : known ? FIELD_GUIDE.foundGrown : FIELD_GUIDE.foundNo,
      known,
      canId: canTryId(s, p.id),
      knowIt: recognizes(s, p.id),
    };
  });
}

/** One line for the Notebook and the locked Field guide: how many wild mushrooms you know, and any waiting for Wren. */
export function findsSummary(s: GameState): string {
  forageState(s);
  const have = FIELD_GUIDE.pages.filter((p) => knows(s, p.id)).length;
  const waiting = s.finds!.length;
  return FIELD_GUIDE.summary.replace('{have}', String(have)).replace('{total}', String(FIELD_GUIDE.pages.length))
    + (waiting ? ` ${waiting} waiting for ${FORAGE.expert.name}.` : '');
}
