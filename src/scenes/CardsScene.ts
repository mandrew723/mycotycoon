import Phaser from 'phaser';
import * as Sig from '../game/signature';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { ART_SCALE, CARE_ICON, ICON, UI, crisp, framePanel } from '../ui/pixel';
import { saveGame } from '../game/save';
import { attentionList, isCabinRoom, kitsInStock, roomsOwned, species, spotTag, spotsIn, stageLabel, supplies } from '../game/growLogic';
import type { Attention } from '../game/growLogic';
import * as K from '../game/catalog';
import { FORAGE, speciesName } from '../game/forage';
import * as FG from '../game/fieldguide';
import * as Fa from '../game/fantastic';
import { hoursText } from '../game/economy';
import { activeOrder, orderShort } from '../game/orders';
import * as Goals from '../game/goals';
import * as Isle from '../game/island';
import * as Land from '../game/land';
import * as Guide from '../game/guide';
import { noOrdersText, orderRows } from '../game/ordersBoard';
import { auditNotices } from '../game/towns';
import type { GameState } from '../game/types';
import { showPopup } from './PopupScene';
import * as Harbour from '../game/harbour';
import { drawBadge, drawRibbon } from '../ui/goalArt';
import { MOLD, PIXEL_SHEETS, bagLook, loadBagSheets } from '../ui/bagArt';
import { openLedger } from './LedgerScene';
import menu from '../data/kitsMenu.json';

// Two picture-card screens shown on top of whichever screen is open:
//  - the Pocket Field Guide (it replaced the mushroom catalog, Andrew 20 Dec);
//  - the basket: each mushroom you can sell, with its art and how much you have.
// The rules (what counts as discovered, prices) are in src/game/catalog.ts. The clock pauses while it's open.

type Mode = 'basket' | 'kits' | 'goals' | 'badges' | 'orders' | 'notebook' | 'journey' | 'fieldguide' | 'caveair' | 'ledger';
/** "300 g" or "6 kg" */
const amount = (g: number) => (g >= 1000 ? `${Math.round(g / 100) / 10} kg` : `${g} g`);
const PER_PAGE = 10; // 5 across, 2 down (the Kits menu has its own: KM.perPage)
const CARD_W = 164;
const CARD_H = 180;
const GAP = 10;
const LEFT = 48;
const TOP = 90;
const INK = '#4a2f1f';
const INK_SOFT = '#7a5a40';
const SHADOW = 0x3a2a20;

// The Your Kits menu (Kits tab and Growing tab). Words and numbers are in src/data/kitsMenu.json.
// The game is 960x540 and shrinks to fit a phone (about 0.7x sideways), so in this menu NOTHING may be under 16px:
// if a line doesn't fit, shorten the words in the data file, don't shrink the text.
const KM = {
  cols: 4, perPage: 8, cardW: 204, cardH: 170, gapX: 16, gapY: 8, left: 48, top: 108, // 4 across, 2 down; ends at y 456, above Close (462)
  nameSize: 18, lineSize: 16, countSize: 24, minSize: 16,
  artSize: 96, // a 48px mushroom picture drawn at 2x
  green: '#2f6a2f', red: '#9a2f1f', chip: 0x2a1a12,
};
type KitsTab = 'kits' | 'growing';

export class CardsScene extends Phaser.Scene {
  private mode: Mode = 'fieldguide';
  private s!: GameState;
  private page = 0;
  private pile?: string; // the mushroom whose grades are open over the basket
  private kitsTab: KitsTab = 'kits';
  private building = 'cabin';
  private caveId?: Fa.CaveId; // the made-up mushroom open on the Cave air page (undefined = all five)
  private guidePage?: number; // the field guide page being read (undefined = the list of pages)

  constructor() {
    super('Cards');
  }

  init(data: { mode: Mode; s: GameState; focus?: string }) {
    this.mode = data.mode;
    this.s = data.s;
    this.page = 0;
    this.pile = undefined;
    this.caveId = data.focus as Fa.CaveId | undefined;
    this.guidePage = undefined;
    this.tabScroll = 0;
    this.tabDrag = undefined;
    this.kitsTab = 'kits'; // the menu always opens on the Kits tab
    this.building = this.s.inside?.startsWith('shed') ? 'shed' : this.s.inside ?? 'cabin'; // opens on the building you're standing in
    this.message = '';
  }

  preload() {
    for (const key of K.allArt()) if (!this.textures.exists(key)) this.load.image(key, `assets/pixel/${key}.png`);
    loadBagSheets(this);
    if (!this.textures.exists('ui-supplies')) this.load.spritesheet('ui-supplies', 'assets/pixel/ui-supplies.png', { frameWidth: 48, frameHeight: 48 });
    if (!this.textures.exists('ui-ribbons')) this.load.spritesheet('ui-ribbons', 'assets/pixel/ui-ribbons.png', { frameWidth: 16, frameHeight: 16 });
    // The Pocket Field Guide: the book (art #70) and its open pages (art #71)
    if (!this.textures.exists('item-field-guide')) this.load.image('item-field-guide', 'assets/pixel/item-field-guide.png');
    if (!this.textures.exists('fieldguide-page')) this.load.image('fieldguide-page', 'assets/pixel/fieldguide-page.png');
  }

