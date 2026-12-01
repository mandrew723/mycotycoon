// Draws the placeholder pixel art for the walkable map and saves PNGs in public/assets/pixel/.
// Run with: node tools/make-map-art.mjs
// Day look A ("Foggy coast forest") colours. Real art (AI or a free pack) can replace any
// PNG later with the same file name and size, and the game keeps working:
//   map-tiles.png   16x16 tiles in one row, in this order:
//                   grass, tall grass, flowers, path, tree, water, water ripple, sand,
//                   planks, fence, rock, cobbles, bush, mossy log
//   map-player.png  16x16 frames in one row: down x3, left x3, right x3, up x3 (stand, step, step)
//   map-cabin.png 48x48, map-store.png 64x48, map-market.png 48x32,
//   map-house.png / map-house-blue.png 32x32, map-board.png / map-sign.png 16x16
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = new URL('../public/assets/pixel/', import.meta.url);
mkdirSync(OUT, { recursive: true });

// ---------- tiny PNG writer ----------
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function savePNG(name, img) {
  const { W, H, px } = img;
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 4 + 1)] = 0; px.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  writeFileSync(new URL(name + '.png', OUT), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function canvas(W, H) {
  const px = Buffer.alloc(W * H * 4);
  return {
    W, H, px, ox: 0,
    set(x, y, hex, a = 255) { x = Math.round(x) + this.ox; y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; const [r, g, b] = rgb(hex); px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a; },
    rect(x, y, w, h, hex, a) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, hex, a); },
  };
}
let seed = 11;
const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

const P = {
  grass: '#5f8a5e', grassHi: '#6f9a6a', grassLo: '#527a52', tuft: '#86a69c',
  path: '#b59a72', pathLo: '#9c8360', pathHi: '#c8b088',
  leaf: '#3e6a56', leafHi: '#4f7d66', leafLo: '#2f5444', trunk: '#5f4431', outline: '#22302b',
  water: '#7f9fa6', waterHi: '#9fbcc0', waterLo: '#6b8c94', foam: '#dde6e3',
  sand: '#d8ccb0', sandLo: '#c4b796',
  plank: '#9a7550', plankLo: '#6e5238', plankHi: '#b08a62',
  stone: '#a7aea6', stoneLo: '#7f877f', stoneHi: '#c4cac2',
  cobble: '#a99f8c', cobbleLo: '#8a806e', cobbleHi: '#c2b8a4',
  wall: '#7a5a40', wallLine: '#5f4431', roof: '#4a3a30', roofHi: '#5c4a3e', roofLo: '#3a2c24',
  window: '#ffe2a0', windowFrame: '#2c231e', door: '#5c3b32',
  cream: '#eef2e6', red: '#e0775f', redLo: '#b85c48', teal: '#3f6a86', tealLo: '#2f5068', tealHi: '#557f9c',
  pearl: '#ebe2d2', gold: '#f4ba4a', pink: '#e98ea5', blue: '#79a1c6',
};

