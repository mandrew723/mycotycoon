// Saltmere comes back to life: Tess's harbour plan (lights, terrace, lighthouse), the weekly Pink Night, and the
// harbour festival. All words and numbers are in src/data/harbour.json. Nothing about drawing here.
import data from '../data/harbour.json';
import { advanceClock, clockText, log, onMorning } from './growLogic';
import { findConfig } from './forage';
import { fresh } from './melt';
import { weekday } from './orders';
import { recordFresh, recordOrder } from './stats';
import { addTownXp } from './townLevels';
import type { BasketLot, GameState, HarbourState } from './types';

export type JobId = 'lights' | 'terrace' | 'lighthouse';
type PlanId = JobId | 'festival';
interface Job { id: PlanId; name: string; price: number; pinks: number; nights?: number; about: string; news: string }
interface Wish { who: string; want: string[]; says: string }
export const HARBOUR = data as unknown as Omit<typeof data, 'jobs' | 'tastes' | 'tasteWords' | 'wishes'> & {
  jobs: (Job & { id: JobId })[]; tastes: Record<string, string[]>; tasteWords: Record<string, string>; wishes: Wish[];
};
const N = HARBOUR.night;
const PINK = 'pink_oyster';

const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
export const W = (key: keyof typeof data.words, vars: Record<string, string | number> = {}) => fill(HARBOUR.words[key], vars);
const cash = (n: number) => n.toLocaleString('en-US');
export const kilos = (g: number) => (g >= 1000 ? `${+(g / 1000).toFixed(1)} kg` : `${g} g`);
const percent = (n: number) => Math.round(n * 100);

export const harbour = (s: GameState): HarbourState => (s.harbour ??= { jobs: {}, nights: 0, full: 0, festivals: 0 });

/** Tess pins up her plan once she's had her first pink plate. */
export const planUp = (s: GameState) => (s.lab?.[PINK]?.plates ?? 0) > 0;
/** Is a job finished? (Its crew works overnight, so it's there from the next morning.) */
export const built = (s: GameState, id: JobId) => { const d = s.harbour?.jobs[id]?.doneDay; return d !== undefined && s.day >= d; };
export const festivalOn = (s: GameState) => { const f = s.harbour?.festival; return !!f && s.day >= f.from && s.day <= f.until; };

// ---------- What the harbour changes at the market (read by towns.ts) ----------

/** When the harbour market closes, once the lights are on. */
export const marketClose = (s: GameState, usual: number) => (built(s, 'lights') ? HARBOUR.lights.closeHour : usual);
/** Every finished job makes Saltmere pay more and buy more of everything, for good (Andrew, 1 Jan). Shares: 0.2 = 20% more. */
export function comeback(s: GameState): { price: number; demand: number } {
  const n = HARBOUR.jobs.filter((j) => built(s, j.id)).length;
  return { price: n * HARBOUR.comeback.price, demand: n * HARBOUR.comeback.demand };
}
/** How much more of everything the market takes (0.5 = half again). */
export const extraDemand = (s: GameState) => comeback(s).demand + (festivalOn(s) ? HARBOUR.festival.demand : 0);
/** What it pays on top: the town's comeback, and whatever is going on today. */
export const priceBoost = (s: GameState, lot: BasketLot) => (1 + comeback(s).price) * todayBoost(s, lot);
/** The lights are on and it's late enough for the evening crowd. */
export const eveningMarket = (s: GameState) => built(s, 'lights') && s.minutes >= HARBOUR.lights.eveningHour * 60;
/** Just for now: the festival, and the evening crowd for today's pinks. */
export function todayBoost(s: GameState, lot: BasketLot): number {
  const evening = eveningMarket(s) && lot.speciesId === PINK && fresh(s, lot);
  return (festivalOn(s) ? HARBOUR.festival.factor : 1) * (evening ? HARBOUR.lights.eveningFactor : 1);
}

// ---------- The plan ----------

/** The job on the board now: the first unfinished one, then a festival, again and again. */
export function nextJob(s: GameState): Job {
  const job = HARBOUR.jobs.find((j) => !built(s, j.id));
  if (job) return job;
  const f = HARBOUR.festival;
  return { ...f, id: 'festival', price: f.price + f.priceStep * harbour(s).festivals };
}

const slot = (s: GameState, id: PlanId) => (harbour(s).jobs[id] ??= {});
const pinkLots = (s: GameState) => s.basket.filter((l) => l.speciesId === PINK && !l.wild && fresh(s, l));
const freshPinks = (s: GameState) => pinkLots(s).reduce((n, l) => n + l.grams, 0);

