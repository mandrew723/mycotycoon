import Phaser from 'phaser';
import { C } from './theme';

// Pictures for the chore mini-games (compost, prepping a batch, odd jobs).
// Pixel art from ChatGPT (art requests #34 to #37, public/assets/pixel/chore-*.png) is used when
// it's loaded; the flat shapes further down are the fallback for anything without art.
// Kept apart from the game rules: each function just returns a picture centred on (0, 0).

import { ART_SCALE } from './pixel';

/** Frame of each thing in chore-items.png (36x36 each). */
const ITEM_FRAME: Record<string, number> = {
  straw: 0, chopped: 1, jar: 2, jar_labeled: 3, scrap: 4, crate: 5, log: 6, lump: 7, bare: 8, painted: 9, dust: 10,
};
/** Frame of each drop-off place in chore-targets.png (140x115 each). */
const TARGET_FRAME: Record<string, number> = { bucket: 0, shelf: 1, cart: 2, woodpile: 3, heap: 4 };
/** Frame of each wiped surface in chore-surfaces.png (320x135 each). */
const SURFACE_FRAME: Record<string, number> = { heap: 0, sign: 1, floor: 2 };
/** Frame of the tool used on each surface in chore-tools.png (24x40 each). */
const TOOL_FRAME: Record<string, number> = { heap: 0, sign: 1, floor: 2 };

export type Pic = Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;

/** Load the chore art. Call from the mini-game scene's preload. */
export function loadChoreArt(scene: Phaser.Scene) {
  if (scene.textures.exists('chore-items')) return;
  scene.load.spritesheet('chore-items', 'assets/pixel/chore-items.png', { frameWidth: 36, frameHeight: 36 });
  scene.load.spritesheet('chore-targets', 'assets/pixel/chore-targets.png', { frameWidth: 140, frameHeight: 115 });
  scene.load.spritesheet('chore-surfaces', 'assets/pixel/chore-surfaces.png', { frameWidth: 320, frameHeight: 135 });
  scene.load.spritesheet('chore-tools', 'assets/pixel/chore-tools.png', { frameWidth: 24, frameHeight: 40 });
}

function art(scene: Phaser.Scene, key: string, frame: number | undefined): Phaser.GameObjects.Image | null {
  if (frame === undefined || !scene.textures.exists(key)) return null;
  return scene.add.image(0, 0, key, frame).setScale(ART_SCALE);
}

/** One thing you tap, carry or wipe away. */
export function drawItem(scene: Phaser.Scene, kind: string): Pic {
  // A mushroom close-up (mush-*.png, already loaded by the map), e.g. for the cannery's mini-games
  if (kind.startsWith('mush-') && scene.textures.exists(kind)) return scene.add.image(0, 0, kind).setScale(1.5);
  return art(scene, 'chore-items', ITEM_FRAME[kind]) ?? flatItem(scene, kind);
}

/** Where things are carried to (280x230 on screen). */
export function drawTarget(scene: Phaser.Scene, kind: string, w: number, h: number): Pic {
  return art(scene, 'chore-targets', TARGET_FRAME[kind]) ?? flatTarget(scene, kind, w, h);
}

/** The surface that gets wiped (640x270 on screen). */
export function drawSurface(scene: Phaser.Scene, kind: string, w: number, h: number): Pic {
  return art(scene, 'chore-surfaces', SURFACE_FRAME[kind]) ?? flatTarget(scene, kind, w, h);
}

/** The tool that follows your finger or mouse when wiping. Its working end sits on the pointer. */
export function drawTool(scene: Phaser.Scene, surface: string): Pic {
  const img = art(scene, 'chore-tools', TOOL_FRAME[surface] ?? 2);
  return img ? img.setOrigin(0.5, 1) : flatTool(scene, surface);
}

/**
 * Where carried things get stacked on each drop-off place: rows from the bottom up, measured
 * from the place's centre in screen pixels (y = the line things stand on, x/w = the row's
 * middle and width). Places not listed here swallow things instead (bucket, compost heap).
 */
export const STACK_ROWS: Record<string, { x: number; y: number; w: number }[]> = {
  shelf: [{ x: 0, y: 48, w: 240 }, { x: 0, y: -80, w: 240 }],
  cart: [{ x: -25, y: -18, w: 190 }, { x: -25, y: -74, w: 190 }, { x: -25, y: -130, w: 190 }],
  woodpile: [{ x: -20, y: 92, w: 170 }, { x: -20, y: 62, w: 170 }, { x: -20, y: 32, w: 170 }, { x: -20, y: 2, w: 170 }],
};

const INK = 0x2a1a12; // outlines
const STRAW = 0xe2c46e;
const STRAW_DARK = 0xb8963f;
const WOOD = 0x9a6a3e;
const WOOD_DARK = 0x6a4527;
const SOIL = 0x5b3f2a;
const SOIL_DARK = 0x3e2a1c;
const GLASS = 0xcfe3e0;
const PAINT = 0x4f8fb8;
const FADED = 0xd8d0bc;

