// The island's rules (first part: the shore). Mushrooms aren't sold here: each one eats one kind of ground and
// leaves living ground behind. Reach the sleeping knots with living ground to wake the island, on a set amount
// of effort a day, while the Hush (the grey) takes back the most exposed squares each night.
// All numbers, words, and the map are in src/data/island.json. No drawing here (that's src/scenes/IslandScene.ts).
import { nightlyPay } from './land';
import data from '../data/island.json';
import type { GameState, IslandFind, IslandPatch, IslandState } from './types';

export type StarterId = keyof typeof data.starters;
export interface StarterConfig { name: string; short: string; eats: string; food: string; steps: number; range: number; meal: number; most: number; glow: string; feeders?: string[]; home?: boolean } // home: only once you've learned to grow it in the lab
export interface Knot { id: string; name: string; at: number[]; sides: number; title: string; page: string }

/** A new mushroom found here: the ground it likes, and what it asks for at each stage ('water' or a starter's id). */
export interface FindConfig { id: string; name: string; short: string; likes: string; ground: string; glow: string; asks: string[]; page: string }

export const ISLE = data;
export const FINDS: FindConfig[] = data.finds;
export const STARTERS = data.starters as Record<StarterId, StarterConfig>;
export const STARTER_IDS = Object.keys(STARTERS) as StarterId[];
/** The mushrooms you can plant now: the island's own three, and any the lab has taught you to grow. */
export const kinds = (isle: IslandState | undefined) => STARTER_IDS.filter((id) => !STARTERS[id].home || isle?.home?.includes(id));
export const KNOTS: Knot[] = data.knots;
export const COLS = data.rows[0].length;
export const ROWS = data.rows.length;

const SIZE = COLS * ROWS;
export const at = (x: number, y: number) => y * COLS + x;
export const xy = (i: number): [number, number] => [i % COLS, Math.floor(i / COLS)];
const drawn = (i: number) => data.rows[Math.floor(i / COLS)][i % COLS];
/** What a square is made of now: as drawn on the map, unless you or the Hush have changed it. */
export const ground = (isle: IslandState, i: number) => isle.ground[i] ?? drawn(i);
/** Ground that can be brought to life (leaves, logs, and hard ground). */
const DEAD = 'loh';

/** Fills the {gaps} in a line from island.json. */
export function W(key: keyof typeof data.words, fill: Record<string, string | number> = {}): string {
  return data.words[key].replace(/\{(\w+)\}/g, (_, k: string) => String(fill[k] ?? ''));
}
export const nights = (n: number) => `${n} ${n === 1 ? 'night' : 'nights'}`;

/** The four squares beside a square (never off the map or round the edge). */
export function beside(i: number): number[] {
  const x = i % COLS;
  return [x > 0 ? i - 1 : -1, x < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS].filter((n) => n >= 0 && n < SIZE);
}

const block2 = (p: number[]) => [at(p[0], p[1]), at(p[0] + 1, p[1]), at(p[0], p[1] + 1), at(p[0] + 1, p[1] + 1)];
export const knotSquares = (k: Knot) => block2(k.at);

const HOME = Array.from({ length: SIZE }, (_, i) => i).filter((i) => drawn(i) === '.');

/** Landing on the island. The first time, everything starts here. */
export function arrive(s: GameState): IslandState {
  s.island ??= {
    here: true, day: 1, x: data.start.at[0], y: data.start.at[1], starters: { ...data.start.starters },
    live: [...HOME], safe: [...HOME], stones: [], ground: {}, effort: data.effort.perDay, wokeDay: 1, watered: [],
    patches: [], fruit: [], woken: [], seen: [], away: 0, crateDay: 1,
  };
  const isle = s.island;
  isle.here = true;
  isle.perNight = nightlyPay(s) ?? data.mainland.perNight;
  // Games from before the lessons already know their way around
  if (isle.day > 1 && !isle.seen.includes('goal')) isle.seen.push(...data.lessons.map((l) => l.id));
  // Mushrooms the lab taught you to grow come over in the boat, once for each day at home
  for (const id of STARTER_IDS) if (STARTERS[id].home && s.journal[id]?.bestGrade === 'A' && !isle.home?.includes(id)) {
    // The next knot was waiting for this one: you come back rested, and the Hush starts again from the bottom
    if (homeFirst(isle)?.id === id) [isle.wokeDay, isle.effort] = [isle.day, data.effort.perDay];
    (isle.home ??= []).push(id);
  }
  if (isle.home?.length && isle.broughtDay !== s.day) {
    for (const id of isle.home) isle.starters[id] = Math.max(isle.starters[id] ?? 0, data.bringOver);
    isle.broughtDay = s.day;
  }
  return isle;
}

