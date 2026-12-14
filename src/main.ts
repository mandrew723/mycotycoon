import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { GrowScene } from './scenes/GrowScene';
import { MapScene } from './scenes/MapScene';
import { PopupScene } from './scenes/PopupScene';
import { CardsScene } from './scenes/CardsScene';
// Pixelify Sans: a free pixel font (SIL Open Font License), bundled with the game.
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';

// The game is laid out on a 960x540 landscape canvas and scaled to fit
// any screen, so it works on a PC window and a phone held sideways.
// Wait for the pixel font before drawing any text, so labels don't flash in a fallback font.
const fontsReady = Promise.all([
  document.fonts.load('20px "Pixelify Sans"'),
  document.fonts.load('600 20px "Pixelify Sans"'),
]).catch(() => undefined);
const timeout = new Promise((r) => setTimeout(r, 2000));

Promise.race([fontsReady, timeout]).then(() => {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#7a5a40',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 960,
      height: 540,
    },
    scene: [TitleScene, GrowScene, MapScene, CardsScene, PopupScene],
  });
  // Only when playing locally with npm run dev: lets automated play-tests reach the game.
  if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
});
