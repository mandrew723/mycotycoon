import Phaser from 'phaser';

// Colours for the flat prototype, from art look A "Foggy coast forest" (day).
// The full palette and the night look (B) are in context-library/05-art-and-audio.md.
// Final pixel art will replace the shapes, but should keep these colours.
export const C = {
  // Cabin
  wall: 0x7a5a40, // cedar boards
  wallLine: 0x5f4431,
  floor: 0x433227,
  shelf: 0x9a7550,
  shelfDark: 0x6e5238,
  sky: 0xb8ccd0, // foggy window
  fog: 0xdde6e3,
  trees: 0x3e6a56,
  treesFar: 0x86a69c,
  frame: 0x2c231e,
  // Panels and text
  panel: 0x22302b, // deep moss green
  panelEdge: 0x557365,
  track: 0x16201c, // empty meter
  cream: 0xeef2e6,
  tan: 0xb7c7bd, // secondary text
  dim: 0x8aa094,
  // Signals
  red: 0xe0775f,
  green: 0x84b08f,
  amber: 0xeab24a,
  blue: 0x79a1c6,
  // Buttons: fill + edge
  button: 0x4f7d5d,
  buttonEdge: 0x84b08f,
  care: 0x3f6a86,
  careEdge: 0x79a1c6,
  activity: 0x7a5a2c,
  activityEdge: 0xeab24a,
  plain: 0x3d4a44,
  plainEdge: 0x8aa094,
  danger: 0x7a3a2f,
  dangerEdge: 0xe0775f,
  night: 0x4a2f3a, // Sleep uses the night look's colours
  nightEdge: 0xffb54d,
  // Mushrooms (always the brightest things on screen)
  pearl: 0xebe2d2,
  pearlEdge: 0xa99d86,
  pearlGill: 0xcfc3ad,
  pink: 0xe98ea5,
  gold: 0xf4ba4a,
  stem: 0xf5ecd9,
  bag: 0xece6d8,
  bagShade: 0xc9c1ae,
  substrate: 0xb08a5e,
};
export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
/** Headings and buttons: the pixel font. (Named SERIF for history; it used to be Georgia.) */
export const SERIF = '"Myco Digits", "Pixelify Sans", Georgia, serif';
export const PIXEL = SERIF;
export const SANS = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

/** Cedar-board cabin wall with a floor strip, drawn behind a whole screen. */
export function drawCabinWall(scene: Phaser.Scene, floorY = 540) {
  const g = scene.add.graphics();
  g.fillStyle(C.wall, 1).fillRect(0, 0, 960, floorY);
  g.fillStyle(C.wallLine, 1);
  for (let x = 59; x < 960; x += 60) g.fillRect(x, 0, 3, floorY);
  if (floorY < 540) {
    g.fillStyle(C.floor, 1).fillRect(0, floorY, 960, 540 - floorY);
    g.fillStyle(C.wallLine, 1).fillRect(0, floorY, 960, 3);
  }
  return g;
}