/** Size of the tap/drag box for each thing, in screen pixels. */
export function itemSize(kind: string): { w: number; h: number } {
  if (ITEM_FRAME[kind] !== undefined || kind.startsWith('mush-')) return { w: 72, h: 72 }; // art frames are all 36x36 at 2x
  if (kind === 'log') return { w: 96, h: 48 };
  if (kind === 'crate') return { w: 74, h: 66 };
  if (kind === 'jar' || kind === 'jar_labeled') return { w: 56, h: 76 };
  if (kind === 'straw') return { w: 76, h: 96 };
  return { w: 72, h: 64 };
}

/** Flat stand-in for a thing (used when its art is missing). */
function flatItem(scene: Phaser.Scene, kind: string): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  switch (kind) {
    case 'straw': // a tied bundle of long straw
      g.fillStyle(STRAW_DARK).fillRoundedRect(-26, -44, 52, 88, 10);
      g.fillStyle(STRAW).fillRoundedRect(-22, -42, 44, 84, 8);
      g.lineStyle(2, STRAW_DARK);
      for (let x = -14; x <= 14; x += 7) g.lineBetween(x, -38, x, 38);
      g.fillStyle(0x8a3a2a).fillRect(-26, -4, 52, 8);
      break;
    case 'chopped': // short chopped straw in a little pile
      g.fillStyle(STRAW_DARK).fillEllipse(0, 14, 66, 26);
      g.lineStyle(4, STRAW);
      [[-24, 8, -8, 0], [-12, 14, 6, 6], [2, 4, 20, 12], [-18, -4, -2, -10], [6, -8, 24, 0], [-6, 18, 14, 20]].forEach(([a, b, c, d]) => g.lineBetween(a, b, c, d));
      break;
    case 'jar':
    case 'jar_labeled':
      g.fillStyle(0x8a6a4a).fillRect(-18, -36, 36, 10); // lid
      g.fillStyle(GLASS, 0.9).fillRoundedRect(-24, -26, 48, 62, 8);
      g.fillStyle(0xf5ecd9, 0.8).fillRoundedRect(-18, 2, 36, 30, 6); // grain inside
      g.lineStyle(2, INK, 0.6).strokeRoundedRect(-24, -26, 48, 62, 8);
      if (kind === 'jar_labeled') {
        g.fillStyle(0xfff6e2).fillRect(-20, -14, 40, 18);
        g.lineStyle(2, C.red).lineBetween(-14, -5, 12, -5);
      }
      break;
    case 'scrap': // kitchen scraps: a leaf, a peel and an apple core
      g.fillStyle(0x6fa25a).fillEllipse(-14, -4, 34, 18);
      g.fillStyle(0xe8913a).fillEllipse(12, 8, 30, 14);
      g.fillStyle(0xe9d6a0).fillEllipse(6, -12, 16, 22);
      g.fillStyle(0x8a3a2a).fillRect(5, -26, 3, 8);
      break;
    case 'crate': // a fish crate
      g.fillStyle(WOOD_DARK).fillRect(-34, -30, 68, 60);
      g.fillStyle(WOOD).fillRect(-30, -26, 60, 52);
      g.lineStyle(3, WOOD_DARK).lineBetween(-30, -8, 30, -8).lineBetween(-30, 10, 30, 10);
      g.fillStyle(0x9fb7c4).fillEllipse(-8, -18, 26, 10).fillEllipse(10, -18, 22, 9); // fish tails peeking out
      break;
    case 'log':
      g.fillStyle(WOOD_DARK).fillRoundedRect(-44, -20, 88, 40, 18);
      g.fillStyle(WOOD).fillRoundedRect(-40, -17, 70, 34, 16);
      g.fillStyle(0xe2bf8a).fillEllipse(32, 0, 28, 36);
      g.lineStyle(2, WOOD).strokeEllipse(32, 0, 14, 18);
      break;
    case 'lump': // a clump of compost to break up
      g.fillStyle(SOIL_DARK).fillCircle(0, 0, 22).fillCircle(-14, 8, 14).fillCircle(14, 6, 15);
      g.fillStyle(SOIL).fillCircle(-4, -4, 14).fillCircle(10, -2, 9);
      g.fillStyle(STRAW_DARK).fillRect(-10, 6, 14, 3);
      break;
    case 'bare': // a faded, peeling patch of an old sign
      g.fillStyle(FADED).fillRoundedRect(-28, -22, 56, 44, 10);
      g.lineStyle(2, 0xb5ab95).lineBetween(-18, -8, 6, -12).lineBetween(-10, 8, 18, 4);
      break;
    case 'painted':
      g.fillStyle(PAINT).fillRoundedRect(-30, -24, 60, 48, 12);
      break;
    case 'dust': // crumbs from the bake sale
      g.fillStyle(0xd9b98a).fillCircle(-10, -4, 7).fillCircle(8, 6, 6).fillCircle(4, -10, 4).fillCircle(-4, 10, 5);
      g.fillStyle(0xf2e3c4).fillCircle(14, -6, 4);
      break;
    default:
      g.fillStyle(C.tan).fillCircle(0, 0, 24);
  }
  return g;
}

