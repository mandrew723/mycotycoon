// Pictures for the deep chamber puzzles: Doug's wet floor, crates, gears, and fortune pictures are painted art;
// the back scratcher, turn arrows, and Mother Mossy's marks are drawn by code. No rules here (see src/game/puzzleRules.ts).
import Phaser from 'phaser';
import { artFor } from '../game/catalog';
import type { Fortune } from '../game/puzzleRules';
import { C } from '../ui/theme';

type G = Phaser.GameObjects.Graphics;
const INK = 0x3a2416;

/** The painted pieces (art requests #127 to #130): [file, frame width, frame height]. */
export const PUZZLE_SHEETS: [string, number, number][] = [['puzzle-doug', 30, 30], ['puzzle-gears', 36, 36], ['puzzle-boat', 336, 90], ['puzzle-crate', 40, 40], ['puzzle-fortunes', 32, 32]];

type Pic = Phaser.GameObjects.Image;
const piece = (h: Phaser.Scene, x: number, y: number, sheet: string, frame: number, size: number): Pic =>
  h.add.image(x, y, sheet, frame).setDisplaySize(size, size);

/** One square of Doug's floor: wet stone, darker on every other square, with a rock if one stands in the way. */
export function drawFloor(h: Phaser.Scene, x: number, y: number, size: number, rock: boolean, dark: boolean): Pic[] {
  const floor = piece(h, x, y, 'puzzle-doug', dark ? 1 : 0, size);
  return rock ? [floor, piece(h, x, y, 'puzzle-doug', 2, size)] : [floor];
}
/** A stout wooden peg. */
export function drawPeg(h: Phaser.Scene, x: number, y: number, size: number): Pic {
  return piece(h, x, y, 'puzzle-doug', 3, size);
}
/** Doug's jar, lying open and waiting. */
export function drawJar(h: Phaser.Scene, x: number, y: number, size: number): Pic {
  return piece(h, x, y, 'puzzle-doug', 4, size);
}

