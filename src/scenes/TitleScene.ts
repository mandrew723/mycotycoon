import Phaser from 'phaser';
import { newGame } from '../game/growLogic';
import { SLOT_COUNT, clearSlot, loadSlot, saveGame, setActiveSlot } from '../game/save';
import type { GameState } from '../game/types';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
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

    this.slotCards();

    this.fullScreenOption();

    this.add
      .text(width - 12, height - 10, `v${__APP_VERSION__}`, {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: hex(C.cream),
      })
      .setOrigin(1, 1);
  }

  /**
   * Four save slots side by side (Andrew, 17 Dec). Each shows how far that game has got,
   * with a button to play it and, for a used slot, a Restart button that erases it.
   */
  private slotCards() {
    const w = 216, h = 222, gap = 16, y = 300;
    const left = (960 - (SLOT_COUNT * w + (SLOT_COUNT - 1) * gap)) / 2;
    for (let i = 0; i < SLOT_COUNT; i++) {
      const slot = i + 1;
      const x = left + i * (w + gap);
      const saved = loadSlot(slot);
      this.add.rectangle(x, y, w, h, 0x1f2a24, 0.85).setOrigin(0).setStrokeStyle(2, 0x0f1512, 0.9);
      this.add.text(x + w / 2, y + 10, `Game ${slot}`, { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) }).setOrigin(0.5, 0);
      this.add.text(x + w / 2, y + 46, saved ? this.slotSummary(saved) : 'Empty', {
        fontFamily: SANS, fontSize: '17px', color: hex(saved ? C.cream : C.dim), align: 'center', lineSpacing: 4,
      }).setOrigin(0.5, 0);
      new Button(this, x + 12, y + 108, w - 24, 52, saved ? 'Continue' : 'New game', () => {
        if (saved) this.play(slot, saved);
        else this.startFresh(slot);
      });
      if (saved) this.restartButton(slot, x + 12, y + 168, w - 24);
    }
  }

  private slotSummary(s: GameState) {
    const kinds = Object.keys(s.journal ?? {}).length;
    return `Day ${s.day}  ·  $${s.money}\n${kinds ? `${kinds} ${kinds === 1 ? 'kind' : 'kinds'} grown` : 'No harvests yet'}`;
  }

  /**
   * Erasing a game takes two separate taps at least a second apart, so a quick
   * double-tap can't wipe it by accident (playtest fix, 16 Dec).
   */
  private restartButton(slot: number, x: number, y: number, w: number) {
    let armedAt = -Infinity;
    const b = new Button(this, x, y, w, 42, 'Restart', () => {
      const wait = this.time.now - armedAt;
      if (wait < 1000 || wait > 6000) {
        if (wait >= 1000) {
          armedAt = this.time.now;
          b.setText('Erase? Tap again');
          // Change of heart: after 6 seconds the button goes back to normal
          this.time.delayedCall(6000, () => b.active && b.setText('Restart'));
        }
        return;
      }
      clearSlot(slot);
      this.startFresh(slot);
    }, C.danger, C.dangerEdge);
  }

  private startFresh(slot: number) {
    const s = newGame();
    setActiveSlot(slot);
    saveGame(s);
    this.scene.start('Grow', { state: s });
  }

  private play(slot: number, s: GameState) {
    setActiveSlot(slot);
    this.scene.start('Grow', { state: s });
  }

  /**
   * Phones show browser bars over the game. Where the browser allows it (Android, iPad, computers)
   * a Full screen button hides them. iPhones don't allow that, so they get a tip instead: added to
   * the home screen, the game opens as its own app with no bars.
   */
  private fullScreenOption() {
    const nav = navigator as Navigator & { standalone?: boolean };
    const asApp = window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || nav.standalone;
    if (asApp) return;
    if (this.scale.fullscreen.available) {
      const b = new Button(this, 12, 12, 170, 44, this.scale.isFullscreen ? 'Exit full screen' : 'Full screen', () => {
        if (this.scale.isFullscreen) this.scale.stopFullscreen();
        else {
          this.scale.startFullscreen();
          // Keep a phone sideways while playing, where the browser allows it
          const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
          o?.lock?.('landscape').catch(() => undefined);
        }
      });
      const enter = () => b.setText('Exit full screen');
      const leave = () => b.setText('Full screen');
      this.scale.on('enterfullscreen', enter);
      this.scale.on('leavefullscreen', leave);
      this.events.once('shutdown', () => {
        this.scale.off('enterfullscreen', enter);
        this.scale.off('leavefullscreen', leave);
      });
    } else if (this.sys.game.device.input.touch) {
      this.add
        .text(12, 12, 'To play full screen: tap Share, then "Add to Home Screen",\nand open MycoTycoon from your home screen.', {
          fontFamily: 'sans-serif', fontSize: '15px', color: hex(C.cream), backgroundColor: '#22302bcc', padding: { x: 8, y: 6 },
        });
    }
  }
}
