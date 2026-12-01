import Phaser from 'phaser';
import { newGame } from '../game/growLogic';
import { clearSave, loadGame, saveGame } from '../game/save';
import { Button } from '../ui/Button';
import { C, drawCabinWall, hex } from '../ui/theme';

// Title screen. Placeholder visuals only: final pixel art comes later.
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    const { width, height } = this.scale;
    drawCabinWall(this, 500);
    const cx = width / 2;

    // A panel so the title reads clearly against the cabin wall
    const card = this.add.graphics();
    card.fillStyle(C.panel, 0.92).fillRoundedRect(cx - 300, 60, 600, 360, 16);
    card.lineStyle(2, C.panelEdge, 1).strokeRoundedRect(cx - 300, 60, 600, 360, 16);

    // Stand-in logo: a little cluster of the mushrooms you can grow (pearl, gold, pink)
    const logo = this.add.graphics();
    const shroom = (x: number, base: number, capW: number, capH: number, stemH: number, cap: number) => {
      logo.fillStyle(C.stem, 1).fillRoundedRect(x - capW * 0.13, base - stemH, capW * 0.26, stemH, 6);
      logo.fillStyle(C.pearlEdge, 1).fillEllipse(x, base - stemH + capH * 0.18, capW * 0.9, capH * 0.5); // gills
      logo.fillStyle(cap, 1).fillEllipse(x, base - stemH - capH * 0.05, capW, capH);
      logo.fillStyle(0xffffff, 0.35).fillEllipse(x - capW * 0.18, base - stemH - capH * 0.25, capW * 0.32, capH * 0.22);
    };
    shroom(cx - 70, 250, 90, 46, 52, C.pearl);
    shroom(cx + 72, 250, 80, 40, 44, C.pink);
    shroom(cx, 250, 130, 64, 80, C.gold);
    logo.fillStyle(C.shelf, 1).fillRoundedRect(cx - 140, 248, 280, 10, 4);

    this.add
      .text(cx, 315, 'MycoTycoon', {
        fontFamily: 'Georgia, serif',
        fontSize: '64px',
        color: hex(C.cream),
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 372, 'From forager to fungi mogul', {
        fontFamily: 'Georgia, serif',
        fontSize: '22px',
        color: hex(C.tan),
      })
      .setOrigin(0.5);

    const saved = loadGame();
    if (saved) {
      new Button(this, cx - 230, 440, 220, 56, `Continue (day ${saved.day})`, () => this.scene.start('Grow', { state: saved }));
      let armed = false;
      const restart = new Button(this, cx + 10, 440, 220, 56, 'New game', () => {
        if (!armed) {
          armed = true;
          restart.setText('Tap again to erase');
          return;
        }
        clearSave();
        const s = newGame();
        saveGame(s);
        this.scene.start('Grow', { state: s });
      }, C.danger, C.dangerEdge);
    } else {
      const prompt = this.add
        .text(cx, 462, 'Tap or click to start', { fontFamily: 'sans-serif', fontSize: '24px', color: hex(C.cream) })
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
        color: hex(C.dim),
      })
      .setOrigin(1, 1);

  }
}
