import Phaser from 'phaser';
import data from '../data/light.json';
import type { GameState } from '../game/types';
import { ART_SCALE as PX } from './pixel';

// Light, fog, and the living edges of the walking map (Andrew, 30 Dec). Nothing here changes a rule: it only draws.
// Colours, times, and window positions are in src/data/light.json.
//
// How the dark works: a see-through sheet the size of the screen is painted with the time of day's colour, then a soft
// pool of light is painted on it for every lamp, lit window, and the player's lantern. Laid over the map it darkens
// everything except where a light falls. Signs and labels sit above it, so they stay readable.

const HOUR = 60;
const TREE_AREA = { fromX: 0, toX: 48, fromY: 19, toY: 45 }; // Port Bellows and the cabin woods: the first town to get its own look
const rgb = (h: string) => Phaser.Display.Color.HexStringToColor(h);

/** Same answer every time for the same square, so trees don't jump about between visits. */
const pick = (x: number, y: number, n: number) => {
  let h = (x * 374761393 + y * 668265263 + n * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function softDot(scene: Phaser.Scene, key: string, w: number, h: number, stops: [number, number][]) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h)!;
  const g = t.context;
  g.scale(w / h, 1);
  const grad = g.createRadialGradient(h / 2, h / 2, 0, h / 2, h / 2, h / 2);
  for (const [at, a] of stops) grad.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, h, h);
  t.refresh();
}

const ramp = (m: number, from: number, to: number) => Phaser.Math.Clamp((m - from * HOUR) / ((to - from) * HOUR), 0, 1);
/** How brightly windows are lit: up through the evening, out at bedtime. */
const windowLight = (m: number) => ramp(m, data.windowsOn, data.windowsFull) * (1 - ramp(m, data.windowsOff, 24)) ;
export const threadLight = (m: number) => ramp(m, data.threads.from, data.threads.full);

interface Light { x: number; y: number; size: number; tint: number; kind: 'window' | 'lamp'; owner?: Phaser.GameObjects.GameObject; halo?: Phaser.GameObjects.Image }

export class Atmosphere {
  private sheet: Phaser.GameObjects.RenderTexture;
  private base: Phaser.GameObjects.Image;
  private brush: Phaser.GameObjects.Image;
  private lights: Light[] = [];
  private banks: { img: Phaser.GameObjects.Image; speed: number }[] = [];
  private threads?: Phaser.GameObjects.Graphics;
  private last = '';

  constructor(private scene: Phaser.Scene, private s: GameState, private weather: string) {
    softDot(scene, 'light-soft', 128, 128, [[0, 1], [0.25, 0.75], [0.6, 0.25], [1, 0]]);
    softDot(scene, 'fog-soft', 256, 96, [[0, 0.9], [0.4, 0.5], [0.75, 0.14], [1, 0]]);
    // Half size, then doubled: a quarter of the work for a phone, and the light goes as blocky as the art
    this.sheet = scene.add.renderTexture(0, 0, 480, 270).setOrigin(0).setScale(2).setScrollFactor(0).setDepth(7).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.brush = scene.make.image({ key: 'light-soft', add: false }).setBlendMode(Phaser.BlendModes.ADD);
    // The plain colour goes down first in the same pass: lights only add up properly on top of something solid
    this.base = scene.make.image({ key: '__WHITE', add: false }).setOrigin(0).setDisplaySize(480, 270);
    scene.events.once('shutdown', () => { this.brush.destroy(); this.base.destroy(); });
    for (let i = 0; i < data.fog.banks; i++) {
      const img = scene.add.image(Phaser.Math.Between(-200, 1160), 70 + i * 75 + Phaser.Math.Between(-30, 30), 'fog-soft')
        .setScrollFactor(0).setDepth(6).setTint(0xeef4f2).setDisplaySize(Phaser.Math.Between(620, 980), Phaser.Math.Between(150, 240)).setFlipX(i % 2 === 0);
      this.banks.push({ img, speed: 0.006 + Math.random() * 0.012 });
    }
  }

  /** The lit windows of a building, from its picture's name. */
  /** 'flipW' is the picture's width when it's drawn mirrored. */
  addWindows(sprite: string, x: number, y: number, owner: Phaser.GameObjects.GameObject, flipW = 0) {
    for (const [wx, wy] of (data.windows as unknown as Record<string, number[][]>)[sprite] ?? []) {
      this.add({ x: x + (flipW ? flipW - wx : wx) * PX, y: y + wy * PX, size: data.windowGlow, tint: 0xffb45a, kind: 'window', owner }, 26);
    }
  }

  /** A street lamp or a lit sign. */
  addLamp(x: number, y: number, size: number, owner?: Phaser.GameObjects.GameObject) {
    this.add({ x, y, size, tint: 0xffc878, kind: 'lamp', owner }, 0);
  }

