// Locked roads (Q-66, Andrew 20 Dec): the road to each next town is blocked just past its signpost until you have its key
// (a town level, Wren's letter, co-op membership, Gus's contracts). Words, keys and which tiles are blocked are in src/data/towns.json ('roads').
// A town you've already walked to keeps its road open, so older saves never get locked out. The drawing is in MapScene.
import townsData from '../data/towns.json';
import { log, onMorning } from './growLogic';
import { townLevel, townProgress, type TownId } from './townLevels';
import { FERN, contractsDone, fernhollow, selfIdCount } from './towns';
import type { GameState } from './types';

export type RoadId = 'coast' | 'river' | 'valley' | 'ridge';

export interface RoadConfig {
  town: string; // the map place the road leads to (also its 'visited' id)
  name: string;
  sign: string;
  blocks: [number, number][];
  needs: { townLevel?: [TownId, number]; letter?: boolean; member?: string; contracts?: number };
  label: string;
  there: string; // what's in the town up the road (shown on the sign once it's open)
  meanwhile: string; // what to do while it's shut
  look: 'bridge' | 'toll' | 'farm' | 'rockslide';
  note: string;
  closed: string;
  open: string;
  news: string;
}

export const ROADS = (townsData as unknown as { roads: Record<RoadId, RoadConfig> }).roads;
export const ROAD_IDS = Object.keys(ROADS) as RoadId[];

/** Has the player got what this road needs? */
export function keyMet(s: GameState, id: RoadId): boolean {
  const n = ROADS[id].needs;
  if (n.townLevel) return townLevel(s, n.townLevel[0]) >= n.townLevel[1];
  if (n.letter) return !!fernhollow(s).letter;
  if (n.member) return !!fernhollow(s).member;
  if (n.contracts) return contractsDone(s) >= n.contracts;
  return true;
}

/** Open if you've been to the town before (old saves) or you have the key. */
export function roadOpen(s: GameState, id: RoadId): boolean {
  return s.visited.includes(ROADS[id].town) || keyMet(s, id);
}

/** The road that leads to a map place, if it has a lock. */
export function roadTo(place: string): RoadId | undefined {
  return ROAD_IDS.find((id) => ROADS[id].town === place);
}

/** Where you stand towards the key: "now level 1, $320 of $500". */
function progress(s: GameState, id: RoadId): { need: string; now: string } {
  const n = ROADS[id].needs;
  if (n.townLevel) {
    const p = townProgress(s, n.townLevel[0]);
    return { need: String(n.townLevel[1]), now: `now level ${p.level}${p.to !== undefined ? `, $${p.xp} of $${p.to}` : ''}` };
  }
  if (n.letter) return { need: String(FERN.letter.selfIds), now: `${selfIdCount(s)} so far` };
  if (n.contracts) return { need: String(n.contracts), now: String(Math.min(n.contracts, contractsDone(s))) };
  return { need: '', now: `a share costs $${FERN.membership.price}` };
}

/** The top line of the road's signpost: "Road closed: ..." with how far along you are, or "Road open". */
export function signLine(s: GameState, id: RoadId): string {
  const r = ROADS[id];
  if (roadOpen(s, id)) return r.open;
  const p = progress(s, id);
  return r.closed.replace('{need}', p.need).replace('{now}', p.now);
}

/** The first time a key is met: remembers it and returns the news line (once). Call every so often and each morning. */
export function checkOpenings(s: GameState): string[] {
  const out: string[] = [];
  const done = (s.roadsOpened ??= []);
  for (const id of ROAD_IDS) {
    if (done.includes(id) || !keyMet(s, id)) continue;
    done.push(id);
    // Someone who has already walked the road doesn't need telling
    if (s.visited.includes(ROADS[id].town)) continue;
    log(s, ROADS[id].news);
    out.push(ROADS[id].news);
  }
  return out;
}

onMorning((s) => checkOpenings(s));