/** What a job does, in words, with its numbers filled in. */
function jobWords(s: GameState, text: string): string {
  const f = harbour(s).festival;
  return fill(text, {
    close: clockText(HARBOUR.lights.closeHour * 60), from: clockText(HARBOUR.lights.eveningHour * 60), evening: percent(HARBOUR.lights.eveningFactor - 1),
    day: N.weekday, pays: percent(HARBOUR.comeback.price), buys: percent(HARBOUR.comeback.demand), n: harbour(s).festivals + 1, days: HARBOUR.festival.days,
    factor: percent(HARBOUR.festival.factor - 1), until: f ? weekday(f.until) : '',
  });
}

/** Why the next job can't start yet, if anything stops it. */
function waiting(s: GameState, job: Job): string | undefined {
  const h = harbour(s), state = slot(s, job.id);
  if (job.id === 'festival' && festivalOn(s)) return W('running', { until: weekday(h.festival!.until) });
  if (state.doneDay !== undefined) return W('building');
  if (job.nights && h.nights < job.nights) return W('needNights', { n: job.nights, have: h.nights });
  if (job.id === 'festival' && h.nights <= (h.festivalNights ?? -1)) return W('festivalNights');
  return undefined;
}

export interface Board {
  rows: { text: string; done: boolean; now: boolean }[];
  about: string;
  status: string;
  pay?: { label: string; ok: boolean };
  give?: { label: string; ok: boolean };
  visitors: string;
}

/** Everything the harbour board shows. */
export function board(s: GameState): Board {
  const h = harbour(s), job = nextJob(s), state = slot(s, job.id), wait = waiting(s, job);
  const line = (j: Job) => W('row', { name: j.name, price: cash(j.price), pinks: kilos(j.pinks) });
  const rows = HARBOUR.jobs.map((j) => ({
    text: built(s, j.id) ? W('rowDone', { name: j.name }) : j.nights && h.nights < j.nights ? W('rowNights', { name: j.name, n: j.nights, have: h.nights }) : line(j),
    done: built(s, j.id), now: j.id === job.id,
  }));
  if (job.id === 'festival') rows.push({ text: `${line(job)}${h.festivals ? ` · ${W('festivals', { n: h.festivals })}` : ''}`, done: false, now: true });
  const left = job.pinks - (state.given ?? 0), have = freshPinks(s);
  return {
    rows, about: jobWords(s, job.about),
    status: wait ?? W(state.paid ? 'paid' : 'unpaid', { price: cash(job.price), left: kilos(left), have: kilos(have) }),
    pay: wait || state.paid ? undefined : { label: W('pay', { price: cash(job.price) }), ok: s.money >= job.price },
    give: wait || left <= 0 ? undefined : { label: `${W('give')} (${kilos(Math.min(left, have))})`, ok: have > 0 },
    visitors: [W('visitors', { n: visitors(s) }), comeback(s).price ? W('comeback', { pays: percent(comeback(s).price), buys: percent(comeback(s).demand) }) : ''].filter(Boolean).join('  ·  '),
  };
}

/** Just for show: how busy Saltmere is. */
export function visitors(s: GameState): number {
  const v = HARBOUR.visitors, h = harbour(s);
  return (built(s, 'lighthouse') ? v.lighthouse : built(s, 'terrace') ? v.terrace : built(s, 'lights') ? v.lights : v.before)
    + v.perNight * h.nights + v.perFestival * h.festivals;
}

/** Once a job has its money and its pinks, the crew finishes it overnight. */
function finishIfReady(s: GameState, job: Job): string {
  const state = slot(s, job.id), h = harbour(s);
  if (!state.paid || (state.given ?? 0) < job.pinks) return '';
  if (job.id === 'festival') {
    h.jobs.festival = undefined;
    h.festivals++;
    h.festivalNights = h.nights;
    h.festival = { from: s.day + 1, until: s.day + HARBOUR.festival.days };
  } else state.doneDay = s.day + 1;
  return ` ${W('ready')}`;
}

export function payJob(s: GameState): string {
  const job = nextJob(s), state = slot(s, job.id);
  if (waiting(s, job) || state.paid || s.money < job.price) return '';
  s.money -= job.price;
  state.paid = true;
  log(s, `You paid $${cash(job.price)} for Saltmere: ${job.name.toLowerCase()}.`);
  return W('paidSaid') + finishIfReady(s, job);
}

