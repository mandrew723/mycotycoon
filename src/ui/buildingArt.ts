import Phaser from 'phaser';

/** Pictures of the buildings that grow: sheds and their rooms, the barn, the net loft, the log yard, and the crew's things. */
const SHEETS: [string, number, number][] = [
  ...['shed', 'shedb', 'shedc', 'shedd'].map((k): [string, number, number] => [`map-${k}-wings`, 24, 48]),
  ['map-barn-wings', 24, 72], ['map-logyard-wings', 24, 48], ['map-netloft', 48, 96], ['map-builder', 24, 32],
];
const IMAGES = ['map-shedb', 'map-shedc', 'map-shedd', 'map-site', 'map-scaffold', 'map-scaffold-tall'];
export const BUILDING_ART = [...IMAGES, ...SHEETS.map(([k]) => k)];

export function loadBuildings(scene: Phaser.Scene) {
  for (const k of IMAGES) if (!scene.textures.exists(k)) scene.load.image(k, `assets/pixel/${k}.png`);
  for (const [k, frameWidth, frameHeight] of SHEETS) if (!scene.textures.exists(k)) scene.load.spritesheet(k, `assets/pixel/${k}.png`, { frameWidth, frameHeight });
}
