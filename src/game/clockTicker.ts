// Turns real time into game time. Every scene where the clock runs (cabin, map) uses one,
// so mushrooms keep growing and drying out wherever the player is.
import { TIME, advanceClock } from './growLogic';
import type { GameState } from './types';

export class ClockTicker {
  private pendingMs = 0;
  private readonly msPerGameMinute = (TIME.realSecondsPerGameHour * 1000) / 60;

  /** Call every frame. Returns what changed so the screen can update. */
  tick(s: GameState, deltaMs: number): { moved: boolean; hourChanged: boolean; bedtime: boolean } {
    this.pendingMs += Math.min(deltaMs, 1000);
    const mins = Math.floor(this.pendingMs / this.msPerGameMinute);
    if (mins <= 0) return { moved: false, hourChanged: false, bedtime: false };
    this.pendingMs -= mins * this.msPerGameMinute;
    const hourBefore = Math.floor(s.minutes / 60);
    const bedtime = advanceClock(s, mins);
    return { moved: true, hourChanged: Math.floor(s.minutes / 60) !== hourBefore, bedtime };
  }

  reset() {
    this.pendingMs = 0;
  }
}
