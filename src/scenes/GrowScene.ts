import Phaser from 'phaser';
import * as G from '../game/growLogic';
import { ClockTicker } from '../game/clockTicker';
import { saveGame } from '../game/save';
import type { GameState, Grow } from '../game/types';
import { Button } from '../ui/Button';
import { StatusBar } from '../ui/StatusBar';
import { popupOpen, showPopup } from './PopupScene';
import * as F from '../game/forage';
import * as O from '../game/orders';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { ART_SCALE as PX, ICON, UI, crisp, framePanel, loadSharedArt } from '../ui/pixel';

// The room picture (shelf-room-day/night.png, 480x270) is shown cropped to the part with the shelf.
const ROOM_CROP = { x: 234, y: 70, w: 232, h: 200 };
/** Where the room picture sits on screen (top-left of the crop). */
const ROOM_X = 16;
const ROOM_Y = 56;
/** Top of the shelf board: row 172 of the room picture. */
const SHELF_Y = ROOM_Y + (172 - ROOM_CROP.y) * PX;
/** Floor line in the room picture, where gear stands (row 262). */
const FLOOR_Y = ROOM_Y + (262 - ROOM_CROP.y) * PX;
/** Frames in grow-bags.png (54x60 each). */
const BAG = { colonizing: [0, 1, 2, 3], open: 4, spent: 5 };
/** Frames in pearl-oyster-stages.png (60x60 each). */
const OYSTER = { pins: 0, babies: 1, ready: 2, tooLate: 3 };
/** Frames in mold.png (36x36 each). */
const MOLD = { spot: 0, lost: 1 };
const PIXEL_SPRITES = ['shelf-room-day', 'shelf-room-night', 'gear-humidifier', 'gear-fan', 'mush-lions-mane'];
/**
 * How each species is drawn while it grows. Pearl oyster has its own 4-frame sheet.
 * Placeholders until ChatGPT draws their stage sheets: blue oyster reuses the pearl frames tinted blue,
 * lion's mane grows its 48x48 close-up picture from small to full size.
 */
const SPECIES_ART: Record<string, { sheet?: string; tint?: number; image?: string; sizes?: number[]; oldTint?: number }> = {
  pearl_oyster: { sheet: 'pearl-oyster-stages' },
  blue_oyster: { sheet: 'pearl-oyster-stages', tint: 0x8fb4d8 },
  lions_mane: { image: 'mush-lions-mane', sizes: [0.4, 0.65, 1, 1], oldTint: 0xe9d9a2 },
};
const PIXEL_SHEETS: [string, number, number][] = [['grow-bags', 54, 60], ['pearl-oyster-stages', 60, 60], ['mold', 36, 36]];
/** Where each shelf spot's kit stands, depending on how many spots you own. */
const SLOT_X: Record<number, number[]> = { 1: [248], 2: [168, 328], 3: [110, 248, 386], 4: [80, 190, 300, 410] };
/** The grow tent: two wire shelves of four bags. Row baselines (where bags stand) on screen. */
const TENT_X = [74, 190, 306, 422];
const TENT_ROWS = [ROOM_Y + 196, ROOM_Y + 388];
/** The most shelf spots the screen has room for. */
const MAX_SLOTS = 4;
/** The most bags any one grow space shows at once (the tent's 8). */
const MAX_SPRITES = 8;
/** Every kit is drawn at the same size now (the art is 2x everywhere). */
const slotScale = (_spots: number) => PX;
/** Right-hand column (kit details, notebook). */
const RX = 496;
const RW = 448;

interface SlotArt {
  bag: Phaser.GameObjects.Image;
  shroom: Phaser.GameObjects.Image;
  mold: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  hit: Phaser.GameObjects.Zone;
}

// The cabin shelf: grow spots, daily care, and Sleep to pass the day.
// Flat placeholder UI; game rules live in src/game/growLogic.ts.
export class GrowScene extends Phaser.Scene {
  private s!: GameState;
  private startData: { sleepReason?: string; message?: string } = {};

  private dayText!: Phaser.GameObjects.Text;
  private status!: StatusBar;
  private art!: Phaser.GameObjects.Graphics;
  private tentArt!: Phaser.GameObjects.Graphics;
  private rackLetter?: Phaser.GameObjects.Text;
  private roomTabs: Phaser.GameObjects.Text[] = [];
  private placeText!: Phaser.GameObjects.Text;
  private room!: Phaser.GameObjects.Image;
  private humidifier!: Phaser.GameObjects.Image;
  private fanArt!: Phaser.GameObjects.Image;
  private slots: SlotArt[] = [];
  private stageTitle!: Phaser.GameObjects.Text;
  private stageDetail!: Phaser.GameObjects.Text;
  private meters!: Phaser.GameObjects.Graphics;
  private meterLabels: Phaser.GameObjects.Text[] = [];
  private meterHint!: Phaser.GameObjects.Text;
  private riskText!: Phaser.GameObjects.Text;
  private feedback!: Phaser.GameObjects.Text;
  private logText!: Phaser.GameObjects.Text;
  private journalText!: Phaser.GameObjects.Text;
  private orderText!: Phaser.GameObjects.Text;

  private mistBtn!: Button;
  private fanBtn!: Button;
  private cleanBtn!: Button;
  private mainBtn!: Button;
  private sleepBtn!: Button;
  private activitiesBtn!: Button;
  private outsideBtn!: Button;
  private overlay?: Phaser.GameObjects.Container;
  private clock = new ClockTicker();
  private lastShownClock = '';

  constructor() {
    super('Grow');
  }

  init(data: { state: GameState; sleepReason?: string; message?: string }) {
    this.s = data.state;
    this.startData = { sleepReason: data.sleepReason, message: data.message };
  }

  preload() {
    loadSharedArt(this);
    for (const key of PIXEL_SPRITES) this.load.image(key, `assets/pixel/${key}.png`);
    for (const [key, w, h] of PIXEL_SHEETS) this.load.spritesheet(key, `assets/pixel/${key}.png`, { frameWidth: w, frameHeight: h });
  }