  private add(l: Light, halo: number) {
    if (halo) l.halo = this.scene.add.image(l.x, l.y, 'light-soft').setDisplaySize(halo, halo).setTint(l.tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(7.1).setAlpha(0);
    this.lights.push(l);
    l.owner?.once('destroy', () => {
      l.halo?.destroy();
      this.lights = this.lights.filter((k) => k !== l);
    });
  }

  /** The colour over everything at this time of day, in this weather. */
  private shade(m: number): number {
    const h = m / HOUR, keys = data.day as unknown as [number, string][];
    const i = Math.max(1, keys.findIndex(([t]) => t >= h));
    const [t0, c0] = keys[i - 1], [t1, c1] = keys[i];
    const mix = Phaser.Display.Color.Interpolate.ColorWithColor(rgb(c0), rgb(c1), 100, Phaser.Math.Clamp(((h - t0) / (t1 - t0)) * 100, 0, 100));
    const w = rgb((data.weather as Record<string, string>)[this.weather] ?? '#ffffff');
    return Phaser.Display.Color.GetColor(Math.round(mix.r * w.red / 255), Math.round(mix.g * w.green / 255), Math.round(mix.b * w.blue / 255));
  }

  update(delta: number, playerX: number, playerY: number) {
    const m = this.s.minutes, cam = this.scene.cameras.main;
    const fog = data.fog as unknown as Record<string, number>;
    const dawn = m < 9 * HOUR ? 1 - ramp(m, 7, 9) : 0;
    const thick = ((fog[this.weather] ?? fog.cloudy) + dawn * fog.dawnExtra) * (1 - 0.6 * ramp(m, 18, 20));
    for (const b of this.banks) {
      b.img.x += delta * b.speed;
      if (b.img.x - b.img.displayWidth / 2 > 960) b.img.x = -b.img.displayWidth / 2;
      b.img.setAlpha(thick);
    }
    const lit = windowLight(m), lamps = ramp(m, 17.5, 19) + (m < 6 * HOUR ? 1 : 0), carry = ramp(m, 18, 20) + (m < 6 * HOUR ? 1 : 0);
    const shade = this.shade(m);
    this.threads?.setAlpha(threadLight(m) * (0.72 + 0.28 * Math.sin(this.scene.time.now / 900)));
    // Repaint only when something moved or the light changed
    const now = `${shade}|${Math.round(cam.scrollX)}|${Math.round(cam.scrollY)}|${Math.round(playerX)}|${Math.round(playerY)}|${lit.toFixed(2)}|${lamps.toFixed(2)}|${this.lights.length}`;
    if (now === this.last) return;
    this.last = now;
    for (const l of this.lights) l.halo?.setAlpha(lit * 0.75);
    this.sheet.clear();
    this.sheet.beginDraw();
    this.sheet.batchDraw(this.base.setTint(shade), 0, 0);
    const paint = (x: number, y: number, size: number, tint: number, a: number) => {
      const sx = x - cam.scrollX, sy = y - cam.scrollY;
      if (a <= 0 || sx < -size || sx > 960 + size || sy < -size || sy > 540 + size) return;
      this.brush.setTint(tint).setAlpha(a).setDisplaySize(size, size);
      this.sheet.batchDraw(this.brush, sx / 2, sy / 2);
    };
    // Sizes are across, in half-size dots, so they equal the radius on screen
    for (const l of this.lights) paint(l.x, l.y, l.size, l.tint, l.kind === 'window' ? lit * 0.55 : lamps * 0.8);
    paint(playerX, playerY - 26, data.playerLantern, 0xffd8a0, carry * 0.62);
    this.sheet.endDraw();
  }

  // ---------- Glowing threads: after dark, thin lines in the ground run from the cabin out to where mushrooms are up ----------

  /** How many spots the threads reach: more as the business grows. */
  static reach(earned: number) {
    return data.threads.start + Math.floor(earned / data.threads.perEarned);
  }

  /**
   * Draws them. They creep over open ground and between tree roots, never through water or a building, and share
   * the way for as long as they can, so they branch like the real thing.
   */
  drawThreads(from: [number, number], spots: [number, number][], open: (x: number, y: number) => boolean, tile: number, cols: number) {
    this.threads?.destroy();
    this.threads = undefined;
    const key = (x: number, y: number) => y * cols + x;
    const back = new Map<number, number>([[key(...from), -1]]);
    const goals = new Set(spots.map(([x, y]) => key(x, y)));
    const found: number[] = [];
    const want = Math.min(goals.size, Atmosphere.reach(this.s.totalEarned));
    let edge: [number, number][] = [from];
    while (edge.length && found.length < want) {
      const next: [number, number][] = [];
      for (const [x, y] of edge) {
        const ways = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].sort((a, b) => pick(x + a[0], y + a[1], 3) - pick(x + b[0], y + b[1], 3));
        for (const [dx, dy] of ways) {
          const nx = x + dx, ny = y + dy, k = key(nx, ny);
          if (back.has(k) || !open(nx, ny)) continue;
          back.set(k, key(x, y));
          if (goals.has(k) && found.length < want) found.push(k);
          next.push([nx, ny]);
        }
      }
      edge = next;
    }
    const g = this.scene.add.graphics().setDepth(7.05).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    const color = Phaser.Display.Color.HexStringToColor(data.threads.color).color;
    const at = (k: number): [number, number] => {
      const x = k % cols, y = Math.floor(k / cols);
      return [(x + 0.25 + pick(x, y, 4) * 0.5) * tile, (y + 0.3 + pick(x, y, 5) * 0.5) * tile];
    };
    const drawn = new Set<number>();
    for (const end of found) {
      const [ex, ey] = at(end);
      g.fillStyle(color, 0.12).fillRect(ex - 13, ey - 13, 28, 28).fillStyle(color, 0.3).fillRect(ex - 6, ey - 6, 14, 14);
      for (let k = end; back.get(k)! >= 0 && !drawn.has(k); k = back.get(k)!) {
        drawn.add(k);
        const [x0, y0] = at(k), [x1, y1] = at(back.get(k)!);
        const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7));
        const bend = (pick(k, 1, 6) - 0.5) * 22;
        for (let i = 0; i < n; i++) {
          const t = i / n, b = Math.sin(t * Math.PI) * bend;
          const x = Phaser.Math.Snap.To(x0 + (x1 - x0) * t + b, PX), y = Phaser.Math.Snap.To(y0 + (y1 - y0) * t - b, PX);
          g.fillStyle(color, 0.1).fillRect(x - 5, y - 5, 14, 14).fillStyle(color, 0.16).fillRect(x - 2, y - 2, 8, 8);
          g.fillStyle(color, 0.85).fillRect(x, y, 4, 4);
        }
      }
    }
    this.threads = g;
    this.last = '';
  }
}

