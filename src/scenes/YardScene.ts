import Phaser from 'phaser';
import mapData from '../data/map.json';
import * as E from '../game/economy';
import * as G from '../game/growLogic';
import * as Yard from '../game/yard';
import { barnLevel } from '../game/truffles';
import { saveGame } from '../game/save';
import type { GameState, ShopItem } from '../game/types';
import { Button } from '../ui/Button';
import { BUILDING_ART, loadBuildings } from '../ui/buildingArt';
import { crisp, framePanel, loadSharedArt } from '../ui/pixel';
import { playSound, soundPlace } from '../ui/sound';
import { C, SANS, SERIF, hex } from '../ui/theme';

// Your land from above (Andrew, 30 Dec): put buildings down, move them, and buy more woods. Time stands still here.
// The rules are in src/game/yard.ts and the numbers and words in src/data/yard.json.

/** The part of the map on show: 21 squares across (to the river's edge) and 22 down, one art dot to one screen dot. */
const VIEW = { x0: 0, y0: 22, cols: 21, rows: 22 };
const T = 24;
const MX = 6, MY = 6;
const PANEL = { x: 520, w: 434 };
const TX = PANEL.x + 22, TW = PANEL.w - 44;
const FRAME: Record<string, number> = { '.': 0, ',': 1, '*': 2, '=': 3, T: 4, '~': 5, b: 8, o: 10, u: 12, m: 13 };
const PIG = 'pigbarn';
const MAP_OBJECTS = (mapData as unknown as { objects: Parameters<typeof Yard.mapObjects>[1] }).objects;

export class YardScene extends Phaser.Scene {
  s!: GameState;
  private place?: string; // the building in your hand, if any
  private spots: Yard.Spot[] = [];
  private at?: Yard.Spot;
  private picked?: { kind: 'building' | 'plot'; id: string };
  private message = '';
  private ground!: Phaser.GameObjects.Container;
  private marks!: Phaser.GameObjects.Container;
  private panel!: Phaser.GameObjects.Container;

  constructor() {
    super('Yard');
  }

  init(data: { state: GameState; place?: string }) {
    this.s = data.state;
    this.place = undefined;
    this.at = undefined;
    this.picked = undefined;
    this.message = '';
    this.startWith = data.place;
  }
  private startWith?: string;

  preload() {
    loadSharedArt(this);
    if (!this.textures.exists('map-tiles')) this.load.spritesheet('map-tiles', 'assets/pixel/map-tiles.png', { frameWidth: T, frameHeight: T });
    for (const k of ['map-cabin', 'map-shed', 'map-shed-fixed', 'map-homebarn', 'map-sign', 'map-board', 'map-lamp']) {
      if (!this.textures.exists(k)) this.load.image(k, `assets/pixel/${k}.png`);
    }
    loadBuildings(this);
  }

  create() {
    crisp(this, [...BUILDING_ART, 'map-tiles', 'map-cabin', 'map-shed', 'map-shed-fixed', 'map-homebarn', 'map-sign', 'map-board', 'map-lamp']);
    this.cameras.main.setBackgroundColor('#22302b');
    soundPlace('map', this.s);
    this.ground = this.add.container(MX, MY);
    this.marks = this.add.container(MX, MY);
    framePanel(this, PANEL.x - 8, 0, PANEL.w + 14, 540);
    this.panel = this.add.container(0, 0);
    this.add.zone(MX, MY, VIEW.cols * T, VIEW.rows * T).setOrigin(0).setInteractive({ useHandCursor: true })
      .on('pointerup', (p: Phaser.Input.Pointer) => this.tap((p.x - MX) / T + VIEW.x0, (p.y - MY) / T + VIEW.y0));
    this.input.keyboard?.on('keydown-ESC', () => (this.place ? this.drop() : this.leave()));
    for (const [key, dx, dy] of [['LEFT', -1, 0], ['RIGHT', 1, 0], ['UP', 0, -1], ['DOWN', 0, 1]] as const) this.input.keyboard?.on(`keydown-${key}`, () => this.nudge(dx, dy));
    if (this.startWith) this.pickUp(this.startWith);
    this.draw();
  }

  private leave(at = 'land', say?: string) {
    saveGame(this.s);
    this.scene.start('Map', { state: this.s, at, say });
  }

  // ---------- The land ----------

  private draw() {
    this.drawGround();
    this.drawMarks();
    this.drawPanel();
  }