/** A crate standing on (x, y), with its letter. */
export function drawCrate(h: Phaser.Scene, x: number, y: number, size: number, letter: string): Phaser.GameObjects.Container {
  const t = h.add.text(0, -size / 2, letter, { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#fff6e2', stroke: '#3a2416', strokeThickness: 5 }).setOrigin(0.5);
  return h.add.container(x, y, [piece(h, 0, -size / 2, 'puzzle-crate', 0, size), t]);
}

/** Frames in puzzle-gears.png. */
export const GEAR = { wood: 0, mill: 1, green: 2, red: 3, peg: 4, rock: 5, fan: 6 };
export function drawGear(h: Phaser.Scene, x: number, y: number, frame: number): Pic {
  return piece(h, x, y, 'puzzle-gears', frame, 72);
}
export function drawFan(h: Phaser.Scene, x: number, y: number): Pic {
  return drawGear(h, x, y, GEAR.fan).setDisplaySize(56, 56); // small enough that the gear under it still shows
}
/** A little wooden hand on a stick. */
export function drawScratcher(h: Phaser.Scene, x: number, y: number): G {
  const g = h.add.graphics({ x, y });
  g.fillStyle(0xf0d8a8, 1).fillRect(-2.5, -6, 5, 28).fillEllipse(0, -8, 18, 13);
  g.lineStyle(4, 0xf0d8a8, 1);
  for (const k of [-7, -2, 3, 8]) g.lineBetween(k - 0.5, -10, k, -21);
  return g;
}
/** A curved arrow around a gear: 1 clockwise, -1 the other way. */
export function drawTurnArrow(h: Phaser.Scene, x: number, y: number, dir: number, col: number): G {
  const g = h.add.graphics({ x, y }), r = 25;
  const from = dir > 0 ? -2.7 : -0.44, to = dir > 0 ? -0.75 : -2.39;
  for (const [c, w] of [[INK, 9], [col, 5]] as const) {
    g.lineStyle(w, c, 1).beginPath().arc(0, 0, r, from, to, dir < 0).strokePath();
    const a = to, tx = Math.cos(a) * r, ty = Math.sin(a) * r, k = w === 9 ? 15 : 11; // the head points along the turn
    const dx = -Math.sin(a) * dir, dy = Math.cos(a) * dir, nx = Math.cos(a), ny = Math.sin(a);
    g.fillStyle(c, 1).fillTriangle(tx + dx * k, ty + dy * k, tx + nx * k * 0.8, ty + ny * k * 0.8, tx - nx * k * 0.8, ty - ny * k * 0.8);
  }
  return g;
}

// ---------- Mother Mossy's marks ----------

// Each is a few strokes in a box from -1 to 1 (y goes down). None looks like itself, or like another, upside down.
const MARKS: { lines: number[][][]; dots?: number[][] }[] = [
  { lines: [[[-0.8, 0.4], [0, -0.9], [0.8, 0.4], [-0.8, 0.4]]], dots: [[0, 0.85]] },
  { lines: [[[0, 1], [0, 0], [-0.8, -0.9]], [[0, 0], [0.8, -0.9]], [[-0.5, 1], [0.5, 1]]] },
  { lines: [[[-0.9, 0], [-0.65, -0.6], [0, -0.9], [0.65, -0.6], [0.9, 0], [-0.9, 0]], [[0, 0], [0, 1]]] },
  { lines: [[[0.75, -0.95], [0.75, 0.9], [-0.75, 0.9], [-0.75, 0.1]]], dots: [[-0.2, -0.55]] },
  { lines: [[[-0.9, -0.8], [0.9, -0.8]], [[-0.9, -0.3], [0.9, -0.3]], [[-0.4, -0.3], [-0.4, 1]]] },
  { lines: [[[0, -0.95], [0.45, -0.55], [0, -0.15], [-0.45, -0.55], [0, -0.95]], [[0, -0.15], [0, 1]], [[-0.7, 0.35], [0.7, 0.35]]] },
  { lines: [[[-0.9, -0.8], [-0.45, 0.3], [0, -0.6], [0.45, 0.3], [0.9, -0.8]], [[-0.9, 0.9], [0.9, 0.9]]] },
  { lines: [[[-0.7, 0.95], [-0.7, -0.1], [0, -0.95], [0.7, -0.1], [0.7, 0.95], [-0.7, 0.95]]] },
  { lines: [[[-0.9, 0], [-0.55, 0.7], [0, 0.95], [0.55, 0.7], [0.9, 0]]], dots: [[-0.5, -0.5], [0.5, -0.5], [0, 0.15]] },
  { lines: [[[-0.75, -0.95], [0.75, 0.35]], [[0.75, -0.95], [-0.75, 0.35]], [[-0.8, 0.9], [0.8, 0.9]]] },
];
export function drawMark(h: Phaser.Scene, x: number, y: number, shape: number, down: boolean, size: number, col: number): G {
  const g = h.add.graphics({ x, y }), k = size / 2 - 3, f = down ? -1 : 1, m = MARKS[shape];
  g.lineStyle(size > 36 ? 5 : 4, col, 1).fillStyle(col, 1);
  for (const l of m.lines) for (let i = 1; i < l.length; i++) {
    g.lineBetween(l[i - 1][0] * k, l[i - 1][1] * k * f, l[i][0] * k, l[i][1] * k * f);
    for (const p of [l[i - 1], l[i]]) g.fillCircle(p[0] * k, p[1] * k * f, size > 36 ? 2.5 : 2);
  }
  for (const d of m.dots ?? []) g.fillCircle(d[0] * k, d[1] * k * f, size > 36 ? 4.5 : 3.5);
  return g;
}

/** Small pictures by name: when0 day, when1 night, who0 pig, who1 miner, who2 crow, luck0 finds, luck1 loses, what0 lamp, what1 coin, what2 cap. */
export function picture(h: Phaser.Scene, x: number, y: number, name: string, size: number): Pic {
  if (name === 'who0') return h.add.image(x, y, 'map-pig', 4).setScale((size / 24) * 1.35);
  if (name === 'what2') return h.add.image(x, y, artFor('cremini')!).setScale((size / 48) * 1.25);
  const frames = ['when0', 'when1', 'who1', 'who2', 'luck0', 'luck1', 'what0', 'what1']; // puzzle-fortunes.png, in order
  return piece(h, x, y, 'puzzle-fortunes', frames.indexOf(name), size);
}

/** What came true: day or night, who it was, and the thing they found (shining) or lost (down a hole). */
export function drawCarving(h: Phaser.Scene, x: number, y: number, w: number, tall: number, f: Fortune): Phaser.GameObjects.Container {
  const g = h.add.graphics(), l = -w / 2, t = -tall / 2, ground = tall / 2 - 24;
  g.fillStyle(f.night ? 0x24345c : 0xa9dbe6, 1).fillRect(l, t, w, tall).fillStyle(f.night ? 0x2f4a3c : 0x86b25a, 1).fillRect(l, ground, w, 24);
  if (f.night) { g.fillStyle(0xffffff, 1); for (const [a, b] of [[20, 14], [64, 24], [104, 10], [136, 30], [40, 38]]) g.fillRect(l + a, t + b, 3, 3); }
  const c = h.add.container(x, y, [g, picture(h, w / 2 - 22, t + 20, f.night ? 'when1' : 'when0', 28)]);
  const thingX = 34;
  if (f.lost) {
    g.fillStyle(0x120c0a, 1).fillEllipse(thingX, ground + 11, 62, 20);
    c.add(picture(h, thingX, ground - 6, `what${f.what}`, 32));
    g.lineStyle(3, f.night ? 0xffffff : INK, 0.9);
    for (const k of [-22, 22]) g.lineBetween(thingX + k, ground - 30, thingX + k, ground - 14);
  } else {
    c.add(picture(h, thingX, ground - 6, `what${f.what}`, 36));
    g.lineStyle(3, 0xffd23c, 1);
    for (const [a, b] of [[-28, -8], [-20, -26], [0, -34], [20, -26], [28, -8]]) g.lineBetween(thingX + a * 0.8, ground - 6 + b * 0.8, thingX + a * 1.1, ground - 6 + b * 1.1);
  }
  c.add(picture(h, -44, ground - 10, `who${f.who}`, 42));
  return c.add(h.add.rectangle(0, 0, w, tall).setStrokeStyle(2, INK));
}
