import Phaser from 'phaser';
import * as L from '../game/ledger';
import { saveGame } from '../game/save';
import type { GameState } from '../game/types';
import { Button } from '../ui/Button';
import { playSound } from '../ui/sound';
import { ART_SCALE, crisp, loadSharedArt } from '../ui/pixel';
import { C, SANS, SERIF } from '../ui/theme';
import './ledger.css';

// Your uncle's ledger, open on the desk (Andrew, 30 Dec). Three ways in:
//  - 'opening': a new game starts here (his totals, then naming your business);
//  - 'page': a page you've just earned, opened by the cabin when you're in it;
//  - 'browse': every page found so far, from the Mycopedia.
// The words are in src/data/ledger.json. The clock pauses while it's open.

type Mode = 'opening' | 'page' | 'browse';
interface Data { s: GameState; mode: Mode; pageId?: string; done?: () => void }

const INK = '#4a2f1f';
const SOFT = '#7a5a40';
const RED = '#9a3a2a';
const LEFT = 84, RIGHT = 516, PAGE_W = 352;
const W = L.LEDGER.words;
const money = (n: number) => `$${n.toLocaleString('en-US')}`;

export class LedgerScene extends Phaser.Scene {
  private s!: GameState;
  private mode: Mode = 'browse';
  private pageId?: string;
  private done?: () => void;
  private at = 0; // the spread on screen
  private box?: HTMLInputElement;
  private boxAt = { x: 0, y: 0, w: 0, h: 0 };
  private idea = 0;

  constructor() {
    super('Ledger');
  }

  init(data: Data) {
    this.s = data.s;
    this.mode = data.mode;
    this.pageId = data.pageId;
    this.done = data.done;
    this.at = 0;
    this.idea = 0;
    this.box = undefined;
  }

  preload() {
    loadSharedArt(this);
    if (!this.textures.exists('fieldguide-page')) this.load.image('fieldguide-page', 'assets/pixel/fieldguide-page.png');
  }

