import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { framePanel } from '../ui/pixel';
import { TIME } from '../game/growLogic';
import { saveGame } from '../game/save';
import { dayMinutes, setSpeed, speedOf } from '../game/clockTicker';
import { popupOpen } from './PopupScene';
import type { GameState } from '../game/types';

// Fast forward (Andrew, 26 Dec): tap the time in the top-left corner to speed the clock up in small steps.
// The clock pauses while this is open, like other panels. Words and limits are in src/data/time.json.
export class SpeedScene extends Phaser.Scene {
  private info!: { s: GameState; done: () => void };

  constructor() {
    super('Speed');
  }

  init(data: { s: GameState; done: () => void }) {
    this.info = data;
  }

  create() {
    const { s, done } = this.info;
    const w = TIME.fastForward;
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    framePanel(this, 210, 100, 540, 340);
    const line = (y: number, size: number, color: number, font = SANS) =>
      this.add.text(480, y, '', { fontFamily: font, fontSize: `${size}px`, color: hex(color), align: 'center', wordWrap: { width: 480 } }).setOrigin(0.5, 0);
    line(118, 26, C.cream, SERIF).setText(w.title);
    const percent = line(196, 40, C.gold, SERIF);
    const about = line(262, 18, C.tan);
    const change = (to: number) => {
      setSpeed(s, to);
      refresh();
    };
    const slower = new Button(this, 250, 186, 110, 64, `− ${w.stepPercent}%`, () => change(speedOf(s) - w.stepPercent)).holdRepeat();
    const faster = new Button(this, 600, 186, 110, 64, `+ ${w.stepPercent}%`, () => change(speedOf(s) + w.stepPercent)).holdRepeat();
    const normal = new Button(this, 250, 362, 220, 56, w.normal, () => change(100));
    const refresh = () => {
      percent.setText(`${speedOf(s)}%`);
      about.setText(w.about.replace('{minutes}', dayMinutes(s).toFixed(1)));
      slower.setEnabled(speedOf(s) > 100);
      faster.setEnabled(speedOf(s) < w.maxPercent);
      normal.setEnabled(speedOf(s) > 100);
    };
    const close = () => {
      saveGame(s);
      this.scene.stop();
      done();
    };
    new Button(this, 490, 362, 220, 56, 'OK', close);
    this.input.keyboard?.once('keydown-ESC', close);
    this.input.keyboard?.once('keydown-ENTER', close);
    refresh();
  }
}

/** Makes the time in the top-left corner tappable. `done` redraws that screen's clock afterwards. */
export function timeTap(scene: Phaser.Scene, s: GameState, canOpen: () => boolean, done: () => void) {
  return scene.add.zone(0, 0, 270, 50).setOrigin(0, 0).setScrollFactor(0).setDepth(9)
    .setInteractive({ useHandCursor: true })
    .on('pointerup', () => {
      if (!canOpen() || popupOpen(scene)) return;
      scene.scene.launch('Speed', { s, done });
      scene.scene.bringToTop('Speed');
    });
}
