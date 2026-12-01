import Phaser from 'phaser';
import * as G from '../game/growLogic';
import { saveGame } from '../game/save';
import type { GameState } from '../game/types';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, drawCabinWall, hex } from '../ui/theme';

/** Pixel sprites are drawn 3x their real size. */
const PX = 3;
/** Top of the shelf board in the cabin-corner picture (row 44 of 50). */
const SHELF_Y = 58 + 44 * PX;
const PIXEL_SPRITES = [
  'cabin-corner', 'bag-0', 'bag-1', 'bag-2', 'bag-3', 'bag-open', 'bag-spent',
  'oyster-pins', 'oyster-babies', 'oyster-young', 'oyster-ready', 'mold-spot', 'mold-lost',
];

// The cabin shelf: one grow spot, daily care, and Sleep to pass the day.
// Flat placeholder UI; game rules live in src/game/growLogic.ts.
export class GrowScene extends Phaser.Scene {
  private s!: GameState;

  private dayText!: Phaser.GameObjects.Text;
  private basketText!: Phaser.GameObjects.Text;
  private art!: Phaser.GameObjects.Graphics;
  private bagImg!: Phaser.GameObjects.Image;
  private moldImg!: Phaser.GameObjects.Image;
  private shroomImg!: Phaser.GameObjects.Image;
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
  private overlay?: Phaser.GameObjects.Container;
  private msPerGameMinute = (G.TIME.realSecondsPerGameHour * 1000) / 60;
  private pendingMs = 0;
  private lastShownClock = '';

  constructor() {
    super('Grow');
  }

  init(data: { state: GameState }) {
    this.s = data.state;
  }

  preload() {
    for (const key of PIXEL_SPRITES) this.load.image(key, `assets/pixel/${key}.png`);
  }

  create() {
    // Keep pixel art crisp when scaled up (no blurring), without affecting text.
    for (const key of PIXEL_SPRITES) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.meterLabels = [];
    this.overlay = undefined;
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
    this.add.text(480, 18, 'Cabin near Port Bellows', { fontFamily: SERIF, fontSize: '18px', color: hex(C.tan) }).setOrigin(0.5, 0);
    this.basketText = this.add.text(940, 16, '', { fontFamily: SANS, fontSize: '20px', color: hex(C.cream) }).setOrigin(1, 0);

    // Left: the shelf card
    panel(16, 56, 448, 400);
    // The shelf's corner of the cabin, in pixel art (sprites live in public/assets/pixel/)
    this.add.image(18, 58, 'cabin-corner').setOrigin(0).setScale(PX);
    this.bagImg = this.add.image(240, SHELF_Y, 'bag-0').setOrigin(0.5, 1).setScale(PX);
    this.shroomImg = this.add.image(240, SHELF_Y - 60, 'oyster-ready').setScale(PX).setVisible(false);
    this.moldImg = this.add.image(0, 0, 'mold-spot').setScale(PX).setVisible(false);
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

    // Bottom: actions
    this.mistBtn = new Button(this, 16, 472, 100, 56, 'Mist', () => this.act(G.mist(this.s)), C.care, C.careEdge);
    this.fanBtn = new Button(this, 128, 472, 100, 56, 'Fan', () => this.act(G.fan(this.s)), C.care, C.careEdge);
    this.cleanBtn = new Button(this, 240, 472, 100, 56, 'Clean', () => this.doClean(), C.care, C.careEdge);
    this.mainBtn = new Button(this, 352, 472, 112, 56, '', () => this.mainAction());
    this.activitiesBtn = new Button(this, 480, 472, 170, 56, 'Activities', () => this.showActivities(), C.activity, C.activityEdge);
    this.sleepBtn = new Button(this, 664, 472, 280, 56, 'Sleep', () => this.doSleep(), C.night, C.nightEdge);

    this.refresh();
  }

  update(_time: number, delta: number) {
    if (this.overlay) return; // the clock stops while a report is open
    this.pendingMs += Math.min(delta, 1000);
    const mins = Math.floor(this.pendingMs / this.msPerGameMinute);
    if (mins <= 0) return;
    this.pendingMs -= mins * this.msPerGameMinute;
    const hourBefore = Math.floor(this.s.minutes / 60);
    const bedtime = G.advanceClock(this.s, mins);
    if (bedtime) {
      this.doSleep('Midnight. You\'re worn out and fall asleep.');
      return;
    }
    if (Math.floor(this.s.minutes / 60) !== hourBefore) {
      saveGame(this.s);
      this.refresh(); // meters move each hour
    } else if (G.clockText(this.s.minutes) !== this.lastShownClock) {
      this.refreshClock();
    }
  }

