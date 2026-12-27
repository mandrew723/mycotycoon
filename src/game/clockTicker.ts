// Turns real time into game time. Every scene where the clock runs (cabin, map) uses one,
// so mushrooms keep growing and drying out wherever the player is.
import { TIME, advanceClock, clockText } from './growLogic';
import type { GameState } from './types';

export class ClockTicker {
  private pendingMs = 0;
  private readonly msPerGameMinute = (TIME.realSecondsPerGameHour * 1000) / 60;

  /** Call every frame. Returns what changed so the screen can update. */
  tick(s: GameState, deltaMs: number): { moved: boolean; hourChanged: boolean; bedtime: boolean } {
    this.pendingMs += Math.min(deltaMs, 1000) * (speedOf(s) / 100);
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

/** Fast forward, as a percent of normal speed (100 = normal). */
export function speedOf(s: GameState): number {
  return s.clockSpeed ?? 100;
}

export function setSpeed(s: GameState, percent: number) {
  const clamped = Math.max(100, Math.min(TIME.fastForward.maxPercent, percent));
  s.clockSpeed = clamped === 100 ? undefined : clamped;
}

/** How many real minutes a full day lasts at the current speed. */
export function dayMinutes(s: GameState): number {
  return ((TIME.bedtimeHour - TIME.dayStartHour) * TIME.realSecondsPerGameHour) / 60 / (speedOf(s) / 100);
}

/** The time as shown top left: the speed appears only when it isn't normal, and ▾ marks it as tappable. */
export function clockLabel(s: GameState): string {
  const fast = speedOf(s) > 100 ? ` ▸▸${speedOf(s)}%` : '';
  return `${clockText(s.minutes)}${fast} ▾`;
}
