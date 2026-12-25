import Phaser from 'phaser';
import { openFeedback } from '../feedback/feedback';
import { ART_SCALE, crisp } from './pixel';

/** The small beetle that opens the feedback form (Andrew, 24 Dec): top bar, just left of the weather. x, y is its middle. */
export function addBeetle(scene: Phaser.Scene, x: number, y: number) {
  crisp(scene, ['ui-beetle']);
  // The tap area is a little bigger than the picture (in the picture's own pixels), so a finger can hit it
  return scene.add.image(x, y, 'ui-beetle').setScale(ART_SCALE).setScrollFactor(0).setDepth(9)
    .setInteractive({ hitArea: new Phaser.Geom.Rectangle(-2, -5, 20, 26), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true })
    .on('pointerup', openFeedback);
}
