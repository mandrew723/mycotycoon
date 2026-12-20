// Home-made grow bags (Andrew, 18 Dec): the prep and compost chores feed into growing.
// Prep turns straw (from the farmer at the Port Bellows market) into straw bags; tending the compost
// turns spent kits into rich compost. A straw bag plus a bag of grain spawn makes a home-made bag:
// cheaper than a store kit, a little more likely to get mold, and bigger harvests with compost mixed in.
// Numbers live in src/data/homemade.json.
import { ECON, HOMEMADE, cur, growsIn, log, onMorning, room, roomOf, species, speciesLock, supplies } from './growLogic';
import { isOpenAt, marketHours } from './towns';
import type { GameState } from './types';

/** Mushrooms you could start as a home-made bag in this spot right now (you have a straw bag and their spawn). */
export function homemadeChoices(s: GameState, spot = s.selected): string[] {
  const sup = supplies(s);
  if (sup.strawBags <= 0) return [];
  const here = roomOf(s, spot);
  return HOMEMADE.species.filter((id) => (sup.spawn[id] ?? 0) > 0 && !speciesLock(s, id) && growsIn(id, here));
}

/** True when you have a straw bag and some oyster spawn, so the "+" on an empty spot has something to start. */
export function canMakeAny(s: GameState): boolean {
  const sup = supplies(s);
  return sup.strawBags > 0 && HOMEMADE.species.some((id) => (sup.spawn[id] ?? 0) > 0);
}

/** Starts a home-made bag in the selected spot: uses a straw bag, one spawn, and a scoop of rich compost if you have one. */
export function startHomemade(s: GameState, speciesId: string): string {
  if (cur(s)) return 'That spot is already in use.';
  const sup = supplies(s);
  if (sup.strawBags <= 0) return 'You need a straw bag first: buy straw at the Port Bellows market, then Prep the next batch.';
  if ((sup.spawn[speciesId] ?? 0) <= 0) return `You need ${species(speciesId).name.toLowerCase()} grain spawn from the general store.`;
  const sp = species(speciesId);
  if (!growsIn(speciesId, roomOf(s, s.selected))) return sp.rooms ? `${sp.name} only grows in ${room(sp.rooms[0]).place ?? 'another building'}.` : `${sp.name} won't grow in ${room(roomOf(s, s.selected)).place ?? 'here'}.`;
  sup.strawBags--;
  sup.spawn[speciesId]--;
  const rich = sup.compost > 0;
  if (rich) sup.compost--;
  s.grows[s.selected] = {
    speciesId, stage: 'colonizing', daysInStage: 0, flush: 0, humidity: 50, freshAir: 50, quality: 100,
    dryHours: 0, wetHours: 0, stuffyHours: 0, cleanliness: 100, contamination: null, homemade: true, ...(rich ? { rich: true } : {}),
  };
  // Counts toward opening the store's kits (older saves have them open already)
  const need = ECON.storeKitsAfterHomemade ?? 0;
  const opens = s.homemadeStarted !== undefined && s.homemadeStarted + 1 === need;
  if (s.homemadeStarted !== undefined) s.homemadeStarted++;
  const boost = Math.round((HOMEMADE.compostYieldFactor - 1) * 100);
  const msg = `You mix ${sp.name.toLowerCase()} spawn into a straw bag${rich ? ` with a scoop of rich compost (about ${boost}% more mushrooms)` : ''} and tie it shut. Your own bag! It needs about ${sp.colonizeDays} days to fill with white fuzz. Home-made bags catch mold a little more easily, so keep this spot clean.${opens ? ` That's ${need} bags of your own: the general store and the co-op will sell you ready-made kits now.` : ''}`;
  log(s, msg);
  return msg;
}

/** The farmer's hay cart at the Port Bellows market keeps the market's hours. */
export function hayCartOpen(s: GameState): boolean {
  return isOpenAt(marketHours('port_bellows'), s.minutes);
}

/** Buys straw bundles from the farmer at the Port Bellows market. */
export function buyStraw(s: GameState, n: number): string {
  const f = HOMEMADE.farmer;
  const sup = supplies(s);
  if (!hayCartOpen(s)) return `${f.name}'s cart has gone home for the day.`;
  n = Math.min(n, f.maxCarry - sup.straw);
  if (n <= 0) return `You can't carry more than ${f.maxCarry} bundles. Prep some into straw bags first.`;
  const cost = n * f.strawPrice;
  if (s.money < cost) return `You need $${cost - s.money} more.`;
  s.money -= cost;
  sup.straw += n;
  const msg = `You buy ${n} straw bundle${n === 1 ? '' : 's'} from ${f.name} for $${cost}. You have ${sup.straw}. Back home, Prep the next batch (Activities) to chop and soak them into straw bags.`;
  log(s, msg);
  return msg;
}

/** Each morning a turned heap has become rich compost. */
onMorning((s) => {
  const sup = s.supplies;
  if (!sup?.heapTurned) return [];
  sup.heapTurned = false;
  const n = Math.min(sup.heap, HOMEMADE.richMax - sup.compost);
  sup.heap -= n;
  sup.compost += n;
  if (n <= 0) return ['The compost bin is full. Start a home-made bag to use some.'];
  return [`The compost heap has done its work: ${n} scoop${n === 1 ? '' : 's'} of rich compost ready (${sup.compost} in the bin). Home-made bags use it for bigger harvests.`];
});