export const count = (isle: IslandState, id: StarterId) => isle.starters[id] ?? 0;
export const rainOn = (day: number) => data.rain[(day - 1) % data.rain.length];
export const allAwake = (isle: IslandState) => isle.woken.length === KNOTS.length;

/** Can you stand here? Trees, rocks, sea, the root, and knots never; fallen logs only once they've been eaten. */
export function walkable(isle: IslandState, live: Set<number>, i: number): boolean {
  return live.has(i) || 'blh'.includes(ground(isle, i));
}

/** Squares that threads already hold: living ground, and anything a growing patch has claimed. */
function taken(isle: IslandState): Set<number> {
  return new Set([...isle.live, ...isle.patches.flatMap((p) => p.squares)]);
}

/** Everywhere this starter could be planted now: its own kind of ground, right beside living ground. */
export function plantSpots(isle: IslandState, id: StarterId): number[] {
  const live = new Set(isle.live), held = taken(isle);
  const out = new Set<number>();
  for (const l of live) for (const n of beside(l)) if (!held.has(n) && STARTERS[id].eats.includes(ground(isle, n))) out.add(n);
  return [...out];
}

/** One step of a patch: the squares its threads would move into next, with how far each is from the planted square. */
function nextRing(isle: IslandState, p: { id: string; squares: number[]; far: number[] }, held: Set<number>): Map<number, number> {
  const cfg = STARTERS[p.id as StarterId];
  const ring = new Map<number, number>();
  p.squares.forEach((sq, k) => {
    if (p.far[k] >= cfg.range) return;
    for (const n of beside(sq)) if (!held.has(n) && cfg.eats.includes(ground(isle, n))) ring.set(n, Math.min(ring.get(n) ?? Infinity, p.far[k] + 1));
  });
  return ring;
}

const starterBack = (id: StarterId, eaten: number) => Math.min(STARTERS[id].most, Math.floor(eaten / STARTERS[id].meal));

export interface Preview { tonight: number[]; later: number[]; nights: number; back: number }

/** What planting here would do, if nothing else gets in its way: shown before you decide. */
export function preview(isle: IslandState, id: StarterId, spot: number): Preview {
  const held = taken(isle).add(spot);
  const p = { id, squares: [spot], far: [0] };
  let tonight: number[] = [], n = 0;
  for (; n < 50; n++) {
    let grew = false;
    for (let step = 0; step < stepsOn(id, isle.day + n); step++) {
      const ring = nextRing(isle, p, held);
      for (const [sq, far] of ring) { p.squares.push(sq); p.far.push(far); held.add(sq); }
      grew ||= ring.size > 0;
    }
    if (n === 0) tonight = [...p.squares];
    if (!grew || !nextRing(isle, p, held).size) { if (grew || n === 0) n++; break; }
  }
  return { tonight, later: p.squares.filter((q) => !tonight.includes(q)), nights: n, back: starterBack(id, p.squares.length) };
}

const stepsOn = (id: string, day: number) => STARTERS[id as StarterId].steps + (rainOn(day) ? data.rainSteps : 0);

export function plant(isle: IslandState, id: StarterId, spot: number): boolean {
  if (count(isle, id) < 1 || isle.effort < data.effort.plant || !plantSpots(isle, id).includes(spot)) return false;
  isle.starters[id] = count(isle, id) - 1;
  isle.effort -= data.effort.plant;
  isle.patches.push({ id, squares: [spot], far: [0] });
  return true;
}

// ---------- New mushrooms ----------

