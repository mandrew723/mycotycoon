import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { GrowScene } from './scenes/GrowScene';
import { MapScene } from './scenes/MapScene';
import { PopupScene } from './scenes/PopupScene';

// The game is laid out on a 960x540 landscape canvas and scaled to fit
// any screen, so it works on a PC window and a phone held sideways.
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#7a5a40',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540,
  },
  scene: [TitleScene, GrowScene, MapScene, PopupScene],
});
