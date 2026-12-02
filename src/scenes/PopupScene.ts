import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';

// A small info panel shown on top of whichever screen is open (basket, kits, alerts).
// It runs as its own scene so it lines up correctly even when the map camera has scrolled.
// The clock pauses while it's open.
export class PopupScene extends Phaser.Scene {
  private info!: { title: string; body: string; size?: number };

  constructor() {
    super('Popup');
  }

  init(data: { title: string; body: string; size?: number }) {
    this.info = data;
  }

  create() {
    const { title, body, size = 18 } = this.info;
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    const box = this.add.graphics();
    const text = this.add.text(180, 0, body, {
      fontFamily: SANS, fontSize: `${size}px`, color: hex(C.tan), wordWrap: { width: 600 }, lineSpacing: size < 18 ? 4 : 6,
    });
    const h = Math.min(530, text.height + 160);
    const top = (540 - h) / 2;
    box.fillStyle(C.panel, 1).fillRoundedRect(150, top, 660, h, 14);
    box.lineStyle(2, C.panelEdge, 1).strokeRoundedRect(150, top, 660, h, 14);
    this.add.text(480, top + 18, title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    text.setY(top + 66);
    const close = () => this.scene.stop();
    new Button(this, 380, top + h - 72, 200, 52, 'OK', close);
    this.input.keyboard?.once('keydown-ESC', close);
    this.input.keyboard?.once('keydown-ENTER', close);
  }
}

/** Opens the info panel over the given scene. */
export function showPopup(scene: Phaser.Scene, title: string, body: string, size?: number) {
  if (scene.scene.isActive('Popup')) return;
  scene.scene.launch('Popup', { title, body, size });
  scene.scene.bringToTop('Popup');
}

export function popupOpen(scene: Phaser.Scene): boolean {
  return scene.scene.isActive('Popup');
}
