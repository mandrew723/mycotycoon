// Auto-save to the browser, so the game picks up where you left off
// (on the same device and browser).
import type { GameState } from './types';

const KEY = 'mycotycoon-save-v1';

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    if (s.version !== 1) return null;
    // Saves from before the clock existed
    if (typeof s.minutes !== 'number') s.minutes = 6 * 60;
    if (s.grow) {
      s.grow.dryHours ??= 0;
      s.grow.wetHours ??= 0;
      s.grow.stuffyHours ??= 0;
      // Saves from before contamination existed
      s.grow.cleanliness ??= 100;
      s.grow.contamination ??= null;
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
