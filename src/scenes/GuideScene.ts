import Phaser from 'phaser';
import * as Guide from '../game/guide';
import * as Tour from '../game/bagTour';
import { saveGame } from '../game/save';
import type { GameState } from '../game/types';
import { Button } from '../ui/Button';
import { bannerBusy } from '../ui/goalArt';
import { crisp } from '../ui/pixel';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { popupOpen } from './PopupScene';

/** What the first-bag tour is waiting for: the button to tap ('rect'), or a building to be walked to ('walkTo'). */
export interface TourSpot { moment: string; rect?: Phaser.Geom.Rectangle; walkTo?: string }

/** The buttons each step of the tour uses inside a menu, best first. The scenes tag them with setData('tour', name). */
export const TOUR_BUTTONS: Partial<Record<Tour.TourStep, string[]>> = {
  straw: ['buy', 'hay', 'shop', 'back', 'leave'],
  spawn: ['checkout', 'add', 'tab', 'back', 'leave'],
  prep: ['prep', 'back', 'leave'],
  plant: ['home', 'back', 'leave'],
};

/** Finds the tour's next button in an open menu: the first of these that's there and not greyed out. */
export function overlaySpot(menu: Phaser.GameObjects.Container, names: string[]): TourSpot {
  const buttons = menu.list.filter((o): o is Button => o instanceof Button && o.isEnabled);
  for (const n of names) {
    const b = buttons.find((x) => x.getData('tour') === n);
    if (b) return { moment: n, rect: b.area() };
  }
  return { moment: 'menu' };
}

/** What a screen tells the guide: where a button or building is (in screen coordinates), and whether a menu is covering the screen. */
export interface GuideHost extends Phaser.Scene {
  guideTarget(tipId: string, point?: string): Phaser.Geom.Rectangle | undefined;
  guideBusy(): boolean;
  /** "Take me there": walk the player to a building or sign (from the cabin: go outside first). */
  guideWalk(point: string): void;
  /** True while a "Take me there" walk is under way: a town welcome waits until it ends. */
  guideWalking?(): boolean;
  /** The first-bag tour: the one thing to tap right now on this screen. */
  tourSpot(): TourSpot;
  /** Buttons on screen the card should keep clear of (the cabin's bag buttons). */
  guideAvoid?(): Phaser.Geom.Rectangle[];
}

// Where the card sits: on the cabin's left wall, and at the top right outdoors (town welcomes are a bit wider).
const CARD = { cabin: { x: 16, y: 66, w: 312 }, map: { x: 632, y: 62, w: 312 } };
const WELCOME = { x: 556, y: 62, w: 388 };

// The guide: a small card that runs on top of the cabin or map screen (starter tips, milestones, town welcomes).
// Tips and milestones never pause the clock; a town welcome does, so reading is never a penalty.
// Which card shows when is decided in src/game/guide.ts; the words are in src/data/milestones.json.
export class GuideScene extends Phaser.Scene {
  private host?: GuideHost;
  private s?: GameState;
  private place: Guide.GuidePlace = 'cabin';
  private card?: Phaser.GameObjects.Container;
  private tipId = '';
  private point?: string;
  private welcomeFolded = false; // the town welcome is folded into a chip so you can walk on
  private lastTip = ''; // the card most recently put on screen
  private tipText = ''; // its words
  private walkable = false; // this card has a Take me there button (so no arrow)
  private welcome?: { w: Guide.Welcome; page: number };
  private outline!: Phaser.GameObjects.Graphics; // the glowing frame (under the card)
  private ptr!: Phaser.GameObjects.Image; // the painted pointer arrow (ui-pointer frames 0/1)
  private ring!: Phaser.GameObjects.Image; // the sparkle ring round a small target (frame 2)
  private edge!: Phaser.GameObjects.Graphics; // the screen-edge arrow (over the card)
  private since = 0;
  private skipArmed = -Infinity;

