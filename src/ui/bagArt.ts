import Phaser from 'phaser';
import * as G from '../game/growLogic';
import type { Grow } from '../game/types';

// How a grow spot is drawn: which bag (or log, or tray) picture, which mushroom picture on top, and which mold.
// The grow screen (GrowScene) and the Growing tab of the Your Kits menu (CardsScene) both use this,
// so a card always shows exactly what its spot looks like on the shelf. Change the picture rules here, once.

/** Frames in grow-bags.png (54x60 each). Grow-logs.png and grow-trays.png use the same frame order. */
export const BAG = { colonizing: [0, 1, 2, 3], open: 4, spent: 5 };
/** Frames in pearl-oyster-stages.png (60x60 each). */
export const OYSTER = { pins: 0, babies: 1, ready: 2, tooLate: 3 };
/** Frames in mold.png (36x36 each). */
export const MOLD = { spot: 0, lost: 1 };

/** Which growth-stage sheet (4 frames of 60x60: pins, babies, ready, too late) each species uses. */
export const SPECIES_SHEET: Record<string, string> = {
  pearl_oyster: 'pearl-oyster-stages',
  blue_oyster: 'blue-oyster-stages',
  lions_mane: 'lions-mane-stages',
  shiitake: 'shiitake-stages',
  pioppino: 'pioppino-stages',
  cremini: 'cremini-stages',
  golden_oyster: 'golden-oyster-stages',
  pink_oyster: 'pink-oyster-stages',
  chestnut: 'chestnut-stages',
  enoki: 'enoki-stages',
  nameko: 'nameko-stages',
};
/**
 * How far (art pixels) to raise a mushroom picture, per frame, so its base sits where the others do.
 * The enoki and nameko art (#105) was drawn low, which would hide the bottle they grow from.
 */
const LIFT: Record<string, number[]> = { enoki: [0, 6, 10, 10], nameko: [0, 4, 10, 10] };
/** Every sheet the bags need: name, frame width, frame height. */
export const PIXEL_SHEETS: [string, number, number][] = [
  ['grow-bags', 54, 60], ['pearl-oyster-stages', 60, 60], ['blue-oyster-stages', 60, 60], ['lions-mane-stages', 60, 60], ['mold', 36, 36],
  ['grow-logs', 54, 60], ['shiitake-stages', 60, 60], ['pioppino-stages', 60, 60], ['grow-trays', 54, 60], ['cremini-stages', 60, 60], ['golden-oyster-stages', 60, 60], ['pink-oyster-stages', 60, 60], ['chestnut-stages', 60, 60],
  ['grow-bottles', 54, 60], ['enoki-stages', 60, 60], ['nameko-stages', 60, 60],
];

/** Load any of the sheets above that aren't loaded yet. Call from a scene's preload. */
export function loadBagSheets(scene: Phaser.Scene) {
  for (const [key, w, h] of PIXEL_SHEETS) {
    if (!scene.textures.exists(key)) scene.load.spritesheet(key, `assets/pixel/${key}.png`, { frameWidth: w, frameHeight: h });
  }
}

export interface BagLook {
  bagKey: string;
  bagFrame: number;
  shroomKey?: string;
  shroomFrame?: number;
  /** Art pixels to draw the mushroom picture higher than usual. */
  shroomLift?: number;
  /** A colour for the mushroom picture; undefined = no tint. */
  shroomTint?: number;
  /** 'spot' = a small mold spot with a warning marker; 'lost' = mold all over a ruined bag. */
  mold?: 'spot' | 'lost';
  /** A colour for the mold; undefined = no tint (green mold is drawn green already). */
  moldTint?: number;
  /** Past its best: the grow screen adds a little spore dust. */
  overripe: boolean;
}

/** What to draw for a spot with something growing in it. roomId is the grow space the spot is in. */
export function bagLook(g: Grow, roomId: string): BagLook {
  const sp = G.species(g.speciesId);
  // The log yard grows on logs, the barn on compost trays and the mine in bottles, not bags
  const bagKey = roomId.startsWith('logyard') ? 'grow-logs' : roomId.startsWith('barn') ? 'grow-trays' : roomId.startsWith('mine') ? 'grow-bottles' : 'grow-bags';
  const look: BagLook = { bagKey, bagFrame: BAG.open, overripe: false };

  if (g.stage === 'colonizing') {
    const frac = (g.daysInStage + 1) / (sp.colonizeDays + 1);
    look.bagFrame = BAG.colonizing[Math.min(3, Math.floor(frac * 3.999))];
  } else if (g.stage === 'resting') look.bagFrame = BAG.colonizing[3];
  else if (g.stage === 'spent') look.bagFrame = BAG.spent;

  const moldTint = (type: string) => (type === 'green_mold' ? undefined : Number(G.contaminant(type).color));
  if (g.stage === 'lost' || g.stage === 'spent') {
    if (g.stage === 'lost') {
      look.mold = 'lost';
      look.moldTint = moldTint(g.lostTo ?? 'green_mold');
    }
    return look;
  }
  if (g.contamination) {
    look.mold = 'spot';
    look.moldTint = moldTint(g.contamination.type);
  }

  // Mushrooms growing out of the cut in the bag
  let frame = -1;
  if (g.stage === 'pinning') frame = OYSTER.pins;
  if (g.stage === 'fruiting') frame = g.daysInStage === 0 ? OYSTER.pins : OYSTER.babies;
  if (g.stage === 'ready') frame = OYSTER.ready;
  if (frame >= 0) {
    const overripe = g.stage === 'ready' && G.readyPhase(g) === 'overripe';
    // Curled and drying, past their best. Cremini with wide-open caps (portobello) use the same last frame.
    const wideOpen = g.stage === 'ready' && !!sp.ripens && G.readyPhase(g) === 'ripe';
    if (overripe || wideOpen) frame = OYSTER.tooLate;
    look.overripe = overripe;
    look.shroomKey = SPECIES_SHEET[g.speciesId] ?? 'pearl-oyster-stages';
    look.shroomFrame = frame;
    look.shroomLift = LIFT[g.speciesId]?.[frame];
    // Mushrooms without their own pictures yet borrow the pearl oyster's, tinted (chestnut: brown)
    const tint = SPECIES_SHEET[g.speciesId] ? undefined : sp.tint; // own art needs no tint
    if (!overripe && !wideOpen && g.quality < 65) look.shroomTint = 0xe6dfd0; // a little dull
    else if (tint) look.shroomTint = Phaser.Display.Color.HexStringToColor(tint).color;
  }
  return look;
}
