import Phaser from 'phaser';
import * as Guide from '../game/guide';
import { saveGame } from '../game/save';
import type { GameState } from '../game/types';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { popupOpen } from './PopupScene';

/** What a screen tells the guide: where a button is, and whether a menu is covering the screen. */
export interface GuideHost extends Phaser.Scene {
  guideTarget(tipId: string): Phaser.Geom.Rectangle | undefined;
  guideBusy(): boolean;
}

// Where the tip card sits: on the cabin's left wall, and at the top right outdoors.
const CARD = { cabin: { x: 16, y: 66, w: 312 }, map: { x: 632, y: 62, w: 312 } };

// The new-player guide: a small tip card that runs on top of the cabin or map screen.
// It never pauses the clock and only catches taps on the card itself.
// Which tip shows when is decided in src/game/guide.ts; the words are in src/data/guide.json.
export class GuideScene extends Phaser.Scene {
  private host?: GuideHost;
  private s?: GameState;
  private place: Guide.GuidePlace = 'cabin';
  private card?: Phaser.GameObjects.Container;
  private tipId = '';
  private outline!: Phaser.GameObjects.Graphics;
  private since = 0;
  private skipArmed = -Infinity;

  constructor() {
    super('Guide');
  }

  create() {
    this.outline = this.add.graphics().setDepth(1);
    this.tipId = '';
    this.card = undefined;
  }

  /** Called by each screen as it opens. */
  attach(host: GuideHost, s: GameState, place: Guide.GuidePlace) {
    this.host = host;
    this.s = s;
    this.place = place;
    this.since = 1000; // check straight away
    this.clearCard();
  }

  update(_t: number, delta: number) {
    const host = this.host, s = this.s;
    if (!host || !s || !this.outline) return;
    const hidden = !host.sys.isActive() || host.guideBusy() || popupOpen(host);
    this.since += delta;
    if (this.since >= 250) {
      this.since = 0;
      Guide.tidy(s);
      const tip = hidden ? null : Guide.currentTip(s, this.place);
      if ((tip?.id ?? '') !== this.tipId || (tip && !this.card)) this.showTip(tip);
    }
    this.card?.setVisible(!hidden);
    this.drawOutline(hidden ? undefined : this.tipId ? host.guideTarget(this.tipId) : undefined);
  }

  private clearCard() {
    this.card?.destroy();
    this.card = undefined;
    this.tipId = '';
  }

  private showTip(tip: Guide.Tip | null) {
    this.clearCard();
    if (!tip || !this.s) return;
    this.tipId = tip.id;
    const T = Guide.GUIDE_TEXT;
    const { x, y, w } = CARD[this.place];
    const c = this.add.container(x, y).setDepth(2);
    const pad = 14;
    const title = this.add.text(pad, 10, T.title, { fontFamily: SERIF, fontSize: '19px', color: hex(C.amber) });
    const body = this.add.text(pad, 38, tip.text, {
      fontFamily: SANS, fontSize: '17px', color: hex(C.cream), wordWrap: { width: w - pad * 2 }, lineSpacing: 3,
    });
    const rowY = 38 + body.height + 12;
    const h = rowY + 44 + 10;
    // The card itself catches taps, so tapping it doesn't walk you somewhere on the map
    const bg = this.add.rectangle(0, 0, w, h, 0x1f2a24, 0.94).setOrigin(0).setStrokeStyle(3, C.amber, 0.9).setInteractive();
    const skip = this.add.text(pad, rowY + 22, T.skipLabel, {
      fontFamily: SANS, fontSize: '15px', color: hex(C.tan), padding: { x: 0, y: 10 },
    }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    // Turning tips off takes two taps, so one stray tap doesn't lose them
    skip.on('pointerup', () => {
      const wait = this.time.now - this.skipArmed;
      if (wait < 300 || wait > 5000) {
        this.skipArmed = this.time.now;
        skip.setText('Turn tips off? Tap again').setColor(hex(C.amber));
        return;
      }
      Guide.skipAll(this.s!);
      saveGame(this.s!);
      this.clearCard();
    });
    c.add([bg, title, body, skip]);
    if (tip.gotIt) {
      const id = tip.id;
      c.add(new Button(this, w - pad - 120, rowY, 120, 44, T.gotItLabel, () => {
        Guide.dismiss(this.s!, id);
        saveGame(this.s!);
        this.clearCard();
      }));
    }
    // Slide in gently
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 300 });
    this.card = c;
  }

  /** A glowing frame around the button the tip is about, with a bobbing arrow pointing at it. */
  private drawOutline(r?: Phaser.Geom.Rectangle) {
    const g = this.outline.clear();
    if (!r) return;
    const t = this.time.now / 1000;
    const glow = 0.7 + 0.3 * Math.sin(t * 5);
    g.lineStyle(4, C.amber, glow).strokeRoundedRect(r.x - 5, r.y - 5, r.width + 10, r.height + 10, 10);
    const cx = r.centerX;
    const bob = Math.sin(t * 5) * 5;
    g.fillStyle(C.amber, 1).lineStyle(3, 0x3a2414, 1);
    if (r.y > 90) {
      // Arrow above, pointing down
      const tip = r.y - 10 + bob;
      g.fillTriangle(cx - 14, tip - 22, cx + 14, tip - 22, cx, tip).strokeTriangle(cx - 14, tip - 22, cx + 14, tip - 22, cx, tip);
    } else {
      const tip = r.bottom + 10 - bob;
      g.fillTriangle(cx - 14, tip + 22, cx + 14, tip + 22, cx, tip).strokeTriangle(cx - 14, tip + 22, cx + 14, tip + 22, cx, tip);
    }
  }
}

/** Shows the guide on top of a screen (call from the screen's create). Games with tips off never start it. */
export function showGuide(host: GuideHost, s: GameState, place: Guide.GuidePlace) {
  const sm = host.scene;
  const attach = () => (sm.get('Guide') as GuideScene).attach(host, s, place);
  if (sm.isActive('Guide')) {
    // Always switch to this game, even one without tips, so a tip from another save slot never lingers
    attach();
  } else {
    if (!s.guide || s.guide.off) return;
    sm.launch('Guide');
    // The guide's create runs on the next step; attach once it's ready
    (sm.get('Guide') as GuideScene).events.once('create', attach);
  }
  sm.bringToTop('Guide');
}
