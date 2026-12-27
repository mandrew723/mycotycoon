import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { ART_SCALE, crisp, framePanel } from '../ui/pixel';
import { STACK_ROWS, TAP_RESULT, type Pic, drawItem, drawSurface, drawTarget, drawTool, itemSize, loadChoreArt } from '../ui/choreArt';
import type { ChoreStep } from '../game/types';

// Chore mini-games (Andrew, 17 Dec): tending the compost, prepping a batch and the job board's
// odd jobs are short, easy games instead of one button press. No timer and no way to fail.
// Three kinds of step, all working by finger or mouse:
//   wipe  = drag (or tap) over spots to clear them
//   carry = drag things to a target (or just tap each one)
//   tap   = tap things, each a few times
// The steps for each chore live in the data files (activities.json, economy.json), not here.
// It runs as its own scene on top of the cabin or the map, and the clock pauses while it's open.

interface ChoreData {
  title: string;
  steps: ChoreStep[];
  onDone: () => void;
}

const AREA = { x: 70, y: 112, w: 820, h: 330 }; // where the game is played
const REACH = 44; // how close a wipe has to pass to a spot to clear it
/** The picture's normal size: art is drawn at 2x, flat shapes at 1x. */
const base = (g: Pic) => (g instanceof Phaser.GameObjects.Image ? ART_SCALE : 1);

export class MiniGameScene extends Phaser.Scene {
  private data_!: ChoreData;
  private stepIndex = 0;
  private stage?: Phaser.GameObjects.Container; // everything belonging to the current step
  private cleanup: (() => void)[] = [];
  private sayText!: Phaser.GameObjects.Text;
  private progressText!: Phaser.GameObjects.Text;
  private finished = false;

  constructor() {
    super('MiniGame');
  }

  init(data: ChoreData) {
    this.data_ = data;
    this.stepIndex = 0;
    this.finished = false;
    this.cleanup = [];
  }

  preload() {
    loadChoreArt(this);
  }

