import Phaser from 'phaser';
import * as G from '../game/growLogic';
import { ClockTicker } from '../game/clockTicker';
import { saveGame } from '../game/save';
import type { GameState, Grow } from '../game/types';
import { Button } from '../ui/Button';
import { StatusBar } from '../ui/StatusBar';
import { popupOpen, showPopup } from './PopupScene';
import * as F from '../game/forage';
import { C, SANS, SERIF, drawCabinWall, hex } from '../ui/theme';

/** Pixel sprites are drawn 3x their real size. */
const PX = 3;
/** Top of the shelf board in the cabin-corner picture (row 44 of 50). */
const SHELF_Y = 58 + 44 * PX;
const PIXEL_SPRITES = [
  'cabin-corner', 'bag-0', 'bag-1', 'bag-2', 'bag-3', 'bag-open', 'bag-spent',
  'oyster-pins', 'oyster-babies', 'oyster-young', 'oyster-ready', 'mold-spot', 'mold-lost',
];
/** Where each shelf spot's kit stands, depending on how many spots you own. */
const SLOT_X: Record<number, number[]> = { 1: [240], 2: [160, 340], 3: [100, 240, 380], 4: [82, 186, 292, 398] };
/** The most shelf spots the screen has room for. */
const MAX_SLOTS = 4;
/** Kits are drawn smaller (2x instead of 3x) once three or more share the shelf. */
const slotScale = (spots: number) => (spots >= 3 ? 2 : PX);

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
    for (const key of PIXEL_SPRITES) this.load.image(key, `assets/pixel/${key}.png`);
  }

  create() {
    // Keep pixel art crisp when scaled up (no blurring), without affecting text.
    for (const key of PIXEL_SPRITES) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.meterLabels = [];
    this.slots = [];
    this.overlay = undefined;
    this.clock.reset();
    const panel = (x: number, y: number, w: number, h: number) => {
      const g = this.add.graphics();
      g.fillStyle(C.panel, 1).fillRoundedRect(x, y, w, h, 12);
      g.lineStyle(2, C.panelEdge, 1).strokeRoundedRect(x, y, w, h, 12);
    };

    // Cabin wall behind everything, and a top bar
    drawCabinWall(this, 532);
    const top = this.add.graphics();
    top.fillStyle(C.panel, 1).fillRect(0, 0, 960, 48);
    top.fillStyle(C.panelEdge, 1).fillRect(0, 48, 960, 2);
    this.dayText = this.add.text(20, 14, '', { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) });
    this.add.text(360, 18, 'Your cabin', { fontFamily: SERIF, fontSize: '18px', color: hex(C.tan) }).setOrigin(0.5, 0);
    this.status = new StatusBar(this, this.s);

    // Left: the shelf card
    panel(16, 56, 448, 400);
    // The shelf's corner of the cabin, in pixel art (sprites live in public/assets/pixel/)
    this.add.image(18, 58, 'cabin-corner').setOrigin(0).setScale(PX);
    for (let i = 0; i < MAX_SLOTS; i++) {
      const bag = this.add.image(240, SHELF_Y, 'bag-0').setOrigin(0.5, 1).setScale(PX);
      const shroom = this.add.image(240, SHELF_Y - 60, 'oyster-ready').setScale(PX).setVisible(false);
      const mold = this.add.image(0, 0, 'mold-spot').setScale(PX).setVisible(false);
      const label = this.add.text(240, 62, '', {
        fontFamily: SANS, fontSize: '15px', color: hex(C.cream), backgroundColor: hex(C.panel), padding: { x: 6, y: 2 },
      }).setOrigin(0.5, 0).setDepth(2);
      const hit = this.add.zone(240, SHELF_Y - 70, 170, 150).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.selectSlot(i));
      this.slots.push({ bag, shroom, mold, label, hit });
    }
    this.art = this.add.graphics();
    this.stageTitle = this.add.text(36, 212, '', { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) });
    this.stageDetail = this.add.text(36, 244, '', { fontFamily: SANS, fontSize: '17px', color: hex(C.tan), wordWrap: { width: 410 } });
    this.meters = this.add.graphics();
    this.meterLabels.push(
      this.add.text(36, 274, '', { fontFamily: SANS, fontSize: '16px', color: hex(C.cream) }),
      this.add.text(36, 314, '', { fontFamily: SANS, fontSize: '16px', color: hex(C.cream) }),
    );
    this.meterHint = this.add.text(36, 284, '', { fontFamily: SANS, fontSize: '16px', color: hex(C.dim), wordWrap: { width: 410 } });
    this.riskText = this.add.text(36, 356, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.cream), wordWrap: { width: 410 } });
    this.feedback = this.add.text(36, 384, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.amber), wordWrap: { width: 410 } });

    // Right: notebook (log) and journal
    panel(480, 56, 464, 320);
    this.add.text(500, 70, 'Notebook', { fontFamily: SERIF, fontSize: '22px', color: hex(C.cream) });
    this.logText = this.add.text(500, 104, '', {
      fontFamily: SANS, fontSize: '15px', color: hex(C.tan), wordWrap: { width: 424 }, lineSpacing: 4,
    });
    panel(480, 388, 464, 68);
    this.journalText = this.add.text(500, 400, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.tan), wordWrap: { width: 424 } });
    // The whole journal panel opens the collection journal
    this.add.zone(480, 388, 464, 68).setOrigin(0).setInteractive({ useHandCursor: true })
      .on('pointerup', () => !this.overlay && showPopup(this, 'Mushroom journal', F.journalText(this.s), 15));

    // Bottom: actions
    this.mistBtn = new Button(this, 16, 472, 100, 56, 'Mist', () => this.act(G.mist(this.s)), C.care, C.careEdge);
    this.fanBtn = new Button(this, 128, 472, 100, 56, 'Fan', () => this.act(G.fan(this.s)), C.care, C.careEdge);
    this.cleanBtn = new Button(this, 240, 472, 100, 56, 'Clean', () => this.doClean(), C.care, C.careEdge);
    this.mainBtn = new Button(this, 352, 472, 112, 56, '', () => this.mainAction());
    this.activitiesBtn = new Button(this, 480, 472, 140, 56, 'Activities', () => this.showActivities(), C.activity, C.activityEdge);
    this.outsideBtn = new Button(this, 632, 472, 140, 56, 'Go outside', () => this.goOutside(), C.button, C.buttonEdge);
    this.sleepBtn = new Button(this, 784, 472, 160, 56, 'Sleep', () => this.doSleep(), C.night, C.nightEdge);

    this.refresh();
    if (this.startData.message) this.feedback.setText(this.startData.message);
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
    this.dayText.setText(`Day ${this.s.day}  ·  ${this.lastShownClock}`);
  }

  private act(message: string) {
    this.feedback.setText(message);
    saveGame(this.s);
    this.refresh();
  }

  private selectSlot(i: number) {
    if (this.overlay || i >= this.s.grows.length || i === this.s.selected) return;
    this.s.selected = i;
    this.feedback.setText('');
    saveGame(this.s);
    this.refresh();
  }

  private goOutside() {
    if (this.overlay) return;
    saveGame(this.s);
    this.scene.start('Map', { state: this.s, at: 'cabin' });
  }

  private doClean() {
    const { message, bedtime } = G.clean(this.s);
    this.act(message);
    if (bedtime) this.doSleep('Midnight. You finish scrubbing and fall into bed.');
  }

  private mainAction() {
    const g = G.cur(this.s);
    if (!g) this.act(G.startKit(this.s));
    else if (g.stage === 'spent' || g.stage === 'lost') this.act(G.compost(this.s));
    else if (G.canHarvest(g)) this.act(G.harvest(this.s));
  }

  private doSleep(reason?: string) {
    if (this.overlay) return;
    this.clock.reset();
    const dayBefore = this.s.day;
    const { nights, report } = G.sleepUntilSomethingHappens(this.s);
    saveGame(this.s);
    this.refresh();
    // The morning news goes on the shelf card (and in the notebook), so nothing needs a tap to dismiss.
    this.showMorningNews(nights, report);
    this.playNight(dayBefore, nights, reason);
  }

  /** Puts the overnight report in the feedback area, trimmed to fit; the full text is in the notebook. */
  private showMorningNews(nights: number, report: string[]) {
    const head = nights > 1 ? `You slept ${nights} nights. ` : 'Good morning! ';
    const full = head + report.join(' ');
    this.feedback.setText(full);
    const maxBottom = 452;
    if (this.feedback.y + this.feedback.height <= maxBottom) return;
    const words = full.split(' ');
    while (words.length > 4) {
      words.pop();
      this.feedback.setText(words.join(' ') + '… (more in the notebook)');
      if (this.feedback.y + this.feedback.height <= maxBottom) return;
    }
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

  private showActivities() {
    if (this.overlay) return;
    const c = this.add.container(0, 0).setDepth(10);
    const dim = this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    const box = this.add.graphics();
    box.fillStyle(C.panel, 1).fillRoundedRect(170, 24, 620, 492, 14);
    box.lineStyle(2, C.panelEdge, 1).strokeRoundedRect(170, 24, 620, 492, 14);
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
        this.feedback.setText(message);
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
    this.stageTitle.setText(multi ? `Kit ${s.selected + 1}  ·  ${label.title}` : label.title);
    if (!g) {
      this.stageDetail.setText(s.kits > 0
        ? `Tap Start kit to begin. You have ${s.kits} kit${s.kits > 1 ? 's' : ''} in the cupboard.`
        : 'No kits left. Buy one at the general store in Port Bellows (tap Go outside).');
    } else this.stageDetail.setText(label.detail);
    this.drawArt();
    this.drawMeters();

    // Buttons
    this.mistBtn.setEnabled(true); // always tappable; the game explains when it isn't needed
    this.fanBtn.setEnabled(true);
    const live = s.grows.filter((k): k is Grow => !!k && k.stage !== 'spent' && k.stage !== 'lost');
    const anySpot = live.some((k) => k.contamination);
    this.cleanBtn.setText(anySpot ? 'Cut out' : 'Clean').setEnabled(anySpot || live.some((k) => k.cleanliness < 100));
    if (!g) this.mainBtn.setText('Start kit').setEnabled(s.kits > 0);
    else if (g.stage === 'spent') this.mainBtn.setText('Compost').setEnabled(true);
    else if (g.stage === 'lost') this.mainBtn.setText('Throw out').setEnabled(true);
    else this.mainBtn.setText('Harvest').setEnabled(G.canHarvest(g));
    this.sleepBtn.setText(G.sleepLabel(s));

    // Notebook: newest first
    this.logText.setText(
      s.log.slice(0, 6).map((e) => `Day ${e.day}: ${e.text}`).join('\n'),
    );
    // Trim if it overflows the panel
    while (this.logText.height > 262 && this.logText.text.includes('\n')) {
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
        !g || g.stage === 'spent' || g.stage === 'lost' ? '' : 'Humidity and fresh air will matter once the mushrooms start to fruit.',
      );
      return;
    }
    this.meterHint.setText('');
    const sp = G.species(g.speciesId);
    const bar = (y: number, value: number, goodMin: number, goodMax: number, color: number) => {
      const x = 36, w = 410, h = 14;
      m.fillStyle(C.track, 1).fillRoundedRect(x, y, w, h, 7);
      m.fillStyle(C.green, 0.22).fillRect(x + (w * goodMin) / 100, y, (w * (goodMax - goodMin)) / 100, h);
      m.fillStyle(color, 1).fillRoundedRect(x, y, Math.max(8, (w * value) / 100), h, 7);
      m.lineStyle(2, C.cream, 0.8).lineBetween(x + (w * goodMin) / 100, y - 3, x + (w * goodMin) / 100, y + h + 3);
    };
    const hOk = g.humidity >= sp.humidity.goodMin && g.humidity < sp.humidity.tooWet;
    const aOk = g.freshAir >= sp.freshAir.goodMin;
    const gear = G.gearRunning(this.s);
    hum.setText(`Humidity ${g.humidity}%  ${hOk ? '✓ good' : g.humidity < sp.humidity.goodMin ? '✗ too dry, mist soon' : '✗ too wet'}${gear.humidity ? `  ·  ${gear.humidity}` : ''}`);
    air.setText(`Fresh air ${g.freshAir}%  ${aOk ? '✓ good' : '✗ stuffy, fan soon'}${gear.air ? `  ·  ${gear.air}` : ''}`);
    bar(296, g.humidity, sp.humidity.goodMin, sp.humidity.tooWet - 1, hOk ? C.blue : C.amber);
    bar(336, g.freshAir, sp.freshAir.goodMin, 100, aOk ? C.blue : C.amber);
  }

  /** One line about shelf cleanliness and tonight's mold risk (words and symbols, not only colour). */
  private drawRisk() {
    this.setRiskText();
    this.feedback.setY(this.riskText.text ? this.riskText.y + this.riskText.height + 6 : 384);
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
    const r = G.contaminationRisk(g);
    const icon = r.level === 'Low' ? '✓' : r.level === 'Medium' ? '!' : '⚠';
    this.riskText
      .setColor(hex(r.level === 'Low' ? C.cream : r.level === 'Medium' ? C.amber : C.red))
      .setText(`Shelf ${g.cleanliness}% clean  ·  Mold risk: ${icon} ${r.level}${r.reason ? ` (${r.reason})` : ''}`);
  }

  /** Does this kit need something from the player right now? (Shown as ⚠ on its label.) */
  private needsAttention(g: Grow | null): boolean {
    if (!g) return false;
    if (g.contamination || g.stage === 'ready' || g.stage === 'spent' || g.stage === 'lost') return true;
    if (!G.needsCare(g)) return false;
    const sp = G.species(g.speciesId);
    return g.humidity < sp.humidity.goodMin || g.freshAir < sp.freshAir.goodMin;
  }

  /** The grow kits on the shelf, using the pixel sprites. Which picture shows depends on the stage. */
  private drawArt() {
    const a = this.art;
    a.clear();
    const xs = SLOT_X[this.s.grows.length] ?? SLOT_X[MAX_SLOTS];
    const multi = this.s.grows.length > 1;
    const sc = slotScale(this.s.grows.length);
    if (G.gearRunning(this.s).tent) {
      // The humidity tent: a clear plastic cover over the whole shelf (placeholder until pixel art)
      a.fillStyle(0xeaf4f4, 0.1).fillRoundedRect(28, SHELF_Y - 128, 424, 128, { tl: 26, tr: 26, bl: 0, br: 0 });
      a.lineStyle(2, 0xeaf4f4, 0.45).strokeRoundedRect(28, SHELF_Y - 128, 424, 128, { tl: 26, tr: 26, bl: 0, br: 0 });
      a.lineStyle(2, 0xffffff, 0.25).lineBetween(48, SHELF_Y - 110, 48, SHELF_Y - 40);
    }
    this.slots.forEach((slot, i) => {
      const owned = i < this.s.grows.length;
      const x = xs[i] ?? 240;
      slot.hit.setPosition(x, SHELF_Y - 70).setSize(sc === PX ? 170 : 100, 150);
      if (owned) slot.hit.setInteractive({ useHandCursor: multi });
      else slot.hit.disableInteractive();
      const g = owned ? this.s.grows[i] : null;
      slot.label.setVisible(owned && multi).setX(x);
      if (owned && multi) {
        const sel = i === this.s.selected;
        slot.label.setText(`${sel ? '▶ ' : ''}Kit ${i + 1}${this.needsAttention(g) ? ' ⚠' : ''}`)
          .setColor(hex(sel ? C.cream : C.tan))
          .setBackgroundColor(hex(sel ? C.button : C.panel));
      }
      this.drawSlot(slot, owned ? g : undefined, x, sc);
      if (owned && multi && i === this.s.selected) {
        // A soft frame around the selected kit
        const w = sc === PX ? 156 : 100, h = sc === PX ? 146 : 104;
        a.lineStyle(2, C.cream, 0.7).strokeRoundedRect(x - w / 2, SHELF_Y - h + 4, w, h, 10);
      }
    });
  }

  /** g === undefined means this spot isn't owned yet; null means owned but empty. */
  private drawSlot(slot: SlotArt, g: Grow | null | undefined, x: number, sc: number) {
    const a = this.art;
    const { bag, shroom, mold } = slot;
    const k = sc / PX; // shrinks the offsets below when kits are drawn smaller
    shroom.setVisible(false).setScale(sc);
    mold.setVisible(false).setScale(sc);
    bag.clearTint().setX(x).setScale(sc);
    if (g === undefined) {
      bag.setVisible(false);
      return;
    }
    if (!g) {
      // An empty spot waiting for a kit
      bag.setVisible(false);
      a.lineStyle(3, C.wallLine, 1).strokeRoundedRect(x - 54 * k, SHELF_Y - 120 * k, 108 * k, 120 * k, 10);
      return;
    }
    bag.setVisible(true);
    const sp = G.species(g.speciesId);
    const top = SHELF_Y - bag.displayHeight;

    if (g.stage === 'colonizing') {
      const frac = (g.daysInStage + 1) / (sp.colonizeDays + 1);
      bag.setTexture(`bag-${Math.min(3, Math.floor(frac * 3.999))}`);
    } else if (g.stage === 'resting') bag.setTexture('bag-3');
    else if (g.stage === 'spent') bag.setTexture('bag-spent');
    else bag.setTexture('bag-open');

    if (g.stage === 'lost') {
      // Ruined: mold all over the bag, in that mold's colour
      const c = G.contaminant(g.lostTo ?? 'green_mold');
      mold.setTexture('mold-lost').setPosition(x, top + 66 * k).setTint(Number(c.color)).setVisible(true);
      return;
    }
    if (g.contamination) {
      // A spot of mold, with a warning marker so it doesn't rely on colour alone
      const c = G.contaminant(g.contamination.type);
      mold.setTexture('mold-spot').setPosition(x - 28 * k, top + 84 * k).setTint(Number(c.color)).setVisible(true);
      const bx = x - bag.displayWidth / 2;
      const wx = bx;
      a.fillStyle(C.red, 1).fillTriangle(wx - 22, top + 28, wx - 6, top, wx + 10, top + 28);
      a.fillStyle(C.cream, 1).fillRect(wx - 7, top + 9, 2, 10).fillRect(wx - 7, top + 21, 2, 3);
    }

    // Mushrooms growing out of the cut in the bag
    let key = '';
    if (g.stage === 'pinning') key = 'oyster-pins';
    if (g.stage === 'fruiting') key = g.daysInStage === 0 ? 'oyster-babies' : 'oyster-young';
    if (g.stage === 'ready') key = 'oyster-ready';
    if (!key) return;
    const overripe = g.stage === 'ready' && g.daysInStage >= 2;
    shroom.setTexture(key).setPosition(x, top + 78 * k).setVisible(true);
    if (overripe) shroom.setTint(0xc8c2b4); // greying, past their best
    else if (g.quality < 65) shroom.setTint(0xe6dfd0); // a little dull
    else shroom.clearTint();
    if (overripe) a.fillStyle(0xffffff, 0.6).fillRect(x - 70 * k, SHELF_Y - 4, 140 * k, 4); // spore dust
  }
}