// ---------- tiles ----------
const T = 16;
const TILES = ['grass', 'tall', 'flowers', 'path', 'tree', 'water', 'water2', 'sand', 'planks', 'fence', 'rock', 'cobble', 'bush', 'log'];
const tiles = canvas(T * TILES.length, T);
function grassBase(c) {
  c.rect(0, 0, T, T, P.grass);
  for (let i = 0; i < 10; i++) c.set(rnd() * 16, rnd() * 16, rnd() < 0.5 ? P.grassHi : P.grassLo);
}
const draw = {
  grass(c) { grassBase(c); },
  tall(c) {
    grassBase(c);
    for (const [x, y] of [[3, 5], [10, 3], [7, 11], [13, 12], [2, 13]]) { c.set(x, y, P.tuft); c.set(x, y + 1, P.grassHi); c.set(x + 1, y + 1, P.grassHi); c.set(x - 1, y + 1, P.grassHi); }
  },
  flowers(c) {
    grassBase(c);
    for (const [x, y, col] of [[3, 4, P.cream], [11, 3, P.gold], [7, 9, P.pink], [13, 12, P.cream], [4, 13, P.blue]]) { c.set(x, y, col); c.set(x + 1, y, col); c.set(x, y + 1, col); c.set(x + 1, y + 1, P.gold); c.set(x, y + 2, P.grassLo); }
  },
  path(c) {
    c.rect(0, 0, T, T, P.path);
    for (let i = 0; i < 14; i++) c.set(rnd() * 16, rnd() * 16, rnd() < 0.5 ? P.pathLo : P.pathHi);
  },
  tree(c) {
    grassBase(c);
    // a round-topped fir seen from above: dark outline, light top-left
    c.rect(7, 12, 2, 3, P.trunk);
    for (let y = 0; y < 13; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 6.5);
      if (d < 7.2) c.set(x, y, d > 6.3 ? P.outline : (x + y < 11 ? P.leafHi : (x + y > 17 ? P.leafLo : P.leaf)));
    }
    for (const [x, y] of [[4, 4], [9, 3], [6, 8], [10, 9], [3, 7]]) c.set(x, y, P.leafLo);
  },
  water(c) {
    c.rect(0, 0, T, T, P.water);
    for (const [x, y] of [[2, 3], [9, 7], [4, 12]]) { c.rect(x, y, 4, 1, P.waterHi); }
    for (let i = 0; i < 6; i++) c.set(rnd() * 16, rnd() * 16, P.waterLo);
  },
  water2(c) {
    c.rect(0, 0, T, T, P.water);
    for (const [x, y] of [[6, 2], [1, 8], [10, 12]]) { c.rect(x, y, 4, 1, P.waterHi); c.set(x + 1, y - 1, P.foam); }
    for (let i = 0; i < 6; i++) c.set(rnd() * 16, rnd() * 16, P.waterLo);
  },
  sand(c) {
    c.rect(0, 0, T, T, P.sand);
    for (let i = 0; i < 12; i++) c.set(rnd() * 16, rnd() * 16, P.sandLo);
  },
  planks(c) {
    c.rect(0, 0, T, T, P.plank);
    for (let y = 0; y < T; y += 4) { c.rect(0, y + 3, T, 1, P.plankLo); c.rect(0, y, T, 1, P.plankHi); }
    c.set(3, 1, P.plankLo); c.set(12, 5, P.plankLo); c.set(7, 9, P.plankLo); c.set(2, 13, P.plankLo);
  },
  fence(c) {
    grassBase(c);
    c.rect(0, 5, T, 2, P.plank); c.rect(0, 10, T, 2, P.plank); c.rect(0, 7, T, 1, P.plankLo); c.rect(0, 12, T, 1, P.plankLo);
    for (const x of [2, 12]) { c.rect(x, 3, 2, 11, P.plankHi); c.rect(x + 1, 3, 1, 11, P.plankLo); }
  },
  rock(c) {
    grassBase(c);
    for (let y = 3; y < 14; y++) for (let x = 2; x < 15; x++) {
      const d = Math.hypot((x - 8) / 6, (y - 9) / 5);
      if (d < 1) c.set(x, y, d > 0.85 ? P.outline : (x + y < 13 ? P.stoneHi : (x + y > 19 ? P.stoneLo : P.stone)));
    }
  },
  cobble(c) {
    c.rect(0, 0, T, T, P.cobbleLo);
    for (const [x, y, w, h] of [[0, 0, 7, 4], [8, 0, 8, 4], [0, 5, 4, 5], [5, 5, 6, 5], [12, 5, 4, 5], [0, 11, 8, 5], [9, 11, 7, 5]]) {
      c.rect(x, y, w - 1, h - 1, P.cobble); c.rect(x, y, w - 1, 1, P.cobbleHi);
    }
  },
  bush(c) {
    grassBase(c);
    for (let y = 2; y < 15; y++) for (let x = 1; x < 15; x++) {
      const d = Math.min(Math.hypot(x - 5, y - 8), Math.hypot(x - 10, y - 9), Math.hypot(x - 7.5, y - 5));
      if (d < 4.3) c.set(x, y, d > 3.5 ? P.outline : (x + y < 12 ? P.leafHi : P.leaf));
    }
    c.set(6, 6, P.red); c.set(10, 9, P.red); // berries
  },
  log(c) {
    grassBase(c);
    c.rect(1, 6, 14, 6, P.trunk); c.rect(1, 6, 14, 1, P.outline); c.rect(1, 11, 14, 1, P.outline);
    c.rect(1, 7, 14, 1, P.plank); c.rect(13, 6, 2, 6, P.plankHi); c.rect(14, 8, 1, 2, P.plankLo);
    // little pearl oysters growing on it
    for (const [x, y] of [[4, 5], [7, 4], [9, 5]]) { c.rect(x, y, 3, 2, P.pearl); c.set(x + 1, y + 2, P.stoneHi); }
    c.rect(2, 12, 12, 1, P.grassLo);
  },
};
TILES.forEach((name, i) => { tiles.ox = i * T; draw[name](tiles); });
tiles.ox = 0;
savePNG('map-tiles', tiles);

