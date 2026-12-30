// The street lamps in Port Bellows (Andrew, 30 Dec): dark until you pay to fix them, one at a time. With all of them lit,
// the market and the general store stay open later. Words and numbers are in src/data/lamps.json.
import data from '../data/lamps.json';
import type { GameState } from './types';

const LAMPS = data;
export const LAMP_PRICE = LAMPS.price;

export const isStreetLamp = (id: string) => LAMPS.ids.includes(id);
export const lampLit = (s: GameState, id: string) => !!s.lamps?.includes(id);
export const lampsLit = (s: GameState) => LAMPS.ids.filter((id) => lampLit(s, id)).length;
export const allLampsLit = (s: GameState) => lampsLit(s) === LAMPS.ids.length;

/** When the market or store closes tonight: later once every lamp is lit. */
export const lampClose = (s: GameState, place: 'market' | 'store', usual: number) => (allLampsLit(s) ? Math.max(usual, LAMPS.closeHour[place]) : usual);

const clock = (h: number) => `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? 'PM' : 'AM'}`;
export function lampText(s: GameState, key: keyof typeof LAMPS.words): string {
  const lit = lampsLit(s), of = LAMPS.ids.length;
  const vars: Record<string, string> = {
    lit: String(lit), of: String(of), left: String(of - lit), price: `$${LAMPS.price}`, money: `$${s.money}`,
    market: clock(LAMPS.closeHour.market), store: clock(LAMPS.closeHour.store),
  };
  return LAMPS.words[key].replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all);
}

/** Pays for one lamp. False if it's already lit or you can't afford it. */
export function fixLamp(s: GameState, id: string): boolean {
  if (!isStreetLamp(id) || lampLit(s, id) || s.money < LAMPS.price) return false;
  s.money -= LAMPS.price;
  (s.lamps ??= []).push(id);
  return true;
}
