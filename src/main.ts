import { CaveScene } from './scenes/CaveScene';
import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { GrowScene } from './scenes/GrowScene';
import { MapScene } from './scenes/MapScene';
import { PopupScene } from './scenes/PopupScene';
import { SpeedScene } from './scenes/SpeedScene';
import { MenuScene } from './scenes/MenuScene';
import { CardsScene } from './scenes/CardsScene';
import { GuideScene } from './scenes/GuideScene';
import { IslandScene } from './scenes/IslandScene';
import { YardScene } from './scenes/YardScene';
import { LedgerScene } from './scenes/LedgerScene';
import { MiniGameScene } from './scenes/MiniGameScene';
// Pixelify Sans: a free pixel font (SIL Open Font License), bundled with the game.
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import './ui/digits.css';
import './ui/nineSliceFix'; // stops buttons being drawn with pieces missing
import { prepareFeedback, startFeedback } from './feedback/feedback';
import { startSound } from './ui/sound';
import './ui/fitText'; // adds text.fitLines(): shrink or trim words so no menu text is cut off

prepareFeedback(); // notes any errors from here on, for bug reports

// The game is laid out on a 960x540 landscape canvas and scaled to fit
// any screen, so it works on a PC window and a phone held sideways.
// Wait for the pixel font before drawing any text, so labels don't flash in a fallback font.
const fontsReady = Promise.all([
  document.fonts.load('20px "Pixelify Sans"'),
  document.fonts.load('600 20px "Pixelify Sans"'),
  document.fonts.load('20px "Myco Digits"', '0123456789'),
]).catch(() => undefined);
const timeout = new Promise((r) => setTimeout(r, 2000));

Promise.race([fontsReady, timeout]).then(() => {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#7a5a40',
    // Let a second finger tap while the first is still down, so quick tapping (Mist, Fan) isn't lost
    input: { activePointers: 3 },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 960,
      height: 540,
    },
    scene: [TitleScene, GrowScene, MapScene, CaveScene, IslandScene, GuideScene, CardsScene, MiniGameScene, PopupScene, SpeedScene, MenuScene, LedgerScene, YardScene],
  });
  startSound(game); // sea, birds, rain, music, and the till (src/ui/sound.ts)
  startFeedback(game); // the Feedback button, and the last 30 seconds of play for bug reports
  // Phone browsers grow and shrink the visible area as their bars slide in and out (and on turning
  // the phone): measure again each time, so the game never runs under a bar.
  const refit = () => setTimeout(() => game.scale.refresh(), 50);
  window.visualViewport?.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  // Only when playing locally with npm run dev: lets automated play-tests reach the game.
  if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
});
