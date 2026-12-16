import Phaser from 'phaser';
import { newGame } from '../game/growLogic';
import { clearSave, loadGame, saveGame } from '../game/save';
import { Button } from '../ui/Button';
import { C, SERIF, hex } from '../ui/theme';
import { ART_SCALE, crisp, loadSharedArt } from '../ui/pixel';

// Title screen: pixel art background and logo (made by ChatGPT, see art-direction/chatgpt-art-brief.md).
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  preload() {
    loadSharedArt(this);
    this.load.image('title-bg', 'assets/pixel/title-bg.png');
    this.load.image('title-logo', 'assets/pixel/title-logo.png');
  }

  create() {
    const { width, height } = this.scale;
    crisp(this, ['title-bg', 'title-logo', 'ui-kit', 'ui-icons']);
    const cx = width / 2;

    // The cabin at dawn in the foggy woods, with the logo in the sky
    this.add.image(0, 0, 'title-bg').setOrigin(0).setScale(ART_SCALE);
    const logo = this.add.image(cx, 26, 'title-logo').setOrigin(0.5, 0).setScale(ART_SCALE);
    this.tweens.add({ targets: logo, y: 32, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add
      .text(cx, 182, 'From forager to fungi mogul', {
        fontFamily: SERIF, fontSize: '24px', color: '#5a3520', stroke: '#ffe8c8', strokeThickness: 4,
      })
      .setOrigin(0.5);

    const saved = loadGame();
    if (saved) {
      new Button(this, cx - 230, 456, 220, 56, `Continue (day ${saved.day})`, () => this.scene.start('Grow', { state: saved }));
      // Erasing a save takes two separate taps at least a second apart, so a quick
      // double-tap can't wipe your game by accident (playtest fix, 16 Dec).
      let armedAt = -Infinity;
      const restart = new Button(this, cx + 10, 456, 220, 56, 'New game', () => {
        const wait = this.time.now - armedAt;
        if (wait < 1000 || wait > 6000) {
          if (wait >= 1000) {
            armedAt = this.time.now;
            restart.setText('Erase save? Tap again');
          }
          return;
        }
        clearSave();
        const s = newGame();
        saveGame(s);
        this.scene.start('Grow', { state: s });
      }, C.danger, C.dangerEdge);
    } else {
      const prompt = this.add
        .text(cx, 470, 'Tap or click to start', {
          fontFamily: SERIF, fontSize: '28px', color: '#fff6e2', stroke: '#3a2414', strokeThickness: 5,
        })
        .setOrigin(0.5);
      this.tweens.add({ targets: prompt, alpha: 0.3, duration: 900, yoyo: true, repeat: -1 });
      const start = () => {
        const s = newGame();
        saveGame(s);
        this.scene.start('Grow', { state: s });
      };
      this.input.once('pointerdown', start);
      this.input.keyboard?.once('keydown-SPACE', start);
      this.input.keyboard?.once('keydown-ENTER', start);
    }

    this.add
      .text(width - 12, height - 10, `v${__APP_VERSION__}`, {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: hex(C.cream),
      })
      .setOrigin(1, 1);

  }
}