  constructor() {
    super('Guide');
  }

  create() {
    this.outline = this.add.graphics().setDepth(1);
    this.edge = this.add.graphics().setDepth(3);
    crisp(this, ['ui-pointer']);
    this.ptr = this.add.image(0, 0, 'ui-pointer', 0).setScale(2.5).setDepth(3).setVisible(false);
    this.ring = this.add.image(0, 0, 'ui-pointer', 2).setDepth(1).setVisible(false);
    this.tipId = '';
    this.card = undefined;
    this.welcome = undefined;
    // The first-bag tour dims the screen and swallows every tap, except in a gap around the thing to tap.
    // (Four sheets round the gap, plus one over the top bar that leaves its Menu button free.)
    this.sheets = Array.from({ length: 5 }, () => this.add.rectangle(0, 0, 1, 1, 0x000000, 1).setOrigin(0).setDepth(0).setVisible(false)
      .setInteractive().on('pointerup', () => this.nudge()));
    this.tourKey = '';
  }

  /** Called by each screen as it opens. */
  attach(host: GuideHost, s: GameState, place: Guide.GuidePlace) {
    this.host = host;
    this.s = s;
    this.place = place;
    this.since = 1000; // check straight away
    this.lastTip = ''; // a card left behind on the other screen isn't "pushed aside"
    this.welcome = undefined;
    this.tourKey = '';
    Guide.setClockHeld(false);
    this.clearCard();
  }

  update(_t: number, delta: number) {
    const host = this.host, s = this.s;
    if (!host || !s || !this.outline) return;
    if (this.runTour(host, s)) return;
    const hidden = !host.sys.isActive() || host.guideBusy() || popupOpen(host) || bannerBusy(host);
    this.since += delta;
    if (this.since >= 250) {
      this.since = 0;
      Guide.tidy(s);
      if (!this.welcome) {
        // A town welcome the map asked for goes first, once nothing is in the way
        const w = !hidden && this.place === 'map' && !host.guideWalking?.() ? Guide.takeWelcomeRequest(s) : null;
        if (w) this.openWelcome(w);
        else if (!hidden && !host.guideWalking?.() && Guide.tourDue(s, this.place, this.lastTip)) {
          Tour.startTour(s);
          Guide.shown(s, 'bag_tour');
          saveGame(s);
          return; // the tour takes over from the next frame
        } else {
          const tip = hidden ? null : Guide.currentTip(s, this.place, this.lastTip);
          // (new words too: once you've walked to its town, a card swaps its walking note for Take me there)
          if ((tip?.id ?? '') !== this.tipId || (tip && (!this.card || tip.text !== this.tipText))) this.showTip(tip);
        }
      }
    }
    this.card?.setVisible(!hidden);
    const target = hidden || !this.card || (this.walkable && this.collapsed !== this.tipId) ? undefined : host.guideTarget(this.tipId, this.point);
    // In the cabin the card sits on the left wall, which can cover kit 1's buttons (Mist, Fan, Harvest, Cut out):
    // then it moves to the right wall instead (once per card, so it never hops back and forth)
    if (this.card && !hidden && this.place === 'cabin' && !this.moved && !this.welcome) {
      const box = this.card.getBounds();
      const keepClear = [...(target ? [target] : []), ...(host.guideAvoid?.() ?? [])];
      const hits = (b: Phaser.Geom.Rectangle) => keepClear.filter((r) => Phaser.Geom.Rectangle.Overlaps(b, r)).length;
      const here = hits(box);
      if (here > 0) {
        this.moved = true; // decided for this card (it stays put after this)
        const right = new Phaser.Geom.Rectangle(960 - CARD.cabin.x - CARD.cabin.w, box.y, box.width, box.height);
        // The card being about something on screen (the target) counts most; otherwise go where fewer buttons are covered
        const coversTarget = (b: Phaser.Geom.Rectangle) => !!target && Phaser.Geom.Rectangle.Overlaps(b, target);
        const better = coversTarget(box) ? !coversTarget(right) : (!coversTarget(right) && hits(right) < here);
        if (better) this.card.x = right.x;
      }
    }
    this.drawPoint(target);
  }