  create() {
    crisp(this, ['fieldguide-page', 'ui-kit', 'ui-icons', 'ui-arrows']);
    const refit = () => this.placeBox();
    this.scale.on('resize', refit);
    window.addEventListener('resize', refit);
    this.events.once('shutdown', () => {
      this.scale.off('resize', refit);
      window.removeEventListener('resize', refit);
      this.dropBox();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.mode !== 'opening' && this.close());
    this.draw();
    playSound('page');
  }

  // ---------- Drawing ----------

  private draw() {
    this.dropBox();
    this.children.removeAll(true);
    this.add.rectangle(0, 0, 960, 540, 0x1b1410, 1).setOrigin(0).setInteractive();
    this.add.image(0, 0, 'fieldguide-page').setOrigin(0).setScale(ART_SCALE);
    if (this.mode === 'opening') {
      if (this.at === 0) this.drawTotals();
      else this.drawNaming(true);
    } else if (this.mode === 'page') {
      const p = L.page(this.pageId!);
      if (!p) return this.close();
      this.drawEntry(p);
      new Button(this, 730, 478, 190, 50, W.close, () => this.close());
    } else this.drawBrowse();
  }

  private turn(to: number) {
    this.at = to;
    playSound('page');
    this.draw();
  }

  /** The start of the story: thirty years of money, and $5 left. */
  private drawTotals() {
    const o = L.LEDGER.opening;
    this.title(W.title);
    this.totals(o.heading, o.earned, o.spent);
    this.words(LEFT, 300, o.note, 19, SOFT);
    this.words(RIGHT, 58, o.intro, 19, INK, 390);
    new Button(this, 40, 478, 130, 50, W.skip, () => this.finish(''), C.plain, C.plainEdge);
    new Button(this, 760, 478, 160, 50, W.next, () => this.turn(1));
  }

  private drawNaming(first: boolean) {
    this.title(W.title);
    this.words(LEFT + 14, 112, L.LEDGER.opening.last, 19, INK, 150, PAGE_W - 24);
    this.words(LEFT, 300, first ? '' : this.yours(), 19, SOFT);
    this.words(RIGHT, 58, first ? W.namePrompt : W.renamePrompt, 21, INK, 80);
    this.addBox(RIGHT, 134, PAGE_W, 50, first ? '' : this.s.company ?? '');
    new Button(this, RIGHT, 200, 190, 48, W.idea, () => {
      const list = L.LEDGER.nameIdeas;
      if (this.box) this.box.value = list[this.idea++ % list.length];
    }, C.plain, C.plainEdge);
    if (first) {
      new Button(this, 40, 478, 130, 50, W.back, () => this.turn(0), C.plain, C.plainEdge);
      new Button(this, 690, 478, 230, 50, W.start, () => this.finish(this.box?.value ?? ''));
    } else {
      new Button(this, 40, 478, 130, 50, W.back, () => this.turn(0), C.plain, C.plainEdge);
      new Button(this, 720, 478, 200, 50, W.save, () => {
        L.setCompany(this.s, this.box?.value.trim() || this.s.company || '');
        saveGame(this.s);
        this.turn(0);
      });
    }
  }

  private drawEntry(p: L.LedgerPage) {
    this.title(p.title);
    this.totals(p.date, p.earned, p.spent);
    this.words(RIGHT, 58, p.text, 19, INK, 390);
  }

  /** From the Mycopedia: the opening totals first, then each page found. The last spread renames the business. */
  private drawBrowse() {
    const found = L.foundPages(this.s);
    const o = L.LEDGER.opening;
    if (this.at < 0) return this.drawNaming(false);
    if (this.at === 0) {
      this.title(W.title);
      this.totals(o.heading, o.earned, o.spent);
      this.words(LEFT, 300, o.note, 19, SOFT);
      this.words(RIGHT, 58, `${this.yours()}\n\n${o.last}`, 19, INK, 300);
      new Button(this, RIGHT, 380, PAGE_W, 48, W.rename, () => this.turn(-1), C.plain, C.plainEdge);
    } else this.drawEntry(found[this.at - 1]);
    new Button(this, 40, 478, 64, 50, '◀', () => this.turn(this.at - 1)).setEnabled(this.at > 0);
    new Button(this, 114, 478, 64, 50, '▶', () => this.turn(this.at + 1)).setEnabled(this.at < found.length);
    this.add.text(196, 503, W.count.replace('{n}', String(this.at + 1)).replace('{of}', String(L.LEDGER.pages.length + 1)), {
      fontFamily: SANS, fontSize: '17px', color: '#fbe9d0', stroke: '#2c1a10', strokeThickness: 4,
    }).setOrigin(0, 0.5);
    new Button(this, 730, 478, 190, 50, W.close, () => this.close());
  }

  private yours() {
    return W.yours.replace('{company}', this.s.company ?? '').replace('{money}', money(this.s.totalEarned));
  }

  private title(t: string) {
    this.add.text(LEFT + 24, 46, L.pixelWords(t), { fontFamily: SERIF, fontSize: '26px', color: INK }).fitLines(1, 18);
  }

  /** The ruled box on the left page: earned, spent, and the five dollars that are always left. */
  private totals(heading: string, earned: number, spent: number) {
    this.add.text(LEFT + 14, 106, L.pixelWords(heading), { fontFamily: SERIF, fontSize: '19px', color: SOFT }).fitLines(1, 15);
    const row = (y: number, label: string, n: number, color: string, size = 21) => {
      this.add.text(LEFT + 14, y, label, { fontFamily: SERIF, fontSize: `${size}px`, color });
      this.add.text(LEFT + PAGE_W - 14, y, money(n), { fontFamily: SERIF, fontSize: `${size}px`, color }).setOrigin(1, 0);
    };
    row(140, W.earned, earned, INK);
    row(172, W.spent, spent, INK);
    this.add.rectangle(LEFT + 14, 206, PAGE_W - 28, 2, 0x7a5a40).setOrigin(0);
    row(218, W.left, earned - spent, RED, 25);
  }

  private words(x: number, y: number, t: string, size: number, color: string, room = 170, w = PAGE_W) {
    const text = this.add.text(x, y, t, { fontFamily: SANS, fontSize: `${size}px`, color, wordWrap: { width: w }, lineSpacing: 5 });
    while (text.height > room && size > 14) text.setFontSize(--size);
    return text;
  }

  // ---------- Typing a name: an ordinary web page box laid over the book, so phones bring up their keyboard ----------

  private addBox(x: number, y: number, w: number, h: number, value: string) {
    const b = document.createElement('input');
    b.type = 'text';
    b.className = 'ledger-name';
    b.maxLength = L.LEDGER.nameMax;
    b.placeholder = W.nameHint;
    b.setAttribute('aria-label', W.namePrompt);
    b.autocomplete = 'off';
    b.enterKeyHint = 'done';
    b.value = value;
    // Typing W, A, S, D, or a space is typing, not walking about
    for (const ev of ['keydown', 'keyup', 'keypress'] as const) b.addEventListener(ev, (e) => {
      e.stopPropagation();
      if (ev === 'keydown' && e.key === 'Enter') b.blur();
    });
    for (const ev of ['mousedown', 'mouseup', 'touchstart', 'touchend']) b.addEventListener(ev, (e) => e.stopPropagation());
    this.box = b;
    this.boxAt = { x, y, w, h };
    this.placeBox();
  }

  private placeBox() {
    const b = this.box;
    if (!b) return;
    const home = document.fullscreenElement ?? document.body;
    if (b.parentElement !== home) home.append(b);
    const r = this.game.canvas.getBoundingClientRect(), k = r.width / this.scale.width, a = this.boxAt;
    b.style.left = `${r.left + a.x * k}px`;
    b.style.top = `${r.top + a.y * k}px`;
    b.style.width = `${a.w * k}px`;
    b.style.height = `${a.h * k}px`;
    b.style.fontSize = `${Math.max(16, 22 * k)}px`; // under 16px, iPhones zoom the page in
  }

  private dropBox() {
    this.box?.remove();
    this.box = undefined;
  }

  // ---------- Leaving ----------

  private finish(name: string) {
    L.setCompany(this.s, name);
    delete this.s.ledger!.opening;
    saveGame(this.s);
    this.close();
  }

  private close() {
    playSound('page');
    const done = this.done;
    this.scene.stop();
    this.game.events.emit('cards-closed'); // the screen underneath shows the new name
    done?.();
  }
}

/** Opens the ledger over a screen. */
export function openLedger(scene: Phaser.Scene, s: GameState, mode: Mode, pageId?: string) {
  if (scene.scene.isActive('Ledger')) return;
  scene.scene.launch('Ledger', { s, mode, pageId } satisfies Data);
  scene.scene.bringToTop('Ledger');
}

/** In the cabin, with nothing else open: the book opens at whatever is waiting. True if it opened. */
export function openWaiting(scene: Phaser.Scene, s: GameState): boolean {
  const what = L.waiting(s);
  if (!what) return false;
  openLedger(scene, s, what, what === 'page' ? L.takePage(s) : undefined);
  saveGame(s);
  return true;
}