  private drawGround() {
    this.ground.removeAll(true);
    const rows = Yard.groundRows(this.s);
    const put = (x: number, y: number, key: string, frame?: number) => {
      const img = this.add.image((x - VIEW.x0) * T, (y - VIEW.y0) * T, key, frame).setOrigin(0);
      this.ground.add(img);
      return img;
    };
    for (let y = VIEW.y0; y < VIEW.y0 + VIEW.rows; y++) for (let x = VIEW.x0; x < VIEW.x0 + VIEW.cols; x++) {
      const ch = rows[y][x];
      if (!'.~=b'.includes(ch)) put(x, y, 'map-tiles', 0);
      put(x, y, 'map-tiles', FRAME[ch] ?? 0);
    }
    for (const o of Yard.mapObjects(this.s, MAP_OBJECTS)) {
      if (o.x > Yard.LAND.x1 || o.y < Yard.LAND.y0) continue;
      const moving = this.place && o.id === (this.place === PIG ? 'home-barn' : this.place);
      const base = o.x + (o.artDx ?? 0);
      for (const w of o.wings ?? []) {
        const before = w.dx < (o.artDx ?? 0), shift = before ? 4 : -4;
        put(o.x + w.dx, o.y, w.sprite, w.frame).setFlipX(before).setAlpha(moving ? 0.35 : w.crew ? 0.5 : 1).x += shift;
        if (w.crew) put(o.x + w.dx, o.y, 'map-scaffold').x += shift;
      }
      put(base, o.y, o.sprite).setAlpha(moving ? 0.35 : 1);
      if (o.crew) for (let i = 0; i < (o.h > 2 ? o.w : 2); i++) put(base + i, o.y, o.h > 2 ? 'map-scaffold-tall' : 'map-scaffold');
    }
  }

