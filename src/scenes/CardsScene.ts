import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { ART_SCALE, UI, crisp, framePanel } from '../ui/pixel';
import { saveGame } from '../game/save';
import * as K from '../game/catalog';
import { FORAGE } from '../game/forage';
import { hoursText } from '../game/economy';
import { activeOrder, orderShort } from '../game/orders';
import * as Goals from '../game/goals';
import * as Guide from '../game/guide';
import { noOrdersText, orderRows } from '../game/ordersBoard';
import type { GameState } from '../game/types';
import { showPopup } from './PopupScene';
import { drawBadge, drawRibbon } from '../ui/goalArt';

// Two picture-card screens shown on top of whichever screen is open:
//  - the mushroom catalog: undiscovered mushrooms are dark shadows, discovered ones show their art and usual price;
//  - the basket: each mushroom you can sell, with its art and how much you have.
// The rules (what counts as discovered, prices) are in src/game/catalog.ts. The clock pauses while it's open.

type Mode = 'catalog' | 'basket' | 'goals' | 'badges' | 'orders' | 'notebook' | 'journey';
/** "300 g" or "6 kg" */
const amount = (g: number) => (g >= 1000 ? `${Math.round(g / 100) / 10} kg` : `${g} g`);
const PER_PAGE = 10; // 5 across, 2 down
const CARD_W = 164;
const CARD_H = 180;
const GAP = 10;
const LEFT = 48;
const TOP = 90;
const INK = '#4a2f1f';
const INK_SOFT = '#7a5a40';
const SHADOW = 0x3a2a20;

export class CardsScene extends Phaser.Scene {
  private mode: Mode = 'catalog';
  private s!: GameState;
  private page = 0;

  constructor() {
    super('Cards');
  }

  init(data: { mode: Mode; s: GameState }) {
    this.mode = data.mode;
    this.s = data.s;
    this.page = 0;
    this.message = '';
  }

  preload() {
    for (const key of K.allArt()) if (!this.textures.exists(key)) this.load.image(key, `assets/pixel/${key}.png`);
    if (!this.textures.exists('ui-ribbons')) this.load.spritesheet('ui-ribbons', 'assets/pixel/ui-ribbons.png', { frameWidth: 16, frameHeight: 16 });
  }

  create() {
    crisp(this, [...K.allArt(), 'ui-ribbons']);
    this.events.once('shutdown', () => this.game.events.emit('cards-closed'));
    this.draw();
    const close = () => this.scene.stop();
    this.input.keyboard?.once('keydown-ESC', close);
  }

  private draw() {
    this.children.removeAll(true);
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    framePanel(this, 24, 16, 912, 508);
    if (this.mode === 'catalog') this.drawCatalog();
    else if (this.mode === 'goals') this.drawGoals();
    else if (this.mode === 'badges') this.drawBadges();
    else if (this.mode === 'orders') this.drawOrders();
    else if (this.mode === 'notebook') this.drawNotebook();
    else if (this.mode === 'journey') this.drawJourney();
    else this.drawBasket();
    if (this.mode !== 'basket') this.tabs();
    new Button(this, 776, 462, 140, 50, 'Close', () => this.scene.stop());
  }

  /** Tabs to flip between the catalog, the goals and the badges. */
  private tabs() {
    const waiting = Goals.rewardsWaiting(this.s);
    const open = orderRows(this.s).length;
    const list: [Mode, string][] = [['catalog', 'Catalog'], ['orders', open ? `Orders (${open})` : 'Orders'], ['goals', waiting ? `Goals (${waiting})` : 'Goals'], ['badges', 'Badges'], ['journey', 'Journey'], ['notebook', 'Notebook']];
    list.forEach(([mode, label], i) => {
      const b = new Button(this, 36 + i * 104, 24, 100, 40, label, () => {
        if (this.mode === mode) return;
        this.mode = mode;
        this.page = 0;
        this.message = '';
        this.draw();
      }, mode === this.mode ? C.button : C.plain, C.plainEdge);
      if (mode === this.mode) b.setAlpha(1);
      else b.setAlpha(0.75);
    });
  }

  private message = '';