  create() {
    // Keep pixel art crisp when scaled up (no blurring), without affecting text.
    crisp(this, [...PIXEL_SPRITES, ...PIXEL_SHEETS.map(([k]) => k), 'ui-kit', 'ui-icons']);
    this.meterLabels = [];
    this.slots = [];
    this.overlay = undefined;
    this.clock.reset();
    const panel = (x: number, y: number, w: number, h: number, frame: number = UI.woodPanel) => framePanel(this, x, y, w, h, frame);

    // The cabin's dark floor behind everything, and a wooden top bar
    this.cameras.main.setBackgroundColor('#2f201c');
    panel(-8, -8, 976, 62);
    this.dayText = this.add.text(20, 12, '', { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) });
    this.placeText = this.add.text(360, 15, 'Your cabin', { fontFamily: SERIF, fontSize: '19px', color: hex(C.tan) }).setOrigin(0.5, 0);
    this.status = new StatusBar(this, this.s);

    // Left: the shelf in the cabin room (pixel art by ChatGPT, in public/assets/pixel/)
    this.room = this.add.image(ROOM_X - ROOM_CROP.x * PX, ROOM_Y - ROOM_CROP.y * PX, 'shelf-room-day')
      .setOrigin(0).setScale(PX).setCrop(ROOM_CROP.x, ROOM_CROP.y, ROOM_CROP.w, ROOM_CROP.h);
    // A thin dark frame around the room picture
    this.add.graphics().lineStyle(4, 0x1d1411, 1).strokeRect(ROOM_X - 2, ROOM_Y - 2, ROOM_CROP.w * PX + 4, ROOM_CROP.h * PX + 4);
    // The grow tent (drawn shapes, a placeholder until pixel art), shown instead of the shelf when it's picked
    this.tentArt = this.add.graphics();
    this.rackLetter = undefined;
    // Tabs to switch between grow spaces, once you have more than one
    this.roomTabs = [];
    // Gear stands on the floor once you own it
    this.humidifier = this.add.image(ROOM_X + 60, FLOOR_Y, 'gear-humidifier').setOrigin(0.5, 1).setScale(PX).setVisible(false);
    this.fanArt = this.add.image(ROOM_X + 140, FLOOR_Y, 'gear-fan').setOrigin(0.5, 1).setScale(PX).setVisible(false);
    for (let i = 0; i < MAX_SPRITES; i++) {
      const bag = this.add.image(240, SHELF_Y + PX, 'grow-bags', 0).setOrigin(0.5, 1).setScale(PX);
      const shroom = this.add.image(240, SHELF_Y - 60, 'pearl-oyster-stages', OYSTER.ready).setScale(PX).setVisible(false);
      const mold = this.add.image(0, 0, 'mold', MOLD.spot).setScale(PX).setVisible(false);
      const label = this.add.text(240, SHELF_Y + 44, '', {
        fontFamily: SERIF, fontSize: '16px', color: hex(C.cream), backgroundColor: hex(C.panel), padding: { x: 6, y: 2 },
      }).setOrigin(0.5, 0).setDepth(2);
      const hit = this.add.zone(240, SHELF_Y - 70, 110, 170).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.selectSlot(G.spotsIn(this.s, G.currentRoom(this.s))[i]));
      this.slots.push({ bag, shroom, mold, label, hit });
    }
    this.art = this.add.graphics();
    Object.keys(G.ROOMS).forEach((id, k) => {
      const tab = this.add.text(ROOM_X + 8 + k * 96, ROOM_Y + 8, G.room(id).short, {
        fontFamily: SERIF, fontSize: '17px', color: hex(C.cream), backgroundColor: hex(C.panel), padding: { x: 10, y: 4 },
      }).setDepth(3).setInteractive({ useHandCursor: true }).setVisible(false);
      tab.on('pointerup', () => this.switchRoom(id));
      tab.setData('room', id);
      this.roomTabs.push(tab);
    });
    // Right, top: the selected kit (wooden panel)
    panel(RX, 56, RW, 252);
    const tx = RX + 22, tw = RW - 44;
    this.stageTitle = this.add.text(tx, 70, '', { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) });
    this.stageDetail = this.add.text(tx, 100, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.tan), wordWrap: { width: tw }, maxLines: 2 });
    this.meters = this.add.graphics();
    this.meterLabels.push(
      this.add.text(tx, 142, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.cream) }),
      this.add.text(tx, 182, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.cream) }),
    );
    this.meterHint = this.add.text(tx, 146, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.dim), wordWrap: { width: tw }, maxLines: 2 });
    this.riskText = this.add.text(tx, 224, '', { fontFamily: SANS, fontSize: '14px', color: hex(C.cream), wordWrap: { width: tw } });
    this.feedback = this.add.text(tx, 248, '', { fontFamily: SANS, fontSize: '14px', color: hex(C.amber), wordWrap: { width: tw }, maxLines: 2 });

    // Right, bottom: notebook (log) and journal, on field-guide paper
    panel(RX, 316, RW, 140, UI.paperPanel);
    this.add.image(tx, 340, 'ui-icons', ICON.notebook).setScale(PX).setOrigin(0, 0.5);
    this.add.text(tx + 38, 328, 'Notebook', { fontFamily: SERIF, fontSize: '20px', color: '#4a2f1f' });
    this.logText = this.add.text(tx, 356, '', {
      fontFamily: SANS, fontSize: '14px', color: '#4a3524', wordWrap: { width: tw }, lineSpacing: 2,
    });
    this.orderText = this.add.text(tx, 404, '', { fontFamily: SANS, fontSize: '13px', color: '#6a3f1f', wordWrap: { width: tw }, maxLines: 1 });
    this.journalText = this.add.text(tx, 426, '', { fontFamily: SANS, fontSize: '13px', color: '#7a5a40', wordWrap: { width: tw } });
    // The journal line opens the collection journal
    this.add.zone(RX, 414, RW, 40).setOrigin(0).setInteractive({ useHandCursor: true })
      .on('pointerup', () => !this.overlay && showPopup(this, 'Mushroom journal', F.journalText(this.s), 15));

    // Bottom: actions
    this.mistBtn = new Button(this, 16, 472, 104, 56, 'Mist', () => this.act(G.mist(this.s)), C.care, C.careEdge, ICON.mist);
    this.fanBtn = new Button(this, 128, 472, 104, 56, 'Fan', () => this.act(G.fan(this.s)), C.care, C.careEdge, ICON.fan);
    this.cleanBtn = new Button(this, 240, 472, 116, 56, 'Clean', () => this.doClean(), C.care, C.careEdge, ICON.clean);
    this.mainBtn = new Button(this, 364, 472, 112, 56, '', () => this.mainAction());
    this.activitiesBtn = new Button(this, 484, 472, 130, 56, 'Activities', () => this.showActivities(), C.activity, C.activityEdge);
    this.outsideBtn = new Button(this, 622, 472, 146, 56, 'Go outside', () => this.goOutside(), C.button, C.buttonEdge, ICON.map);
    this.sleepBtn = new Button(this, 776, 472, 168, 56, 'Sleep', () => this.doSleep(), C.night, C.nightEdge, ICON.sleep);

    this.refresh();
    if (this.startData.message) this.setFeedback(this.startData.message);
    if (this.startData.sleepReason) this.doSleep(this.startData.sleepReason);
  }

  update(_time: number, delta: number) {
    if (this.overlay || popupOpen(this)) return; // the clock stops while a report or panel is open
    const t = this.clock.tick(this.s, delta);
    if (!t.moved) return;
    if (t.bedtime) {
      this.doSleep('Midnight. You\'re worn out and fall asleep.');
      return;
    }
    if (t.hourChanged) {
      saveGame(this.s);
      this.refresh(); // meters move each hour
    } else if (G.clockText(this.s.minutes) !== this.lastShownClock) {
      this.refreshClock();
    }
  }

  private refreshClock() {
    this.lastShownClock = G.clockText(this.s.minutes);
    this.dayText.setText(`${O.weekdayShort(this.s.day)}, day ${this.s.day}  ·  ${this.lastShownClock}`);
  }

  private act(message: string) {
    this.setFeedback(message);
    saveGame(this.s);
    this.refresh();
  }

  private switchRoom(id: string) {
    if (this.overlay || id === G.currentRoom(this.s)) return;
    this.s.room = id;
    this.s.selected = G.spotsIn(this.s, id)[0] ?? 0;
    this.feedback.setText('');
    saveGame(this.s);
    this.refresh();
  }

  private selectSlot(i: number | undefined) {
    if (this.overlay || i === undefined || i >= this.s.grows.length || i === this.s.selected) return;
    this.s.selected = i;
    this.feedback.setText('');
    saveGame(this.s);
    this.refresh();
  }

  private goOutside() {
    if (this.overlay) return;
    saveGame(this.s);
    const r = G.currentRoom(this.s);
    this.scene.start('Map', { state: this.s, at: r === 'shed' || r === 'shed2' ? 'shed' : 'cabin' });
  }

  private doClean() {
    const { message, bedtime } = G.clean(this.s);
    this.act(message);
    if (bedtime) this.doSleep('Midnight. You finish scrubbing and fall into bed.');
  }

  private mainAction() {
    const g = G.cur(this.s);
    if (!g) {
      const ids = G.kitsInStock(this.s);
      if (ids.length > 1) this.chooseKit(ids);
      else this.act(G.startKit(this.s));
    }
    else if (g.stage === 'spent' || g.stage === 'lost') this.act(G.compost(this.s));
    else if (G.canHarvest(g)) this.act(G.harvest(this.s));
  }

  private doSleep(reason?: string) {
    if (this.overlay) return;
    this.clock.reset();
    const dayBefore = this.s.day;
    const { nights, report } = G.sleepUntilSomethingHappens(this.s);
    report.push(...O.morningOrderCheck(this.s));
    saveGame(this.s);
    this.refresh();
    // The morning news goes on the shelf card (and in the notebook), so nothing needs a tap to dismiss.
    this.showMorningNews(nights, report);
    this.playNight(dayBefore, nights, reason);
  }

  /** Puts the overnight report in the feedback area, trimmed to fit; the full text is in the notebook. */
  private showMorningNews(nights: number, report: string[]) {
    const head = nights > 1 ? `You slept ${nights} nights. ` : 'Good morning! ';
    this.setFeedback(head + report.join(' '));
  }

  /** Shows a message under the kit details, trimmed to two lines; the full text is in the notebook. */
  private setFeedback(full: string) {
    const fits = (t: string) => this.feedback.getWrappedText(t).length <= 2;
    if (fits(full)) {
      this.feedback.setText(full);
      return;
    }
    const words = full.split(' ');
    while (words.length > 4 && !fits(words.join(' ') + '… (see notebook)')) words.pop();
    this.feedback.setText(words.join(' ') + '… (see notebook)');
  }

  /**
   * A short night-time animation: the screen goes dark, the moon rises, the clock runs to morning,
   * then it fades back to the cabin by itself. Tap to skip.
   */
  private playNight(dayBefore: number, nights: number, reason?: string) {
    const total = Math.max(1, G.TIME.sleepAnimationSeconds) * 1000;
    const c = this.add.container(0, 0).setDepth(10);
    const sky = this.add.rectangle(0, 0, 960, 540, 0x291b20, 1).setOrigin(0).setInteractive();
    const dawn = this.add.rectangle(0, 0, 960, 540, C.fog, 1).setOrigin(0).setAlpha(0);
    c.add([sky]);
    // Stars twinkling
    for (let i = 0; i < 40; i++) {
      const star = this.add.rectangle(Phaser.Math.Between(20, 940), Phaser.Math.Between(20, 360), 3, 3, 0xfbe9d0, 1).setAlpha(0);
      c.add(star);
      this.tweens.add({ targets: star, alpha: { from: 0, to: Phaser.Math.FloatBetween(0.4, 1) }, duration: 600, delay: Phaser.Math.Between(0, 1200), yoyo: true, repeat: -1, repeatDelay: Phaser.Math.Between(200, 1400) });
    }
    // The moon arcs across the sky
    const moon = this.add.graphics();
    moon.fillStyle(0xffe2a0, 1).fillCircle(0, 0, 34);
    moon.fillStyle(0x291b20, 1).fillCircle(14, -8, 30);
    moon.setPosition(120, 330);
    c.add(moon);
    this.tweens.add({ targets: moon, x: 840, duration: total * 0.8, ease: 'Linear' });
    // Counters aren't tied to an object, so they're kept here and stopped when the night is skipped
    // (otherwise they keep writing to text that's already gone, which froze the game).
    const counters: Phaser.Tweens.Tween[] = [];
    counters.push(this.tweens.addCounter({ from: 0, to: 1, duration: total * 0.8, onUpdate: (tw) => moon.setY(330 - Math.sin(tw.getValue()! * Math.PI) * 220) }));
    // A sleeping cabin silhouette with a lit window that goes out
    const cabin = this.add.graphics();
    cabin.fillStyle(0x1b1418, 1).fillRect(0, 430, 960, 110);
    cabin.fillTriangle(380, 430, 480, 350, 580, 430).fillRect(400, 430, 160, 70);
    for (let x = 0; x < 960; x += 46) cabin.fillTriangle(x, 440, x + 23, 380 - ((x * 7) % 40), x + 46, 440);
    const lamp = this.add.rectangle(480, 455, 26, 22, 0xffb54d, 1);
    c.add([cabin, lamp]);
    this.tweens.add({ targets: lamp, alpha: 0, duration: 500, delay: 400 });
    // Floating Zzz
    for (let i = 0; i < 3; i++) {
      const z = this.add.text(500, 400, 'z', { fontFamily: SERIF, fontSize: `${22 + i * 8}px`, color: hex(0xfbe9d0) }).setAlpha(0);
      c.add(z);
      this.tweens.add({ targets: z, x: 540 + i * 18, y: 300 - i * 30, alpha: { from: 0.9, to: 0 }, duration: 1600, delay: 300 + i * 450, repeat: -1, repeatDelay: 300 });
    }
    // Clock running from bedtime to morning
    const caption = this.add.text(480, 60, reason ?? 'Goodnight.', { fontFamily: SANS, fontSize: '18px', color: hex(0xfbe9d0), align: 'center', wordWrap: { width: 760 } }).setOrigin(0.5, 0);
    const clockText = this.add.text(480, 130, '', { fontFamily: SERIF, fontSize: '44px', color: hex(0xfbe9d0) }).setOrigin(0.5, 0);
    const dayText = this.add.text(480, 190, `Day ${dayBefore}`, { fontFamily: SERIF, fontSize: '22px', color: hex(0xb7a6a0) }).setOrigin(0.5, 0);
    const skip = this.add.text(940, 520, 'Tap to skip', { fontFamily: SANS, fontSize: '14px', color: hex(0xb7a6a0) }).setOrigin(1, 1);
    c.add([caption, clockText, dayText, skip, dawn]);
    // Each night the clock runs from midnight to morning; several nights in a row spin through faster.
    const morning = G.TIME.dayStartHour * 60;
    const totalNights = Math.max(1, nights);
    counters.push(this.tweens.addCounter({
      from: 0, to: totalNights, duration: total * 0.7, delay: total * 0.1,
      onUpdate: (tw) => {
        const v = Math.min(tw.getValue()!, totalNights - 0.0001);
        const n = Math.floor(v);
        clockText.setText(G.clockText((v - n) * morning));
        dayText.setText(`Night of day ${dayBefore + n}`);
      },
      onComplete: () => {
        clockText.setText(G.clockText(morning));
        dayText.setText(`Morning of day ${this.s.day}`);
      },
    }));
    // Dawn: fade to fog-white, then reveal the cabin
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      for (const t of counters) t.remove();
      this.tweens.killTweensOf(c.list);
      this.tweens.add({ targets: c, alpha: 0, duration: 450, onComplete: () => { c.destroy(); this.overlay = undefined; } });
    };
    this.tweens.add({ targets: dawn, alpha: 0.85, duration: total * 0.15, delay: total * 0.8, onComplete: finish });
    let canSkip = false;
    this.time.delayedCall(400, () => (canSkip = true));
    sky.on('pointerup', () => canSkip && finish());
    this.input.keyboard?.once('keydown-SPACE', () => canSkip && finish());
    this.overlay = c;
  }

  /** When there's more than one kind of kit in the cupboard, pick which one to start. */
  private chooseKit(ids: string[]) {
    if (this.overlay) return;
    const c = this.add.container(0, 0).setDepth(10);
    const dim = this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    const h = 150 + ids.length * 92;
    const top = (540 - h) / 2;
    const box = framePanel(this, 170, top, 620, h);
    const title = this.add.text(480, top + 16, 'Which kit will you start?', { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    c.add([dim, box, title]);
    const close = () => {
      c.destroy();
      this.overlay = undefined;
    };
    ids.forEach((id, i) => {
      const sp = G.species(id);
      const y = top + 62 + i * 92;
      c.add(new Button(this, 200, y, 560, 48, `${sp.name}  ·  ${this.s.kitStock[id]} in the cupboard`, () => {
        close();
        this.act(G.startKit(this.s, id));
      }, C.button, C.buttonEdge));
      c.add(this.add.text(204, y + 52, sp.needs ?? sp.flavor, { fontFamily: SANS, fontSize: '13px', color: hex(C.tan), wordWrap: { width: 552 }, maxLines: 2 }));
    });
    c.add(new Button(this, 380, top + h - 70, 200, 52, 'Back', close, C.plain, C.plainEdge));
    this.overlay = c;
  }

  private showActivities() {
    if (this.overlay) return;
    const c = this.add.container(0, 0).setDepth(10);
    const dim = this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    const box = framePanel(this, 170, 24, 620, 492);
    const left = G.hoursLeftToday(this.s);
    const title = this.add.text(480, 40, 'What will you do?', { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    const sub = this.add.text(480, 74, `${left} hours until bedtime. The clock keeps running for your mushrooms.`, {
      fontFamily: SANS, fontSize: '15px', color: hex(C.tan),
    }).setOrigin(0.5, 0);
    const townNote = this.add.text(480, 106 + G.ACTIVITIES.length * 62 + 4, 'To forage, tap Go outside and look for sparkles in the woods. To sell, shop or find odd jobs, walk on to Port Bellows.', {
      fontFamily: SANS, fontSize: '15px', color: hex(C.dim), wordWrap: { width: 540 }, align: 'center',
    }).setOrigin(0.5, 0);
    c.add([dim, box, title, sub, townNote]);
    const close = () => {
      c.destroy();
      this.overlay = undefined;
    };
    G.ACTIVITIES.forEach((a, i) => {
      const label = `${a.name}  ·  ${a.hours} h${a.status === 'placeholder' ? '  (preview)' : ''}`;
      const b = new Button(this, 200, 106 + i * 62, 560, 52, label, () => {
        close();
        const { message, bedtime } = G.doActivity(this.s, a.id);
        saveGame(this.s);
        this.setFeedback(message);
        this.refresh();
        if (bedtime) this.doSleep('Midnight. You get home exhausted and fall straight into bed.');
      }, C.plain, C.plainEdge);
      b.setEnabled(a.hours <= left);
      c.add(b);
    });
    c.add(new Button(this, 380, 432, 200, 52, 'Back', close, C.plain, C.plainEdge));
    this.overlay = c;
  }

  private refresh() {
    const s = this.s;
    const g = G.cur(s);
    this.refreshClock();
    this.status.refresh();

    const multi = s.grows.length > 1;
    const label = G.stageLabel(g);
    this.stageTitle.setText(multi ? `${G.spotName(s, s.selected)}  ·  ${label.title}` : label.title);
    const kits = G.kitsTotal(s);
    if (!g) {
      this.stageDetail.setText(kits > 0
        ? `Tap Start kit to begin. In the cupboard: ${G.kitsText(s)}.`
        : 'No kits left. Buy one at the general store in Port Bellows (tap Go outside).');
    } else this.stageDetail.setText(`${G.species(g.speciesId).name}. ${label.detail}`);
    this.drawArt();
    this.drawMeters();

    // Buttons
    this.mistBtn.setEnabled(true); // always tappable; the game explains when it isn't needed
    this.fanBtn.setEnabled(true);
    const live = G.spotsIn(s, G.currentRoom(s)).map((i) => s.grows[i]).filter((k): k is Grow => !!k && k.stage !== 'spent' && k.stage !== 'lost');
    const anySpot = live.some((k) => k.contamination);
    this.cleanBtn.setText(anySpot ? 'Cut out' : 'Clean').setEnabled(anySpot || live.some((k) => k.cleanliness < 100));
    if (!g) this.mainBtn.setText('Start kit').setEnabled(kits > 0);
    else if (g.stage === 'spent') this.mainBtn.setText('Compost').setEnabled(true);
    else if (g.stage === 'lost') this.mainBtn.setText('Throw out').setEnabled(true);
    else this.mainBtn.setText('Harvest').setEnabled(G.canHarvest(g));
    this.sleepBtn.setText(G.sleepLabel(s));

    // Notebook: newest first
    this.logText.setText(
      s.log.slice(0, 6).map((e) => `Day ${e.day}: ${e.text}`).join('\n'),
    );
    // Trim if it overflows the panel
    const order = O.orderShort(s);
    this.orderText.setText(order);
    while (this.logText.height > (order ? 46 : 68) && this.logText.text.includes('\n')) {
      this.logText.setText(this.logText.text.slice(0, this.logText.text.lastIndexOf('\n')));
    }

    F.forageState(s);
    const grown = Object.keys(s.journal).length;
    const wild = F.FORAGE.finds.filter((f) => s.found![f.id]).length;
    const waiting = s.finds!.length;
    this.journalText.setText(
      `📖 Journal: ${grown} grown, ${wild} of ${F.FORAGE.finds.length} wild finds${waiting ? `, ${waiting} waiting for ${F.FORAGE.expert.name}` : ''}.  Tap to open.`,
    );
  }

  private drawMeters() {
    const m = this.meters;
    m.clear();
    const g = G.cur(this.s);
    const [hum, air] = this.meterLabels;
    this.drawRisk();
    if (!g || !G.needsCare(g)) {
      hum.setText('');
      air.setText('');
      this.meterHint.setText(
        !g || g.stage === 'spent' || g.stage === 'lost' ? '' : G.species(g.speciesId).needs ?? 'Humidity and fresh air will matter once the mushrooms start to fruit.',
      );
      return;
    }
    this.meterHint.setText('');
    const sp = G.species(g.speciesId);
    const bar = (y: number, value: number, goodMin: number, goodMax: number, color: number) => {
      const x = RX + 22, w = RW - 54, h = 12;
      m.fillStyle(C.track, 1).fillRoundedRect(x, y, w, h, 7);
      m.fillStyle(C.green, 0.22).fillRect(x + (w * goodMin) / 100, y, (w * (goodMax - goodMin)) / 100, h);
      m.fillStyle(color, 1).fillRoundedRect(x, y, Math.max(8, (w * value) / 100), h, 7);
      m.lineStyle(2, C.cream, 0.8).lineBetween(x + (w * goodMin) / 100, y - 3, x + (w * goodMin) / 100, y + h + 3);
    };
    const hOk = g.humidity >= sp.humidity.goodMin && g.humidity < sp.humidity.tooWet;
    const aOk = g.freshAir >= sp.freshAir.goodMin;
    const gear = G.gearRunning(this.s, G.currentRoom(this.s));
    hum.setText(`Humidity ${g.humidity}%  ${hOk ? '✓ good' : g.humidity < sp.humidity.goodMin ? '✗ too dry, mist soon' : '✗ too wet'}${gear.humidity ? `  ·  ${gear.humidity}` : ''}`);
    air.setText(`Fresh air ${g.freshAir}%  ${aOk ? '✓ good' : '✗ stuffy, fan soon'}${gear.air ? `  ·  ${gear.air}` : ''}`);
    bar(162, g.humidity, sp.humidity.goodMin, sp.humidity.tooWet - 1, hOk ? C.blue : C.amber);
    bar(202, g.freshAir, sp.freshAir.goodMin, 100, aOk ? C.blue : C.amber);
  }

  /** One line about shelf cleanliness and tonight's mold risk (words and symbols, not only colour). */
  private drawRisk() {
    this.setRiskText();
    this.feedback.setY(this.riskText.text ? this.riskText.y + this.riskText.height + 4 : 248);
  }

  private setRiskText() {
    const g = G.cur(this.s);
    if (!g || g.stage === 'spent' || g.stage === 'lost') {
      this.riskText.setText('');
      return;
    }
    if (g.contamination) {
      const c = G.contaminant(g.contamination.type);
      this.riskText.setColor(hex(C.red)).setText(`⚠ ${c.name} spot! Cut it out today or it spreads.`);
      return;
    }
    const near = G.moldyNeighbour(this.s, this.s.selected);
    if (near) {
      this.riskText.setColor(hex(C.red)).setText(`⚠ ${near} next to this bag has mold. Cut it out or throw it out today, or it may spread here tonight.`);
      return;
    }
    const r = G.contaminationRisk(g, G.roomMoldFactor(this.s, G.currentRoom(this.s)));
    const icon = r.level === 'Low' ? '✓' : r.level === 'Medium' ? '!' : '⚠';
    this.riskText
      .setColor(hex(r.level === 'Low' ? C.cream : r.level === 'Medium' ? C.amber : C.red))
      .setText(`${G.room(G.currentRoom(this.s)).short} ${g.cleanliness}% clean  ·  Mold risk: ${icon} ${r.level}${r.reason ? ` (${r.reason})` : ''}`);
  }

  /** Does this kit need something from the player right now? (Shown as ⚠ on its label.) */
  private needsAttention(g: Grow | null): boolean {
    if (!g) return false;
    if (g.contamination || g.stage === 'ready' || g.stage === 'spent' || g.stage === 'lost') return true;
    if (!G.needsCare(g)) return false;
    const sp = G.species(g.speciesId);
    return g.humidity < sp.humidity.goodMin || g.freshAir < sp.freshAir.goodMin;
  }

  /** The grow kits in the grow space on screen, using the pixel sprites. Which picture shows depends on the stage. */
  private drawArt() {
    const a = this.art;
    a.clear();
    const s = this.s;
    const roomId = G.currentRoom(s);
    if (!s.spotRooms?.length) s.spotRooms = s.grows.map(() => 'shelf');
    const spots = G.spotsIn(s, roomId);
    if (!spots.includes(s.selected)) s.selected = spots[0] ?? 0;
    const inShed = roomId === 'shed' || roomId === 'shed2';
    const inTent = roomId === 'tent' || inShed; // the tent and the shed racks both hold two rows of four
    this.placeText.setText(inShed ? 'The old shed' : roomId === 'tent' ? 'Grow tent' : 'Your cabin');
    // Tabs, once there's more than one grow space
    const owned = G.roomsOwned(s);
    for (const tab of this.roomTabs) {
      const id = tab.getData('room') as string;
      const have = owned.length > 1 && owned.includes(id);
      const warn = G.spotsIn(s, id).some((i) => this.needsAttention(s.grows[i]));
      const on = id === roomId;
      tab.setVisible(have).setText(`${on ? '▶ ' : ''}${G.room(id).short}${warn ? ' ⚠' : ''}`)
        .setColor(hex(on ? C.cream : C.tan)).setBackgroundColor(hex(on ? C.button : C.panel));
    }
    let tx = ROOM_X + 8;
    for (const tab of this.roomTabs) if (tab.visible) { tab.setX(tx); tx += tab.width + 8; }

    // The lantern-lit room after 7 PM, the daylight room before
    const night = s.minutes >= 19 * 60;
    this.room.setTexture(night ? 'shelf-room-night' : 'shelf-room-day').setVisible(!inTent);
    if (inShed) this.drawShed(night, roomId);
    else this.drawTent(inTent, night);
    // Gear you own stands on the floor
    const gear = G.gearRunning(s, roomId);
    const humidifier = !inTent && !!gear.humidity && gear.humidity !== 'tent on';
    this.humidifier.setVisible(humidifier);
    this.fanArt.setVisible(!inTent && !!gear.air).setX(ROOM_X + (humidifier ? 140 : 60));
    const multi = s.grows.length > 1;
    const sc = slotScale(spots.length);
    const xs = SLOT_X[spots.length] ?? SLOT_X[MAX_SLOTS];
    if (!inTent && gear.tent) {
      // The humidity tent: a clear plastic cover over the whole shelf (placeholder until pixel art)
      a.fillStyle(0xeaf4f4, 0.1).fillRoundedRect(ROOM_X + 8, SHELF_Y - 176, 448, 176, { tl: 26, tr: 26, bl: 0, br: 0 });
      a.lineStyle(2, 0xeaf4f4, 0.45).strokeRoundedRect(ROOM_X + 8, SHELF_Y - 176, 448, 176, { tl: 26, tr: 26, bl: 0, br: 0 });
      a.lineStyle(2, 0xffffff, 0.25).lineBetween(ROOM_X + 28, SHELF_Y - 156, ROOM_X + 28, SHELF_Y - 60);
    }
    this.slots.forEach((slot, k) => {
      const i = spots[k];
      const has = i !== undefined;
      const cols = G.room(roomId).cols;
      const x = ROOM_X + (inTent ? TENT_X[k % cols] : xs[k] ?? 248);
      const baseY = inTent ? TENT_ROWS[Math.floor(k / cols)] ?? TENT_ROWS[1] : SHELF_Y;
      slot.hit.setPosition(x, baseY - 64).setSize(110, inTent ? 150 : 170);
      if (has) slot.hit.setInteractive({ useHandCursor: multi });
      else slot.hit.disableInteractive();
      const g = has ? s.grows[i] : null;
      slot.label.setVisible(has && multi).setPosition(x, inTent ? baseY + 4 : baseY + 44);
      if (has && multi) {
        const sel = i === s.selected;
        slot.label.setText(`${sel ? '▶ ' : ''}${inTent ? k + 1 : G.spotName(s, i)}${this.needsAttention(g) ? ' ⚠' : ''}`)
          .setColor(hex(sel ? C.cream : C.tan))
          .setBackgroundColor(hex(sel ? C.button : C.panel));
      }
      this.drawSlot(slot, has ? g : undefined, x, sc, baseY);
      if (has && multi && i === s.selected) {
        // A soft frame around the selected kit
        a.lineStyle(3, 0xfff1c8, 0.85).strokeRoundedRect(x - 54, baseY - (inTent ? 150 : 160), 108, inTent ? 154 : 164, 8);
      }
    });
  }

  /**
   * A rack in the old shed, drawn with shapes until ChatGPT's pixel art arrives:
   * weathered plank walls, a little window, and a wooden rack with two shelves.
   */
  private drawShed(night: boolean, roomId: string) {
    const t = this.tentArt;
    t.clear();
    const x0 = ROOM_X, y0 = ROOM_Y, w = ROOM_CROP.w * PX, h = ROOM_CROP.h * PX;
    const sealed = this.s.owned.includes('shed_walls');
    // Plank walls (paler once sealed and insulated), with gaps of daylight while it's drafty
    t.fillStyle(night ? 0x3b2c26 : sealed ? 0x8a6d50 : 0x6e5a48, 1).fillRect(x0, y0, w, h);
    for (let px = x0; px < x0 + w; px += 38) {
      t.fillStyle(0x000000, 0.18).fillRect(px, y0, 3, h);
      if (!sealed) t.fillStyle(night ? 0x5a6470 : 0xdfe8e4, 0.5).fillRect(px + 1, y0 + 20 + ((px * 13) % 90), 2, 26);
    }
    t.fillStyle(night ? 0x2a1e1a : 0x4a3b30, 1).fillRect(x0, y0 + h - 18, w, 18);
    // A small cobwebbed window
    const wx = x0 + w / 2 - 36;
    t.fillStyle(0x2c1f1a, 1).fillRect(wx - 5, y0 + 37, 82, 36);
    t.fillStyle(night ? 0x2f3b4a : 0xb8ccd0, 1).fillRect(wx, y0 + 42, 72, 26);
    t.lineStyle(3, 0x2c1f1a, 1).lineBetween(wx + 36, y0 + 42, wx + 36, y0 + 68).lineBetween(wx, y0 + 55, wx + 72, y0 + 55);
    // The rack: two plank shelves on posts
    t.fillStyle(0x5a4030, 1).fillRect(x0 + 12, y0 + 66, 10, h - 80).fillRect(x0 + w - 22, y0 + 66, 10, h - 80);
    for (const ry of TENT_ROWS) t.fillStyle(0x9a7550, 1).fillRect(x0 + 12, ry + 2, w - 24, 10).fillStyle(0x6e5238, 1).fillRect(x0 + 12, ry + 10, w - 24, 3);
    // Rack letter, and the clean-room filter and climate box once owned
    t.fillStyle(0xeef2e6, 0.9).fillRoundedRect(x0 + w - 54, y0 + 40, 36, 30, 4);
    const label = roomId === 'shed2' ? 'B' : 'A';
    this.rackLetter ??= this.add.text(0, 0, '', { fontFamily: SERIF, fontSize: '20px', color: '#4a2f1f' }).setOrigin(0.5).setDepth(1);
    this.rackLetter.setText(label).setPosition(x0 + w - 36, y0 + 55).setVisible(true);
    if (this.s.owned.includes('shed_climate')) {
      const cx = wx - 70, cy = y0 + 42;
      t.fillStyle(0xe8e4d8, 1).fillRoundedRect(cx, cy, 40, 28, 4);
      t.fillStyle(0x3b4341, 1).fillCircle(cx + 13, cy + 14, 7);
      t.fillStyle(0x84b08f, 1).fillCircle(cx + 31, cy + 14, 3);
    }
    if (this.s.owned.includes('shed_cleanroom')) {
      const fx = wx + 102, fy = y0 + 42;
      t.fillStyle(0xd8dcd6, 1).fillRect(fx, fy, 28, 28);
      t.lineStyle(1, 0x6b7471, 1);
      for (let k = 0; k < 5; k++) t.lineBetween(fx + 2, fy + 3 + k * 5, fx + 26, fy + 3 + k * 5);
    }
  }

  /**
   * The grow tent in the spare room, drawn with shapes until ChatGPT's pixel art arrives:
   * a dark zip-up tent with a silver lining, two wire shelves, and the climate controller once owned.
   */
  private drawTent(show: boolean, night: boolean) {
    const t = this.tentArt;
    t.clear();
    this.rackLetter?.setVisible(false);
    if (!show) return;
    const x0 = ROOM_X, y0 = ROOM_Y, w = ROOM_CROP.w * PX, h = ROOM_CROP.h * PX;
    // Spare-room wall and floor
    t.fillStyle(night ? 0x3a2a30 : 0x6b5a4a, 1).fillRect(x0, y0, w, h);
    t.fillStyle(night ? 0x2a1e22 : 0x4a3b30, 1).fillRect(x0, y0 + h - 18, w, 18);
    // The tent: black fabric frame, silver lining inside, poles at the corners
    t.fillStyle(0x1f2422, 1).fillRect(x0 + 6, y0 + 40, w - 12, h - 52);
    t.fillStyle(night ? 0x6f7a7c : 0xaab4b4, 1).fillRect(x0 + 16, y0 + 50, w - 32, h - 72);
    for (let sx = x0 + 24; sx < x0 + w - 20; sx += 22) t.fillStyle(0xffffff, night ? 0.04 : 0.1).fillRect(sx, y0 + 50, 8, h - 72);
    // Rolled-up door flap along the top, with a zip
    t.fillStyle(0x2c3330, 1).fillRoundedRect(x0 + 10, y0 + 30, w - 20, 22, 8);
    t.lineStyle(2, 0x8a9391, 1).lineBetween(x0 + 20, y0 + 41, x0 + w - 20, y0 + 41);
    // A grow light glowing at the top
    t.fillStyle(0xfff3c4, night ? 0.9 : 0.7).fillRect(x0 + 120, y0 + 56, w - 240, 6);
    t.fillStyle(0xfff3c4, 0.08).fillTriangle(x0 + 120, y0 + 62, x0 + w - 120, y0 + 62, x0 + w / 2, y0 + 200);
    // Two wire shelves
    for (const ry of TENT_ROWS) {
      t.fillStyle(0x5d6664, 1).fillRect(x0 + 18, ry + 2, w - 36, 6);
      t.lineStyle(2, 0x3b4341, 1);
      for (let sx = x0 + 22; sx < x0 + w - 18; sx += 14) t.lineBetween(sx, ry + 2, sx, ry + 8);
    }
    // The climate controller: a small box with a dial and a green light, hanging on a pole
    if (G.gearRunning(this.s, 'tent').controller) {
      const cx = x0 + w - 64, cy = y0 + 26;
      t.fillStyle(0xe8e4d8, 1).fillRoundedRect(cx, cy, 40, 28, 4);
      t.fillStyle(0x3b4341, 1).fillCircle(cx + 13, cy + 14, 7);
      t.fillStyle(0x84b08f, 1).fillCircle(cx + 31, cy + 14, 3);
    }
  }

  /** g === undefined means this spot isn't owned yet; null means owned but empty. */
  private drawSlot(slot: SlotArt, g: Grow | null | undefined, x: number, sc: number, baseY: number) {
    const a = this.art;
    const { bag, shroom, mold } = slot;
    shroom.setVisible(false).setScale(sc);
    mold.setVisible(false).setScale(sc);
    bag.clearTint().setPosition(x, baseY + PX).setScale(sc);
    if (g === undefined) {
      bag.setVisible(false);
      return;
    }
    if (!g) {
      // An empty spot waiting for a kit: a dashed outline on the wall
      bag.setVisible(false);
      a.lineStyle(3, 0x2a1a12, 0.7);
      for (let y = baseY - 116; y < baseY - 4; y += 14) {
        a.lineBetween(x - 46, y, x - 46, y + 7).lineBetween(x + 46, y, x + 46, y + 7);
      }
      for (let xx = x - 46; xx < x + 46; xx += 14) a.lineBetween(xx, baseY - 116, xx + 7, baseY - 116);
      return;
    }
    bag.setVisible(true);
    const sp = G.species(g.speciesId);
    const top = baseY + PX - bag.displayHeight;

    if (g.stage === 'colonizing') {
      const frac = (g.daysInStage + 1) / (sp.colonizeDays + 1);
      bag.setFrame(BAG.colonizing[Math.min(3, Math.floor(frac * 3.999))]);
    } else if (g.stage === 'resting') bag.setFrame(BAG.colonizing[3]);
    else if (g.stage === 'spent') bag.setFrame(BAG.spent);
    else bag.setFrame(BAG.open);

    if (g.stage === 'lost') {
      // Ruined: mold all over the bag. Green mold is drawn green already; other molds get their colour.
      const type = g.lostTo ?? 'green_mold';
      mold.setFrame(MOLD.lost).setPosition(x, top + 64).setVisible(true);
      if (type === 'green_mold') mold.clearTint(); else mold.setTint(Number(G.contaminant(type).color));
      return;
    }
    if (g.contamination) {
      // A spot of mold, with a warning marker so it doesn't rely on colour alone
      const type = g.contamination.type;
      mold.setFrame(MOLD.spot).setPosition(x - 22, top + 84).setVisible(true);
      if (type === 'green_mold') mold.clearTint(); else mold.setTint(Number(G.contaminant(type).color));
      const wx = x - 44;
      a.fillStyle(0x2a1a12, 1).fillTriangle(wx - 18, top + 30, wx, top - 2, wx + 18, top + 30);
      a.fillStyle(C.red, 1).fillTriangle(wx - 14, top + 27, wx, top + 2, wx + 14, top + 27);
      a.fillStyle(C.cream, 1).fillRect(wx - 1, top + 10, 3, 9).fillRect(wx - 1, top + 21, 3, 3);
    }

    // Mushrooms growing out of the cut in the bag
    let frame = -1;
    if (g.stage === 'pinning') frame = OYSTER.pins;
    if (g.stage === 'fruiting') frame = g.daysInStage === 0 ? OYSTER.pins : OYSTER.babies;
    if (g.stage === 'ready') frame = OYSTER.ready;
    if (frame < 0) return;
    const overripe = g.stage === 'ready' && g.daysInStage >= 2;
    if (overripe) frame = OYSTER.tooLate; // curled and drying, past their best
    const look = SPECIES_ART[g.speciesId] ?? SPECIES_ART.pearl_oyster;
    if (look.image) {
      // One picture, drawn smaller while it's young (placeholder until a stage sheet exists)
      const size = look.sizes?.[frame] ?? 1;
      shroom.setTexture(look.image).setScale(sc * size).setOrigin(0.5, 1).setPosition(x, top + 74).setVisible(true);
    } else {
      shroom.setTexture(look.sheet ?? 'pearl-oyster-stages', frame).setOrigin(0.5).setPosition(x, top + 50).setVisible(true);
    }
    const dull = !overripe && g.quality < 65;
    if (overripe && look.oldTint) shroom.setTint(look.oldTint);
    else if (look.tint) shroom.setTint(dull ? 0xb8c4cc : look.tint);
    else if (dull) shroom.setTint(0xe6dfd0); // a little dull
    else shroom.clearTint();
    if (overripe) a.fillStyle(0xffffff, 0.6).fillRect(x - 60, baseY - 4, 120, 4); // spore dust
  }
}
