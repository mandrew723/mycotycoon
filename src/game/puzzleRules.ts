// The rules of the five deep chamber puzzles (Andrew's picks, 24 Dec), with no drawing and no words.
// Imports nothing, so tools/make-puzzles.mjs can use the same rules to make boards and prove they can be solved.

export type Rng = () => number;

/** A repeatable random number source, so a puzzle stays the same when you leave and come back. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(r() * list.length)];
export function shuffle<T>(r: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---------- 1. Slippery Doug ----------
// Doug slides over the wet floor until a wall, a rock, or a peg stops him, and wins by stopping on his jar (sliding past it
// doesn't count). In 'rows' . is floor, # rock, D Doug, and J his jar. A place is row x 100 + place in the row.

export interface Slide { rows: string[]; pegs: number }
export const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // up, right, down, left
const floorAt = (rows: string[], id: number): string => rows[Math.floor(id / 100)]?.[id % 100] ?? '#';
export const findSpot = (rows: string[], ch: string): number => { const r = rows.findIndex((x) => x.includes(ch)); return r * 100 + rows[r].indexOf(ch); };

/** Every place he slides over going one way, ending where he stops (empty if he can't move). */
export function slide(rows: string[], pegs: number[], from: number, dir: number): number[] {
  const step = DIRS[dir][0] * 100 + DIRS[dir][1], over: number[] = [];
  for (let at = from + step; at >= 0 && at % 100 < 50 && floorAt(rows, at) !== '#' && !pegs.includes(at); at += step) over.push(at);
  return over;
}
/** The shortest run of slides that stops him on his jar, if there is one. */
export function slideRoute(rows: string[], pegs: number[]): number[] | undefined {
  const start = findSpot(rows, 'D'), jar = findSpot(rows, 'J'), seen = new Set([start]);
  let edge: { at: number; way: number[] }[] = [{ at: start, way: [] }];
  while (edge.length) {
    const next: typeof edge = [];
    for (const { at, way } of edge) for (let d = 0; d < 4; d++) {
      const to = slide(rows, pegs, at, d).at(-1);
      if (to === undefined || seen.has(to)) continue;
      if (to === jar) return [...way, d];
      seen.add(to);
      next.push({ at: to, way: [...way, d] });
    }
    edge = next;
  }
  return undefined;
}
export const slideFloor = (rows: string[]): number[] => rows.flatMap((row, r) => [...row].flatMap((ch, c) => (ch === '.' ? [r * 100 + c] : [])));
/** Every way to set down that many pegs, and which of them work. */
export function pegWays(rows: string[], pegs: number): number[][] {
  const floor = slideFloor(rows);
  let ways: number[][] = [[]];
  for (let i = 0; i < pegs; i++) ways = ways.flatMap((w) => floor.filter((x) => !w.length || x > w[w.length - 1]).map((x) => [...w, x]));
  return ways;
}
export const slideAnswers = (g: Slide): number[][] => pegWays(g.rows, g.pegs).filter((w) => slideRoute(g.rows, w));

// ---------- 2. Level the Boat ----------
// Seats are counted from the middle. The Captain stands on seat -3 and won't move; four crates go on
// the others, with one seat left empty (four, not five: Andrew found five too hard, 25 Dec).

export const SEATS = [-2, -1, 1, 2, 3];
export interface Boat { captain: number; crates: number[] }
/** How far she leans: below 0 to the Captain's end, above 0 to the other, 0 is level. 'load' is the crate on each seat (or -1). */
export const lean = (b: Boat, load: number[]): number => load.reduce((t, k, i) => t + (k < 0 ? 0 : b.crates[k] * SEATS[i]), -3 * b.captain);

export function orders(n: number): number[][] {
  if (!n) return [[]];
  return orders(n - 1).flatMap((o) => Array.from({ length: n }, (_, i) => [...o.slice(0, i), n - 1, ...o.slice(i)]));
}
/** Every way to load her level: the crate on each seat, -1 for the empty one. */
export const boatAnswers = (b: Boat): number[][] => orders(5).map((o) => o.map((k) => (k === b.crates.length ? -1 : k))).filter((o) => lean(b, o) === 0);

// ---------- 3. The Grumpy Gearbox ----------
// Pegs in rows, every other row shifted half a step, so each peg touches up to six others.
// '.' a peg, '#' rock, 'W' the mill wheel (turns clockwise), 'F' the fan, 'S' the back scratcher.

export interface Gears { rows: string[]; gears: number; fan: number; scratcher?: number; answer: number[] }
export const pegId = (r: number, c: number): number => r * 100 + c;
export const pegAt = (rows: string[], id: number): string => rows[Math.floor(id / 100)]?.[id % 100] ?? '#';
export function pegNeighbours(rows: string[], id: number): number[] {
  const r = Math.floor(id / 100), c = id % 100, k = r % 2 ? 0 : -1;
  return [[r, c - 1], [r, c + 1], [r - 1, c + k], [r - 1, c + k + 1], [r + 1, c + k], [r + 1, c + k + 1]]
    .filter(([y, x]) => y >= 0 && x >= 0 && y < rows.length && x < rows[y].length && rows[y][x] !== '#').map(([y, x]) => pegId(y, x));
}
export const findPeg = (rows: string[], ch: string): number => { const r = rows.findIndex((x) => x.includes(ch)); return r < 0 ? -1 : pegId(r, rows[r].indexOf(ch)); };