  /** The Journey page: the next step to take, then every milestone and town welcome so far (newest first). Works with tips turned off. */
  private drawJourney() {
    const s = this.s;
    const { next, rows } = Guide.journey(s);
    this.heading('Journey', 'Where you are, and where you\'ve been.');
    framePanel(this, 48, 90, 864, 94, UI.paperPanel);
    this.add.text(70, 104, 'Next step', { fontFamily: SERIF, fontSize: '18px', color: '#8a4a10' });
    const nextT = this.add.text(70, 130, next ?? Guide.GUIDE_TEXT.caughtUp, { fontFamily: SANS, fontSize: '16px', color: INK, wordWrap: { width: 828 }, lineSpacing: 2 });
    while (nextT.height > 42 && nextT.style.fontSize !== '12px') nextT.setFontSize(parseInt(String(nextT.style.fontSize), 10) - 1);
    const PER = 3, ROW = 86;
    const pages = Math.max(1, Math.ceil(rows.length / PER));
    this.page = Math.min(this.page, pages - 1);
    if (pages > 1) {
      new Button(this, 740, 28, 80, 46, '◀', () => { this.page--; this.draw(); }).setEnabled(this.page > 0);
      new Button(this, 828, 28, 80, 46, '▶', () => { this.page++; this.draw(); }).setEnabled(this.page < pages - 1);
    }
    if (!rows.length) this.add.text(480, 300, 'Nothing yet. Milestones you pass will be listed here.', { fontFamily: SANS, fontSize: '16px', color: hex(C.tan) }).setOrigin(0.5);
    rows.slice(this.page * PER, (this.page + 1) * PER).forEach((r, i) => {
      const y = 190 + i * ROW;
      framePanel(this, 48, y, 864, ROW - 4, UI.paperPanel);
      this.add.text(70, y + 16, `Day ${r.day} · ${r.name}`, { fontFamily: SERIF, fontSize: '17px', color: INK });
      if (r.text) {
        const t = this.add.text(70, y + 42, r.text, { fontFamily: SANS, fontSize: '16px', color: INK_SOFT, wordWrap: { width: 790 } });
        while (t.height > 36 && parseInt(String(t.style.fontSize), 10) > 12) t.setFontSize(parseInt(String(t.style.fontSize), 10) - 1);
      }
      if (r.welcome) {
        new Button(this, 912 - 168, y + 14, 144, 48, Guide.GUIDE_TEXT.welcomeButtons.readAgain, () => {
          // The clock is already stopped while this screen is open
          const w = Guide.welcomeById(s, r.id);
          if (w) showPopup(this, w.name, w.pages.map((p) => `${p.title}\n${p.text}`).join('\n\n'), 17);
        }, C.activity, C.activityEdge);
      }
    });
    this.footer(s.guide?.off ? 'Tips and milestone cards are turned off for this game, but this page still works.' : 'Milestone cards pop up as you play. They are all kept here.', 700);
  }

  /** The notebook page: today's order, the latest news, and the catalog count. */
  private drawNotebook() {
    const s = this.s;
    this.heading('Notebook', 'Your news, your orders and your finds.');
    const log = s.log.slice(0, 8).map((e) => `Day ${e.day}: ${e.text}`).join('\n\n');
    const order = orderShort(s);
    const text = this.add.text(LEFT, 96, `${order ? order + '\n\n' : ''}${log || 'Nothing written yet.'}`, {
      fontFamily: SANS, fontSize: '15px', color: hex(C.cream), wordWrap: { width: 830 }, lineSpacing: 2,
    });
    let size = 15;
    while (text.height > 350 && size > 11) text.setFontSize(--size);
    this.footer(K.catalogSummary(s).replace('  Tap to open.', ''), 700);
  }

  /** The Goals page: one row per track with its next target, a progress bar, its ribbon and a Collect button. */
  private drawGoals() {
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
    this.footer(this.message || 'Streak goals count your best run, so a broken streak never takes a ribbon away. Collect rewards any time.');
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
    this.footer('Badges are earned once and kept for good: special finds, new towns, big sales and more.');
  }

