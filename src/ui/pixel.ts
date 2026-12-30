import Phaser from 'phaser';
import speciesData from '../data/species.json';
import forageData from '../data/forage.json';
import catalogData from '../data/catalog.json';

// Shared pixel-art helpers. The art is made by ChatGPT from art-direction/chatgpt-art-brief.md
// and lives in public/assets/pixel/. Every picture is drawn exactly 2x its real size.

/** Each art pixel becomes a 2x2 block on screen. */
export const ART_SCALE = 2;

/** Frames in ui-kit.png (48x48 each). */
export const UI = { woodPanel: 0, paperPanel: 1, button: 2, buttonDown: 3, buttonOff: 4 } as const;
/** Frames in ui-icons.png (16x16 each). */
export const ICON = {
  mist: 0, fan: 1, clean: 2, harvest: 3, coins: 4, basket: 5, sleep: 6, notebook: 7, drop: 8, temp: 9, map: 10, lock: 11,
} as const;
/** Frames in ui-care.png (20x20 each): the clearer Mist and Fan pictures. */
export const CARE_ICON = { mist: 0, fan: 1 } as const;
/** How thick the ui-kit frames' borders are, in art pixels. */
const EDGE = 8;

/** Load the art every screen shares (buttons, panels, icons). Call from the first scene's preload. */
export function loadSharedArt(scene: Phaser.Scene) {
  if (scene.textures.exists('ui-kit')) return;
  scene.load.spritesheet('ui-kit', 'assets/pixel/ui-kit.png', { frameWidth: 48, frameHeight: 48 });
  scene.load.spritesheet('ui-icons', 'assets/pixel/ui-icons.png', { frameWidth: 16, frameHeight: 16 });
  // The guide's pointer: arrow, brighter arrow, sparkle ring (24x24 each)
  scene.load.spritesheet('ui-pointer', 'assets/pixel/ui-pointer.png', { frameWidth: 24, frameHeight: 24 });
  scene.load.spritesheet('ui-care', 'assets/pixel/ui-care.png', { frameWidth: 20, frameHeight: 20 });
  // Page arrows for ◀ ▶ buttons: left, right (16x16 each)
  scene.load.spritesheet('ui-arrows', 'assets/pixel/ui-arrows.png', { frameWidth: 16, frameHeight: 16 });
  // The open book that opens the Mycopedia, and the caution sign: yellow, or red when a bag is in trouble (Andrew, 30 Dec)
  scene.load.image('ui-mycopedia', 'assets/pixel/ui-mycopedia.png');
  scene.load.spritesheet('ui-caution', 'assets/pixel/ui-caution.png', { frameWidth: 25, frameHeight: 22 });
}

/**
 * Keep pixel art crisp when scaled up (no blurring).
 * A mushroom picture that hasn't been drawn yet (e.g. mush-chestnut) is made here as a stand-in:
 * the pearl oyster picture, coloured with the 'tint' set for that mushroom in species.json.
 */
export function crisp(scene: Phaser.Scene, keys: string[]) {
  for (const k of keys) {
    if (!scene.textures.exists(k)) makeStandIn(scene, k);
    if (scene.textures.exists(k)) scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

function makeStandIn(scene: Phaser.Scene, key: string) {
  // A wild find's stand-in colour comes from forage.json ('tint'); a grown mushroom's from species.json
  const catalogId = catalogData.pages.find((p) => p.art === key)?.id ?? key.slice(5);
  const wild = (forageData.finds as { id: string; tint?: string }[]).find((f) => f.id === catalogId)?.tint;
  const tint = key.startsWith('mush-') ? (speciesData as Record<string, { tint?: string }>)[catalogId]?.tint ?? wild : undefined;
  const base = 'mush-pearl-oyster';
  if (!tint || !scene.textures.exists(base)) return;
  const src = scene.textures.get(base).getSourceImage() as CanvasImageSource & { width: number; height: number };
  const tex = scene.textures.createCanvas(key, src.width, src.height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, src.width, src.height);
  ctx.globalCompositeOperation = 'destination-in'; // keep the see-through background see-through
  ctx.drawImage(src, 0, 0);
  tex.refresh();
}

/**
 * A stretchable frame from ui-kit.png: corners stay sharp, the middle stretches.
 * x, y, w, h are in screen pixels.
 */
export function framePanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, frame: number = UI.woodPanel) {
  return scene.add
    .nineslice(x, y, 'ui-kit', frame, Math.round(w / ART_SCALE), Math.round(h / ART_SCALE), EDGE, EDGE, EDGE, EDGE)
    .setOrigin(0)
    .setScale(ART_SCALE);
}
