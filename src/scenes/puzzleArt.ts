// Little drawings for the deep chamber puzzles: things on Doug's doorstep, crates, gears, and Mother Mossy's marks.
// All flat stand-ins drawn by code; nothing about the rules here (those are in src/game/puzzleRules.ts).
import Phaser from 'phaser';
import { artFor } from '../game/catalog';
import { kindOf, wet, type Fortune } from '../game/puzzleRules';

type G = Phaser.GameObjects.Graphics;
const INK = 0x3a2416;

/** A log, a stone, or a fern (0 to 2), or a wet one (3 to 5): bluish, with drops and a puddle. */
export function drawThing(h: Phaser.Scene, x: number, y: number, t: number, size: number): G {
  const g = h.add.graphics({ x, y }).setScale(size / 64), w = wet(t);
  if (w) g.fillStyle(0x4c9fd0, 0.95).fillEllipse(0, 24, 62, 15);
  if (kindOf(t) === 0) {
    g.fillStyle(INK, 1).fillRoundedRect(-29, -14, 58, 34, 11).fillStyle(w ? 0x5a4a4a : 0x8a5e3a, 1).fillRoundedRect(-26, -11, 52, 28, 9);
    g.fillStyle(INK, 0.35).fillRect(-18, -4, 20, 3).fillRect(-10, 6, 18, 3);
    g.fillStyle(0xe0bf8c, 1).fillEllipse(20, 3, 15, 26).lineStyle(2, 0xa07a4a, 1).strokeEllipse(20, 3, 7, 14);
  } else if (kindOf(t) === 1) {
    g.fillStyle(INK, 1).fillEllipse(0, 5, 58, 38).fillStyle(w ? 0x66788a : 0x9a9a94, 1).fillEllipse(0, 5, 52, 32);
    g.fillStyle(0xffffff, 0.35).fillEllipse(-10, -3, 20, 9);
  } else {
    g.lineStyle(5, INK, 1).lineBetween(0, 24, 0, -24).lineStyle(9, INK, 1);
    const leaf = (col: number, wide: number) => { g.lineStyle(wide, col, 1); for (let i = 0; i < 4; i++) { const yy = 16 - i * 11, out = 25 - i * 5; g.lineBetween(0, yy, -out, yy - 10).lineBetween(0, yy, out, yy - 10); } };
    leaf(INK, 9);
    leaf(w ? 0x3f8a7a : 0x6fae4c, 5);
    g.lineStyle(3, w ? 0x3f8a7a : 0x6fae4c, 1).lineBetween(0, 23, 0, -23);
  }
  if (w) for (const [dx, dy] of [[-21, -21], [3, -26], [23, -17]]) drop(g, dx, dy);
  return g;
}
function drop(g: G, x: number, y: number) {
  g.fillStyle(0x1f5f8a, 1).fillCircle(x, y + 2, 6.5).fillTriangle(x - 6, y, x + 6, y, x, y - 11);
  g.fillStyle(0x8fd4ff, 1).fillCircle(x, y + 2, 4.5).fillTriangle(x - 4, y, x + 4, y, x, y - 7);
}