/** Opens the water: which way each gear the wheel reaches turns (1 clockwise, -1 the other way), or a jam. */
export function turn(g: Gears, placed: number[]): { dirs: Map<number, number>; jam: boolean } {
  const on = new Set([...placed, ...['W', 'F', 'S'].map((ch) => findPeg(g.rows, ch)).filter((x) => x >= 0)]);
  const start = findPeg(g.rows, 'W'), dirs = new Map([[start, 1]]), queue = [start];
  let jam = false;
  while (queue.length) {
    const id = queue.shift()!;
    for (const n of pegNeighbours(g.rows, id)) {
      if (!on.has(n)) continue;
      if (!dirs.has(n)) { dirs.set(n, -dirs.get(id)!); queue.push(n); } else if (dirs.get(n) === dirs.get(id)) jam = true;
    }
  }
  return { dirs, jam };
}
export function gearsRight(g: Gears, placed: number[]): boolean {
  const { dirs, jam } = turn(g, placed), s = findPeg(g.rows, 'S');
  return !jam && dirs.get(findPeg(g.rows, 'F')) === g.fan && (s < 0 || dirs.get(s) === g.scratcher);
}

// ---------- 4. Chain Pop ----------
// Sizes 1 to 3 (3 is full), 0 is empty floor. Popping one puffs up its neighbours up, down, left, and right; a full one
// that's puffed up pops too. A full one blows two squares each way, a smaller one only one. That's what makes the order
// matter: with one reach for all, any order of the same pops ends the same way (checked, 24 Dec).

export type Room = number[][];
export interface Wave { popped: [number, number][]; far: boolean; room: Room }
/** Pops one. Returns the room after it, and each wave of the chain: who popped, and the room as it looked then. */
export function pop(room: Room, r: number, c: number): { room: Room; waves: Wave[] } {
  const next = room.map((x) => [...x]), waves: Wave[] = [];
  let wave: [number, number][] = [[r, c]], reach = room[r][c] === 3 ? 2 : 1;
  next[r][c] = 0;
  while (wave.length) {
    const popped = wave, far = reach === 2;
    const after: [number, number][] = [];
    for (const [y, x] of wave) for (const [dy, dx] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) for (let k = 1; k <= reach; k++) {
      const ny = y + dy * k, nx = x + dx * k;
      if (!next[ny]?.[nx]) continue;
      if (next[ny][nx] === 3) { next[ny][nx] = 0; after.push([ny, nx]); } else next[ny][nx]++;
    }
    waves.push({ popped, far, room: next.map((x) => [...x]) });
    wave = after;
    reach = 2;
  }
  return { room: next, waves };
}
export const leftIn = (room: Room): number => room.flat().filter(Boolean).length;
/** Every way to clear the room in this many pops. */
export function popAnswers(room: Room, pops: number): [number, number][][] {
  if (!leftIn(room)) return [[]];
  if (!pops) return [];
  return room.flatMap((row, r) => row.flatMap((n, c) => (n ? popAnswers(pop(room, r, c).room, pops - 1).map((rest) => [[r, c] as [number, number], ...rest]) : [])));
}

// ---------- 5. Mossy's Fortunes ----------
// A fortune says when (day or night), who, what, and whether they find it or lose it. Each idea has one mark;
// a mark carved upside down means the opposite. On the old walls only one of the two pairs is ever seen upside down.

export interface Fortune { night: boolean; who: number; what: number; lost: boolean }
export interface Carving { f: Fortune; order: number[] }
export interface Walls { marks: number[]; flips: 'night' | 'lost'; walls: Carving[]; fresh: number[][] }
/** Marks by place in 'marks': 0 when, 1 luck, 2 to 4 who, 5 to 7 what. */
export const marksOf = (f: Fortune): { idea: number; down: boolean }[] => [{ idea: 0, down: f.night }, { idea: 1, down: f.lost }, { idea: 2 + f.who, down: false }, { idea: 5 + f.what, down: false }];

export function makeWalls(r: Rng, shapes: number): Walls {
  const flips = pick(r, ['night', 'lost'] as const);
  const marks = shuffle(r, Array.from({ length: shapes }, (_, i) => i)).slice(0, 8);
  const who = shuffle(r, [0, 1, 2]), what = shuffle(r, [0, 1, 2]);
  // Each of the three is on two walls, never with the same thing twice, so comparing walls always pins it down
  const pairs = shuffle(r, [0, 1, 2].flatMap((i) => [[who[i], what[i]], [who[i], what[(i + 1) % 3]]]));
  const down = shuffle(r, [true, true, true, false, false, false]);
  const line = (f: Fortune): Carving => ({ f, order: shuffle(r, [0, 1, 2, 3]) });
  const walls = pairs.map(([a, b], i) => line({ night: flips === 'night' && down[i], lost: flips === 'lost' && down[i], who: a, what: b }));
  return { marks, flips, walls, fresh: [0, 1, 2].map((i) => [who[i], what[(i + 2) % 3]]) };
}

/** A new fortune to read: someone and something never seen together. 'unseen' adds the mark you've never seen upside down. */
export function newFortune(r: Rng, w: Walls, unseen: boolean): Carving {
  const [who, what] = pick(r, w.fresh), known = r() < 0.5;
  return { f: { who, what, night: w.flips === 'night' ? known : unseen, lost: w.flips === 'lost' ? known : unseen }, order: shuffle(r, [0, 1, 2, 3]) };
}