/** Hands over grams from these lots, poorest grades first. */
function takeOut(s: GameState, lots: BasketLot[], grams: number) {
  let need = grams;
  for (const lot of [...lots].sort((a, b) => b.grade.localeCompare(a.grade))) {
    const take = Math.min(need, lot.grams);
    lot.grams -= take;
    need -= take;
  }
  s.basket = s.basket.filter((l) => l.grams > 0);
}

export function givePinks(s: GameState): string {
  const job = nextJob(s), state = slot(s, job.id);
  const n = Math.min(job.pinks - (state.given ?? 0), freshPinks(s));
  if (waiting(s, job) || n <= 0) return '';
  takeOut(s, pinkLots(s), n);
  state.given = (state.given ?? 0) + n;
  return W('gave', { n: kilos(n) }) + finishIfReady(s, job);
}

/** Pinks the harbour is waiting for, kept back from sales: the crew's share once you've paid, and tonight's Pink Night. */
export function pinkOrders(s: GameState): { from: string; speciesId: string; grams: number; minGrade: BasketLot['grade']; sameDay: true }[] {
  if (!planUp(s)) return [];
  const out: ReturnType<typeof pinkOrders> = [];
  const job = nextJob(s), state = harbour(s).jobs[job.id], left = job.pinks - (state?.given ?? 0);
  if (state?.paid && left > 0 && !waiting(s, job)) out.push({ from: HARBOUR.crew, speciesId: PINK, grams: left, minGrade: 'C', sameDay: true });
  if (built(s, 'terrace') && harbour(s).book?.day === s.day && !servedToday(s)) out.push({ from: N.name, speciesId: PINK, grams: N.grams, minGrade: 'B', sameDay: true });
  return out;
}

// ---------- Pink Night ----------

export interface Guest { who: string; says: string; want: string[] }
export type Liking = 'love' | 'like' | 'meh' | 'empty';

/** Mushrooms a guest could be hoping for: kinds you've grown, and wild ones you've found that aren't rare (you can't plan on those by Saturday). */
function knownKinds(s: GameState): { grown: string[]; wild: string[] } {
  const all = Object.keys(HARBOUR.tastes);
  const grown = all.filter((id) => (s.journal[id]?.timesHarvested ?? 0) > 0);
  return { grown, wild: all.filter((id) => !grown.includes(id) && (s.found?.[id] ?? 0) > 0 && ['common', 'uncommon'].includes(findConfig(id)?.rarity ?? '')) };
}