export const findConfig = (f: IslandFind) => FINDS.find((c) => c.id === f.id)!;
/** The new mushrooms still to be grown: the one you're carrying, and any out in the ground. */
export const carried = (isle: IslandState) => isle.finds?.find((f) => f.at === undefined && !f.picked);
export const findAt = (isle: IslandState, i: number) => isle.finds?.find((f) => f.at === i && !f.picked);
export const ripe = (f: IslandFind) => f.stage >= f.need;
/** What it wants today: 'water', or the id of a starter to feed on. */
export const askOf = (f: IslandFind) => findConfig(f).asks[f.stage % findConfig(f).asks.length] as 'water' | StarterId;
/** Rain does the watering. */
export const looked = (isle: IslandState, f: IslandFind) => !!f.fed || (askOf(f) === 'water' && rainOn(isle.day));
/** The last knot only stirs once every new mushroom has been grown. */
export const findsLeft = (isle: IslandState) => FINDS.length - (isle.finds ?? []).filter((f) => f.picked).length;

/**
 * One new mushroom at a time (Andrew, 25 Dec): a knot that hides the next one won't wake until the last one you found
 * grows on your own farm. This is the mushroom it's waiting for. Only mushrooms the lab can teach you hold a knot back.
 */
export const homeFirst = (isle: IslandState) => ((isle.finds?.length ?? 0) < FINDS.length
  ? isle.finds?.find((f) => STARTERS[f.id as StarterId]?.home && !isle.home?.includes(f.id)) : undefined);

/** Where the new mushroom you're carrying would settle: living ground of the kind it likes. */
export function siteOk(isle: IslandState, i: number): boolean {
  const f = carried(isle);
  if (!f || !isle.live.includes(i) || findAt(isle, i) || isle.fruit.some((q) => q.at === i)) return false;
  const likes = findConfig(f).likes;
  return ground(isle, i) === likes || !Array.from({ length: SIZE }, (_, q) => q).some((q) => ground(isle, q) === likes);
}
/** New ground is rich and quick, but the Hush can reach it. Ground that's yours for good is safe and slower. */
export const needAt = (isle: IslandState, i: number) => (isle.safe.includes(i) ? data.finding.stagesSafe : data.finding.stages);

// ---------- Work by hand ----------

export type Job = 'stones' | 'water' | 'haul' | 'dig' | 'settle' | 'tend';

/** The effort a job takes. Looking after a new mushroom costs less when it wants feeding, but that uses up a starter. */
export function jobCost(isle: IslandState, job: Job, i: number): number {
  const f = job === 'tend' ? findAt(isle, i) : undefined;
  return f && askOf(f) !== 'water' ? data.effort.feed : data.effort[job];
}

/** What your hands can do for a square right now (before counting effort). */
export function jobsAt(isle: IslandState, i: number): Job[] {
  const live = isle.live.includes(i);
  const out: Job[] = [];
  const f = findAt(isle, i);
  if (f && !ripe(f) && !looked(isle, f)) out.push('tend');
  if (siteOk(isle, i)) out.push('settle');
  if (live && !isle.safe.includes(i) && !isle.stones.includes(i)) out.push('stones');
  const p = isle.patches.findIndex((q) => q.squares.includes(i));
  if (p >= 0 && !out.includes('settle') && !out.includes('tend') && !isle.watered.includes(isle.patches[p].squares[0])) out.push('water');
  const g = ground(isle, i);
  if (!live && p < 0 && beside(i).some((n) => isle.live.includes(n))) {
    if (g === 'o') out.push('haul');
    if (g === 'h') out.push('dig');
  }
  return out;
}

export function work(isle: IslandState, job: Job, i: number): boolean {
  const cost = jobCost(isle, job, i);
  if (isle.effort < cost || !jobsAt(isle, i).includes(job)) return false;
  if (job === 'tend') {
    const f = findAt(isle, i)!, ask = askOf(f);
    if (ask !== 'water') {
      if (!count(isle, ask)) return false;
      isle.starters[ask] = count(isle, ask) - 1;
    }
    f.fed = true;
  } else if (job === 'settle') {
    const f = carried(isle)!;
    f.need = needAt(isle, i);
    f.at = i;
  }
  isle.effort -= cost;
  if (job === 'tend' || job === 'settle') return true;
  if (job === 'stones') isle.stones.push(i);
  else if (job === 'water') isle.watered.push(isle.patches.find((q) => q.squares.includes(i))!.squares[0]);
  else isle.ground[i] = 'l'; // a hauled log or broken ground leaves loose litter, which wine caps love
  return true;
}