// ---------- The lie of the land: trees that don't stand in rows, and grass that creeps over the edge of a path ----------

export const inWildArea = (x: number, y: number) => x >= TREE_AREA.fromX && x <= TREE_AREA.toX && y >= TREE_AREA.fromY && y <= TREE_AREA.toY;

export function scatterTrees(scene: Phaser.Scene, rows: string[], tile: number, treeFrame: number) {
  const tints = [0xffffff, 0xe6f0e4, 0xd2e2d6, 0xf6f0dc, 0xc4d8d0];
  for (let y = TREE_AREA.fromY; y <= TREE_AREA.toY; y++) for (let x = TREE_AREA.fromX; x <= TREE_AREA.toX; x++) {
    if (rows[y]?.[x] !== 'T') continue;
    const put = (n: number, dx: number, dy: number) => scene.add.image(
      (x + 0.5) * tile + Phaser.Math.Snap.To(dx, PX), (y + 0.5) * tile + Phaser.Math.Snap.To(dy, PX), 'map-tiles', treeFrame,
    ).setScale(PX).setFlipX(pick(x, y, n) < 0.5).setTint(tints[Math.floor(pick(x, y, n + 1) * tints.length)]);
    // Another tree half hidden behind, where the wood is thick enough that it can't hang over a path
    if (rows[y][x + 1] === 'T' && rows[y - 1]?.[x] === 'T' && rows[y - 1]?.[x + 1] === 'T' && pick(x, y, 9) < 0.55) put(20, tile * 0.5, -tile * 0.5);
    put(10, (pick(x, y, 7) - 0.5) * 16, (pick(x, y, 8) - 0.5) * 14);
  }
}

/** Tufts of the grass picture, cut ragged, laid over the edge of any path or paving that meets grass. */
export function roughEdges(scene: Phaser.Scene, rows: string[], tile: number) {
  const size = tile / PX, HARD = '=c', SOFT = '.,*T';
  if (!scene.textures.exists('grass-edges')) {
    const src = scene.textures.getFrame('map-tiles', 0);
    const t = scene.textures.createCanvas('grass-edges', size * 4, size * 4)!;
    // Four sides (rows) by four cuts (columns)
    for (let side = 0; side < 4; side++) for (let v = 0; v < 4; v++) {
      let deep = 3;
      for (let i = 0; i < size; i++) {
        deep = Phaser.Math.Clamp(deep + Math.floor(pick(i, side, v + 30) * 3) - 1, 1, 5);
        const x = side === 2 ? 0 : side === 3 ? size - deep : i, y = side === 0 ? 0 : side === 1 ? size - deep : i;
        const w = side > 1 ? deep : 1, h = side > 1 ? 1 : deep;
        t.context.drawImage(src.source.image as CanvasImageSource, src.cutX + x, src.cutY + y, w, h, v * size + x, side * size + y, w, h);
      }
      t.add(side * 4 + v, 0, v * size, side * size, size, size);
    }
    t.refresh();
    t.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  for (let y = TREE_AREA.fromY; y <= TREE_AREA.toY; y++) for (let x = TREE_AREA.fromX; x <= TREE_AREA.toX; x++) {
    if (!HARD.includes(rows[y]?.[x] ?? ' ')) continue;
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy], side) => {
      if (SOFT.includes(rows[y + dy]?.[x + dx] ?? ' ')) scene.add.image(x * tile, y * tile, 'grass-edges', side * 4 + Math.floor(pick(x, y, side + 40) * 4)).setOrigin(0).setScale(PX);
    });
  }
}