  /**
   * The Orders page (Andrew, 19 Dec): every open order with what you have in the basket, what's on its way from the bags
   * you're growing, and what's still left to grow. The numbers come from src/game/ordersBoard.ts.
   */
  private drawOrders() {
    const rows = orderRows(this.s);
    this.heading('Orders', rows.length ? `${rows.length} order${rows.length === 1 ? '' : 's'} waiting. Mushrooms kept back for orders are never sold by accident.` : 'No orders right now.');
    if (!rows.length) {
      this.add.text(480, 250, noOrdersText(this.s), { fontFamily: SANS, fontSize: '17px', color: hex(C.tan), align: 'center', wordWrap: { width: 700 }, lineSpacing: 6 }).setOrigin(0.5);
      this.footer('Orders come from townsfolk. Only mushrooms you grew count, not wild finds.');
      return;
    }
    const W = 864, H = 120;
    rows.forEach((r, i) => {
      const x = 48, y = 92 + i * (H + 2);
      framePanel(this, x, y, W, H, UI.paperPanel);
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
    this.footer('Green is in your basket, gold is growing and ready in time (one pick per bag). Only mushrooms you grew count.', 700);
  }

  /** From the basket, jump to the Orders page: it's where you work out whether you have enough. */
  private ordersButton() {
    const n = orderRows(this.s).length;
    new Button(this, 616, 462, 150, 50, n ? `Orders (${n})` : 'Orders', () => { this.mode = 'orders'; this.page = 0; this.message = ''; this.draw(); });
  }

  private heading(title: string, sub: string) {
    this.add.text(this.mode === 'basket' ? 480 : 720, 30, title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    this.add.text(480, 64, sub, { fontFamily: SANS, fontSize: '16px', color: hex(C.tan) }).setOrigin(0.5, 0);
  }

  private footer(text: string, width = 700) {
    this.add.text(LEFT, 466, text, { fontFamily: SANS, fontSize: '15px', color: hex(C.tan), wordWrap: { width }, lineSpacing: 2 });
  }

  /** Page buttons, when there are more cards than fit. Returns the cards on this page. */
  private paged<T>(cards: T[]): T[] {
    const pages = Math.max(1, Math.ceil(cards.length / PER_PAGE));
    this.page = Math.min(this.page, pages - 1);
    if (pages > 1) {
      const prev = new Button(this, 740, 28, 80, 46, '◀', () => { this.page--; this.draw(); });
      const next = new Button(this, 828, 28, 80, 46, '▶', () => { this.page++; this.draw(); });
      prev.setEnabled(this.page > 0);
      next.setEnabled(this.page < pages - 1);
    }
    return cards.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE);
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

  private drawCatalog() {
    const cards = K.catalogCards(this.s);
    const have = cards.filter((c) => c.known).length;
    this.heading('Mushroom catalog', `${have} of ${cards.length} discovered.  Tap a page to read it.`);
    this.paged(cards).forEach((c, i) => {
      const { x, y, img } = this.card(i, c.art, c.known ? () => showPopup(this, c.name, `${c.tag}\n${c.price.startsWith('$') ? `Usually sells for ${c.price}` : c.price}\n${c.status}\n\n${c.about ?? ''}`, 16) : undefined);
      if (!c.known && img instanceof Phaser.GameObjects.Image) img.setTintFill(SHADOW).setAlpha(0.8);
      this.line(x, y + 100, c.name, 17, INK, SERIF);
      this.line(x, y + 121, c.tag, 12, INK_SOFT);
      this.line(x, y + 136, c.price, 13, c.known ? '#6a3f1f' : INK_SOFT);
      this.line(x, y + 152, c.status, 12, INK_SOFT);
    });
    const waiting = this.s.finds?.length ?? 0;
    this.footer(
      (waiting ? `${waiting} new find${waiting > 1 ? 's' : ''} waiting for ${FORAGE.expert.name} in Port Bellows. ` : '')
      + `Once ${FORAGE.expert.name} confirms a mushroom, you know it on sight. ${FORAGE.safetyNote}`,
    );
  }

  private drawBasket() {
    const cards = K.basketCards(this.s);
    const sellable = cards.filter((c) => !c.unconfirmed);
    const grams = sellable.reduce((n, c) => n + c.grams, 0);
    const value = sellable.reduce((n, c) => n + c.value, 0);
    this.heading('Your basket', sellable.length
      ? `${grams} g in all, worth about $${value} at the farmers' market (open ${hoursText('market')}).`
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
      const { x, y, img } = this.card(i, c.art);
      this.line(x, y + 100, c.name, 17, INK, SERIF);
      this.line(x, y + 118, `${c.grams} g`, 18, INK).setFontStyle('bold');
      if (c.unconfirmed) {
        if (img instanceof Phaser.GameObjects.Image) img.setAlpha(0.75);
        this.add.text(x + CARD_W - 14, y + 10, '?', { fontFamily: SERIF, fontSize: '28px', color: '#6a3f1f', fontStyle: '600' }).setOrigin(1, 0);
        this.line(x, y + 141, `Ask ${FORAGE.expert.name} what it is`, 12, INK_SOFT);
        return;
      }
      this.line(x, y + 136, c.grades, 12, INK_SOFT);
      this.line(x, y + 149, c.kept ? `${c.kept} g needed for ${orderFrom ?? 'an order'}` : `about $${c.value}`, 13, '#6a3f1f');
    });
    const waiting = cards.filter((c) => c.unconfirmed).length;
    this.footer(waiting
      ? `Cards with a ? are new finds: ${FORAGE.expert.name} in Port Bellows must identify them before you can sell them.`
      : 'Prices shown are for today\'s grades. Better grades (A) sell for more.', 560);
    this.ordersButton();
  }
}

/** Opens the catalog or the basket over the given scene. */
export function showCards(scene: Phaser.Scene, mode: Mode, s: GameState) {
  if (scene.scene.isActive('Cards') || scene.scene.isActive('Popup')) return;
  scene.scene.launch('Cards', { mode, s });
  scene.scene.bringToTop('Cards');
}
