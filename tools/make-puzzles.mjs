// Makes the boards for four of the deep chamber puzzles (Slippery Doug, Level the Boat, The Grumpy Gearbox, and Chain Pop) and
// checks every one: it can be solved, it has few answers, and the obvious first idea is a trap.
//   node tools/make-puzzles.mjs            makes new boards into src/data/puzzleBoards.json
//   ONLY=slides node tools/make-puzzles.mjs   makes one list again (slides, boats, gears, or rooms) and keeps the others
//   node tools/make-puzzles.mjs --check    checks the boards that are there (and Mossy's walls). Needs Node 22.18 or newer
import { readFileSync, writeFileSync } from 'node:fs';
import * as R from '../src/game/puzzleRules.ts';

const OUT = new URL('../src/data/puzzleBoards.json', import.meta.url);
const r = R.rng(Number(process.env.SEED ?? 1224));
const pct = (x) => `${(100 * x).toFixed(2)}%`;

// ---------- Doug's floors ----------
function slideInfo(g) {
  const ways = R.pegWays(g.rows, g.pegs), good = ways.filter((w) => R.slideRoute(g.rows, w)), jar = R.findSpot(g.rows, 'J');
  const slides = good.map((w) => R.slideRoute(g.rows, w).length);
  // The obvious first idea: a peg right beside the jar. It should fail at least once.
  const beside = R.pegWays(g.rows, 1).filter(([x]) => R.DIRS.some(([dy, dx]) => x === jar + dy * 100 + dx));
  return { good, fewest: Math.min(...slides), share: good.length / ways.length, trap: beside.some((w) => !R.slideRoute(g.rows, w)), fewer: g.pegs > 0 && !!R.slideAnswers({ ...g, pegs: g.pegs - 1 }).length };
}
function makeSlide(rows, cols, rocks, pegs, from, to, most, least = 2) {
  for (;;) {
    const cells = R.shuffle(r, Array.from({ length: rows * cols }, (_, i) => (i === 0 ? 'D' : i === 1 ? 'J' : i < rocks + 2 ? '#' : '.')));
    const g = { rows: Array.from({ length: rows }, (_, y) => cells.slice(y * cols, y * cols + cols).join('')), pegs };
    if (pegs && R.slideRoute(g.rows, [])) continue;
    if (!pegs) { const way = R.slideRoute(g.rows, []); if (way && way.length >= from && way.length <= to) return { ...g, answer: [] }; continue; }
    const i = slideInfo(g);
    if (i.good.length < least || i.fewer || !i.trap || i.share > most || i.fewest < from || i.fewest > to) continue;
    return { ...g, answer: i.good.find((w) => R.slideRoute(g.rows, w).length === i.fewest) };
  }
}

// ---------- The boat ----------
// Two to five answers out of 120, and in most of them the heaviest crate isn't at the far end.
function boatInfo(b) {
  const a = R.boatAnswers(b), far = b.crates.indexOf(Math.max(...b.crates));
  return { answers: a.length, trap: a.filter((o) => o[4] === far).length * 2 < a.length };
}
function makeBoat() {
  for (;;) {
    const b = { captain: 2 + Math.floor(r() * 2), crates: R.shuffle(r, [1, 2, 3, 4, 5]).slice(0, 4) };
    const i = boatInfo(b);
    if (i.answers >= 2 && i.answers <= 5 && i.trap) return b;
  }
}

