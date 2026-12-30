import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { framePanel } from '../ui/pixel';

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
    const text = this.add.text(180, 0, body, {
      fontFamily: SANS, fontSize: `${size}px`, color: hex(C.tan), wordWrap: { width: 600 }, lineSpacing: size < 18 ? 4 : 6,
    });
    const h = Math.min(500, text.height + 160);
    const top = (540 - h) / 2;
    framePanel(this, 150, top, 660, h);
    text.setDepth(1);
    this.add.text(480, top + 18, title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    text.setY(top + 66);
    // Long text scrolls inside a window between the title and the OK button.
    const viewTop = top + 62;
    const viewH = h - 62 - 86;
    const overflow = text.height - viewH;
    if (overflow > 0) {
      const maskShape = this.make.graphics({}).fillRect(150, viewTop, 660, viewH);
      text.setMask(maskShape.createGeometryMask());
      const bar = this.add.rectangle(796, viewTop, 6, Math.max(30, viewH * viewH / text.height), C.tan, 0.6).setOrigin(0.5, 0).setDepth(2);
      const scrollTo = (dy: number) => {
        const y = Phaser.Math.Clamp(text.y + dy, viewTop - overflow, viewTop + 4);
        text.setY(y);
        bar.setY(viewTop + (viewTop + 4 - y) / (overflow + 4) * (viewH - bar.height));
      };
      this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => scrollTo(-dy));
      let last = 0;
      this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
        if (p.isDown) scrollTo(p.y - last);
        last = p.y;
      });
      this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { last = p.y; });
      this.input.keyboard?.on('keydown-DOWN', () => scrollTo(-40));
      this.input.keyboard?.on('keydown-UP', () => scrollTo(40));
    }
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
  return scene.scene.isActive('Popup') || scene.scene.isActive('Speed') || scene.scene.isActive('Menu') || scene.scene.isActive('Cards') || scene.scene.isActive('MiniGame') || scene.scene.isActive('Ledger');
}