// ---------- The Hush ----------

/** Living ground joined to the mother root, or to a knot that's awake. */
function joined(isle: IslandState, live: Set<number>): Map<number, number> {
  const from = new Map<number, number>();
  const queue = isle.safe.filter((i) => live.has(i));
  for (const q of queue) from.set(q, 0);
  for (let k = 0; k < queue.length; k++) for (const n of beside(queue[k])) if (live.has(n) && !from.has(n)) { from.set(n, from.get(queue[k])! + 1); queue.push(n); }
  return from;
}

const countTouching = (k: Knot, reach: Map<number, number>) => new Set(knotSquares(k).flatMap(beside).filter((n) => reach.has(n))).size;

/** How many squares of joined-up living ground touch a knot. It wakes when there are enough of them (its 'sides' in island.json). */
export const touching = (isle: IslandState, k: Knot) => countTouching(k, joined(isle, new Set(isle.live)));

/** How many squares the Hush can take on a night: it swells night by night, ebbs, and starts over. Waking a knot starts it from the bottom. */
export function hushOn(isle: IslandState, day: number): number {
  // The first days are quiet, while you find your feet
  const from = isle.woken.length ? isle.wokeDay : 1 + data.hush.quietDays;
  return day < from ? 0 : data.hush.tide[(day - from) % data.hush.tide.length];
}

// ---------- Learning the island ----------

export const taught = (isle: IslandState, lesson: string) => isle.seen.includes(lesson);
/** The next thing to explain, one a day. Work by hand comes early if you've already been given a new mushroom to settle. */
export const lessonDue = (isle: IslandState) => data.lessons.find((l) => !taught(isle, l.id) && (isle.day >= l.day || (l.id === 'hands' && !!isle.finds?.length)));
/** The knot nearest your green ground that's still asleep: the one to go for next. */
export function nextKnot(isle: IslandState): Knot | undefined {
  const far = (k: Knot) => Math.min(...isle.live.map((i) => { const [x, y] = xy(i); return Math.abs(x - k.at[0]) + Math.abs(y - k.at[1]); }));
  return KNOTS.filter((k) => !isle.woken.includes(k.id)).sort((a, b) => far(a) - far(b))[0];
}
/** A good first square: the one whose patch gets closest to that knot. */
export function bestSpot(isle: IslandState, id: StarterId): number | undefined {
  const k = nextKnot(isle);
  if (!k) return undefined;
  const reach = (i: number) => { const pv = preview(isle, id, i); return Math.min(...[...pv.tonight, ...pv.later].map((q) => { const [x, y] = xy(q); return Math.abs(x - k.at[0]) + Math.abs(y - k.at[1]); })); };
  return plantSpots(isle, id).map((i) => ({ i, d: reach(i) })).sort((a, b) => a.d - b.d)[0]?.i;
}

/**
 * Exactly which squares the Hush takes tonight: living ground with grey on two or more sides, the thinnest and
 * furthest first. Never the ground you had when a knot last woke, and never a square ringed with stones.
 * The map shows these all day, so every loss can be seen coming and stopped.
 */
export function hushTonight(isle: IslandState): number[] {
  const live = new Set(isle.live), safe = new Set([...isle.safe, ...isle.stones, ...(isle.finds ?? []).filter((f) => f.at !== undefined && ripe(f)).map((f) => f.at!)]);
  const out: number[] = [];
  if (allAwake(isle)) return out;
  for (let n = hushOn(isle, isle.day); n > 0; n--) {
    const reach = joined(isle, live);
    let worst = -1, score = 0;
    for (const i of live) {
      if (safe.has(i)) continue;
      const sides = beside(i).filter((b) => !live.has(b) && DEAD.includes(ground(isle, b))).length;
      const far = reach.get(i);
      if (sides < data.hush.sides && far !== undefined) continue;
      const bad = (far === undefined ? 100000 : 0) + sides * 1000 + (far ?? 0);
      if (bad > score) { worst = i; score = bad; }
    }
    if (worst < 0) break;
    out.push(worst);
    live.delete(worst);
  }
  return out;
}

