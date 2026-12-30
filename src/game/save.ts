// Auto-save to the browser, so the game picks up where you left off
// (on the same device and browser). There are four save slots, so up to four
// games can run side by side (Andrew, 17 Dec). Each slot is kept separately.
import { ECON, addSpots, roomsOwned, spotsIn } from './growLogic';
import type { GameState, Grow } from './types';
import { updateForecast } from './weather';
import { quietStart } from './goals';
import { seed as seedGuide } from './guide';
import { seedLedger } from './ledger';
import { seedYard } from './yard';
import { TEST_MODE } from './testMode';

export const SLOT_COUNT = 4;
// Before save slots there was one save under this name. It moves into slot 1.
const OLD_KEY = 'mycotycoon-save-v1';
// Test mode (?test) has one save of its own, whichever slot is asked for, so real games can't be touched.
const TEST_KEY = 'mycotycoon-test-save';
const slotKey = (slot: number) => (TEST_MODE ? TEST_KEY : `mycotycoon-save-v1-slot${slot}`);

// The slot being played. Every save during play goes here.
let activeSlot = 1;

// The game being played, so it can be saved the moment the page is closed or put away.
let current: GameState | null = null;

export function setActiveSlot(slot: number, s: GameState | null = null) {
  activeSlot = slot;
  current = s;
}

// Closing the tab, reloading, or switching apps on a phone saves where you are, to the minute.
if (typeof document !== 'undefined') {
  const keep = () => { if (current) saveGame(current); };
  window.addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keep(); });
}

/** Move a save from before slots existed into slot 1 (only if slot 1 is still empty). */
function moveOldSave() {
  if (TEST_MODE) return;
  try {
    const old = localStorage.getItem(OLD_KEY);
    if (old === null) return;
    if (localStorage.getItem(slotKey(1)) === null) localStorage.setItem(slotKey(1), old);
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* storage blocked: nothing to move */
  }
}

/** The game in a slot, or null if the slot is empty. */
export function loadSlot(slot: number): GameState | null {
  moveOldSave();
  try {
    return upgrade(localStorage.getItem(slotKey(slot)));
  } catch {
    return null;
  }
}

type OldSave = GameState & { grow?: Grow | null; basketGrams?: number; kits?: number };

/** Bring a save from an older version of the game up to date. */
function upgrade(raw: string | null): GameState | null {
  try {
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
      // 23 Dec: a spot on a finished kit could never be cleaned, and failed audits
      if (g.stage === 'spent') g.contamination = null;
    }
    // 18 Dec: each log rack has two shelves, so it holds 8 logs (it used to hold 4, leaving a shelf empty)
    for (const [item, room] of [['logyard_buy', 'logyard'], ['logyard_rack2', 'logyard2']] as const) {
      if (s.owned.includes(item)) {
        const have = spotsIn(s, room).length;
        if (have > 0 && have < 8) addSpots(s, room, 8 - have);
      }
    }
    // 20 Dec: automation is now bought per space. Older saves keep it working everywhere it already reached,
    // so nobody loses what they paid for; spaces added from now on need their own add-on.
    if (!s.gearPerRoom) {
      const have = roomsOwned(s);
      for (const i of ECON.shop) if (i.addOnFor && i.requires && s.owned.includes(i.requires) && have.includes(i.addOnFor) && !s.owned.includes(i.id)) s.owned.push(i.id);
      s.gearPerRoom = true;
    }
    seedYard(s); // saves from before land: buildings stay put, at the size already paid for
    if (!s.guide) seedGuide(s); // saves from before the guide: mark what they've passed done, so no flood of cards
    seedLedger(s); // saves from before the ledger: it's waiting in the cabin
    quietStart(s); // saves from before goals: count what they already did, without a pile of banners
    return s;
  } catch {
    return null;
  }
}

export function saveGame(s: GameState) {
  current = s;
  try {
    localStorage.setItem(slotKey(activeSlot), JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep playing without saving */
  }
}

/** Erase the game in one slot. */
export function clearSlot(slot: number) {
  if (slot === activeSlot) current = null;
  try {
    localStorage.removeItem(slotKey(slot));
  } catch {
    /* ignore */
  }
}
