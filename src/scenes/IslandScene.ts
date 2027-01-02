import { soundPlace } from '../ui/sound';
import Phaser from 'phaser';
import * as I from '../game/island';
import { artFor } from '../game/catalog';
import { saveGame } from '../game/save';
import type { GameState, IslandFind, IslandState } from '../game/types';
import { Button } from '../ui/Button';
import { ART_SCALE, ICON, crisp, framePanel, loadSharedArt } from '../ui/pixel';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { openMenu } from './MenuScene';
import { popupOpen, showPopup } from './PopupScene';

// Hush Island: walk the shore, plant starters beside living ground, and rest to see the threads grow.
// The rules are in src/game/island.ts; the map, numbers, and words are in src/data/island.json.
// The pictures (public/assets/pixel/island-*.png) are stand-ins until the painted ones arrive.

const TS = 24 * ART_SCALE; // one square on screen
const STEP_MS = 130;
const BAR_H = 74; // the starter bar along the bottom

/** Pictures in island-tiles.png: the sleeping ground first, then the living ground. */
const ASLEEP: Record<string, number[]> = { l: [0, 1, 2], h: [3, 4, 5], o: [6], T: [7], '#': [8], b: [9], '~': [10, 11] };
const ALIVE: Record<string, number[]> = { grass: [12, 12, 13, 12, 14], T: [15], '#': [16], b: [17], '~': [18, 19] };
/** Pictures in island-meadow.png: the dry meadow and the gully, before life comes back. */
const MEADOW = { g: [0, 1, 2], t: 3, bloom: 4, w: [5, 6], spring: 7, open: 8 };
const KNOT = { asleep: 0, awake: 1, root: 2 };

type Dir = 'down' | 'left' | 'right' | 'up';
const DIRS: Record<Dir, [number, number]> = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] };
const DIR_ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };
/** Keeps something still on screen while the map scrolls, and its tap area with it. */
function pin(o: Phaser.GameObjects.GameObject) {
  (o as Phaser.GameObjects.Image).setScrollFactor?.(0);
  if (o instanceof Phaser.GameObjects.Container) o.list.forEach(pin);
}
const num = (h: string) => parseInt(h.slice(1), 16);

interface Place { id: 'camp' | 'boat' | string; label: string; squares: number[] }

export class IslandScene extends Phaser.Scene {
  private s!: GameState;
  private isle!: IslandState;
  private live!: Set<number>;
  private tiles: Phaser.GameObjects.Image[] = [];
  private knotPics = new Map<string, Phaser.GameObjects.Image>();
  private threads!: Phaser.GameObjects.Graphics;
  private marks!: Phaser.GameObjects.Graphics;
  private hushMarks!: Phaser.GameObjects.Graphics; // what the Hush will take tonight
  private stones!: Phaser.GameObjects.Graphics;
  private fruitPics = new Map<number, Phaser.GameObjects.GameObject[]>();
  private findPics: Phaser.GameObjects.GameObject[] = [];
  private birds: Phaser.GameObjects.Sprite[] = [];
  private places: Place[] = [];

  private player!: Phaser.GameObjects.Sprite;
  private px = 0;
  private py = 0;
  private facing: Dir = 'down';
  private moving = false;
  private steps = 0;
  private path: number[] = [];
  private goal?: Place;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;

  private chosen?: I.StarterId; // the starter in hand
  private working = false; // Work is picked: taps are jobs to do by hand
  private then?: () => void; // what to do once you've walked there
  private spot?: number; // the square being looked at before planting
  private sprouts: Phaser.GameObjects.Image[] = []; // the mushrooms standing where you planted
  private busy = false; // the night scene is playing
  private overlay?: Phaser.GameObjects.Container;

  private title!: Phaser.GameObjects.Text;
  private knotsText!: Phaser.GameObjects.Text;
  private weather!: Phaser.GameObjects.Text;
  private effort!: Phaser.GameObjects.Text;
  private hush!: Phaser.GameObjects.Text;
  private workBtn!: Button;
  private hint!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private pointer!: Phaser.GameObjects.Image; // the arrow that shows a first-timer what to tap
  private compass!: Phaser.GameObjects.Text; // points off screen to the next sleeping knot
  private restBtn!: Button;
  private actBtn!: Phaser.GameObjects.Text;
  private starterBtns = new Map<I.StarterId, Button>();
  private plantCard?: Phaser.GameObjects.Container;

  constructor() {
    super('Island');
  }

  init(data: { state: GameState }) {
    this.s = data.state;
  }

