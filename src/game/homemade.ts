// Home-made grow bags (Andrew, 18 Dec): the prep and compost chores feed into growing.
// Prep turns straw (from the farmer at the Port Bellows market) into straw bags; tending the compost
// turns spent kits into rich compost. A straw bag plus a bag of grain spawn makes a home-made bag:
// cheaper than a store kit and a little more likely to get mold. Rich compost (Andrew, 20 Dec) is the bedding for
// cremini trays in the barn, gives every other kit or bag a small boost (see addCompost), and can be sold to
// Dell Pruitt or the Fernhollow co-op.
// Numbers live in src/data/homemade.json.
import { ECON, HOMEMADE, addCompost, binMax, cur, growsIn, log, onMorning, room, roomOf, species, speciesLock, supplies } from './growLogic';
import { addCoffee } from './stall';
import { FERN, isOpenAt, marketHours } from './towns';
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

/** Starts a home-made bag in the selected spot: uses a straw bag and one spawn. */
export function startHomemade(s: GameState, speciesId: string, useCompost = true): string {
  if (cur(s)) return 'That spot is already in use.';
  const sup = supplies(s);
  if (sup.strawBags <= 0) return 'You need a straw bag first: buy straw at the Port Bellows market, then Prep the next batch.';
  if ((sup.spawn[speciesId] ?? 0) <= 0) return `You need ${species(speciesId).name.toLowerCase()} grain spawn from the general store.`;
  const sp = species(speciesId);
  if (!growsIn(speciesId, roomOf(s, s.selected))) return sp.rooms ? `${sp.name} only grows in ${room(sp.rooms[0]).place ?? 'another building'}.` : `${sp.name} won't grow in ${room(roomOf(s, s.selected)).place ?? 'here'}.`;
  sup.strawBags--;
  sup.spawn[speciesId]--;
  s.grows[s.selected] = {
    speciesId, stage: 'colonizing', daysInStage: 0, flush: 0, humidity: 50, freshAir: 50, quality: 100,
    dryHours: 0, wetHours: 0, stuffyHours: 0, cleanliness: 100, contamination: null, homemade: true,
  };
  // Counts toward opening the store's kits (older saves have them open already)
  const need = ECON.storeKitsAfterHomemade ?? 0;
  const opens = s.homemadeStarted !== undefined && s.homemadeStarted + 1 === need;
  if (s.homemadeStarted !== undefined) s.homemadeStarted++;
  const rich = [useCompost ? addCompost(s, speciesId) : '', addCoffee(s)].filter(Boolean).join(' ');
  const msg = `${opens ? `That's ${need} bags of your own: the general store and the co-op will sell you ready-made kits now! ` : ''}You mix ${sp.name.toLowerCase()} spawn into a straw bag and tie it shut.${rich ? ` ${rich}` : ''} Your own bag! It needs about ${sp.colonizeDays - s.grows[s.selected]!.daysInStage} days to fill with white fuzz. Home-made bags catch mold a little more easily, so keep this spot clean.`;
  log(s, msg);
  return msg;
}

/** The farmer's hay cart at the Port Bellows market keeps the market's hours. */
export function hayCartOpen(s: GameState): boolean {
  return isOpenAt(marketHours('port_bellows', s), s.minutes);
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
  const msg = `You buy ${n} straw bundle${n === 1 ? '' : 's'} from ${f.name} for $${cost}. You have ${sup.straw}. Back at the cabin, Prep the next batch (Activities) to chop and soak them into straw bags.`;
  log(s, msg);
  return msg;
}

/** Each morning a turned heap has become rich compost. */
onMorning((s) => {
  const sup = s.supplies;
  if (!sup?.heapTurned) return [];
  sup.heapTurned = false;
  const n = Math.min(sup.heap, binMax(s) - sup.compost);
  sup.heap -= n;
  sup.compost += n;
  if (n <= 0) return ['The compost bin is full. Start a kit to use some, or sell a few.'];
  return [`The compost heap has done its work: ${n} scoop${n === 1 ? '' : 's'} of rich compost ready (${sup.compost} in the bin). Spread it under a cremini tray in the barn for bigger harvests (a scoop in any other kit gives a small boost), or sell it to Dell Pruitt or the Fernhollow co-op.`];
}, 'first'); // before your growers turn the heap, so it takes its usual night

/** How many scoops this buyer will still take today (they only want so much). */
export function compostRoom(s: GameState, who: 'dell' | 'coop'): number {
  const sold = s.supplies?.compostSold;
  return HOMEMADE.compostBuyers[who].maxPerDay - (sold && sold.day === s.day ? sold[who] : 0);
}

/** Dell's cart keeps market hours; the co-op keeps its own. */
export function compostBuyerOpen(s: GameState, who: 'dell' | 'coop'): boolean {
  return who === 'dell' ? hayCartOpen(s) : isOpenAt(FERN.market, s.minutes);
}

/** Sells rich compost to Dell Pruitt (pays more, takes fewer) or the Fernhollow co-op (pays less, takes more). */
export function sellCompost(s: GameState, who: 'dell' | 'coop', n: number): string {
  const b = HOMEMADE.compostBuyers[who];
  const sup = supplies(s);
  if (!compostBuyerOpen(s, who)) return `${b.name} is closed right now.`;
  const room = compostRoom(s, who);
  if (sup.compost <= 0) return 'You have no rich compost. Compost a spent kit, then Tend the compost (Activities).';
  if (room <= 0) return `${b.name} has all the compost they want for today. Try again tomorrow.`;
  n = Math.min(n, sup.compost, room);
  const pay = n * b.pricePerScoop;
  sup.compost -= n;
  s.money += pay;
  const sold = sup.compostSold && sup.compostSold.day === s.day ? sup.compostSold : (sup.compostSold = { day: s.day, dell: 0, coop: 0 });
  sold[who] += n;
  const msg = `${b.name} buys ${n} scoop${n === 1 ? '' : 's'} of rich compost for $${pay}.`;
  log(s, msg);
  return msg;
}