// ---------- player (a little forager in a moss-green jacket) ----------
const pl = canvas(16 * 12, 16);
const C2 = { hair: '#5c3b32', skin: '#f0c8a0', skinLo: '#d8a880', jacket: '#4f7d5d', jacketLo: '#3e6a4c', pants: '#3d4a44', boot: '#2c231e', bag: '#b08a5e', eye: '#22302b', hat: '#9a7550' };
function person(f, dir, step) {
  pl.ox = f * 16;
  const o = P.outline;
  const legL = step === 1 ? -1 : 0, legR = step === 2 ? -1 : 0;
  // legs
  if (dir === 'left' || dir === 'right') {
    const a = step === 0 ? 0 : 1;
    pl.rect(6 - a, 12, 2, 3, C2.pants); pl.rect(8 + a, 12, 2, 3, C2.pants);
    pl.rect(6 - a, 15, 2, 1, C2.boot); pl.rect(8 + a, 15, 2, 1, C2.boot);
  } else {
    pl.rect(5, 12 + legL, 2, 3, C2.pants); pl.rect(9, 12 + legR, 2, 3, C2.pants);
    pl.rect(5, 15 + legL, 2, 1, C2.boot); pl.rect(9, 15 + legR, 2, 1, C2.boot);
  }
  // body
  pl.rect(4, 8, 8, 5, C2.jacket); pl.rect(4, 12, 8, 1, C2.jacketLo);
  pl.rect(3, 8, 1, 4, o); pl.rect(12, 8, 1, 4, o);
  if (dir === 'down') { pl.rect(7, 8, 2, 4, C2.jacketLo); pl.rect(3, 9, 1, 3, C2.skin); pl.rect(12, 9, 1, 3, C2.skin); }
  if (dir === 'up') { pl.rect(5, 8, 6, 4, C2.bag); pl.rect(5, 8, 6, 1, C2.hat); }
  if (dir === 'left') { pl.rect(10, 8, 2, 4, C2.bag); pl.rect(4, 10, 2, 2, C2.skin); }
  if (dir === 'right') { pl.rect(4, 8, 2, 4, C2.bag); pl.rect(10, 10, 2, 2, C2.skin); }
  // head
  pl.rect(4, 2, 8, 6, C2.skin); pl.rect(4, 7, 8, 1, C2.skinLo);
  pl.rect(3, 2, 1, 6, o); pl.rect(12, 2, 1, 6, o);
  // hair and a wide-brim hat
  pl.rect(4, 2, 8, 2, C2.hair);
  pl.rect(2, 1, 12, 1, C2.hat); pl.rect(4, 0, 8, 1, C2.hat); pl.rect(2, 1, 12, 1, C2.hat);
  pl.rect(5, 0, 6, 1, P.plankHi);
  if (dir === 'up') pl.rect(4, 2, 8, 5, C2.hair);
  if (dir === 'down') { pl.set(6, 5, C2.eye); pl.set(9, 5, C2.eye); pl.rect(7, 7, 2, 1, C2.skinLo); }
  if (dir === 'left') { pl.rect(8, 2, 4, 5, C2.hair); pl.set(5, 5, C2.eye); }
  if (dir === 'right') { pl.rect(4, 2, 4, 5, C2.hair); pl.set(10, 5, C2.eye); }
}
['down', 'left', 'right', 'up'].forEach((d, i) => [0, 1, 2].forEach((st) => person(i * 3 + st, d, st)));
pl.ox = 0;
savePNG('map-player', pl);