// ---------- The gears ----------
function gearInfo(g, most = g.gears) {
  const goals = ['F', 'S'].map((ch) => R.findPeg(g.rows, ch)).filter((x) => x >= 0);
  // Grows outward from the wheel, one gear at a time, and stops at the first size that works
  let layer = new Map([['', []]]), wrongWay = 0, shortWrong = 99;
  for (let n = 0; n <= most; n++) {
    let right = 0, one;
    const next = new Map();
    for (const placed of layer.values()) {
      const t = R.turn(g, placed);
      if (t.jam) continue;
      if (goals.every((x) => t.dirs.has(x))) {
        if (R.gearsRight(g, placed)) { right++; one = placed; } else { wrongWay++; shortWrong = Math.min(shortWrong, n); }
      }
      for (const id of t.dirs.keys()) for (const p of R.pegNeighbours(g.rows, id)) {
        if (R.pegAt(g.rows, p) !== '.' || placed.includes(p)) continue;
        const more = [...placed, p].sort((x, y) => x - y), key = more.join();
        if (!next.has(key)) next.set(key, more);
      }
    }
    if (right) return { right, one, wrongWay, fewest: n, shortWrong };
    if (next.size > 40000) break;
    layer = next;
  }
  return { right: 0, wrongWay, fewest: 99, shortWrong };
}
function makeGears(rows, cols, rocks, from, to, two) {
  for (;;) {
    const cells = Array.from({ length: rows }, () => Array(cols).fill('.'));
    const put = (y, x, ch) => { cells[y][x] = ch; };
    put(Math.floor(r() * rows), 0, 'W');
    const ys = R.shuffle(r, Array.from({ length: rows }, (_, i) => i));
    put(ys[0], cols - 1, 'F');
    if (two) { if (Math.abs(ys[1] - ys[0]) < 2) continue; put(ys[1], cols - 1 - Math.floor(r() * 3), 'S'); }
    for (let i = 0; i < rocks; i++) { const y = Math.floor(r() * rows), x = Math.floor(r() * cols); if (cells[y][x] === '.') put(y, x, '#'); }
    const g = { rows: cells.map((x) => x.join('')), gears: 0, fan: r() < 0.5 ? 1 : -1 };
    if (two) g.scratcher = r() < 0.5 ? 1 : -1;
    const i = gearInfo(g, to);
    // Few answers, all needing every gear; and a shorter layout that turns something the wrong way
    if (i.right >= 1 && i.right <= 4 && i.fewest >= from && i.shortWrong < i.fewest) return { ...g, gears: i.fewest, answer: i.one };
  }
}

// ---------- The puffballs ----------
function popInfo(b) {
  const answers = R.popAnswers(b.room, b.pops);
  const cells = (room) => room.flatMap((row, y) => row.flatMap((n, x) => (n ? [[y, x]] : [])));
  // Does the order matter? Count answers whose same pops in another order don't clear the room
  const keys = new Set(answers.map((a) => a.join('|')));
  const ordered = answers.filter((a) => R.orders(b.pops).some((o) => !keys.has(o.map((i) => a[i]).join('|')))).length;
  const total = (room, n) => (!R.leftIn(room) ? 1 : !n ? 1 : cells(room).reduce((t, [y, x]) => t + total(R.pop(room, y, x).room, n - 1), 0));
  // Greedy: always the biggest chain you can see
  let rooms = [b.room];
  for (let i = 0; i < b.pops; i++) {
    rooms = rooms.flatMap((room) => {
      const after = cells(room).map(([y, x]) => R.pop(room, y, x).room), least = Math.min(...after.map(R.leftIn));
      return after.filter((x) => R.leftIn(x) === least);
    });
  }
  return { answers: answers.length, ordered, share: answers.length / total(b.room, b.pops), greedy: rooms.some((x) => !R.leftIn(x)), fewer: R.popAnswers(b.room, b.pops - 1).length > 0 };
}
function makeRoom(rows, cols, pops, most, greedyOk) {
  for (;;) {
    const room = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (r() < 0.1 ? 0 : 1 + Math.floor(r() * 3))));
    if (R.popAnswers(room, pops - 1).length) continue; // too easy
    const b = { room, pops }, i = popInfo(b);
    if (i.answers && i.ordered * 2 >= i.answers && !i.fewer && i.share <= most && (greedyOk || !i.greedy)) return b;
  }
}

