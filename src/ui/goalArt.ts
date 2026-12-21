import Phaser from 'phaser';
import { C, SANS, hex } from './theme';
import { ART_SCALE } from './pixel';
import { GOALS, takeNews } from '../game/goals';
import type { GameState } from '../game/types';
import { popupOpen } from '../scenes/PopupScene';

// Pictures and sounds for goals and badges: ribbons, badge medals, the "goal reached" banner and its chime.
// Flat shapes until the ribbon art (ui-ribbons.png, 4 frames of 16x16: bronze, silver, gold, gold star) arrives.

const RIBBON_COLOURS = [0xc0804a, 0xc8cfd4, 0xf4ba4a];

/** A ribbon for goal tier n (0 = bronze). With no n, an empty outline (nothing collected yet). */
export function drawRibbon(scene: Phaser.Scene, x: number, y: number, n?: number): Phaser.GameObjects.GameObject[] {
  if (n !== undefined && scene.textures.exists('ui-ribbons')) {
    return [scene.add.image(x, y, 'ui-ribbons', Math.min(n, 3)).setScale(ART_SCALE)];
  }
  const g = scene.add.graphics();
  if (n === undefined) {
    g.lineStyle(2, C.dim, 0.8).strokeCircle(x, y - 4, 11);
    return [g];
  }
  const col = RIBBON_COLOURS[Math.min(n, 2)];
  // Two tails, then the rosette
  g.fillStyle(0x7a3a2f, 1).fillTriangle(x - 9, y, x - 2, y, x - 8, y + 16).fillTriangle(x + 2, y, x + 9, y, x + 8, y + 16);
  g.fillStyle(col, 1).fillCircle(x, y - 4, 12);
  g.lineStyle(2, 0x4a2f1f, 0.6).strokeCircle(x, y - 4, 12);
  const out: Phaser.GameObjects.GameObject[] = [g];
  if (n >= 3) {
    // Gold ×2 and up: a little number on the rosette
    out.push(scene.add.text(x, y - 4, `×${n - 1}`, { fontFamily: SANS, fontSize: '11px', color: '#4a2f1f', fontStyle: 'bold' }).setOrigin(0.5));
  } else {
    g.fillStyle(0xffffff, 0.5).fillCircle(x - 4, y - 8, 3);
  }
  return out;
}

/** A badge medal: bright and starred when earned, a dark outline when not. */
export function drawBadge(scene: Phaser.Scene, x: number, y: number, earned: boolean, r = 30): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  if (!earned) {
    g.fillStyle(0x3a2a20, 0.35).fillCircle(x, y, r).lineStyle(3, 0x7a5a40, 0.6).strokeCircle(x, y, r);
    return g;
  }
  g.fillStyle(0x7a3a2f, 1).fillTriangle(x - r * 0.7, y + r * 0.3, x - r * 0.1, y + r * 0.6, x - r * 0.6, y + r * 1.3)
    .fillTriangle(x + r * 0.7, y + r * 0.3, x + r * 0.1, y + r * 0.6, x + r * 0.6, y + r * 1.3);
  g.fillStyle(C.gold, 1).fillCircle(x, y, r).lineStyle(3, 0x8a5a20, 1).strokeCircle(x, y, r);
  g.fillStyle(0xfff3c4, 1);
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.28 : r * 0.62;
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
  }
  g.fillPoints(pts, true);
  return g;
}

/** A soft two-note chime, made on the spot (no sound file needed). */
export function playChime(scene: Phaser.Scene) {
  if (!GOALS.chime) return;
  const mgr = scene.sound as Phaser.Sound.WebAudioSoundManager;
  const ctx = mgr.context;
  if (!ctx || mgr.mute) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    [[784, 0], [1175, 0.12]].forEach(([freq, at]) => {
      const o = ctx.createOscillator();
      const v = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      v.gain.setValueAtTime(0, t0 + at);
      v.gain.linearRampToValueAtTime(0.12, t0 + at + 0.02);
      v.gain.exponentialRampToValueAtTime(0.001, t0 + at + 0.6);
      o.connect(v).connect(ctx.destination);
      o.start(t0 + at);
      o.stop(t0 + at + 0.65);
    });
  } catch {
    /* no sound: fine */
  }
}

const queue = new WeakMap<Phaser.Scene, { lines: string[]; showing: boolean }>();

/** True while a goal/badge banner is on screen or waiting, so the guide can let it go first. */
export function bannerBusy(scene: Phaser.Scene): boolean {
  const q = queue.get(scene);
  return !!q && (q.showing || q.lines.length > 0);
}

/**
 * Checks for goals reached, badges earned and towns grown, and shows each as a banner at the top of the screen
 * with a chime, one after another. Tap a banner to dismiss it. Returns true if there was news.
 */
export function showGoalNews(scene: Phaser.Scene, s: GameState): boolean {
  const lines = takeNews(s);
  let q = queue.get(scene);
  if (!q) {
    const fresh = { lines: [] as string[], showing: false };
    queue.set(scene, (q = fresh));
    // Leaving the screen mid-banner: the rest show on the next screen update
    scene.events.on('shutdown', () => { fresh.showing = false; });
  }
  q.lines.push(...lines);
  if (!q.showing && q.lines.length) next(scene, q);
  return lines.length > 0;
}

function next(scene: Phaser.Scene, q: { lines: string[]; showing: boolean }) {
  // Not while the screen is closing (it may still be starting up: that's fine)
  if (!q.lines.length || scene.sys.settings.status > Phaser.Scenes.RUNNING) {
    q.showing = false;
    return;
  }
  const line = q.lines.shift()!;
  q.showing = true;
  const c = scene.add.container(480, 76).setScrollFactor(0).setDepth(200);
  const text = scene.add.text(14, 0, line, { fontFamily: SANS, fontSize: '17px', color: hex(C.cream), wordWrap: { width: 600 } }).setOrigin(0, 0.5);
  const w = text.width + 64;
  const h = Math.max(48, text.height + 20);
  const bg = scene.add.rectangle(-w / 2, -h / 2, w, h, 0x2c231e, 0.95).setOrigin(0).setStrokeStyle(3, C.gold, 1);
  text.setX(-w / 2 + 50);
  c.add([bg, ...drawRibbon(scene, -w / 2 + 26, 2, 2), text]);
  bg.setInteractive({ useHandCursor: true });
  c.setAlpha(0).setY(56);
  let gone = false;
  // The banner sits where menu titles are, so it steps aside while a menu or map is open and comes
  // back afterwards with its time still to run (Andrew, 21 Dec)
  let left = 4200;
  let chimed = false;
  const tick = (_time: number, delta: number) => {
    const covered = !!(scene as { guideBusy?: () => boolean }).guideBusy?.() || popupOpen(scene);
    c.setVisible(!covered);
    if (covered) return;
    if (!chimed) {
      chimed = true;
      playChime(scene);
    }
    left -= delta;
    if (left <= 0) close();
  };
  const stop = () => scene.events.off('update', tick);
  const close = () => {
    if (gone) return;
    gone = true;
    stop();
    scene.tweens.add({ targets: c, alpha: 0, y: 56, duration: 250, onComplete: () => { c.destroy(); next(scene, q); } });
  };
  bg.on('pointerup', close);
  scene.tweens.add({ targets: c, alpha: 1, y: 76, duration: 250 });
  c.setVisible(false); // the first tick shows it, if nothing is in the way
  scene.events.on('update', tick);
  scene.events.once('shutdown', stop);
}
