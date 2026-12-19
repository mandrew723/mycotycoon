import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { ART_SCALE, UI, crisp, framePanel } from '../ui/pixel';
import * as K from '../game/catalog';
import { FORAGE } from '../game/forage';
import { hoursText } from '../game/economy';
import { activeOrder } from '../game/orders';
import type { GameState } from '../game/types';
import { showPopup } from './PopupScene';

// Two picture-card screens shown on top of whichever screen is open:
//  - the mushroom catalog: undiscovered mushrooms are dark shadows, discovered ones show their art and usual price;
//  - the basket: each mushroom you can sell, with its art and how much you have.
// The rules (what counts as discovered, prices) are in src/game/catalog.ts. The clock pauses while it's open.

type Mode = 'catalog' | 'basket';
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
  }

  preload() {
    for (const key of K.allArt()) if (!this.textures.exists(key)) this.load.image(key, `assets/pixel/${key}.png`);
  }

  create() {
    crisp(this, K.allArt());
    this.draw();
    const close = () => this.scene.stop();
    this.input.keyboard?.once('keydown-ESC', close);
  }

  private draw() {
    this.children.removeAll(true);
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    framePanel(this, 24, 16, 912, 508);
    if (this.mode === 'catalog') this.drawCatalog();
    else this.drawBasket();
    new Button(this, 776, 462, 140, 50, 'Close', () => this.scene.stop());
  }

  private heading(title: string, sub: string) {
    this.add.text(480, 30, title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    this.add.text(480, 64, sub, { fontFamily: SANS, fontSize: '16px', color: hex(C.tan) }).setOrigin(0.5, 0);
  }

  private footer(text: string) {
    this.add.text(LEFT, 466, text, { fontFamily: SANS, fontSize: '15px', color: hex(C.tan), wordWrap: { width: 700 }, lineSpacing: 2 });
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
  private card(i: number, art: string | undefined, onTap?: () => void) {
    const x = LEFT + (i % 5) * (CARD_W + GAP);
    const y = TOP + Math.floor(i / 5) * (CARD_H + GAP);
    framePanel(this, x, y, CARD_W, CARD_H, UI.paperPanel);
    const img = art && this.textures.exists(art)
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
      : 'Prices shown are for today\'s grades. Better grades (A) sell for more.');
  }
}

/** Opens the catalog or the basket over the given scene. */
export function showCards(scene: Phaser.Scene, mode: Mode, s: GameState) {
  if (scene.scene.isActive('Cards') || scene.scene.isActive('Popup')) return;
  scene.scene.launch('Cards', { mode, s });
  scene.scene.bringToTop('Cards');
}