  create() {
    crisp(this, [...K.allArt(), 'ui-care', 'ui-ribbons', 'item-field-guide', 'fieldguide-page', ...PIXEL_SHEETS.map(([k]) => k), ...(this.textures.exists('ui-supplies') ? ['ui-supplies'] : [])]);
    this.events.once('shutdown', () => this.game.events.emit('cards-closed'));
    Guide.mark(this.s, 'opened_cards');
    if (FG.hasFieldGuide(this.s)) Guide.mark(this.s, 'opened_guide'); // closes the "Your own field guide" card
    this.draw();
    // Swipe or drag the tab row sideways (phone and mouse)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const d = this.tabDrag;
      if (!d || p.y < 14 || p.y > 74 || p.x < d.viewX || p.x > d.viewX + d.viewW) return;
      this.swipe = { down: true, startX: p.x, startScroll: d.scroll() };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const d = this.tabDrag;
      if (!d || !this.swipe.down) return;
      if (Math.abs(p.x - this.swipe.startX) > 8) d.setDragged();
      if (d.isDragged()) d.move(this.swipe.startScroll - (p.x - this.swipe.startX));
    });
    this.input.on('pointerup', () => {
      this.swipe.down = false;
      this.time.delayedCall(0, () => this.tabDrag?.clear());
    });
    const close = () => this.scene.stop();
    this.input.keyboard?.once('keydown-ESC', close);
  }

  private draw() {
    this.children.removeAll(true);
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    // An open field guide page is drawn as the open book itself (fieldguide-page art #71), filling the screen
    const book = this.bookOpen();
    if (book) this.add.image(0, 0, 'fieldguide-page').setOrigin(0).setScale(ART_SCALE);
    else framePanel(this, 24, 16, 912, 508);
    if (this.mode === 'goals') this.drawGoals();
    else if (this.mode === 'badges') this.drawBadges();
    else if (this.mode === 'orders') this.drawOrders();
    else if (this.mode === 'notebook') this.drawNotebook();
    else if (this.mode === 'kits') this.drawKits();
    else if (this.mode === 'journey') this.drawJourney();
    else if (this.mode === 'fieldguide') this.drawFieldGuide();
    else if (this.mode === 'caveair') this.drawCaveAir();
    else this.drawBasket();
    // The name of the book hangs over every one of its pages (Andrew, 30 Dec)
    if (this.mode !== 'basket' && this.mode !== 'kits') {
      framePanel(this, 376, -14, 208, 46);
      this.add.text(480, 10, 'Mycopedia', { fontFamily: SERIF, fontSize: '19px', color: hex(C.cream) }).setOrigin(0.5);
    }
    if (book) return; // the book page has its own buttons along the bottom
    if (this.mode !== 'basket' && this.mode !== 'kits') this.tabs();
    new Button(this, 776, 462, 140, 50, 'Close', () => this.scene.stop());
    // A tapped mushroom's grades open over the basket, buttons and all
    const open = this.mode === 'basket' && this.pile ? K.basketCards(this.s).find((c) => c.id === this.pile && !c.unconfirmed) : undefined;
    if (open) this.drawPiles(open);
  }

  /** True while a field guide page is open and the open-book picture is there to draw it on. */
  private bookOpen(): boolean {
    return this.mode === 'fieldguide' && this.guidePage !== undefined && FG.hasFieldGuide(this.s) && this.textures.exists('fieldguide-page');
  }

  /** Tabs to flip between the Mycopedia's pages (the Catalog tab was folded into the Field guide, Andrew 20 Dec). */
  private tabs() {
    const waiting = Goals.rewardsWaiting(this.s);
    const open = orderRows(this.s).length + (Sig.menuOrder(this.s) ? 1 : 0) + (Harbour.bookings(this.s) ? 1 : 0);
    const list: [Mode, string][] = [['fieldguide', 'Field guide'], ['orders', open ? `Orders (${open})` : 'Orders'], ['goals', waiting ? `Goals (${waiting})` : 'Goals'], ['badges', 'Badges'], ['journey', 'Journey'], ['notebook', 'Notebook'], ['ledger', 'Ledger']];
    if (Fa.chamberOpen(this.s)) list.splice(1, 0, ['caveair', 'Cave air']);
    // More tabs will keep coming, so the row scrolls: ◀ ▶ arrows, or drag/swipe it sideways (Andrew, 20 Dec).
    const STEP = list.length === 8 ? 81 : 92, TAB_W = STEP - 2, FULL_X = 36, FULL_W = 664;
    const total = list.length * STEP - (STEP - TAB_W);
    const scrolls = total > FULL_W;
    const viewX = scrolls ? FULL_X + 40 : FULL_X;
    const viewW = scrolls ? FULL_W - 80 : FULL_W;
    const maxScroll = Math.max(0, total - viewW);
    // Keep the open tab in view
    const at = list.findIndex(([m]) => m === this.mode) * STEP;
    if (at < this.tabScroll) this.tabScroll = at;
    else if (at + TAB_W > this.tabScroll + viewW) this.tabScroll = at + TAB_W - viewW;
    this.tabScroll = Phaser.Math.Clamp(this.tabScroll, 0, maxScroll);

    const strip = this.add.container(viewX - this.tabScroll, 0);
    const maskG = this.make.graphics({ x: 0, y: 0 }, false);
    maskG.fillStyle(0xffffff).fillRect(viewX - 2, 0, viewW + 4, 80);
    strip.setMask(maskG.createGeometryMask());
    let dragged = false;
    this.tabDrag = undefined;
    strip.once('destroy', () => maskG.destroy());
    const inView = (i: number) => i * STEP - this.tabScroll >= -4 && i * STEP + TAB_W - this.tabScroll <= viewW + 4 + 2;
    list.forEach(([mode, label], i) => {
      const b = new Button(this, i * STEP, 31, TAB_W, 34, label, () => {
        if (dragged || !inView(i) && scrolls) return; // a swipe isn't a tap, and half-hidden tabs stay shut
        if (this.mode === mode) return;
        if (mode === 'ledger') { // your uncle's book is a screen of its own
          openLedger(this, this.s, 'browse');
          this.scene.stop();
          return;
        }
        this.mode = mode;
        this.sailing = false;
        this.page = 0;
        this.guidePage = undefined;
        this.caveId = undefined;
        this.message = '';
        this.draw();
      }, mode === this.mode ? C.button : C.plain, C.plainEdge);
      b.setAlpha(mode === this.mode ? 1 : 0.75);
      strip.add(b);
    });
    if (!scrolls) return;
    const move = (to: number) => { this.tabScroll = Phaser.Math.Clamp(to, 0, maxScroll); strip.x = viewX - this.tabScroll; refresh(); };
    const left = new Button(this, FULL_X, 31, 36, 34, '◀', () => move(this.tabScroll - STEP * 2), C.plain, C.plainEdge);
    const right = new Button(this, FULL_X + FULL_W - 36, 31, 36, 34, '▶', () => move(this.tabScroll + STEP * 2), C.plain, C.plainEdge);
    const refresh = () => { left.setEnabled(this.tabScroll > 0); right.setEnabled(this.tabScroll < maxScroll); };
    refresh();
    this.tabDrag = { viewX, viewW, move, isDragged: () => dragged, clear: () => { dragged = false; }, setDragged: () => { dragged = true; }, scroll: () => this.tabScroll };
  }

  private tabScroll = 0;
  /** Set while the tab row is wide enough to scroll; the swipe handlers in create() use it. */
  private tabDrag?: { viewX: number; viewW: number; move: (to: number) => void; isDragged: () => boolean; clear: () => void; setDragged: () => void; scroll: () => number };
  private swipe = { down: false, startX: 0, startScroll: 0 };
  private message = '';

  /** The Journey page: the next step to take, then every milestone and town welcome so far (newest first). Works with tips turned off. */
  private drawJourney() {
    const s = this.s;
    const { next, rows } = Guide.journey(s);
    this.heading('Journey', 'Where you are, and where you\'ve been.', 660);
    framePanel(this, 48, 88, 864, 106, UI.paperPanel);
    this.add.text(70, 106, 'Next step', { fontFamily: SERIF, fontSize: '18px', color: '#8a4a10' });
    const nextT = this.add.text(70, 130, next ?? Guide.GUIDE_TEXT.caughtUp, { fontFamily: SANS, fontSize: '16px', color: INK, wordWrap: { width: 828 }, lineSpacing: 2 });
    while (nextT.height > 42 && nextT.style.fontSize !== '12px') nextT.setFontSize(parseInt(String(nextT.style.fontSize), 10) - 1);
    const PER = 2, ROW = 134; // tall enough that the words sit inside the paper's border lines
    const pages = Math.max(1, Math.ceil(rows.length / PER));
    this.page = Math.min(this.page, pages - 1);
    if (pages > 1) {
      new Button(this, 740, 28, 80, 46, '◀', () => { this.page--; this.draw(); }).setEnabled(this.page > 0);
      new Button(this, 828, 28, 80, 46, '▶', () => { this.page++; this.draw(); }).setEnabled(this.page < pages - 1);
    }
    if (!rows.length) this.add.text(480, 300, 'Nothing yet. Milestones you pass will be listed here.', { fontFamily: SANS, fontSize: '16px', color: hex(C.tan) }).setOrigin(0.5);
    rows.slice(this.page * PER, (this.page + 1) * PER).forEach((r, i) => {
      const y = 196 + i * ROW;
      framePanel(this, 48, y, 864, ROW - 4, UI.paperPanel);
      this.add.text(70, y + 20, `Day ${r.day} · ${r.name}`, { fontFamily: SERIF, fontSize: '17px', color: INK });
      if (r.text) {
        const t = this.add.text(70, y + 48, r.text, { fontFamily: SANS, fontSize: '16px', color: INK_SOFT, wordWrap: { width: 790 } });
        while (t.height > 62 && parseInt(String(t.style.fontSize), 10) > 12) t.setFontSize(parseInt(String(t.style.fontSize), 10) - 1);
      }
      if (r.welcome) {
        new Button(this, 912 - 168, y + 18, 144, 48, Guide.GUIDE_TEXT.welcomeButtons.readAgain, () => {
          // The clock is already stopped while this screen is open
          const w = Guide.welcomeById(s, r.id);
          if (w) showPopup(this, w.name, w.pages.map((p) => `${p.title}\n${p.text}`).join('\n\n'), 17);
        }, C.activity, C.activityEdge);
      }
    });
    if (s.guide?.off) this.footer('Tips and milestone cards are turned off for this game, but this page still works.', 700);
  }

  /** The Cave air page: the five made-up mushrooms, and the clues to each (src/data/fantastic.json). */
  private drawCaveAir() {
    const s = this.s, w = Fa.CAVE.words;
    if (this.caveId) return this.drawCaveClues(this.caveId);
    this.add.text(480, 84, w.pageIntro, { fontFamily: SANS, fontSize: '18px', color: hex(C.cream) }).setOrigin(0.5, 0);
    Fa.CAVE_IDS.forEach((id, i) => {
      const x = LEFT + i * (CARD_W + GAP), y = 116, h = 296, cx = x + CARD_W / 2;
      const found = Fa.foundWild(s, id), n = Fa.cluesHave(s, id).length, done = Fa.solved(s, id);
      framePanel(this, x, y, CARD_W, h, UI.paperPanel);
      const img = this.add.image(cx, y + 10, K.artFor(id)!).setOrigin(0.5, 0).setScale(ART_SCALE);
      if (!found) img.setTintFill(SHADOW).setAlpha(0.8);
      const line = (yy: number, text: string, color: string, font = SANS, size = 16) =>
        this.add.text(cx, y + yy, text, { fontFamily: font, fontSize: `${size}px`, color, align: 'center', wordWrap: { width: CARD_W - 30 } }).setOrigin(0.5, 0);
      line(108, found ? speciesName(id) : '???', INK, SERIF, 17).fitLines(2, 14);
      line(150, Fa.mushroom(id).town, INK_SOFT);
      const GREEN = '#2f6a2f';
      line(180, found ? '✓ Found wild' : 'Not found yet', found ? GREEN : INK_SOFT);
      line(204, n === 3 ? '✓ 3 of 3 clues' : `${n} of 3 clues`, n === 3 ? GREEN : INK_SOFT);
      line(228, done ? '✓ Puzzle solved' : 'Puzzle to solve', done ? GREEN : INK_SOFT);
      line(258, Fa.growStatus(s, id) || (Fa.puzzleReady(s, id) ? 'Puzzle ready!' : 'Tap for clues'), '#8a4a10').fitLines(1, 13);
      this.add.zone(x, y, CARD_W, h).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => { this.caveId = id; this.draw(); });
    });
    this.add.text(LEFT, 466, w.pageFooter, { fontFamily: SANS, fontSize: '15px', color: hex(C.tan), wordWrap: { width: 700 } });
  }

  /** One made-up mushroom: its clues, and where to look for the ones you're missing. */
  private drawCaveClues(id: Fa.CaveId) {
    const s = this.s, m = Fa.mushroom(id), found = Fa.foundWild(s, id);
    framePanel(this, 48, 84, 230, 370, UI.paperPanel);
    const img = this.add.image(163, 100, K.artFor(id)!).setOrigin(0.5, 0).setScale(ART_SCALE * 1.5);
    if (!found) img.setTintFill(SHADOW).setAlpha(0.8);
    let y = 254;
    const left = (text: string, size: number, color: string, font = SANS) => {
      const t = this.add.text(163, y, text, { fontFamily: font, fontSize: `${size}px`, color, align: 'center', wordWrap: { width: 190 } }).setOrigin(0.5, 0);
      y += t.height + 8;
    };
    left(found ? speciesName(id) : '???', 21, INK, SERIF);
    left(m.town, 16, INK_SOFT);
    left(found ? '✓ Found in the wild' : `Find one in the wild: ${m.find}.`, 16, found ? '#2f6a2f' : '#8a4a10');
    left(Fa.solved(s, id) ? '✓ Puzzle solved' : Fa.puzzleReady(s, id) ? 'Puzzle ready, in the deep chamber!' : `Puzzle: ${m.puzzle}`, 16, Fa.solved(s, id) ? '#2f6a2f' : INK_SOFT);
    const have = Fa.cluesHave(s, id).map((c) => c.id);
    m.clues.forEach((c, i) => {
      const yy = 84 + i * 125, got = have.includes(c.id);
      framePanel(this, 290, yy, 622, 120, UI.paperPanel);
      this.add.text(318, yy + 20, got ? c.from : `Clue ${i + 1}: not found yet`, { fontFamily: SERIF, fontSize: '18px', color: '#8a4a10' });
      this.add.text(318, yy + 45, got ? c.text : c.where, { fontFamily: SANS, fontSize: '16px', color: got ? INK : INK_SOFT, wordWrap: { width: 566 } }).fitLines(3, 13);
    });
    new Button(this, LEFT, 462, 200, 50, '◀ All five', () => { this.caveId = undefined; this.draw(); }, C.plain, C.plainEdge);
  }

  /** The notebook page: today's order, the latest news, and the field guide count. */
  private drawNotebook() {
    const s = this.s;
    this.heading('Notebook', 'Your news, your orders, and your finds.');
    const log = s.log.slice(0, 8).map((e) => `Day ${e.day}: ${e.text}`).join('\n\n');
    const order = orderShort(s);
    const text = this.add.text(LEFT, 96, `${order ? order + '\n\n' : ''}${log || 'Nothing written yet.'}`, {
      fontFamily: SANS, fontSize: '15px', color: hex(C.cream), wordWrap: { width: 830 }, lineSpacing: 2,
    });
    let size = 15;
    while (text.height > 350 && size > 11) text.setFontSize(--size);
    this.footer(FG.findsSummary(s), 700);
  }

  /** The Goals page: one row per track with its next target, a progress bar, its ribbon and a Collect button. */
  private drawGoals() {
    // "Sail to the island": one checklist, from your first made-up mushroom on (Q-81)
    const sail = !this.s.island && Land.farmOpen(this.s) && (Land.hasGrower(this.s) || !!this.s.land);
    if (sail && this.sailing) return this.drawSail();
    if (sail) {
      const done = Land.sailChecklist(this.s).filter((l) => l.done).length;
      new Button(this, 36, 462, 270, 50, `Sail to the island (${done}/9)`, () => { this.sailing = true; this.draw(); }, C.activity, C.activityEdge);
    }
    // Between two trips: what the mainland needs before the next part of the island opens
    const isle = this.s.island && Isle.between(this.s.island);
    if (isle && this.sailing) return this.drawNextTrip();
    if (isle) new Button(this, 36, 462, 270, 50, `Back to the island (${Isle.goalpost(this.s).filter((l) => l.done).length}/3)`, () => { this.sailing = true; this.draw(); }, C.activity, C.activityEdge);
    const rows = Goals.goalRows(this.s);
    const waiting = Goals.rewardsWaiting(this.s);
    this.heading('Goals', waiting ? `${waiting} reward${waiting === 1 ? '' : 's'} ready: tap Collect!` : 'Each goal has a next target, forever.');
    const W = 428, H = 86;
    rows.forEach((r, i) => {
      const x = LEFT - 8 + (i % 2) * (W + 12);
      const y = 92 + Math.floor(i / 2) * (H + 4);
      framePanel(this, x, y, W, H, UI.paperPanel);
      drawRibbon(this, x + 30, y + 44, r.ribbon);
      const right = r.collect ? 120 : 14;
      this.add.text(x + 56, y + 13, r.name + (r.ribbonName ? `  ·  ${r.ribbonName}` : ''), { fontFamily: SERIF, fontSize: '18px', color: INK });
      const ask = r.collect ? `Ready: ${r.collect.reward}` : r.done ? 'Every one found. Well done!' : `${r.ask}  →  ${r.nextReward}`;
      const askT = this.add.text(x + 56, y + 37, ask, { fontFamily: SANS, fontSize: '13px', color: r.collect ? '#8a4a10' : INK_SOFT, fontStyle: r.collect ? 'bold' : '' });
      let size = 13;
      while (askT.width > W - 56 - right && size > 10) askT.setFontSize(--size);
      if (askT.width > W - 56 - right) askT.setFontSize(9); // (the longest one: the Field guide's last ribbon)
      if (askT.width > W - 56 - right) askT.setWordWrapWidth(W - 56 - right);
      // Progress bar toward the next target
      const bw = W - 56 - right - 6;
      this.add.rectangle(x + 56, y + 63, bw, 13, 0x3a2a20, 0.25).setOrigin(0, 0.5);
      this.add.rectangle(x + 56, y + 63, Math.max(2, bw * r.fraction), 13, r.done ? C.gold : C.green, 1).setOrigin(0, 0.5);
      this.add.text(x + 56 + bw / 2, y + 63, r.progress, { fontFamily: SANS, fontSize: '12px', color: '#2c231e', fontStyle: 'bold' }).setOrigin(0.5);
      if (r.collect) {
        new Button(this, x + W - 116, y + 20, 104, 48, 'Collect', () => {
          this.message = Goals.collect(this.s, r.id);
          saveGame(this.s);
          this.draw();
        }, C.activity, C.activityEdge);
      }
    });
    const tip = 'Streak goals count your best run, so a broken streak never takes a ribbon away. Collect rewards any time.';
    if (!sail && !isle) this.footer(this.message || tip);
    else this.add.text(322, 466, this.message || 'Streak goals count your best run. Collect rewards any time.', { fontFamily: SANS, fontSize: '14px', color: hex(C.tan), wordWrap: { width: 430 }, lineSpacing: 2 });
  }

  private sailing = false;

  /** The goalpost before the next trip to the island. */
  private drawNextTrip() {
    this.heading('Back to the island', 'The mainland comes first.');
    framePanel(this, 180, 110, 600, 250, UI.paperPanel);
    const met = Isle.goalpostMet(this.s);
    this.add.text(204, 130, Isle.W(met ? 'sailOutReady' : 'nextTrip'), { fontFamily: SANS, fontSize: '16px', color: INK, wordWrap: { width: 552 }, lineSpacing: 3 });
    Isle.goalpost(this.s).forEach((l, i) => this.add.text(204, 196 + i * 48, `${l.done ? '✔' : '☐'} ${l.text}`, { fontFamily: SANS, fontSize: '16px', color: l.done ? '#2f6a2f' : INK, wordWrap: { width: 552 } }));
    new Button(this, 36, 462, 270, 50, 'Back to goals', () => { this.sailing = false; this.draw(); }, C.plain, C.plainEdge);
  }

  private drawSail() {
    this.heading('Sail to the island', 'Get the farm running without you.');
    framePanel(this, 180, 100, 600, 344, UI.paperPanel);
    Land.sailChecklist(this.s).forEach((l, i) => {
      this.add.text(202, 110 + i * 22, `${l.done ? '✔' : '☐'} ${l.text}`, { fontFamily: SANS, fontSize: '14px', color: l.done ? '#2f6a2f' : INK, wordWrap: { width: 560 } });
    });
    const why = this.s.land?.missing ?? [];
    const note = why.length
      ? `Last day didn't count:\n${why.slice(0, 3).map((w) => `• ${w}`).join('\n')}${why.length > 3 ? `\n…and ${why.length - 3} more.` : ''}`
      : "A day counts if your team could have handled it without you. Helping out never costs you a day.";
    const t = this.add.text(202, 326, note, { fontFamily: SANS, fontSize: '13px', color: why.length ? '#8a4a10' : INK_SOFT, wordWrap: { width: 556 }, lineSpacing: 2 });
    for (let size = 13; t.height > 94 && size > 9;) t.setFontSize(--size);
    new Button(this, 36, 462, 270, 50, 'Back to goals', () => { this.sailing = false; this.draw(); }, C.plain, C.plainEdge);
  }

  private menuOrderCard(x: number, y: number, w: number) {
    const order = Sig.menuOrder(this.s)!;
    const left = order.dueDay - this.s.day;
    this.add.text(x + 18, y + 14, 'Bea · Cinder Ridge', { fontFamily: SERIF, fontSize: '19px', color: INK });
    this.add.text(x + w - 18, y + 16, `Pays about $${Sig.orderPayNow(this.s)}`, { fontFamily: SERIF, fontSize: '17px', color: '#6a3f1f' }).setOrigin(1, 0);
    this.add.text(x + 18, y + 40, `Tasting menu  ·  due ${Sig.SIG.weekly.dueWeekday} (day ${order.dueDay}), ${left <= 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`}`, { fontFamily: SANS, fontSize: '14px', color: left <= 1 ? '#8a4a10' : INK_SOFT });
    Sig.checklist(this.s).forEach((l, i) => this.add.text(x + 18 + [0, 230, 566][i], y + 66, `${l.done ? '✔' : '☐'} ${l.text}`, { fontFamily: SANS, fontSize: '13px', color: l.done ? '#2f6a2f' : INK, wordWrap: { width: [200, 326, 260][i] } }));
    this.add.text(x + 18, y + 90, "Hand it in at the lodge, under Bea's menu.", { fontFamily: SANS, fontSize: '12px', color: INK_SOFT });
  }

  /** Pink Night on Tess's terrace: when it is, and a button that lists what the guests are hoping for. */
  private pinkNightCard(x: number, y: number, w: number) {
    const n = Harbour.HARBOUR.night, b = Harbour.bookings(this.s)!;
    this.add.text(x + 18, y + 14, `${n.name} · Saltmere`, { fontFamily: SERIF, fontSize: '19px', color: INK });
    this.add.text(x + w - 18, y + 16, `Pays up to $${n.love * b.guests.length + n.fullHouse}`, { fontFamily: SERIF, fontSize: '17px', color: '#6a3f1f' }).setOrigin(1, 0);
    this.add.text(x + 18, y + 46, Harbour.terraceLine(this.s), { fontFamily: SANS, fontSize: '15px', color: INK, wordWrap: { width: w - 250 }, lineSpacing: 3 });
    new Button(this, x + w - 208, y + 52, 190, 50, 'Read the wishes', () => showPopup(this, n.name, b.guests.map((g) => `${g.who}\n"${g.says}"`).join('\n\n'), 17), C.button, C.buttonEdge);
  }

  /** The badge collection. */
  private drawBadges() {
    const cards = Goals.badgeCards(this.s);
    const have = cards.filter((c) => c.earned).length;
    this.heading('Badges', `${have} of ${cards.length} earned.`);
    this.paged(cards).forEach((c, i) => {
      const { x, y } = this.card(i, null);
      drawBadge(this, x + CARD_W / 2, y + 46, c.earned);
      if (c.hidden) this.add.text(x + CARD_W / 2, y + 46, '?', { fontFamily: SERIF, fontSize: '30px', color: INK_SOFT }).setOrigin(0.5);
      this.line(x, y + 100, c.name, 17, c.earned ? INK : INK_SOFT, SERIF);
      this.add.text(x + CARD_W / 2, y + 124, c.about, { fontFamily: SANS, fontSize: '12px', color: INK_SOFT, align: 'center', wordWrap: { width: CARD_W - 24 } }).setOrigin(0.5, 0);
    });
    this.footer('Badges are earned once and kept for good: special finds, new towns, big sales, and more.');
  }

  /**
   * The Orders page (Andrew, 19 Dec): every open order with what you have in the basket, what's on its way from the bags
   * you're growing, and what's still left to grow. The numbers come from src/game/ordersBoard.ts.
   */
  private drawOrders() {
    const rows = orderRows(this.s);
    // Bea's tasting menu is a mix of three things, so it has a card of its own
    const bea = Sig.menuOrder(this.s);
    const night = Harbour.bookings(this.s); // Pink Night: guests with wishes, not an order for one mushroom
    const count = rows.length + (bea ? 1 : 0) + (night ? 1 : 0);
    this.heading('Orders', count ? `${count} order${count === 1 ? '' : 's'} waiting. Mushrooms kept back for orders are never sold by accident.` : 'No orders right now.');
    if (!count) {
      this.add.text(480, 250, noOrdersText(this.s), { fontFamily: SANS, fontSize: '17px', color: hex(C.tan), align: 'center', wordWrap: { width: 700 }, lineSpacing: 6 }).setOrigin(0.5);
      this.footer('Orders come from townsfolk. Only mushrooms you grew count, not wild finds.');
      return;
    }
    const W = 864, H = 120;
    const shown = this.paged([...rows, ...(bea ? ['bea' as const] : []), ...(night ? ['night' as const] : [])]);
    shown.forEach((r, i) => {
      const x = 48, y = 92 + i * (H + 2);
      framePanel(this, x, y, W, H, UI.paperPanel);
      if (r === 'bea') return this.menuOrderCard(x, y, W);
      if (r === 'night') return this.pinkNightCard(x, y, W);
      this.add.text(x + 18, y + 14, `${r.from} · ${r.town}`, { fontFamily: SERIF, fontSize: '19px', color: INK });
      this.add.text(x + W - 18, y + 16, `Pays ${r.payText}`, { fontFamily: SERIF, fontSize: '17px', color: '#6a3f1f' }).setOrigin(1, 0);
      const urgent = r.daysLeft <= 1;
      this.add.text(x + 18, y + 38, `${amount(r.grams)} of ${r.speciesName.toLowerCase()}, ${r.gradeText}  ·  due ${r.dueText}`, { fontFamily: SANS, fontSize: '14px', color: urgent ? '#8a4a10' : INK_SOFT, fontStyle: urgent ? 'bold' : '' });
      // Bar: green = in the basket, gold = on its way from what's growing
      const bw = 520, by = y + 64;
      this.add.rectangle(x + 18, by, bw, 14, 0x3a2a20, 0.25).setOrigin(0, 0.5);
      const haveW = bw * Math.min(1, r.have / r.grams);
      const wayW = bw * Math.min(1 - Math.min(1, r.have / r.grams), r.onTheWay / r.grams);
      if (haveW > 0) this.add.rectangle(x + 18, by, Math.max(2, haveW), 14, C.green, 1).setOrigin(0, 0.5);
      if (wayW > 0) this.add.rectangle(x + 18 + haveW, by, Math.max(2, wayW), 14, C.gold, 1).setOrigin(0, 0.5);
      this.add.text(x + 18 + bw + 12, by, r.stillToGrow > 0 ? `${amount(r.stillToGrow)} still to grow` : r.have >= r.grams ? 'Ready to deliver' : 'Covered', { fontFamily: SANS, fontSize: '15px', color: r.stillToGrow > 0 ? '#8a4a10' : '#2f6a2f', fontStyle: 'bold' }).setOrigin(0, 0.5);
      const way = r.onTheWay ? `${amount(r.onTheWay)} growing now and ready in time` : 'nothing growing that will be ready in time';
      this.add.text(x + 18, y + 73, `In your basket: ${amount(r.have)}  ·  ${way}${r.late ? ` (another ${amount(r.late)} will be late)` : ''}`, { fontFamily: SANS, fontSize: '13px', color: INK });
      this.add.text(x + 18, y + 88, r.note, { fontFamily: SANS, fontSize: '12px', color: INK_SOFT, wordWrap: { width: W - 36 } });
    });
    const audits = auditNotices(this.s);
    this.footer(audits.length ? `${audits.join(' ')}` : 'Green is in your basket, gold is growing and ready in time (one pick per bag). Only mushrooms you grew count.', 700);
  }

  /** From the basket, jump to the Orders page: it's where you work out whether you have enough. */
  private ordersButton() {
    const n = orderRows(this.s).length;
    new Button(this, 616, 462, 150, 50, n ? `Orders (${n})` : 'Orders', () => { this.mode = 'orders'; this.page = 0; this.message = ''; this.draw(); });
  }

  private heading(title: string, sub: string, x = this.mode === 'basket' || this.mode === 'kits' ? 480 : 720) {
    // The Mycopedia pages share one title, drawn in draw(); only the basket shows its own
    if (this.mode === 'basket') this.add.text(x, 30, title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    this.add.text(480, 64, sub, { fontFamily: SANS, fontSize: '16px', color: hex(C.tan) }).setOrigin(0.5, 0);
  }

  private footer(text: string, width = 700) {
    this.add.text(LEFT, 466, text, { fontFamily: SANS, fontSize: '15px', color: hex(C.tan), wordWrap: { width }, lineSpacing: 2 });
  }

  /** Page buttons, when there are more cards than fit. Returns the cards on this page. */
  private paged<T>(cards: T[]): T[] {
    const per = this.mode === 'kits' ? KM.perPage : this.mode === 'orders' ? 3 : PER_PAGE;
    const pages = Math.max(1, Math.ceil(cards.length / per));
    this.page = Math.min(this.page, pages - 1);
    if (pages > 1) {
      const prev = new Button(this, 740, 28, 80, 46, '◀', () => { this.page--; this.draw(); });
      const next = new Button(this, 828, 28, 80, 46, '▶', () => { this.page++; this.draw(); });
      prev.setEnabled(this.page > 0);
      next.setEnabled(this.page < pages - 1);
    }
    return cards.slice(this.page * per, (this.page + 1) * per);
  }

  /** A paper card with the mushroom's picture at the top. Returns its top-left corner and the picture. */
  private card(i: number, art: string | undefined | null, onTap?: () => void) {
    const x = LEFT + (i % 5) * (CARD_W + GAP);
    const y = TOP + Math.floor(i / 5) * (CARD_H + GAP);
    framePanel(this, x, y, CARD_W, CARD_H, UI.paperPanel);
    const img = art === null ? undefined : art && this.textures.exists(art)
      ? this.add.image(x + CARD_W / 2, y + 6, art).setOrigin(0.5, 0).setScale(ART_SCALE)
      : this.add.text(x + CARD_W / 2, y + 56, '?', { fontFamily: SERIF, fontSize: '48px', color: INK_SOFT }).setOrigin(0.5); // no art yet
    if (onTap) this.add.zone(x, y, CARD_W, CARD_H).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', onTap);
    return { x, y, img };
  }

  private line(x: number, y: number, text: string, size: number, color: string, font = SANS) {
    const t = this.add.text(x + CARD_W / 2, y, text, { fontFamily: font, fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5, 0);
    // Shrink long names until they fit on the card
    while (t.width > CARD_W - 28 && size > 10) t.setFontSize(--size);
    return t;
  }

  // ---------- The Pocket Field Guide (words in src/data/fieldguide.json) ----------

  private drawFieldGuide() {
    const s = this.s;
    const F = FG.FIELD_GUIDE;
    if (!FG.hasFieldGuide(s)) {
      // Not bought yet: say what it is and where to get it
      framePanel(this, 200, 92, 560, 356, UI.paperPanel);
      if (this.textures.exists('item-field-guide')) this.add.image(480, 108, 'item-field-guide').setOrigin(0.5, 0).setScale(ART_SCALE);
      this.add.text(480, 210, F.locked.title, { fontFamily: SERIF, fontSize: '24px', color: INK }).setOrigin(0.5, 0);
      this.add.text(480, 250, F.locked.text.replace('{price}', String(FG.fieldGuidePrice())), {
        fontFamily: SANS, fontSize: '18px', color: INK_SOFT, align: 'center', wordWrap: { width: 480 }, lineSpacing: 6,
      }).setOrigin(0.5, 0);
      this.footer(FG.findsSummary(s), 700);
      return;
    }
    const pages = FG.fieldGuidePages(s);
    if (this.guidePage !== undefined) {
      this.drawGuidePage(pages, Math.min(this.guidePage, pages.length - 1));
      return;
    }
    // Finds still waiting for Wren are named up top (this tab replaced the Catalog, which used to say so)
    const waiting = s.finds?.length ?? 0;
    this.heading(F.title, waiting ? `${waiting} new find${waiting > 1 ? 's' : ''} waiting for ${FORAGE.expert.name} in Port Bellows.` : F.intro);
    this.paged(pages).forEach((p, i) => {
      const n = this.page * PER_PAGE + i;
      const { x, y, img } = this.card(i, p.art, () => { this.guidePage = n; this.draw(); });
      if (p.hidden && img instanceof Phaser.GameObjects.Image) img.setTintFill(SHADOW).setAlpha(0.8);
      this.line(x, y + 100, p.hidden ? '???' : p.name, 17, INK, SERIF);
      this.line(x, y + 122, p.hidden ? 'A rumour' : p.where, 14, INK_SOFT);
      this.line(x, y + 142, p.rarity, 14, INK_SOFT);
      // Poisonous ones get a red tag in the other corner, so the danger shows before you open the page
      if (p.kind === 'Poisonous' && !p.hidden) this.cornerTag(x + 16, y + 12, '☠ Poisonous', 0x9a2f1f, false);
      // Found ones get a green tick in the corner (a mark plus a word, so it never relies on colour alone)
      // (a poisonous one's red tag takes the top row, so its tick sits just below it)
      if (p.known) this.cornerTag(x + CARD_W - 16, y + (p.kind === 'Poisonous' && !p.hidden ? 40 : 12), '✓ Found', 0x2f6a2f, true);
      // Ready to identify yourself (Andrew, 20 Dec): an amber tag across the bottom of the picture
      if (p.canId) this.centerTag(x + CARD_W / 2, y + 74, F.canIdTag, 0xa8641a);
    });
    this.footer(`${F.weatherTip} ${FORAGE.safetyNote}`);
  }

  /** A small coloured tag with white words, centred on x. */
  private centerTag(x: number, y: number, text: string, color: number) {
    const t = this.add.text(x, y, text, { fontFamily: SANS, fontSize: '14px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5, 0);
    const g = this.add.graphics();
    g.fillStyle(color, 0.95).fillRoundedRect(x - t.width / 2 - 6, y - 2, t.width + 12, t.height + 4, 7);
    this.children.moveBelow(g, t);
  }

  /** A small coloured tag with white words in a card's corner (right = anchored on its right edge). */
  private cornerTag(x: number, y: number, text: string, color: number, right: boolean) {
    const t = this.add.text(x, y, text, { fontFamily: SANS, fontSize: '14px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(right ? 1 : 0, 0);
    const left = right ? x - t.width : x;
    const g = this.add.graphics();
    g.fillStyle(color, 0.95).fillRoundedRect(left - 6, y - 2, t.width + 12, t.height + 4, 7);
    this.children.moveBelow(g, t);
  }

  /** One page of the field guide: picture and name on the left, the four sections on the right. */
  private drawGuidePage(pages: FG.FieldGuidePage[], n: number) {
    // A clue scribbled in the margin of this page
    const clue = pages[n].hidden ? undefined : Fa.clueAt(this.s, `page:${pages[n].id}`);
    if (clue) {
      const said = Fa.learn(this.s, clue.id, clue.clue);
      saveGame(this.s);
      showPopup(this, said.title, said.text);
    }
    if (this.bookOpen()) return this.drawBookPage(pages, n);
    const F = FG.FIELD_GUIDE;
    const p = pages[n];
    // Flip through the book
    new Button(this, 740, 28, 80, 46, '◀', () => { this.guidePage = n - 1; this.draw(); }).setEnabled(n > 0);
    new Button(this, 828, 28, 80, 46, '▶', () => { this.guidePage = n + 1; this.draw(); }).setEnabled(n < pages.length - 1);
    // Left: the picture and the name
    framePanel(this, 48, 76, 250, 380, UI.paperPanel);
    if (p.art && this.textures.exists(p.art)) {
      const img = this.add.image(173, 88, p.art).setOrigin(0.5, 0).setScale(ART_SCALE * 1.5);
      if (p.hidden) img.setTintFill(SHADOW).setAlpha(0.8);
    }
    let y = 248;
    const left = (text: string, size: number, color: string, font = SANS, style = '') => {
      const t = this.add.text(173, y, text, { fontFamily: font, fontSize: `${size}px`, color, fontStyle: style, align: 'center', wordWrap: { width: 224 } }).setOrigin(0.5, 0);
      y += t.height + 6;
      return t;
    };
    left(p.hidden ? '???' : p.name, 22, INK, SERIF);
    if (!p.hidden) left(p.latin, 16, INK_SOFT, SANS, 'italic');
    left(p.hidden ? p.rarity : `${p.rarity} · ${p.kind}`, 16, p.kind === 'Poisonous' && !p.hidden ? '#9a2f1f' : INK_SOFT);
    left(p.found, 16, p.known ? '#2f6a2f' : INK_SOFT);
    if (p.canId) left(F.canIdLine, 15, '#8a4a10', SANS, 'bold');
    else if (p.knowIt) left(F.knowItLine, 15, '#2f6a2f');
    // Right: how to know it, where to look, look-alikes, growing it
    framePanel(this, 310, 76, 602, 380, UI.paperPanel);
    if (p.hidden) {
      this.add.text(334, 100, p.rumourText ?? '', { fontFamily: SANS, fontSize: '18px', color: INK_SOFT, wordWrap: { width: 554 }, lineSpacing: 6 }).setY(106);
    } else {
      const parts = (['look', 'find', 'lookalikes', 'grow'] as const).map((k) => [F.sections[k], p[k]] as const);
      const objs: Phaser.GameObjects.Text[] = [];
      let ry = 102;
      for (const [title, body] of parts) {
        const h = this.add.text(334, ry, title, { fontFamily: SERIF, fontSize: '18px', color: '#8a4a10' });
        const b = this.add.text(334, ry + 24, body, { fontFamily: SANS, fontSize: '16px', color: INK, wordWrap: { width: 554 }, lineSpacing: 2 });
        objs.push(h, b);
        ry += 24 + b.height + 14;
      }
      // Too long for the page? Pull the sections a little closer together (never smaller text)
      if (ry > 446) {
        const squeeze = (ry - 446) / parts.length;
        objs.forEach((o, i) => o.setY(o.y - squeeze * Math.floor(i / 2)));
      }
    }
    new Button(this, LEFT, 462, 190, 50, '◀ All pages', () => { this.guidePage = undefined; this.draw(); }, C.plain, C.plainEdge);
    this.add.text(LEFT + 206, 470, FORAGE.safetyNote, { fontFamily: SANS, fontSize: '14px', color: hex(C.tan), wordWrap: { width: 500 }, lineSpacing: 2 });
  }

  /**
   * One field guide page drawn on the open book (fieldguide-page art, shown 2x so it fills the screen).
   * Left page: name, the picture in the book's frame, Latin name, rarity and whether you've found it.
   * Right page: how to know it, where to look, look-alikes, growing it. Buttons sit on the wooden table below.
   */
  private drawBookPage(pages: FG.FieldGuidePage[], n: number) {
    const F = FG.FIELD_GUIDE;
    const p = pages[n];
    const LX = 258, LW = 360; // middle and width of the left page's writing
    this.add.text(LX, 50, p.hidden ? '???' : p.name, { fontFamily: SERIF, fontSize: '24px', color: INK, align: 'center', wordWrap: { width: LW } }).setOrigin(0.5, 0);
    if (p.art && this.textures.exists(p.art)) {
      const img = this.add.image(LX, 184, p.art).setScale(ART_SCALE * 1.5); // sits in the frame printed on the page
      if (p.hidden) img.setTintFill(SHADOW).setAlpha(0.8);
    }
    let y = 288;
    const left = (text: string, size: number, color: string, font = SANS, style = '') => {
      const t = this.add.text(LX, y, text, { fontFamily: font, fontSize: `${size}px`, color, fontStyle: style, align: 'center', wordWrap: { width: LW } }).setOrigin(0.5, 0);
      y += t.height + 6;
      return t;
    };
    if (!p.hidden) left(p.latin, 16, INK_SOFT, SANS, 'italic');
    left(p.hidden ? p.rarity : `${p.rarity} · ${p.kind}`, 17, p.kind === 'Poisonous' && !p.hidden ? '#9a2f1f' : INK_SOFT);
    left(p.found, 17, p.known ? '#2f6a2f' : INK_SOFT);
    if (p.canId) left(F.canIdLine, 15, '#8a4a10', SANS, 'bold');
    else if (p.knowIt) left(F.knowItLine, 15, '#2f6a2f');
    this.add.text(LX, 470, FORAGE.safetyNote, { fontFamily: SANS, fontSize: '14px', color: INK_SOFT, align: 'center', wordWrap: { width: LW }, lineSpacing: 2 }).setOrigin(0.5, 1);
    // Right page
    const RX = 512, RW = 384, TOP = 44, BOTTOM = 472;
    if (p.hidden) {
      this.add.text(RX, TOP + 20, p.rumourText ?? '', { fontFamily: SANS, fontSize: '18px', color: INK_SOFT, wordWrap: { width: RW }, lineSpacing: 6 });
    } else {
      const parts = (['look', 'find', 'lookalikes', 'grow'] as const).map((k) => [F.sections[k], p[k]] as const);
      const objs: Phaser.GameObjects.Text[] = [];
      let ry = TOP;
      for (const [title, body] of parts) {
        const h = this.add.text(RX, ry, title, { fontFamily: SERIF, fontSize: '18px', color: '#8a4a10' });
        const b = this.add.text(RX, ry + 24, body, { fontFamily: SANS, fontSize: '16px', color: INK, wordWrap: { width: RW }, lineSpacing: 2 });
        objs.push(h, b);
        ry += 24 + b.height + 12;
      }
      // Too long for the page? Pull the sections a little closer together (never smaller text)
      if (ry > BOTTOM) {
        const squeeze = (ry - BOTTOM) / (parts.length - 1);
        objs.forEach((o, i) => o.setY(o.y - squeeze * Math.floor(i / 2)));
      }
    }
    // Along the bottom, on the table: back to the list, flip pages, close
    new Button(this, 36, 490, 190, 44, '◀ All pages', () => { this.guidePage = undefined; this.draw(); }, C.plain, C.plainEdge);
    new Button(this, 380, 490, 70, 44, '◀', () => { this.guidePage = n - 1; this.draw(); }).setEnabled(n > 0);
    new Button(this, 510, 490, 70, 44, '▶', () => { this.guidePage = n + 1; this.draw(); }).setEnabled(n < pages.length - 1);
    new Button(this, 784, 490, 140, 44, 'Close', () => this.scene.stop());
  }

  // ---------- Your kits menu: the Kits tab and the Growing tab ----------

  private drawKits() {
    const attention = attentionList(this.s);
    ([['kits', menu.tabs.kits], ['growing', menu.tabs.growing]] as [KitsTab, string][]).forEach(([tab, label], i) => {
      const b = new Button(this, 36 + i * 128, 24, 120, 40, label, () => {
        if (this.kitsTab === tab) return;
        this.kitsTab = tab;
        this.page = 0;
        this.draw();
      }, tab === this.kitsTab ? C.button : C.plain, C.plainEdge);
      b.setAlpha(tab === this.kitsTab ? 1 : 0.75);
      if (tab === 'growing' && attention.length) this.alertBadge(36 + i * 128 + 116, 28);
    });
    if (this.kitsTab === 'kits') this.drawKitsTab();
    else this.drawGrowingTab(attention);
  }

  /** A little red circle with a "!" (so it never relies on colour alone). */
  private alertBadge(x: number, y: number) {
    this.add.circle(x, y, 13, 0x2a1a12).setStrokeStyle(2, 0xeef2e6);
    this.add.circle(x, y, 10, C.red);
    this.add.text(x, y, '!', { fontFamily: SANS, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
  }

  /** The popup's own heading: title in the middle, a 16px line under it. */
  private kitsHeading(title: string, sub?: string) {
    this.add.text(480, 30, title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    if (sub !== undefined) this.add.text(480, 66, sub, { fontFamily: SANS, fontSize: `${KM.lineSize}px`, color: hex(C.tan) }).setOrigin(0.5, 0);
  }

  private kitsTip(text: string) {
    this.add.text(LEFT, 464, text, { fontFamily: SANS, fontSize: `${KM.lineSize}px`, color: hex(C.tan), wordWrap: { width: 600 } });
  }

  private plural(pair: string[], n: number) {
    return pair[n === 1 ? 0 : 1].replace('{n}', String(n));
  }

  /** Where card number i (on this page) goes. */
  private kitsCardPos(i: number) {
    return { x: KM.left + (i % KM.cols) * (KM.cardW + KM.gapX), y: KM.top + Math.floor(i / KM.cols) * (KM.cardH + KM.gapY) };
  }

  /** Shrink a line to fit, but never below 16px (shorten the words in the data file instead). */
  private fitLine(t: Phaser.GameObjects.Text, width: number) {
    let size = parseInt(String(t.style.fontSize), 10);
    while (t.width > width && size > KM.minSize) t.setFontSize(--size);
    return t;
  }

  /** A dark rounded chip with text (the count badge, the spot tag, the "spawn" tag). */
  private chip(x: number, y: number, text: string, size: number, opts: { right?: boolean; bold?: boolean; cream?: boolean } = {}) {
    const t = this.add.text(0, 0, text, {
      fontFamily: SANS, fontSize: `${size}px`, fontStyle: opts.bold ? 'bold' : '', color: opts.cream ? '#2a1a12' : hex(C.cream),
    });
    const padX = 8, padY = 2;
    const w = t.width + padX * 2, h = t.height + padY * 2;
    const left = opts.right ? x - w : x;
    const g = this.add.graphics();
    g.fillStyle(opts.cream ? 0xf3e8cc : KM.chip, 0.94).fillRoundedRect(left, y, w, h, 8);
    if (opts.cream) g.lineStyle(2, 0x6a3f1f, 1).strokeRoundedRect(left, y, w, h, 8);
    this.children.moveBelow(g, t);
    t.setPosition(left + padX, y + padY);
    return { w, h };
  }

  /** The Kits tab: what you can start (store kits, grain spawn, supplies). */
  private drawKitsTab() {
    const s = this.s;
    const M = menu.kits;
    const sup = supplies(s);
    interface KitCard { name: string; kind: string; n: number; tap: string; art?: string; spawn?: boolean; supply?: number }
    const cards: KitCard[] = [];
    const kitCount = kitsInStock(s).reduce((n, id) => n + s.kitStock[id], 0);
    for (const id of kitsInStock(s)) cards.push({ name: species(id).name, kind: M.kitKind, n: s.kitStock[id], tap: M.kitTap, art: K.artFor(id) });
    let spawnCount = 0;
    for (const [id, n] of Object.entries(sup.spawn)) {
      if (n <= 0) continue;
      spawnCount += n;
      cards.push({ name: species(id).name, kind: M.spawnKind, n, tap: M.spawnTap, art: K.artFor(id), spawn: true });
    }
    M.supplies.forEach((d, k) => {
      const n = (sup as unknown as Record<string, number>)[d.key] ?? 0;
      if (n > 0) cards.push({ name: d.name, kind: d.kind, n, tap: d.tap, supply: k });
    });
    const parts = [kitCount ? this.plural(M.summaryKits, kitCount) : '', spawnCount ? this.plural(M.summarySpawn, spawnCount) : ''].filter(Boolean);
    this.kitsHeading(M.heading, parts.length ? M.summary.replace('{parts}', parts.join(M.summaryJoin)) : M.summaryNone);
    if (!cards.length) {
      this.add.text(480, 270, M.empty, { fontFamily: SANS, fontSize: '18px', color: hex(C.tan), align: 'center', wordWrap: { width: 640 }, lineSpacing: 6 }).setOrigin(0.5);
    }
    this.paged(cards).forEach((c, i) => {
      const { x, y } = this.kitsCardPos(i);
      const cx = x + KM.cardW / 2;
      framePanel(this, x, y, KM.cardW, KM.cardH, UI.paperPanel);
      const picTop = y + 8;
      if (c.supply !== undefined) this.supplyPicture(M.supplies[c.supply].frame, cx, picTop);
      else if (c.art && this.textures.exists(c.art)) {
        const img = this.add.image(cx, picTop, c.art).setOrigin(0.5, 0).setScale(ART_SCALE);
        if (c.spawn) img.setAlpha(0.85);
      }
      if (c.spawn) this.chip(cx - KM.artSize / 2 - 4, picTop + KM.artSize - 28, M.spawnTag, KM.lineSize, { cream: true });
      this.chip(x + KM.cardW - 14, y + 10, `×${c.n}`, KM.countSize, { right: true, bold: true });
      this.fitLine(this.add.text(cx, y + 106, c.name, { fontFamily: SERIF, fontSize: `${KM.nameSize}px`, color: INK }).setOrigin(0.5, 0), KM.cardW - 28);
      this.fitLine(this.add.text(cx, y + 130, c.kind, { fontFamily: SANS, fontSize: `${KM.lineSize}px`, color: INK_SOFT }).setOrigin(0.5, 0), KM.cardW - 28);
      this.add.zone(x, y, KM.cardW, KM.cardH).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => showPopup(this, c.name, c.tap, 17));
    });
    this.kitsTip(M.tip);
  }

  /** The picture for a supply card: ui-supplies.png when it exists, otherwise flat stand-ins (delete standIn() once the art lands). */
  private supplyPicture(frame: number, cx: number, top: number) {
    if (this.textures.exists('ui-supplies')) {
      this.add.image(cx, top, 'ui-supplies', frame).setOrigin(0.5, 0).setScale(ART_SCALE);
      return;
    }
    const g = this.add.graphics();
    const c = cx, t = top; // the 96x96 picture area
    const line = 0x4a2f1f;
    if (frame === 0) {
      // Straw bundle: a tied yellow sheaf
      for (let k = -4; k <= 4; k++) g.fillStyle(k % 2 ? 0xe2bf5a : 0xefd27a, 1).fillTriangle(c + k * 3, t + 54, c + k * 9, t + 8, c + k * 9 + 8, t + 10);
      g.fillStyle(0xe8c869, 1).fillRoundedRect(c - 20, t + 44, 40, 40, 8);
      g.fillStyle(0xcfa84a, 1).fillRect(c - 20, t + 62, 40, 3);
      g.fillStyle(0x8a5a30, 1).fillRoundedRect(c - 22, t + 52, 44, 8, 3);
    } else if (frame === 1) {
      // Straw bag: a cream bag with yellow showing at the top, tied
      g.fillStyle(0xefd27a, 1).fillRect(c - 24, t + 8, 48, 18);
      g.fillStyle(0xf1e8d0, 1).fillRoundedRect(c - 30, t + 22, 60, 66, 10);
      g.lineStyle(3, line, 1).strokeRoundedRect(c - 30, t + 22, 60, 66, 10);
      g.fillStyle(0x8a5a30, 1).fillRoundedRect(c - 22, t + 20, 44, 7, 3);
    } else if (frame === 2) {
      // Rich compost: a dark brown sack, tied at the neck
      g.fillStyle(0x4a2f1f, 1).fillRoundedRect(c - 30, t + 28, 60, 60, 14);
      g.fillRect(c - 13, t + 14, 26, 18);
      g.fillTriangle(c - 13, t + 14, c - 22, t + 6, c - 6, t + 14).fillTriangle(c + 13, t + 14, c + 22, t + 6, c + 6, t + 14);
      g.fillStyle(0xb8873c, 1).fillRoundedRect(c - 16, t + 24, 32, 7, 3);
      g.fillStyle(0x6a4a30, 1).fillCircle(c - 12, t + 54, 4).fillCircle(c + 10, t + 64, 5).fillCircle(c - 2, t + 78, 3);
    } else {
      // Compost heap: a wide, low dark brown mound with a few bits of straw
      g.fillStyle(0x4a2f1f, 1).beginPath().arc(c, t + 80, 46, Math.PI, 0).closePath().fillPath();
      g.fillStyle(0x3a2418, 1).fillRoundedRect(c - 46, t + 78, 92, 8, 4);
      g.fillStyle(0x6a4a30, 1).fillCircle(c - 18, t + 66, 4).fillCircle(c + 14, t + 60, 5).fillCircle(c + 2, t + 74, 4);
      g.lineStyle(3, 0xe2bf5a, 1).lineBetween(c - 30, t + 76, c - 20, t + 70).lineBetween(c + 20, t + 72, c + 32, t + 77).lineBetween(c - 6, t + 52, c + 2, t + 50);
    }
  }

  /** Which building button a grow space belongs to. */
  private buildingOf(roomId: string): string {
    if (isCabinRoom(roomId)) return 'cabin';
    return menu.growing.buildings.find((b) => b.prefixes.some((p) => roomId.startsWith(p)))?.id ?? 'cabin';
  }

  /** The Growing tab: a picture card for every grow spot you own, empty ones too. */
  private drawGrowingTab(attention: Attention[]) {
    const s = this.s;
    const M = menu.growing;
    const byPlace = new Map<number, Attention[]>();
    for (const a of attention) byPlace.set(a.slot, [...(byPlace.get(a.slot) ?? []), a]);
    // Every spot in the same order as the grow screen: spaces in rooms.json order, then spots in order
    const all = roomsOwned(s).flatMap((r) => spotsIn(s, r).map((i) => ({ i, room: r, place: this.buildingOf(r) })));
    const buildings = M.buildings.filter((b) => all.some((a) => a.place === b.id));
    if (!buildings.some((b) => b.id === this.building)) this.building = buildings[0]?.id ?? 'cabin';
    const here = buildings.length > 1 ? all.filter((a) => a.place === this.building) : all;

    // Summary: the whole game, only the parts that aren't zero
    const growing = s.grows.filter((g) => g).length;
    const ready = s.grows.filter((g) => g?.stage === 'ready').length;
    const help = new Set(attention.filter((a) => a.key !== 'ready' && a.key !== 'spent').map((a) => a.slot)).size;
    const P = M.summaryParts;
    const parts = [this.plural(P.spots, s.grows.length), growing ? this.plural(P.growing, growing) : '', ready ? this.plural(P.ready, ready) : '', help ? this.plural(P.help, help) : ''].filter(Boolean);
    const summary = parts.join(M.summaryJoin);
    this.kitsHeading(M.heading);
    if (buildings.length > 1) {
      // (the summary goes under the tip at the bottom: the top right is taken by the page buttons)
      this.add.text(LEFT, 488, summary, { fontFamily: SANS, fontSize: `${KM.lineSize}px`, color: hex(C.tan) });
      buildings.forEach((b, k) => {
        const bx = 36 + k * 116;
        const btn = new Button(this, bx, 68, 112, 36, b.label, () => { this.building = b.id; this.page = 0; this.draw(); }, b.id === this.building ? C.button : C.plain, C.plainEdge);
        btn.setAlpha(b.id === this.building ? 1 : 0.75);
        if (all.some((a) => a.place === b.id && byPlace.has(a.i))) this.alertBadge(bx + 104, 72);
      });
    } else {
      this.add.text(480, 66, summary, { fontFamily: SANS, fontSize: `${KM.lineSize}px`, color: hex(C.tan) }).setOrigin(0.5, 0);
    }

    this.paged(here).forEach((a, i) => {
      const { x, y } = this.kitsCardPos(i);
      this.growCard(x, y, a.i, a.room, byPlace.get(a.i) ?? []);
    });
    this.kitsTip(M.tip);
  }

  /** One grow spot: the bag as the grow screen draws it, a spot tag, a status icon, the mushroom and its stage. */
  private growCard(x: number, y: number, i: number, roomId: string, att: Attention[]) {
    const s = this.s;
    const g = s.grows[i];
    const W = menu.growing.words;
    const cx = x + KM.cardW / 2;
    framePanel(this, x, y, KM.cardW, KM.cardH, UI.paperPanel);
    const baseY = y + 112; // the bag stands on this line, drawn at 2x like the grow screen

    let name = W.empty, stage = W.free, color = INK_SOFT;
    let icon: number | 'warn' | undefined;
    let sheet = 'ui-icons';
    if (!g) {
      // An empty spot: the dashed outline with a "+", greyed
      const gr = this.add.graphics();
      gr.lineStyle(3, 0x2a1a12, 0.35);
      const top = baseY - 110, left = cx - 46;
      for (let yy = top; yy < baseY - 4; yy += 14) gr.lineBetween(left, yy, left, yy + 7).lineBetween(cx + 46, yy, cx + 46, yy + 7);
      for (let xx = left; xx < cx + 46; xx += 14) gr.lineBetween(xx, top, xx + 7, top).lineBetween(xx, baseY - 4, xx + 7, baseY - 4);
      this.add.text(cx, baseY - 57, '+', { fontFamily: SANS, fontSize: '48px', fontStyle: 'bold', color: '#7a6a5a' }).setOrigin(0.5);
    } else {
      const look = bagLook(g, roomId);
      const bag = this.add.image(cx, baseY + ART_SCALE, look.bagKey, look.bagFrame).setOrigin(0.5, 1).setScale(ART_SCALE);
      const top = baseY + ART_SCALE - bag.displayHeight;
      if (look.shroomKey !== undefined) {
        const sh = this.add.image(cx, top + 50 - (look.shroomLift ?? 0) * ART_SCALE, look.shroomKey, look.shroomFrame).setScale(ART_SCALE);
        if (look.shroomTint !== undefined) sh.setTint(look.shroomTint);
      }
      if (look.mold) {
        const m = look.mold === 'lost' ? this.add.image(cx, top + 64, 'mold', MOLD.lost) : this.add.image(cx - 22, top + 84, 'mold', MOLD.spot);
        m.setScale(ART_SCALE);
        if (look.moldTint !== undefined) m.setTint(look.moldTint);
      }
      name = species(g.speciesId).name;
      const sl = stageLabel(g);
      const has = (k: Attention['key']) => att.some((a) => a.key === k);
      stage = sl.title;
      if (has('spot')) { stage = W.mold; color = KM.red; icon = 'warn'; }
      else if (has('lost')) { stage = W.ruined; color = KM.red; icon = 'warn'; }
      else if (has('dry')) { stage = W.dry; color = KM.red; icon = CARE_ICON.mist; sheet = 'ui-care'; }
      else if (has('stuffy')) { stage = W.air; color = KM.red; icon = CARE_ICON.fan; sheet = 'ui-care'; }
      else if (g.stage === 'ready') {
        icon = ICON.harvest;
        if (sl.title === 'Ready!' || !!species(g.speciesId).ripens && sl.title.endsWith('!')) color = KM.green;
      }
      if (g.stage === 'colonizing' && !att.length) {
        const sp = species(g.speciesId);
        const long = W.colonizing.replace('{n}', String(g.daysInStage + 1)).replace('{total}', String(sp.colonizeDays));
        const probe = this.add.text(0, 0, long, { fontFamily: SANS, fontSize: `${KM.lineSize}px`, fontStyle: 'bold' });
        stage = probe.width <= KM.cardW - 28 ? long : W.colonizingShort;
        probe.destroy();
      }
    }
    // Corner tag (top left) and status icon (top right)
    this.chip(x + 12, y + 10, spotTag(s, i), KM.lineSize);
    if (icon === 'warn') this.warnIcon(x + KM.cardW - 30, y + 28);
    else if (icon !== undefined) {
      this.add.circle(x + KM.cardW - 30, y + 28, sheet === 'ui-care' ? 23 : 19, 0x2a1a12, 0.85);
      this.add.image(x + KM.cardW - 30, y + 28, sheet, icon).setScale(ART_SCALE);
    }
    this.fitLine(this.add.text(cx, y + 111, name, { fontFamily: SERIF, fontSize: `${KM.nameSize}px`, color: INK }).setOrigin(0.5, 0), KM.cardW - 28);
    this.fitLine(this.add.text(cx, y + 131, stage, { fontFamily: SANS, fontSize: `${KM.lineSize}px`, fontStyle: 'bold', color }).setOrigin(0.5, 0), KM.cardW - 28);
    const body = [stageLabel(g).detail, ...att.map((a) => a.text)].join('\n\n');
    this.add.zone(x, y, KM.cardW, KM.cardH).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => showPopup(this, spotTag(s, i), body, 17));
  }

  /** The red warning triangle (the same one the grow screen draws over a mold spot), about 32px. */
  private warnIcon(cx: number, cy: number) {
    const a = this.add.graphics();
    a.fillStyle(0x2a1a12, 1).fillTriangle(cx - 19, cy + 16, cx, cy - 18, cx + 19, cy + 16);
    a.fillStyle(C.red, 1).fillTriangle(cx - 14, cy + 13, cx, cy - 12, cx + 14, cy + 13);
    a.fillStyle(C.cream, 1).fillRect(cx - 1, cy - 4, 3, 9).fillRect(cx - 1, cy + 7, 3, 3);
  }

  /** One mushroom's grades, over the basket: how much of each, what it's worth, and what's kept for orders (Andrew, 1 Jan). */
  private drawPiles(card: K.BasketCard) {
    const piles = K.basketPiles(this.s, card.id).slice(0, 7);
    const row = 38, h = 196 + piles.length * row, top = (540 - h) / 2, left = 190, w = 580;
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    framePanel(this, left, top, w, h);
    if (card.art && this.textures.exists(card.art)) this.add.image(left + 64, top + 16, card.art).setOrigin(0.5, 0).setDisplaySize(72, 72);
    this.add.text(480, top + 18, card.name, { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) }).setOrigin(0.5, 0);
    this.add.text(480, top + 52, `${card.grams} g in all`, { fontFamily: SANS, fontSize: '17px', color: hex(C.tan) }).setOrigin(0.5, 0);
    piles.forEach((p, i) => {
      const y = top + 98 + i * row;
      const at = (x: number, text: string, color: number, right = false) => this.add.text(x, y, text, { fontFamily: SANS, fontSize: '18px', color: hex(color) }).setOrigin(right ? 1 : 0, 0);
      if (i) this.add.rectangle(left + 28, y - 8, w - 56, 1, 0xffffff, 0.15).setOrigin(0);
      at(left + 30, `Grade ${p.grade}`, p.grade === 'A' ? C.gold : C.cream);
      at(left + 120, p.note, C.tan);
      at(left + 345, `${p.grams} g`, C.cream, true);
      at(left + 430, `$${p.value}`, C.cream, true);
      if (p.kept) at(left + w - 28, `${p.kept} g kept`, C.amber, true).setFontSize(16);
    });
    if (piles.some((p) => p.kept)) this.add.text(left + 30, top + h - 54, 'Kept: put aside for an open order.', { fontFamily: SANS, fontSize: '15px', color: hex(C.tan) });
    new Button(this, 560, top + h - 68, 180, 50, 'Back', () => { this.pile = undefined; this.draw(); });
  }

  private drawBasket() {
    const cards = K.basketCards(this.s);
    const sellable = cards.filter((c) => !c.unconfirmed);
    const grams = sellable.reduce((n, c) => n + c.grams, 0);
    const value = sellable.reduce((n, c) => n + c.value, 0);
    this.heading('Your basket', sellable.length
      ? `${grams} g in all, worth about $${value} at the farmers' market (open ${hoursText('market', this.s)}).`
      : 'Nothing to sell yet.');
    if (cards.length === 0) {
      this.ordersButton();
      this.add.text(480, 250, 'Your basket is empty.\nHarvest mushrooms on the shelf, or forage in the woods,\nand they go in here, ready to sell at the farmers\' market in Port Bellows.', {
        fontFamily: SANS, fontSize: '17px', color: hex(C.tan), align: 'center', lineSpacing: 6,
      }).setOrigin(0.5);
      return;
    }
    const orderFrom = activeOrder(this.s)?.cfg.from;
    this.paged(cards).forEach((c, i) => {
      const { x, y, img } = this.card(i, c.art, c.unconfirmed ? undefined : () => { this.pile = c.id; this.draw(); });
      this.line(x, y + 100, c.name, 17, INK, SERIF);
      this.line(x, y + 118, `${c.grams} g`, 18, INK).setFontStyle('bold');
      if (c.unconfirmed) {
        if (img instanceof Phaser.GameObjects.Image) img.setAlpha(0.75);
        this.add.text(x + CARD_W - 14, y + 10, '?', { fontFamily: SERIF, fontSize: '28px', color: '#6a3f1f', fontStyle: '600' }).setOrigin(1, 0);
        this.line(x, y + 141, `Ask ${FORAGE.expert.name} what it is`, 12, INK_SOFT);
        return;
      }
      this.line(x, y + 136, c.grades, 12, INK_SOFT); // the amounts are a tap away, where there's room to read them
      this.line(x, y + 149, c.kept ? `${c.kept} g needed for ${orderFrom ?? 'an order'}` : `about $${c.value}${c.melts ? ` · ${c.melts}` : ''}`, 13, '#6a3f1f');
    });
    const waiting = cards.filter((c) => c.unconfirmed).length;
    this.footer(waiting
      ? `Cards with a ? are new finds: ${FORAGE.expert.name} in Port Bellows must identify them before you can sell them.`
      : 'Tap a mushroom to see how much you have of each grade. Better grades (A) sell for more.', 560);
    this.ordersButton();
  }
}

/** Opens the Mycopedia on the Field guide tab (Andrew, 20 Dec). Before you buy the book that tab says where to get it. */
export function showMycopedia(scene: Phaser.Scene, s: GameState) {
  showCards(scene, 'fieldguide', s);
}

/** Opens a Mycopedia page or the basket over the given scene. */
export function showCards(scene: Phaser.Scene, mode: Mode, s: GameState, focus?: string) {
  if (scene.scene.isActive('Cards') || scene.scene.isActive('Popup')) return;
  scene.scene.launch('Cards', { mode, s, focus });
  scene.scene.bringToTop('Cards');
}
