// Draws the placeholder pixel-art sprites for the grow shelf and saves them as PNGs
// in public/assets/pixel/. Run with: node tools/make-pixel-art.mjs
// These are stand-ins in the day look (A) palette. Real art (AI or a free pack) can
// replace any PNG later with the same file name and size, and the game keeps working.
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
    W, H, px,
    set(x, y, hex, a = 255) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; const [r, g, b] = rgb(hex); px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a; },
    rect(x, y, w, h, hex, a) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, hex, a); },
  };
}

// ---------- shaded-shape painter (light from top-left, auto outline) ----------
// Each material is a ramp: highlight, base, shade, deep shade, outline.
const M = {
  pearl: ['#fdf9f0', '#ebe2d2', '#cfc3ad', '#a99d86', '#6e6252'],
  gill: ['#e6dac4', '#d3c5ab', '#b9aa8e', '#988870', '#665a49'],
  stem: ['#fdf6e8', '#ece1cb', '#d2c4a8', '#ad9e83', '#6e6252'],
  // Mold is drawn in greys so the game can tint it with each mold's own colour.
  mold: ['#ffffff', '#e4e4e4', '#c4c4c4', '#9c9c9c', '#6a6a6a'],
};
const L = [-0.55, -0.83];
const tone = (nx, ny, b = 0) => { const z = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); const v = -(nx * L[0] + ny * L[1]) * 0.8 + z * 0.5 - 0.25 + b; return v > 0.55 ? 0 : v > 0.1 ? 1 : v > -0.3 ? 2 : 3; };
function grid(W, H) { return { W, H, id: new Int16Array(W * H).fill(-1), m: Array(W * H).fill(null), t: new Int8Array(W * H), k: 0, no: new Set() }; }
function put(g, x, y, mat, t, id) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= g.W || y >= g.H) return; const i = y * g.W + x; g.id[i] = id; g.m[i] = mat; g.t[i] = t; }
function ell(g, S, cx, cy, rx, ry, mat, b = 0) {
  cx = cx * S.s + S.x; cy = cy * S.s + S.y; rx *= S.s; ry *= S.s; const id = g.k++;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; if (nx * nx + ny * ny <= 1) put(g, x, y, mat, tone(nx, ny, b), id);
  }
  return id;
}
function line(g, S, x0, y0, x1, y1, mat, w = 1) {
  x0 = x0 * S.s + S.x; x1 = x1 * S.s + S.x; y0 = y0 * S.s + S.y; y1 = y1 * S.s + S.y; w = Math.max(1, w * S.s); const id = g.k++;
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
  for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f; for (let d = -(w - 1) / 2; d <= (w - 1) / 2; d += 1) put(g, x + d, y, mat, d < 0 ? 1 : 2, id); }
  return id;
}
function detail(g, S, pts, t, mask) { for (const [x, y] of pts) { const X = Math.round(x * S.s + S.x), Y = Math.round(y * S.s + S.y); if (X < 0 || Y < 0 || X >= g.W || Y >= g.H) continue; const i = Y * g.W + X; if (mask == null || g.id[i] === mask) g.t[i] = t; } }
const ray = (x0, y0, x1, y1) => { const p = [], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2); for (let i = 0; i <= n; i++) p.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]); return p; };
function paint(g, img) {
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
    const i = y * g.W + x; if (!g.m[i]) continue; let t = g.t[i];
    if (!g.no.has(g.id[i])) {
      const edge = N4.some(([a, b]) => { const X = x + a, Y = y + b; return X < 0 || Y < 0 || X >= g.W || Y >= g.H || g.id[Y * g.W + X] < 0; });
      const front = N4.some(([a, b]) => { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= g.W || Y >= g.H) return false; const j = Y * g.W + X; return g.id[j] >= 0 && g.id[j] < g.id[i] && g.m[j] !== g.m[i]; });
      if (edge) t = 4; else if (front && t < 3) t = 3;
    }
    img.set(x, y, M[g.m[i]][t]);
  }
}