  create() {
    crisp(this, ['chore-items', 'chore-targets', 'chore-surfaces', 'chore-tools']);
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    framePanel(this, 40, 14, 880, 512);
    this.add.text(480, 26, this.data_.title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    this.sayText = this.add.text(480, 66, '', {
      fontFamily: SANS, fontSize: '19px', color: hex(C.amber), align: 'center', wordWrap: { width: 780 },
    }).setOrigin(0.5, 0);
    this.add.rectangle(AREA.x, AREA.y, AREA.w, AREA.h, 0x16201c, 0.55).setOrigin(0);
    this.progressText = this.add.text(80, 470, '', { fontFamily: SANS, fontSize: '18px', color: hex(C.tan) });
    new Button(this, 730, 458, 150, 50, 'Stop', () => this.stop(), C.plain, C.plainEdge);
    this.input.keyboard?.once('keydown-ESC', () => this.stop());
    this.input.dragDistanceThreshold = 8; // a tap isn't a drag
    this.events.once('shutdown', () => this.clearStep());
    this.startStep();
  }

  /** Leave without finishing: nothing is spent. */
  private stop() {
    if (this.finished) return;
    this.scene.stop();
  }

  private clearStep() {
    this.cleanup.forEach((f) => f());
    this.cleanup = [];
    this.stage?.destroy();
    this.stage = undefined;
  }

  private startStep() {
    this.clearStep();
    const step = this.data_.steps[this.stepIndex];
    this.stage = this.add.container(0, 0);
    this.sayText.setText(step.say);
    if (step.type === 'wipe') this.wipe(step);
    else if (step.type === 'carry') this.carry(step);
    else this.tap(step);
  }

  private setProgress(done: number, total: number) {
    const steps = this.data_.steps.length;
    const prefix = steps > 1 ? `Step ${this.stepIndex + 1} of ${steps}  ·  ` : '';
    this.progressText.setText(`${prefix}${done} of ${total}`);
  }

  /** One step finished: a little cheer, then the next step (or the end). */
  private stepDone() {
    const last = this.stepIndex >= this.data_.steps.length - 1;
    if (last) this.finished = true;
    // Nothing more to press once it's all done. A see-through cover catches the taps: switching this
    // scene's input off instead would let them through to the buttons underneath, such as Go outside.
    if (last) this.add.rectangle(0, 0, 960, 540, 0x000000, 0).setOrigin(0).setDepth(49).setInteractive();
    const cheer = this.add.text(480, AREA.y + AREA.h / 2, last ? 'All done!' : 'Nice!', {
      fontFamily: SERIF, fontSize: '44px', color: hex(C.cream), stroke: '#4a2814', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(50).setScale(0.6);
    this.tweens.add({ targets: cheer, scale: 1, duration: 220, ease: 'Back.Out' });
    this.time.delayedCall(last ? 900 : 650, () => {
      cheer.destroy();
      if (last) {
        const done = this.data_.onDone;
        this.scene.stop();
        done();
        return;
      }
      this.stepIndex++;
      this.startStep();
    });
  }

  /** Spread n spots over a box without them piling on top of each other. */
  private scatter(n: number, box: { x: number; y: number; w: number; h: number }): { x: number; y: number }[] {
    const cols = Math.ceil(Math.sqrt(n * (box.w / box.h)));
    const rows = Math.ceil(n / cols);
    const cells: { x: number; y: number }[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: c, y: r });
    Phaser.Utils.Array.Shuffle(cells);
    const cw = box.w / cols, ch = box.h / rows;
    return cells.slice(0, n).map((cell) => ({
      x: box.x + cw * (cell.x + 0.5) + Phaser.Math.Between(-cw * 0.2, cw * 0.2),
      y: box.y + ch * (cell.y + 0.5) + Phaser.Math.Between(-ch * 0.2, ch * 0.2),
    }));
  }

  // ---------- Wipe: drag over spots to clear them (turn compost, paint, sweep) ----------

  private wipe(step: ChoreStep) {
    const st = this.stage!;
    const target = step.target ?? 'floor';
    const tw = 640, th = 270, cx = 480, cy = AREA.y + AREA.h / 2;
    st.add(drawSurface(this, target, tw, th).setPosition(cx, cy));
    // Lumps sit on the heap's soil, everything else spreads over the whole surface.
    const box = target === 'heap'
      ? { x: cx - 210, y: cy - 100, w: 420, h: 90 }
      : { x: cx - tw / 2 + 50, y: cy - th / 2 + 40, w: tw - 100, h: th - 80 };
    const spots = this.scatter(step.count, box).map((p) => {
      // Dark compost lumps on dark soil are hard to see, so each spot gets a soft light ring.
      const ring = this.add.ellipse(p.x, p.y + 6, 78, 50, 0xfff6e2, 0.18).setStrokeStyle(2, 0xfff6e2, 0.35);
      st.add(ring);
      const g = drawItem(this, step.item).setPosition(p.x, p.y);
      st.add(g);
      g.setData('ring', ring);
      return { ...p, g, done: false };
    });
    const tool = drawTool(this, target).setDepth(40).setVisible(false);
    st.add(tool);
    let left = spots.length;
    this.setProgress(0, spots.length);
    let last: { x: number; y: number } | null = null;

    const clearNear = (x: number, y: number) => {
      for (const s of spots) {
        if (s.done || Phaser.Math.Distance.Between(x, y, s.x, s.y) > REACH) continue;
        s.done = true;
        left--;
        this.clearSpot(st, step.item, s.g);
        this.setProgress(spots.length - left, spots.length);
        if (left === 0) this.stepDone();
      }
    };
    // Check along the path between pointer updates, so a fast swipe doesn't skip spots.
    const sweep = (x: number, y: number) => {
      const from = last ?? { x, y };
      const dist = Phaser.Math.Distance.Between(from.x, from.y, x, y);
      const n = Math.max(1, Math.ceil(dist / 14));
      for (let i = 1; i <= n && left > 0; i++) clearNear(from.x + ((x - from.x) * i) / n, from.y + ((y - from.y) * i) / n);
      last = { x, y };
    };
    const inArea = (p: Phaser.Input.Pointer) => p.x > AREA.x && p.x < AREA.x + AREA.w && p.y > AREA.y && p.y < AREA.y + AREA.h;
    const down = (p: Phaser.Input.Pointer) => {
      if (!inArea(p) || left === 0) return;
      last = null;
      tool.setPosition(p.x, p.y).setVisible(true);
      sweep(p.x, p.y);
    };
    const move = (p: Phaser.Input.Pointer) => {
      if (left === 0) return;
      // With a mouse the tool follows the pointer; on a phone it shows while your finger is down.
      tool.setPosition(p.x, p.y).setVisible(inArea(p) && (p.isDown || !p.wasTouch));
      if (p.isDown && inArea(p)) sweep(p.x, p.y);
      else last = null;
    };
    const up = (p: Phaser.Input.Pointer) => {
      last = null;
      if (p.wasTouch) tool.setVisible(false);
    };
    this.input.on('pointerdown', down);
    this.input.on('pointermove', move);
    this.input.on('pointerup', up);
    this.cleanup.push(() => {
      this.input.off('pointerdown', down);
      this.input.off('pointermove', move);
      this.input.off('pointerup', up);
    });
  }

  private clearSpot(st: Phaser.GameObjects.Container, item: string, g: Pic) {
    const ring = g.getData('ring') as Phaser.GameObjects.Ellipse | undefined;
    if (ring) this.tweens.add({ targets: ring, alpha: 0, duration: 200 });
    if (item === 'bare') {
      // a faded patch gets painted over
      const p = drawItem(this, 'painted').setPosition(g.x, g.y).setScale(0.3 * base(g));
      st.addAt(p, st.getIndex(g) + 1);
      this.tweens.add({ targets: p, scale: base(p), duration: 180 });
      this.tweens.add({ targets: g, alpha: 0, duration: 180 });
      return;
    }
    // lumps crumble and crumbs get swept away
    this.tweens.add({ targets: g, alpha: 0, scale: 0.4 * base(g), x: g.x + Phaser.Math.Between(-20, 20), y: g.y + 12, duration: 260 });
  }

  // ---------- Carry: drag things to the target (or tap them) ----------

  private carry(step: ChoreStep) {
    const st = this.stage!;
    const target = step.target ?? 'bucket';
    const tw = 280, th = 230;
    const tx = 690, ty = AREA.y + AREA.h / 2;
    const tg = drawTarget(this, target, tw, th).setPosition(tx, ty);
    st.add(tg);
    const hint = this.add.text(tx, ty + th / 2 + 4, 'drop here', { fontFamily: SANS, fontSize: '15px', color: hex(C.dim) }).setOrigin(0.5, 0);
    st.add(hint);
    const size = itemSize(step.item);
    const homes = this.scatter(step.count, { x: AREA.x + 30, y: AREA.y + 30, w: 400, h: AREA.h - 60 });
    // Where stacked things end up on the target: each row from the bottom up, then repeat higher.
    const STACK_SCALE = 1;
    const rows = STACK_ROWS[target];
    const slot = (i: number) => {
      const iw = size.w * STACK_SCALE + 4;
      let k = i;
      for (let r = 0; ; r++) {
        const row = rows![Math.min(r, rows!.length - 1)];
        const extra = Math.max(0, r - (rows!.length - 1)) * size.h * STACK_SCALE * 0.8;
        const per = Math.max(1, Math.floor(row.w / iw));
        if (k < per) {
          const inRow = Math.min(per, step.count - (i - k));
          return { x: tx + row.x + (k - (inRow - 1) / 2) * iw, y: ty + row.y - extra - (size.h * STACK_SCALE) / 2 };
        }
        k -= per;
      }
    };
    let delivered = 0;
    this.setProgress(0, step.count);

    const deliver = (zone: Phaser.GameObjects.Zone, g: Pic) => {
      zone.disableInteractive();
      const i = delivered++;
      this.setProgress(delivered, step.count);
      if (rows) {
        const s = slot(i);
        this.tweens.add({ targets: g, x: s.x, y: s.y, scale: base(g), duration: 220, ease: 'Quad.Out' });
      } else {
        this.tweens.add({ targets: g, x: tx + Phaser.Math.Between(-30, 30), y: ty - 10, scale: 0.3 * base(g), alpha: 0, duration: 260, ease: 'Quad.In' });
      }
      this.tweens.add({ targets: tg, scaleX: 1.04 * base(tg), scaleY: 0.97 * base(tg), yoyo: true, duration: 90 });
      if (delivered === step.count) this.stepDone();
    };
    const overTarget = (x: number, y: number) => Math.abs(x - tx) < tw / 2 + 40 && Math.abs(y - ty) < th / 2 + 40;

    homes.forEach((h) => {
      const g = drawItem(this, step.item).setPosition(h.x, h.y);
      st.add(g);
      const zone = this.add.zone(h.x, h.y, size.w + 16, size.h + 16).setInteractive({ draggable: true, useHandCursor: true });
      st.add(zone);
      zone.on('dragstart', () => {
        g.setDepth(30);
        st.bringToTop(g);
        g.setScale(1.1 * base(g));
      });
      zone.on('drag', (_p: Phaser.Input.Pointer, x: number, y: number) => {
        zone.setPosition(x, y);
        g.setPosition(x, y);
      });
      zone.on('dragend', () => {
        g.setScale(base(g));
        if (overTarget(zone.x, zone.y)) deliver(zone, g);
        else {
          zone.setPosition(h.x, h.y);
          this.tweens.add({ targets: g, x: h.x, y: h.y, duration: 180 });
        }
      });
      // A plain tap (no drag) sends it over too: easier on small phone screens.
      zone.on('pointerup', (p: Phaser.Input.Pointer) => {
        if (p.getDistance() < 8 && zone.input?.enabled) deliver(zone, g);
      });
    });
  }

  // ---------- Tap: tap each thing (chop straw, label jars) ----------

  private tap(step: ChoreStep) {
    const st = this.stage!;
    const hits = Math.max(1, step.hits ?? 1);
    const size = itemSize(step.item);
    const n = step.count;
    const gap = Math.min(170, (AREA.w - 80) / n);
    let done = 0;
    this.setProgress(0, n);
    for (let i = 0; i < n; i++) {
      const x = 480 + (i - (n - 1) / 2) * gap;
      const y = AREA.y + AREA.h / 2 + (i % 2 ? 26 : -26);
      let g = drawItem(this, step.item).setPosition(x, y);
      st.add(g);
      let count = 0;
      const zone = this.add.zone(x, y, Math.max(size.w + 24, 88), size.h + 40).setInteractive({ useHandCursor: true });
      st.add(zone);
      zone.on('pointerdown', () => {
        count++;
        // a little squash on every tap so it feels like something happened
        this.tweens.add({ targets: g, scaleX: 1.15 * base(g), scaleY: 0.85 * base(g), yoyo: true, duration: 80 });
        this.chip(st, x, y - size.h / 2);
        if (count < hits) return;
        zone.disableInteractive();
        const next = TAP_RESULT[step.item];
        if (next) {
          const old = g;
          g = drawItem(this, next).setPosition(x, y);
          const full = base(g);
          g.setScale(0.6 * full);
          st.add(g);
          old.destroy();
          this.tweens.add({ targets: g, scale: full, duration: 160, ease: 'Back.Out' });
        } else {
          this.tweens.add({ targets: g, alpha: 0, scale: 0.4 * base(g), duration: 200 });
        }
        done++;
        this.setProgress(done, n);
        if (done === n) this.stepDone();
      });
    }
  }

  /** A few bits flying off where you tapped. */
  private chip(st: Phaser.GameObjects.Container, x: number, y: number) {
    for (let i = 0; i < 4; i++) {
      const bit = this.add.rectangle(x, y + 20, 6, 3, 0xe2c46e);
      st.add(bit);
      this.tweens.add({
        targets: bit, x: x + Phaser.Math.Between(-36, 36), y: y + Phaser.Math.Between(-20, 10), angle: Phaser.Math.Between(-180, 180), alpha: 0,
        duration: 320, onComplete: () => bit.destroy(),
      });
    }
  }
}

/** Opens a chore mini-game over the given scene. onDone runs only if the player finishes it. */
export function playChore(scene: Phaser.Scene, title: string, steps: ChoreStep[], onDone: () => void) {
  if (scene.scene.isActive('MiniGame') || steps.length === 0) {
    if (steps.length === 0) onDone();
    return;
  }
  scene.scene.launch('MiniGame', { title, steps, onDone });
  scene.scene.bringToTop('MiniGame');
}
