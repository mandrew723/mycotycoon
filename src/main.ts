import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { StartScene } from './scenes/StartScene';

// The game is laid out on a 960x540 landscape canvas and scaled to fit
// any screen, so it works on a PC window and a phone held sideways.
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#2b2118',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540,
  },
  scene: [TitleScene, StartScene],
});