// ---------- pearl oyster cluster ----------
function oysterCap(g, S, cx, cy, rx, stemTo) {
  line(g, S, stemTo[0], stemTo[1], cx, cy + 3, 'stem', 3);
  const u = ell(g, S, cx, cy + 2.2, rx, 3.2, 'gill', -0.1);
  ell(g, S, cx, cy, rx + 0.6, 3.6, 'pearl', 0.15);
  for (let k = -3; k <= 3; k++) detail(g, S, ray(cx, cy + 5, cx + (k * rx) / 3.4, cy + 3.2), 3, u);
  detail(g, S, [[cx - rx * 0.4, cy - 2], [cx - rx * 0.25, cy - 2.2], [cx - rx * 0.5, cy - 1.6]], 0);
}
function oyster(g, S) {
  ell(g, S, 16, 27, 4, 2.6, 'stem');
  oysterCap(g, S, 9, 11, 7, [15, 27]); oysterCap(g, S, 23, 9, 7, [17, 27]); oysterCap(g, S, 16, 18, 9, [16, 27]);
}
// 40x40 sprites; the cluster's base sits at the bag's slit (sprite centre).
function cluster(name, s) {
  const g = grid(40, 40);
  if (s === 'pins') {
    for (const [x, y] of [[18, 19], [22, 18], [20, 22], [16, 22], [24, 21], [20, 16], [14, 18]]) ell(g, { s: 1, x: 0, y: 0 }, x, y, 1.9, 1.6, 'pearl', 0.2);
  } else {
    oyster(g, { s, x: 20 - 16 * s, y: 24 - 27 * s });
  }
  const img = canvas(40, 40); paint(g, img); savePNG(name, img);
}
cluster('oyster-pins', 'pins');
cluster('oyster-babies', 0.5);
cluster('oyster-young', 0.78);
cluster('oyster-ready', 1.15);

// ---------- grow bag (36x40) ----------
const BAG = { plastic: '#e9e4d8', edge: '#8a7d66', sheen: '#fbf9f4', substrate: '#b08a5e', subDark: '#8f6c46', myc: '#f6f3ec', mycShade: '#ddd6c6', tie: '#c9c1ae', filter: '#d9cfb8', slit: '#5a4a38', spent: '#c9b993', spentDark: '#a8946a' };
const inBag = (x, y) => {
  if (y < 6 || y > 39 || x < 2 || x > 33) return false;
  const cr = 4; // rounded corners
  for (const [cx, cy] of [[2 + cr, 6 + cr], [33 - cr, 6 + cr], [2 + cr, 39 - cr], [33 - cr, 39 - cr]]) {
    if ((x < 2 + cr || x > 33 - cr) && (y < 6 + cr || y > 39 - cr) && Math.abs(x - cx) <= cr && Math.abs(y - cy) <= cr && Math.hypot(x - cx, y - cy) > cr) {
      if ((x < cx) === (cx < 18) && (y < cy) === (cy < 22)) return false;
    }
  }
  return true;
};
function bag(name, { white = 1, sealed = false, slit = false, spent = false }) {
  const img = canvas(36, 40);
  // gathered neck and tie
  for (let y = 0; y < 7; y++) { const w = 6 + Math.floor(y * 1.2); for (let x = 18 - w / 2; x < 18 + w / 2; x++) img.set(x, y, y === 4 ? BAG.tie : BAG.plastic); }
  img.rect(15, 1, 6, 3, BAG.filter);
  // body
  const fillTop = 39 - Math.round(31 * white);
  let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let y = 6; y < 40; y++) for (let x = 2; x < 34; x++) {
    if (!inBag(x, y)) continue;
    let c;
    if (spent) c = rnd() < 0.25 ? BAG.spentDark : BAG.spent;
    else if (y >= fillTop) c = rnd() < 0.12 ? BAG.mycShade : BAG.myc;
    else c = rnd() < 0.2 ? BAG.subDark : BAG.substrate;
    if (!spent && y === fillTop && white < 1) c = BAG.mycShade; // fuzzy growing edge
    if (x > 29) c = shade(c); // right side in shadow
    img.set(x, y, c);
  }
  // plastic sheen and outline
  for (let y = 9; y < 36; y++) { img.set(5, y, BAG.sheen, 150); if (y % 3) img.set(6, y, BAG.sheen, 90); }
  for (let y = 0; y < 40; y++) for (let x = 0; x < 36; x++) {
    const inside = inBag(x, y) || (y < 7 && Math.abs(x - 17.5) < 3 + y * 0.6);
    if (inside) continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inBag(x + a, y + b) || (y + b < 7 && y + b >= 0 && Math.abs(x + a - 17.5) < 3 + (y + b) * 0.6));
    if (nb) img.set(x, y, BAG.edge);
  }
  if (sealed) { img.rect(3, 6, 30, 1, BAG.sheen, 200); }
  if (slit) { // an X cut in the front where the mushrooms come out
    for (let d = -2; d <= 2; d++) { img.set(18 + d, 24 + d, BAG.slit); img.set(18 + d, 24 - d, BAG.slit); }
  }
  savePNG(name, img);
}
function shade(hex) { const [r, g, b] = rgb(hex); return '#' + [r, g, b].map((v) => Math.round(v * 0.86).toString(16).padStart(2, '0')).join(''); }
bag('bag-0', { white: 0.05, sealed: true });
bag('bag-1', { white: 0.33, sealed: true });
bag('bag-2', { white: 0.66, sealed: true });
bag('bag-3', { white: 1, sealed: true });
bag('bag-open', { white: 1, slit: true });
bag('bag-spent', { spent: true, slit: true });

