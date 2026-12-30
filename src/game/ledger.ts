// Your uncle's ledger (Andrew, 30 Dec): the story, told through money. Which pages you've found, which is waiting to
// be read, and the name of your business. The words are in src/data/ledger.json; the book is drawn in src/scenes/LedgerScene.ts.
import data from '../data/ledger.json';
import { celebrate, stats } from './stats';
import { allLampsLit } from './lamps';
import { log } from './growLogic';
import type { GameState } from './types';

export interface LedgerPage { id: string; title: string; date: string; earned: number; spent: number; text: string; when: { wildPicked?: number; homemade?: number; threads?: boolean; lamps?: boolean; soldGrown?: boolean; orders?: number; earned?: number } }

export const LEDGER = data as unknown as {
  nameMax: number; nameIdeas: string[]; words: Record<string, string>;
  opening: { intro: string; heading: string; earned: number; spent: number; note: string; last: string };
  pages: LedgerPage[];
};

export const page = (id: string) => LEDGER.pages.find((p) => p.id === id);

const state = (s: GameState) => (s.ledger ??= { found: [], unread: [] });

function reached(s: GameState, p: LedgerPage): boolean {
  const w = p.when, st = stats(s);
  if (w.wildPicked) return st.wildPicked >= w.wildPicked;
  if (w.homemade) return (s.homemadeStarted ?? 0) >= w.homemade;
  if (w.threads) return !!state(s).threads;
  if (w.lamps) return allLampsLit(s);
  if (w.soldGrown) return s.harvests.length > 0 && s.totalEarned > 0 && !s.basket.some((l) => !l.wild);
  if (w.orders) return st.ordersFilled >= w.orders;
  if (w.earned) return s.totalEarned >= w.earned;
  return false;
}

/** Looks for pages you've earned since last time. Call it whenever the screen updates. */
export function checkPages(s: GameState) {
  const l = state(s);
  let fresh = false;
  for (const p of LEDGER.pages) {
    if (l.found.includes(p.id) || !reached(s, p)) continue;
    l.found.push(p.id);
    l.unread.push(p.id);
    fresh = true;
  }
  if (!fresh) return;
  // One banner, however many pages turned up at once
  const line = !s.outside && s.inside === 'cabin' ? LEDGER.words.newPageHere : LEDGER.words.newPage;
  log(s, line);
  celebrate(s, line);
}

/** Marks everything already reached as found and read, with no banners (older saves and test starts). */
export function quietPages(s: GameState) {
  const l = state(s);
  for (const p of LEDGER.pages) if (!l.found.includes(p.id) && reached(s, p)) l.found.push(p.id);
}

/** A save from before the ledger: it finds the book, and names the business, the next time it's in the cabin. */
export function seedLedger(s: GameState) {
  if (s.ledger) return;
  quietPages(s);
  s.ledger!.opening = true;
}

/** What the cabin should open now: the opening, a page waiting to be read, or nothing. */
export function waiting(s: GameState): 'opening' | 'page' | undefined {
  const l = state(s);
  if (l.opening) return 'opening';
  if (!l.unread.length) return undefined;
  // One page per visit: the next one waits at least two hours, so they don't come in a pile
  const now = s.day * 24 * 60 + s.minutes;
  return l.readAt === undefined || now - l.readAt >= 120 || now < l.readAt ? 'page' : undefined;
}

/** Takes the oldest page that hasn't been read yet, and marks it read. */
export function takePage(s: GameState): string | undefined {
  const l = state(s);
  l.readAt = s.day * 24 * 60 + s.minutes;
  return l.unread.shift();
}

export function foundPages(s: GameState): LedgerPage[] {
  // In the order they were found, the way you came across them
  return state(s).found.map(page).filter((p): p is LedgerPage => !!p);
}

/** Tidies a typed name: no odd spaces, not too long. An empty one gets the first idea. */
export function setCompany(s: GameState, typed: string) {
  const name = typed.replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\s+/g, ' ').trim();
  s.company = Array.from(name).slice(0, LEDGER.nameMax).join('').trim() || LEDGER.nameIdeas[0];
}

/** Words as the pixel font should draw them: it draws an f joined to an i or l as a wrong letter, so keep them apart. */
export const pixelWords = (t: string) => t.replace(/f(?=[fil])/g, 'f\u200c');
export const companyLabel = (s: GameState) => pixelWords(s.company ?? '');