// ---------- buildings ----------
function building(name, W, H, { roof = P.roof, roofHi = P.roofHi, roofLo = P.roofLo, wall = P.wall, wallLine = P.wallLine, sign = null } = {}) {
  const c = canvas(W, H);
  const roofH = Math.round(H * 0.5);
  // roof (seen from the front and slightly above), with shingles
  c.rect(0, 2, W, roofH, roof);
  for (let y = 4; y < roofH + 2; y += 3) for (let x = (y % 2) * 2; x < W; x += 4) c.rect(x, y, 3, 1, roofLo);
  c.rect(0, 2, W, 1, roofHi); c.rect(0, roofH + 1, W, 1, roofLo);
  c.rect(0, 2, 1, roofH, P.outline); c.rect(W - 1, 2, 1, roofH, P.outline); c.rect(0, 1, W, 1, P.outline);
  // chimney
  c.rect(W - 10, 0, 4, 5, P.stoneLo); c.rect(W - 10, 0, 4, 1, P.stoneHi);
  // walls
  c.rect(1, roofH + 2, W - 2, H - roofH - 2, wall);
  for (let x = 4; x < W - 1; x += 4) c.rect(x, roofH + 2, 1, H - roofH - 2, wallLine);
  c.rect(0, roofH + 2, 1, H - roofH - 2, P.outline); c.rect(W - 1, roofH + 2, 1, H - roofH - 2, P.outline); c.rect(0, H - 1, W, 1, P.outline);
  // door (centre) and windows
  const dx = Math.floor(W / 2) - 3;
  c.rect(dx - 1, H - 12, 8, 11, P.windowFrame); c.rect(dx, H - 11, 6, 10, P.door); c.set(dx + 4, H - 6, P.gold);
  for (const wx of [4, W - 12]) { c.rect(wx, H - 13, 8, 7, P.windowFrame); c.rect(wx + 1, H - 12, 6, 5, P.window); c.rect(wx + 4, H - 12, 1, 5, P.windowFrame); }
  if (sign) { c.rect(dx - 6, roofH + 3, 18, 5, P.plankHi); c.rect(dx - 6, roofH + 7, 18, 1, P.plankLo); for (let i = 0; i < 5; i++) c.rect(dx - 4 + i * 3, roofH + 5, 2, 1, P.outline); }
  savePNG(name, c);
}
building('map-cabin', 48, 48);
building('map-store', 64, 48, { roof: P.teal, roofHi: P.tealHi, roofLo: P.tealLo, wall: '#c8b088', wallLine: '#a99070', sign: true });
building('map-house', 32, 32, { roof: '#9c4a3a', roofHi: '#b8604e', roofLo: '#7a3a2f', wall: '#d8ccb0', wallLine: '#c4b796' });
building('map-house-blue', 32, 32, { roof: P.tealLo, roofHi: P.teal, roofLo: '#22384a', wall: '#ebe2d2', wallLine: '#cfc3ad' });

// market stall: striped awning over a table of produce
{
  const W = 48, H = 32, c = canvas(W, H);
  for (let x = 0; x < W; x++) for (let y = 2; y < 12; y++) c.set(x, y, Math.floor(x / 6) % 2 ? P.cream : P.red);
  for (let x = 0; x < W; x += 6) for (let y = 12; y < 14; y++) for (let i = 0; i < 6; i++) if (Math.abs(i - 2.5) < 3 - (y - 12)) c.set(x + i, y, Math.floor(x / 6) % 2 ? P.cream : P.red);
  c.rect(0, 1, W, 1, P.outline); c.rect(0, 2, W, 1, P.redLo);
  c.rect(2, 12, 2, 18, P.plankLo); c.rect(W - 4, 12, 2, 18, P.plankLo);
  c.rect(1, 20, W - 2, 8, P.plank); c.rect(1, 20, W - 2, 1, P.plankHi); c.rect(1, 27, W - 2, 1, P.plankLo);
  c.rect(1, 28, W - 2, 3, P.plankLo);
  // crates of mushrooms and veg
  for (const [x, col, col2] of [[5, P.pearl, P.stoneHi], [16, P.gold, '#c8902a'], [27, P.pink, '#c06c82'], [37, '#7fa04f', '#5f8a3e']]) {
    c.rect(x, 17, 8, 4, P.plankLo); for (let i = 0; i < 4; i++) c.rect(x + i * 2, 15 + (i % 2), 2, 2, i % 2 ? col2 : col);
  }
  c.rect(20, 22, 8, 4, P.cream); for (let i = 0; i < 3; i++) c.rect(21 + i * 2, 23, 1, 2, P.outline); // price sign
  savePNG('map-market', c);
}
// job board and signpost
{
  const c = canvas(16, 16);
  c.rect(3, 9, 2, 7, P.plankLo); c.rect(11, 9, 2, 7, P.plankLo);
  c.rect(1, 1, 14, 10, P.outline); c.rect(2, 2, 12, 8, P.plank);
  c.rect(3, 3, 4, 3, P.cream); c.rect(8, 4, 5, 4, '#f5ecd9'); c.rect(4, 7, 3, 2, P.gold); c.set(5, 3, P.red); c.set(10, 4, P.red);
  savePNG('map-board', c);
}
{
  const c = canvas(16, 16);
  c.rect(7, 4, 2, 12, P.plankLo); c.rect(7, 4, 1, 12, P.plank);
  c.rect(2, 3, 11, 4, P.outline); c.rect(3, 4, 9, 2, P.plankHi); for (let i = 0; i < 3; i++) c.set(13 + i, 5 - Math.abs(i - 1) + 0, P.outline);
  c.rect(4, 8, 10, 4, P.outline); c.rect(5, 9, 8, 2, P.plank); c.set(3, 10, P.outline);
  savePNG('map-sign', c);
}
console.log('Map sprites written to public/assets/pixel/');
