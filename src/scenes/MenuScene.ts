import Phaser from 'phaser';
import { saveGame } from '../game/save';
import { TEST_MODE } from '../game/testMode';
import type { GameState } from '../game/types';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { openFeedback } from '../feedback/feedback';
import { nextSound, soundLabel } from '../ui/sound';
import { framePanel } from '../ui/pixel';

// The game menu (Andrew, 20 Dec): Home screen (the save slots) and tips on/off, and Send feedback, from the Menu button at the right end of the top bar (cabin and map).
// It runs as its own scene on top, so it lines up on the scrolling map too. The clock pauses while it's open (see popupOpen).
export class MenuScene extends Phaser.Scene {
  private from!: Phaser.Scene;
  private s!: GameState;

  constructor() {
    super('Menu');
  }

  init(data: { from: Phaser.Scene; s: GameState }) {
    this.from = data.from;
    this.s = data.s;
  }

  create() {
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    const top = 56, h = 428;
    framePanel(this, 300, top, 360, h);
    this.add.text(480, top + 24, 'Menu', { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    this.add.text(480, top + 60, TEST_MODE ? 'Test game: Games 1 to 4 are safe.' : 'Your game saves automatically.', { fontFamily: SANS, fontSize: '16px', color: hex(C.tan) }).setOrigin(0.5, 0);
    new Button(this, 330, top + 96, 300, 52, 'Home screen', () => {
      saveGame(this.s);
      const sm = this.scene;
      for (const k of ['Guide', 'Cards', 'Grow', 'Map', 'Island']) if (sm.isActive(k) || sm.isPaused(k)) sm.stop(k);
      sm.start('Title');
    }, C.plain, C.plainEdge);
    const tips = new Button(this, 330, top + 160, 300, 52, this.tipsLabel(), () => {
      if (this.s.guide) this.s.guide.off = !this.s.guide.off;
      saveGame(this.s);
      tips.setText(this.tipsLabel());
    }, C.plain, C.plainEdge);
    const sound = new Button(this, 330, top + 224, 300, 52, soundLabel(), () => {
      nextSound();
      sound.setText(soundLabel());
    }, C.plain, C.plainEdge);
    new Button(this, 330, top + 288, 300, 52, 'Send feedback', () => {
      this.scene.stop(); // so you're back in the game once it's sent
      openFeedback();
    }, C.plain, C.plainEdge);
    new Button(this, 330, top + 352, 300, 52, 'Close', () => this.scene.stop());
    this.input.keyboard?.once('keydown-ESC', () => this.scene.stop());
  }

  private tipsLabel() {
    return this.s.guide?.off ? 'Tips and milestones: off' : 'Tips and milestones: on';
  }
}

/** A small Menu button in a screen corner. `x`, `y` is its bottom right corner. */
/** Opens the Menu (save slots, tips switch) over a scene, unless it is already open. */
export function openMenu(scene: Phaser.Scene, s: GameState) {
  if (scene.scene.isActive('Menu')) return;
  scene.scene.launch('Menu', { from: scene, s });
  scene.scene.bringToTop('Menu');
}

export function addMenuButton(scene: Phaser.Scene, s: GameState, x: number, y: number, depth: number, canOpen: () => boolean) {
  const b = scene.add.text(x, y, 'Menu', {
    fontFamily: SANS, fontSize: '18px', color: hex(C.cream), backgroundColor: hex(C.plain), padding: { x: 12, y: 10 },
  }).setOrigin(1, 1).setScrollFactor(0).setDepth(depth).setInteractive({ useHandCursor: true });
  b.on('pointerup', () => {
    if (!canOpen() || scene.scene.isActive('Menu')) return;
    scene.scene.launch('Menu', { from: scene, s });
    scene.scene.bringToTop('Menu');
  });
  return b;
}
