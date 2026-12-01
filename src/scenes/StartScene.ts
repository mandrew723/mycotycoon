import Phaser from 'phaser';

// Placeholder for where the game will begin (the cabin near Port Bellows).
export class StartScene extends Phaser.Scene {
  constructor() {
    super('Start');
  }

  create() {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2 - 20, 'Your cabin near Port Bellows awaits...', {
        fontFamily: 'Georgia, serif',
        fontSize: '28px',
        color: '#f1e4c8',
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 + 30, '(Coming in Phase 2. Tap to go back.)', {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        color: '#c9b48f',
      })
      .setOrigin(0.5);
    this.input.once('pointerdown', () => this.scene.start('Title'));
  }
}
