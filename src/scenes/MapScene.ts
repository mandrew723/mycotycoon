import Phaser from 'phaser';
import * as G from '../game/growLogic';
import * as E from '../game/economy';
import { ClockTicker } from '../game/clockTicker';
import * as F from '../game/forage';
import * as O from '../game/orders';
import * as Wx from '../game/weather';
import { saveGame } from '../game/save';
import type { GameState } from '../game/types';
import mapData from '../data/map.json';
import { Button } from '../ui/Button';
import { StatusBar } from '../ui/StatusBar';
import { popupOpen, showPopup } from './PopupScene';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { ART_SCALE, crisp, framePanel, loadSharedArt } from '../ui/pixel';

// The walkable top-down map: the cabin clearing, a forest path, and the town of Port Bellows.
// The layout lives in src/data/map.json (rows of letters), the art in public/assets/pixel/map-*.png.

interface MapObject {
  id: string;
  sprite: string;
  x: number;
  y: number;
  w: number;
  h: number;
  door?: number[];
  action?: 'cabin' | 'market' | 'store' | 'jobs' | 'travel' | 'expert' | 'shed';
  label: string;
}
interface MapData {
  tileSize: number;
  stepMs: number;
  townFromX: number;
  start: Record<string, number[]>;
  places: Record<string, { name: string; tile: number[] }>;
  rows: string[];
  objects: MapObject[];
}

const MAP = mapData as unknown as MapData;
const PX = ART_SCALE;
const TS = MAP.tileSize * PX; // one tile on screen (24 px art, drawn 2x = 48 px)
const COLS = MAP.rows[0].length;
const ROWS = MAP.rows.length;
/** Which picture in map-tiles.png each map letter uses. */
const TILE_FRAME: Record<string, number> = {
  '.': 0, ',': 1, '*': 2, '=': 3, T: 4, '~': 5, s: 7, b: 8, d: 8, f: 9, o: 10, c: 11, u: 12, m: 13, '#': 0,
};
const WALKABLE = new Set(['.', ',', '*', '=', 'c', 'b', 'd', 's']);
const SPRITES = ['map-cabin', 'map-store', 'map-market', 'map-house', 'map-house-blue', 'map-board', 'map-sign'];
type Dir = 'down' | 'left' | 'right' | 'up';
const DIRS: Record<Dir, [number, number]> = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] };
const DIR_ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };

export class MapScene extends Phaser.Scene {
  private s!: GameState;
  private at = 'cabin';

  private player!: Phaser.GameObjects.Sprite;
  private tx = 0;
  private ty = 0;
  private facing: Dir = 'down';
  private moving = false;
  private stepCount = 0;
  private bumped?: Dir; // the key that last walked into a door, so holding it doesn't reopen the menu
  private path: [number, number][] = [];
  private pathGoal?: MapObject;
  private blocked: boolean[][] = [];
  private objectAt: (MapObject | undefined)[][] = [];

  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private dayText!: Phaser.GameObjects.Text;
  private status!: StatusBar;
  private alertChip!: Phaser.GameObjects.Text;
  private knownAlerts = new Set<string>();
  private placeText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private night!: Phaser.GameObjects.Rectangle;
  private fog: Phaser.GameObjects.Ellipse[] = [];
  private rain?: Phaser.GameObjects.Graphics;
  private drops: { x: number; y: number }[] = [];
  private marker!: Phaser.GameObjects.Graphics;
  private sparkles = new Map<string, Phaser.GameObjects.Container>();
  private overlay?: Phaser.GameObjects.Container;
  private clock = new ClockTicker();
  private lastShownClock = '';

  constructor() {
    super('Map');
  }

  init(data: { state: GameState; at?: string }) {
    this.s = data.state;
    this.at = data.at ?? 'cabin';
  }

  preload() {
    loadSharedArt(this);
    this.load.spritesheet('map-tiles', 'assets/pixel/map-tiles.png', { frameWidth: MAP.tileSize, frameHeight: MAP.tileSize });
    this.load.spritesheet('map-player', 'assets/pixel/map-player.png', { frameWidth: 24, frameHeight: 32 });
    for (const key of SPRITES) this.load.image(key, `assets/pixel/${key}.png`);
  }

