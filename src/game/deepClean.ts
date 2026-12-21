// The deep clean before an audit (Andrew, 21 Dec): once an auditor's visit is announced you can pay to have every
// grow space scrubbed overnight, so nothing that appeared in the night is there when they arrive.
// Prices and words live in src/data/towns.json ('audits.deepClean').
import { CONTAM, log, needsCare, onMorning, roomsOwned, species } from './growLogic';
import { STAFF, hired, person } from './staff';
import { AUDITS, nextAnnouncedAudit } from './towns';
import type { GameState } from './types';

const DC = AUDITS.deepClean;

/** Does one of your own cleaners look after this rack or room? */
function hasCleaner(s: GameState, roomId: string): boolean {
  return hired(s).some((h) => person(h.id)?.role === 'keeper' && STAFF.places[h.place]?.rooms.includes(roomId));
}

/** The visit a deep clean would be for right now, and what it costs. Undefined when no auditor has been announced. */
export function deepCleanOffer(s: GameState): { who: string; day: number; price: number; booked: boolean } | undefined {
  const a = nextAnnouncedAudit(s);
  if (!a) return undefined;
  const price = roomsOwned(s).reduce((n, r) => n + (hasCleaner(s, r) ? DC.perRackWithCleaner : DC.perRack), 0);
  return { ...a, price, booked: s.deepCleanDay === a.day };
}

/** Pay for the deep clean. It happens the night before the visit. */
export function bookDeepClean(s: GameState): string {
  const o = deepCleanOffer(s);
  if (!o) return DC.none;
  if (o.booked) return DC.booked.replace('{who}', o.who);
  if (s.money < o.price) return DC.short.replace('{price}', String(o.price));
  s.money -= o.price;
  s.deepCleanDay = o.day;
  const msg = DC.thanks.replace('{price}', String(o.price)).replace('{who}', o.who);
  log(s, msg);
  return msg;
}

/** The morning of the visit: every spot is cut out and every bag wiped down, with no slips. */
function deepCleanMorning(s: GameState): string[] {
  if (s.deepCleanDay === undefined || s.day < s.deepCleanDay) return [];
  s.deepCleanDay = undefined;
  for (const g of s.grows) {
    if (!g || g.stage === 'spent' || g.stage === 'lost') continue;
    if (g.contamination) {
      g.contamination = null;
      if (needsCare(g)) g.quality = Math.max(species(g.speciesId).penalties.qualityFloor, g.quality - CONTAM.cutOutQualityCost);
    }
    g.cleanliness = 100;
  }
  return [DC.done];
}
onMorning(deepCleanMorning, 'first');
