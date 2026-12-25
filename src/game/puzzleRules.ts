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

// ---------- 1. The Doorstep Test ----------
// A doorstep is three things in a row. Each thing is a number: its kind (0 log, 1 stone, 2 fern) plus 3 if it's wet.

export type Step = [number, number, number];
export const kindOf = (t: number): number => t % 3;
export const wet = (t: number): boolean => t >= 3;
const beside = (d: Step, test: (a: number, b: number) => boolean): boolean => [[0, 1], [1, 0], [1, 2], [2, 1]].some(([a, b]) => test(d[a], d[b]));

/** Doug's possible tastes. All of them are about WHERE things sit, so the same three things can please him or not. */
export const TASTES: Record<string, (d: Step) => boolean> = {
  wetByLog: (d) => beside(d, (a, b) => kindOf(a) === 0 && wet(b)),
  middleWet: (d) => wet(d[1]),
  endsMatch: (d) => kindOf(d[0]) === kindOf(d[2]),
  neighboursDiffer: (d) => kindOf(d[0]) !== kindOf(d[1]) && kindOf(d[1]) !== kindOf(d[2]),
  stoneByFern: (d) => beside(d, (a, b) => kindOf(a) === 1 && kindOf(b) === 2),
  oneWetEnd: (d) => wet(d[0]) !== wet(d[2]),
};
export const ALL_STEPS: Step[] = Array.from({ length: 216 }, (_, i) => [i % 6, Math.floor(i / 6) % 6, Math.floor(i / 36)]);
export const sameStep = (a: Step, b: Step): boolean => a.every((x, i) => x === b[i]);

/** Two examples to start from: the same three things in another order, one he likes and one he doesn't. */
export function firstSteps(r: Rng, taste: string): { yes: Step; no: Step } {
  const likes = TASTES[taste];
  for (;;) {
    const yes = pick(r, ALL_STEPS);
    if (!likes(yes) || new Set(yes).size < 3) continue;
    const no = shuffle(r, yes) as Step;
    if (!likes(no)) return { yes, no };
  }
}

/** Six new doorsteps to sort, three he'd like. Any of his other tastes would get at least two of the six wrong. */
export function dougExam(r: Rng, taste: string, seen: Step[]): Step[] {
  const likes = TASTES[taste], fresh = ALL_STEPS.filter((d) => !seen.some((x) => sameStep(x, d)));
  let best: Step[] = [];
  for (let tries = 0; tries < 400; tries++) {
    const mix = shuffle(r, fresh);
    const six = shuffle(r, [...mix.filter(likes).slice(0, 3), ...mix.filter((d) => !likes(d)).slice(0, 3)]);
    best = six;
    if (Object.keys(TASTES).every((k) => k === taste || six.filter((d) => TASTES[k](d) !== likes(d)).length >= 2)) break;
  }
  return best;
}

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
