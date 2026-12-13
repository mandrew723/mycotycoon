import Phaser from 'phaser';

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
/** How thick the ui-kit frames' borders are, in art pixels. */
const EDGE = 8;

/** Load the art every screen shares (buttons, panels, icons). Call from the first scene's preload. */
export function loadSharedArt(scene: Phaser.Scene) {
  if (scene.textures.exists('ui-kit')) return;
  scene.load.spritesheet('ui-kit', 'assets/pixel/ui-kit.png', { frameWidth: 48, frameHeight: 48 });
  scene.load.spritesheet('ui-icons', 'assets/pixel/ui-icons.png', { frameWidth: 16, frameHeight: 16 });
}

/** Keep pixel art crisp when scaled up (no blurring). */
export function crisp(scene: Phaser.Scene, keys: string[]) {
  for (const k of keys) if (scene.textures.exists(k)) scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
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
