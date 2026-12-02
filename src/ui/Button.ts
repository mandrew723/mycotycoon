import Phaser from 'phaser';
import { C, SANS, hex } from './theme';

// A big, touch-friendly button that works with mouse, finger and keyboard focus-free taps.
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private enabledState = true;
  private bw: number;
  private bh: number;
  private color: number;
  private edge: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    onPress: () => void,
    color = C.button,
    edge = C.buttonEdge,
  ) {
    super(scene, x, y);
    this.bw = w;
    this.bh = h;
    this.color = color;
    this.edge = edge;
    this.bg = scene.add.graphics();
    this.label = scene.add
      .text(w / 2, h / 2, text, { fontFamily: SANS, fontSize: '20px', color: hex(C.cream), fontStyle: 'bold' })
      .setOrigin(0.5);
    this.add([this.bg, this.label]);
    this.fit();
    this.draw(false);
    // An invisible hit box exactly over the drawn button. (Making the container itself
    // interactive shifted the tap area by half a button, so taps hit the neighbour.)
    const hit = scene.add.zone(0, 0, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    this.add(hit);
    hit.on('pointerdown', () => this.enabledState && this.draw(true));
    hit.on('pointerout', () => this.draw(false));
    hit.on('pointerup', () => {
      this.draw(false);
      if (this.enabledState) onPress();
    });
    scene.add.existing(this);
  }

  private draw(pressed: boolean) {
    this.bg.clear();
    this.bg.fillStyle(pressed ? this.edge : this.color, 1);
    this.bg.fillRoundedRect(0, 0, this.bw, this.bh, 10);
    this.bg.lineStyle(2, this.edge, 1);
    this.bg.strokeRoundedRect(0, 0, this.bw, this.bh, 10);
  }

  setText(text: string) {
    if (this.label.text === text) return this;
    this.label.setText(text);
    this.fit();
    return this;
  }

  /** Shrink the label until it fits inside the button. */
  private fit() {
    let size = 20;
    this.label.setFontSize(size);
    while (this.label.width > this.bw - 14 && size > 12) this.label.setFontSize(--size);
  }

  setEnabled(on: boolean) {
    this.enabledState = on;
    this.setAlpha(on ? 1 : 0.35);
    return this;
  }
}
