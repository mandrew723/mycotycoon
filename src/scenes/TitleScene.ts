import Phaser from 'phaser';
import { newGame } from '../game/growLogic';
import { clearSave, loadGame, saveGame } from '../game/save';
import { Button } from '../ui/Button';

// Title screen. Placeholder visuals only: final pixel art comes later.
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    const { width, height } = this.scale;

    // A simple mushroom made of shapes, as a stand-in logo.
    const cx = width / 2;
    this.add.ellipse(cx, 170, 180, 100, 0xc0503a);
    this.add.rectangle(cx, 170 + 25, 180, 50, 0x2b2118); // flatten the cap's underside
    this.add.rectangle(cx, 208, 50, 76, 0xf1e4c8);
    this.add.circle(cx - 45, 150, 12, 0xf1e4c8);
    this.add.circle(cx + 30, 135, 9, 0xf1e4c8);
    this.add.circle(cx + 55, 165, 7, 0xf1e4c8);

    this.add
      .text(cx, 320, 'MycoTycoon', {
        fontFamily: 'Georgia, serif',
        fontSize: '64px',
        color: '#f1e4c8',
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 375, 'From forager to fungi mogul', {
        fontFamily: 'Georgia, serif',
        fontSize: '22px',
        color: '#c9b48f',
      })
      .setOrigin(0.5);

    const saved = loadGame();
    if (saved) {
      new Button(this, cx - 230, 430, 220, 56, `Continue (day ${saved.day})`, () => this.scene.start('Grow', { state: saved }));
      let armed = false;
      const restart = new Button(this, cx + 10, 430, 220, 56, 'New game', () => {
        if (!armed) {
          armed = true;
          restart.setText('Tap again to erase');
          return;
        }
        clearSave();
        const s = newGame();
        saveGame(s);
        this.scene.start('Grow', { state: s });
      }, 0x6b3b2f, 0xc0503a);
    } else {
      const prompt = this.add
        .text(cx, 460, 'Tap or click to start', { fontFamily: 'sans-serif', fontSize: '24px', color: '#f1e4c8' })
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
        color: '#7d6a50',
      })
      .setOrigin(1, 1);

  }
}
