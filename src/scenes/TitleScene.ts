import Phaser from 'phaser';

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

    const prompt = this.add
      .text(cx, 460, 'Tap or click to start', {
        fontFamily: 'sans-serif',
        fontSize: '24px',
        color: '#f1e4c8',
      })
      .setOrigin(0.5);

    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 900, yoyo: true, repeat: -1 });

    this.add
      .text(width - 12, height - 10, `v${__APP_VERSION__}`, {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#7d6a50',
      })
      .setOrigin(1, 1);

    // Works for mouse clicks, phone taps, and the keyboard.
    const start = () => this.scene.start('Start');
    this.input.once('pointerdown', start);
    this.input.keyboard?.once('keydown-SPACE', start);
    this.input.keyboard?.once('keydown-ENTER', start);
  }
}