const old = JSON.parse(readFileSync(OUT, 'utf8')), only = process.env.ONLY;
const list = (name, n, f) => {
  if (only && only !== name) return old[name];
  const t = Date.now(), out = Array.from({ length: n }, f); console.log(`made ${n} in ${((Date.now() - t) / 1000).toFixed(1)}s`); return out;
};
if (!process.argv.includes('--check')) {
  const data = {
    _readme: 'Boards for four of the deep chamber puzzles, made and checked by tools/make-puzzles.mjs (don\'t edit by hand; run it again instead). Each game uses one from each list. slides: three floors in a row for Doug (. wet floor, # rock, D Doug, J his jar), how many pegs you get, and one answer (row x 100 + place in the row). boats: weights of the Captain and four crates. gears: two boards in a row (. a peg, # rock, W wheel, F fan, S back scratcher; 1 is clockwise, -1 the other way; answer is one that works, as row x 100 + place in the row). rooms: three rooms in a row of puffball sizes (0 is empty floor), and how many pops clear each.',
    slides: list('slides', 8, () => [makeSlide(5, 6, 5, 0, 4, 5), makeSlide(5, 7, 5, 1, 3, 5, 0.12), makeSlide(6, 8, 7, 2, 4, 5, 0.03, 6)]),
    boats: list('boats', 8, makeBoat),
    gears: list('gears', 6, () => [makeGears(4, 6, 5, 5, 5, false), makeGears(5, 7, 9, 6, 7, true)]),
    rooms: list('rooms', 6, () => [makeRoom(3, 3, 2, 0.08, true), makeRoom(3, 4, 3, 0.03, false), makeRoom(4, 5, 3, 0.02, false)]),
  };
  const text = JSON.stringify(data, null, 1).replace(/\[\s+([-\d,\s]+?)\s+\]/g, (_, x) => `[${x.replace(/\s+/g, ' ')}]`);
  writeFileSync(OUT, text + '\n');
}

const d = JSON.parse(readFileSync(OUT, 'utf8'));
let bad = 0;
const need = (ok, what) => { if (!ok) { bad++; console.log('PROBLEM:', what); } };
for (const [n, set] of d.slides.entries()) for (const g of set) {
  const i = slideInfo(g);
  need(R.slideRoute(g.rows, g.answer) && g.answer.length === g.pegs && !i.fewer && (!g.pegs || i.trap), 'slides');
  console.log(`floor ${n + 1} (${g.rows[0].length}x${g.rows.length}, ${g.pegs} pegs): ${g.pegs ? `${i.good.length} answers, ${pct(i.share)} of places work, ` : ''}${i.fewest} slides`);
}
for (const b of d.boats) { const i = boatInfo(b); need(i.answers > 0 && i.trap, 'boat'); console.log(`boat ${b.captain} | ${b.crates}: ${i.answers} of 120 loads are level`); }
for (const [n, set] of d.gears.entries()) for (const g of set) { const i = gearInfo(g); need(i.right > 0 && R.gearsRight(g, g.answer), 'gears'); console.log(`gears ${n + 1}: ${g.gears} gears, ${i.right} answers, ${i.wrongWay} layouts that turn something the wrong way`); }
for (const [n, set] of d.rooms.entries()) for (const b of set) { const i = popInfo(b); need(i.answers > 0 && !i.fewer, 'room'); console.log(`room ${n + 1} (${b.room.length}x${b.room[0].length}, ${b.pops} pops): ${i.answers} answers (order matters in ${i.ordered}), random pops clear it ${pct(i.share)}, always taking the biggest chain ${i.greedy ? 'works' : 'fails'}`); }
for (let i = 0; i < 2000; i++) {
  const w = R.makeWalls(r, 10);
  const sig = [0, 1, 2].flatMap((k) => [w.walls.map((x) => +(x.f.who === k)).join(''), w.walls.map((x) => +(x.f.what === k)).join('')]);
  need(new Set(sig).size === 6, 'walls: two marks always appear together');
  const a = R.newFortune(r, w, true);
  need(!w.walls.some((x) => x.f.who === a.f.who && x.f.what === a.f.what), 'walls: the new fortune was already there');
  need(w.walls.some((x) => x.f[w.flips]) && w.walls.some((x) => !x.f[w.flips]), 'walls: no pair to compare');
}
console.log(bad ? `${bad} problems` : 'All good.');
process.exit(bad ? 1 : 0);
