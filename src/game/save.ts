// Auto-save to the browser, so the game picks up where you left off
// (on the same device and browser).
import { ECON } from './growLogic';
import type { GameState, Grow } from './types';
import { updateForecast } from './weather';

const KEY = 'mycotycoon-save-v1';

type OldSave = GameState & { grow?: Grow | null; basketGrams?: number; kits?: number };

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as OldSave;
    if (s.version !== 1) return null;
    // Saves from before the clock existed
    if (typeof s.minutes !== 'number') s.minutes = 6 * 60;
    // Saves from before money and shelf spots existed
    if (!Array.isArray(s.grows)) {
      s.grows = [s.grow ?? null];
      s.kits = s.grow ? 0 : 1; // the old game always had a fresh kit waiting
      s.grow = undefined;
    }
    s.selected = Math.min(s.selected ?? 0, s.grows.length - 1);
    // Saves from before grow spaces (shelf, tent) existed
    if (!Array.isArray(s.spotRooms) || s.spotRooms.length !== s.grows.length) s.spotRooms = s.grows.map((_, i) => s.spotRooms?.[i] ?? 'shelf');
    s.room ??= 'shelf';
    s.money ??= ECON.startingMoney;
    // Saves from before there was more than one kind of kit
    if (!s.kitStock) s.kitStock = { pearl_oyster: s.kits ?? 0 };
    delete s.kits;
    s.owned ??= [];
    s.visited ??= ['cabin'];
    s.totalEarned ??= 0;
    updateForecast(s); // saves from before weather existed get a fresh forecast
    if (!Array.isArray(s.basket)) {
      s.basket = s.basketGrams ? [{ day: s.day, speciesId: 'pearl_oyster', grams: s.basketGrams, grade: 'B' }] : [];
      s.basketGrams = undefined;
    }
    for (const g of s.grows) {
      if (!g) continue;
      g.dryHours ??= 0;
      g.wetHours ??= 0;
      g.stuffyHours ??= 0;
      // Saves from before contamination existed
      g.cleanliness ??= 100;
      g.contamination ??= null;
    }
    return s;
  } catch {
    return null;
  }
}

export function saveGame(s: GameState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep playing without saving */
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
