// Staff: named townsfolk you hire at the job board once you own a building in a second town.
// Each works one place and does one job every morning. All numbers live in src/data/staff.json.
import staffData from '../data/staff.json';
import { CONTAM, LATER_SHED_ROOMS, harvest, log, readyPhase, roomOf, roomsOwned, species, needsCare } from './growLogic';
import { contractsDone, lodgeSupplier } from './towns';
import type { GameState, Grade } from './types';

export type Role = 'picker' | 'keeper' | 'grower' | 'driver';
interface Person { id: string; frame: number; tint?: string; name: string; role: Role; wage: number; about: string }
interface StaffConfig {
  unlockedBy: string[]; // owning any one of these (a grow building in a second town) unlocks staff
  mistake: { start: number; perDay: number; floor: number };
  perExtraRoom: number; // extra dollars a day for each rack or room beyond the first that a person looks after
  growerLimit: { firstContract: number; full: string }; // growers come in steps (Q-86)
  portobelloExtra: number; // extra dollars a day for each barn picker while pickers are set to wait for portobellos
  roles: Record<Role, { name: string; does: string }>;
  places: Record<string, { name: string; short: string; rooms: string[]; needs?: string }>;
  people: Person[];
}

export const STAFF = staffData as unknown as StaffConfig;
STAFF.places.home.rooms.push(...LATER_SHED_ROOMS); // sheds added later are part of your land too

export function unlocked(s: GameState): boolean {
  return STAFF.unlockedBy.some((id) => s.owned.includes(id));
}

/**
 * How many growers you may have (Andrew, 26 Dec, Q-86): one after your first Gus contract, then one for every place
 * once Bea takes you on as a supplier (or you've picked a made-up mushroom).
 */
export function growerLimit(s: GameState): number {
  if (lodgeSupplier(s) || s.stats?.firstFantasticalHarvest !== undefined) return Infinity;
  return contractsDone(s) >= 1 ? STAFF.growerLimit.firstContract : 0;
}

/** True when you have growers, but can't hire another yet. */
export function growersFull(s: GameState): boolean {
  return hired(s).filter((h) => person(h.id)?.role === 'grower').length >= growerLimit(s);
}

export function person(id: string): Person | undefined {
  return STAFF.people.find((p) => p.id === id);
}

/** Places you can send someone to work (each second-town building only once you own it). */
export function places(s: GameState): { id: string; name: string; short: string }[] {
  return Object.entries(STAFF.places).filter(([, p]) => !p.needs || s.owned.includes(p.needs)).map(([id, p]) => ({ id, name: p.name, short: p.short }));
}

export function hired(s: GameState) {
  return s.staff ?? [];
}

export function hiredAs(s: GameState, id: string) {
  return hired(s).find((h) => h.id === id);
}

/** A picker at the barn, while pickers are set to decide when cremini become portobellos, earns a little extra for that judgement. */
export function extraPay(s: GameState, h: { id: string; place: string }): number {
  return person(h.id)?.role === 'picker' && pickPortobellos(s) && STAFF.places[h.place]?.rooms.some((r) => r.startsWith('barn')) ? STAFF.portobelloExtra : 0;
}

/** How many of your racks and rooms in a place someone looks after (only ones you've built count). */
export function roomsAt(s: GameState, place: string): number {
  const rooms = STAFF.places[place]?.rooms ?? [];
  return roomsOwned(s).filter((r) => rooms.includes(r)).length;
}

/** The extra pay for a bigger place: each rack or room after the first adds to the daily wage (Andrew, 19 Dec). */
export function sizePay(s: GameState, place: string): number {
  return Math.max(0, roomsAt(s, place) - 1) * STAFF.perExtraRoom;
}

/** What a person is paid each morning: their wage, plus more for each extra rack or room, plus the portobello extra if it applies. */
export function wageFor(s: GameState, h: { id: string; place: string }): number {
  return (person(h.id)?.wage ?? 0) + sizePay(s, h.place) + extraPay(s, h);
}

export function wagesPerDay(s: GameState): number {
  return hired(s).reduce((n, h) => n + wageFor(s, h), 0);
}

/**
 * Cremini left two days after they're ready open into portobellos: heavier and pricier, but riskier (Andrew, 19 Dec).
 * Barn pickers pick cremini the morning they're ready, unless you switch this on: then they leave each cremini tray
 * until its caps have opened, and pick it as a portobello.
 */
export function pickPortobellos(s: GameState): boolean {
  return !!s.staffPortobello;
}
export function setPickPortobellos(s: GameState, on: boolean): string {
  s.staffPortobello = on;
  const msg = on
    ? `Your barn pickers will now leave cremini for two days and pick them as portobellos: heavier and worth more, but more mold risk. It costs $${STAFF.portobelloExtra} extra a day for each picker at the barn.`
    : 'Your pickers will pick cremini as soon as they\'re ready.';
  log(s, msg);
  return msg;
}