/** Flat stand-in for a drop-off place or surface. w, h = its size on screen. */
function flatTarget(scene: Phaser.Scene, kind: string, w: number, h: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const x = -w / 2, y = -h / 2;
  switch (kind) {
    case 'heap': // compost heap in a wooden bay
      g.fillStyle(WOOD_DARK).fillRect(x, y + h * 0.25, w, h * 0.75);
      g.fillStyle(SOIL).fillEllipse(0, y + h * 0.55, w * 0.95, h * 0.9);
      g.fillStyle(SOIL_DARK).fillEllipse(-w * 0.2, y + h * 0.7, w * 0.4, h * 0.3).fillEllipse(w * 0.22, y + h * 0.62, w * 0.35, h * 0.25);
      g.lineStyle(6, WOOD).lineBetween(x, y + h - 4, x + w, y + h - 4);
      break;
    case 'bucket':
      g.fillStyle(0x6f8a96).fillRect(x + 20, y + 30, w - 40, h - 30);
      g.fillStyle(0x4f6a76).fillEllipse(0, y + 30, w - 40, 30);
      g.fillStyle(0x79a1c6).fillEllipse(0, y + 32, w - 56, 20); // water
      g.lineStyle(4, 0x3e525c).strokeEllipse(0, y + 30, w - 40, 30);
      g.lineStyle(4, 0x3e525c).beginPath().arc(0, y + 30, (w - 40) / 2, Math.PI, 0, false).strokePath();
      break;
    case 'shelf':
      g.fillStyle(WOOD_DARK).fillRect(x, y + h - 18, w, 18).fillRect(x, y + h / 2 - 9, w, 18);
      g.fillStyle(WOOD).fillRect(x + 4, y + h - 16, w - 8, 10).fillRect(x + 4, y + h / 2 - 7, w - 8, 10);
      g.fillStyle(WOOD_DARK).fillRect(x, y, 12, h).fillRect(x + w - 12, y, 12, h);
      break;
    case 'cart': // a dock cart on planks
      g.fillStyle(0x7d8f96).fillRect(x, y + h - 30, w, 30);
      g.lineStyle(2, 0x5d6f76);
      for (let px = x; px < x + w; px += 28) g.lineBetween(px, y + h - 30, px, y + h);
      g.fillStyle(WOOD_DARK).fillRect(x + 20, y + h * 0.35, w - 40, h * 0.4);
      g.fillStyle(WOOD).fillRect(x + 26, y + h * 0.35 + 6, w - 52, h * 0.4 - 12);
      g.fillStyle(INK).fillCircle(x + 50, y + h - 30, 14).fillCircle(x + w - 50, y + h - 30, 14);
      break;
    case 'woodpile': // a lean-to where logs get stacked
      g.fillStyle(WOOD_DARK).fillRect(x + 10, y, 10, h).fillRect(x + w - 20, y, 10, h);
      g.fillStyle(0x5d4a3a).fillTriangle(x, y + 10, x + w, y + 10, 0, y - 20);
      g.fillStyle(0x3e3026).fillRect(x + 10, y + h - 12, w - 20, 12);
      break;
    case 'sign': // the bait shop's signboard
      g.fillStyle(WOOD_DARK).fillRect(x - 8, y - 8, w + 16, h + 16);
      g.fillStyle(PAINT).fillRect(x, y, w, h);
      g.fillStyle(0xfff6e2, 0.85).fillRect(x + w * 0.18, y + h * 0.42, w * 0.64, h * 0.16); // lettering strip
      break;
    case 'floor': // church hall floorboards
      g.fillStyle(0xa8794e).fillRect(x, y, w, h);
      g.lineStyle(2, 0x87603d);
      for (let py = y + 30; py < y + h; py += 30) g.lineBetween(x, py, x + w, py);
      break;
    default:
      g.fillStyle(C.panelEdge).fillRoundedRect(x, y, w, h, 12);
  }
  return g;
}

/** Flat stand-in tool, drawn above the pointer. */
function flatTool(scene: Phaser.Scene, target: string): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  if (target === 'heap') {
    // garden fork: tines point down at the pointer
    g.fillStyle(WOOD).fillRect(-4, -70, 8, 50);
    g.fillStyle(0x9aa4a8).fillRect(-16, -22, 32, 6);
    for (const tx of [-14, -5, 4, 13]) g.fillRect(tx, -18, 3, 18);
  } else if (target === 'sign') {
    // paintbrush
    g.fillStyle(WOOD).fillRect(-4, -64, 8, 40);
    g.fillStyle(0x9aa4a8).fillRect(-8, -26, 16, 8);
    g.fillStyle(PAINT).fillRoundedRect(-9, -18, 18, 18, 4);
  } else {
    // broom
    g.fillStyle(WOOD).fillRect(-3, -76, 6, 54);
    g.fillStyle(STRAW).fillTriangle(-22, 0, 22, 0, 0, -26);
    g.fillStyle(0x8a3a2a).fillRect(-8, -24, 16, 5);
  }
  return g;
}

/** What a tapped thing turns into when it's done (or nothing: it just pops away). */
export const TAP_RESULT: Record<string, string> = { straw: 'chopped', jar: 'jar_labeled' };