/** What happened overnight. 'waves' are the new squares in the order the threads reached them, for the night scene. */
export interface Night { waves: { id: StarterId; squares: number[] }[][]; grown: number; woken: Knot[]; boat?: Partial<Record<StarterId, number>>; rain: boolean; done: boolean; taken: number[]; lostFruit: number; found?: IslandFind; uprooted?: IslandFind; growing: { find: IslandFind; grew: boolean }[] }

/** The starters your farm can send: those whose feeders fill enough packs in your mainland racks. */
export const onOffer = (s: GameState): StarterId[] => kinds(s.island).filter((id) =>
  s.grows.filter((g) => g && g.stage !== 'spent' && g.stage !== 'lost' && (STARTERS[id].feeders ?? []).includes(g.speciesId)).length >= data.supplyBoat.packsToOffer);

/**
 * What the next supply boat brings. The load is always the same size; a bigger farm gives you more kinds to choose
 * from, never more starters (Andrew, 23 Dec). It follows the mix you asked for, evened out over what's on offer.
 */
export function supplies(s: GameState): Partial<Record<StarterId, number>> {
  const kinds = onOffer(s);
  if (!kinds.length) return {};
  const want = s.island?.load ?? {};
  const out = Object.fromEntries(kinds.map((id) => [id, want[id] ?? 0])) as Record<StarterId, number>;
  const total = () => kinds.reduce((n, id) => n + out[id], 0);
  const by = (id: StarterId) => out[id];
  while (total() < data.supplyBoat.load) out[kinds.reduce((a, b) => (by(b) < by(a) ? b : a))]++;
  while (total() > data.supplyBoat.load) out[kinds.reduce((a, b) => (by(b) > by(a) ? b : a))]--;
  return out;
}

/** One more of this kind in every load, and one fewer of whichever other kind has the most. */
export function askForMore(s: GameState, id: StarterId) {
  const now = supplies(s), others = onOffer(s).filter((k) => k !== id && now[k]);
  if (!others.length) return;
  const from = others.reduce((a, b) => (now[b]! > now[a]! ? b : a));
  s.island!.load = { ...now, [id]: (now[id] ?? 0) + 1, [from]: now[from]! - 1 };
}

/** How many mornings until the supply boat comes. */
export const boatIn = (isle: IslandState) => Math.max(1, isle.crateDay + data.supplyBoat.everyDays - isle.day);

