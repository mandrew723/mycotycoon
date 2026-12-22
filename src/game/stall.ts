// The visiting stall at the Port Bellows market (Andrew, 21 Dec): a different seller each day, selling
// coffee grounds, a hand-painted stall sign, or a mystery spawn jar. Words and numbers: src/data/stall.json.
import STALL from '../data/stall.json';
import { HOMEMADE, log, species, speciesLock, supplies } from './growLogic';
import { isOpenAt, marketHours } from './towns';
import type { GameState } from './types';

export type StallId = 'coffee' | 'sign' | 'jar';
export interface Stall {
  id: StallId;
  art: number;
  item: string;
  seller: string;
  stall: string;
  hello: string;
  price: number;
  rowText: string;
  about: string;
  bought?: string; // said when you buy it
  active?: string; // shown on the market while it's working
  daysSooner?: number;
  maxCarry?: number;
  extraDemand?: number;
  doubleChance?: number;
}

export const STALL_TEXT = STALL;
const STALLS = STALL.stalls as Stall[];

/** Who is visiting on this day. They take turns: day 1 the first, day 2 the second, and so on. */
export function visitor(day: number): Stall {
  return STALLS[(day - 1) % STALLS.length];
}

export function stallOpen(s: GameState): boolean {
  return isOpenAt(marketHours('port_bellows'), s.minutes);
}

/** What you've bought at the stall today (starts fresh each day). */
function today(s: GameState) {
  if (!s.stall || s.stall.day !== s.day) s.stall = { day: s.day };
  return s.stall;
}

export function signUp(s: GameState): boolean {
  return s.stall?.day === s.day && !!s.stall.sign;
}

/** A stall's words with its numbers filled in. */
function fill(text: string, v: Stall): string {
  const days = v.daysSooner ?? 0;
  return text.replace('{price}', String(v.price)).replace('{days}', `${days} day${days === 1 ? '' : 's'}`).replace('{percent}', String(Math.round((v.extraDemand ?? 0) * 100)));
}
export const aboutText = (v: Stall): string => fill(v.about, v);
export const rowText = (v: Stall): string => fill(v.rowText, v);
/** The market's note while today's sign is up. */
export const signNote = (): string => { const v = STALLS.find((x) => x.id === 'sign')!; return fill(v.active!, v); };

/** Why you can't buy from today's seller right now, or undefined if you can. */
export function stallBlock(s: GameState): string | undefined {
  const v = visitor(s.day);
  if (!stallOpen(s)) return STALL.closed.replace('{seller}', v.seller);
  if (v.id === 'coffee' && (supplies(s).coffee ?? 0) >= v.maxCarry!) return `You can't keep more than ${v.maxCarry} bags of grounds. Start a home-made bag to use one.`;
  if (v.id === 'sign' && signUp(s)) return 'Your sign is already up for today.';
  if (v.id === 'jar' && s.stall?.day === s.day && s.stall.jar) return 'One jar a day. Fitch will be back another day.';
  if (s.money < v.price) return `You need $${v.price - s.money} more.`;
  return undefined;
}

/** Oysters the jar can hold: pearl (your first kit), plus any other you've grown or found and can grow. */
function jarChoices(s: GameState): string[] {
  return HOMEMADE.species.filter((id) => id === 'pearl_oyster' || ((!!s.journal[id] || !!s.found?.[id]) && !speciesLock(s, id)));
}

export function buyFromStall(s: GameState): string {
  const block = stallBlock(s);
  if (block) return block;
  const v = visitor(s.day);
  const sup = supplies(s);
  s.money -= v.price;
  let msg: string;
  if (v.id === 'coffee') {
    sup.coffee = (sup.coffee ?? 0) + 1;
    msg = `You buy a bag of coffee grounds for $${v.price}. You have ${sup.coffee}. It goes into your next home-made bag, which will be ready ${v.daysSooner} day${v.daysSooner === 1 ? '' : 's'} sooner.`;
  } else if (v.id === 'sign') {
    today(s).sign = true;
    msg = fill(v.bought!, v);
  } else {
    today(s).jar = true;
    const pool = jarChoices(s);
    const id = pool[Math.floor(Math.random() * pool.length)];
    const n = Math.random() < v.doubleChance! ? 2 : 1;
    sup.spawn[id] = (sup.spawn[id] ?? 0) + n;
    const name = species(id).name.toLowerCase();
    msg = n > 1 ? `Lucky jar! Two bags of ${name} grain spawn inside.` : `You open the jar: ${name} grain spawn!`;
    if (sup.strawBags === 0) msg += ' Mix it with a straw bag to start a home-made bag.';
  }
  log(s, msg);
  return msg;
}

/** Uses up a bag of coffee grounds on the home-made bag just started. Returns a sentence, or '' if you had none. */
export function addCoffee(s: GameState): string {
  const sup = supplies(s);
  const grow = s.grows[s.selected];
  const days = STALLS.find((v) => v.id === 'coffee')!.daysSooner!;
  if (!grow || (sup.coffee ?? 0) <= 0) return '';
  sup.coffee!--;
  grow.daysInStage += days;
  return `The coffee grounds go in too (ready ${days} day${days === 1 ? '' : 's'} sooner).`;
}