  /** Everything laid over the ground: woods for sale, damp ground, the spots that fit, and the building in your hand. */
  private drawMarks() {
    this.marks.removeAll(true);
    const g = this.add.graphics();
    this.marks.add(g);
    const px = (x: number) => (x - VIEW.x0) * T, py = (y: number) => (y - VIEW.y0) * T;
    const price = Yard.nextPlotPrice(this.s);
    for (const p of Yard.YARD.plots) {
      const [x0, y0, x1, y1] = p.box, own = Yard.plotOwned(this.s, p.id), on = this.picked?.kind === 'plot' && this.picked.id === p.id;
      const w = (x1 - x0 + 1) * T, h = (y1 - y0 + 1) * T;
      if (!own) {
        g.fillStyle(0x14201b, on ? 0.2 : 0.5).fillRect(px(x0), py(y0), w, h);
        g.lineStyle(on ? 3 : 1, on ? C.gold : 0xb7c7bd, on ? 1 : 0.6).strokeRect(px(x0) + 1, py(y0) + 1, w - 2, h - 2);
        if (!this.place) this.marks.add(this.add.text(px(x0) + w / 2, py(y0) + h / 2, `$${price}`, {
          fontFamily: SERIF, fontSize: '20px', color: hex(C.cream), backgroundColor: '#22302bcc', padding: { x: 8, y: 3 },
        }).setOrigin(0.5));
      }
    }
    if (this.place) {
      // Damp ground: little blue dashes near the river
      g.fillStyle(0x8fc6e8, 0.75);
      for (let y = VIEW.y0; y < VIEW.y0 + VIEW.rows; y++) for (let x = Yard.YARD.damp.fromX; x < 20; x++) {
        const p = Yard.plotAt(x, y);
        if (p && Yard.plotOwned(this.s, p.id)) g.fillRect(px(x) + 5, py(y) + 8, 6, 2).fillRect(px(x) + 13, py(y) + 15, 6, 2);
      }
      const seen = new Set<string>();
      for (const spot of this.spots) {
        const { rect: r } = this.reading(spot);
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) seen.add(`${x},${y}`);
      }
      g.fillStyle(0xfff3c4, 0.28);
      for (const k of seen) { const [x, y] = k.split(',').map(Number); g.fillRect(px(x) + 1, py(y) + 1, T - 2, T - 2); }
      if (this.at) {
        const r = this.reading(this.at).rect;
        g.lineStyle(3, C.gold, 1).strokeRect(px(r.x) - 1, py(r.y) - 1, r.w * T + 2, r.h * T + 2);
        const look = Yard.shedArt(this.place);
        const art = (x: number, key: string, frame?: number) => { const i = this.add.image(px(x), py(r.y), key, frame).setOrigin(0); this.marks.add(i); return i; };
        if (this.place === PIG) art(r.x, 'map-homebarn');
        else {
          for (let i = 2; i < r.w; i++) art(r.x + i, look.wings, i - 2).x -= 4;
          art(r.x, look.main);
        }
      }
    } else if (this.picked?.kind === 'building') {
      const o = Yard.mapObjects(this.s, MAP_OBJECTS).find((k) => k.id === (this.picked!.id === PIG ? 'home-barn' : this.picked!.id));
      if (o) g.lineStyle(3, C.gold, 1).strokeRect(px(o.x) - 1, py(o.y) - 1, o.w * T + 2, o.h * T + 2);
    }
  }

  private readings = new Map<string, Yard.Reading>();
  private ways?: ReturnType<typeof Yard.checker>; // the land as it stands, kept while a building is in your hand
  private reading(p: Yard.Spot): Yard.Reading {
    const key = `${p.x},${p.y}`;
    if (!this.readings.has(key)) this.readings.set(key, Yard.read(this.s, this.place!, p, (this.ways ??= Yard.checker(this.s, this.place!))));
    return this.readings.get(key)!;
  }

  // ---------- Taps ----------

  private tap(fx: number, fy: number) {
    const x = Math.floor(fx), y = Math.floor(fy);
    if (this.place) {
      // The nearest spot that fits, measured from the middle of the building
      const far = (p: Yard.Spot) => { const r = this.reading(p).rect; return Math.hypot(r.x + r.w / 2 - fx, r.y + r.h / 2 - fy); };
      this.at = this.spots.reduce<Yard.Spot | undefined>((a, b) => (!a || far(b) < far(a) ? b : a), undefined);
      this.message = '';
      this.drawMarks();
      return this.drawPanel();
    }
    const o = Yard.mapObjects(this.s, MAP_OBJECTS).find((k) => x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h);
    const p = Yard.plotAt(x, y);
    this.message = '';
    this.picked = o && (o.action === 'shed' || o.id === 'home-barn') ? { kind: 'building', id: o.id === 'home-barn' ? PIG : o.id }
      : p && !Yard.plotOwned(this.s, p.id) ? { kind: 'plot', id: p.id } : undefined;
    this.drawMarks();
    this.drawPanel();
  }

  /** One step in a direction: the closest spot that fits that way. */
  private nudge(dx: number, dy: number) {
    const from = this.at;
    if (!this.place || !from) return;
    const ways = this.spots.filter((p) => (p.x - from.x) * dx + (p.y - from.y) * dy > 0);
    const cost = (p: Yard.Spot) => Math.abs(p.x - from.x) * (dx ? 1 : 3) + Math.abs(p.y - from.y) * (dy ? 1 : 3);
    if (!ways.length) return;
    this.at = ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    this.drawMarks();
    this.drawPanel();
  }

  /** Takes a building in hand, new or already standing, and offers a good spot to start with. */
  private pickUp(id: string) {
    this.place = id;
    this.readings.clear();
    this.ways = undefined;
    this.spots = Yard.spotsFor(this.s, id);
    if (this.standing(id)) {
      const k = id === PIG ? this.s.yard!.pigbarn! : Yard.shedOf(this.s, id)!;
      this.spots = this.spots.filter((p) => p.x !== k.x || p.y !== k.y);
    }
    this.at = Yard.suggest(this.s, id, this.spots);
    this.picked = undefined;
    this.message = '';
  }

  private drop() {
    if (this.startWith) return this.leave(this.startWith);
    this.place = undefined;
    this.at = undefined;
    this.draw();
  }

  private standing(id: string) {
    return id === PIG ? barnLevel(this.s) > 0 : !!Yard.shedOf(this.s, id);
  }

  // ---------- The panel ----------

  private text(x: number, y: number, words: string, size = 17, color = C.tan, w = TW, lines = 3) {
    const t = this.add.text(x, y, words, { fontFamily: SANS, fontSize: `${size}px`, color: hex(color), wordWrap: { width: w } }).fitLines(lines, 14);
    this.panel.add(t);
    return t;
  }

  private button(x: number, y: number, w: number, label: string, fn: () => void, enabled = true, color = C.button, edge = C.buttonEdge) {
    const b = new Button(this, x, y, w, 52, label, fn, color, edge).setEnabled(enabled);
    this.panel.add(b);
    return b;
  }

  private drawPanel() {
    this.panel.removeAll(true);
    const s = this.s;
    this.panel.add(this.add.text(TX, 16, Yard.W('title'), { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }));
    this.panel.add(this.add.text(TX + TW - 40, 21, `$${s.money}`, { fontFamily: SERIF, fontSize: '20px', color: hex(C.gold) }).setOrigin(1, 0));
    if (this.place) return this.drawPlacing(this.place);
    if (this.picked?.kind === 'plot') this.drawPlot(this.picked.id);
    else if (this.picked) this.drawBuilding(this.picked.id);
    else this.drawOffers();
    this.text(TX, 418, this.message, 16, C.amber, TW, 3);
    this.button(TX + TW - 170, 476, 170, 'Leave', () => this.leave(), true, C.plain, C.plainEdge);
  }

  /** Nothing picked: what the crew is doing, and what you can build next. */
  private drawOffers() {
    const s = this.s;
    let y = 58;
    y += this.text(TX, y, Yard.W('hello'), 17, C.tan, TW, 2).height + 14;
    for (const w of Yard.yard(s).work.slice(0, 2)) y += this.text(TX, y, Yard.workText(s, w), 16, C.amber, TW, 2).height + 8;
    const shed = Yard.nextShed(s);
    if (shed) {
      this.text(TX, y + 4, `${shed.name}. ${shed.description}`, 16, C.cream, TW, 2);
      this.button(TX, y + 50, TW, `Choose a spot · $${shed.price}`, () => this.begin(shed.id), s.money >= shed.price);
      y += 116;
    }
    if (Yard.pigBarnOffered(s)) {
      this.text(TX, y + 4, 'A pig barn, with two stalls and a feed bin.', 16, C.cream, TW, 2);
      this.button(TX, y + 34, TW, `Choose a spot · $${Yard.pigBarnPrice()}`, () => this.begin(PIG), s.money >= Yard.pigBarnPrice());
      y += 100;
    }
    const roof = E.shopItem('shed_roof')!, lock = E.missingRequirement(s, roof);
    if (!Yard.shedOf(s, 'shed')) {
      this.text(TX, y + 4, `Your uncle's old shed can be rebuilt on any spot you like.${lock ? ` First you need: ${E.needText(lock, roof, s)}.` : ''}`, 16, C.cream, TW, 3);
      if (!lock) this.button(TX, y + 54, TW, `Choose a spot · $${roof.price}`, () => this.begin('shed'), s.money >= roof.price);
    }
    else if (!shed && y < 300) this.text(TX, y + 4, this.nextShedNote(), 16, C.dim, TW, 2);
  }

  private nextShedNote(): string {
    const next = Yard.YARD.moreSheds.find((k) => !Yard.shedOf(this.s, k.id));
    if (!next) return '';
    const before = Yard.yard(this.s).sheds.at(-1);
    return before ? `Once ${Yard.shedNameIn(before.id)} has all five racks, you can put up another shed.` : '';
  }

  private begin(id: string) {
    this.pickUp(id);
    if (!this.at) {
      this.place = undefined;
      this.message = Yard.W('noSpot');
    }
    this.draw();
  }

  private drawPlot(id: string) {
    const s = this.s, p = Yard.YARD.plots.find((k) => k.id === id)!, price = Yard.nextPlotPrice(s)!;
    this.panel.add(this.add.text(TX, 62, p.name, { fontFamily: SERIF, fontSize: '22px', color: hex(C.cream) }));
    const squares = (p.box[2] - p.box[0] + 1) * (p.box[3] - p.box[1] + 1);
    this.text(TX, 98, `${p.about} ${squares} squares.`, 17, C.tan, TW, 3);
    this.text(TX, 176, 'The trees come down as soon as you buy. Each piece of land costs more than the last, whichever you choose first.', 16, C.dim, TW, 3);
    this.button(TX, 258, TW, `Buy this land · $${price}`, () => {
      this.message = Yard.buyPlot(s, id);
      if (Yard.plotOwned(s, id)) { this.picked = undefined; playSound('till'); }
      saveGame(s);
      this.draw();
    }, s.money >= price);
    if (s.money < price) this.text(TX, 322, `You need $${price - s.money} more.`, 16, C.amber);
  }

  private drawBuilding(id: string) {
    const s = this.s, pig = id === PIG, work = Yard.workOn(s, id);
    this.panel.add(this.add.text(TX, 62, pig ? 'Your pig barn' : Yard.shedName(id), { fontFamily: SERIF, fontSize: '22px', color: hex(C.cream) }));
    if (!pig && !Yard.shedOf(s, id)) {
      this.text(TX, 98, 'The roof sags, but the bones are good. It can be rebuilt on any spot you like.', 17, C.tan, TW, 3);
      const roof = E.shopItem('shed_roof')!;
      if (!E.missingRequirement(s, roof)) this.button(TX, 176, TW, `Choose a spot · $${roof.price}`, () => this.begin(id), s.money >= roof.price);
      return;
    }
    let y = 98;
    if (work) y += this.text(TX, y, Yard.workText(s, work), 17, C.amber, TW, 2).height + 10;
    if (!pig) {
      const n = Yard.racksDone(s, id), at = Yard.shedState(s, id);
      const next = this.nextRack(id);
      y += this.text(TX, y, `${n} of ${Yard.MAX_RACKS} racks.`, 17, C.cream).height + 6;
      y += this.text(TX, y, Yard.W(at.damp ? 'damp' : 'dry'), 16, C.tan, TW, 2).height + 6;
      y += this.text(TX, y, Yard.W(at.crowded ? 'crowded' : 'clear'), 16, at.crowded ? C.amber : C.tan, TW, 2).height + 6;
      if (!work) y += this.text(TX, y, n >= Yard.MAX_RACKS ? Yard.W('full') : (next && Yard.growLock(s, next)) ?? 'There\'s clear ground for the next rack. Buy it at the shed door.', 16, C.tan, TW, 2).height + 6;
    }
    const fee = Yard.moveFee(s, id);
    this.text(TX, 326, 'A move takes one night. The bags go with it.', 16, C.dim, TW, 2);
    this.button(TX, 356, TW, `Move it · $${fee}`, () => this.begin(id), !work && s.money >= fee);
  }

  private nextRack(id: string): ShopItem | undefined {
    return G.ECON.shop.find((i) => i.grows === id && i.soldAt === id && !E.alreadyOwned(this.s, i));
  }

  private drawPlacing(id: string) {
    const s = this.s, pig = id === PIG, moving = this.standing(id);
    const item = G.ECON.shop.find((i) => i.id === (id === 'shed' ? 'shed_roof' : id));
    const price = moving ? Yard.moveFee(s, id) : pig ? Yard.pigBarnPrice() : item!.price;
    this.panel.add(this.add.text(TX, 60, pig ? 'Your pig barn' : Yard.shedName(id), { fontFamily: SERIF, fontSize: '22px', color: hex(C.cream) }));
    this.text(TX, 92, Yard.W('placeHint'), 16, C.tan, TW, 2);
    const at = this.at;
    let y = 142;
    if (at) {
      const r = this.reading(at);
      const line = (words: string, good: boolean) => { y += this.text(TX, y, `${good ? '✔' : '!'} ${words}`, 16, good ? C.cream : C.amber, TW, 2).height + 8; };
      if (!pig) {
        line(Yard.W(r.damp ? 'damp' : 'dry'), !r.damp);
        const most = Yard.MAX_RACKS - (r.rect.w - 1);
        if (most > 0) line(r.room ? Yard.W('room', { n: r.room, s: r.room === 1 ? '' : 's' }) : Yard.W('noRoom'), r.room >= most);
      }
      line(r.crowded ? (pig ? 'Touches another building: mold is likelier in a shed next door.' : Yard.W('crowded')) : Yard.W('clear'), !r.crowded);
      if (id === 'shed' && !moving && at.x === 10 && at.y === 24) this.text(TX, y, Yard.W('oldSpot'), 16, C.dim, TW, 2);
    } else this.text(TX, y, Yard.W('noSpot'), 17, C.amber, TW, 3);
    // Fine steps, for thumbs that land one square off
    ([['◀', -1, 0], ['▶', 1, 0], ['Up', 0, -1], ['Down', 0, 1]] as const).forEach(([label, dx, dy], i) => this.button(TX + i * 99, 344, 91, label, () => this.nudge(dx, dy), !!at, C.plain, C.plainEdge));
    this.button(TX, 410, TW, `${Yard.W(moving ? 'moveHere' : 'here')} · $${price}`, () => this.confirm(id, item), !!at && s.money >= price);
    if (s.money < price) this.text(TX, 484, `You need $${price - s.money} more.`, 16, C.amber, 200);
    this.button(TX + TW - 170, 476, 170, 'Back', () => this.drop(), true, C.plain, C.plainEdge);
  }

  private confirm(id: string, item?: ShopItem) {
    const s = this.s, at = this.at!;
    const said = this.standing(id) ? Yard.moveBuilding(s, id, at) : id === PIG ? Yard.buildPigBarn(s, at) : E.buy(s, item!.id, 'store', at);
    playSound('till');
    // Step outside to see the scaffolding go up
    this.leave(this.standing(id) && id !== PIG ? id : 'land', said);
  }
}