/** "2 pearl oyster and 1 wine cap" */
export function starterList(list: Partial<Record<StarterId, number>>): string {
  const parts = STARTER_IDS.filter((id) => list[id]).map((id) => `${list[id]} ${STARTERS[id].name.toLowerCase()}`);
  return parts.length < 3 ? parts.join(' and ') : `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

export function rest(s: GameState): Night {
  const isle = s.island!;
  // First the Hush takes what it showed you it would. Dead ground turns to dry leaves, so it can be won back.
  const gone = hushTonight(isle);
  const lost = new Set(gone);
  isle.live = isle.live.filter((i) => !lost.has(i));
  for (const i of gone) isle.ground[i] = 'l';
  const lostFruit = isle.fruit.filter((f) => lost.has(f.at)).length;
  isle.fruit = isle.fruit.filter((f) => !lost.has(f.at));
  let uprooted: IslandFind | undefined;
  const growing: Night['growing'] = [];
  for (const f of isle.finds ?? []) {
    if (f.at === undefined || f.picked || ripe(f)) continue;
    if (lost.has(f.at)) {
      f.at = undefined; // back in your pack, one stage smaller
      f.stage = Math.max(0, f.stage - 1);
      uprooted = f;
    } else {
      const grew = looked(isle, f);
      if (grew) f.stage++;
      growing.push({ find: f, grew });
    }
    f.fed = false;
  }
  for (const p of isle.patches) {
    const keep = p.squares.map((q, k) => k).filter((k) => !lost.has(p.squares[k]));
    p.eaten = (p.eaten ?? 0) + p.squares.length - keep.length;
    [p.squares, p.far] = [keep.map((k) => p.squares[k]), keep.map((k) => p.far[k])];
  }
  isle.patches = isle.patches.filter((p) => p.squares.length);

  // Then the threads grow
  const live = new Set(isle.live), held = taken(isle);
  const before = live.size;
  const rain = rainOn(isle.day);
  const steps = (p: IslandPatch) => stepsOn(p.id, isle.day) + (p.squares.some((q) => isle.watered.includes(q)) ? data.effort.waterSteps : 0);
  const waves: Night['waves'] = [isle.patches.map((p) => ({ id: p.id as StarterId, squares: p.squares.filter((q) => !live.has(q)) }))];
  const most = Math.max(0, ...isle.patches.map(steps));
  for (let step = 0; step < most; step++) {
    const wave: Night['waves'][number] = [];
    for (const p of isle.patches) {
      if (step >= steps(p)) continue;
      const ring = nextRing(isle, p, held);
      for (const [sq, far] of ring) { p.squares.push(sq); p.far.push(far); held.add(sq); }
      if (ring.size) wave.push({ id: p.id as StarterId, squares: [...ring.keys()] });
    }
    if (wave.length) waves.push(wave);
  }
  for (const p of isle.patches) for (const q of p.squares) live.add(q);

  // Knots with enough living ground pressed against them wake, and the ground round them comes back at once
  const reach = joined(isle, live);
  const woken: Knot[] = [];
  let found: IslandFind | undefined;
  for (const k of KNOTS) {
    if (isle.woken.includes(k.id) || countTouching(k, reach) < k.sides) continue;
    if (homeFirst(isle) || (isle.woken.length === KNOTS.length - 1 && findsLeft(isle))) continue;
    woken.push(k);
    isle.woken.push(k.id);
    const next = FINDS[isle.finds?.length ?? 0];
    if (next) (isle.finds ??= []).push(found = { id: next.id, stage: 0, need: data.finding.stages });
    const r = data.waking.radius;
    for (let y = k.at[1] - r; y <= k.at[1] + 1 + r; y++) for (let x = k.at[0] - r; x <= k.at[0] + 1 + r; x++) {
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS && 'lh'.includes(ground(isle, at(x, y)))) { live.add(at(x, y)); held.add(at(x, y)); }
    }
    for (const id of kinds(isle)) isle.starters[id] = count(isle, id) + data.waking.starters;
  }

  // A patch with nowhere left to go puts up its mushroom, if it ate well enough
  isle.patches = isle.patches.filter((p: IslandPatch) => {
    if (nextRing(isle, p, held).size) return true;
    const n = starterBack(p.id as StarterId, p.squares.length + (p.eaten ?? 0));
    if (n) isle.fruit.push({ id: p.id, at: p.squares[0], n });
    return false;
  });

  isle.live = [...live];
  isle.day++;
  isle.effort = data.effort.perDay;
  isle.watered = [];
  if (woken.length) {
    // Everything joined up when a knot wakes is yours for good, and the Hush starts again from nothing
    isle.safe = [...joined(isle, live).keys()];
    isle.stones = [];
    isle.wokeDay = isle.day;
  }
  if (live.size > before || growing.some((g) => g.grew)) isle.away++; // only nights that grew something pay, so resting over and over earns nothing

  // The supply boat: starters from home, plus one of any kind you've none of (none carried, growing, or waiting to be picked)
  let boat: Night['boat'];
  if (isle.day - isle.crateDay >= data.supplyBoat.everyDays) {
    boat = supplies(s);
    for (const id of kinds(isle)) {
      // A long time without waking a knot: your workers send extra, so a bad run can always be turned round
      if (isle.day - isle.wokeDay >= data.supplyBoat.lateNights) boat[id] = Math.max(boat[id] ?? 0, data.supplyBoat.lateStarters);
      if (!boat[id] && !count(isle, id) && !isle.patches.some((p) => p.id === id) && !isle.fruit.some((f) => f.id === id)) boat[id] = 1;
      isle.starters[id] = count(isle, id) + (boat[id] ?? 0);
    }
    isle.crateDay = isle.day;
  }
  const done = woken.length > 0 && allAwake(isle);
  if (done) isle.nightsTaken = isle.day - 1;
  return { waves, grown: live.size - before, woken, boat, rain, done, taken: gone, lostFruit, found, uprooted, growing };
}

/** For test starts: back home from the island, with these knots awake (the ground between turned green) and these finds carried home. */
export function skipAhead(s: GameState, woken: string[], home: string[]) {
  const isle = arrive(s);
  for (const id of woken) {
    const k = KNOTS.find((q) => q.id === id)!;
    const from = new Map(isle.live.map((i) => [i, -1]));
    const goal = new Set(knotSquares(k).flatMap(beside)), queue = [...isle.live], live = new Set(isle.live);
    for (const i of queue) {
      if (goal.has(i)) { for (let q = i; q >= 0; q = from.get(q)!) for (const n of [q, ...beside(q)]) if (DEAD.includes(ground(isle, n))) live.add(n); break; }
      for (const n of beside(i)) if (!from.has(n) && DEAD.includes(ground(isle, n))) { from.set(n, i); queue.push(n); }
    }
    isle.live = [...live];
    isle.safe = [...live];
    isle.woken.push(id);
    for (const q of STARTER_IDS) if (!STARTERS[q].home) isle.starters[q] = count(isle, q) + data.waking.starters;
  }
  isle.finds = home.map((id) => ({ id, stage: data.finding.stages, need: data.finding.stages, picked: true, home: true }));
  Object.assign(isle, { here: false, day: 9, wokeDay: 9, crateDay: 8, seen: ['arrive', ...data.lessons.map((l) => l.id)] });
}

/** How well you did: the best badge whose nights you kept within. */
export const medal = (n: number) => data.medals.find((m) => n <= m.nights) ?? data.medals[data.medals.length - 1];

/** Walking onto a mushroom picks it and gives you its starters. */
export function pick(isle: IslandState, spot: number): { id: StarterId; n: number } | undefined {
  const f = isle.fruit.find((q) => q.at === spot);
  if (!f) return undefined;
  isle.fruit = isle.fruit.filter((q) => q !== f);
  isle.starters[f.id] = count(isle, f.id as StarterId) + f.n;
  return { id: f.id as StarterId, n: f.n };
}

/** Walking onto a new mushroom that's fully grown puts it in your pack. */
export function lift(isle: IslandState, spot: number): FindConfig | undefined {
  const f = findAt(isle, spot);
  if (!f || !ripe(f)) return undefined;
  f.picked = true;
  return findConfig(f);
}

/** "pink oyster and king oyster": what you'd carry home now. */
export const packed = (isle: IslandState) => (isle.finds ?? []).filter((f) => f.picked && !f.home).map((f) => findConfig(f).name.toLowerCase()).join(' and ');

/** What the mainland has put aside for you this trip. */
export const payWaiting = (isle: IslandState) => Math.min(isle.away, data.mainland.maxNights) * (isle.perNight ?? data.mainland.perNight);

/** Rowing home: you're paid for the nights away, and the mainland carries on from where you left it. */
export function sailHome(s: GameState): string {
  const isle = s.island!;
  const pay = payWaiting(isle);
  s.money += pay;
  isle.away = 0;
  isle.here = false;
  const carry = packed(isle);
  for (const f of isle.finds ?? []) if (f.picked) f.home = true;
  [isle.x, isle.y] = data.start.at;
  return `${pay ? W('home', { pay }) : W('homeNone')}${carry ? ` ${W('homeFind', { list: carry })}` : ''}`;
}

/** Roughly which way something is from you, in words. */
export function wayTo(from: [number, number], to: number[]): string {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const ns = dy < 0 ? 'north' : 'south', ew = dx < 0 ? 'west' : 'east';
  if (Math.abs(dx) > 2 * Math.abs(dy)) return ew;
  if (Math.abs(dy) > 2 * Math.abs(dx)) return ns;
  return `${ns}${ew}`;
}