  preload() {
    loadSharedArt(this);
    this.load.spritesheet('island-tiles', 'assets/pixel/island-tiles.png', { frameWidth: 24, frameHeight: 24 });
    this.load.spritesheet('island-meadow', 'assets/pixel/island-meadow.png', { frameWidth: 24, frameHeight: 24 });
    this.load.spritesheet('island-knots', 'assets/pixel/island-knots.png', { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('island-bird', 'assets/pixel/island-bird.png', { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('island-finds', 'assets/pixel/island-finds.png', { frameWidth: 16, frameHeight: 16 });
    this.load.image('island-tent', 'assets/pixel/island-tent.png');
    this.load.image('island-boat', 'assets/pixel/island-boat.png');
    this.load.spritesheet('island-sprouts', 'assets/pixel/island-sprouts.png', { frameWidth: 24, frameHeight: 24 });
    if (!this.textures.exists('map-player')) this.load.spritesheet('map-player', 'assets/pixel/map-player.png', { frameWidth: 24, frameHeight: 32 });
    for (const id of I.STARTER_IDS) if (!this.textures.exists(artFor(id)!)) this.load.image(artFor(id)!, `assets/pixel/${artFor(id)}.png`);
  }

  create() {
    soundPlace('island', this.s);
    crisp(this, ['island-tiles', 'island-meadow', 'island-knots', 'island-bird', 'island-finds', 'island-tent', 'island-boat', 'island-sprouts', 'map-player', 'ui-kit', 'ui-icons', 'ui-pointer', ...I.STARTER_IDS.map((id) => artFor(id)!)]);
    this.isle = I.arrive(this.s);
    this.live = new Set(this.isle.live);
    this.path = [];
    this.goal = undefined;
    this.moving = this.busy = this.working = false;
    this.then = undefined;
    this.chosen = this.spot = this.overlay = this.plantCard = undefined;
    this.sprouts = [];
    this.knotPics.clear();
    this.fruitPics.clear();
    this.findPics = [];
    this.starterBtns.clear();
    this.birds = [];

    // The ground
    this.tiles = [];
    for (let i = 0; i < I.COLS * I.ROWS; i++) {
      const [x, y] = I.xy(i);
      this.tiles.push(this.add.image(x * TS, y * TS, ...this.frameFor(i)).setOrigin(0).setScale(ART_SCALE));
    }
    this.threads = this.add.graphics().setDepth(1);
    this.stones = this.add.graphics().setDepth(1.5);
    this.hushMarks = this.add.graphics().setDepth(1.8);
    this.tweens.add({ targets: this.hushMarks, alpha: { from: 1, to: 0.45 }, duration: 900, yoyo: true, repeat: -1 });
    this.marks = this.add.graphics().setDepth(2);
    this.tintNew();

    // The root, the knots, the camp, and the boat
    this.add.image(...this.corner(I.ISLE.root), 'island-knots', KNOT.root).setOrigin(0).setScale(ART_SCALE).setDepth(3);
    for (const k of I.KNOTS) {
      this.knotPics.set(k.id, this.add.image(...this.corner(k.at), 'island-knots', this.isle.woken.includes(k.id) ? KNOT.awake : KNOT.asleep).setOrigin(0).setScale(ART_SCALE).setDepth(3));
    }
    this.add.image(...this.corner(I.ISLE.camp), 'island-tent').setOrigin(0).setScale(ART_SCALE).setDepth(3);
    const boat = this.add.image((I.ISLE.boat[0] + 1.5) * TS, (I.ISLE.boat[1] + 0.35) * TS, 'island-boat').setScale(ART_SCALE).setDepth(3);
    this.tweens.add({ targets: boat, y: boat.y + 4, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const [cx, cy] = I.ISLE.camp, [bx, by] = I.ISLE.boat;
    this.places = [
      { id: 'camp', label: 'Your uncle\'s camp', squares: [I.at(cx, cy), I.at(cx + 1, cy), I.at(cx, cy + 1), I.at(cx + 1, cy + 1)] },
      { id: 'boat', label: 'Your boat', squares: [I.at(bx, by), I.at(bx + 1, by), I.at(bx + 2, by)] },
      ...I.KNOTS.map((k) => ({ id: k.id, label: k.name, squares: I.knotSquares(k) })),
    ];

    this.px = this.isle.x;
    this.py = this.isle.y;
    this.player = this.add.sprite(0, 0, 'map-player', 0).setScale(ART_SCALE).setOrigin(0.5, 1).setDepth(5);
    this.standStill();
    this.player.setPosition(this.px * TS + TS / 2, this.py * TS + TS - 2);

    // The map can scroll a little further down than its last row, so the beach clears the starter bar
    const cam = this.cameras.main;
    cam.setBackgroundColor('#4f6470');
    cam.setBounds(0, -50, I.COLS * TS, I.ROWS * TS + 50 + BAR_H);
    cam.startFollow(this.player, true, 0.2, 0.2, 0, -10);
    cam.setRoundPixels(true);

    this.buildHud();
    this.drawThreads();
    this.drawFruit();
    this.addBirds();

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
    const use = () => { if (!this.stopped() && this.spot === undefined) { const p = this.near(); if (p) this.use(p); } };
    kb.on('keydown-SPACE', use).on('keydown-ENTER', use).on('keydown-E', use);
    kb.on('keydown-ESC', () => { if (!this.stopped()) this.choose(undefined); });
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.stopped() || over.length || p.y < 50 || p.y > 540 - BAR_H) return;
      this.tapAt(I.at(Phaser.Math.Clamp(Math.floor(p.worldX / TS), 0, I.COLS - 1), Phaser.Math.Clamp(Math.floor(p.worldY / TS), 0, I.ROWS - 1)));
    });

    this.refresh();
    if (!this.isle.seen.includes('arrive')) {
      this.isle.seen.push('arrive');
      this.begin(() => this.afterNote(I.W('arriveTitle'), I.W('arrive'), () => this.teach(() => this.go())));
    } else if ((this.isle.trip ?? 1) > 1 && !this.isle.seen.includes(`trip${this.isle.trip}`)) {
      // The mainland is ready, and the next part of the island is open
      this.isle.seen.push(`trip${this.isle.trip}`, `brought${this.s.day}`);
      this.begin(() => this.afterNote(I.W('backTitle'), I.W('back', { n: I.count(this.isle, 'pink_oyster') }), () => this.teach(() => this.go())));
    } else if (I.lessonDue(this.isle)) this.begin(() => this.teach(() => this.go()));
    else if (this.isle.home?.length && this.isle.broughtDay === this.s.day && !this.isle.seen.includes(`brought${this.s.day}`)) {
      this.isle.seen = [...this.isle.seen.filter((x) => !x.startsWith('brought')), `brought${this.s.day}`];
      this.say(I.W('broughtOver', { n: I.count(this.isle, 'pink_oyster') }));
    }
    saveGame(this.s);
  }

  /** Holds the island still while something is being explained. */
  private begin(show: () => void) {
    this.busy = true;
    this.time.delayedCall(50, show);
  }

  private go() {
    const cam = this.cameras.main;
    cam.pan(this.player.x, this.player.y + 10, 600, 'Sine.easeInOut');
    this.time.delayedCall(620, () => {
      cam.startFollow(this.player, true, 0.2, 0.2, 0, -10);
      this.busy = false;
      this.refresh();
    });
  }

  // ---------- Pictures ----------

  private corner(p: number[]): [number, number] {
    return [p[0] * TS, p[1] * TS];
  }

  /** Which picture a square shows. Trees, rocks, sand, and sea come back to life when living ground is near. */
  private frameFor(i: number): [string, number] {
    const [x, y] = I.xy(i);
    const vary = (list: number[]) => list[(x * 7 + y * 13 + ((x * y) % 5)) % list.length];
    const shore = (f: number): [string, number] => ['island-tiles', f], meadow = (f: number): [string, number] => ['island-meadow', f];
    if (this.live.has(i)) return shore(vary(ALIVE.grass));
    const g = I.ground(this.isle, i);
    if (g === 'S') return meadow(this.isle.springs?.includes(i) ? MEADOW.open : MEADOW.spring);
    if (g === 't') return meadow(this.nearLife(x, y, 2) ? MEADOW.bloom : MEADOW.t);
    if (g === 'g' || g === 'w') return meadow(vary(MEADOW[g]));
    if (g === 'R' || g === 'K') return shore(this.nearLife(x, y, 1) ? 12 : 3);
    if (ALIVE[g] && this.nearLife(x, y, g === '~' ? 4 : g === 'b' ? 3 : 2)) return shore(vary(ALIVE[g]));
    return shore(vary(ASLEEP[g] ?? [0]));
  }

  /** New living ground is paler until a knot wakes and makes it yours for good. */
  private tintNew() {
    const safe = new Set(this.isle.safe);
    this.tiles.forEach((t, i) => {
      // Damp ground in the dry meadow is darker: everywhere on a rainy day, and around open springs
      const damp = I.inMeadow(i) && !this.live.has(i) && 'loh'.concat('g').includes(I.ground(this.isle, i)) && I.damp(this.isle, i, this.isle.day);
      if (this.live.has(i) && !safe.has(i)) t.setTint(0xffffb8);
      else if (damp) t.setTint(0x8fa3b8);
      else t.clearTint();
    });
  }

  private nearLife(x: number, y: number, r: number): boolean {
    for (let yy = Math.max(0, y - r); yy <= Math.min(I.ROWS - 1, y + r); yy++) {
      for (let xx = Math.max(0, x - r); xx <= Math.min(I.COLS - 1, x + r); xx++) if (this.live.has(I.at(xx, yy))) return true;
    }
    return false;
  }

  private repaint() {
    this.tiles.forEach((t, i) => t.setTexture(...this.frameFor(i)));
    this.tintNew();
    for (const k of I.KNOTS) this.knotPics.get(k.id)!.setFrame(this.isle.woken.includes(k.id) ? KNOT.awake : KNOT.asleep);
  }

  /** The white threads of every patch that's still growing, and a sprout on each planted square. */
  private drawThreads(only?: { id: I.StarterId; squares: number[] }[]) {
    if (!only) this.threads.clear();
    for (const p of only ?? this.isle.patches.map((q) => ({ id: q.id as I.StarterId, squares: q.squares }))) {
      const glow = num(I.STARTERS[p.id].glow);
      const mine = new Set(this.isle.patches.filter((q) => q.id === p.id).flatMap((q) => q.squares));
      for (const i of p.squares) {
        const [x, y] = I.xy(i);
        const cx = x * TS + TS / 2, cy = y * TS + TS / 2;
        this.threads.lineStyle(2, glow, 0.85);
        for (const n of I.beside(i)) {
          if (!mine.has(n) && !this.live.has(n)) continue;
          const [nx, ny] = I.xy(n);
          const dx = nx - x, dy = ny - y;
          // A wobbly thread out to the edge of the square, with a side shoot
          const bend = ((x * 5 + y * 3 + dx) % 3 - 1) * 5;
          this.threads.lineBetween(cx, cy, cx + dx * 12 + dy * bend, cy + dy * 12 + dx * bend);
          this.threads.lineBetween(cx + dx * 12 + dy * bend, cy + dy * 12 + dx * bend, cx + dx * 24, cy + dy * 24);
          this.threads.lineBetween(cx + dx * 12 + dy * bend, cy + dy * 12 + dx * bend, cx + dx * 17 + dy * (bend + 9), cy + dy * 17 + dx * (bend + 9));
        }
        this.threads.fillStyle(glow, 1).fillCircle(cx, cy, 3);
      }
    }
    if (only) return;
    // The mushrooms you planted (island-sprouts.png: one frame per starter, in STARTER_IDS order)
    for (const pic of this.sprouts) pic.destroy();
    this.sprouts = this.isle.patches.map((p) => {
      const [x, y] = I.xy(p.squares[0]);
      return this.add.image(x * TS + TS / 2, y * TS + TS / 2, 'island-sprouts', I.STARTER_IDS.indexOf(p.id as I.StarterId)).setScale(ART_SCALE).setDepth(2.5);
    });
  }

  /** Mushrooms waiting to be picked: the painted picture, bobbing, with how many starters it gives. */
  private drawFruit() {
    for (const [i, parts] of this.fruitPics) {
      if (this.isle.fruit.some((f) => f.at === i)) continue;
      for (const p of parts) { this.tweens.killTweensOf(p); this.tweens.add({ targets: p, y: '-=36', alpha: 0, duration: 420, onComplete: () => p.destroy() }); }
      this.fruitPics.delete(i);
    }
    for (const f of this.isle.fruit) {
      if (this.fruitPics.has(f.at)) continue;
      const [x, y] = I.xy(f.at);
      const pic = this.add.image(x * TS + TS / 2, y * TS + TS / 2 - 4, artFor(f.id)!).setScale(1).setDepth(4);
      const n = this.add.text(x * TS + TS - 2, y * TS + TS, `+${f.n}`, { fontFamily: SANS, fontSize: '16px', color: '#fff6e2', stroke: '#22302b', strokeThickness: 4 }).setOrigin(1, 1).setDepth(4);
      this.tweens.add({ targets: pic, y: pic.y - 5, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.fruitPics.set(f.at, [pic, n]);
    }
  }

  /** New mushrooms out in the ground: bigger each stage, with what each one wants today. */
  private drawFinds() {
    for (const p of this.findPics) { this.tweens.killTweensOf(p); p.destroy(); }
    this.findPics = [];
    for (const f of this.isle.finds ?? []) {
      if (f.at === undefined || f.picked) continue;
      const cfg = I.findConfig(f), done = I.ripe(f);
      const [x, y] = I.xy(f.at).map((n) => n * TS);
      const ring = this.add.graphics().setDepth(3.5);
      ring.fillStyle(0x22302b, 0.5).fillCircle(x + 24, y + 28, 20).lineStyle(3, num(cfg.glow), 1).strokeCircle(x + 24, y + 28, 20);
      const pic = this.add.image(x + 24, y + 42, 'island-finds', I.FINDS.indexOf(cfg)).setOrigin(0.5, 1).setScale(0.8 + 1.2 * Math.min(1, f.stage / f.need)).setDepth(5.5);
      this.findPics.push(ring, pic, this.add.text(x + 24, y + TS + 1, done ? '✓' : `${f.stage}/${f.need}`, { fontFamily: SANS, fontSize: '16px', color: '#fff6e2', stroke: '#22302b', strokeThickness: 4 }).setOrigin(0.5, 0.5).setDepth(5.6));
      if (done) this.tweens.add({ targets: pic, y: pic.y - 6, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      else if (!I.looked(this.isle, f)) {
        // What it wants, in a bubble over its head
        const ask = I.askOf(f);
        const bubble = this.add.graphics().setDepth(5.6);
        bubble.fillStyle(0xfff6e2, 1).fillCircle(x + 40, y - 6, 14).fillTriangle(x + 28, y - 2, x + 36, y + 6, x + 28, y + 10).lineStyle(2, 0x22302b, 1).strokeCircle(x + 40, y - 6, 14);
        if (ask === 'water') bubble.fillStyle(0x3f8fd0, 1).fillCircle(x + 40, y - 3, 6).fillTriangle(x + 34, y - 5, x + 46, y - 5, x + 40, y - 15);
        else this.findPics.push(this.add.image(x + 40, y - 6, artFor(ask)!).setDepth(5.7).setScale(0.5));
        this.findPics.push(bubble);
      }
    }
  }

  /** Two birds come back for each knot awake, hopping about near it. */
  private addBirds() {
    for (const b of this.birds) { this.tweens.killTweensOf(b); b.destroy(); }
    this.birds = [];
    for (const k of I.KNOTS) {
      if (!this.isle.woken.includes(k.id)) continue;
      for (let i = 0; i < 2; i++) {
        const x = (k.at[0] + (i ? 2.6 : -0.6)) * TS, y = (k.at[1] + (i ? 0.2 : 1.6)) * TS;
        const b = this.add.sprite(x, y, 'island-bird', 0).setScale(ART_SCALE).setDepth(6).setFlipX(!!i);
        this.birds.push(b);
        this.tweens.add({ targets: b, x: x + (i ? -70 : 70), y: y - 46, duration: 2600 + i * 500, delay: i * 900, yoyo: true, repeat: -1, repeatDelay: 1500, hold: 900, ease: 'Sine.easeInOut', onYoyo: () => b.toggleFlipX(), onRepeat: () => b.toggleFlipX() });
      }
    }
  }

  // ---------- The top bar and the starter bar ----------

  private buildHud() {
    const fixed = <T extends Phaser.GameObjects.Text | Phaser.GameObjects.Container | Phaser.GameObjects.NineSlice>(o: T, depth = 9): T => { pin(o); o.setDepth(depth); return o; };
    const word = (x: number, color: number, onTap?: () => void) => {
      const t = fixed(this.add.text(x, 24, '', { fontFamily: SANS, fontSize: '17px', color: hex(color), padding: { x: 6, y: 10 } }).setOrigin(0, 0.5));
      if (onTap) t.setInteractive({ useHandCursor: true }).on('pointerup', () => !this.stopped() && onTap());
      return t;
    };
    fixed(framePanel(this, 0, 0, 960, 50), 8);
    this.title = fixed(this.add.text(16, 24, '', { fontFamily: SERIF, fontSize: '22px', color: hex(C.cream) }).setOrigin(0, 0.5));
    const E = I.ISLE.effort;
    this.effort = word(236, C.gold, () => this.note(I.W('effortTitle'), I.W('effortBody', { ...E, of: I.effortDay(this.isle), spring: (this.isle.trip ?? 1) > 1 ? I.W('effortSpring', { n: E.spring }) : '' }), 17));
    this.hush = word(398, 0xd9c2f2, () => this.showAhead());
    this.weather = word(556, C.tan, () => this.showAhead());
    this.knotsText = word(740, C.cream, () => this.showGoal());
    word(868, C.gold, () => openMenu(this, this.s)).setText('Menu ▾');
    this.registry.set('beetleX', 708); // the feedback beetle sits between the weather and the knots (src/feedback/feedback.ts)
    this.hint = fixed(this.add.text(480, 58, '', { fontFamily: SANS, fontSize: '16px', color: hex(C.cream), backgroundColor: '#22302be0', padding: { x: 12, y: 6 } }).setOrigin(0.5, 0));
    this.toast = fixed(this.add.text(480, 98, '', {
      fontFamily: SANS, fontSize: '17px', color: hex(C.cream), backgroundColor: '#22302bf2', padding: { x: 14, y: 9 }, align: 'center', wordWrap: { width: 620 },
    }).setOrigin(0.5, 0).setVisible(false), 10);
    this.actBtn = fixed(this.add.text(480, 540 - BAR_H - 12, '', {
      fontFamily: SANS, fontSize: '19px', color: '#fff6e2', backgroundColor: hex(C.button), padding: { x: 16, y: 11 },
    }).setOrigin(0.5, 1)).setInteractive({ useHandCursor: true }).on('pointerup', () => { const p = this.near(); if (p && !this.stopped()) this.use(p); });

    fixed(framePanel(this, 0, 540 - BAR_H, 960, BAR_H), 8);
    const y = 540 - BAR_H + 10;
    I.kinds(this.isle).forEach((id, i) => {
      const w = 600 / I.kinds(this.isle).length;
      const b = new Button(this, 12 + i * w, y, w - 8, 54, I.STARTERS[id].short, () => { if (!this.stopped()) this.choose(this.chosen === id ? undefined : id); }, C.plain, C.plainEdge);
      this.starterBtns.set(id, fixed(b.setIconArt(artFor(id)!, undefined, w < 160 ? 0.65 : 0.85)));
    });
    this.workBtn = fixed(new Button(this, 612, y, 160, 54, I.W('workName'), () => { if (!this.stopped()) this.startWork(!this.working); }, C.plain, C.plainEdge));
    this.restBtn = fixed(new Button(this, 780, y, 168, 54, I.W('rest'), () => { if (!this.stopped()) this.night(); }, C.night, C.nightEdge, ICON.sleep));
    this.pointer = this.add.image(0, 0, 'ui-pointer', 0).setScale(2).setAngle(90).setDepth(12).setVisible(false);
    this.compass = fixed(this.add.text(0, 0, '', { fontFamily: SANS, fontSize: '16px', color: '#22302b', backgroundColor: '#d9ecb4', padding: { x: 8, y: 5 } }).setOrigin(0.5).setVisible(false));
  }

  /** What the weather and the Hush will do tonight and tomorrow night. */
  private showAhead() {
    const d = this.isle.day;
    const rain = (n: number) => I.W(I.rainOn(n) ? 'rainWord' : 'dryWord');
    this.note(I.W('aheadTitle'), I.W('ahead', { rain1: rain(d), rain2: rain(d + 1), hush1: I.hushOn(this.isle, d), hush2: I.hushOn(this.isle, d + 1) }), 17);
  }

  private refresh() {
    const isle = this.isle;
    this.title.setText(`${I.ISLE.name}  ·  Day ${isle.day}`);
    this.effort.setText(I.W('effort', { n: isle.effort, of: I.effortDay(isle) }));
    // Nothing shows up here until it has been explained
    const hush = I.taught(isle, 'hush');
    this.hush.setText(I.allAwake(isle) || !hush ? '' : I.W('hushBar', { n: I.hushOn(isle, isle.day) }));
    this.weather.setText(!hush ? '' : `${I.rainOn(isle.day) ? '🌧 ' : ''}${I.W(I.rainOn(isle.day) ? 'rainTonight' : 'dryTonight')}`);
    this.knotsText.setText(I.W('knotsBar', { n: I.knotsNow(isle).filter((k) => isle.woken.includes(k.id)).length, of: I.knotsNow(isle).length }));
    for (const [id, b] of this.starterBtns) {
      b.setText(`${I.STARTERS[id].short} x${I.count(isle, id)}`);
      b.setSelected(this.chosen === id);
      b.setVisible(id === 'wine_cap' || I.taught(isle, 'foods'));
      b.setAlpha(I.count(isle, id) && isle.effort >= I.ISLE.effort.plant ? 1 : 0.65);
    }
    this.workBtn.setVisible(I.taught(isle, 'hands')).setSelected(this.working).setAlpha(isle.effort ? 1 : 0.65);
    this.hint.setText(this.nextHint()).setVisible(!this.s.guide?.off && (this.spot === undefined || this.firstDay()));
    this.drawMarks();
    this.drawHush();
    this.drawFinds();
  }

  /** The squares the Hush will take tonight (violet wisps), and the ones you've ringed with stones. */
  private drawHush() {
    const g = this.hushMarks.clear();
    for (const i of I.hushTonight(this.isle)) {
      const [x, y] = I.xy(i).map((n) => n * TS);
      g.fillStyle(0x6b5a9a, 0.62).fillRect(x, y, TS, TS);
      g.lineStyle(3, 0xd9c2f2, 0.9).strokeRect(x + 2, y + 2, TS - 4, TS - 4);
      for (const k of [14, 24, 34]) g.lineBetween(x + 10, y + k + 3, x + 24, y + k - 3).lineBetween(x + 24, y + k - 3, x + 38, y + k + 3);
    }
    const st = this.stones.clear();
    for (const i of this.isle.stones) {
      const [x, y] = I.xy(i).map((n) => n * TS);
      for (let k = 0; k < 12; k++) {
        const along = 8 + (k % 3) * 16;
        const [sx, sy] = [[along, 5], [43, along], [48 - along, 43], [5, 48 - along]][Math.floor(k / 3)];
        st.fillStyle(0x3c3a40, 1).fillCircle(x + sx, y + sy + 1, 6).fillStyle(k % 2 ? 0x9b9aa2 : 0xb7b5bb, 1).fillCircle(x + sx, y + sy, 4.5);
      }
    }
  }

  /** One line that always says what to do next. */
  private nextHint(): string {
    const isle = this.isle;
    if (this.firstDay()) {
      if (this.spot !== undefined) return I.W('hintLook');
      if (this.chosen) return I.W(isle.patches.length ? 'hintAgain' : 'hintFirst');
      return I.W(isle.patches.length ? 'hintSleep' : 'hintPick');
    }
    if (this.working) return I.W('workHint');
    if (this.chosen) return I.W('hintTap');
    const grown = isle.finds?.find((f) => f.at !== undefined && !f.picked && I.ripe(f));
    if (grown) return I.W('hintRipe', { name: I.findConfig(grown).name.toLowerCase() });
    if (isle.fruit.length && !I.allAwake(isle)) return I.W('hintFruit');
    if (!isle.effort) return I.W('hintRest');
    const inHand = I.carried(isle);
    if (inHand && isle.live.some((i) => I.siteOk(isle, i))) return I.W('hintSettle', { name: I.findConfig(inHand).name.toLowerCase(), ground: I.findConfig(inHand).ground });
    const wants = isle.finds?.find((f) => f.at !== undefined && !f.picked && !I.looked(isle, f));
    if (wants) return I.W('hintTend', { name: I.findConfig(wants).name.toLowerCase(), ask: this.askWord(wants) });
    if (I.packed(isle)) return I.W('hintHome', { list: I.packed(isle) });
    if (I.between(isle)) return I.W('hintBetween');
    const k = I.nextKnot(isle);
    if (!k) return I.W('hintDone');
    const way = (i: number) => `${I.wayTo([this.px, this.py], I.xy(i))} of you`;
    // Trip two starts at the gully, which only pink oysters can cross
    const edge = I.plantSpots(isle, 'pink_oyster').find((i) => I.ground(isle, i) === 'w');
    if (edge !== undefined && !isle.live.some(I.inMeadow) && !isle.patches.some((q) => q.id === 'pink_oyster') && I.count(isle, 'pink_oyster')) return I.W('hintGully', { where: way(edge) });
    if (isle.effort >= I.ISLE.effort.spring && [...new Set(isle.live.flatMap(I.beside))].some((i) => I.jobsAt(isle, i).includes('spring'))) return I.W('hintSpring');
    if (isle.day % 2 === 0 && I.hushTonight(isle).length) return I.W('hintHush');
    const knot = `${k.name[0].toUpperCase()}${k.name.slice(1)}`;
    if (I.touching(isle, k) >= k.sides) return I.W('hintReady', { knot });
    const plant = isle.effort === I.effortDay(isle) && I.kinds(isle).some((id) => I.count(isle, id) && I.plantSpots(isle, id).length);
    return I.W(plant ? 'hintPlant' : 'hintKnot', { knot: k.name, where: `${I.wayTo([this.px, this.py], k.at)} of you`, n: I.touching(isle, k), sides: k.sides });
  }

  /** The very first day: one thing to tap at a time, with an arrow over it. */
  private firstDay(): boolean {
    return this.isle.day === 1 && !this.s.guide?.off;
  }

  /** Puts the arrow over the next thing to tap on the first day. */
  private pointAt() {
    let to: [number, number] | undefined; // the tip of the arrow, on screen
    if (this.firstDay() && !this.stopped() && !this.path.length && !this.moving && this.spot === undefined) {
      const cam = this.cameras.main;
      const over = (b: Button): [number, number] => [b.x + b.area().width / 2, b.y];
      if (this.chosen) {
        const i = I.bestSpot(this.isle, this.chosen);
        if (i !== undefined) { const [x, y] = I.xy(i); to = [(x + 0.5) * TS - cam.scrollX, y * TS - cam.scrollY + 8]; }
      } else to = over(this.isle.patches.length ? this.restBtn : this.starterBtns.get('wine_cap')!);
    }
    this.pointer.setVisible(!!to);
    if (to) this.pointer.setScrollFactor(0).setPosition(to[0], to[1] - 30 - 5 * Math.sin(this.time.now / 180));
  }

  /** While the next sleeping knot is off screen, a small sign at the edge says which way it is (or your boat, when it's time to go home). */
  private pointToKnot() {
    const goHome = !!I.findNow(this.isle)?.picked;
    const k = this.stopped() || !I.taught(this.isle, 'goal') ? undefined
      : goHome ? { at: I.ISLE.boat, name: I.W('boatSign') } : I.nextKnot(this.isle);
    const cam = this.cameras.main;
    const x = k ? (k.at[0] + 1) * TS - cam.scrollX : 0, y = k ? (k.at[1] + 1) * TS - cam.scrollY : 0;
    const off = !!k && (x < 10 || x > 950 || y < 60 || y > 540 - BAR_H - 10);
    this.compass.setVisible(off);
    if (!off) return;
    const arrow = x < 10 ? '◀ ' : x > 950 ? '' : y < 60 ? '▲ ' : '▼ ';
    this.compass.setText(`${arrow}${k!.name[0].toUpperCase()}${k!.name.slice(1)}${x > 950 ? ' ▶' : ''}`);
    const half = this.compass.width / 2 + 8;
    this.compass.setPosition(Phaser.Math.Clamp(x, half, 960 - half), Phaser.Math.Clamp(y, 150, 540 - BAR_H - 70));
    if (this.toast.visible && this.compass.y < 230) this.compass.setVisible(false); // never over a message
  }

  /** What the island is for, and how far along you are. */
  private showGoal() {
    const isle = this.isle, k = I.nextKnot(isle), find = I.findNow(isle), now = I.knotsNow(isle);
    const tick = (done: boolean) => (done ? '✔' : '☐');
    const count = { a: tick(!k), n: now.filter((q) => isle.woken.includes(q.id)).length, of: now.length };
    if (I.between(isle)) { this.note(I.W('goalTitle'), I.W('goalBetween', { list: I.goalpostList(this.s) })); return; }
    if (k) {
      this.note(I.W('goalTitle'), I.W('goalBodyNone', { ...count, next: I.W('goalKnot', { knot: k.name, where: `${I.wayTo([this.px, this.py], k.at)} of you`, n: I.touching(isle, k), sides: k.sides }) }));
      return;
    }
    const name = find ? I.findConfig(find).name.toLowerCase() : '';
    this.note(I.W('goalTitle'), I.W('goalBody', { ...count, b: tick(!!find?.picked), c: tick(!!find?.home), name, next: find?.home ? I.W('hintDone') : I.W(find?.picked ? 'goalHome' : 'goalRaise', { name }) }));
  }

  /** Explains the next thing, if it's time: the goal on the first day, then one new idea a day. */
  private teach(then: () => void) {
    const l = this.s.guide?.off ? undefined : I.lessonDue(this.isle);
    if (this.s.guide?.off) for (const q of I.ISLE.lessons) if (!('trip' in q) && this.isle.day >= q.day && !I.taught(this.isle, q.id)) this.isle.seen.push(q.id);
    if (!l) { then(); return; }
    const show = () => this.afterNote(l.title, l.text.replace('{of}', String(I.effortDay(this.isle))), () => { this.isle.seen.push(l.id); saveGame(this.s); then(); }, 18);
    if (l.id === 'goal' || l.id === 'dry') this.lookAtKnot(I.nextKnot(this.isle)!, show);
    else if (l.id === 'gully') this.lookAtKnot({ at: I.ISLE.gullyView }, show);
    else show();
  }

  /** Glides the view over to a knot and rings it, then carries on. */
  private lookAtKnot(k: { at: number[] }, then: () => void) {
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan((k.at[0] + 1) * TS, (k.at[1] + 1) * TS, 900, 'Sine.easeInOut');
    this.time.delayedCall(950, () => {
      for (let i = 0; i < 3; i++) {
        const ring = this.add.circle((k.at[0] + 1) * TS, (k.at[1] + 1) * TS, 30).setStrokeStyle(5, 0xbfe08a).setDepth(6);
        this.tweens.add({ targets: ring, scale: 9, alpha: 0, delay: i * 260, duration: 1300, onComplete: () => ring.destroy() });
      }
    });
    this.time.delayedCall(2050, then);
  }

  private askWord(f: IslandFind): string {
    const ask = I.askOf(f);
    return ask === 'water' ? I.W('waterWord') : I.W('starterWord', { food: I.STARTERS[ask].name.toLowerCase() });
  }

  /** Glowing squares where the starter in hand can go, or how far the one you're looking at will reach. */
  private drawMarks() {
    const g = this.marks.clear();
    if (this.working) {
      // Everything your hands could do something with: grey for stones, blue for water, amber for logs and hard ground
      const near = new Set([...this.isle.live.flatMap((i) => [i, ...I.beside(i)]), ...this.isle.patches.flatMap((p) => p.squares)]);
      for (const i of near) {
        const jobs = I.jobsAt(this.isle, i);
        if (!jobs.length) continue;
        const [x, y] = I.xy(i);
        const here = this.spot === i;
        const color = here ? 0xffffff : jobs.includes('settle') || jobs.includes('tend') ? 0xf59ab0 : jobs.includes('spring') ? 0x7fe0ff : jobs.includes('stones') ? 0xd8d4c8 : jobs.includes('water') ? 0x8fc7ea : 0xeab24a;
        g.fillStyle(color, here ? 0.45 : 0.12).fillRect(x * TS + 3, y * TS + 3, TS - 6, TS - 6);
        g.lineStyle(3, color, 0.9).strokeRect(x * TS + 3, y * TS + 3, TS - 6, TS - 6);
      }
      return;
    }
    if (!this.chosen) return;
    const glow = num(I.STARTERS[this.chosen].glow);
    const box = (i: number, fill: number, edge: number, inset = 3) => {
      const [x, y] = I.xy(i);
      g.fillStyle(glow, fill).fillRect(x * TS + inset, y * TS + inset, TS - inset * 2, TS - inset * 2);
      if (edge) g.lineStyle(3, glow, edge).strokeRect(x * TS + inset, y * TS + inset, TS - inset * 2, TS - inset * 2);
    };
    if (this.spot === undefined) {
      for (const i of I.plantSpots(this.isle, this.chosen)) box(i, 0.28, 0.95);
      return;
    }
    const pv = I.preview(this.isle, this.chosen, this.spot);
    for (const i of pv.later) box(i, 0.22, 0, 8);
    for (const i of pv.tonight) box(i, 0.5, 0, 3);
    box(this.spot, 0.5, 1, 3);
  }

  private say(text: string) {
    this.toast.setText(text).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 4200, duration: 600, onComplete: () => this.toast.setVisible(false) });
  }

  private note(title: string, body: string, size?: number) {
    showPopup(this, title, body, size);
  }

  // ---------- Planting ----------

  private choose(id?: I.StarterId) {
    this.plantCard?.destroy();
    this.plantCard = undefined;
    this.spot = undefined;
    this.chosen = undefined;
    this.working = false;
    if (id && this.isle.effort < I.ISLE.effort.plant) this.say(I.W('tired'));
    else if (id) {
      const cfg = I.STARTERS[id];
      if (!I.count(this.isle, id)) this.say(I.W('noStarters', { name: cfg.name.toLowerCase(), days: I.ISLE.supplyBoat.everyDays }));
      else if (!I.plantSpots(this.isle, id).length) this.say(I.W('noEdge', { food: cfg.food }));
      else {
        this.chosen = id;
        this.toast.setVisible(false);
      }
    }
    this.refresh();
  }

  /** Looking at a square: how far the threads would go, and a Plant here button. */
  private lookAt(i: number) {
    this.spot = i;
    this.plantCard?.destroy();
    const id = this.chosen!;
    const cfg = I.STARTERS[id];
    const pv = I.preview(this.isle, id, i);
    const n = pv.tonight.length + pv.later.length;
    const words = I.W(pv.tonight.length < 2 && I.inMeadow(i) && !I.damp(this.isle, i, this.isle.day) ? 'previewDry' : pv.back ? 'previewBack' : 'previewNone', { n, nights: I.nights(pv.nights), back: `${pv.back} ${pv.back === 1 ? 'starter' : 'starters'}`, meal: cfg.meal });
    this.card(i, words, [{ label: `${I.W('plantHere')} (${I.ISLE.effort.plant})`, go: () => this.goAndDo(i, () => this.plantAt(id, i)) }]);
  }

  /** A small card about one square: a line of words, what you can do, and Cancel. */
  private card(i: number, words: string, does: { label: string; go: () => void }[]) {
    // It sits at the end of the screen away from the square, so it never covers it
    const sy = I.xy(i)[1] * TS - this.cameras.main.scrollY;
    const top = sy > 290 ? 58 : 540 - BAR_H - 120;
    this.toast.setVisible(false);
    const w = does.length > 1 ? 700 : 520, left = 480 - w / 2;
    const c = this.add.container(0, 0).setDepth(11);
    c.add(framePanel(this, left, top, w, 112));
    c.add(this.add.text(480, top + 14, words, { fontFamily: SANS, fontSize: '17px', color: hex(C.cream), wordWrap: { width: w - 40 } }).setOrigin(0.5, 0).fitLines(1, 14));
    const all = [...does, { label: I.W('cancel'), go: () => (this.working ? this.startWork(true) : this.choose(this.chosen)) }];
    const bw = (w - 40 - (all.length - 1) * 10) / all.length;
    all.forEach((d, k) => c.add(new Button(this, left + 20 + k * (bw + 10), top + 46, bw, 50, d.label, () => { if (!this.stopped()) d.go(); }, k < does.length ? C.button : C.plain)));
    pin(c);
    this.plantCard = c;
    this.refresh();
  }

  // ---------- Work by hand ----------

  private startWork(on: boolean) {
    this.choose(undefined);
    this.toast.setVisible(false);
    if (on && !this.isle.effort) this.say(I.W('tired'));
    else this.working = on;
    this.refresh();
  }

  private lookAtWork(i: number) {
    const jobs = I.jobsAt(this.isle, i);
    this.plantCard?.destroy();
    this.plantCard = undefined;
    this.spot = undefined;
    if (!jobs.length) { this.say(I.W('workNone')); this.refresh(); return; }
    this.spot = i;
    const f = I.findAt(this.isle, i), feeds = f && I.askOf(f) !== 'water';
    this.card(i, this.jobWords(jobs, i), jobs.map((j) => {
      const cost = I.jobCost(this.isle, j, i);
      return {
        label: `${j === 'tend' ? I.W(feeds ? 'feedIt' : 'water') : I.W(j)} (${cost})`,
        go: () => {
          const ask = f && I.askOf(f);
          if (this.isle.effort < cost) this.say(I.W('tired'));
          else if (j === 'tend' && ask && ask !== 'water' && !I.count(this.isle, ask)) this.say(I.W('tendNone', { name: I.findConfig(f).name.toLowerCase(), food: I.STARTERS[ask].name.toLowerCase() }));
          else this.goAndDo(i, () => this.workAt(j, i));
        },
      };
    }));
  }

  /** The line of words over the job buttons. */
  private jobWords(jobs: I.Job[], i: number): string {
    const f = I.findAt(this.isle, i), hand = I.carried(this.isle);
    if (f && jobs[0] === 'tend') return this.findWords(f);
    if (hand && jobs[0] === 'settle') return I.W(I.allAwake(this.isle) ? 'settleAwakeWhy' : this.isle.safe.includes(i) ? 'settleSafeWhy' : 'settleWhy', { name: I.findConfig(hand).name.toLowerCase(), n: I.needAt(this.isle, i) - hand.stage });
    if (jobs[0] === 'water' && I.inMeadow(i) && !I.damp(this.isle, i, this.isle.day)) return I.W('waterDryWhy');
    if (jobs.length > 1) return I.W('bothWhy');
    return I.W(`${jobs[0] as 'stones' | 'water' | 'haul' | 'dig' | 'spring'}Why`);
  }

  private findWords(f: IslandFind): string {
    const ask = I.askOf(f), fill = { name: I.findConfig(f).name, stage: f.stage, need: f.need, food: ask === 'water' ? '' : I.STARTERS[ask].name.toLowerCase() };
    return I.W(I.looked(this.isle, f) ? 'tendDone' : ask === 'water' ? 'tendWater' : 'tendFeed', fill);
  }

  private workAt(job: I.Job, i: number) {
    if (!I.work(this.isle, job, i)) return;
    saveGame(this.s);
    this.tiles[i].setTexture(...this.frameFor(i));
    if (job === 'spring') this.repaint();
    this.puff(i, job === 'water' || job === 'spring' ? 0x8fc7ea : 0xd8c4a0);
    // If Work is on, keep working while there's effort left
    if (this.working && this.isle.effort) this.startWork(true);
    else this.choose(undefined);
  }

  private puff(i: number, color: number) {
    const [x, y] = I.xy(i);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const c = this.add.circle((x + 0.5) * TS, (y + 0.5) * TS, 6, color, 0.9).setDepth(8);
      this.tweens.add({ targets: c, x: c.x + Math.cos(a) * 30, y: c.y + Math.sin(a) * 24, alpha: 0, duration: 450, onComplete: () => c.destroy() });
    }
  }

  /** Walks up beside a square, then does something to it. */
  private goAndDo(i: number, act: () => void) {
    const here = I.at(this.px, this.py);
    const beside = I.beside(i).filter((q) => this.free(q));
    // Stand beside a new mushroom, never on top of it
    const ends = beside.length && (I.findAt(this.isle, i) || I.siteOk(this.isle, i)) ? beside : [i, ...I.beside(i)].filter((q) => this.free(q));
    const route = this.moving ? undefined : ends.includes(here) ? [] : this.route(ends);
    if (!route) { this.say(I.W('far')); return; }
    this.plantCard?.destroy();
    this.plantCard = undefined;
    this.goal = undefined;
    this.path = route;
    this.then = act;
  }

  private plantAt(id: I.StarterId, i: number) {
    if (!I.plant(this.isle, id, i)) return;
    saveGame(this.s);
    this.drawThreads();
    const [x, y] = I.xy(i);
    const ring = this.add.circle(x * TS + TS / 2, y * TS + TS / 2, 10).setStrokeStyle(4, num(I.STARTERS[id].glow)).setDepth(4);
    this.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
    // Keep the same mushroom in hand while there's more of it to plant
    const again = I.count(this.isle, id) > 0 && this.isle.effort >= I.ISLE.effort.plant && I.plantSpots(this.isle, id).length > 0;
    this.choose(again ? id : undefined);
  }

  // ---------- The night ----------

  /** Rest: the light goes, the threads creep outward ring by ring, and in the morning the new ground is alive. */
  private night() {
    this.choose(undefined);
    this.path = [];
    this.goal = this.then = undefined;
    this.busy = true;
    this.actBtn.setVisible(false);
    this.hint.setVisible(false);
    this.toast.setVisible(false);
    const r = I.rest(this.s);
    saveGame(this.s); // the night has happened, even if the game is closed halfway through this scene
    const dark = this.add.rectangle(0, 0, 960, 540, 0x141a33).setOrigin(0).setScrollFactor(0).setDepth(7).setAlpha(0);
    // The threads glow over the dark
    this.threads.setDepth(7.5);
    const rain = this.add.graphics().setScrollFactor(0).setDepth(7.6);
    const drops = r.rain ? Array.from({ length: 80 }, () => [Math.random() * 960, Math.random() * 540]) : [];
    const fall = this.time.addEvent({ delay: 33, loop: true, callback: () => {
      rain.clear().lineStyle(2, 0xc9dadd, 0.5);
      for (const d of drops) { d[1] = (d[1] + 24) % 540; rain.lineBetween(d[0], d[1], d[0] + 2, d[1] + 12); }
    } });
    const back = { x: this.player.x, y: this.player.y };
    // Look where the most is happening, so the growth isn't missed off screen
    const all = [...r.taken, ...r.waves.flat().flatMap((w) => w.squares)];
    const cam = this.cameras.main;
    if (all.length) {
      const mid = all.map(I.xy).reduce((a, [x, y]) => [a[0] + x / all.length, a[1] + y / all.length], [0, 0]);
      const seen = (q: number) => { const [x, y] = I.xy(q); return Math.abs(x * TS - back.x) < 430 && Math.abs(y * TS - back.y) < 190; };
      if (!all.every(seen)) { cam.stopFollow(); cam.pan(mid[0] * TS, mid[1] * TS, 600, 'Sine.easeInOut'); }
    }
    this.tweens.add({ targets: dark, alpha: 0.72, duration: 600 });
    // First the Hush comes for what it marked
    this.hushMarks.clear();
    r.taken.forEach((i, k) => this.time.delayedCall(500 + k * 60, () => {
      this.live.delete(i);
      this.tiles[i].setTexture(...this.frameFor(i)).clearTint();
      this.puff(i, 0xb9a6dc);
    }));
    const from = 700 + (r.taken.length ? 400 + r.taken.length * 60 : 0);
    r.waves.forEach((w, k) => this.time.delayedCall(from + k * 420, () => this.drawThreads(w)));
    this.time.delayedCall(from + r.waves.length * 420 + 350, () => {
      this.live = new Set(this.isle.live);
      this.repaint();
      this.drawThreads();
      this.drawFruit();
      this.addBirds();
      this.tweens.add({ targets: dark, alpha: 0, duration: 700, onComplete: () => dark.destroy() });
      this.time.delayedCall(700, () => {
        fall.remove();
        rain.destroy();
        this.threads.setDepth(1);
        this.morning(r);
      });
    });
  }

  private morning(r: I.Night) {
    const lines = [[
      r.taken.length ? I.W('taken', { n: r.taken.length }) : '',
      r.lostFruit ? I.W('takenFruit') : '',
      r.grown ? I.W('morning', { n: r.grown }) : r.growing.some((g) => g.grew) ? '' : I.W('morningNone'),
    ].filter(Boolean).join(' ')];
    if (r.uprooted) lines.push(I.W('uprooted', { name: I.findConfig(r.uprooted).name.toLowerCase() }));
    for (const { find, grew } of r.growing) {
      const c = I.findConfig(find), fill = { name: c.name.toLowerCase(), stage: find.stage, need: find.need };
      lines.push(I.W(!grew ? 'waited' : I.ripe(find) ? 'ripe' : 'grew', fill));
    }
    if (r.boat && I.starterList(r.boat)) lines.push(I.W('crate', { list: I.starterList(r.boat) }));
    // A knot woke: go and look at it, then read your uncle's page
    const show = [...r.woken];
    let found = r.found;
    const next = () => {
      const k = show.shift();
      if (k) {
        this.lookAtKnot(k, () => this.afterNote(k.title, `${k.mine ? '' : 'Your uncle\'s journal:\n\n'}${k.page}\n\nThe knot gives you one starter of each mushroom.${k.effort ? ` ${I.W('stronger')}` : ''}`, next));
        return;
      }
      if (r.done) {
        r.done = false;
        const n = this.isle.nightsTaken ?? this.isle.day - 1, part = I.tripOf(this.isle);
        const got = I.medal(this.isle, n), above = part.medals[part.medals.indexOf(got) - 1];
        this.afterNote(I.W(`doneTitle_${part.id}` as 'doneTitle_shore'), I.W(`done_${part.id}` as 'done_shore', { nights: I.nights(n), medal: got.name, better: above ? I.W('better', { next: above.name, n: above.nights }) : I.W('best') }), next);
        return;
      }
      if (found) {
        const c = I.findConfig(found);
        found = undefined;
        this.afterNote(`${I.W('foundTitle')}: ${c.name.toLowerCase()}`, I.W('found', { page: c.page, ground: c.ground, n: I.ISLE.finding.stagesAwake }), next);
        return;
      }
      this.teach(wake);
    };
    const wake = () => {
      this.cameras.main.startFollow(this.player, true, 0.2, 0.2, 0, -10);
      this.busy = false;
      this.say(lines.filter(Boolean).join('\n'));
      this.pickHere();
      this.refresh();
    };
    next();
  }

  /** Shows a note, and carries on once it's closed. */
  private afterNote(title: string, body: string, then: () => void, size?: number) {
    this.note(title, body, size);
    this.scene.get('Popup').events.once('shutdown', () => this.time.delayedCall(50, then));
  }

  // ---------- Walking ----------

  private stopped(): boolean {
    return this.busy || !!this.overlay || popupOpen(this);
  }

  private free(i: number): boolean {
    if (!I.walkable(this.isle, this.live, i)) return false;
    return !this.places.some((p) => p.squares.includes(i));
  }

  private standStill() {
    this.player.setFrame(DIR_ROW[this.facing] * 3);
  }

  private heldDir(): Dir | undefined {
    const k = this.keys;
    if (k.UP.isDown || k.W.isDown) return 'up';
    if (k.DOWN.isDown || k.S.isDown) return 'down';
    if (k.LEFT.isDown || k.A.isDown) return 'left';
    if (k.RIGHT.isDown || k.D.isDown) return 'right';
    return undefined;
  }

  update(time: number) {
    for (const b of this.birds) b.setFrame(Math.floor(time / 140) % 2);
    const p = this.stopped() || this.moving || this.path.length || this.spot !== undefined ? undefined : this.near();
    this.actBtn.setVisible(!!p);
    if (p) this.actBtn.setText(`${p.label}  ▶${this.sys.game.device.input.touch ? '' : '   [Space]'}`);
    this.pointAt();
    this.pointToKnot();
    if (!this.stopped() && !this.moving) this.nextStep();
  }

  private nextStep() {
    const dir = this.heldDir();
    if (dir) {
      this.path = [];
      if (this.then) { this.then = undefined; this.choose(this.chosen); }
      else if (this.spot !== undefined && !this.working && !this.chosen) this.choose(undefined);
      this.goal = undefined;
      const [dx, dy] = DIRS[dir];
      const nx = this.px + dx, ny = this.py + dy;
      if (nx >= 0 && ny >= 0 && nx < I.COLS && ny < I.ROWS && this.free(I.at(nx, ny))) this.stepTo(nx, ny, dir);
      else if (this.facing !== dir) { this.facing = dir; this.standStill(); }
      return;
    }
    const i = this.path.shift();
    if (i !== undefined) {
      const [nx, ny] = I.xy(i);
      this.stepTo(nx, ny, nx > this.px ? 'right' : nx < this.px ? 'left' : ny > this.py ? 'down' : 'up');
    } else if (this.then) {
      const act = this.then;
      this.then = undefined;
      this.standStill();
      act();
    } else if (this.goal) {
      const [gx, gy] = I.xy(this.goal.squares.find((q) => I.beside(I.at(this.px, this.py)).includes(q)) ?? this.goal.squares[0]);
      this.facing = gy < this.py ? 'up' : gy > this.py ? 'down' : gx < this.px ? 'left' : 'right';
      this.standStill();
      this.goal = undefined;
    }
  }

  private stepTo(nx: number, ny: number, dir: Dir) {
    this.moving = true;
    this.facing = dir;
    this.steps++;
    this.player.setFrame(DIR_ROW[dir] * 3 + (this.steps % 2) + 1);
    this.tweens.add({
      targets: this.player, x: nx * TS + TS / 2, y: ny * TS + TS - 2, duration: STEP_MS,
      onComplete: () => {
        [this.px, this.py] = [this.isle.x, this.isle.y] = [nx, ny];
        this.moving = false;
        if (!this.heldDir() && !this.path.length) this.standStill();
        this.pickHere();
        if (!this.stopped()) this.nextStep();
      },
    });
  }

  private pickHere() {
    const find = I.lift(this.isle, I.at(this.px, this.py));
    if (find) {
      this.note(I.W('liftTitle', { name: find.name }), I.W(`lift_${find.id}` as 'lift_pink_oyster'));
      saveGame(this.s);
      this.refresh();
    }
    const got = I.pick(this.isle, I.at(this.px, this.py));
    if (!got) return;
    this.say(I.W('picked', { n: got.n, name: I.STARTERS[got.id].name.toLowerCase(), starters: got.n === 1 ? 'starter' : 'starters' }));
    saveGame(this.s);
    this.drawFruit();
    this.refresh();
  }

  private tapAt(i: number) {
    this.then = undefined;
    // Tapping a new mushroom that wants something goes straight to looking after it
    const f = I.findAt(this.isle, i);
    if (f && !I.ripe(f) && !this.chosen) {
      if (I.looked(this.isle, f)) this.say(this.findWords(f));
      else if (this.working) this.lookAtWork(i);
      else {
        this.choose(undefined);
        this.toast.setVisible(false);
        if (!this.isle.effort) this.say(I.W('tired'));
        else this.lookAtWork(i);
      }
      return;
    }
    if (this.working) { this.lookAtWork(i); return; }
    // A card opened by tapping a mushroom closes when you tap somewhere else
    if (this.spot !== undefined && !this.chosen) this.choose(undefined);
    if (this.chosen) {
      // With a starter in hand, a tap is about planting. Tapping anywhere else says why not.
      const cfg = I.STARTERS[this.chosen];
      if (I.plantSpots(this.isle, this.chosen).includes(i)) this.lookAt(i);
      else if (this.spot !== undefined) this.choose(this.chosen);
      else if (I.isSpring(i)) { this.choose(undefined); this.say(I.W(this.isle.springs?.includes(i) ? 'springOpen' : 'springFar')); }
      else if ('lohgw'.includes(I.ground(this.isle, i)) && !this.live.has(i)) this.say(cfg.eats.includes(I.ground(this.isle, i)) ? I.W('notEdge') : I.W('wrongGround', { name: cfg.name, food: cfg.food }));
      else { this.choose(undefined); this.walkTo(i); }
      return;
    }
    this.walkTo(i);
  }

  private walkTo(i: number) {
    if (I.isSpring(i)) {
      // Tapping a spring you can reach goes straight to opening it
      if (I.jobsAt(this.isle, i).includes('spring')) { this.toast.setVisible(false); if (this.isle.effort) this.lookAtWork(i); else this.say(I.W('tired')); }
      else this.say(I.W(this.isle.springs?.includes(i) ? 'springOpen' : 'springFar'));
      return;
    }
    const place = this.places.find((p) => p.squares.includes(i));
    if (place && this.near() === place && !this.moving) { this.use(place); return; }
    const ends = place ? place.squares.flatMap(I.beside).filter((q) => this.free(q)) : this.free(i) ? [i] : [];
    if (!ends.length) return; // trees, logs, rocks, and sea can't be walked to
    const route = this.route(ends);
    if (!route) { this.say(I.W('far')); return; }
    this.path = route;
    this.goal = place;
  }

  /** The shortest walk to any of these squares. */
  private route(ends: number[]): number[] | undefined {
    const start = I.at(this.px, this.py);
    const from = new Map([[start, -1]]);
    const queue = [start];
    for (let q = queue.shift(); q !== undefined; q = queue.shift()) {
      if (ends.includes(q)) {
        const out: number[] = [];
        for (let k = q; k !== start; k = from.get(k)!) out.unshift(k);
        return out;
      }
      for (const n of I.beside(q)) if (!from.has(n) && this.free(n)) { from.set(n, q); queue.push(n); }
    }
    return undefined;
  }

  /** The camp, boat, or knot right beside you, the one you're facing first. */
  private near(): Place | undefined {
    const [dx, dy] = DIRS[this.facing];
    const ahead = I.at(this.px + dx, this.py + dy);
    const sides = I.beside(I.at(this.px, this.py));
    return this.places.find((p) => p.squares.includes(ahead) && sides.includes(ahead)) ?? this.places.find((p) => p.squares.some((q) => sides.includes(q)));
  }

  private use(p: Place) {
    if (p.id === 'camp') this.openCamp();
    else if (p.id === 'boat') this.openBoat();
    else {
      const k = I.KNOTS.find((q) => q.id === p.id)!;
      if (this.isle.woken.includes(k.id)) this.note(k.title, k.page);
      else this.say(k.trip > (this.isle.trip ?? 1) ? I.W('knotFar') : I.W('knotAsleep', { sides: k.sides, n: I.touching(this.isle, k) }));
    }
  }

  // ---------- The camp and the boat ----------

  private openCamp() {
    if (!this.isle.seen.includes('camp')) { this.isle.seen.push('camp'); saveGame(this.s); }
    // One page at a time, in the order they were found
    const found = this.isle.woken.map((id) => I.KNOTS.find((k) => k.id === id)!), pages = [I.W('camp'), ...found.map((k) => k.page)];
    const total = I.KNOTS.filter((k) => k.trip <= (this.isle.trip ?? 1)).length + 1;
    const turn = (n: number) => {
      if (n >= pages.length) return;
      this.afterNote(n ? I.W(found[n - 1].mine ? 'campTitleMine' : 'campTitleN', { n: n + 1 }) : I.W('campTitle'), `${pages[n]}\n\n${I.W('campAgain', { n: pages.length, total })}`, () => turn(n + 1), 16);
    };
    turn(0);
  }

  private openBoat() {
    this.overlay?.destroy();
    const pay = I.payWaiting(this.isle), load = I.supplies(this.s), kinds = I.onOffer(this.s);
    const missing = I.kinds(this.isle).filter((id) => !kinds.includes(id)).map((id) => I.W(`feeder_${id}`));
    const more = missing.length < 3 ? missing.join(' or ') : `${missing.slice(0, -1).join(', ')}, or ${missing[missing.length - 1]}`;
    const body = [
      pay ? I.W('boat', { pay }) : I.W('boatNone'),
      ...(I.packed(this.isle) ? [I.W('boatFind', { list: I.packed(this.isle) })] : []),
      I.W(!kinds.length ? 'supplyNone' : kinds.length === 1 ? 'supplyOne' : 'supply', {
        when: I.boatIn(this.isle) === 1 ? 'tomorrow morning' : `in ${I.boatIn(this.isle)} mornings`,
        n: I.ISLE.supplyBoat.load, packs: I.ISLE.supplyBoat.packsToOffer, name: kinds.length ? I.STARTERS[kinds[0]].name.toLowerCase() : '', more,
      }),
    ].join('\n\n');
    const c = this.add.container(0, 0).setDepth(20);
    c.add(this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive());
    c.add(framePanel(this, 180, 66, 600, 408));
    c.add(this.add.text(480, 84, I.W('boatTitle'), { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0));
    c.add(this.add.text(210, 130, body, { fontFamily: SANS, fontSize: '17px', color: hex(C.tan), wordWrap: { width: 540 }, lineSpacing: 3 }));
    // The load: the same size whatever your farm, in the mix you ask for
    if (kinds.length > 1) {
      c.add(this.add.text(214, 328, I.W('boatRequest'), { fontFamily: SANS, fontSize: '17px', color: hex(C.cream) }).setOrigin(0, 1));
      const bw = (532 - (kinds.length - 1) * 12) / kinds.length;
      kinds.forEach((id, k) => c.add(new Button(this, 214 + k * (bw + 12), 332, bw, 50, `${I.STARTERS[id].short} x${load[id] ?? 0}`, () => {
        I.askForMore(this.s, id);
        saveGame(this.s);
        this.openBoat();
      }, C.plain, C.plainEdge).setIconArt(artFor(id)!, undefined, 0.75)));
    }
    c.add(new Button(this, 214, 400, 256, 54, I.W('sail'), () => {
      const line = I.sailHome(this.s);
      saveGame(this.s);
      this.scene.start('Map', { state: this.s, at: 'dock', say: line });
    }));
    c.add(new Button(this, 490, 400, 256, 54, I.W('stay'), () => { c.destroy(); this.overlay = undefined; }, C.plain, C.plainEdge));
    pin(c);
    this.overlay = c;
  }
}