  create() {
    crisp(this, ['map-tiles', 'map-player', 'ui-kit', 'ui-icons', ...SPRITES]);
    this.overlay = undefined;
    this.path = [];
    this.moving = false;
    this.clock.reset();
    this.fog = [];

    // Ground: one picture per tile. Water alternates two pictures so it doesn't look tiled.
    this.blocked = [];
    this.objectAt = [];
    const frames: number[][] = [];
    for (let y = 0; y < ROWS; y++) {
      this.blocked.push([]);
      this.objectAt.push([]);
      frames.push([]);
      for (let x = 0; x < COLS; x++) {
        const ch = MAP.rows[y][x] ?? '.';
        let frame = TILE_FRAME[ch] ?? 0;
        if (ch === '~' && (x * 7 + y * 3) % 5 === 0) frame = 6;
        frames[y].push(frame);
        this.blocked[y].push(!WALKABLE.has(ch));
        this.objectAt[y].push(undefined);
      }
    }
    const map = this.make.tilemap({ data: frames, tileWidth: MAP.tileSize, tileHeight: MAP.tileSize });
    const tileset = map.addTilesetImage('map-tiles')!;
    // Grass under everything first: trees, rocks, bushes, logs and fences are drawn with see-through edges.
    const grass = this.make.tilemap({ data: frames.map((r) => r.map(() => 0)), tileWidth: MAP.tileSize, tileHeight: MAP.tileSize });
    grass.createLayer(0, grass.addTilesetImage('map-tiles')!, 0, 0)!.setScale(PX);
    map.createLayer(0, tileset, 0, 0)!.setScale(PX);

    // Buildings and signs
    for (const o of MAP.objects) {
      const img = this.add.image(o.x * TS, o.y * TS, o.sprite).setOrigin(0).setScale(PX);
      // The old shed: a cottage picture tinted grey-brown until ChatGPT draws map-shed.png; it brightens once fixed up
      if (o.action === 'shed') img.setTint(this.s.owned.includes('shed_roof') ? 0xd8c8b0 : 0x8a7d70);
      for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) {
        this.blocked[y][x] = true;
        this.objectAt[y][x] = o;
      }
      if (o.action && o.action !== 'travel' && o.action !== 'jobs') {
        this.add.text(o.x * TS + (o.w * TS) / 2, o.y * TS - 4, o.label, {
          fontFamily: SANS, fontSize: '15px', color: hex(C.cream), backgroundColor: '#22302bcc', padding: { x: 5, y: 2 },
        }).setOrigin(0.5, 1).setDepth(3);
      }
    }

    // Tap target marker
    this.marker = this.add.graphics().setDepth(4);

    // Forage spots: fresh ones each morning, shown as twinkling sparkles in the woods
    F.refreshSpots(this.s, this.forageTiles());
    this.sparkles = new Map();
    for (const [x, y] of F.forageState(this.s).spots) this.addSparkle(x, y);

    // The player
    const start = MAP.start[this.at] ?? MAP.start.cabin;
    [this.tx, this.ty] = start;
    this.facing = 'down';
    // The player is 24x32: feet on the tile, head poking up into the tile above
    this.player = this.add.sprite(0, 0, 'map-player', 0).setScale(PX).setOrigin(0.5, 1).setDepth(5);
    this.placePlayer();

    // Camera follows the player, inside the map edges
    const cam = this.cameras.main;
    cam.setBounds(0, 0, COLS * TS, ROWS * TS);
    cam.startFollow(this.player, true, 0.2, 0.2);
    cam.setRoundPixels(true);

    // Drifting sea fog (day look A), and a plum evening tint that deepens after 6 PM (night look B)
    // Today's weather sets how much fog drifts by, and whether it rains
    const wx = Wx.today(this.s);
    const fogCount = wx.type === 'foggy' ? 10 : wx.type === 'sunny' ? 2 : 5;
    const fogAlpha = wx.type === 'foggy' ? 0.2 : 0.13;
    for (let i = 0; i < fogCount; i++) {
      const f = this.add.ellipse(Phaser.Math.Between(0, 960), Phaser.Math.Between(60, 520), Phaser.Math.Between(260, 420), Phaser.Math.Between(60, 110), C.fog, fogAlpha)
        .setScrollFactor(0).setDepth(6);
      this.fog.push(f);
    }
    this.rain = undefined;
    this.drops = [];
    if (wx.type === 'rainy') {
      this.rain = this.add.graphics().setScrollFactor(0).setDepth(6);
      for (let i = 0; i < 90; i++) this.drops.push({ x: Math.random() * 960, y: Math.random() * 540 });
    }
    this.night = this.add.rectangle(0, 0, 960, 540, 0x291b20, 1).setOrigin(0).setScrollFactor(0).setDepth(7).setAlpha(0);

    this.buildHud();