const shuffled = <T,>(list: T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const same = (a: string[], b: string[]) => a.every((t) => b.includes(t));

/** The next dinner day, from tomorrow on (or today, if tonight's hasn't happened). */
function nextDinner(s: GameState, from = s.day): number {
  let day = from;
  while (weekday(day) !== N.weekday) day++;
  return day;
}

/** Books a table for each guest. Each one's favourite is a different mushroom you know, so a perfect night is always possible. */
function book(s: GameState, day: number) {
  const { grown, wild } = knownKinds(s);
  const tables = built(s, 'lighthouse') ? N.guestsFerry : N.guests;
  const others = shuffled(grown.filter((id) => id !== PINK));
  // One table at most hopes for something from the woods, unless you don't grow enough kinds yet
  const woods = shuffled(wild);
  const picks = [PINK, ...others.slice(0, tables - 1 - (woods.length ? 1 : 0)), ...woods].slice(0, tables);
  const extra = others.filter((id) => !picks.includes(id));
  while (picks.length < tables && extra.length) picks.push(extra.pop()!);
  const used = new Set<number>();
  const guests: number[] = [];
  for (const id of picks) {
    const fits = shuffled(HARBOUR.wishes.map((_, i) => i).filter((i) => !used.has(i) && same(HARBOUR.wishes[i].want, HARBOUR.tastes[id])));
    if (fits.length) { used.add(fits[0]); guests.push(fits[0]); }
  }
  harbour(s).book = { day, guests: shuffled(guests) };
}

export function bookings(s: GameState): { day: number; guests: Guest[] } | undefined {
  if (!built(s, 'terrace')) return undefined;
  if (!harbour(s).book) book(s, nextDinner(s, s.day + 2)); // the first one leaves you time to get ready
  const b = harbour(s).book!;
  return { day: b.day, guests: b.guests.map((i) => HARBOUR.wishes[i]) };
}

/** Can dinner be served right now? */
export const dinnerTime = (s: GameState) => bookings(s)?.day === s.day && s.minutes >= N.fromHour * 60 && s.minutes < N.untilHour * 60;
export const servedToday = (s: GameState) => s.harbour?.lastNight === s.day;

export function terraceLine(s: GameState): string {
  const b = bookings(s);
  const vars = { weekday: N.weekday, day: b && b.day !== s.day ? weekday(b.day) : 'tonight', from: clockText(N.fromHour * 60), until: clockText(N.untilHour * 60), grams: N.grams };
  return fill(servedToday(s) ? N.done : dinnerTime(s) ? N.tonight : N.booked, vars);
}

const dishLots = (s: GameState, id: string) => s.basket.filter((l) => l.speciesId === id && l.grade !== 'C' && (id !== PINK || fresh(s, l)));

/** Mushrooms in the basket that will do for a dish. */
export function dishes(s: GameState): string[] {
  return Object.keys(HARBOUR.tastes).filter((id) => dishLots(s, id).reduce((n, l) => n + l.grams, 0) >= N.grams);
}

/** "Colourful and meaty": how a mushroom tastes. */
export function tasteNote(id: string): string {
  const t = HARBOUR.tastes[id].map((x) => HARBOUR.tasteWords[x]).join(' and ');
  return t[0].toUpperCase() + t.slice(1);
}

export function liking(id: string | undefined, want: string[]): Liking {
  if (!id) return 'empty';
  const hits = want.filter((t) => HARBOUR.tastes[id].includes(t)).length;
  return hits === 2 ? 'love' : hits === 1 ? 'like' : 'meh';
}

export interface Served { rows: { guest: Guest; dish?: string; liking: Liking; line: string; pay: number }[]; summary: string; full: boolean; bedtime: boolean }

/** Serves the whole terrace. 'plates' has a mushroom (or nothing) for each guest, in order. */
export function serve(s: GameState, plates: (string | undefined)[]): Served | undefined {
  const b = bookings(s);
  if (!b || !dinnerTime(s) || servedToday(s)) return undefined;
  const lines: Record<Liking, string[]> = { love: shuffled(N.loveLines), like: shuffled(N.likeLines), meh: shuffled(N.mehLines), empty: [N.emptyLine] };
  const given = new Set<string>(), can = dishes(s);
  const rows = b.guests.map((guest, i) => {
    const pick = plates[i];
    const dish = pick && can.includes(pick) && !given.has(pick) ? pick : undefined;
    if (dish) {
      given.add(dish);
      takeOut(s, dishLots(s, dish), N.grams);
      if (dish === PINK) recordFresh(s, PINK, N.grams);
    }
    const how = liking(dish, guest.want);
    return { guest, dish, liking: how, line: lines[how][i % lines[how].length], pay: how === 'empty' ? 0 : N[how] };
  });
  const loves = rows.filter((r) => r.liking === 'love').length;
  const full = loves === rows.length;
  const pay = rows.reduce((n, r) => n + r.pay, 0) + (full ? N.fullHouse : 0);
  const h = harbour(s);
  h.nights++;
  if (full) h.full++;
  h.lastNight = s.day;
  s.money += pay;
  s.totalEarned += pay;
  recordOrder(s);
  const total = fill(N.total, { pay: cash(pay), loves, n: rows.length });
  log(s, `Pink Night: ${total}`);
  const grew = addTownXp(s, 'saltmere', pay);
  book(s, nextDinner(s, s.day + 1));
  return { rows, summary: [full ? fill(N.full, { bonus: N.fullHouse }) : '', total, grew].filter(Boolean).join(' '), full, bedtime: advanceClock(s, N.minutes) };
}

// ---------- Mornings ----------

onMorning((s) => {
  const h = s.harbour;
  if (!h) return [];
  const out: string[] = [];
  for (const j of HARBOUR.jobs) if (h.jobs[j.id]?.doneDay === s.day) out.push(jobWords(s, j.news));
  if (h.festival?.from === s.day) out.push(jobWords(s, HARBOUR.festival.news));
  if (h.festival && h.festival.until + 1 === s.day) out.push(HARBOUR.festival.over);
  if (built(s, 'terrace')) {
    const vars = { day: N.weekday, from: clockText(N.fromHour * 60), until: clockText(N.untilHour * 60) };
    if (h.book && h.book.day < s.day) {
      if (h.lastNight !== h.book.day) out.push(fill(N.missed, vars));
      book(s, nextDinner(s));
    }
    const b = bookings(s)!;
    if (b.day === s.day) out.push(fill(N.morning, vars));
    else if (b.day === s.day + 1) out.push(fill(N.eve, vars));
  }
  return out;
});