  private refreshClock() {
    this.lastShownClock = G.clockText(this.s.minutes);
    this.dayText.setText(`Day ${this.s.day}  \u00b7  ${this.lastShownClock}`);
  }

  private act(message: string) {
    this.feedback.setText(message);
    saveGame(this.s);
    this.refresh();
  }

  private doClean() {
    const { message, bedtime } = G.clean(this.s);
    this.act(message);
    if (bedtime) this.doSleep('Midnight. You finish scrubbing and fall into bed.');
  }

  private mainAction() {
    const g = this.s.grow;
    if (!g) this.act(G.startKit(this.s));
    else if (g.stage === 'spent' || g.stage === 'lost') this.act(G.compost(this.s));
    else if (G.canHarvest(g)) this.act(G.harvest(this.s));
  }

  private doSleep(reason?: string) {
    if (this.overlay) return;
    this.pendingMs = 0;
    const before = this.s.grow ? { stage: this.s.grow.stage, quality: this.s.grow.quality, spot: !!this.s.grow.contamination } : null;
    const { nights, report } = G.sleepUntilSomethingHappens(this.s);
    saveGame(this.s);
    const after = this.s.grow;
    const nightsText = nights > 1 ? `You slept ${nights} nights.` : 'You slept one night.';
    // Only interrupt with the morning report when something changed or went wrong.
    const important = !!reason || (!!before && !!after
      && (after.stage !== before.stage || after.quality < before.quality || (!!after.contamination && !before.spot)));
    this.feedback.setText(important ? '' : `${nightsText} ${report.join(' ')}`);
    this.refresh();
    if (important) this.showMorning([...(reason ? [reason] : []), ...(nights > 1 ? [nightsText] : []), ...report]);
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
    c.add([dim, box, title, sub]);
    const close = () => {
      c.destroy();
      this.overlay = undefined;
    };
    G.ACTIVITIES.forEach((a, i) => {
      const label = `${a.name}  \u00b7  ${a.hours} h${a.status === 'placeholder' ? '  (preview)' : ''}`;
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

  private showMorning(lines: string[]) {
    const c = this.add.container(0, 0).setDepth(10);
    const dim = this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    const box = this.add.graphics();
    box.fillStyle(C.panel, 1).fillRoundedRect(150, 70, 660, 400, 14);
    box.lineStyle(2, C.panelEdge, 1).strokeRoundedRect(150, 70, 660, 400, 14);
    const title = this.add.text(480, 96, `Morning of day ${this.s.day}`, { fontFamily: SERIF, fontSize: '28px', color: hex(C.cream) }).setOrigin(0.5, 0);
    const body = this.add.text(180, 150, lines.map((l) => '• ' + l).join('\n\n'), {
      fontFamily: SANS, fontSize: '18px', color: hex(C.tan), wordWrap: { width: 600 }, lineSpacing: 2,
    });
    c.add([dim, box, title, body]);
    const btn = new Button(this, 370, 394, 220, 56, 'Start the day', () => {
      c.destroy();
      this.overlay = undefined;
    });
    c.add(btn);
    this.overlay = c;
  }

  private refresh() {
    const s = this.s;
    const g = s.grow;
    this.refreshClock();
    this.basketText.setText(`Basket: ${s.basketGrams} g`);

    const label = G.stageLabel(g);
    this.stageTitle.setText(label.title);
    this.stageDetail.setText(label.detail);
    this.drawArt();
    this.drawMeters();

    // Buttons
    const care = G.needsCare(g);
    this.mistBtn.setEnabled(care);
    this.fanBtn.setEnabled(care);
    const cleanable = !!g && g.stage !== 'spent' && g.stage !== 'lost' && (g.cleanliness < 100 || !!g.contamination);
    this.cleanBtn.setText(g?.contamination ? 'Cut out' : 'Clean').setEnabled(cleanable);
    if (!g) this.mainBtn.setText('Start kit').setEnabled(true);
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

    const entries = Object.entries(s.journal);
    this.journalText.setText(
      entries.length === 0
        ? 'Journal: no mushrooms grown yet. Harvest one to add its page.'
        : 'Journal: ' + entries.map(([id, j]) => `${G.species(id).name}, harvested ${j.timesHarvested}×, best grade ${j.bestGrade}`).join('; '),
    );
  }

  private drawMeters() {
    const m = this.meters;
    m.clear();
    const g = this.s.grow;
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
    hum.setText(`Humidity ${g.humidity}%  ${hOk ? '✓ good' : g.humidity < sp.humidity.goodMin ? '✗ too dry, mist soon' : '✗ too wet'}`);
    air.setText(`Fresh air ${g.freshAir}%  ${aOk ? '✓ good' : '✗ stuffy, fan soon'}`);
    bar(296, g.humidity, sp.humidity.goodMin, sp.humidity.tooWet - 1, hOk ? C.blue : C.amber);
    bar(336, g.freshAir, sp.freshAir.goodMin, 100, aOk ? C.blue : C.amber);
  }

  /** One line about shelf cleanliness and tonight's mold risk (words and symbols, not only colour). */
  private drawRisk() {
    this.setRiskText();
    this.feedback.setY(this.riskText.text ? this.riskText.y + this.riskText.height + 6 : 384);
  }

  private setRiskText() {
    const g = this.s.grow;
    if (!g || g.stage === 'spent' || g.stage === 'lost') {
      this.riskText.setText('');
      return;
    }
    if (g.contamination) {
      const c = G.contaminant(g.contamination.type);
      this.riskText.setColor(hex(C.red)).setText(`⚠ ${c.name} spot! Cut it out today or it spreads.`);
      return;
    }
    const r = G.contaminationRisk(this.s);
    const icon = r.level === 'Low' ? '✓' : r.level === 'Medium' ? '!' : '⚠';
    this.riskText
      .setColor(hex(r.level === 'Low' ? C.cream : r.level === 'Medium' ? C.amber : C.red))
      .setText(`Shelf ${g.cleanliness}% clean  ·  Mold risk: ${icon} ${r.level}${r.reason ? ` (${r.reason})` : ''}`);
  }

  /** The grow kit on its shelf, using the pixel sprites. Which picture shows depends on the stage. */
  private drawArt() {
    const a = this.art;
    a.clear();
    const g = this.s.grow;
    const bag = this.bagImg, shroom = this.shroomImg, mold = this.moldImg;
    shroom.setVisible(false);
    mold.setVisible(false);
    bag.clearTint();
    if (!g) {
      // An empty spot waiting for a kit
      bag.setVisible(false);
      a.lineStyle(3, C.wallLine, 1).strokeRoundedRect(240 - 54, SHELF_Y - 120, 108, 120, 10);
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
      mold.setTexture('mold-lost').setPosition(240, top + 66).setTint(Number(c.color)).setVisible(true);
      return;
    }
    if (g.contamination) {
      // A spot of mold, with a warning marker so it doesn't rely on colour alone
      const c = G.contaminant(g.contamination.type);
      mold.setTexture('mold-spot').setPosition(212, top + 84).setTint(Number(c.color)).setVisible(true);
      const bx = 240 - bag.displayWidth / 2;
      a.fillStyle(C.red, 1).fillTriangle(bx - 42, top + 28, bx - 26, top, bx - 10, top + 28);
      a.fillStyle(C.cream, 1).fillRect(bx - 27, top + 9, 2, 10).fillRect(bx - 27, top + 21, 2, 3);
    }

    // Mushrooms growing out of the cut in the bag
    let key = '';
    if (g.stage === 'pinning') key = 'oyster-pins';
    if (g.stage === 'fruiting') key = g.daysInStage === 0 ? 'oyster-babies' : 'oyster-young';
    if (g.stage === 'ready') key = 'oyster-ready';
    if (!key) return;
    const overripe = g.stage === 'ready' && g.daysInStage >= 2;
    shroom.setTexture(key).setPosition(240, top + 78).setVisible(true);
    if (overripe) shroom.setTint(0xc8c2b4); // greying, past their best
    else if (g.quality < 65) shroom.setTint(0xe6dfd0); // a little dull
    else shroom.clearTint();
    if (overripe) a.fillStyle(0xffffff, 0.6).fillRect(18, SHELF_Y - 4, 444, 4); // spore dust
  }
}
