import Phaser from 'phaser';
import { newGame } from '../game/growLogic';
import { SLOT_COUNT, clearSlot, loadSlot, saveGame, setActiveSlot } from '../game/save';
import type { GameState } from '../game/types';
import { TEST_MODE } from '../game/testMode';
import { STARTS, TEST_TEXT, buildStart, type TestStart } from '../game/testStarts';
import { Button } from '../ui/Button';
import { newsButton, newsPanel } from '../ui/releaseNotes';
import { companyLabel } from '../game/ledger';
import { nextSound, soundLabel, soundPlace } from '../ui/sound';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { ART_SCALE, crisp, loadSharedArt } from '../ui/pixel';

const TESTS_PER_PAGE = 12;
let testPage = 0; // the page of test starts on screen (remembered when you come back to the title)

// Title screen: pixel art background and logo (made by ChatGPT, see art-direction/chatgpt-art-brief.md).
export class TitleScene extends Phaser.Scene {
  /** The open "What's new" panel (the feedback beetle looks for it under this name). */
  overlay?: Phaser.GameObjects.Container;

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
    this.overlay = undefined;
    soundPlace('title');

    // The cabin at dawn in the foggy woods, with the logo in the sky
    this.add.image(0, 0, 'title-bg').setOrigin(0).setScale(ART_SCALE);
    // Test mode needs the room for its starting points, so it leaves the logo off
    if (!TEST_MODE) {
      const logo = this.add.image(cx, 26, 'title-logo').setOrigin(0.5, 0).setScale(ART_SCALE);
      this.tweens.add({ targets: logo, y: 32, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.add
        .text(cx, 182, 'From forager to fungi mogul', {
          fontFamily: SERIF, fontSize: '24px', color: '#5a3520', stroke: '#ffe8c8', strokeThickness: 4,
        })
        .setOrigin(0.5);
    }

    if (TEST_MODE) this.testCards();
    else {
      this.slotCards();
      newsButton(this, cx, 224, () => this.showNews());
    }

    if (!TEST_MODE) {
      this.fullScreenOption();
      const sound = new Button(this, 752, 12, 150, 40, soundLabel(), () => {
        nextSound();
        sound.setText(soundLabel());
      }, C.plain, C.plainEdge);
    }

    this.add
      .text(width - 12, height - 10, `v${__APP_VERSION__}`, {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: hex(C.cream),
      })
      .setOrigin(1, 1);
  }

  /** Opens the release notes over the title screen. */
  showNews() {
    this.overlay ??= newsPanel(this, () => { this.overlay = undefined; });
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
      // Your business's name, once it has one
      this.add.text(x + w / 2, y + 10, (saved && companyLabel(saved)) || `Game ${slot}`, { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream), wordWrap: { width: w - 16 } }).setOrigin(0.5, 0).fitLines(1, 15);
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

  /**
   * Test mode (?test): one button per ready-made starting point (src/data/testStarts.json). Tapping one builds it
   * fresh, so it can be replayed as often as you like. Three to a row, 12 to a page, with arrows when there are more.
   */
  private testCards() {
    const cols = 3, w = 296, gap = 12, top = 92;
    const pages = Math.ceil(STARTS.length / TESTS_PER_PAGE);
    testPage = Phaser.Math.Clamp(testPage, 0, pages - 1);
    const shown = STARTS.slice(testPage * TESTS_PER_PAGE, (testPage + 1) * TESTS_PER_PAGE);
    const rows = Math.ceil(Math.min(STARTS.length, TESTS_PER_PAGE) / cols); // same size cards on every page
    const h = Math.min(130, Math.floor((370 - (rows - 1) * gap) / rows));
    const left = (960 - (cols * w + (cols - 1) * gap)) / 2;
    this.add.rectangle(left, 12, 960 - left * 2, 68, 0x1f2a24, 0.9).setOrigin(0).setStrokeStyle(2, 0x0f1512, 0.9);
    this.add.text(480, 18, TEST_TEXT.title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    this.add.text(480, 52, TEST_TEXT.about, { fontFamily: SANS, fontSize: '17px', color: hex(C.tan) }).setOrigin(0.5, 0);
    shown.forEach((t, i) => {
      const x = left + (i % cols) * (w + gap), y = top + Math.floor(i / cols) * (h + gap);
      this.add.rectangle(x, y, w, h, 0x1f2a24, 0.85).setOrigin(0).setStrokeStyle(2, 0x0f1512, 0.9);
      new Button(this, x + 8, y + 8, w - 16, 44, t.name, () => this.startTest(t));
      this.add.text(x + w / 2, y + 58, t.blurb, {
        fontFamily: SANS, fontSize: '16px', color: hex(C.cream), align: 'center', wordWrap: { width: w - 20 },
      }).setOrigin(0.5, 0).fitLines(Math.max(1, Math.floor((h - 62) / 20)), 14);
    });
    if (pages > 1) {
      const turn = (by: number) => { testPage += by; this.scene.restart(); };
      new Button(this, left, 478, 64, 48, '◀', () => turn(-1)).setEnabled(testPage > 0);
      new Button(this, 960 - left - 64, 478, 64, 48, '▶', () => turn(1)).setEnabled(testPage < pages - 1);
      this.add.text(960 - left - 12, 22, `Page ${testPage + 1} of ${pages}`, { fontFamily: SANS, fontSize: '17px', color: hex(C.gold) }).setOrigin(1, 0);
    }
    const saved = loadSlot(1);
    if (saved) new Button(this, 188, 478, 284, 48, TEST_TEXT.resume.replace('{day}', String(saved.day)), () => this.play(1, saved));
    new Button(this, saved ? 488 : 338, 478, 284, 48, TEST_TEXT.leave, () => { location.href = location.pathname; }, C.plain, C.plainEdge);
  }

  private startTest(t: TestStart) {
    const s = buildStart(t.id);
    setActiveSlot(1);
    saveGame(s);
    if (s.ledger?.opening) this.scene.start('Grow', { state: s });
    else this.scene.start(s.island?.here ? 'Island' : 'Map', { state: s, at: t.at });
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
    s.ledger = { found: [], unread: [], opening: true }; // the story starts with your uncle's book
    setActiveSlot(slot);
    saveGame(s);
    this.scene.start('Grow', { state: s });
  }

  private play(slot: number, s: GameState) {
    setActiveSlot(slot, s);
    if (s.island?.here) this.scene.start('Island', { state: s });
    else if (s.outside) this.scene.start('Map', { state: s, tile: s.outside });
    else this.scene.start('Grow', { state: s });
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