/** A crate standing on (x, y), with its letter. */
export function drawCrate(h: Phaser.Scene, x: number, y: number, size: number, letter: string): Phaser.GameObjects.Container {
  const g = h.add.graphics(), s = size;
  g.fillStyle(INK, 1).fillRect(-s / 2, -s, s, s).fillStyle(0xc08a50, 1).fillRect(-s / 2 + 3, -s + 3, s - 6, s - 6);
  g.lineStyle(4, 0x8a5e34, 1).lineBetween(-s / 2 + 5, -s + 5, s / 2 - 5, -5).lineBetween(s / 2 - 5, -s + 5, -s / 2 + 5, -5).strokeRect(-s / 2 + 5, -s + 5, s - 10, s - 10);
  const t = h.add.text(0, -s / 2, letter, { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#fff6e2', stroke: '#3a2416', strokeThickness: 5 }).setOrigin(0.5);
  return h.add.container(x, y, [g, t]);
}

export function drawGear(h: Phaser.Scene, x: number, y: number, col: number): G {
  const g = h.add.graphics({ x, y }), teeth = 10, pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i < teeth; i++) for (const [k, r] of [[-0.3, 27], [-0.16, 35], [0.16, 35], [0.3, 27]]) {
    const a = ((i + k) / teeth) * Math.PI * 2;
    pts.push(new Phaser.Geom.Point(Math.cos(a) * r, Math.sin(a) * r));
  }
  const dark = Phaser.Display.Color.IntegerToColor(col).darken(35).color;
  g.fillStyle(col, 1).fillPoints(pts, true).lineStyle(2, dark, 1).strokePoints(pts, true, true);
  g.lineStyle(3, dark, 1).strokeCircle(0, 0, 18);
  for (let i = 0; i < 4; i++) g.fillStyle(dark, 1).fillCircle(Math.cos(i * 1.571 + 0.4) * 12, Math.sin(i * 1.571 + 0.4) * 12, 3.5);
  g.fillStyle(0xf3e2b8, 1).fillCircle(0, -23, 3).fillStyle(INK, 1).fillCircle(0, 0, 4);
  return g;
}
export function drawFan(h: Phaser.Scene, x: number, y: number): G {
  const g = h.add.graphics({ x, y });
  for (let i = 0; i < 3; i++) { const a = i * 2.094; g.fillStyle(0xe8f2f2, 1).fillTriangle(0, 0, Math.cos(a) * 22, Math.sin(a) * 22, Math.cos(a + 0.75) * 19, Math.sin(a + 0.75) * 19); }
  return g.fillStyle(INK, 1).fillCircle(0, 0, 5);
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
export function picture(h: Phaser.Scene, x: number, y: number, name: string, size: number): Phaser.GameObjects.GameObject {
  if (name === 'who0' && h.textures.exists('map-pig')) return h.add.image(x, y, 'map-pig', 4).setScale((size / 24) * 1.35);
  if (name === 'what2' && h.textures.exists(artFor('cremini')!)) return h.add.image(x, y, artFor('cremini')!).setScale((size / 48) * 1.25);
  const g = h.add.graphics({ x, y }).setScale(size / 32);
  if (name === 'when0') {
    g.lineStyle(3, 0xd8902c, 1);
    for (let i = 0; i < 8; i++) g.lineBetween(Math.cos(i * 0.785) * 11, Math.sin(i * 0.785) * 11, Math.cos(i * 0.785) * 15, Math.sin(i * 0.785) * 15);
    g.fillStyle(0xf6c23c, 1).fillCircle(0, 0, 9);
  } else if (name === 'when1') {
    g.fillStyle(0x24345c, 1).fillCircle(0, 0, 15).fillStyle(0xf6ecc0, 1).fillCircle(0, 0, 10).fillStyle(0x24345c, 1).fillCircle(5, -3, 9);
  } else if (name === 'who1') {
    g.fillStyle(INK, 1).fillRoundedRect(-10, -2, 20, 18, 4).fillStyle(0x4c6a9a, 1).fillRoundedRect(-8, 1, 16, 14, 3);
    g.fillStyle(INK, 1).fillCircle(0, -7, 9).fillStyle(0xe8b88a, 1).fillCircle(0, -6, 7).fillStyle(0xd8a02c, 1).fillRect(-9, -13, 18, 5).fillEllipse(0, -13, 14, 9).fillStyle(0xfff6c0, 1).fillCircle(0, -13, 3.5);
    g.fillStyle(INK, 1).fillCircle(3, -5, 1.5);
  } else if (name === 'who2') {
    g.fillStyle(0x23232e, 1).fillEllipse(-1, 3, 24, 16).fillCircle(9, -6, 7).fillTriangle(-10, 2, -17, 12, -5, 9).fillStyle(0xe0a030, 1).fillTriangle(15, -8, 15, -3, 22, -4);
    g.fillStyle(0xffffff, 1).fillCircle(11, -7, 2).lineStyle(2, 0xe0a030, 1).lineBetween(-2, 10, -2, 15).lineBetween(4, 10, 4, 15);
  } else if (name === 'luck0') {
    g.fillStyle(0xf6c23c, 1).lineStyle(2, 0x8a5a10, 1);
    for (const [dx, dy, r] of [[-7, 3, 8], [8, -6, 6], [8, 8, 4]]) { const p = [[0, -r], [r * 0.3, -r * 0.3], [r, 0], [r * 0.3, r * 0.3], [0, r], [-r * 0.3, r * 0.3], [-r, 0], [-r * 0.3, -r * 0.3]].map(([a, b]) => new Phaser.Geom.Point(dx + a, dy + b)); g.fillPoints(p, true).strokePoints(p, true, true); }
  } else if (name === 'luck1') {
    g.fillStyle(0x1a1210, 1).fillEllipse(0, 9, 30, 11).lineStyle(4, 0x9a3020, 1).lineBetween(0, -14, 0, 3).fillStyle(0x9a3020, 1).fillTriangle(-7, 0, 7, 0, 0, 9);
  } else if (name === 'what0') {
    g.lineStyle(3, INK, 1).beginPath().arc(0, -8, 7, Math.PI, 0).strokePath();
    g.fillStyle(INK, 1).fillRect(-9, -8, 18, 4).fillRect(-10, 11, 20, 4).fillStyle(0xffe27a, 1).fillRect(-7, -4, 14, 15).fillStyle(0xf08a2c, 1).fillTriangle(-3, 9, 3, 9, 0, -1).lineStyle(2, INK, 1).strokeRect(-7, -4, 14, 15);
  } else {
    g.fillStyle(INK, 1).fillCircle(0, 0, 13).fillStyle(0xf2bc3c, 1).fillCircle(0, 0, 11).lineStyle(2, 0xb07818, 1).strokeCircle(0, 0, 7).fillStyle(0xb07818, 1).fillRect(-1.5, -4, 3, 8);
  }
  return g;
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