export function hire(s: GameState, id: string, place: string): string {
  const p = person(id);
  if (!p || !STAFF.places[place]) return 'Nobody by that name.';
  if (!unlocked(s)) return 'You can manage on your own for now.';
  s.staff ??= [];
  const h = hiredAs(s, id);
  const where = STAFF.places[place].name;
  const taken = p.role === 'grower' && hired(s).find((o) => o.id !== id && o.place === place && person(o.id)?.role === 'grower');
  if (taken) return `${person(taken.id)!.name} already grows at ${where}. One grower is all a place needs.`;
  if (h) {
    h.place = place;
    const msg = `${p.name} will work at ${where} from tomorrow morning.`;
    log(s, msg);
    return msg;
  }
  if (p.role === 'grower' && growersFull(s)) return STAFF.growerLimit.full;
  s.staff.push({ id, place, daysWorked: 0 });
  const msg = `You hire ${p.name} as a ${STAFF.roles[p.role].name.toLowerCase()} at ${where}, for $${wageFor(s, { id, place })} a day (more as you build more racks and rooms there). They start tomorrow morning. ${STAFF.roles[p.role].does}`;
  log(s, msg);
  return msg;
}

export function letGo(s: GameState, id: string): string {
  const p = person(id);
  s.staff = hired(s).filter((h) => h.id !== id);
  if (s.land?.manager === id) { s.land.manager = undefined; s.land.toured = false; }
  const msg = `You fired ${p?.name ?? 'them'}. No hard feelings: they'll be around town if you need them again.`;
  log(s, msg);
  return msg;
}

/** How likely someone is to slip up on a job (new hires more, settled ones less). */
export function mistakeChance(daysWorked: number) {
  const m = STAFF.mistake;
  return Math.max(m.floor, m.start - m.perDay * daysWorked);
}

const worse = (g: Grade): Grade => (g === 'A' ? 'B' : 'C');

/** One person's morning: get paid (or take the day off), then work their place. */
export function shift(s: GameState, h: { id: string; place: string; daysWorked: number; off?: boolean }): string | undefined {
  const p = person(h.id);
  const place = STAFF.places[h.place];
  if (!p || !place) return undefined;
  const who = `${p.name} (${STAFF.roles[p.role].name.toLowerCase()}, ${place.name})`;
  const wage = wageFor(s, h);
  h.off = s.money < wage;
  if (h.off) return `${who} took the day off: you couldn't pay the $${wage} wage. They'll be back tomorrow.`;
  s.money -= wage;
  const spots = s.grows.map((_, i) => i).filter((i) => place.rooms.includes(roomOf(s, i)));
  const slip = mistakeChance(h.daysWorked);
  h.daysWorked++;
  if (p.role === 'picker') {
    let bags = 0, grams = 0, slips = 0, waiting = 0;
    for (const i of spots) {
      const g = s.grows[i];
      if (!g || g.stage !== 'ready') continue;
      // Cremini still waiting to open into portobellos (only when you've asked for that)
      if (species(g.speciesId).ripens && pickPortobellos(s) && ['perfect', 'old'].includes(readyPhase(g))) { waiting++; continue; }
      const before = s.basket.length;
      harvest(s, i);
      const lot = s.basket[before];
      if (!lot) continue;
      lot.team = s.day;
      bags++;
      grams += lot.grams;
      if (lot.grade !== 'C' && Math.random() < slip) {
        lot.grade = worse(lot.grade);
        slips++;
      }
    }
    const wait = waiting ? ` ${waiting} cremini tray${waiting === 1 ? ' is' : 's are'} being left to open into portobellos.` : '';
    if (!bags) return `${who}: nothing was ready to pick.${wait} Paid $${wage}.`;
    const oops = slips ? ` (bruised ${slips === 1 ? 'one bag' : `${slips} bags`} a little: a grade lower)` : '';
    return `${who} picked ${bags} bag${bags === 1 ? '' : 's'}, ${grams} g, into your basket${oops}.${wait} Paid $${wage}.`;
  }
  // Keeper: cut out mold spots and wipe down every bag in their place
  let cut = 0, missed = 0;
  for (const i of spots) {
    const g = s.grows[i];
    if (!g || g.stage === 'spent' || g.stage === 'lost') continue;
    if (g.contamination) {
      if (Math.random() < slip) {
        missed++;
      } else {
        g.contamination = null;
        if (needsCare(g)) g.quality = Math.max(species(g.speciesId).penalties.qualityFloor, g.quality - CONTAM.cutOutQualityCost);
        cut++;
      }
    }
    g.cleanliness = 100;
  }
  const did = cut ? `cut out ${cut} mold spot${cut === 1 ? '' : 's'} and wiped everything down` : 'wiped everything down';
  const oops = missed ? ` They missed ${missed === 1 ? 'a spot' : `${missed} spots`}: check the alerts.` : '';
  return `${who} ${did}.${oops} Paid $${wage}.`;
}