    // Controls: arrow keys / WASD on PC, tap or click where you want to go (phone and mouse)
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-SPACE', () => this.interactAhead());
    kb.on('keydown-ENTER', () => this.interactAhead());
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.overlay || popupOpen(this) || over.length > 0 || p.y < 50) return;
      this.tapAt(p.worldX, p.worldY);
    });

    this.refreshHud();
    this.checkTown();
  }

  // ---------- HUD ----------

  private buildHud() {
    framePanel(this, -8, -8, 976, 62).setScrollFactor(0).setDepth(8);
    const fixed = (t: Phaser.GameObjects.Text) => t.setScrollFactor(0).setDepth(9);
    this.dayText = fixed(this.add.text(20, 14, '', { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) }));
    this.placeText = fixed(this.add.text(400, 18, '', { fontFamily: SERIF, fontSize: '18px', color: hex(C.tan) }).setOrigin(0.5, 0));
    this.status = new StatusBar(this, this.s);
    // A warning chip that shows whenever a kit back home needs you; tap it for details
    this.alertChip = fixed(this.add.text(16, 58, '', {
      fontFamily: SANS, fontSize: '17px', color: hex(C.cream), backgroundColor: hex(C.danger), padding: { x: 10, y: 6 },
    })).setInteractive({ useHandCursor: true }).setVisible(false);
    this.alertChip.on('pointerup', () => this.showAlerts());
    this.knownAlerts = new Set(G.attentionList(this.s).map((a) => `${a.slot}:${a.key}`));
    fixed(this.add.text(480, 530, 'Tap where you want to walk  ·  arrow keys or WASD on a keyboard', {
      fontFamily: SANS, fontSize: '14px', color: hex(C.cream), backgroundColor: '#22302bb0', padding: { x: 8, y: 3 },
    }).setOrigin(0.5, 1));
    this.toast = fixed(this.add.text(480, 104, '', {
      fontFamily: SANS, fontSize: '17px', color: hex(C.cream), backgroundColor: '#22302bee', padding: { x: 12, y: 8 },
      wordWrap: { width: 760 }, align: 'center',
    }).setOrigin(0.5, 0).setVisible(false));
  }

  private refreshHud() {
    this.lastShownClock = G.clockText(this.s.minutes);
    this.dayText.setText(`${O.weekdayShort(this.s.day)}, day ${this.s.day}  ·  ${this.lastShownClock}`);
    this.placeText.setText(this.inTown() ? 'Port Bellows' : 'The woods by your cabin');
    this.status.refresh();
    this.refreshAlerts();
    // Evening tint: none until 6 PM, deepest from 9 PM
    const m = this.s.minutes;
    this.night.setAlpha(Phaser.Math.Clamp((m - 18 * 60) / 180, 0, 1) * 0.45);
  }

  /** Shows the warning chip, and pops a notice when something new needs attention. */
  private refreshAlerts() {
    const list = G.attentionList(this.s);
    const urgent = list.some((a) => a.key === 'spot' || a.key === 'dry' || a.key === 'stuffy');
    const label = list.length === 1 ? list[0].short : `${list.length} things need you at home`;
    this.alertChip.setVisible(list.length > 0)
      .setText(`${urgent ? '\u26A0' : '\u2605'} ${label}  (tap)`)
      .setBackgroundColor(hex(urgent ? C.danger : C.button));
    const keys = new Set(list.map((a) => `${a.slot}:${a.key}`));
    const fresh = list.filter((a) => !this.knownAlerts.has(`${a.slot}:${a.key}`));
    this.knownAlerts = keys;
    if (fresh.length) this.say(fresh.map((a) => a.text).join(' '));
  }

  private showAlerts() {
    const list = G.attentionList(this.s);
    if (!list.length) return;
    const home = this.s.visited.includes('town') ? 'Walk back to the cabin, or use a signpost to fast travel home.' : 'Walk back to the cabin to take care of it.';
    showPopup(this, 'Your mushrooms need you', list.map((a) => '\u2022 ' + a.text).join('\n') + '\n\n' + home);
  }

  private say(text: string) {
    this.toast.setText(text).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 3800, duration: 600, onComplete: () => this.toast.setVisible(false) });
  }

  // ---------- Every frame ----------

  update(_time: number, delta: number) {
    if (this.rain) {
      const g = this.rain.clear().lineStyle(2, 0xc9dadd, 0.45);
      const windy = Wx.today(this.s).wind === 'windy' ? 6 : 2;
      for (const d of this.drops) {
        d.y += delta * 0.7;
        d.x += delta * 0.01 * windy;
        if (d.y > 540) { d.y = -10; d.x = Math.random() * 960; }
        if (d.x > 960) d.x -= 960;
        g.lineBetween(d.x, d.y, d.x + windy, d.y + 12);
      }
    }
    for (const f of this.fog) {
      f.x += delta * 0.012;
      if (f.x - f.width / 2 > 960) f.x = -f.width / 2;
    }
    if (this.overlay || popupOpen(this)) return; // the clock pauses while a shop or menu is open
    const t = this.clock.tick(this.s, delta);
    if (t.bedtime) {
      this.goToBed('Midnight. You trudge home in the dark and fall into bed.');
      return;
    }
    if (t.hourChanged) {
      saveGame(this.s);
      this.refreshAlerts();
    }
    if (t.moved && G.clockText(this.s.minutes) !== this.lastShownClock) this.refreshHud();
    if (!this.moving) this.nextStep();
  }

  private heldDir(): Dir | undefined {
    const d = this.readKeys();
    if (!d) this.bumped = undefined;
    return d;
  }

  private readKeys(): Dir | undefined {
    const k = this.keys;
    if (k.UP.isDown || k.W.isDown) return 'up';
    if (k.DOWN.isDown || k.S.isDown) return 'down';
    if (k.LEFT.isDown || k.A.isDown) return 'left';
    if (k.RIGHT.isDown || k.D.isDown) return 'right';
    return undefined;
  }

  /** Decide the next tile to walk to: keyboard first, then the tapped path. */
  private nextStep() {
    const dir = this.heldDir();
    if (dir) {
      this.path = [];
      this.pathGoal = undefined;
      this.marker.clear();
      const [dx, dy] = DIRS[dir];
      const nx = this.tx + dx, ny = this.ty + dy;
      if (this.isFree(nx, ny)) this.stepTo(nx, ny, dir);
      else if (this.facing !== dir) {
        this.facing = dir;
        this.player.setFrame(DIR_ROW[dir] * 3);
      } else {
        // Walking into a building or sign uses it, like knocking on the door (once per key press)
        const o = this.objectAt[ny]?.[nx];
        if (o?.action && this.bumped !== dir) {
          this.bumped = dir;
          this.use(o);
        }
      }
      return;
    }
    const next = this.path.shift();
    if (next) {
      const [nx, ny] = next;
      const d: Dir = nx > this.tx ? 'right' : nx < this.tx ? 'left' : ny > this.ty ? 'down' : 'up';
      if (this.isFree(nx, ny)) this.stepTo(nx, ny, d);
      else this.path = [];
      return;
    }
    if (this.pathGoal) {
      const o = this.pathGoal;
      this.pathGoal = undefined;
      this.marker.clear();
      this.face(o);
      this.use(o);
    } else this.marker.clear();
  }

  private isFree(x: number, y: number) {
    return x >= 0 && y >= 0 && x < COLS && y < ROWS && !this.blocked[y][x];
  }

  private placePlayer() {
    this.player.setPosition(this.tx * TS + TS / 2, this.ty * TS + TS - 2);
    this.player.setFrame(DIR_ROW[this.facing] * 3);
  }

  private stepTo(nx: number, ny: number, dir: Dir) {
    this.moving = true;
    this.facing = dir;
    this.stepCount++;
    this.player.setFrame(DIR_ROW[dir] * 3 + (this.stepCount % 2) + 1);
    this.tweens.add({
      targets: this.player,
      x: nx * TS + TS / 2,
      y: ny * TS + TS - 2,
      duration: MAP.stepMs,
      onComplete: () => {
        this.tx = nx;
        this.ty = ny;
        this.moving = false;
        if (!this.heldDir() && this.path.length === 0) this.player.setFrame(DIR_ROW[dir] * 3);
        this.checkTown();
        if (this.tryPick()) return;
        this.nextStep();
      },
    });
  }

  private face(o: MapObject) {
    const cx = Phaser.Math.Clamp(this.tx, o.x, o.x + o.w - 1);
    const cy = Phaser.Math.Clamp(this.ty, o.y, o.y + o.h - 1);
    this.facing = cy < this.ty ? 'up' : cy > this.ty ? 'down' : cx < this.tx ? 'left' : 'right';
    this.player.setFrame(DIR_ROW[this.facing] * 3);
  }

  /** Space or Enter: use whatever is in front of you. */
  private interactAhead() {
    if (this.overlay || this.moving) return;
    const [dx, dy] = DIRS[this.facing];
    const o = this.objectAt[this.ty + dy]?.[this.tx + dx];
    if (o?.action) this.use(o);
  }

  // ---------- Tap to walk ----------

  private tapAt(wx: number, wy: number) {
    const x = Math.floor(wx / TS), y = Math.floor(wy / TS);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
    const o = this.objectAt[y][x];
    let goal: [number, number] | undefined;
    let useIt: MapObject | undefined;
    if (o) {
      if (!o.action || !o.door) {
        this.say(o.label === 'A cottage' ? 'A neighbour\'s cottage. Nobody seems to be home.' : o.label);
        return;
      }
      goal = [o.door[0], o.door[1]];
      useIt = o;
    } else if (this.isFree(x, y)) goal = [x, y];
    else return; // trees, water and rocks can't be walked to
    const route = this.findPath(goal);
    if (!route) {
      this.say('You can\'t get there from here.');
      return;
    }
    this.path = route;
    this.pathGoal = useIt;
    this.marker.clear().lineStyle(3, C.cream, 0.9).strokeRect(goal[0] * TS + 6, goal[1] * TS + 6, TS - 12, TS - 12);
    if (route.length === 0 && useIt && !this.moving) {
      this.pathGoal = undefined;
      this.face(useIt);
      this.use(useIt);
      this.marker.clear();
    }
  }

  /** Shortest walk to a tile (breadth-first search over the grid). */
  private findPath(goal: [number, number]): [number, number][] | undefined {
    const key = (x: number, y: number) => y * COLS + x;
    const from = new Map<number, number>();
    const start = key(this.tx, this.ty);
    from.set(start, -1);
    const queue = [[this.tx, this.ty]];
    while (queue.length) {
      const [x, y] = queue.shift()!;
      if (x === goal[0] && y === goal[1]) {
        const out: [number, number][] = [];
        let k = key(x, y);
        while (k !== start) {
          out.unshift([k % COLS, Math.floor(k / COLS)]);
          k = from.get(k)!;
        }
        return out;
      }
      for (const [dx, dy] of Object.values(DIRS)) {
        const nx = x + dx, ny = y + dy;
        if (!this.isFree(nx, ny) || from.has(key(nx, ny))) continue;
        from.set(key(nx, ny), key(x, y));
        queue.push([nx, ny]);
      }
    }
    return undefined;
  }

  // ---------- Places ----------

  private inTown() {
    return this.tx >= MAP.townFromX;
  }

  /** The first time you walk into Port Bellows, fast travel unlocks. */
  private checkTown() {
    const here = this.inTown() ? 'town' : 'cabin';
    this.placeText?.setText(this.inTown() ? 'Port Bellows' : 'The woods by your cabin');
    if (!this.s.visited.includes(here)) {
      this.s.visited.push(here);
      G.log(this.s, 'You walked into Port Bellows for the first time. Fast travel is now open at the signposts.');
      saveGame(this.s);
      this.say('Welcome to Port Bellows! The market, the general store and a job board are here.\nFast travel is now open at the signposts.');
    }
  }

  private use(o: MapObject) {
    if (this.overlay) return;
    switch (o.action) {
      case 'cabin':
        saveGame(this.s);
        this.scene.start('Grow', { state: this.s });
        return;
      case 'market':
        return this.openMarket();
      case 'store':
        return this.openStore();
      case 'jobs':
        return this.openJobs();
      case 'travel':
        return this.openTravel();
      case 'expert':
        return this.openExpert();
      case 'shed':
        return this.openShed();
    }
  }

  // ---------- Foraging ----------

  /** Woods tiles where mushrooms can pop up: walkable, off the path, and reachable from the cabin. */
  private forageTiles(): [number, number][] {
    const doors = new Set(MAP.objects.filter((o) => o.door).map((o) => `${o.door![0]},${o.door![1]}`));
    for (const t of Object.values(MAP.start)) doors.add(`${t[0]},${t[1]}`);
    const [sx, sy] = MAP.start.cabin;
    const seen = new Set([`${sx},${sy}`]);
    const queue: [number, number][] = [[sx, sy]];
    const out: [number, number][] = [];
    while (queue.length) {
      const [x, y] = queue.shift()!;
      const ch = MAP.rows[y][x];
      if (x < MAP.townFromX && ch !== '=' && ch !== 'b' && !doors.has(`${x},${y}`)) out.push([x, y]);
      for (const [dx, dy] of Object.values(DIRS)) {
        const nx = x + dx, ny = y + dy;
        if (!this.isFree(nx, ny) || seen.has(`${nx},${ny}`)) continue;
        seen.add(`${nx},${ny}`);
        queue.push([nx, ny]);
      }
    }
    return out;
  }

  private addSparkle(x: number, y: number) {
    const c = this.add.container(x * TS + TS / 2, y * TS + TS / 2).setDepth(4);
    const g = this.add.graphics();
    // A little four-point star and two smaller glints (placeholder until pixel art)
    g.fillStyle(0xfff3c4, 1).fillTriangle(0, -14, 4, 0, -4, 0).fillTriangle(0, 14, 4, 0, -4, 0)
      .fillTriangle(-14, 0, 0, 4, 0, -4).fillTriangle(14, 0, 0, 4, 0, -4);
    g.fillStyle(0xffffff, 1).fillCircle(0, 0, 3).fillCircle(10, -10, 2).fillCircle(-9, 9, 1.5);
    c.add(g);
    this.tweens.add({ targets: c, alpha: { from: 1, to: 0.35 }, scale: { from: 1, to: 0.75 }, duration: 700, yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 600) });
    this.sparkles.set(`${x},${y}`, c);
  }

  /** Standing on a forage spot picks it. Returns true if bedtime was reached. */
  private tryPick(): boolean {
    const r = F.pick(this.s, this.tx, this.ty);
    if (!r) return false;
    const key = `${this.tx},${this.ty}`;
    const c = this.sparkles.get(key);
    if (c) {
      this.tweens.killTweensOf(c);
      this.tweens.add({ targets: c, y: c.y - 30, alpha: 0, scale: 1.6, duration: 400, onComplete: () => c.destroy() });
      this.sparkles.delete(key);
    }
    saveGame(this.s);
    this.refreshHud();
    this.say(r.message);
    if (r.bedtime) {
      this.goToBed('Midnight. You stumble home from the woods and fall into bed.');
      return true;
    }
    return false;
  }

  private openExpert() {
    const f = F.FORAGE.expert;
    const waiting = F.forageState(this.s) && (this.s.finds?.length ?? 0);
    const { c, close, top } = this.modal(`${f.name}'s cottage`, `${f.name}, ${f.title}, identifies your wild finds for free.`, 500);
    const r = F.confirmFinds(this.s);
    saveGame(this.s);
    this.text(c, 180, top + 86, r.lines.join('\n'), waiting ? 15 : 17, C.tan, 600);
    this.button(c, 350, top + 430, 260, 52, r.bedtime ? 'Head home to bed' : `Thanks, ${f.name}`, () => {
      close();
      if (r.bedtime) this.goToBed(`Midnight. You walk home from ${f.name}'s and fall into bed.`);
    });
    this.refreshHud();
  }

  private goToBed(reason: string) {
    saveGame(this.s);
    this.scene.start('Grow', { state: this.s, sleepReason: reason });
  }

  // ---------- Menus ----------

  /** A centred panel that pauses the clock. Returns the container and a close function. */
  private modal(title: string, subtitle: string, h = 420) {
    // The menu is placed where the camera is looking, and the camera holds still while it's open.
    // (Tap areas inside a fixed-to-screen container don't line up once the camera has scrolled.)
    const cam = this.cameras.main;
    cam.stopFollow();
    const c = this.add.container(Math.round(cam.scrollX), Math.round(cam.scrollY)).setDepth(20);
    const top = (540 - h) / 2;
    const dim = this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    const box = framePanel(this, 150, top, 660, h);
    const t = this.add.text(480, top + 16, title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    const sub = this.add.text(480, top + 52, subtitle, { fontFamily: SANS, fontSize: '15px', color: hex(C.tan), align: 'center', wordWrap: { width: 600 } }).setOrigin(0.5, 0);
    c.add([dim, box, t, sub]);
    this.overlay = c;
    const close = () => {
      c.destroy();
      this.overlay = undefined;
      cam.startFollow(this.player, true, 0.2, 0.2);
      this.refreshHud();
    };
    return { c, close, top };
  }

  private button(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, label: string, onPress: () => void, color = C.plain, edge = C.plainEdge) {
    const b = new Button(this, x, y, w, h, label, onPress, color, edge);
    c.add(b);
    return b;
  }

  private text(c: Phaser.GameObjects.Container, x: number, y: number, s: string, size = 17, color = C.tan, width = 600) {
    const t = this.add.text(x, y, s, { fontFamily: SANS, fontSize: `${size}px`, color: hex(color), wordWrap: { width } });
    c.add(t);
    return t;
  }

  private openMarket() {
    const open = E.isOpen('market', this.s.minutes);
    // Marge may have a new order for you (after your first sale).
    const ask = open ? O.maybeOfferOrder(this.s) : undefined;
    if (ask) saveGame(this.s);
    const { c, close, top } = this.modal(G.ECON.market.name, open ? `Open today until ${G.clockText(G.ECON.market.closeHour * 60)}.` : `Closed right now. Open ${E.hoursText('market')}.`, 500);
    const basketLines = () => {
      const rows = E.basketSummary(this.s);
      return rows.length === 0
        ? 'Your basket is empty. Grow and harvest some mushrooms, then bring them here.'
        : rows.map((r) => `${r.name}, grade ${r.grade}:  ${r.grams} g  →  $${r.value}`).join('\n');
    };
    this.text(c, 190, top + 82, 'In your basket', 19, C.cream);
    const body = this.text(c, 190, top + 110, basketLines(), 16, C.tan);
    const prices = G.growableSpecies().map((id) => `${G.species(id).name.toLowerCase()} $${G.ECON.prices[id]?.perHundredGrams}`).join(', ');
    const note = this.text(c, 190, 0, `Grade A per 100 g: ${prices}. Grade B gets ${G.ECON.gradeMultiplier.B * 100}%, grade C ${G.ECON.gradeMultiplier.C * 100}%. Wild finds, once ${F.FORAGE.expert.name} has checked them, sell at their own prices.`, 14, C.dim);
    // The order from Marge, if there is one
    const orderBox = this.text(c, 190, 0, '', 15, C.cream);
    const result = this.text(c, 190, 0, '', 15, C.amber);
    const layout = () => {
      note.setY(body.y + body.height + 8);
      orderBox.setY(note.y + note.height + 12);
      result.setY(orderBox.y + orderBox.height + 8);
    };
    let deliver: Button | undefined;
    const refreshOrder = () => {
      const a = O.activeOrder(this.s);
      if (!a) {
        orderBox.setText(this.s.totalEarned > 0 ? '' : 'Marge, at the next stall, says she sometimes needs mushrooms for special occasions. Make your first sale and she might ask.');
      } else {
        const have = O.gramsReady(this.s, a.cfg);
        orderBox.setText(`📋 ${a.cfg.from}'s order: ${O.orderText(this.s, a.cfg, a.order.dueDay)}.\nYou have ${have} g that counts. Sell all keeps the order's share back.`);
      }
      deliver?.setEnabled(open && !!a && O.gramsReady(this.s, a.cfg) >= a.cfg.grams);
      layout();
    };
    if (ask) result.setText(ask);
    const total = E.sellableValue(this.s);
    const bottom = top + 500 - 76;
    const canSell = () => E.splitForOrder(this.s).sell.length > 0;
    const sell = this.button(c, 176, bottom, 236, 56, canSell() ? `Sell all for $${total}` : 'Nothing to sell', () => {
      result.setText(E.sellAll(this.s));
      saveGame(this.s);
      sell.setText('Sold!').setEnabled(false);
      body.setText(basketLines());
      refreshOrder();
      this.refreshHud();
    }, C.button, C.buttonEdge);
    sell.setEnabled(open && canSell());
    deliver = this.button(c, 420, bottom, 200, 56, 'Deliver order', () => {
      result.setText(O.deliverOrder(this.s));
      saveGame(this.s);
      body.setText(basketLines());
      sell.setText(canSell() ? `Sell all for $${E.sellableValue(this.s)}` : 'Nothing to sell').setEnabled(open && canSell());
      refreshOrder();
      this.refreshHud();
    }, C.activity, C.activityEdge);
    this.button(c, 628, bottom, 156, 56, 'Leave', close);
    refreshOrder();
  }

  private openStore(page = 0) {
    const open = E.isOpen('store', this.s.minutes);
    const { c, close, top } = this.modal(G.ECON.store.name, open ? `"Morning! What can I get you?"  ·  You have $${this.s.money}.` : `Closed right now. Open ${E.hoursText('store')}.`, 480);
    // Four items fit on a page; more pages appear as the shop grows.
    const perPage = 4;
    const stock = E.storeItems();
    const pages = Math.ceil(stock.length / perPage);
    page = Math.min(page, pages - 1);
    const result = this.text(c, 190, top + 372, '', 15, C.amber);
    const money = this.text(c, 770, top + 86, '', 17, C.cream).setOrigin(1, 0);
    const buttons: { item: (typeof stock)[number]; b: Button }[] = [];
    const refresh = () => {
      const n = G.kitsTotal(this.s);
      money.setText(`$${this.s.money}  ·  ${n} kit${n === 1 ? '' : 's'} at home`);
      for (const { item, b } of buttons) {
        const owned = E.alreadyOwned(this.s, item);
        const need = E.missingRequirement(this.s, item);
        b.setText(owned ? 'Owned' : need ? 'Locked' : `Buy $${item.price}`).setEnabled(open && !owned && !need && this.s.money >= item.price);
      }
    };
    stock.slice(page * perPage, page * perPage + perPage).forEach((item, i) => {
      const y = top + 120 + i * 62;
      const need = E.missingRequirement(this.s, item);
      this.text(c, 190, y, `${need ? '🔒 ' : ''}${item.name}  ·  $${item.price}`, 17, need ? C.dim : C.cream);
      this.text(c, 190, y + 23, need ? `Locked: needs the ${need.name.toLowerCase()} ($${need.price}) first. ${item.description}` : item.description, 14, need ? C.amber : C.tan, 410).setMaxLines(2);
      const b = this.button(c, 620, y, 150, 50, '', () => {
        result.setText(E.buy(this.s, item.id));
        saveGame(this.s);
        refresh();
        this.refreshHud();
      }, C.button, C.buttonEdge);
      buttons.push({ item, b });
    });
    if (pages > 1) {
      this.button(c, 190, top + 410, 150, 52, page + 1 < pages ? 'More ▶' : '◀ Back', () => {
        close();
        this.openStore((page + 1) % pages);
      });
      this.text(c, 350, top + 426, `Page ${page + 1} of ${pages}`, 15, C.dim);
    }
    this.button(c, pages > 1 ? 520 : 350, top + 410, 250, 52, 'Leave', close);
    refresh();
  }

  /** The old shed on your land: fix it up in stages, then go inside to grow. */
  private openShed(message?: string) {
    const s = this.s;
    const fixed = s.owned.includes('shed_roof');
    const { c, close, top } = this.modal('The old shed', fixed
      ? 'Your uncle\'s shed, fixed up and growing. What next?'
      : 'Your uncle\'s old shed. The roof sags and the door hangs off one hinge, but the bones are good. Fix it up in stages.', 500);
    const items = G.ECON.shop.filter((i) => i.soldAt === 'shed');
    const result = this.text(c, 190, top + 360, '', 15, C.amber);
    const buttons: { item: (typeof items)[number]; b: Button }[] = [];
    const refresh = () => {
      for (const { item, b } of buttons) {
        const owned = E.alreadyOwned(s, item);
        const need = E.missingRequirement(s, item);
        b.setText(owned ? 'Done' : need ? 'Later' : `Fix $${item.price}`).setEnabled(!owned && !need && s.money >= item.price);
      }
      inside.setEnabled(s.owned.includes('shed_roof'));
    };
    items.forEach((item, i) => {
      const y = top + 96 + i * 66;
      const need = E.missingRequirement(s, item);
      this.text(c, 190, y, `${E.alreadyOwned(s, item) ? '✓ ' : need ? '🔒 ' : ''}${item.name}  ·  $${item.price}`, 16, need ? C.dim : C.cream, 420);
      this.text(c, 190, y + 22, need ? `After: ${need.name.toLowerCase()}. ${item.description}` : item.description, 13, need ? C.dim : C.tan, 420).setMaxLines(2);
      const b = this.button(c, 630, y, 150, 50, '', () => {
        const msg = E.buy(s, item.id);
        saveGame(s);
        // Reopen so the next stage unlocks on screen
        close();
        this.openShed(msg);
      }, C.button, C.buttonEdge);
      buttons.push({ item, b });
    });
    result.setText(message ?? '');
    const inside = this.button(c, 190, top + 420, 300, 56, 'Go inside', () => {
      close();
      saveGame(s);
      s.room = 'shed';
      this.scene.start('Grow', { state: s });
    }, C.activity, C.activityEdge);
    this.button(c, 510, top + 420, 260, 56, 'Leave', close);
    refresh();
  }

  private openJobs() {
    const j = G.ECON.oddJobs;
    const { c, close, top } = this.modal('Job board', 'Notes pinned up by townsfolk who need a hand.', 360);
    this.text(c, 190, top + 96, `One job a day: ${j.hours} hours for $${j.payMin} to $${j.payMax}. A handy safety net when you're short on cash, but mushrooms pay much better, and they keep drying out while you work.`, 17, C.tan);
    const result = this.text(c, 190, top + 190, '', 16, C.amber);
    const left = E.oddJobsLeftToday(this.s) > 0;
    const ok = left && E.oddJobHoursOk(this.s);
    const take = this.button(c, 190, top + 280, 300, 56, !left ? 'No jobs left today' : ok ? `Take a job (${j.hours} h)` : 'Too late today', () => {
      const r = E.oddJob(this.s);
      saveGame(this.s);
      if (r.bedtime) {
        close();
        this.goToBed('Midnight. You finish the job and stumble home to bed.');
        return;
      }
      result.setText(r.message);
      take.setText('Come back tomorrow').setEnabled(false);
      this.refreshHud();
    }, C.activity, C.activityEdge);
    take.setEnabled(ok);
    this.button(c, 510, top + 280, 260, 56, 'Leave', close);
  }

  private openTravel() {
    const mins = G.ECON.fastTravelMinutes;
    const here = this.inTown() ? 'town' : 'cabin';
    const { c, close, top } = this.modal('Signpost', `Fast travel to places you've walked to before. Takes ${mins} minutes.`, 340);
    const places = Object.entries(MAP.places);
    let y = top + 100;
    for (const [id, p] of places) {
      if (id === here) continue;
      const known = this.s.visited.includes(id);
      const b = this.button(c, 250, y, 460, 56, known ? `Go to ${p.name}` : `${p.name} (walk there once first)`, () => {
        close();
        const bedtime = G.advanceClock(this.s, mins);
        if (bedtime) return this.goToBed('Midnight. You fall asleep the moment you get home.');
        [this.tx, this.ty] = p.tile;
        this.facing = 'down';
        this.path = [];
        this.placePlayer();
        this.cameras.main.centerOn(this.player.x, this.player.y);
        saveGame(this.s);
        this.refreshHud();
        this.checkTown();
      }, C.button, C.buttonEdge);
      b.setEnabled(known);
      y += 68;
    }
    this.button(c, 350, top + 260, 260, 56, 'Stay here', close);
  }
}