// ---------- mold (greys, tinted in game) ----------
function mold(name, W, H, blobs) {
  const g = grid(W, H);
  for (const [x, y, r] of blobs) ell(g, { s: 1, x: 0, y: 0 }, x, y, r, r * 0.85, 'mold', 0.1);
  const img = canvas(W, H); paint(g, img);
  // fuzzy speckles
  for (const [x, y, r] of blobs) for (let i = 0; i < r * 3; i++) img.set(x + Math.cos(i * 2.4) * r * 0.6, y + Math.sin(i * 2.4) * r * 0.5, '#ffffff');
  savePNG(name, img);
}
mold('mold-spot', 16, 14, [[6, 7, 4], [10, 9, 3], [4, 10, 2.4]]);
mold('mold-lost', 34, 34, [[8, 8, 6], [24, 11, 7], [12, 23, 7], [26, 26, 5], [18, 16, 5]]);

// ---------- cabin corner behind the shelf (148x50) ----------
{
  const W = 148, H = 50, img = canvas(W, H);
  const P = { wall: '#7a5a40', wallHi: '#86644a', line: '#5f4431', knot: '#684b35', frame: '#2c231e', frameHi: '#4a3a30', sky: '#b8ccd0', skyHi: '#c9dadd', fog: '#dde6e3', far: '#86a69c', trees: '#3e6a56', treesHi: '#4f7d66', sill: '#9a7550', shelf: '#9a7550', shelfHi: '#b08a62', shelfD: '#6e5238', shadow: '#5f4431' };
  img.rect(0, 0, W, H, P.wall);
  for (let x = 0; x < W; x += 12) { img.rect(x, 0, 1, H, P.line); img.rect(x + 1, 0, 1, H, P.wallHi); }
  for (const [x, y] of [[20, 38], [57, 8], [90, 30], [129, 14], [102, 40]]) { img.rect(x, y, 2, 1, P.knot); img.set(x, y + 1, P.knot); }
  img.rect(0, 0, W, 1, P.shadow);
  // window
  const wx = 8, wy = 6, ww = 28, wh = 24;
  img.rect(wx - 2, wy - 2, ww + 4, wh + 4, P.frame);
  img.rect(wx, wy, ww, wh, P.sky); img.rect(wx, wy, ww, 4, P.skyHi);
  img.rect(wx, wy + 9, ww, 4, P.fog);
  const tree = (cx, base, h, c, hi) => { for (let i = 0; i < h; i++) { const w = 1 + Math.floor(i * 0.7); for (let x = cx - w; x <= cx + w; x++) if (x >= wx && x < wx + ww) img.set(x, base - h + i, x < cx ? hi : c); } };
  [[wx + 3, 16, 6], [wx + 9, 16, 8], [wx + 15, 16, 6], [wx + 21, 16, 7], [wx + 26, 16, 6]].forEach(([x, b, h]) => tree(x, wy + b, h, P.far, P.far));
  img.rect(wx, wy + 16, ww, wh - 16, P.trees);
  [[wx + 2, 24, 11], [wx + 10, 24, 13], [wx + 18, 24, 10], [wx + 25, 24, 12]].forEach(([x, b, h]) => tree(x, wy + b, h, P.trees, P.treesHi));
  img.rect(wx + ww / 2 - 1, wy, 2, wh, P.frame); img.rect(wx, wy + wh / 2 - 1, ww, 2, P.frame);
  img.rect(wx - 3, wy + wh + 2, ww + 6, 2, P.sill); img.rect(wx - 3, wy + wh + 4, ww + 6, 1, P.shelfD);
  // little things on the shelf: a mister bottle and the notebook
  img.rect(118, 35, 5, 9, '#7fb3c9'); img.rect(119, 36, 1, 7, '#a9d0de'); img.rect(119, 32, 3, 3, P.frame); img.rect(122, 32, 3, 1, P.frame);
  img.rect(128, 40, 12, 4, '#9c4a3a'); img.rect(128, 40, 12, 1, '#b8604e'); img.rect(139, 41, 1, 3, '#f5ecd9');
  // shelf board
  img.rect(0, 44, W, 1, P.shelfHi); img.rect(0, 45, W, 2, P.shelf); img.rect(0, 47, W, 3, P.shelfD);
  // round off the top corners to match the card they sit in
  for (const [cx, sx] of [[3, -1], [W - 4, 1]]) for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) {
    const px = cx + sx * x; if (Math.hypot(x, 3 - y) > 3.2) img.set(px, y, '#000000', 0);
  }
  savePNG('cabin-corner', img);
}
console.log('Sprites written to public/assets/pixel/');