  private moved = false; // the cabin card moved to the right wall to keep its button in view

  private toward?: string; // the town the card sends you to, if you haven't walked there yet
  private towardName?: Phaser.GameObjects.Text;

  private clearCard() {
    this.toward = undefined;
    this.moved = false;
    this.card?.destroy();
    this.card = undefined;
    this.tipId = '';
    this.point = undefined;
    this.walkable = false;
  }

  private collapsed = '';

  private showTip(tip: Guide.Tip | null) {
    this.clearCard();
    if (!tip || !this.s) return;
    // A milestone that gets pushed aside by a newer one has had its turn: it never comes back (Andrew, 20 Dec)
    if (this.lastTip && this.lastTip !== tip.id && Guide.isExtra(this.lastTip)) Guide.mark(this.s, this.lastTip);
    this.lastTip = tip.id;
    this.tipId = tip.id;
    this.tipText = tip.text;
    this.point = tip.point;
    this.toward = tip.toward;
    // A place on the map gets a Take me there button; a button on this screen still gets the glowing frame
    this.walkable = tip.walk && !(this.place === 'cabin' && tip.point === 'cabin');
    Guide.shown(this.s, tip.id);
    const T = Guide.GUIDE_TEXT;
    const { x, y, w } = CARD[this.place];
    const c = this.add.container(x, y).setDepth(2);
    const pad = 14;
    const label = tip.kind === 'tip' ? T.title : T.milestoneTitle;
    // Folded away: just a small chip in the card's corner, so the map is clear to walk
    if (this.collapsed === tip.id) {
      const cw = 150;
      const chipBg = this.add.rectangle(w - cw, 0, cw, 40, 0x1f2a24, 0.94).setOrigin(0).setStrokeStyle(3, C.amber, 0.9).setInteractive({ useHandCursor: true });
      const chipTx = this.add.text(w - cw / 2, 20, label + ' ▾', { fontFamily: SERIF, fontSize: '19px', color: hex(C.amber) }).setOrigin(0.5);
      chipBg.on('pointerup', () => { this.collapsed = ''; this.showTip(tip); });
      c.add([chipBg, chipTx]);
      this.card = c;
      return;
    }
    const title = this.add.text(pad, 10, tip.kind === 'tip' ? T.title : T.milestoneTitle, { fontFamily: SERIF, fontSize: '19px', color: hex(C.amber) });
    const body = this.add.text(pad, 38, tip.text, {
      fontFamily: SANS, fontSize: '17px', color: hex(C.cream), wordWrap: { width: w - pad * 2 }, lineSpacing: 3,
    });
    const walkH = this.walkable ? 54 : 0;
    const rowY = 38 + body.height + 12 + walkH;
    const h = rowY + 44 + 10;
    // The card itself catches taps, so tapping it doesn't walk you somewhere on the map
    const bg = this.add.rectangle(0, 0, w, h, 0x1f2a24, 0.94).setOrigin(0).setStrokeStyle(3, C.amber, 0.9);
    const skip = this.add.text(pad, rowY + 22, T.skipLabel, {
      fontFamily: SANS, fontSize: '16px', color: hex(C.tan), padding: { x: 0, y: 10 },
    }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
    // Turning tips off takes two taps, so one stray tap doesn't lose them
    skip.on('pointerup', () => {
      const wait = this.time.now - this.skipArmed;
      if (wait < 300 || wait > 5000) {
        this.skipArmed = this.time.now;
        skip.setText(T.skipConfirm).setColor(hex(C.amber));
        // The longer words need the room next to Got it
        skip.setWordWrapWidth(w - pad * 2 - (tip.gotIt ? 130 : 0));
        // If you change your mind, it goes back to normal after a few seconds
        this.time.delayedCall(5000, () => skip.active && skip.setText(T.skipLabel).setColor(hex(C.tan)));
        return;
      }
      Guide.skipAll(this.s!);
      saveGame(this.s!);
      this.clearCard();
    });
    const fold = this.add.text(w - pad, 10, 'Hide ▴', {
      fontFamily: SANS, fontSize: '16px', color: hex(C.tan), padding: { x: 8, y: 8 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    fold.on('pointerup', () => { this.collapsed = tip.id; this.showTip(tip); });
    c.add([bg, title, body, skip, fold]);
    if (this.walkable) {
      const where = tip.point!;
      c.add(new Button(this, pad, rowY - walkH, w - pad * 2, 44, T.walkLabel, () => this.host?.guideWalk(where)));
    }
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

  // ---------- The first-bag tour: one step at a time, and only the glowing thing works ----------

  private sheets: Phaser.GameObjects.Rectangle[] = [];
  private tourKey = ''; // which card is up: the step, the moment and where the card sits

  /** Runs the tour while it's on. True if it has the screen (no other card shows then). */
  private runTour(host: GuideHost, s: GameState): boolean {
    if (!Tour.tourOn(s) || Tour.releaseIfStuck(s)) {
      if (this.tourKey) this.endTour();
      return false;
    }
    // Something of its own is open on top (the chore game, the Menu): stay out of the way
    if (!host.sys.isActive() || popupOpen(host)) {
      this.sheets.forEach((r) => r.setVisible(false));
      this.card?.setVisible(false);
      this.drawPoint(undefined);
      return true;
    }
    const step = Tour.tourStep(s);
    const talking = step === 'intro' || step === 'done'; // just words and a button
    const spot = host.tourSpot();
    // A menu with nothing to tap for this step (it shouldn't happen): leave it usable rather than trap the player
    const free = host.guideBusy() && !spot.rect;
    const target = talking || free ? undefined : spot.rect;
    const moment = talking ? step : spot.moment;
    this.cover(target, free, moment === 'walking' ? 0 : 0.35);
    const key = `${step}:${moment}:${target ? `${Math.round(target.x)},${Math.round(target.y)}` : ''}`;
    if (free) this.clearCard();
    else if (key !== this.tourKey || !this.card) this.drawTourCard(host, s, step, moment, target, talking ? undefined : spot.walkTo);
    this.tourKey = key;
    this.card?.setVisible(!bannerBusy(host) || host.guideBusy());
    this.drawPoint(target);
    return true;
  }

  private endTour() {
    this.tourKey = '';
    this.sheets.forEach((r) => r.setVisible(false));
    this.clearCard();
    this.lastTip = '';
  }

  /** Dims the screen and blocks taps everywhere but the target. */
  private cover(target: Phaser.Geom.Rectangle | undefined, free: boolean, dim: number) {
    const TOP = 56, MENU_X = 868; // the top bar, and where its Menu button starts
    const r = target ? Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(target), 4, 4) : new Phaser.Geom.Rectangle(480, 540, 0, 0);
    const boxes: [number, number, number, number][] = [
      [0, 0, MENU_X, TOP],
      [0, TOP, 960, r.y - TOP],
      [0, r.y, r.x, r.height],
      [r.right, r.y, 960 - r.right, r.height],
      [0, r.bottom, 960, 540 - r.bottom],
    ];
    boxes.forEach(([x, y, w, h], i) => {
      const on = !free && w > 0 && h > 0;
      const sheet = this.sheets[i].setVisible(on);
      if (!on) return;
      sheet.setPosition(x, y).setSize(w, h).setFillStyle(0x000000, Math.max(dim, 0.001));
      sheet.input!.hitArea.setSize(w, h);
    });
  }

  /** A tap somewhere else: the card gives a little hop, so the eye goes back to it. */
  private nudge() {
    const c = this.card;
    if (!c || this.tweens.isTweening(c)) return;
    this.tweens.add({ targets: c, y: c.y - 8, duration: 90, yoyo: true, repeat: 1 });
  }

  private drawTourCard(host: GuideHost, s: GameState, step: Tour.TourStep, moment: string, target?: Phaser.Geom.Rectangle, walkTo?: string) {
    this.clearCard();
    const T = Tour.TOUR_TEXT;
    const inMenu = host.guideBusy();
    const pad = 14;
    const w = inMenu ? 620 : CARD[this.place].w;
    const title = this.add.text(pad, 10, Tour.tourTitle(step), { fontFamily: SERIF, fontSize: '19px', color: hex(C.amber) }).fitLines(1, 15);
    const body = this.add.text(pad, 38, Tour.tourWords(this.s!, step, moment), {
      fontFamily: SANS, fontSize: '17px', color: hex(C.cream), wordWrap: { width: w - pad * 2 }, lineSpacing: 3,
    });
    const next = step === 'intro' ? T.goLabel : step === 'done' ? T.doneLabel : '';
    const label = next || (walkTo ? T.walkLabel : '');
    const h = 38 + body.height + 12 + (label ? 54 : 0);
    const c = this.add.container(0, 0).setDepth(2);
    c.add([this.add.rectangle(0, 0, w, h, 0x1f2a24, 0.97).setOrigin(0).setStrokeStyle(3, C.amber, 0.9).setInteractive(), title, body]);
    if (label) {
      c.add(new Button(this, pad, h - 54, w - pad * 2, 44, label, () => {
        if (walkTo) return host.guideWalk(walkTo);
        Tour.tourNext(s);
        saveGame(s);
      }));
    }
    // The card never covers the thing to tap, or the arrow above it
    const spots = inMenu
      ? [{ x: 170, y: 532 - h }, { x: 170, y: 8 }]
      : this.place === 'map' ? [{ x: CARD.map.x, y: CARD.map.y }] : [{ x: 16, y: 66 }, { x: 960 - 16 - w, y: 66 }];
    const keep = target && new Phaser.Geom.Rectangle(target.x - 8, target.y - 52, target.width + 16, target.height + 60);
    const at = spots.find((p) => !keep || !Phaser.Geom.Rectangle.Overlaps(keep, new Phaser.Geom.Rectangle(p.x, p.y, w, h))) ?? spots[spots.length - 1];
    c.setPosition(at.x, at.y).setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 200 });
    this.card = c;
  }

  // ---------- Town welcome: several short pages, the arrow moves to each building ----------

  private openWelcome(w: Guide.Welcome) {
    if (!this.s) return;
    this.clearCard();
    this.welcome = { w, page: 0 };
    this.welcomeFolded = false;
    Guide.setClockHeld(true);
    Guide.shown(this.s, w.id);
    this.drawWelcome();
  }

  private drawWelcome() {
    const wel = this.welcome, s = this.s;
    if (!wel || !s) return;
    this.card?.destroy();
    const T = Guide.GUIDE_TEXT.welcomeButtons;
    const p = wel.w.pages[wel.page];
    const last = wel.page === wel.w.pages.length - 1;
    const { x, y, w } = WELCOME;
    const c = this.add.container(x, y).setDepth(2);
    const pad = 16;
    // Folded away: a small chip, the clock runs again and you can walk; tap the chip to read on
    if (this.welcomeFolded) {
      const cw = 190;
      const chipBg = this.add.rectangle(w - cw, 0, cw, 40, 0x1f2a24, 0.94).setOrigin(0).setStrokeStyle(3, C.amber, 0.9).setInteractive({ useHandCursor: true });
      const chipTx = this.add.text(w - cw / 2, 20, `${wel.w.name} ▾`, { fontFamily: SERIF, fontSize: '19px', color: hex(C.amber) }).setOrigin(0.5);
      chipBg.on('pointerup', () => { this.welcomeFolded = false; Guide.setClockHeld(true); this.drawWelcome(); });
      c.add([chipBg, chipTx]);
      Guide.setClockHeld(false);
      this.card = c;
      this.tipId = wel.w.id;
      this.point = wel.w.pages[wel.page].point; // the arrow stays so you can still find the way
      return;
    }
    const title = this.add.text(pad, 10, p.title, { fontFamily: SERIF, fontSize: '21px', color: hex(C.amber), wordWrap: { width: w - 190 } }).fitLines(1, 16); // one line, so it never runs into the words
    const count = this.add.text(w - pad - 84, 14, T.pageOf.replace('{n}', String(wel.page + 1)).replace('{total}', String(wel.w.pages.length)), {
      fontFamily: SANS, fontSize: '16px', color: hex(C.tan),
    }).setOrigin(1, 0);
    const body = this.add.text(pad, 44, p.text, {
      fontFamily: SANS, fontSize: '17px', color: hex(C.cream), wordWrap: { width: w - pad * 2 }, lineSpacing: 3,
    });
    // The town's key person is the one talking: their name sits under their words, on the left (the arrow often lands on the right)
    const who = wel.w.host ? this.add.text(pad, 44 + Math.max(body.height, 72) + 2, `– ${wel.w.host}`, {
      fontFamily: SERIF, fontSize: '17px', color: hex(C.tan),
    }) : null;
    const rowY = 44 + Math.max(body.height, 72) + (who ? 28 : 12);
    const h = rowY + 44 + 12;
    const bg = this.add.rectangle(0, 0, w, h, 0x1f2a24, 0.96).setOrigin(0).setStrokeStyle(3, C.amber, 0.9).setInteractive();
    c.add([bg, title, count, body]);
    if (who) c.add(who);
    const fold = this.add.text(w - pad, 8, 'Hide ▴', {
      fontFamily: SANS, fontSize: '16px', color: hex(C.tan), padding: { x: 8, y: 8 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    fold.on('pointerup', () => { this.welcomeFolded = true; this.drawWelcome(); });
    c.add(fold);
    if (wel.page > 0) c.add(new Button(this, pad, rowY, 110, 44, T.back, () => { wel.page--; this.drawWelcome(); }));
    c.add(new Button(this, w - pad - 130, rowY, 130, 44, last ? T.done : T.next, () => {
      if (!last) { wel.page++; this.drawWelcome(); return; }
      Guide.mark(s, wel.w.id);
      saveGame(s);
      this.welcome = undefined;
      Guide.setClockHeld(false);
      this.clearCard();
    }));
    this.card = c;
    this.tipId = wel.w.id;
    this.point = p.point;
  }

  // ---------- The glowing frame and arrow ----------

  /** "Show me": a glowing frame and bobbing arrow on the thing the card is about, or an arrow at the screen edge if it's off screen. */
  private drawPoint(r?: Phaser.Geom.Rectangle) {
    const g = this.outline.clear();
    const e = this.edge.clear();
    this.ptr.setVisible(false);
    this.ring.setVisible(false);
    this.towardName?.setVisible(false);
    if (!r) return;
    // Frame it only if most of it is on screen (not tucked under the top bar); otherwise point to it from the edge
    const screen = new Phaser.Geom.Rectangle(0, 56, 960, 484);
    const seen = Phaser.Geom.Rectangle.Intersection(screen, r);
    if (seen.width * seen.height >= 0.6 * r.width * r.height) this.drawOutline(g, r);
    else this.drawEdgeArrow(e, r);
  }

  private drawOutline(g: Phaser.GameObjects.Graphics, r: Phaser.Geom.Rectangle) {
    const t = this.time.now / 1000;
    const glow = 0.7 + 0.3 * Math.sin(t * 5);
    g.lineStyle(4, C.amber, glow).strokeRoundedRect(r.x - 5, r.y - 5, r.width + 10, r.height + 10, 10);
    const cx = Phaser.Math.Clamp(r.centerX, 20, 940);
    const bob = Math.sin(t * 5) * 5;
    // Small targets (signs, buttons) get the sparkle ring too
    if (r.width <= 80 && r.height <= 80) {
      this.ring.setPosition(r.centerX, r.centerY).setScale(Math.max(r.width, r.height) / 24 + 0.8).setAlpha(glow).setVisible(true);
    }
    const down = r.y > 90; // arrow above the target pointing down, or below it pointing up when the target is tucked at the top
    const tip = down ? r.y - 8 + bob : r.bottom + 8 - bob;
    let py = tip + (down ? -32 : 32);
    // Never sit on top of the card's words: if the thing is tucked behind the card, point up at it from just under the card
    const cb = this.card?.getBounds();
    const covered = !!cb && cx > cb.x - 24 && cx < cb.right + 24 && py > cb.y - 24 && py < cb.bottom + 24;
    if (covered && cb) py = Math.min(515, cb.bottom + 40 - bob);
    this.ptr.setFrame(glow > 0.85 ? 1 : 0).setRotation(covered ? -Math.PI / 2 : down ? Math.PI / 2 : -Math.PI / 2).setPosition(cx, py).setVisible(true);
  }

  /** A small amber arrow just inside the screen edge, pointing the way to something off screen. */
  private drawEdgeArrow(g: Phaser.GameObjects.Graphics, r: Phaser.Geom.Rectangle) {
    const cx = 480, cy = 300;
    const ang = Math.atan2(r.centerY - cy, r.centerX - cx);
    // Walk out from the middle until we hit the inset screen edge
    const hx = 436, hy = 200; // stays clear of the top bar and the bottom buttons
    const k = Math.min(hx / Math.max(Math.abs(Math.cos(ang)), 0.001), hy / Math.max(Math.abs(Math.sin(ang)), 0.001));
    const bob = Math.sin(this.time.now / 200) * 4;
    let px = cx + Math.cos(ang) * (k + bob), py = cy + Math.sin(ang) * (k + bob);
    // Never sit on top of the card's words: slide down to just under it (the arrow still points the right way)
    const cb = this.card?.getBounds();
    if (cb && px > cb.x - 24 && px < cb.right + 24 && py > cb.y - 24 && py < cb.bottom + 24) py = Math.min(515, cb.bottom + 40 + bob);
    // The painted arrow, turned to point the right way
    this.ptr.setFrame(Math.sin(this.time.now / 200) > 0.5 ? 1 : 0).setRotation(ang).setPosition(px, py).setVisible(true);
    // Name the town under the arrow, so it's clear what the arrow is for
    if (!this.toward) return;
    if (!this.towardName?.active) {
      this.towardName = this.add.text(0, 0, '', {
        fontFamily: SANS, fontSize: '18px', color: hex(C.cream), backgroundColor: '#22302bee', padding: { x: 8, y: 5 },
      }).setOrigin(0.5, 0).setDepth(3);
    }
    this.towardName.setText(this.toward);
    const half = this.towardName.width / 2;
    this.towardName.setPosition(Phaser.Math.Clamp(px, half + 8, 952 - half), py + 30).setVisible(true);
  }
}

/** Shows the guide on top of a screen (call from the screen's create). Games with tips off never start it. */
export function showGuide(host: GuideHost, s: GameState, place: Guide.GuidePlace) {
  const sm = host.scene;
  const attach = () => (sm.get('Guide') as GuideScene).attach(host, s, place);
  if (sm.isActive('Guide')) {
    // Always switch to this game, even one without tips, so a card from another save slot never lingers
    attach();
  } else {
    if (!s.guide || s.guide.off) return;
    sm.launch('Guide');
    // The guide's create runs on the next step; attach once it's ready
    (sm.get('Guide') as GuideScene).events.once('create', attach);
  }
  sm.bringToTop('Guide');
}
