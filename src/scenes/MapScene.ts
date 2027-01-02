import Phaser from 'phaser';
import { installPanel } from '../ui/installPanel';
import * as G from '../game/growLogic';
import * as E from '../game/economy';
import { ClockTicker, clockLabel } from '../game/clockTicker';
import * as F from '../game/forage';
import * as O from '../game/orders';
import * as Wx from '../game/weather';
import * as T from '../game/towns';
import * as Rank from '../game/coopRank';
import { saveGame } from '../game/save';
import type { GameState, ShopItem } from '../game/types';
import mapData from '../data/map.json';
import marketBuy from '../data/marketBuy.json';
import * as V from '../game/stall';
import { Button } from '../ui/Button';
import { StatusBar } from '../ui/StatusBar';
import { timeTap } from './SpeedScene';
import { popupOpen, showPopup } from './PopupScene';
import { showGuide, TOUR_BUTTONS, overlaySpot, type TourSpot } from './GuideScene';
import * as Guide from '../game/guide';
import { TOUR_PLACE, tourOn, tourStep } from '../game/bagTour';
import * as Roads from '../game/roads';
import { playChore } from './MiniGameScene';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { ART_SCALE, ICON, crisp, framePanel, loadSharedArt } from '../ui/pixel';
import { allArt, artFor } from '../game/catalog';
import * as Can from '../game/cannery';
import * as Sig from '../game/signature';
import * as Staff from '../game/staff';
import * as Land from '../game/land';
import * as H from '../game/homemade';
import { showCards, showMycopedia } from './CardsScene';
import * as Tf from '../game/townsfolk';
import * as Lamps from '../game/lamps';
import * as Goals from '../game/goals';
import * as Oak from '../game/oak';
import * as Id from '../game/idpuzzle';
import * as Tr from '../game/truffles';
import * as Isle from '../game/island';
import * as Lab from '../game/lab';
import * as Harbour from '../game/harbour';
import { openHarbour, openTerrace } from './harbourUI';
import { meltText } from '../game/melt';
import * as Ui from './truffleUI';

type Find = NonNullable<GameState['finds']>[number];
/** Identify offers you've answered (Identify it yourself or Take to Wren), so they don't show again this visit. */
const dismissedOffers = new WeakSet<Find>();
import * as FG from '../game/fieldguide';
import * as Fa from '../game/fantastic';
import { checkPages, companyLabel } from '../game/ledger';
import { BUILDING_ART, loadBuildings } from '../ui/buildingArt';
import { Atmosphere, inWildArea, roughEdges, scatterTrees, threadLight } from '../ui/atmosphere';
import { listenForSales, playSound, soundPlace } from '../ui/sound';
import { showGoalNews } from '../ui/goalArt';
import * as Yard from '../game/yard';
import * as SG from '../game/storeGear';
import { LEVELS, townLevel, townProgress, type TownId } from '../game/townLevels';
import { drawTravelMap, loadTravelMap } from '../ui/travelMap';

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
  action?: 'cabin' | 'market' | 'store' | 'jobs' | 'travel' | 'expert' | 'shed' | 'roadsign' | 'saltmarket' | 'cafe' | 'loft' | 'coop' | 'riversign' | 'logyard' | 'cannery' | 'apothecary' | 'valleysign' | 'inspector' | 'grocer' | 'feedstore' | 'barn' | 'marge' | 'ridgesign' | 'lodge' | 'tradingpost' | 'mine' | 'homebarn' | 'pen' | 'farm' | 'wick' | 'boat' | 'lab' | 'harbour' | 'terrace' | 'lamp' | 'land';
  label: string;
  frame?: number; site?: boolean; flags?: boolean; // see YardObject in game/yard.ts
  wings?: Yard.Wing[]; // sections added to a building, by how many squares from its left edge
  artDx?: number; // how far right the main picture sits, when sections were added on its left
  crew?: boolean; // the whole building is still going up
  show?: 'homebarn' | 'penspot' | 'pen' | 'lab' | 'nolab' | 'harbour' | 'terrace' | 'lights' | 'dark' | 'lighthouse' | 'festival'; // only there once truffles say so (the lab takes over a cottage once you bring something home)
  over?: boolean; // hangs above the street, so you can walk under it
  glow?: [number, number, number]; // shines after dark: where in its picture, and how far (in art pixels)
  festivals?: number; // the festival flags: hung from this festival on, so each one looks bigger
  beam?: boolean; // a lighthouse's turning light
  grove?: Tr.GroveId; // which grove a pen belongs to
  note?: string; // what tapping a building with no door says
  prompt?: string; // the button that appears at its door, e.g. "Use the town sign"
}
interface MapData {
  tileSize: number;
  stepMs: number;
  woodsToX: number;
  forageBoxes: Record<string, { fromX: number; toX: number; fromY: number; toY: number; skip: string }>;
  areas: Area[];
  start: Record<string, number[]>;
  places: Record<string, { name: string; tile: number[] }>;
  miniMap: { legs: [string, string, number][] };
  rows: string[];
  objects: MapObject[];
}

/** A stretch of the map. With 'toX' it's a box (the headland, the river road), checked before the strips. */
interface Area { id: string; fromX: number; name: string; toX?: number; fromY?: number; toY?: number }

const BASE_MAP = mapData as unknown as MapData;
/** The map as it is in this game: your own buildings and cleared land are laid over the map file each time it opens. */
const MAP: MapData = { ...BASE_MAP };

function inBox(a: Area, x: number, y: number) {
  return a.toX !== undefined && x >= a.fromX && x <= a.toX && y >= (a.fromY ?? 0) && y <= (a.toY ?? Infinity);
}
const PX = ART_SCALE;
const TS = MAP.tileSize * PX; // one tile on screen (24 px art, drawn 2x = 48 px)
const COLS = MAP.rows[0].length;
const ROWS = MAP.rows.length;
/** Which picture in map-tiles.png each map letter uses. */
const TILE_FRAME: Record<string, number> = {
  '.': 0, ',': 1, '*': 2, '=': 3, T: 4, '~': 5, s: 7, b: 8, d: 8, f: 9, o: 10, c: 11, u: 12, m: 13, '#': 0, w: 14, g: 15,
  P: 16, x: 17, n: 18, r: 19, y: 20, // Cinder Ridge: snowy pine, burned ground, snow, a rock and a charred trunk on burned ground
};
const FOLK_GROUND = new Set(['.', ',', '*', '=', 'c', 'g']); // where townsfolk stroll: grass, paths and cobbles
const WALKABLE = new Set(['.', ',', '*', '=', 'c', 'b', 'd', 's', 'w', 'g', 'x', 'n']);
const TOWN_SIGNS = ['map-townsign-portbellows', 'map-townsign-saltmere', 'map-townsign-fernhollow', 'map-townsign-hollisbend', 'map-townsign-cinderridge'];
const SPRITES = ['map-cabin', 'map-lab', 'map-store', 'map-market', 'map-house', 'map-house-blue', 'map-board', 'map-sign', 'map-shed', 'map-shed-fixed', 'map-mill', 'map-logyard', 'map-logyard-fixed', 'map-cannery', 'map-cannery-fixed', 'map-apothecary', 'map-office', 'map-grocer', 'map-barn', 'map-elevator', 'map-farmhouse', 'map-oak', 'map-feedstore', 'map-lodge', 'map-tradingpost', 'map-mine', 'map-homebarn', 'map-pen', 'island-boat', 'map-terrace', 'map-lamp', 'map-lighthouse', 'map-lighthouse-lit', 'map-ferry', 'map-bunting', 'map-boat-old', 'map-fishingboat'];
const PORTRAITS = ['portrait-ida', 'portrait-wren', 'portrait-bea'];
/** The general store's tabs: which kinds of item go under each. */
/** Which town each selling place helps grow, so its sign on the map can show that town's level (Andrew, 21 Dec). */
const SELLS_IN: Record<string, TownId> = {
  market: 'port_bellows', apothecary: 'port_bellows', saltmarket: 'saltmere', cafe: 'saltmere',
  coop: 'fernhollow', grocer: 'hollisbend', lodge: 'cinderridge', terrace: 'saltmere',
};
/** The town a town sign stands in, from its picture's name (map-townsign-<town>). */
const signTown = (sprite: string): TownId | undefined =>
  sprite.startsWith('map-townsign-') ? (sprite.slice(13).replace('portbellows', 'port_bellows') as TownId) : undefined;

const STORE_TABS: { label: string; kinds: ShopItem['kind'][] }[] = [
  { label: 'Grow kits', kinds: ['kit'] },
  { label: 'Supplies', kinds: ['spawn', 'feed'] },
  { label: 'Guides', kinds: ['guide'] },
  { label: 'Gear', kinds: ['gear'] },
  { label: 'More space', kinds: ['slot'] },
];
/** A townsperson out for a stroll. Tiles are where they are heading (or standing). */
interface Folk { p: Tf.Person; sprite: Phaser.GameObjects.Sprite; f0: number; tx: number; ty: number; facing: Dir; wait: number; moving: boolean; steps: number }
type Dir = 'down' | 'left' | 'right' | 'up';
const DIRS: Record<Dir, [number, number]> = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] };
const DIR_ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };

export class MapScene extends Phaser.Scene {
  s!: GameState;
  private objectParts = new Map<string, Phaser.GameObjects.GameObject[]>(); // what each truffle-dependent object drew
  private builders: Phaser.GameObjects.Sprite[] = []; // the building crew at work
  private penPigs: Phaser.GameObjects.Sprite[] = [];
  private hunt?: { pig: Tr.Pig_; grove: Tr.GroveId; sprite: Phaser.GameObjects.Sprite; tile: [number, number]; chip: Phaser.GameObjects.Text; nose: Phaser.GameObjects.Text };
  private at = 'cabin';
  private arriving?: string; // a line to say as you arrive (home from the island)

  private player!: Phaser.GameObjects.Sprite;
  private tx = 0;
  private ty = 0;
  private facing: Dir = 'down';
  private moving = false;
  private stepCount = 0;
  private path: [number, number][] = [];
  private pathGoal?: MapObject;
  private blocked: boolean[][] = [];
  private roadBlocks: Partial<Record<Roads.RoadId, Phaser.GameObjects.GameObject[]>> = {};
  private roadTimer = 0;
  private guidedWalk = false; // a Take me there walk is under way
  private guideDoor?: [number, number]; // the door a Take me there walk led to (holds a town welcome until you've been in, or walk off)
  private guideDoorUsed = false;
  // Opening-hours badges on shops (Andrew, 20 Dec: make it clear when things are closed for the night)
  private hoursBadges: { o: MapObject; img: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text }[] = [];
  private objectAt: (MapObject | undefined)[][] = [];

  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private dayText!: Phaser.GameObjects.Text;
  private status!: StatusBar;
  private alertChip!: Phaser.GameObjects.Image;
  private knownAlerts = new Set<string>();
  private placeText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  /** The foraging note (and its picture), bottom left. */
  private toastPic: Phaser.GameObjects.GameObject[] = [];
  /** Identify offers show as a card first, then fold into a small chip (Andrew, 20 Dec). */
  private offerMode: 'card' | 'chip' = 'card';
  private offerChipCount = 0;
  private offerTimer?: Phaser.Time.TimerEvent;
  private hint!: Phaser.GameObjects.Text;
  private actBtn!: Phaser.GameObjects.Text;
  private catalogBtn!: Button;
  private lampArt = new Map<string, Phaser.GameObjects.Image>(); // Port Bellows' street lamps
  private boatImg?: Phaser.GameObjects.Image; // the old boat on the dock, repainted once it's mended
  private near?: MapObject; // the building or sign you're standing at, if any
  private nearF?: Folk; // the person you could talk to, if any
  private folk: Folk[] = [];
  private folkKey = '';
  private folkTiles = new Set<number>(); // tiles the townsfolk may stroll on: walkable, inside a town, never a door or signpost
  private pathFolk?: Folk;
  private air!: Atmosphere; // time-of-day light, fog, lit windows, and the glowing threads
  private glows: Phaser.GameObjects.Container[] = []; // lamps and the lighthouse, brighter as it gets dark
  private townSigns: Phaser.GameObjects.Image[] = []; // lit from 6 PM to 6 AM
  private levelTags: { town: TownId; base: string; text: Phaser.GameObjects.Text }[] = []; // town level on signs and selling places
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

  /** The square you were standing on when the game was last closed (Continue puts you back there). */
  private resumeAt?: [number, number];

  init(data: { state: GameState; at?: string; say?: string; tile?: [number, number] }) {
    this.resumeAt = data.tile;
    this.arriving = data.say;
    this.s = data.state;
    this.at = data.at ?? 'cabin';
  }

  preload() {
    loadSharedArt(this);
    loadTravelMap(this);
    this.load.spritesheet('map-tiles', 'assets/pixel/map-tiles.png', { frameWidth: MAP.tileSize, frameHeight: MAP.tileSize });
    this.load.spritesheet('map-player', 'assets/pixel/map-player.png', { frameWidth: 24, frameHeight: 32 });
    this.load.spritesheet('map-pig', 'assets/pixel/map-pig.png', { frameWidth: 24, frameHeight: 24 });
    this.load.spritesheet('map-folk', 'assets/pixel/map-folk.png', { frameWidth: 24, frameHeight: 32 });
    for (const key of SPRITES) this.load.image(key, `assets/pixel/${key}.png`);
    loadBuildings(this);
    // Cannery products, staff faces and portraits
    this.load.spritesheet('products', 'assets/pixel/products.png', { frameWidth: 48, frameHeight: 48 });
    this.load.image('product-oil', 'assets/pixel/product-oil.png');
    this.load.spritesheet('portraits-staff', 'assets/pixel/portraits-staff.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('ui-stall', 'assets/pixel/ui-stall.png', { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('portraits-stall', 'assets/pixel/portraits-stall.png', { frameWidth: 64, frameHeight: 64 });
    for (const key of PORTRAITS) this.load.image(key, `assets/pixel/${key}.png`);
    // Mushroom pictures for the market's sell list
    for (const key of allArt()) if (!this.textures.exists(key)) this.load.image(key, `assets/pixel/${key}.png`);
    // Art still on its way (art requests #62 to #64): flat stand-ins show until these files exist
    if (!this.textures.exists('map-hen')) this.load.image('map-hen', 'assets/pixel/map-hen.png');
    // Town signs (fast travel points): two frames each, normal then lit, 72x48, shown 2x
    for (const t of TOWN_SIGNS) if (!this.textures.exists(t)) this.load.spritesheet(t, `assets/pixel/${t}.png`, { frameWidth: 72, frameHeight: 48 });
    // Road blockers: two frames each, closed then open (48x48 each, shown 2x)
    for (const k of ['map-bridge-out', 'map-tollgate', 'map-farmgate', 'map-rockslide']) {
      if (!this.textures.exists(k)) this.load.spritesheet(k, `assets/pixel/${k}.png`, { frameWidth: 48, frameHeight: 48 });
    }
    // ID puzzle pictures: undersides, where it grew, flipped finds (48x48 frames), and the Flip it icon
    if (!this.textures.exists('id-undersides')) this.load.spritesheet('id-undersides', 'assets/pixel/id-undersides.png', { frameWidth: 48, frameHeight: 48 });
    if (!this.textures.exists('id-habitat')) this.load.spritesheet('id-habitat', 'assets/pixel/id-habitat.png', { frameWidth: 48, frameHeight: 48 });
    if (!this.textures.exists('id-flipside')) this.load.spritesheet('id-flipside', 'assets/pixel/id-flipside.png', { frameWidth: 48, frameHeight: 48 });
    // Sharper ID puzzle pictures (Andrew, 20 Dec): ChatGPT's big versions, cleaned up to 192x192 frames, drawn smooth (not pixel-snapped)
    for (const k of ['id-undersides', 'id-habitat', 'id-flipside']) if (!this.textures.exists(`${k}-hd`)) this.load.spritesheet(`${k}-hd`, `assets/hd/${k}.png`, { frameWidth: 192, frameHeight: 192 });
    if (!this.textures.exists('ui-flip')) this.load.image('ui-flip', 'assets/pixel/ui-flip.png');
    if (!this.textures.exists('item-field-guide')) this.load.image('item-field-guide', 'assets/pixel/item-field-guide.png');
    if (!this.textures.exists('ui-ribbons')) this.load.spritesheet('ui-ribbons', 'assets/pixel/ui-ribbons.png', { frameWidth: 16, frameHeight: 16 });
    if (!this.textures.exists('ui-coop-ranks')) this.load.spritesheet('ui-coop-ranks', 'assets/pixel/ui-coop-ranks.png', { frameWidth: 24, frameHeight: 24 });
  }

  create() {
    crisp(this, [...BUILDING_ART, ...TOWN_SIGNS, 'id-undersides', 'id-habitat', 'id-flipside', 'ui-flip', 'ui-caution', 'ui-mycopedia', 'item-field-guide', 'map-hen', 'map-pig', 'map-bridge-out', 'map-tollgate', 'map-farmgate', 'map-rockslide', 'map-rockslide', 'ui-ribbons', 'ui-coop-ranks', 'map-tiles', 'map-player', 'map-folk', 'ui-kit', 'ui-icons', 'products', 'product-oil', 'portraits-staff', 'ui-stall', 'portraits-stall', ...PORTRAITS, ...SPRITES, ...allArt()]);
    this.overlay = undefined;
    this.path = [];
    this.moving = false;
    this.clock.reset();

    MAP.rows = Yard.groundRows(this.s);
    MAP.objects = Yard.mapObjects(this.s, BASE_MAP.objects);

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
        if (ch === 'T' && inWildArea(x, y)) frame = 0; // drawn one by one below, not in rows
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
    roughEdges(this, MAP.rows, TS);
    scatterTrees(this, MAP.rows, TS, TILE_FRAME.T);
    this.air = new Atmosphere(this, this.s, Wx.today(this.s).type);

    // Buildings and signs
    this.townSigns = [];
    this.glows = [];
    this.levelTags = [];
    this.hoursBadges = [];
    this.objectParts.clear();
    this.builders = [];
    this.makeDarkLamp();
    this.lampArt.clear();
    for (const o of MAP.objects) if (this.visible(o)) this.addObject(o);

    // Locked roads: a gate, bridge or barrier across the road until you have what it needs (src/game/roads.ts)
    this.roadBlocks = {};
    for (const id of Roads.ROAD_IDS) if (!Roads.roadOpen(this.s, id)) this.addRoadBlock(id);

    // Where townsfolk may stroll: open ground inside a town, never on a door or signpost tile
    this.folkTiles = new Set();
    this.folk = [];
    this.folkKey = '';
    this.pathFolk = undefined;
    const doors = new Set(MAP.objects.filter((o) => o.door).map((o) => o.door![1] * COLS + o.door![0]));
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (this.blocked[y][x] || doors.has(y * COLS + x) || !FOLK_GROUND.has(MAP.rows[y][x] ?? '.')) continue;
      if (Tf.FOLK_TOWNS.includes(this.areaAt(x, y).id)) this.folkTiles.add(y * COLS + x);
    }

    // Tap target marker
    this.marker = this.add.graphics().setDepth(4);

    // Forage spots: fresh ones each morning, shown as twinkling sparkles in the woods
    // The map grew taller (17 Dec), so spots placed on an older, shorter map are placed again
    if (this.s.mapRows !== ROWS) {
      F.forageState(this.s).day = -1;
      this.s.mapRows = ROWS;
    }
    F.refreshSpots(this.s, this.forageTiles(), this.boxTiles('headland'), this.boxTiles('mosswood'), this.zoneTiles());
    F.moveBuriedSpots(this.s, (x, y) => this.isFree(x, y), COLS);
    this.sparkles = new Map();
    for (const [x, y] of F.allSpots(this.s)) this.addSparkle(x, y);
    // Hen of the woods at the old oak's roots, every 28 days
    if (Oak.oakUp(this.s)) {
      // A frilly grey-brown clump (flat stand-in until the map sprite arrives), with a sparkle like other finds
      const [ox, oy] = Oak.OAK.tile;
      const cx = ox * TS + TS / 2, cy = oy * TS + TS / 2 + 6;
      if (this.textures.exists('map-hen')) this.add.image(cx, cy, 'map-hen').setScale(PX).setDepth(3);
      else {
        const g = this.add.graphics().setDepth(3);
        g.fillStyle(0x6f6250, 1).fillEllipse(cx, cy + 6, 34, 16);
        g.fillStyle(0x8c7c64, 1).fillEllipse(cx - 8, cy, 18, 12).fillEllipse(cx + 8, cy, 18, 12).fillEllipse(cx, cy - 6, 20, 12);
        g.fillStyle(0xb3a184, 1).fillEllipse(cx - 6, cy - 8, 8, 5).fillEllipse(cx + 7, cy - 3, 8, 5);
      }
      this.addSparkle(ox, oy);
    }

    // The player
    let start = this.resumeAt ?? Yard.shedDoor(this.s, this.at) ?? MAP.start[this.at] ?? MAP.start.cabin;
    if (this.blocked[start[1]]?.[start[0]]) start = MAP.start.cabin; // something was built where you stood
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

    // Today's weather: rain, if any (the fog and the light are in src/ui/atmosphere.ts)
    const wx = Wx.today(this.s);
    this.rain = undefined;
    this.drops = [];
    if (wx.type === 'rainy') {
      this.rain = this.add.graphics().setScrollFactor(0).setDepth(6);
      for (let i = 0; i < 90; i++) this.drops.push({ x: Math.random() * 960, y: Math.random() * 540 });
    }

    this.buildHud();

    // Controls: arrow keys / WASD on PC, tap or click where you want to go (phone and mouse)
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
    // Going into a building or reading a sign is a deliberate step: stand at it, then tap the
    // button that appears (or press Space, Enter or E). Walking or tapping near it never opens it by itself.
    kb.on('keydown-SPACE', () => this.interactAhead());
    kb.on('keydown-ENTER', () => this.interactAhead());
    kb.on('keydown-E', () => this.interactAhead());
    kb.on('keydown-C', () => this.openCatalog());
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.overlay || popupOpen(this) || over.length > 0 || p.y < 50) return;
      this.tapAt(p.worldX, p.worldY);
    });

    this.hunt = undefined;
    this.penPigs = [];
    this.time.addEvent({ delay: 2200, loop: true, callback: () => this.fireworks() });
    this.refreshTruffles();
    this.refreshHud();
    this.refreshHoursBadges();
    this.checkTown();
    this.checkGrove();
    if (this.arriving) this.say(this.arriving);
    soundPlace('map', this.s);
    // The threads run from the cabin to where today's mushrooms are up, in the home woods
    this.air.drawThreads(MAP.start.cabin as [number, number], F.allSpots(this.s).filter(([x, y]) => inWildArea(x, y)),
      (x, y) => inWildArea(x, y) && !this.objectAt[y][x] && !'~bdw'.includes(MAP.rows[y][x]), TS, COLS);
    Guide.wentOutside(this.s);
    showGuide(this, this.s, 'map');
    // Sent here by a "Take me there" button in the cabin
    const wanted = Guide.takeWalkRequest();
    if (wanted) this.time.delayedCall(400, () => this.guideWalk(wanted));
  }

  /** Is this object on the map at all yet? (The barn plot, barn and pens wait for truffles.) */
  private visible(o: MapObject): boolean {
    const s = this.s;
    switch (o.show) {
      case 'homebarn': return Tr.barnLevel(s) > 0;
      case 'penspot': return !!s.truffles?.seen && !Tr.hasPen(s, o.grove!);
      case 'pen': return Tr.hasPen(s, o.grove!);
      case 'lab': return Lab.labOpen(s);
      case 'nolab': return !Lab.labOpen(s);
      case 'harbour': return Harbour.planUp(s);
      case 'lights': case 'terrace': case 'lighthouse': return Harbour.built(s, o.show);
      case 'dark': return !Harbour.built(s, 'lighthouse');
      case 'festival': return Harbour.festivalOn(s) && Harbour.harbour(s).festivals >= (o.festivals ?? 1);
      default: return true;
    }
  }

  private addObject(o: MapObject) {
      // The old shed looks run-down until its roof and door are fixed
      const fixedUp = o.action === 'logyard' && this.s.owned.includes('logyard_buy');
      const sprite = o.action === 'boat' && this.s.land?.boat ? 'island-boat' : o.action === 'cannery' ? (Can.owns(this.s) ? 'map-cannery-fixed' : o.sprite) : fixedUp ? 'map-logyard-fixed' : o.sprite;
      // Sections go behind the main picture, tucked under its eaves; the crew's scaffolding goes in front
      const left = (o.x + (o.artDx ?? 0)) * TS, crewArt: Phaser.GameObjects.GameObject[] = [], ends: Phaser.GameObjects.GameObject[] = [], foot = (o.y + o.h) * TS;
      const scaffold = (x: number) => crewArt.push(this.add.image(x, foot, o.h > 2 ? 'map-scaffold-tall' : 'map-scaffold').setOrigin(0, 1).setScale(PX));
      const wings = (o.wings ?? []).map((g) => {
        const before = g.dx < (o.artDx ?? 0), x = (o.x + g.dx) * TS + (before ? 8 : -8);
        const wing = this.add.image(x, o.y * TS, g.sprite, g.frame).setOrigin(0).setScale(PX).setFlipX(before).setAlpha(g.crew ? 0.45 : 1);
        // The outside wall gets a dark edge, like the rest of the building
        if (g.end && !g.crew && o.action !== 'logyard') { const roof = o.h > 2 ? 21 : 10; ends.push(this.add.rectangle(before ? x : x + TS - PX, o.y * TS + roof * PX, PX, ((o.h > 2 ? 71 : 47) - roof) * PX, 0x2a1210).setOrigin(0)); }
        if (g.crew) { scaffold(x); this.addBuilder(x + TS / 2, foot, crewArt); }
        else this.air.addWindows(`${g.sprite}-${g.frame}`, x, o.y * TS, wing, before ? 24 : 0);
        return wing;
      });
      const img = this.add.image(left, foot, sprite, o.frame).setOrigin(0, 1).setScale(PX);
      if (o.frame === undefined) img.setOrigin(0).setY(o.y * TS);
      if (TOWN_SIGNS.includes(sprite)) this.townSigns.push(img);
      if (o.action === 'boat') this.boatImg = img;
      if (o.crew) for (let i = 0; i < o.w - wings.length; i++) scaffold(left + i * TS);
      if (o.crew || o.site) this.addBuilder(left + (o.w - wings.length - 0.5) * TS, foot, crewArt);
      // Finished this morning: flags for the day
      if (o.flags) crewArt.push(this.add.image((o.x + o.w / 2) * TS, foot - (o.h > 2 ? 100 : 72), 'map-bunting').setScale(PX));
      const parts: Phaser.GameObjects.GameObject[] = [img, ...wings, ...ends, ...crewArt];
      for (const c of crewArt) this.children.bringToTop(c);
      if (o.show) this.objectParts.set(o.id, parts);
      if (o.action === 'lamp') this.lampArt.set(o.id, img.setTexture(Lamps.lampLit(this.s, o.id) ? 'map-lamp' : 'map-lamp-out'));
      if (o.glow && (o.action !== 'lamp' || Lamps.lampLit(this.s, o.id))) this.lightUp(o, img, parts);
      if (!o.site && !o.crew) this.air.addWindows(o.frame === undefined ? sprite : `${sprite}-${o.frame}`, left, foot - img.displayHeight, img);
      if (TOWN_SIGNS.includes(sprite)) this.air.addLamp((o.x + o.w / 2) * TS, (o.y + 1.6) * TS, 130, img);
      if (o.over) { img.setDepth(4.7); return; }
      if (this.hoursFor(o)) {
        const text = this.add.text(o.x * TS + (o.w * TS) / 2, (o.y + o.h) * TS - 6, '', {
          fontFamily: SANS, fontSize: '16px', color: hex(C.cream), backgroundColor: '#8a2f2fe6', padding: { x: 6, y: 3 },
        }).setOrigin(0.5, 1).setDepth(7.3).setVisible(false); // above the dark
        this.hoursBadges.push({ o, img, text });
      }
      for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) {
        this.blocked[y][x] = true;
        this.objectAt[y][x] = o;
      }
      const town = signTown(sprite) ?? (o.action ? SELLS_IN[o.action] : undefined);
      const labelled = (o.action && o.action !== 'travel' && o.action !== 'jobs' && o.action !== 'lamp') || o.note;
      if (labelled || town) {
        const text = this.add.text(o.x * TS + (o.w * TS) / 2, o.y * TS - 4, o.action === 'cabin' && this.s.company ? `${companyLabel(this.s)}  ·  ${o.label}` : o.label, {
          fontFamily: SANS, fontSize: '16px', color: hex(C.cream), backgroundColor: '#22302bcc', padding: { x: 5, y: 2 },
        }).setOrigin(0.5, 1).setDepth(7.3); // over strolling townsfolk and the dark, so names and town levels stay readable
        parts.push(text);
        // A town sign shows just the level; a selling place shows its name, then the level
        if (town) this.levelTags.push({ town, base: labelled ? `${o.label}  ·  ` : '', text });
      }
  }

  /** Someone from the building crew, hammering and sawing until the working day ends. */
  private addBuilder(x: number, foot: number, parts: Phaser.GameObjects.GameObject[]) {
    if (!this.anims.exists('builder')) this.anims.create({ key: 'builder', frames: this.anims.generateFrameNumbers('map-builder', { frames: [0, 1, 0, 1, 0, 1, 2, 3, 2, 3, 2, 3] }), frameRate: 4, repeat: -1 });
    const b = this.add.sprite(x, foot + 4, 'map-builder', 0).setOrigin(0.5, 1).setScale(PX).play('builder');
    this.builders.push(b);
    parts.push(b);
  }

  /** A warm light that comes up as the evening darkens (and a lighthouse's slow turning beam). */
  private addGlow(o: MapObject, [gx, gy, far]: [number, number, number], parts: Phaser.GameObjects.GameObject[]) {
    const x = o.x * TS + gx * PX, y = o.y * TS + gy * PX;
    const light = this.add.container(x, y).setDepth(7.1);
    if (o.beam) {
      const beam = this.add.graphics();
      for (const dir of [1, -1]) for (const [wide, a] of [[70, 0.1], [40, 0.12]]) beam.fillStyle(0xffe9a8, a).fillTriangle(0, 0, dir * 620, -wide, dir * 620, wide);
      light.add(beam);
      const turn = this.tweens.add({ targets: beam, angle: 360, duration: 24000, repeat: -1 });
      beam.once('destroy', () => turn.remove());
    }
    for (const [size, a] of [[1, 0.08], [0.65, 0.1], [0.35, 0.16], [0.12, 0.5]]) light.add(this.add.circle(0, 0, far * PX * size * 0.5, 0xffd98a, a));
    parts.push(light);
    this.glows.push(light);
    light.once('destroy', () => { this.glows = this.glows.filter((g) => g !== light); });
  }

  private lightUp(o: MapObject, img: Phaser.GameObjects.Image, parts: Phaser.GameObjects.GameObject[]) {
    this.addGlow(o, o.glow!, parts);
    this.air.addLamp(o.x * TS + o.glow![0] * PX, o.y * TS + o.glow![1] * PX, o.glow![2] * PX, img);
  }

  /** A dark street lamp in Port Bellows: pay to fix it, and it lights up there and then (src/game/lamps.ts). */
  openLamp(o: MapObject) {
    const s = this.s, w = (k: Parameters<typeof Lamps.lampText>[1]) => Lamps.lampText(s, k);
    const { c, close, top } = this.modal(w('title'), w('status'), 320);
    this.text(c, 200, top + 92, w('about'), 18, C.cream, 560).fitLines(2, 15);
    this.text(c, 200, top + 150, w('why'), 17, C.tan, 560).fitLines(3, 14);
    const enough = s.money >= Lamps.LAMP_PRICE;
    if (!enough) this.text(c, 200, top + 220, w('short'), 16, C.amber, 560);
    this.button(c, 200, top + 246, 300, 54, w('pay'), () => {
      close();
      if (!Lamps.fixLamp(s, o.id)) return;
      const img = this.lampArt.get(o.id);
      if (img) this.lightUp(o, img.setTexture('map-lamp'), []);
      playSound('till');
      saveGame(s);
      this.refreshHud();
      if (Lamps.allLampsLit(s)) showPopup(this, w('doneTitle'), w('done'));
      else this.say(w('one'));
    }).setEnabled(enough);
    this.button(c, 520, top + 246, 240, 54, w('leave'), close, C.plain, C.plainEdge);
  }

  /** The lamp picture with its flame out: the same drawing, with the warm dots turned to cold glass. */
  private makeDarkLamp() {
    if (this.textures.exists('map-lamp-out')) return;
    const src = this.textures.get('map-lamp').getSourceImage() as HTMLImageElement;
    const t = this.textures.createCanvas('map-lamp-out', src.width, src.height)!;
    t.context.drawImage(src, 0, 0);
    const d = t.context.getImageData(0, 0, src.width, src.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const [r, g, b] = [d.data[i], d.data[i + 1], d.data[i + 2]];
      if (r < 120 || r - b < 50) continue; // only the glowing part is this warm
      const v = (r + g + b) / 3;
      d.data[i] = v * 0.42; d.data[i + 1] = v * 0.48; d.data[i + 2] = v * 0.52;
    }
    t.context.putImageData(d, 0, 0);
    t.refresh();
    t.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  /** Festival nights in Saltmere: fireworks over the harbour, more of them at each festival. */
  private fireworks() {
    const s = this.s, [x0, y0] = MAP.places.saltmere.tile;
    if (this.overlay || s.minutes < 19 * 60 || !Harbour.festivalOn(s) || this.area().id !== 'saltmere') return;
    for (let n = 0; n < Math.min(4, Harbour.harbour(s).festivals); n++) {
      const x = (x0 + Phaser.Math.Between(0, 18)) * TS, y = (y0 + Phaser.Math.Between(-3, 5)) * TS;
      const color = Phaser.Utils.Array.GetRandom([0xe27a8c, 0xffd98a, 0x7fd0d8, 0xf0eadc]);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2, far = i % 2 ? 84 : 52;
        const spark = this.add.rectangle(x, y, 6, 6, color).setDepth(7.2).setAlpha(0);
        this.tweens.add({ targets: spark, x: x + Math.cos(a) * far, y: y + Math.sin(a) * far + 14, alpha: { from: 1, to: 0 }, duration: 1100, delay: n * 450, ease: 'Quad.easeOut', onComplete: () => spark.destroy() });
      }
    }
  }

  /** Puts up or takes down the barn plot, barn and pens, and the pigs in their pens. */
  refreshTruffles() {
    for (const o of MAP.objects.filter((x) => x.show)) {
      const up = this.objectParts.has(o.id);
      const want = this.visible(o);
      if (up === want) continue;
      for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) {
        if (this.objectAt[y][x] === o) { this.objectAt[y][x] = undefined; this.blocked[y][x] = !WALKABLE.has(MAP.rows[y][x] ?? '.'); }
      }
      this.objectParts.get(o.id)?.forEach((p) => p.destroy());
      this.objectParts.delete(o.id);
    }
    // Put up the new ones after everything old is down (they can share tiles)
    for (const o of MAP.objects.filter((x) => x.show)) if (!this.objectParts.has(o.id) && this.visible(o)) this.addObject(o);
    for (const p of this.penPigs) p.destroy();
    this.penPigs = [];
    if (this.hunt) return;
    const waiting: Partial<Record<Tr.GroveId, number>> = {};
    for (const p of Tr.pigs(this.s)) {
      if (p.place === 'barn' || p.move || !Tr.arrived(this.s, p)) continue;
      const g = p.place as Tr.GroveId;
      const n = waiting[g] = (waiting[g] ?? 0) + 1;
      const o = MAP.objects.find((x) => x.show === 'pen' && x.grove === g);
      if (o) this.penPigs.push(this.add.sprite((o.x + 0.5 + (n - 1) * 0.6) * TS, (o.y + 0.8) * TS, 'map-pig', 0).setScale(PX).setDepth(4));
    }
  }

  /** Walking into a grove: the first time, the truffle story starts. */
  private checkGrove() {
    const g = Tr.groveAt(this.tx, this.ty);
    if (!g) return;
    this.setPlace(Tr.TRUFFLES.groveNames[g]);
    if (Tr.visitGroves(this.s)) { saveGame(this.s); this.refreshTruffles(); }
  }

  private rakeHere() {
    const r = Tr.rake(this.s, this.tx, this.ty);
    saveGame(this.s);
    this.refreshHud();
    this.checkGrove();
    this.forageNote(r.message);
    if (r.bedtime) this.goToBed('Midnight. You trudge home from the groves and fall into bed.');
  }

  // ---------- The pig hunt ----------

  startHunt(pig: Tr.Pig_, grove: Tr.GroveId) {
    this.endHunt(false);
    for (const p of this.penPigs) p.destroy();
    this.penPigs = [];
    const sprite = this.add.sprite(0, 0, 'map-pig', 0).setScale(PX).setOrigin(0.5, 1).setDepth(4.8);
    const chip = this.add.text(948, 488, '', { fontFamily: SANS, fontSize: '18px', color: hex(C.cream), backgroundColor: '#22302bee', padding: { x: 12, y: 10 } })
      .setOrigin(1, 1).setScrollFactor(0).setDepth(9).setInteractive({ useHandCursor: true }).on('pointerup', () => this.endHunt(true));
    const nose = this.add.text(0, 0, '', { fontFamily: SANS, fontSize: '26px', color: '#fff3c4', stroke: '#22302b', strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(6);
    this.hunt = { pig, grove, sprite, tile: [this.tx, this.ty], chip, nose };
    this.placePig(this.tx, this.ty, this.facing);
    this.say(Tr.W('huntStart', { name: pig.name }));
    this.sniff();
  }

  private endHunt(say: boolean, line = 'huntEnd') {
    const h = this.hunt;
    if (!h) return;
    this.hunt = undefined;
    h.sprite.destroy();
    h.chip.destroy();
    h.nose.destroy();
    if (say) this.say(Tr.W(line, { name: h.pig.name }));
    this.refreshTruffles();
  }

  private placePig(x: number, y: number, dir: Dir) {
    const h = this.hunt!;
    // She faces the way she's going, which after a turn isn't the way you're going
    const dx = x - h.tile[0], dy = y - h.tile[1];
    const way: Dir = dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : dy > 0 ? 'down' : dir;
    h.tile = [x, y];
    // Two walking pictures each way (art #99): swap between them tile by tile
    h.sprite.setFrame(DIR_ROW[way] * 2 + ((x + y) % 2)).setFlipX(false);
    this.tweens.add({ targets: h.sprite, x: x * TS + TS / 2, y: y * TS + TS - 4, duration: MAP.stepMs });
  }

  private huntChip() {
    const h = this.hunt!;
    const left = Tr.findsLeft(this.s, h.pig);
    h.chip.setText(`${h.pig.name} is hunting · ${left} find${left === 1 ? '' : 's'} left  ✕ Stop`);
  }

  /** After each step: does the pig smell anything? Right next to it, she roots. */
  private sniff() {
    const h = this.hunt;
    if (!h) return;
    const g = Tr.TRUFFLES.groves[h.grove];
    if (this.tx < g.fromX - 4 || this.tx > g.toX + 4 || this.ty < g.fromY - 5 || this.ty > g.toY + 2) return this.endHunt(true);
    this.huntChip();
    const spot = Tr.ripeNear(this.s, h.grove, this.tx, this.ty, Tr.TRUFFLES.hunt.smell);
    if (!spot) { h.nose.setText(''); return; }
    const dx = spot.x - this.tx, dy = spot.y - this.ty;
    const arrow = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? '→' : dx < 0 ? '←' : '↓') : dy > 0 ? '↓' : '↑';
    if (!h.nose.text) this.say(Tr.W('sniff', { name: h.pig.name }));
    h.nose.setText(`! ${arrow}`).setPosition(h.tile[0] * TS + TS / 2, h.tile[1] * TS);
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 1) return;
    this.path = [];
    this.pathGoal = undefined;
    this.marker.clear();
    // The rooting picture faces left: turn it round for a truffle to her right
    h.sprite.setFrame(8).setFlipX(spot.x > h.tile[0]);
    Ui.openDig(this, h.pig.name, (share) => {
      const r = Tr.dig(this.s, h.pig, spot, share);
      saveGame(this.s);
      this.refreshHud();
      this.forageNote(r.message);
      if (Tr.findsLeft(this.s, h.pig) <= 0) {
        this.endHunt(false);
        this.say(Tr.W('tired', { name: h.pig.name }));
      } else {
        h.sprite.setFrame(r.eaten ? 9 : 0).setFlipX(false);
        h.nose.setText('');
        this.huntChip();
      }
    });
  }

  /** For the guide: where a building, sign or button is on screen (it can be off screen: the guide then points to the edge). */
  guideTarget(_tipId: string, point?: string): Phaser.Geom.Rectangle | undefined {
    if (!point) return undefined;
    if (point === 'mycopedia') return this.catalogBtn.area();
    const o = MAP.objects.find((x) => x.id === point);
    if (!o) return undefined;
    const cam = this.cameras.main;
    return new Phaser.Geom.Rectangle(o.x * TS - cam.scrollX, o.y * TS - cam.scrollY, o.w * TS, o.h * TS);
  }

  guideBusy(): boolean {
    return !!this.overlay;
  }

  /** For the first-bag tour: the one thing to tap right now, or where to walk. */
  tourSpot(): TourSpot {
    const step = tourStep(this.s);
    if (this.overlay) return overlaySpot(this.overlay, TOUR_BUTTONS[step] ?? []);
    if (this.moving || this.path.length > 0) return { moment: 'walking' };
    const goal = TOUR_PLACE[step];
    if (goal && this.near?.id === goal) return { moment: 'door', rect: this.actBtn.getBounds() };
    return { moment: 'walk', walkTo: goal };
  }

  /** A "Take me there" walk is under way (so the guide holds back a town welcome until you arrive or walk off yourself). */
  guideWalking(): boolean {
    if (this.guidedWalk && (this.path.length > 0 || this.moving)) return true;
    this.guidedWalk = false;
    // Arrived by Take me there (Andrew, 20 Dec): the welcome waits while you stand at that door and while you're inside,
    // and shows once you come back out. Walking away instead lets it show straight away.
    if (this.guideDoor) {
      if (this.overlay) return true;
      if (!this.guideDoorUsed && this.tx === this.guideDoor[0] && this.ty === this.guideDoor[1]) return true;
      this.guideDoor = undefined;
      this.guideDoorUsed = false;
    }
    return false;
  }

  /** "Take me there": walk to the door of a building or sign. You stop in front of it, and tap its button to go in. */
  guideWalk(point: string) {
    if (this.overlay || popupOpen(this)) return;
    const o = MAP.objects.find((x) => x.id === point);
    if (!o?.door) return;
    const goal: [number, number] = [o.door[0], o.door[1]];
    const route = this.findPath(goal);
    if (!route) {
      this.say('You can\'t get there from here.');
      return;
    }
    if (route.length === 0) {
      this.say('You\'re already here. Tap the button to go in.');
      return;
    }
    this.path = route;
    this.pathGoal = o.action ? o : undefined;
    this.pathFolk = undefined;
    this.guidedWalk = true;
    this.guideDoor = goal;
    this.guideDoorUsed = false;
    this.marker.clear().lineStyle(3, C.cream, 0.9).strokeRect(goal[0] * TS + 6, goal[1] * TS + 6, TS - 12, TS - 12);
  }

  // ---------- HUD ----------

  private buildHud() {
    framePanel(this, -8, -8, 976, 62).setScrollFactor(0).setDepth(8);
    const fixed = (t: Phaser.GameObjects.Text) => t.setScrollFactor(0).setDepth(9);
    this.dayText = fixed(this.add.text(20, 14, '', { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) }));
    timeTap(this, this.s, () => !this.overlay, () => this.refreshHud());
    this.placeText = fixed(this.add.text(400, 18, '', { fontFamily: SERIF, fontSize: '18px', color: hex(C.tan) }).setOrigin(0.5, 0));
    this.status = new StatusBar(this, this.s, () => !this.overlay); // the Menu sits at the end of the top bar (Andrew, 20 Dec)
    // A pulsing caution sign that shows whenever a kit needs you; tap it for details (Andrew, 30 Dec)
    this.alertChip = this.add.image(46, 86, 'ui-caution', 0).setScale(PX).setScrollFactor(0).setDepth(9)
      .setInteractive({ hitArea: new Phaser.Geom.Rectangle(-4, -4, 33, 30), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true }).setVisible(false);
    this.tweens.add({ targets: this.alertChip, scale: PX * 1.18, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.alertChip.on('pointerup', () => this.showAlerts());
    this.knownAlerts = new Set(G.attentionList(this.s).map((a) => `${a.slot}:${a.key}`));
    this.hint = fixed(this.add.text(480, 530, 'Tap where you want to walk  ·  arrow keys or WASD on a keyboard', {
      fontFamily: SANS, fontSize: '16px', color: hex(C.cream), backgroundColor: '#22302bb0', padding: { x: 8, y: 3 },
    }).setOrigin(0.5, 1));
    // The catalog can be opened anywhere, not just in the cabin (Andrew, 17 Dec)
    this.catalogBtn = new Button(this, 12, 474, 68, 56, '', () => this.openCatalog(), C.plain, C.plainEdge).setIconArt('ui-mycopedia').pin().setDepth(9);
    const onClosed = () => this.refreshHud();
    this.game.events.on('cards-closed', onClosed);
    this.events.once('shutdown', () => this.game.events.off('cards-closed', onClosed));
    // The "go in" / "read" button, shown when you're standing at a door or in front of a sign
    this.actBtn = fixed(this.add.text(480, 522, '', {
      fontFamily: SANS, fontSize: '20px', color: '#fff6e2', backgroundColor: hex(C.button), padding: { x: 18, y: 12 },
      stroke: '#22302b', strokeThickness: 3,
    }).setOrigin(0.5, 1)).setInteractive({ useHandCursor: true }).setVisible(false);
    this.actBtn.on('pointerup', () => this.interactAhead());
    // Kept to the left of the guide card (top right) so the two never cover each other
    this.toast = fixed(this.add.text(290, 104, '', {
      fontFamily: SANS, fontSize: '17px', color: hex(C.cream), backgroundColor: '#22302bee', padding: { x: 12, y: 8 },
      wordWrap: { width: 500 }, align: 'center',
    }).setOrigin(0.5, 0).setVisible(false));
  }

  /** The place name in the top bar: centred at 400 when there's room, else slid and shrunk into the gap between the date and the beetle. */
  private setPlace(name: string) {
    this.placeText.setText(name).setFontSize(18);
    let size = 18;
    const from = this.dayText.x + this.dayText.width + 12, to = this.status.left - 8;
    const room = Math.min(280, to - from);
    while (this.placeText.width > room && size > 13) this.placeText.setFontSize(--size);
    const half = this.placeText.width / 2;
    this.placeText.setX(Math.max(from + half, Math.min(400, to - half)));
  }

  refreshHud() {
    this.lastShownClock = G.clockText(this.s.minutes);
    this.dayText.setText(`${O.weekdayShort(this.s.day)}, day ${this.s.day}  ·  ${clockLabel(this.s)}`);
    this.status.refresh(); // first: the place name fits itself into what the chips leave
    const grove = Tr.groveAt(this.tx, this.ty);
    this.setPlace(grove ? Tr.TRUFFLES.groveNames[grove] : this.area().name);
    this.refreshAlerts();
    this.catalogBtn?.setDot(!!Goals.rewardsWaiting(this.s) || !!O.activeOrder(this.s));
    listenForSales(this.s);
    checkPages(this.s);
    showGoalNews(this, this.s);
    // The light itself is drawn in src/ui/atmosphere.ts
    const m = this.s.minutes;
    if (threadLight(m) > 0.5 && this.s.ledger && this.areaAt(this.tx, this.ty).id !== 'saltmere' && inWildArea(this.tx, this.ty)) this.s.ledger.threads = true;
    for (const g of this.glows) g.setAlpha(Phaser.Math.Clamp((m - 17.5 * 60) / 90, 0, 1));
    for (const t of this.levelTags) t.text.setText(`${t.base}${t.base ? 'Level' : 'Town level'} ${townLevel(this.s, t.town)}`);
    // The town signs light up in the evening
    for (const t of this.townSigns) t.setFrame(m >= 18 * 60 || m < 6 * 60 ? 1 : 0);
  }

  /** Shows the caution sign, which hops when something new needs attention. No message: tap the sign to read it (Andrew, 30 Dec). */
  private refreshAlerts() {
    const list = G.attentionList(this.s);
    const urgent = list.some((a) => a.key === 'spot' || a.key === 'dry' || a.key === 'stuffy');
    this.alertChip.setVisible(list.length > 0).setFrame(urgent ? 1 : 0); // red when a bag is in trouble, yellow when it can wait
    const keys = new Set(list.map((a) => `${a.slot}:${a.key}`));
    const fresh = list.filter((a) => !this.knownAlerts.has(`${a.slot}:${a.key}`));
    this.knownAlerts = keys;
    if (fresh.length && this.alertChip.y === 86) this.tweens.add({ targets: this.alertChip, y: 74, duration: 160, yoyo: true, repeat: 2, ease: 'Sine.out' });
  }

  /**
   * "Your mushrooms need you": what needs attention, grouped by where it is (the cabin, the net loft,
   * the log yard, the barn), with a button to fast travel to each place (Andrew, 18 Dec).
   */
  private showAlerts() {
    if (this.overlay) return;
    const list = G.attentionList(this.s);
    if (!list.length) return;
    // Where each kind of grow space is, as a stop on the map
    const PLACE: Record<string, { stop: string; label: string }> = {
      home: { stop: 'cabin', label: 'At your cabin' },
      saltmere: { stop: 'saltmere', label: 'The net loft in Saltmere' },
      fernhollow: { stop: 'fernhollow', label: 'The log yard in Fernhollow' },
      hollisbend: { stop: 'hollisbend', label: 'The barn in Hollis Bend' },
      cinderridge: { stop: 'cinderridge', label: 'The old mine at Cinder Ridge' },
    };
    const groups = Object.keys(PLACE).map((town) => ({
      town, ...PLACE[town],
      items: list.filter((a) => G.townOfRoom(G.roomOf(this.s, a.slot)) === town),
    })).filter((g) => g.items.length);
    // The list is laid out first, so we know how tall it is. Anything that doesn't fit scrolls.
    const rows = this.add.container(0, 0);
    let y = 0;
    let dragged = false;
    let close = () => {};
    for (const g of groups) {
      this.text(rows, 180, y, g.label, 18, C.cream, 590);
      y += 28;
      for (const a of g.items) y += this.text(rows, 196, y, '\u2022 ' + a.text, 15, C.tan, 570).height + 6;
      const here = this.area().id === g.stop;
      const known = g.stop === 'cabin' || this.s.visited.includes(g.stop);
      if (here) this.text(rows, 196, y, 'You are here. Go inside to take care of it.', 15, C.amber, 570);
      else if (!known) this.text(rows, 196, y, 'Walk there once first, then you can fast travel.', 15, C.amber, 570);
      else this.button(rows, 196, y - 2, 320, 40, `Go to ${MAP.places[g.stop].name} · ${this.travelMinutes(g.stop)} min`, () => {
        if (dragged) return; // a swipe to scroll isn't a tap
        close();
        this.fastTravel(g.stop);
      }, C.button, C.buttonEdge);
      y += 44;
    }
    const h = Math.min(520, y + 162);
    const modal = this.modal('Your mushrooms need you', 'Tap a place to fast travel there.', h);
    const { c, top } = modal;
    close = modal.close;
    c.add(rows);
    this.scrollRows(c, rows, top + 82, h - 82 - 74, y - 4, (d) => { dragged = d; });
    this.button(c, 480 - 100, top + h - 62, 200, 48, 'Close', close);
    this.input.keyboard?.once('keydown-ESC', () => this.overlay === c && close());
  }

  /**
   * Shows a menu's rows in a window from viewTop, viewH tall. When they're taller than that, they scroll
   * by swiping, dragging, the mouse wheel, or the up and down keys, with a bar on the right.
   */
  private scrollRows(c: Phaser.GameObjects.Container, rows: Phaser.GameObjects.Container, viewTop: number, viewH: number, contentH: number, setDragged: (dragged: boolean) => void) {
    rows.setY(viewTop);
    const overflow = contentH - viewH;
    if (overflow <= 0) return;
    const maskShape = this.make.graphics({ x: c.x, y: c.y }, false).fillRect(150, viewTop, 660, viewH);
    rows.setMask(maskShape.createGeometryMask());
    rows.setData('clip', { top: viewTop, bottom: viewTop + viewH }); // read by tools/check-layout.cjs
    const track = this.add.rectangle(790, viewTop, 8, viewH, C.track, 1).setOrigin(0.5, 0);
    const bar = this.add.rectangle(790, viewTop, 8, Math.max(30, viewH * viewH / contentH), C.tan, 1).setOrigin(0.5, 0);
    c.add([track, bar]);
    const scrollTo = (to: number) => {
      const gone = Phaser.Math.Clamp(to, 0, overflow);
      rows.setY(viewTop - gone);
      bar.setY(viewTop + (gone / overflow) * (viewH - bar.height));
      // Buttons scrolled out of the window are hidden, so they can't be tapped unseen
      for (const o of rows.list) {
        if (!(o instanceof Button)) continue;
        const mid = o.area().centerY - gone;
        o.setVisible(mid > 0 && mid < viewH);
      }
    };
    const scrolled = () => viewTop - rows.y;
    let start: { y: number; scroll: number } | undefined;
    // Screen positions match the menu's own, because the camera holds still while it's open
    const down = (p: Phaser.Input.Pointer) => {
      setDragged(false);
      start = p.y >= viewTop && p.y <= viewTop + viewH ? { y: p.y, scroll: scrolled() } : undefined;
    };
    const move = (p: Phaser.Input.Pointer) => {
      if (!start || !p.isDown) return;
      if (Math.abs(p.y - start.y) > 8) setDragged(true);
      scrollTo(start.scroll + start.y - p.y);
    };
    const wheel = (_p: unknown, _o: unknown, _dx: number, dy: number) => scrollTo(scrolled() + dy);
    const keyDown = () => scrollTo(scrolled() + 40);
    const keyUp = () => scrollTo(scrolled() - 40);
    this.input.on('pointerdown', down).on('pointermove', move).on('wheel', wheel);
    this.input.keyboard?.on('keydown-DOWN', keyDown).on('keydown-UP', keyUp);
    rows.once('destroy', () => {
      this.input.off('pointerdown', down).off('pointermove', move).off('wheel', wheel);
      this.input.keyboard?.off('keydown-DOWN', keyDown).off('keydown-UP', keyUp);
      maskShape.destroy();
    });
    scrollTo(0);
  }

  private say(text: string) {
    this.toast.setText(text).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 3800, duration: 600, onComplete: () => this.toast.setVisible(false) });
  }

  /**
   * What you just foraged, in the bottom left above the Mycopedia button so it stays out of the way (Andrew, 20 Dec).
   * The picture only shows once the mushroom is identified (Wren has confirmed one, or you've grown it).
   */
  private forageNote(text: string, art?: string) {
    for (const o of this.toastPic) { this.tweens.killTweensOf(o); o.destroy(); }
    this.toastPic = [];
    const pic = art && this.textures.exists(art) ? art : undefined;
    const left = 12, bottom = 470, w = 330, px = pic ? 78 : 0;
    const label = this.add.text(left + 10 + px, bottom - 8, text, {
      fontFamily: SANS, fontSize: '15px', color: hex(C.cream), wordWrap: { width: w - 20 - px },
    }).setOrigin(0, 1).setScrollFactor(0).setDepth(10);
    const h = Math.max(label.height + 16, pic ? 76 : 0);
    const bg = this.add.rectangle(left, bottom, w, h, 0x22302b, 0.95).setOrigin(0, 1).setStrokeStyle(2, C.amber).setScrollFactor(0).setDepth(9);
    label.setY(bottom - (h - label.height) / 2);
    this.toastPic = [bg, label];
    if (pic) this.toastPic.push(this.add.image(left + 40, bottom - h / 2, pic).setScale(1.3).setScrollFactor(0).setDepth(10));
    this.tweens.add({ targets: this.toastPic, alpha: 0, delay: 5000, duration: 600, onComplete: () => { for (const o of this.toastPic) o.destroy(); this.toastPic = []; } });
  }


  // ---------- The ID puzzle (Q-70): identify a find yourself with the field guide ----------

  /** The find note for a third-or-later find: it stays until you choose Identify it yourself or Take to Wren. */
  private identifyNote(text: string, find: Find) {
    for (const o of this.toastPic) { this.tweens.killTweensOf(o); o.destroy(); }
    this.toastPic = [];
    const left = 12, bottom = 470, w = 330;
    const label = this.add.text(left + 10, bottom - 10, text, {
      fontFamily: SANS, fontSize: '16px', color: hex(C.cream), wordWrap: { width: w - 20 },
    }).setOrigin(0, 1).setScrollFactor(0).setDepth(10);
    const mk = (y: number, s: string, color: string, go: () => void) => this.add.text(left + 10, y, s, {
      fontFamily: SANS, fontSize: '18px', color: '#fff6e2', backgroundColor: color, padding: { x: 12, y: 8 }, fixedWidth: w - 20, align: 'center',
    }).setOrigin(0, 1).setScrollFactor(0).setDepth(10).setInteractive({ useHandCursor: true }).on('pointerup', go);
    const toWren = mk(bottom - 8, Id.W('toWren'), hex(C.plain), () => { dismissedOffers.add(find); this.clearToast(); });
    const keepOn = mk(bottom - 8 - toWren.height - 6, Id.W('keepForaging'), hex(C.plain), () => {
      this.offerTimer?.remove(); this.offerMode = 'chip'; this.clearToast(); this.showNextOffer();
    });
    const ident = mk(keepOn.y - keepOn.height - 6, Id.W('identify'), hex(C.button), () => { this.clearToast(); dismissedOffers.add(find); const i = this.s.finds?.indexOf(find) ?? -1; if (i >= 0) this.openIdentify(i); });
    label.setY(ident.y - ident.height - 8);
    const h = bottom - (label.y - label.height) + 8;
    const bg = this.add.rectangle(left, bottom, w, h, 0x22302b, 0.95).setOrigin(0, 1).setStrokeStyle(2, C.amber).setScrollFactor(0).setDepth(9);
    this.toastPic = [bg, label, ident, keepOn, toWren];
  }

  /**
   * Identify-it-yourself offers live in your finds, not in a pop-up, so a newer find (or a find note) never wipes an older one
   * (Andrew, 20 Dec). Each offer stays until you pick Identify it yourself or Take to Wren; the next one shows after that.
   */
  private showNextOffer(fresh = false) {
    const finds = this.s.finds ?? [];
    const offers = finds.filter((f) => !dismissedOffers.has(f) && F.canTryId(this.s, f.id));
    if (!offers.length) {
      if (this.offerChipCount) { this.offerChipCount = 0; this.clearToast(); }
      return;
    }
    if (fresh) this.offerMode = 'card';
    else if (this.toastPic.length && !(this.offerChipCount && this.offerChipCount !== offers.length)) return;
    this.offerTimer?.remove();
    this.offerChipCount = 0;
    if (this.offerMode === 'chip') { this.offerChip(offers.length); return; }
    const f = offers[0];
    const cfg = F.findConfig(f.id);
    const more = offers.length > 1 ? `\n${offers.length - 1} more to identify after this one.` : '';
    this.identifyNote(`${cfg?.found ?? `A wild ${F.speciesName(f.id)}`} (${f.grams} g. ${Id.W('findNote')})${more}`, f);
    // The card folds away after a few seconds; the chip keeps the offer alive
    this.offerTimer = this.time.delayedCall(8000, () => {
      if (this.offerChipCount === 0 && !this.overlay) { this.offerMode = 'chip'; this.clearToast(); this.showNextOffer(); }
    });
  }

  /** Small bottom-left chip: how many finds you can identify yourself. Tap it to bring the offer back. */
  private offerChip(n: number) {
    this.clearToast();
    this.offerChipCount = n;
    const txt = this.add.text(12, 470, `${n} ${n === 1 ? 'mushroom' : 'mushrooms'} to identify`, {
      fontFamily: SANS, fontSize: '16px', color: '#fff6e2', backgroundColor: '#22302b', padding: { x: 12, y: 8 },
    }).setOrigin(0, 1).setScrollFactor(0).setDepth(10).setInteractive({ useHandCursor: true });
    txt.setStroke('#e0a63a', 0);
    txt.on('pointerup', () => { this.offerMode = 'card'; this.offerChipCount = 0; this.clearToast(); this.showNextOffer(true); });
    this.toastPic = [txt];
  }

  private clearToast() {
    for (const o of this.toastPic) { this.tweens.killTweensOf(o); o.destroy(); }
    this.toastPic = [];
  }

  /** Identify it yourself: needs the Pocket Field Guide. Without it, says where it's sold and walks you there. */
  private openIdentify(findIdx: number, st: { answers: Id.Answers; flipped: boolean; knocked: boolean; msg: string } = { answers: {}, flipped: false, knocked: false, msg: '' }) {
    if (this.overlay) return;
    const s = this.s;
    const find = s.finds?.[findIdx];
    if (!find) return;
    if (!FG.hasFieldGuide(s)) {
      const inFern = this.area().id === 'fernhollow' && !!T.fernhollow(s).member;
      const where = inFern ? Id.W('whereCoop') : Id.W('whereStore');
      const { c, close, top } = this.modal(Id.W('title'), '', 330);
      this.text(c, 190, top + 80, Id.W('noBook').replace('{where}', where).replace('{price}', String(FG.fieldGuidePrice())), 18, C.tan, 580);
      // The find is remembered (Andrew, 21 Dec): unless you pick Take to Wren, it waits in the "to identify" chip until you have the book
      dismissedOffers.delete(find);
      this.offerTimer?.remove();
      this.offerMode = 'chip';
      this.button(c, 190, top + 240, 180, 52, Id.W('takeMe'), () => { close(); this.guideWalk(inFern ? 'fern-coop' : 'store'); }, C.button, C.buttonEdge);
      this.button(c, 390, top + 240, 180, 52, Id.W('keepForaging'), close);
      this.button(c, 590, top + 240, 180, 52, Id.W('toWren'), () => { dismissedOffers.add(find); close(); });
      return;
    }
    const sp = Id.ID.species[find.id];
    if (!sp) return;
    const top0 = 0;
    const { c, close, top } = this.modal(Id.W('title'), Id.W('safety'), 540);
    void top0;
    const cfg = F.findConfig(find.id);
    const num = (h: string) => parseInt(h.slice(1), 16);
    // Your find, big, or its underside
    const cx = 290, cy = top + 190;
    const key = artFor(find.id);
    if (st.flipped && sp.flipFrame !== undefined && this.textures.exists('id-flipside-hd')) {
      // The painted underside, sharp version (id-flipside art #74, big file)
      c.add(this.add.image(cx, cy, 'id-flipside-hd', sp.flipFrame).setScale(160 / 192));
    } else if (st.flipped && sp.flipFrame !== undefined && this.textures.exists('id-flipside')) {
      // The painted underside (id-flipside art #74), the same size as the find
      c.add(this.add.image(cx, cy, 'id-flipside', sp.flipFrame).setScale(3));
    } else if (st.flipped) {
      const g = this.add.graphics();
      const base = num(sp.under), dark = Phaser.Display.Color.ValueToColor(base).darken(35).color;
      g.fillStyle(num(sp.cap), 1).fillCircle(cx, cy, 70);
      g.fillStyle(base, 1).fillCircle(cx, cy, 62);
      g.lineStyle(3, dark, 1);
      if (sp.underside === 'gills' || sp.underside === 'ridges') {
        const n = sp.underside === 'gills' ? 40 : 9;
        g.lineStyle(sp.underside === 'gills' ? 2 : 9, dark, 0.9);
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.lineBetween(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, cx + Math.cos(a) * 60, cy + Math.sin(a) * 60); }
      } else if (sp.underside === 'pores') {
        g.fillStyle(dark, 1);
        for (let x = -56; x <= 56; x += 10) for (let y = -56; y <= 56; y += 10) if (x * x + y * y < 58 * 58) g.fillCircle(cx + x, cy + y, 2.5);
      } else if (sp.underside === 'teeth') {
        g.fillStyle(dark, 1);
        for (let x = -52; x <= 52; x += 14) for (let y = -52; y <= 52; y += 14) if (x * x + y * y < 56 * 56) g.fillTriangle(cx + x - 4, cy + y - 5, cx + x + 4, cy + y - 5, cx + x, cy + y + 6);
      }
      c.add(g);
    } else if (key && this.textures.exists(key)) {
      c.add(this.add.image(cx, cy, key).setScale(144 / this.textures.get(key).getSourceImage().width));
    } else {
      c.add(this.add.circle(cx, cy, 62, num(sp.cap)));
    }
    this.button(c, 170, top + 275, 140, 48, st.flipped ? Id.W('flipBack') : Id.W('flip'), () => { close(); this.openIdentify(findIdx, { ...st, flipped: !st.flipped, msg: '' }); }).setIconArt('ui-flip');
    this.button(c, 322, top + 275, 140, 48, Id.W('tapCap'), () => {
      close();
      const knock = !!sp.knock;
      this.openIdentify(findIdx, { ...st, knocked: st.knocked || knock, msg: knock ? Id.W('knockYes') : Id.W('knockNo') });
    });
    this.text(c, 170, top + 335, `${sp.grewNote}`, 17, C.cream, 250);
    // The questions
    const q = Id.nextQuestion(st.answers, st.knocked);
    const left = Id.candidates(st.answers, st.knocked);
    const qx = 470;
    this.text(c, qx, top + 100, st.msg || (q ? q.prompt : Id.W('pickOne')), 18, st.msg ? C.amber : C.cream, 320);
    // Underside and where-it-grew answers are big picture tiles (sharp versions of id-undersides #72, id-habitat #73), two to a row
    const sheet = q?.id === 'underside' ? 'id-undersides-hd' : q?.id === 'grows' ? 'id-habitat-hd' : undefined;
    const pics = !!sheet && this.textures.exists(sheet) && !!q?.options.every((o) => o.frame !== undefined);
    if (q) {
      const answer = (o: { id: string }) => {
        close();
        if (Id.isRight(find.id, q.id, o.id)) { this.openIdentify(findIdx, { ...st, answers: { ...st.answers, [q.id]: o.id }, msg: '' }); return; }
        const m = Id.recordMiss(s, findIdx);
        saveGame(s);
        this.refreshHud();
        if (m.bedtime) { this.goToBed('Midnight. You trudge home from the woods and fall into bed.'); return; }
        if (m.mustWren) {
          this.forageNote(`${Id.W('wrongLast').replace('{max}', String(Id.MAX_MISSES)).replace('{n}', String(Id.MISS_MINUTES))} ${Id.W('toWrenNote')}`);
          return;
        }
        this.openIdentify(findIdx, { ...st, msg: Id.W('wrong').replace('{n}', String(Id.MISS_MINUTES)) });
      };
      if (pics) {
        // Two to a row; five answers (the 'smooth' one, art #80) go three to a row so they clear the book's pictures below
        const per = q.options.length > 4 ? 3 : 2;
        const TW = per === 3 ? 102 : 156, TH = per === 3 ? 108 : 110, PIC = 78; // starts low enough for a two-line "look again" message above
        q.options.forEach((o, i) => {
          const x = qx + (i % per) * (TW + 8), y = top + 150 + Math.floor(i / per) * (TH + 8);
          this.button(c, x, y, TW, TH, '', () => answer(o));
          c.add(this.add.image(x + TW / 2, y + 6 + PIC / 2, sheet!, o.frame).setScale(PIC / 192));
          // A long answer ('Smooth: nothing underneath') shows its short name ('short' in idkey.json) on the tile
          c.add(this.add.text(x + TW / 2, y + TH - 16, o.short ?? o.label, {
            fontFamily: SANS, fontSize: '17px', color: '#fff6e2', fontStyle: 'bold', stroke: '#4a2814', strokeThickness: 4,
          }).setOrigin(0.5));
        });
      } else {
        // Five answers (the 'smooth' one) sit a little tighter so they clear the book's pictures below
        const tight = q.options.length > 4;
        q.options.forEach((o, i) => this.button(c, qx, top + (tight ? 148 + i * 46 : 160 + i * 54), 320, tight ? 42 : 48, o.label, () => answer(o)));
      }
    }
    // The book's pictures: each wild mushroom it covers, greyed out once it no longer fits
    const ids = Object.keys(Id.ID.species);
    // Up to 12 fit in one big row; with more kinds in the book they wrap into two rows of small tiles
    const many = ids.length > 12;
    const cols = many ? Math.ceil(ids.length / 2) : ids.length;
    const gap = many ? 38 : 58, tile = many ? 34 : 54, x0 = 480 - ((cols - 1) * gap) / 2;
    ids.forEach((id, i) => {
      const k = artFor(id);
      const fits = left.includes(id);
      const x = x0 + (i % cols) * gap, y = many ? top + 396 + Math.floor(i / cols) * 38 : top + 410;
      c.add(this.add.rectangle(x, y, tile, tile, 0xefe4c8, fits ? 0.9 : 0.25).setStrokeStyle(2, fits ? C.amber : 0x6b6455));
      if (k && this.textures.exists(k)) {
        const img = this.add.image(x, y, k).setScale((tile - 6) / this.textures.get(k).getSourceImage().width);
        if (fits) img.setTintFill(0x2f3b36).setAlpha(left.length === 1 ? 1 : 0.85); else img.setTintFill(0x888888).setAlpha(0.3);
        c.add(img);
      }
    });
    const last = left.length === 1 ? left[0] : undefined;
    if (last && !q) {
      this.button(c, 400, top + 465, 360, 52, Id.W('thatsIt').replace('{name}', F.findConfig(last)?.name ?? last), () => {
        close();
        const msg = Id.solve(s, findIdx);
        saveGame(s);
        this.refreshHud();
        this.forageNote(msg, artFor(last));
      }, C.button, C.buttonEdge);
    }
    this.button(c, 170, top + 465, 200, 52, Id.W('toWren'), close);
    void cfg;
  }

  // ---------- Every frame ----------

  update(_time: number, delta: number) {
    if (!this.overlay && (this.toastPic.length === 0 || this.offerChipCount)) this.showNextOffer();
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
    this.air.update(delta, this.player.x, this.player.y);
    for (const b of this.builders) b.setVisible(this.s.minutes >= 7 * 60 && this.s.minutes < 18 * 60);
    this.refreshPrompt();
    if (this.overlay || popupOpen(this)) return; // the clock pauses while a shop or menu is open
    // A town welcome holds the clock while you stand and read, but you can still walk with it open
    // (Andrew, 20 Dec): the clock runs again while you're on the move, so walking is never free
    if (Guide.clockHeld() && !(this.path.length > 0 || this.moving || this.heldDir())) return;
    // The first-bag tour stops the clock, so the shops can't close on you halfway; people still stroll about
    if (tourOn(this.s)) {
      this.updateFolk(delta);
      if (!this.moving) this.nextStep();
      return;
    }
    this.s.outside = [this.tx, this.ty]; // saved with the game, so closing it doesn't send you home
    const t = this.clock.tick(this.s, delta);
    if (t.bedtime) {
      this.goToBed('Midnight. You trudge home in the dark and fall into bed.');
      return;
    }
    if (t.hourChanged) {
      if (this.s.news?.length) {
        this.say(this.s.news.join('\n'));
        this.s.news = [];
      }
      saveGame(this.s);
      this.refreshAlerts();
    }
    if (t.moved && G.clockText(this.s.minutes) !== this.lastShownClock) this.refreshHud();
    this.updateFolk(delta);
    this.roadTimer += delta;
    if (this.roadTimer > 800) { this.roadTimer = 0; this.refreshRoads(); this.refreshHoursBadges(); }
    if (!this.moving) this.nextStep();
  }

  private heldDir(): Dir | undefined {
    return tourOn(this.s) ? undefined : this.readKeys(); // (the tour walks you there itself)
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
      this.pathFolk = undefined;
      this.marker.clear();
      const [dx, dy] = DIRS[dir];
      const nx = this.tx + dx, ny = this.ty + dy;
      if (this.isFree(nx, ny)) this.stepTo(nx, ny, dir);
      else if (this.facing !== dir) {
        // Walking into a building or sign just turns you to face it; its button then appears
        this.facing = dir;
        this.player.setFrame(DIR_ROW[dir] * 3);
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
    if (this.pathFolk) {
      // Walked up to someone you tapped: face them, and their Talk button appears
      const f = this.pathFolk;
      this.pathFolk = undefined;
      this.marker.clear();
      this.faceFolk(f);
    } else if (this.pathGoal) {
      // Arrived at a door you tapped: face it, and its button appears (it doesn't open by itself)
      const o = this.pathGoal;
      this.pathGoal = undefined;
      this.marker.clear();
      this.face(o);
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
    if (this.hunt) this.placePig(this.tx, this.ty, dir);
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
        this.checkGrove();
        if (this.tryPick()) return;
        this.sniff();
        if (this.overlay) return;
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

  /** The building or sign you're at: standing on its door tile, or facing it from next door. */
  private nearby(): MapObject | undefined {
    const [dx, dy] = DIRS[this.facing];
    const ahead = this.objectAt[this.ty + dy]?.[this.tx + dx];
    if (ahead?.action) return ahead;
    return MAP.objects.find((o) => o.action && o.door && o.door[0] === this.tx && o.door[1] === this.ty && this.visible(o));
  }

  /** Who or what you could use right now: the person you're facing, else a building or sign, else anyone beside you. */
  private nearTarget(): { o?: MapObject; f?: Folk } {
    if (tourOn(this.s)) {
      // Only the place this step of the tour is about
      const goal = MAP.objects.find((o) => o.id === TOUR_PLACE[tourStep(this.s)]);
      return goal?.door && goal.door[0] === this.tx && goal.door[1] === this.ty ? { o: goal } : {};
    }
    const [dx, dy] = DIRS[this.facing];
    const ahead = this.folkAt(this.tx + dx, this.ty + dy) ?? this.folkAt(this.tx, this.ty);
    if (ahead) return { f: ahead };
    const o = this.nearby();
    if (o) return { o };
    const beside = this.folk.find((f) => Math.abs(f.tx - this.tx) + Math.abs(f.ty - this.ty) <= 1);
    return beside ? { f: beside } : {};
  }

  /** Shows or hides the "go in" / "read" / "talk" button, every frame. */
  private refreshPrompt() {
    const busy = this.overlay || popupOpen(this) || this.moving || this.path.length > 0;
    const { o, f } = busy ? {} as { o?: MapObject; f?: Folk } : this.nearTarget();
    if (o !== this.near || f !== this.nearF) {
      this.near = o;
      this.nearF = f;
      // On a computer, the button also says the key that does the same thing
      const key = this.sys.game.device.input.touch ? '' : '   [Space]';
      if (o) this.actBtn.setText(`${o.prompt ?? o.label}  \u25B6${key}`);
      if (f) this.actBtn.setText(`Talk to ${f.p.name}  \u25B6${key}`);
    }
    const raking = !busy && !o && !f && this.canRake();
    if (raking && this.actBtn.getData('rake') !== true) {
      this.actBtn.setText(`Rake here (${Tr.TRUFFLES.rake.minutes} min)  \u25B6${this.sys.game.device.input.touch ? '' : '   [Space]'}`).setData('rake', true);
    }
    if (!raking && this.actBtn.getData('rake')) { this.actBtn.setData('rake', false); this.near = undefined; this.nearF = undefined; }
    this.actBtn.setVisible(!!(o || f || raking));
    this.hint.setVisible(!(o || f || raking));
  }

  private canRake(): boolean {
    return !this.hunt && !!Tr.groveAt(this.tx, this.ty) && Tr.hasRake(this.s);
  }

  /** The button, or Space / Enter / E: go into the building, read the sign or talk to the person you're at. */
  private interactAhead() {
    if (this.overlay || popupOpen(this) || this.moving) return;
    const { o, f } = this.nearTarget();
    if (f) this.talkTo(f);
    else if (o) this.use(o);
    else if (this.canRake()) this.rakeHere();
  }

  // ---------- Wandering townsfolk ----------

  private folkAt(x: number, y: number): Folk | undefined {
    return this.folk.find((f) => f.tx === x && f.ty === y);
  }

  private faceFolk(f: Folk) {
    this.facing = f.ty < this.ty ? 'up' : f.ty > this.ty ? 'down' : f.tx < this.tx ? 'left' : 'right';
    this.player.setFrame(DIR_ROW[this.facing] * 3);
  }

  /** Talking takes no game time: the clock is paused while the panel is open. */
  private talkTo(f: Folk) {
    this.faceFolk(f);
    // They turn to face you
    const back: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
    f.facing = back[this.facing];
    f.sprite.setFrame(f.f0 + DIR_ROW[f.facing] * 3);
    // Someone who knows about a made-up mushroom says that first (src/data/fantastic.json)
    if (this.hearClue(`folk:${f.p.id}`, `town:${f.p.town}`)) return;
    const said = Tf.talk(this.s, f.p);
    saveGame(this.s);
    showPopup(this, said.name, said.text);
  }

  /** A clue about a made-up mushroom, if this place or person has one you need. It shows on top of whatever opens next. */
  private hearClue(...at: string[]): boolean {
    const found = Fa.clueAt(this.s, ...at);
    if (!found) return false;
    const said = Fa.learn(this.s, found.id, found.clue);
    saveGame(this.s);
    showPopup(this, said.title, said.text);
    return true;
  }

  /** Puts the right people out for this block of hours, and sends the others home. */
  private spawnFolk() {
    for (const f of this.folk) {
      this.tweens.killTweensOf(f.sprite);
      this.tweens.add({ targets: f.sprite, alpha: 0, duration: 400, onComplete: () => f.sprite.destroy() });
    }
    this.folk = [];
    const tiles = [...this.folkTiles].map((k): [number, number] => [k % COLS, Math.floor(k / COLS)]);
    for (const p of Tf.whoIsOut(this.s)) {
      const home = MAP.places[p.town].tile;
      const mine = tiles.filter(([x, y]) => this.areaAt(x, y).id === p.town);
      const near = mine.filter(([x, y]) => Math.abs(x - home[0]) + Math.abs(y - home[1]) <= Tf.FOLK.spawnRadius && !this.folkAt(x, y) && (x !== this.tx || y !== this.ty));
      const pool = near.length ? near : mine;
      if (!pool.length) continue;
      const [x, y] = pool[Math.floor(Math.random() * pool.length)];
      // Each person has their own row of 12 pictures in map-folk.png, in the order they're listed in townsfolk.json
      const f0 = Tf.FOLK.people.indexOf(p) * 12;
      const sprite = this.add.sprite(x * TS + TS / 2, y * TS + TS - 2, 'map-folk', f0).setScale(PX).setOrigin(0.5, 1).setDepth(4.5).setAlpha(0);
      this.tweens.add({ targets: sprite, alpha: 1, duration: 400 });
      this.folk.push({ p, sprite, f0, tx: x, ty: y, facing: 'down', wait: this.folkWait(), moving: false, steps: 0 });
    }
  }

  private folkWait() {
    const [lo, hi] = Tf.FOLK.stepSeconds;
    return (lo + Math.random() * (hi - lo)) * 1000;
  }

  /** Every frame the clock runs: change who is out when a new block of hours starts, and let people take a slow step now and then. */
  private updateFolk(delta: number) {
    const key = `${this.s.day}:${Tf.blockOf(this.s.minutes)}:${this.s.minutes >= Tf.FOLK.hours.until * 60}`;
    if (key !== this.folkKey) {
      this.folkKey = key;
      this.spawnFolk();
    }
    for (const f of this.folk) {
      if (f.moving) continue;
      // Only people near you bother walking about (keeps phones light), and nobody wanders off while you're chatting beside them
      const d = Math.abs(f.tx - this.tx) + Math.abs(f.ty - this.ty);
      if (d > 30 || d <= 1) continue;
      f.wait -= delta;
      if (f.wait > 0) continue;
      f.wait = this.folkWait();
      if (Math.random() < Tf.FOLK.standStillChance) continue;
      const dirs = (Object.keys(DIRS) as Dir[]).filter((dir) => {
        const nx = f.tx + DIRS[dir][0], ny = f.ty + DIRS[dir][1];
        return this.folkTiles.has(ny * COLS + nx) && this.areaAt(nx, ny).id === f.p.town && !this.folkAt(nx, ny) && !(nx === this.tx && ny === this.ty);
      });
      if (!dirs.length) continue;
      const dir = dirs[Math.floor(Math.random() * dirs.length)];
      f.facing = dir;
      f.tx += DIRS[dir][0];
      f.ty += DIRS[dir][1];
      f.moving = true;
      f.steps++;
      f.sprite.setFrame(f.f0 + DIR_ROW[dir] * 3 + (f.steps % 2) + 1);
      this.tweens.add({
        targets: f.sprite, x: f.tx * TS + TS / 2, y: f.ty * TS + TS - 2, duration: MAP.stepMs * 3,
        onComplete: () => { f.moving = false; f.sprite.setFrame(f.f0 + DIR_ROW[dir] * 3); },
      });
    }
  }

  private openCatalog() {
    if (this.overlay || popupOpen(this) || tourOn(this.s)) return;
    showMycopedia(this, this.s);
  }

  // ---------- Tap to walk ----------

  private tapAt(wx: number, wy: number) {
    this.guidedWalk = false; // your own tap takes over from a guided walk
    const x = Math.floor(wx / TS), y = Math.floor(wy / TS);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
    const o = this.objectAt[y][x];
    // Tapping a person: walk up beside them, then tap again (or press the button) to talk
    const who = this.folk.find((f) => f.tx === x && (f.ty === y || f.ty - 1 === y));
    if (who) {
      if (Math.abs(who.tx - this.tx) + Math.abs(who.ty - this.ty) <= 1) {
        this.path = [];
        this.faceFolk(who);
        if (!this.moving) this.talkTo(who);
        return;
      }
      const route = this.findPath([who.tx, who.ty]);
      if (route && route.length > 1) {
        route.pop();
        this.path = route;
        this.pathGoal = undefined;
        this.pathFolk = who;
        const [gx, gy] = route[route.length - 1];
        this.marker.clear().lineStyle(3, C.cream, 0.9).strokeRect(gx * TS + 6, gy * TS + 6, TS - 12, TS - 12);
      } else this.say('You can\'t get there from here.');
      return;
    }
    let goal: [number, number] | undefined;
    let useIt: MapObject | undefined;
    if (o) {
      if (!o.action || !o.door) {
        this.say(o.id.startsWith('block-') ? Roads.signLine(this.s, o.id.slice(6) as Roads.RoadId) : o.id === 'hollis-oak' ? Oak.oakNote(this.s) : o.note ?? (o.label === 'A cottage' ? 'A neighbour\'s cottage. Nobody seems to be home.' : o.label));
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
      // Already standing at it: tapping it again is the deliberate second step, so it opens
      this.pathGoal = undefined;
      this.marker.clear();
      const ready = this.nearby() === useIt;
      this.face(useIt);
      if (ready) this.use(useIt);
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

  /** Which part of the map you're in (the woods, Port Bellows, the coast road, Saltmere). */
  private area() {
    return this.areaAt(this.tx, this.ty);
  }

  private areaAt(px: number, py: number) {
    // A box area (the headland) sits inside another, so check those first
    const box = MAP.areas.find((x) => inBox(x, px, py));
    if (box) return box;
    let a = MAP.areas[0];
    for (const x of MAP.areas) if (x.toX === undefined && px >= x.fromX) a = x;
    return a;
  }

  /** When a shop on the map opens and closes (undefined for buildings with no hours). */
  private hoursFor(o: MapObject): { openHour: number; closeHour: number } | undefined {
    switch (o.action) {
      case 'market': return E.placeHours('market', this.s);
      case 'store': return E.placeHours('store', this.s);
      case 'saltmarket': return T.marketHours('saltmere', this.s);
      case 'cafe': return T.SALT.cafe;
      case 'coop': return T.FERN.market;
      case 'inspector': return T.HOLLIS.office;
      case 'grocer': return T.HOLLIS.grocer;
      case 'feedstore': return T.HOLLIS.feedStore;
      case 'lodge': return T.RIDGE.lodge;
      case 'tradingpost': return T.RIDGE.tradingPost;
      case 'apothecary': return Can.APO;
      default: return undefined;
    }
  }

  /** A red "Closed, opens 8 AM" sign and a dimmed building after hours; an amber "Closes 4 PM" in the last hour. */
  private refreshHoursBadges() {
    const now = this.s.minutes;
    for (const b of this.hoursBadges) {
      const h = this.hoursFor(b.o)!;
      const open = now >= h.openHour * 60 && now < h.closeHour * 60;
      const soon = open && h.closeHour * 60 - now <= 60;
      if (open) b.img.clearTint(); else b.img.setTint(0x8a8fa0);
      if (!open) b.text.setText(`Closed · opens ${G.clockText(h.openHour * 60)}`).setBackgroundColor('#8a2f2fe6').setVisible(true);
      else if (soon) b.text.setText(`Closes ${G.clockText(h.closeHour * 60)}`).setBackgroundColor('#a8721ee6').setVisible(true);
      else b.text.setVisible(false);
    }
  }

  /** Puts a road's blocker on the map: stops walking on its tiles, and draws it (stand-ins drawn in code until art arrives). */
  private addRoadBlock(id: Roads.RoadId) {
    const r = Roads.ROADS[id];
    const parts: Phaser.GameObjects.GameObject[] = [];
    const g = this.add.graphics().setDepth(3);
    parts.push(g);
    const fake: MapObject = { id: `block-${id}`, sprite: '', x: 0, y: 0, w: 1, h: 1, label: r.label, note: r.note };
    const art = { bridge: 'map-bridge-out', toll: 'map-tollgate', farm: 'map-farmgate', rockslide: 'map-rockslide' }[r.look];
    const useArt = this.textures.exists(art);
    if (useArt) {
      // Painted blocker (closed frame) standing on the blocked tile(s); the farm gate and the rockslide are drawn once
      const at = r.look === 'farm' ? [r.blocks[Math.floor(r.blocks.length / 2)]] : r.look === 'rockslide' ? [r.blocks[r.blocks.length - 1]] : r.blocks;
      for (const [bx, by] of at) {
        const sc = r.look === 'farm' || r.look === 'rockslide' ? PX * 1.5 : r.look === 'toll' ? PX * 0.6 : PX;
        parts.push(this.add.image(bx * TS + TS / 2, by * TS + TS, art, 0).setOrigin(0.5, 1).setScale(sc).setDepth(3));
      }
    }
    for (const [bx, by] of r.blocks) {
      this.blocked[by][bx] = true;
      this.objectAt[by][bx] = fake;
      const x = bx * TS, y = by * TS;
      if (useArt) continue;
      if (r.look === 'bridge') {
        // Broken planks, a rope across and a white board
        g.fillStyle(0x4b3322, 1).fillRect(x, y + 6, TS, TS - 12);
        g.fillStyle(0x7a5a3a, 1).fillRect(x + 2, y + 10, 18, 8).fillRect(x + 26, y + 24, 20, 8);
        g.lineStyle(3, 0xd8c79a, 1).lineBetween(x, y + 12, x + TS, y + 16);
        g.fillStyle(0x3a2a20, 1).fillRect(x + 2, y + 4, 4, TS - 8).fillRect(x + TS - 6, y + 4, 4, TS - 8);
      } else if (r.look === 'rockslide') {
        // A heap of grey boulders across the road, with a white board
        g.fillStyle(0x54525a, 1).fillCircle(x + 14, y + 34, 15).fillCircle(x + 34, y + 28, 14).fillCircle(x + 24, y + 14, 12);
        g.fillStyle(0x7a787e, 1).fillCircle(x + 10, y + 30, 8).fillCircle(x + 30, y + 24, 8).fillCircle(x + 22, y + 10, 6);
      } else if (r.look === 'toll') {
        g.fillStyle(0x3a2a20, 1).fillRect(x + 2, y + 2, 6, TS - 4).fillRect(x + TS - 8, y + 2, 6, TS - 4);
        for (let i = 0; i < 4; i++) g.fillStyle(i % 2 ? 0xf2ead8 : 0xb8412e, 1).fillRect(x + 8 + i * 8, y + 16, 8, 10);
      } else {
        g.fillStyle(0x3a2a20, 1).fillRect(x + 2, y, 6, TS).fillRect(x + TS - 8, y, 6, TS);
        g.fillStyle(0x9a6a3a, 1).fillRect(x + 8, y + 8, TS - 16, 5).fillRect(x + 8, y + 22, TS - 16, 5).fillRect(x + 8, y + 36, TS - 16, 5);
        g.lineStyle(3, 0x9a6a3a, 1).lineBetween(x + 8, y + 40, x + TS - 8, y + 8);
      }
    }
    const [lx, ly] = r.blocks[0];
    // The painted bridge carries its own "Bridge out" board
    if (!(useArt && r.look === 'bridge')) parts.push(this.add.text(lx * TS + TS / 2, ly * TS - 4, r.label, {
      fontFamily: SANS, fontSize: '16px', color: hex(C.cream), backgroundColor: '#22302bcc', padding: { x: 5, y: 2 },
    }).setOrigin(0.5, 1).setDepth(3));
    this.roadBlocks[id] = parts;
  }

  /** Every so often: a road whose key you now have opens (and tells you), right where you stand. */
  private refreshRoads() {
    const news = Roads.checkOpenings(this.s);
    // With tips on, the road's milestone card says this, so no second message (it's still in the notebook)
    if (news.length && (!this.s.guide || this.s.guide.off)) this.say(news.join('\n'));
    for (const id of Roads.ROAD_IDS) {
      const parts = this.roadBlocks[id];
      if (!parts || !Roads.roadOpen(this.s, id)) continue;
      for (const [bx, by] of Roads.ROADS[id].blocks) {
        this.blocked[by][bx] = !WALKABLE.has(MAP.rows[by][bx] ?? '.');
        this.objectAt[by][bx] = undefined;
      }
      for (const p of parts) p.destroy();
      delete this.roadBlocks[id];
      saveGame(this.s);
    }
  }

  /** The first time you walk into a town, fast travel to it unlocks. */
  private checkTown() {
    const a = this.area();
    if (this.placeText) this.setPlace(a.name);
    Guide.setHere(a.id);
    // A town welcome (src/data/milestones.json) shows once per game, even in a save that knew the town before the guide
    const welcome = Guide.welcomeFor(this.s, a.id);
    if (welcome) Guide.requestWelcome(welcome.id);
    if (this.s.visited.includes(a.id)) return;
    this.s.visited.push(a.id);
    if (a.id === 'town') {
      G.log(this.s, 'You walked into Port Bellows for the first time. Fast travel is now open at the town signs.');
      if (!welcome) this.say('Welcome to Port Bellows! The market, the general store, and a job board are here.\nFast travel is now open at the town signs.');
    } else if (a.id === 'coast') {
      this.say('The coast road. Sea wind, gulls, and Saltmere somewhere ahead to the east.');
    } else if (a.id === 'headland') {
      G.log(this.s, 'You found the headland, a grassy point above the sea on the coast road.');
      this.say('The headland! Sea grass and wind. Shaggy manes pop up here, more after rain.\nThey melt into ink within hours, so sell them the same day.');
    } else if (a.id === 'saltmere') {
      G.log(this.s, 'You walked the coast road to Saltmere for the first time. Fast travel is now open at the town signs.');
      if (!welcome) this.say('Welcome to Saltmere! A harbour market, and Tess\'s café, where Marge\'s sister cooks. Look for sparkles in the sea grass: mushrooms grow here too.\nFast travel is now open at the town signs.');
    } else if (a.id === 'riverroad') {
      this.say('The river road. Ferns as tall as you, the river talking to itself, and Fernhollow somewhere ahead to the north.');
    } else if (a.id === 'mosswood') {
      G.log(this.s, 'You found the mossy woods across the river from Fernhollow.');
      this.say('The mossy woods! Everything is soft and green. Chanterelles hide in the moss here, more after rain.\nCareful: poisonous jack-o\'-lanterns look a lot like them.');
    } else if (a.id === 'hollisbend') {
      G.log(this.s, 'You walked the road east of Fernhollow into Hollis Bend for the first time. Fast travel is now open at the town signs.');
      if (!welcome) this.say('Welcome to Hollis Bend! Golden fields, red barns, and a grain elevator. The wholesale grocer buys by the crate.\nFast travel is now open at the town signs.');
    } else if (a.id === 'cinderridge') {
      G.log(this.s, 'You climbed the mountain road to Cinder Ridge for the first time. Fast travel is now open at the town signs.');
      if (!welcome) this.say('Welcome to Cinder Ridge! A cold mountain town with a lodge, a trading post, and an old mine.\nFast travel is now open at the town signs.');
    } else if (a.id === 'fernhollow') {
      G.log(this.s, 'You walked the river road to Fernhollow for the first time. Fast travel is now open at the town signs.');
      if (!welcome) this.say('Welcome to Fernhollow! A mill village in the old forest. Otis runs the river co-op in the old mill.\nFast travel is now open at the town signs.');
    }
    saveGame(this.s);
  }

  private use(o: MapObject) {
    if (this.overlay) return;
    if (this.guideDoor && o.door && o.door[0] === this.guideDoor[0] && o.door[1] === this.guideDoor[1]) this.guideDoorUsed = true;
    const hours = this.hoursFor(o);
    if (o.action && (!hours || T.isOpenAt(hours, this.s.minutes))) this.hearClue(o.action);
    switch (o.action) {
      case 'cabin':
        // Walking into the cabin shows the cabin, even if you were last in the shed
        if (!this.s.room || !G.isCabinRoom(this.s.room)) this.s.room = 'shelf';
        this.s.inside = 'cabin';
        saveGame(this.s);
        this.scene.start('Grow', { state: this.s });
        return;
      case 'lamp':
        return this.openLamp(o);
      case 'market':
        return this.openMarket('port_bellows');
      case 'saltmarket':
        return T.saltmere(this.s).permit ? this.openMarket('saltmere') : this.openPermitOffice();
      case 'cafe':
        return this.openCafe();
      case 'roadsign':
        return this.openRoadSign();
      case 'riversign':
        return this.openRiverSign();
      case 'logyard':
        return this.openLogYard();
      case 'coop':
        return T.fernhollow(this.s).member ? this.openMarket('fernhollow') : this.openCoopDesk();
      case 'valleysign':
        return this.openValleySign();
      case 'inspector':
        return this.openInspector();
      case 'grocer':
        return T.hollisbend(this.s).certified ? this.openMarket('hollisbend') : this.openGrocerDesk();
      case 'feedstore':
        return this.openFeedStore();
      case 'ridgesign':
        return this.openRidgeSign();
      case 'lodge':
        return this.openLodge();
      case 'tradingpost':
        return this.openTradingPost();
      case 'mine':
        return this.openMine();
      case 'wick':
        return this.openWick();
      case 'land':
        return this.openLand();
      case 'homebarn':
        if (Yard.workOn(this.s, 'pigbarn')?.what === 'shed') return this.say(Yard.workText(this.s, Yard.workOn(this.s, 'pigbarn')!));
        return Ui.openHomeBarn(this);
      case 'pen':
        return Ui.openPen(this, o.grove!);
      case 'farm':
        return Ui.openFarm(this);
      case 'barn':
        return this.openBarn();
      case 'boat':
        return this.openBoat();
      case 'lab':
        return this.openLab();
      case 'harbour':
        return openHarbour(this);
      case 'terrace':
        return openTerrace(this);
      case 'loft':
        return this.openLoft();
      case 'store':
        return this.openStore();
      case 'jobs':
        return this.openJobs();
      case 'travel':
        return this.openTravel();
      case 'expert':
        return this.openExpert();
      case 'marge':
        return this.openMarge();
      case 'shed':
        return this.openShed(o.id);
      case 'cannery':
        return this.openCannery();
      case 'apothecary':
        return this.openApothecary();
    }
  }

  // ---------- Foraging ----------

  /** Where a box area's mushrooms come up (shaggy manes on the headland, chanterelles in the mossy woods): walkable tiles inside it, off paths, bridges and sand. */
  private boxTiles(id: string): [number, number][] {
    const a = MAP.areas.find((x) => x.id === id);
    if (!a || a.toX === undefined) return [];
    const out: [number, number][] = [];
    for (let y = a.fromY ?? 0; y <= Math.min(ROWS - 1, a.toY ?? ROWS); y++) for (let x = a.fromX; x <= a.toX; x++) {
      const ch = MAP.rows[y][x];
      if (this.isFree(x, y) && ch !== '=' && ch !== 's' && ch !== 'b') out.push([x, y]);
    }
    return out;
  }

  /** Each town's own forage patch (the 'forageBoxes' in map.json): walkable tiles inside its box, off the tile letters it says to skip and off doors. */
  private zoneTiles(): Record<string, [number, number][]> {
    const doors = new Set(MAP.objects.filter((o) => o.door).map((o) => `${o.door![0]},${o.door![1]}`));
    const out: Record<string, [number, number][]> = {};
    for (const [id, b] of Object.entries(MAP.forageBoxes)) {
      out[id] = [];
      for (let y = b.fromY; y <= Math.min(ROWS - 1, b.toY); y++) for (let x = b.fromX; x <= b.toX; x++) {
        if (this.isFree(x, y) && !b.skip.includes(MAP.rows[y][x]) && !doors.has(`${x},${y}`)) out[id].push([x, y]);
      }
    }
    return out;
  }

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
      const boxed = MAP.areas.some((a) => inBox(a, x, y)); // the headland and the north have their own mushrooms
      if (x < MAP.woodsToX && !boxed && ch !== '=' && ch !== 'b' && !doors.has(`${x},${y}`)) out.push([x, y]);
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
    const r: { message: string; bedtime: boolean; speciesId: string; identify?: number } | undefined = Oak.isOakTile(this.tx, this.ty) ? Oak.pickOak(this.s) : F.pick(this.s, this.tx, this.ty);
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
    // The very first wild find: the milestone card ("go see Wren") says it all, so the separate find note stays away
    // (Andrew, 20 Dec: less to read). With tips off, the note shows as before.
    const firstFind = (this.s.stats?.wildPicked ?? 0) === 1 && !!this.s.guide && !this.s.guide.off;
    if (r.identify !== undefined && !r.bedtime) this.showNextOffer(true);
    else if (!firstFind) this.forageNote(r.message, F.recognizes(this.s, r.speciesId) ? artFor(r.speciesId) : undefined);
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
    // Enough wild species in your journal, and Wren writes you a letter for the Fernhollow co-op
    const letter = T.maybeGiveLetter(this.s);
    if (letter) r.lines.push('', letter);
    saveGame(this.s);
    this.text(c, 180, top + 86, r.lines.join('\n'), waiting || letter ? 15 : 17, C.tan, 600);
    c.add(this.add.image(230, top + 450, 'portrait-wren'));
    this.button(c, 350, top + 430, 260, 52, r.bedtime ? 'Head home to bed' : `Thanks, ${f.name}`, () => {
      close();
      if (r.bedtime) this.goToBed(`Midnight. You walk home from ${f.name}'s and fall into bed.`);
    });
    this.refreshHud();
  }

  /** Marge's cottage: where her orders are handed in (Andrew, 20 Dec: not at the market). */
  private openMarge() {
    if (O.activeOrder(this.s)) Guide.mark(this.s, 'went_marge'); // the order card has done its job once you've been to her cottage
    const w = O.ORDERS.cottage;
    const a = O.activeOrder(this.s);
    const { c, close, top } = this.modal(w.name, w.subtitle, 400);
    this.levelNote(c, top, 'port_bellows');
    const bottom = top + 400 - 76;
    if (!a) {
      this.text(c, 190, top + 96, this.s.totalEarned > 0 ? w.noOrder : w.firstSale, 16, C.tan, 580);
      this.button(c, 350, bottom, 260, 56, 'Leave', close);
      return;
    }
    const have = O.gramsReady(this.s, a.cfg);
    this.text(c, 190, top + 96, w.hasOrder, 16, C.tan, 580);
    const status = this.text(c, 190, top + 170, `Order: ${O.orderText(this.s, a.cfg, a.order.dueDay)}.\nYou have ${have} g that counts (grown by you, at the right grade).`, 15, C.cream, 580);
    const deliver = this.button(c, 200, bottom, 300, 56, `Hand over ${a.cfg.grams} g`, () => {
      status.setText(O.deliverOrder(this.s)).setColor(hex(C.amber));
      saveGame(this.s);
      this.refreshHud();
      deliver.setEnabled(false);
    }, C.activity, C.activityEdge);
    deliver.setEnabled(have >= a.cfg.grams);
    this.button(c, 560, bottom, 200, 56, 'Leave', close);
  }

  goToBed(reason: string) {
    // You sleep in the cabin, so wake up looking at it
    if (!this.s.room || !G.isCabinRoom(this.s.room)) this.s.room = 'shelf';
    this.s.inside = 'cabin';
    saveGame(this.s);
    this.scene.start('Grow', { state: this.s, sleepReason: reason });
  }

  // ---------- The boat to the island ----------

  private openBoat(message = '') {
    const s = this.s;
    const ready = Land.canSail(s);
    const { c, close, top } = this.modal(ready ? Isle.W('sailOutTitle') : Isle.W('boatOldTitle'), '', 340);
    const price = Land.LAND.boatRepair;
    if (ready) {
      // What the farm will pay is fixed as you land, so say it before you go
      const first = s.island && Isle.homeFirst(s.island), waits = first && s.journal[first.id]?.bestGrade !== 'A' ? first : undefined;
      const per = Land.nightlyPay(s) ?? Isle.ISLE.mainland.perNight;
      this.text(c, 190, top + 74, `${Isle.W('sailOut', { per, max: Isle.ISLE.mainland.maxNights })}${waits ? `\n\n${Isle.W('sailOutWait', { name: Isle.findConfig(waits).name.toLowerCase() })}` : ''}`, 18, C.tan, 580);
      this.button(c, 200, top + 268, 270, 52, Isle.W('sailOutGo'), () => { saveGame(s); this.scene.start('Island', { state: s }); }, C.button, C.buttonEdge);
      this.button(c, 490, top + 268, 270, 52, Isle.W('stay'), close);
      return;
    }
    this.text(c, 190, top + 70, Isle.W('boatOld'), 17, C.tan, 580);
    // Once you've picked a made-up mushroom, the boat becomes a thing to work toward
    const late = Land.farmOpen(s);
    if (late && s.islandSighted) {
      this.text(c, 190, top + 122, Isle.W('boatNeeds'), 16, C.cream, 580);
      const left = Land.sailChecklist(s).filter((l) => !l.done);
      this.text(c, 190, top + 146, left.slice(0, 3).map((l) => `• ${l.text}`).join('\n') + (left.length > 3 ? '\n• …and more: see Goals in the Mycopedia.' : ''), 14, C.tan, 580);
    }
    if (message) this.text(c, 190, top + 236, message, 15, C.amber, 580);
    if (late && !s.land?.boat) {
      this.button(c, 200, top + 268, 270, 52, Isle.W('boatRepair', { price: price.toLocaleString('en-US') }), () => {
        const msg = Land.repairBoat(s);
        if (s.land?.boat) this.boatImg?.setTexture('island-boat');
        saveGame(s);
        close();
        this.openBoat(msg);
      }, C.button, C.buttonEdge);
      this.button(c, 490, top + 268, 270, 52, Isle.W('stay'), close);
    } else this.button(c, 350, top + 268, 260, 52, 'Leave', close);
  }

  // ---------- The mushroom lab ----------

  /** Wren's lab: the mushroom on her bench, its three steps, and the one thing to do next. */
  openLab(message = '') {
    const s = this.s;
    const p = Lab.onBench(s), bench = Lab.benchText(s, p), act = Lab.nextAction(s, p);
    const { c, close, top } = this.modal(Lab.LAB.title, Lab.LAB.hello, 500);
    c.add(this.add.image(240, top + 148, artFor(p.id)!).setScale(2));
    this.text(c, 176, top + 202, F.speciesName(p.id), 18, C.cream, 140).setX(240).setOrigin(0.5, 0);
    bench.steps.forEach((st, i) => {
      const now = !st.done && (i === 0 || bench.steps[i - 1].done);
      this.text(c, 326, top + 92 + i * 46, `${st.done ? '✔' : '☐'} ${i + 1}. ${st.text}`, 17, st.done ? C.dim : now ? C.cream : C.tan, 450).fitLines(2, 15);
    });
    this.text(c, 190, top + 242, message || bench.says, 17, message ? C.amber : C.tan, 580);
    this.text(c, 190, top + 376, act?.missing && !message ? act.missing : Lab.nextUp(s), 15, act?.missing && !message ? C.amber : C.dim, 580);
    const y = top + 500 - 76;
    if (!act) { this.button(c, 350, y, 260, 56, 'Leave', close); return; }
    this.button(c, 190, y, 340, 56, act.label, () => {
      const said = act.go();
      saveGame(s);
      this.refreshHud();
      close();
      this.openLab(said);
    }, C.button, C.buttonEdge).setEnabled(!act.missing);
    this.button(c, 570, y, 200, 56, 'Leave', close);
  }

  // ---------- Menus ----------

  /** A centred panel that pauses the clock. Returns the container and a close function. */
  modal(title: string, subtitle: string, h = 420) {
    // The menu is placed where the camera is looking, and the camera holds still while it's open.
    // (Tap areas inside a fixed-to-screen container don't line up once the camera has scrolled.)
    const cam = this.cameras.main;
    cam.stopFollow();
    const c = this.add.container(Math.round(cam.scrollX), Math.round(cam.scrollY)).setDepth(20);
    const top = (540 - h) / 2;
    const dim = this.add.rectangle(0, 0, 960, 540, 0x000000, 0.55).setOrigin(0).setInteractive();
    const box = framePanel(this, 150, top, 660, h);
    const t = this.add.text(480, top + 16, title, { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    const sub = this.add.text(480, top + 52, subtitle, { fontFamily: SANS, fontSize: '16px', color: hex(C.tan), align: 'center', wordWrap: { width: 600 } }).setOrigin(0.5, 0).fitLines(2, 13);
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

  /** "Town level 2" in a menu's top-left corner, for the places you sell or deliver to. */
  private levelNote(c: Phaser.GameObjects.Container, top: number, town: TownId) {
    this.text(c, 176, top + 20, `Town level ${townLevel(this.s, town)}`, 14, C.cream, 140);
  }

  button(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, label: string, onPress: () => void, color = C.plain, edge = C.plainEdge) {
    const b = new Button(this, x, y, w, h, label, onPress, color, edge);
    c.add(b);
    return b;
  }

  text(c: Phaser.GameObjects.Container, x: number, y: number, s: string, size = 17, color = C.tan, width = 600) {
    const t = this.add.text(x, y, s, { fontFamily: SANS, fontSize: `${size}px`, color: hex(color), wordWrap: { width } });
    c.add(t);
    return t;
  }

  /**
   * A farmers' market. You see each mushroom you can sell with its picture and how much you have,
   * pick how much of each to sell, and the weight and price add up before you tap Sell
   * (Andrew, 16 Dec). Marge asks for orders at the Port Bellows market; you hand them in at her cottage (openMarge).
   */
  openMarket(m: T.MarketId, page = 0, chosen: Record<string, number> = {}, message = '') {
    const h = T.marketHours(m, this.s);
    const home = m === 'port_bellows';
    const ban = T.buyerBanText(this.s, m); // a failed audit: this buyer has stopped buying for a week
    const open = T.isOpenAt(h, this.s.minutes) && !ban;
    // Marge may have a new order for you (after your first sale). She's only at the Port Bellows market.
    const ask = open && home && !message ? O.maybeOfferOrder(this.s) : undefined;
    if (ask) saveGame(this.s);
    const hint = home && V.signUp(this.s) ? V.signNote() : 'Pick how much of each to sell.';
    const stall = this.s.company && (home || m === 'saltmere') && hint === 'Pick how much of each to sell.' ? `${this.s.company}: open until ${G.clockText(h.closeHour * 60)}. Pick what to sell.` : '';
    const { c, close, top } = this.modal(h.name, open ? stall || `Open today until ${G.clockText(h.closeHour * 60)}. ${hint}` : ban ?? `Closed right now. Open ${T.hoursOf(h)}.`, 520);
    const reopen = (p: number, ch: Record<string, number>, msg = '') => {
      close();
      this.openMarket(m, p, ch, msg);
    };
    // Town level (Q-55): selling here helps the town grow, and a bigger town buys more
    const lv = townProgress(this.s, m);
    this.text(c, 176, top + 20, `Town level ${lv.level}`, 14, C.cream, 140);
    c.add(this.add.rectangle(176, top + 44, 100, 8, C.track, 1).setOrigin(0, 0.5));
    c.add(this.add.rectangle(176, top + 44, lv.to ? Math.max(2, 100 * (lv.xp - lv.from) / (lv.to - lv.from)) : 100, 8, C.gold, 1).setOrigin(0, 0.5));
    const catchUp = T.catchUpBonus(this.s, m);
    const percent = (n: number) => String(Math.round(n * 100));
    if (catchUp) this.text(c, 176, top + 52, LEVELS.catchUp.tag.replace('{percent}', percent(catchUp)), 13, C.gold, 140);
    const catchUpWords = catchUp ? LEVELS.catchUp.now.replace('{town}', LEVELS.names[m]).replace('{percent}', percent(catchUp))
      : LEVELS.catchUp.towns.includes(m) ? LEVELS.catchUp.about.replace('{percent}', percent(LEVELS.catchUp.perLevel)) : '';
    const lvZone = this.add.zone(170, top + 16, 112, catchUp ? 54 : 34).setOrigin(0).setInteractive({ useHandCursor: true });
    lvZone.on('pointerup', () => showPopup(this, `Town level ${lv.level}`, lv.to
      ? `Selling here and delivering orders here helps the town grow. $${lv.xp.toLocaleString('en-US')} so far; level ${lv.level + 1} at $${lv.to.toLocaleString('en-US')}.\n\nEach level, the market buys 25% more at full price${m === 'hollisbend' ? ' and the grocer pays 2% more' : ''}.${catchUpWords ? `\n\n${catchUpWords}` : ''}`
      : 'This town is as big as it gets. Thanks to you!'));
    c.add(lvZone);
    const crate = m === 'hollisbend' ? T.HOLLIS.grocer.crateGrams : 0; // the wholesale grocer buys whole crates only
    const groups = E.sellGroups(this.s, m);
    // (everything in the basket is sellable; orders only trigger a warning, see below)
    for (const k of Object.keys(chosen)) if (!groups.some((g) => g.key === k)) delete chosen[k];
    const PER = 4;
    const pages = Math.max(1, Math.ceil(groups.length / PER));
    page = Math.min(page, pages - 1);
    const STEP = crate || 100;

    if (!groups.length) {
      this.text(c, 190, top + 96, crate ? `You have no grown mushrooms to sell. ${T.HOLLIS.grocer.wildNote}` : this.s.basket.length
        ? 'Everything in your basket is kept back for an order.'
        : 'Your basket is empty. Grow and harvest some mushrooms, then bring them here.', 16, C.tan, 580);
    }
    groups.slice(page * PER, page * PER + PER).forEach((g, k) => {
      const y = top + 84 + k * 66;
      const pick = chosen[g.key] ?? 0;
      // A thin row background, the mushroom's picture, its name and how much you have
      c.add(this.add.rectangle(176, y - 4, 608, 60, 0x000000, 0.18).setOrigin(0));
      const art = artFor(g.speciesId);
      if (art && this.textures.exists(art)) c.add(this.add.image(206, y + 26, art).setScale(1));
      c.add(this.add.zone(176, y - 4, 330, 60).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => this.showPrices(g, m)));
      const left = T.demandLeft(this.s, m, g.speciesId);
      this.text(c, 240, y - 4, `${g.name} · grade ${g.gradeText ?? g.grade}`, 17, C.cream, 270).fitLines(1, 13);
      const crates = crate ? Math.floor(g.grams / crate) : 0;
      const maxPick = crate ? crates * crate : g.grams;
      const limit = crate ? (crates ? `${crates} crate${crates === 1 ? '' : 's'}, ${Math.round(T.HOLLIS.grocer.priceFactor * 100)}% pay, no limit` : `not a full crate yet (${T.kg(crate)} each)`) : '';
      const melt = g.meltsIn === undefined ? '' : meltText(g.speciesId, g.meltsIn);
      const surge = T.surgeFactor(this.s, m, g.speciesId);
      const crowd = m === 'saltmere' ? Harbour.todayBoost(this.s, g.lots[0]) : 1; // the festival and the evening crowd
      const comeback = m === 'saltmere' && Harbour.comeback(this.s).price ? `pays ${Math.round(Harbour.comeback(this.s).price * 100)}% more here` : ''; // the harbour jobs, for good
      const hot = surge > 1 ? `in demand, ${surge}x today!` : crowd > 1 ? `pays ${Math.round((crowd - 1) * 100)}% more ${Harbour.festivalOn(this.s) ? 'today' : 'this evening'}!` : '';
      this.text(c, 240, y + 38, [`You have ${T.kg(g.grams)}`, hot || melt || limit || comeback].filter(Boolean).join(' · '), 13, hot || melt ? C.amber : C.tan, 270).fitLines(1, 11);
      this.priceBar(c, 240, y + 18, 262, g.grams, left === undefined || crate ? g.grams : Math.min(left, g.grams), pick, E.priceTag(this.s, m, g.lots[0]));
      const set = (v: number) => reopen(page, { ...chosen, [g.key]: Math.max(0, Math.min(maxPick, v)) }, message);
      // "Full" = the most the market pays full price for today (what's left of its demand), never more than you have
      const fullPick = crate || left === undefined ? maxPick : Math.min(maxPick, Math.floor(left));
      this.button(c, 514, y + 4, 44, 44, '−', () => set(pick - STEP)).setEnabled(open && pick > 0);
      if (pick) c.add(this.add.text(584, y + 38, `$${E.priceChoice(this.s, m, [g], { [g.key]: pick }).value}`, { fontFamily: SANS, fontSize: '17px', color: hex(C.gold) }).setOrigin(0.5));
      c.add(this.add.text(584, y + (pick ? 16 : 26), crate ? `${pick / crate} crate${pick / crate === 1 ? '' : 's'}` : T.kg(pick), { fontFamily: SANS, fontSize: crate ? '13px' : '17px', color: hex(pick ? C.cream : C.dim) }).setOrigin(0.5));
      // Steps of 100 g, but the last step takes whatever is left (so 250 g can all be sold)
      this.button(c, 612, y + 4, 44, 44, '+', () => set(pick + STEP > maxPick ? maxPick : pick + STEP)).setEnabled(open && pick < maxPick);
      this.button(c, 662, y + 4, 56, 44, 'Full', () => set(fullPick)).setEnabled(open && fullPick > 0 && pick !== fullPick);
      this.button(c, 724, y + 4, 60, 44, pick >= maxPick && maxPick > 0 ? 'None' : 'All', () => set(pick >= maxPick ? 0 : maxPick)).setEnabled(open && maxPick > 0);
    });
    if (pages > 1) {
      this.text(c, 190, top + 352, `Page ${page + 1} of ${pages}`, 14, C.dim);
      this.button(c, 600, top + 344, 84, 34, 'Back', () => reopen(page - 1, chosen, message)).setEnabled(page > 0);
      this.button(c, 692, top + 344, 84, 34, 'More', () => reopen(page + 1, chosen, message)).setEnabled(page < pages - 1);
    }

    // The order line, then what you've picked, then any message
    let y = top + (pages > 1 ? 384 : 350);
    const a = O.activeOrder(this.s);
    let orderLine: Phaser.GameObjects.Text | undefined;
    const tess = T.weeklyOrder(this.s) ?? Lab.plateOrder(this.s);
    if (home && a) {
      orderLine = this.text(c, 190, y, `📋 ${a.cfg.from}'s order: ${O.orderText(this.s, a.cfg, a.order.dueDay)}. Take it to her cottage by the harbour. You can still sell it here, but you'll be warned.`, 14, C.cream, 590);
    } else if (home && this.s.totalEarned === 0) {
      orderLine = this.text(c, 190, y, 'Marge, at the next stall, sometimes needs mushrooms for special occasions. Make your first sale and she might ask.', 14, C.cream, 590);
    } else if (m === 'hollisbend') {
      const k = T.contract(this.s);
      orderLine = this.text(c, 190, y, T.contractOffer(this.s) ? `📋 ${T.offerText(this.s, 'offerLine')}` : k ? `📋 Gus's contract: ${T.contractText(this.s)}. You have ${T.kg(T.contractGramsReady(this.s))} of ${T.kg(k.crates * crate)}; its share is kept back.` : `📋 ${T.HOLLIS.contract.none}${T.contractStreak(this.s) ? ` Contracts in a row: ${T.contractStreak(this.s)}.` : ''}`, 14, C.cream, 590);
    } else if (m === 'cinderridge' && Sig.menuOrder(this.s)) {
      orderLine = this.text(c, 190, y, `📋 ${T.RIDGE.lodge.owner}'s tasting menu is due ${Sig.SIG.weekly.dueWeekday}; its share is kept back. Hand it in under Bea's menu.`, 14, C.cream, 590);
    } else if (m === 'cinderridge') {
      const lm = T.RIDGE.lodge.market;
      orderLine = this.text(c, 190, y, `🍽 ${T.RIDGE.lodge.owner} pays ${lm.priceFactor}x the normal price, but only for ${T.kg(lm.fullGrams)} of each kind a day. Wild and rare finds pay ${Math.round(lm.rareBonus * 100)}% more.`, 14, C.cream, 590);
    } else if (m === 'fernhollow') {
      orderLine = this.standingText(c, 190, y);
    } else if (a || tess) {
      orderLine = this.text(c, 190, y, `📋 Open orders (${[a ? `${a.cfg.from} in Port Bellows` : '', tess ? 'Tess at the café' : ''].filter(Boolean).join(', ')}) need some of your mushrooms. You'll be warned if you sell too many.`, 14, C.cream, 590);
    }
    if (orderLine) y += orderLine.height + 6;
    const total = E.priceChoice(this.s, m, groups, chosen);
    const cheap = total.cheapGrams > 0 ? ` (${T.kg(total.cheapGrams)} of it past what this market wants today, at ${Math.round(T.TOWNS.overflowFactor * 100)}%)` : '';
    // Selling is always allowed, but say so when it leaves too little for an open order
    const risky = open ? E.orderShortfalls(this.s, m, groups, chosen) : [];
    const warnText = risky.map((r) => `Careful: if you sell this, you'll be ${r.missing} g short of ${r.from}'s order (${r.needGrams} g of ${G.species(r.speciesId).name.toLowerCase()}).`).join('\n');
    const msg = message || ask || '';
    if (warnText && !message) {
      const w = this.text(c, 190, y, warnText, 15, C.red, 590);
      y += w.height + 4;
    }
    this.text(c, 190, y, msg || (total.grams ? `Selling ${T.kg(total.grams)} for $${total.value}${cheap}.` : crate ? T.HOLLIS.grocer.wildNote : ""), 14, msg ? C.amber : C.tan, 590).fitLines(Math.max(1, Math.floor((top + 446 - y) / 18)));

    const bottom = top + 520 - 70;
    this.button(c, 176, bottom, 220, 54, total.grams ? (risky.length ? `Sell anyway $${total.value}` : `Sell for $${total.value}`) : 'Sell', () => {
      const r = E.sellChosen(this.s, m, chosen);
      saveGame(this.s);
      this.refreshHud();
      reopen(0, {}, r);
    }, risky.length ? C.danger : C.button, risky.length ? C.dangerEdge : C.buttonEdge).setEnabled(open && total.grams > 0);
    // Everything the market sells you (straw from Dell's hay cart for now) lives behind one Shop button (Andrew, 20 and 21 Dec)
    if (home) this.button(c, 404, bottom, 216, 54, 'Shop', () => { close(); this.openMarketBuy(); }, C.activity, C.activityEdge).setData('tour', 'shop');
    if (m === 'hollisbend') {
      const k = T.contract(this.s);
      if (T.contractOffer(this.s)) this.button(c, 404, bottom, 216, 54, 'Pick contract', () => { close(); this.openContractPick(); }, C.activity, C.activityEdge).setEnabled(open);
      else this.button(c, 404, bottom, 216, 54, k ? `Deliver: $${T.contractPay(this.s)}` : 'Deliver contract', () => {
        const r = T.deliverContract(this.s);
        saveGame(this.s);
        this.refreshHud();
        reopen(0, {}, r);
      }, C.activity, C.activityEdge).setEnabled(open && !!k && T.contractGramsReady(this.s) >= k.crates * crate);
    }
    if (m === 'fernhollow') {
      this.button(c, 402, bottom, 112, 54, 'Shop', () => { close(); this.openCoopShop(); }, C.activity, C.activityEdge);
      this.button(c, 520, bottom, 148, 54, 'Compost', () => { close(); this.openCompostSale('coop'); }, C.activity, C.activityEdge);
      this.button(c, 674, bottom, 110, 54, 'Leave', close);
      return;
    }
    if (m === 'cinderridge') this.button(c, 404, bottom, 216, 54, Sig.onTheMenu(this.s) ? "Bea's menu" : "Bea's trust", () => { close(); Ui.openLodgeDesk(this); }, C.activity, C.activityEdge);
    this.button(c, 628, bottom, 156, 54, 'Leave', close).setData('tour', 'leave');
  }

  /** Gus's offer: his mushrooms side by side, with what helps you choose (Q-86). */
  openContractPick() {
    const s = this.s;
    const o = T.contractOffer(s);
    if (!o) return;
    const { c, close, top } = this.modal(T.HOLLIS.contract.pickTitle, T.offerText(s, 'pickAsk'), 430);
    const back = (msg = '') => { close(); this.openMarket('hollisbend', 0, {}, msg); };
    const W = 292, gap = 16, left = 480 - (o.speciesIds.length * (W + gap) - gap) / 2;
    o.speciesIds.forEach((id, i) => {
      const x = left + i * (W + gap), y = top + 92;
      const info = T.contractChoice(s, id);
      c.add(this.add.rectangle(x, y, W, 256, 0x000000, 0.18).setOrigin(0));
      const art = artFor(id);
      if (art) c.add(this.add.image(x + 44, y + 40, art).setDisplaySize(64, 64));
      this.text(c, x + 86, y + 16, G.species(id).name, 19, C.cream, W - 96);
      this.text(c, x + 86, y + 42, `$${info.pay} at grade A`, 16, C.gold, W - 96);
      this.text(c, x + 16, y + 80, `${T.kg(info.need)} by ${info.due}`, 16, C.cream, W - 32);
      this.text(c, x + 16, y + 105, `In your basket: ${T.kg(info.have)}`, 16, C.tan, W - 32);
      this.text(c, x + 16, y + 130, `Growing: ${info.growing} pack${info.growing === 1 ? '' : 's'}`, 16, C.tan, W - 32);
      this.text(c, x + 16, y + 155, `New packs: ${info.days} days to first pick`, 16, C.tan, W - 32);
      this.button(c, x + 16, y + 192, W - 32, 50, 'Pick this one', () => {
        const msg = T.pickContract(s, id);
        saveGame(s);
        back(msg);
      }, C.button, C.buttonEdge);
    });
    this.button(c, 380, top + 362, 200, 50, 'Decide later', () => back());
  }

  /**
   * The price bar (Andrew, 30 Dec: show exactly what a market pays). The whole bar is what you have of a mushroom. The gold part
   * sells at today's full price, and the rust part is more than this market wants today, at the lower price. It fills as you pick.
   */
  private priceBar(c: Phaser.GameObjects.Container, x: number, y: number, w: number, have: number, full: number, pick: number, tag: { full: number; plenty: number }) {
    const h = 19, least = 58; // each part stays wide enough for its price
    const fullW = full <= 0 ? 0 : full >= have ? w : Phaser.Math.Clamp(Math.round((w * full) / have), least + 44, w - least);
    const g = this.add.graphics();
    c.add(g);
    const part = (px: number, pw: number, share: number, dull: number, bright: number, words: string) => {
      if (pw <= 0) return;
      g.fillStyle(dull, 1).fillRect(px, y, pw, h);
      g.fillStyle(bright, 1).fillRect(px, y, Math.round(pw * share), h);
      c.add(this.add.text(px + pw / 2, y + h / 2, words, { fontFamily: SANS, fontSize: '14px', color: '#ffffff', stroke: '#1c1208', strokeThickness: 3 }).setOrigin(0.5));
    };
    part(x, fullW, full > 0 ? Math.min(1, pick / full) : 0, 0x5c4a1c, 0xc08a1e, `${E.priceText(tag.full)} per 100 g`);
    part(x + fullW, w - fullW, have > full ? Phaser.Math.Clamp((pick - full) / (have - full), 0, 1) : 0, 0x47241a, 0xa8452a, fullW ? E.priceText(tag.plenty) : `${E.priceText(tag.plenty)} per 100 g`);
    g.lineStyle(1, C.cream, 0.55).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (fullW && fullW < w) g.fillStyle(C.cream, 1).fillRect(x + fullW - 1, y - 2, 2, h + 4);
  }

  /** Tapping a mushroom at a market: what every market you can sell at pays for it today. */
  private showPrices(g: E.SellGroup, here: T.MarketId) {
    const s = this.s, lot = g.lots[0];
    const can: T.MarketId[] = ['port_bellows', ...(T.saltmere(s).permit ? ['saltmere' as const] : []), ...(T.fernhollow(s).member ? ['fernhollow' as const] : []),
      ...(T.hollisbend(s).certified ? ['hollisbend' as const] : []), ...(T.lodgeSupplier(s) && s.towns?.cinderridge?.mineLease ? ['cinderridge' as const] : [])];
    const lines = can.filter((m) => E.sellGroups(s, m).some((k) => k.speciesId === g.speciesId)).map((m) => {
      const tag = E.priceTag(s, m, lot), left = m === 'hollisbend' ? undefined : T.demandLeft(s, m, g.speciesId);
      const pay = left === undefined ? `${E.priceText(tag.full)}, ${m === 'hollisbend' ? 'whole crates, ' : ''}no limit`
        : left > 0 ? `${E.priceText(tag.full)} for the first ${T.kgFine(left)}, then ${E.priceText(tag.plenty)}` : `${E.priceText(tag.plenty)}, because it's had plenty`;
      return `${LEVELS.names[m]}${m === here ? ' (here)' : ''}: ${pay}`;
    });
    showPopup(this, `${g.name}, grade ${g.grade}`, `Today's prices for 100 g:\n${lines.join('\n')}\n\nA market wants only so much of each mushroom. Past that, it pays half. It wants more again each morning, so spread your sales around, or grow more kinds.`);
  }

  /** The co-op standing line (rank, points, next rank). Tap it to see what each rank gives. */
  private standingText(c: Phaser.GameObjects.Container, x: number, y: number) {
    // The rank badge (ui-coop-ranks art #69: member, bronze, silver, gold) sits left of the words.
    // Shown at its real 24px here (not 2x), so the line stays short enough for a full sell screen.
    const frame = Math.max(0, Rank.RANKS.list.findIndex((r) => r.id === Rank.rank(this.s).id));
    const badge = this.add.image(x + 12, y, 'ui-coop-ranks', frame).setOrigin(0.5, 0);
    c.add(badge);
    const t = this.text(c, x + 30, y, `${Rank.standingLine(this.s)}  ⓘ`, 14, C.gold, 560);
    // Pad the words so the line is as tall as the badge, centred beside it
    const pad = Math.max(0, Math.ceil((24 - t.height) / 2));
    t.setPadding(0, pad, 0, pad);
    badge.setY(y + Math.max(0, (t.height - 24) / 2));
    t.setInteractive({ useHandCursor: true }).on('pointerup', () => showPopup(this, 'Co-op standing', `${Rank.RANKS.words.about}\n\n${Rank.ranksTable()}`));
    return t;
  }

  /** The Fernhollow river co-op shop (members): the same kits, guides and gear as the general store. */
  private openCoopShop(tab = 0, page = 0, message = '') {
    const h = T.FERN.market;
    const open = T.isOpenAt(h, this.s.minutes);
    const stock = E.storeItems(this.s);
    const groups = STORE_TABS.map((g) => ({ label: g.label, items: stock.filter((i) => g.kinds.includes(i.kind)) })).filter((g) => g.items.length);
    this.shopPanel({
      title: `${h.name}: shop`,
      subtitle: open ? `"${T.FERN.owner} has it all in the back."` : `Closed right now. Open ${T.hoursOf(h)}.`,
      groups, tab, page, message, canBuy: open, buyWord: () => 'Add', ownedWord: () => 'Owned', where: 'coop', cart: true,
      reopen: (t, p, m) => this.openCoopShop(t, p, m),
    });
  }

  /** The Shop list at the Port Bellows market. Rows come from src/data/marketBuy.json; each opens its stall. */
  private openMarketBuy() {
    const B = marketBuy;
    const { c, close, top } = this.modal(B.title, B.subtitle, 360);
    const price = (t: string) => t.replace('{price}', String(G.HOMEMADE.farmer.strawPrice));
    B.items.slice(0, 3).forEach((it, k) => {
      const y = top + 84 + k * 80;
      c.add(this.add.rectangle(176, y - 4, 608, 72, 0x000000, 0.18).setOrigin(0));
      this.text(c, 192, y, it.name, 18, C.cream, 420);
      this.text(c, 192, y + 24, `${it.from}. ${price(it.text)}`, 14, C.tan, 420).fitLines(2);
      this.button(c, 640, y + 6, 130, 48, 'Open', () => {
        close();
        if (it.stall === 'hay') this.openHayCart();
      }, C.button, C.buttonEdge).setData('tour', it.stall);
    });
    // The visiting stall sits under the regular rows: a different seller every day
    const v = V.visitor(this.s.day);
    const y = top + 84 + Math.min(B.items.length, 3) * 80;
    c.add(this.add.rectangle(176, y - 4, 608, 72, 0x000000, 0.18).setOrigin(0));
    c.add(this.add.image(208, y + 32, 'ui-stall', v.art));
    this.text(c, 244, y, V.STALL_TEXT.rowName.replace('{item}', v.item), 18, C.gold, 380);
    this.text(c, 244, y + 24, `${v.stall}. ${V.rowText(v)}`, 14, C.tan, 380).fitLines(2);
    this.button(c, 640, y + 6, 130, 48, 'Open', () => { close(); this.openVisitor(); }, C.button, C.buttonEdge);
    this.button(c, 630, top + 270, 150, 54, 'Back', () => { close(); this.openMarket('port_bellows'); }).setData('tour', 'back');
  }

  /** Today's visiting stall at the Port Bellows market (src/data/stall.json). */
  private openVisitor(message = '') {
    const s = this.s;
    const v = V.visitor(s.day);
    const sup = G.supplies(s);
    const block = V.stallBlock(s);
    const { c, close, top } = this.modal(v.stall, V.stallOpen(s) ? v.hello : V.STALL_TEXT.closed.replace('{seller}', v.seller), 360);
    c.add(this.add.image(180, top + 96, 'portraits-stall', v.art).setOrigin(0).setScale(ART_SCALE));
    c.add(this.add.image(344, top + 112, 'ui-stall', v.art));
    const name = v.item.replace(/^an? /, '');
    this.text(c, 376, top + 101, `${name[0].toUpperCase()}${name.slice(1)}  ·  $${v.price}`, 19, C.cream, 390);
    const have = v.id === 'coffee' ? ` You have ${sup.coffee ?? 0}, and $${s.money}.` : ` You have $${s.money}.`;
    this.text(c, 320, top + 138, `${V.aboutText(v)}${have}`, 15, C.tan, 450).fitLines(3);
    this.text(c, 320, top + 198, message || block || '', 15, C.amber, 450).fitLines(2);
    this.text(c, 190, top + 240, V.STALL_TEXT.tomorrow.replace('{item}', V.visitor(s.day + 1).item), 14, C.dim, 420);
    this.button(c, 190, top + 270, 220, 54, `Buy  ($${v.price})`, () => {
      const r = V.buyFromStall(s);
      saveGame(s);
      this.refreshHud();
      close();
      this.openVisitor(r);
    }, C.button, C.buttonEdge).setEnabled(!block);
    this.button(c, 630, top + 270, 150, 54, 'Back', () => { close(); this.openMarketBuy(); });
  }

  /** Dell Pruitt's hay cart at the Port Bellows market: straw bundles for home-made bags. */
  private openHayCart(message = '') {
    const f = G.HOMEMADE.farmer;
    const s = this.s;
    const sup = G.supplies(s);
    const open = H.hayCartOpen(s);
    const { c, close, top } = this.modal(f.stall, open ? f.hello : `${f.name} has packed up for the day. Back during market hours.`, 360);
    this.text(c, 190, top + 100, `Straw bundle  ·  $${f.strawPrice} each`, 19, C.cream);
    this.text(c, 190, top + 130, `You have ${sup.straw} bundle${sup.straw === 1 ? '' : 's'} and ${sup.strawBags} straw bag${sup.strawBags === 1 ? '' : 's'}, and $${s.money}. At home, Prep the next batch turns each bundle into a straw bag. Add grain spawn from the general store to start a home-made bag.`, 15, C.tan, 580);
    this.text(c, 190, top + 214, message, 15, C.amber, 430).fitLines(2);
    const reopen = (m: string) => { close(); this.openHayCart(m); };
    const room = f.maxCarry - sup.straw;
    for (const [k, n] of [1, 3].entries()) {
      this.button(c, 190 + k * 200, top + 270, 190, 54, `Buy ${n}  ($${n * f.strawPrice})`, () => {
        const r = H.buyStraw(s, n);
        saveGame(s);
        this.refreshHud();
        reopen(r);
      }, C.button, C.buttonEdge).setEnabled(open && room >= n && s.money >= n * f.strawPrice).setData('tour', n === 1 ? 'buy' : '');
    }
    this.button(c, 630, top + 270, 150, 54, 'Back', () => { close(); this.openMarket('port_bellows'); }).setData('tour', 'back');
    this.button(c, 630, top + 200, 150, 54, 'Sell compost', () => { close(); this.openCompostSale('dell'); }, C.activity, C.activityEdge);
  }

  /**
   * Selling rich compost (from tending the heap). Dell Pruitt at his hay cart pays more but only takes a couple of scoops a day;
   * the Fernhollow co-op pays less but takes more (Andrew, 20 Dec).
   */
  private openCompostSale(who: 'dell' | 'coop', message = '') {
    const s = this.s;
    const b = G.HOMEMADE.compostBuyers[who];
    const sup = G.supplies(s);
    const open = H.compostBuyerOpen(s, who);
    const left = H.compostRoom(s, who);
    const { c, close, top } = this.modal(who === 'dell' ? `${b.name}: compost` : `${b.name}: compost`, open
      ? (who === 'dell' ? '"Good dark compost! My tomatoes will love it. Only need a couple of scoops, mind."' : '"We take compost by the bucket for the community garden. Fair price, not fancy."')
      : `${b.name} is closed right now.`, 360);
    this.text(c, 190, top + 100, `Rich compost  ·  $${b.pricePerScoop} a scoop`, 19, C.cream);
    this.text(c, 190, top + 130, `You have ${sup.compost} scoop${sup.compost === 1 ? '' : 's'}. ${b.name} will take ${Math.max(0, left)} more today. Tip: spread compost under cremini trays in the barn first. They give the biggest harvests.`, 15, C.tan, 580);
    this.text(c, 190, top + 214, message, 15, C.amber, 580).fitLines(2);
    const reopen = (msg: string) => { close(); this.openCompostSale(who, msg); };
    for (const [k, n] of [1, 2].entries()) {
      this.button(c, 190 + k * 200, top + 270, 190, 54, `Sell ${n}  ($${n * b.pricePerScoop})`, () => {
        const r = H.sellCompost(s, who, n);
        saveGame(s);
        this.refreshHud();
        reopen(r);
      }, C.button, C.buttonEdge).setEnabled(open && sup.compost >= n && left >= n);
    }
    this.button(c, 630, top + 270, 150, 54, 'Back', () => { close(); if (who === 'dell') this.openHayCart(); else this.openMarket('fernhollow'); });
  }

  /** The general store, with its items grouped into tabs by type. */
  private openStore(tab = 0, page = 0, message = '') {
    Guide.mark(this.s, 'went_store');
    const open = E.isOpen('store', this.s);
    const stock = E.storeItems(this.s);
    const groups = STORE_TABS.map((g) => ({ label: g.label, items: stock.filter((i) => g.kinds.includes(i.kind)) })).filter((g) => g.items.length);
    this.shopPanel({
      title: G.ECON.store.name,
      subtitle: open ? '"Morning! What can I get you?"' : `Closed right now. Open ${E.hoursText('store', this.s)}.`,
      groups, tab, page, message, canBuy: open, buyWord: () => 'Add', ownedWord: () => 'Owned', cart: true,
      reopen: (t, p, m) => this.openStore(t, p, m),
    });
  }

  /** One of your sheds: rebuild the old one, add racks (each makes the shed longer), or go inside to grow. */
  private openShed(id = 'shed', tab = 0, page = 0, message = '') {
    const s = this.s, first = id === 'shed', name = Yard.shedName(id);
    const work = Yard.workOn(s, id);
    if (work?.what === 'shed') return this.say(Yard.workText(s, work));
    const open = s.owned.includes(first ? 'shed_roof' : id);
    const items = G.ECON.shop.filter((i) => i.soldAt === id);
    const at = Yard.shedState(s, id);
    const ground = !open ? '' : at.crowded ? ' It touches another building, so mold is likelier.' : at.damp ? ' Damp ground: less misting, a little more mold.' : '';
    this.shopPanel({
      title: open ? `${name} · ${Yard.racksDone(s, id)} of ${Yard.MAX_RACKS} racks` : name,
      subtitle: work ? Yard.workText(s, work) : !open ? 'Your uncle\'s old shed. The roof sags, but the bones are good.' : `Every rack makes it longer. Gear is sold at the general store.${ground}`,
      groups: [{ label: 'Repairs and racks', items }], tab, page, message, canBuy: true, buyWord: () => 'Build', ownedWord: () => 'Done',
      reopen: (t, p, m) => { if (m) this.scene.restart({ state: s, at: id, say: m }); else this.openShed(id, t, p); },
      // The first shed: you choose where it goes
      onBuy: (item) => { if (item.id !== 'shed_roof') return false; this.openLand('shed'); return true; },
      extra: {
        label: 'Go inside', enabled: open, onPress: () => {
          s.room = id;
          s.inside = id as typeof s.inside;
          saveGame(s);
          this.scene.start('Grow', { state: s });
        },
      },
    });
  }

  /** The board by your cabin: your land from above, to place buildings, move them, and buy more woods. */
  private openLand(place?: string) {
    saveGame(this.s);
    this.scene.start('Yard', { state: this.s, place });
  }

  /**
   * A shop menu: tabs along the top (one per type of thing), four items per page,
   * Back and More to page through, and Leave. Buying reopens it so new unlocks show.
   */
  /** What's in the shopping basket at the general store or co-op: item id to how many (Andrew, 20 Dec). Emptied on leaving. */
  private cart: Record<string, number> = {};
  /** The building last picked on a shop's Gear tab (storeGear.json), so buying doesn't jump you back to the cabin. */
  private gearAt = '';

  private shopPanel(o: {
    title: string; subtitle: string; groups: { label: string; items: ShopItem[] }[]; tab: number; page: number; message: string;
    canBuy: boolean; buyWord: (item: ShopItem) => string; ownedWord: (item: ShopItem) => string; reopen: (tab: number, page: number, message?: string) => void;
    extra?: { label: string; enabled: boolean; onPress: () => void }; where?: 'store' | 'coop'; cart?: boolean;
    onBuy?: (item: ShopItem) => boolean; // true = this screen handles buying it (choosing where a shed goes)
  }) {
    const s = this.s;
    // Nothing left to buy or build here? Skip the menu and just go in (Andrew, 19 Dec).
    // Items still locked behind a town level or another item count as nothing available; fresh visits only, so a purchase message is never skipped.
    if (o.extra?.enabled && !o.message) {
      const anything = o.groups.some((g) => g.items.some((i) => !E.alreadyOwned(s, i) && !E.missingRequirement(s, i) && !E.needsCertificate(s, i) && !E.townLevelLock(s, i) && !E.kitLock(s, i)));
      if (!anything) { o.extra.onPress(); return; }
    }
    if (!o.cart) this.cart = {};
    const cart = this.cart;
    const cartLines = () => Object.entries(cart).filter(([, n]) => n > 0).map(([id, n]) => ({ item: E.shopItem(id)!, n })).filter((l) => l.item);
    const cartTotal = () => cartLines().reduce((sum, l) => sum + l.item.price * l.n, 0);
    const repeatable = (i: ShopItem) => i.kind === 'kit' || i.kind === 'spawn' || i.kind === 'feed';
    const haveOf = (i: ShopItem) => (i.kind === 'feed' ? Tr.feedBin(s) : i.kind === 'kit' ? s.kitStock[i.speciesId ?? 'pearl_oyster'] ?? 0 : i.kind === 'spawn' ? G.supplies(s).spawn[i.speciesId ?? 'pearl_oyster'] ?? 0 : 0);
    // One-time items leave the shelf once bought (Andrew, 20 Dec); kits and spawn stay. Tabs with nothing left disappear too.
    const left = o.groups.map((g) => ({ ...g, items: g.items.filter((i) => !E.alreadyOwned(s, i)) })).filter((g) => g.items.length);
    const groups = left.length ? left : o.groups.slice(0, 1).map((g) => ({ ...g, items: [] as ShopItem[] }));
    const tab = Math.max(0, Math.min(o.tab, groups.length - 1));
    const perPage = 3; // three roomy rows, so words fit at a size a phone can read (20 Dec)
    // The Gear tab is sorted by building (Andrew, 2 Jan): with more than one, a dropdown in the corner picks it, and
    // what you own stays on the list, at the bottom of its building
    const isGear = groups[tab]?.items.some((i) => i.kind === 'gear') ?? false;
    const gear = isGear ? o.groups.flatMap((g) => g.items).filter((i) => i.kind === 'gear') : [];
    const buildings = SG.gearBuildings(gear);
    const at = (buildings.find((b) => b.id === this.gearAt) ?? buildings[0])?.id;
    const items = isGear ? SG.gearIn(s, gear, at) : groups[tab]?.items ?? [];
    const pages = Math.max(1, Math.ceil(items.length / perPage));
    const page = Math.max(0, Math.min(o.page, pages - 1));
    const n = G.kitsTotal(s);
    const { c, close, top } = this.modal(o.title, `${o.subtitle}  ·  You have $${s.money} and ${n} kit${n === 1 ? '' : 's'} at home.`, 520);
    // With only one kind of thing for sale, its name is a plain heading: a lone tab button looked like it did nothing
    // (Andrew, 21 Dec). Otherwise tabs: the open one is lit, the others are plain.
    const tabW = Math.min(140, Math.floor((580 - (groups.length - 1) * 8) / groups.length));
    if (groups.length === 1 && groups[0]) {
      this.text(c, 190, top + 100, groups[0].label, 19, C.gold, 580);
      c.add(this.add.rectangle(190, top + 128, 580, 2, C.panelEdge).setOrigin(0));
    } else groups.forEach((g, k) => {
      const on = k === tab;
      const b = this.button(c, 190 + k * (tabW + 8), top + 88, tabW, 42, g.label, () => { if (!on) { close(); o.reopen(k, 0); } },
        on ? C.button : C.plain, on ? C.buttonEdge : C.plainEdge);
      b.setSelected(on);
      if (!on && g.items.some((i) => i.kind === 'spawn')) b.setData('tour', 'tab');
    });
    if (!items.length) this.text(c, 190, top + 150, "You've bought everything for sale here. Come back when there's more.", 16, C.tan, 580);
    // The items on this page
    items.slice(page * perPage, page * perPage + perPage).forEach((item, i) => {
      const y = top + 136 + i * 82;
      const owned = E.alreadyOwned(s, item);
      const needItem = E.missingRequirement(s, item);
      const needCert = !needItem && !owned && E.needsCertificate(s, item);
      const townLock = !needItem && !needCert && !owned ? E.townLevelLock(s, item) : undefined;
      const kitLock = !needItem && !needCert && !townLock ? E.kitLock(s, item) : undefined;
      const space = !needItem && !townLock && !owned ? Yard.growLock(s, item) : undefined; // no ground beside the shed, or the crew is busy
      const need = needItem || needCert || townLock || kitLock || space; // something is still missing: an item to own first, the certificate, a bigger town, or your own bags first
      // Kits show the mushroom's picture beside the words (Andrew, 19 Dec)
      const art = item.speciesId ? artFor(item.speciesId) : item.art; // or the item's own picture (the field guide book)
      const pic = art && this.textures.exists(art);
      const icon = !pic && item.icon ? (ICON as Record<string, number>)[item.icon] : undefined; // e.g. the field guide's book
      const tx = pic || icon !== undefined ? 252 : 190;
      if (pic) {
        c.add(this.add.rectangle(190, y, 54, 54, 0x000000, 0.25).setOrigin(0));
        c.add(this.add.image(217, y + 3, art!).setOrigin(0.5, 0).setAlpha(need && !owned ? 0.5 : 1));
      } else if (icon !== undefined) {
        c.add(this.add.rectangle(190, y, 54, 54, 0x000000, 0.25).setOrigin(0));
        c.add(this.add.image(217, y + 27, 'ui-icons', icon).setScale(ART_SCALE * 1.5).setAlpha(need && !owned ? 0.5 : 1));
      }
      const inCart = cart[item.id] ?? 0;
      const own = o.cart && repeatable(item) ? `  ·  own ${haveOf(item)}${inCart ? ` (+${inCart})` : ''}` : '';
      this.text(c, tx, y, `${owned ? '✓ ' : need ? '🔒 ' : ''}${isGear ? SG.gearName(item) : item.name}  ·  $${item.price}${own}`, 18, need ? C.dim : C.cream, 420 - (tx - 190)).fitLines(1, 14);
      this.text(c, tx, y + 26, needItem ? `${E.needText(needItem, item, s)}. ${item.description}` : needCert ? `First you need ${E.CERTIFICATE_LOCK}. ${item.description}` : townLock ? `${E.townLevelText(townLock)} ${item.description}` : kitLock ? `${kitLock} ${item.description}` : space ? space : item.buildDays ? `${item.description} Takes ${item.buildDays} day${item.buildDays === 1 ? '' : 's'} to build.` : item.description, 15, need ? C.amber : C.tan, 410 - (tx - 190)).fitLines(3, 13)
      if (o.cart && !owned && !need) {
        const full = !repeatable(item) && inCart > 0;
        const ab = this.button(c, 620, y + 8, 150, 50, full ? 'In basket' : `Add $${item.price}`, () => {
          cart[item.id] = inCart + 1;
          close();
          o.reopen(tab, page, `${item.name} added to your basket.`);
        }, C.button, C.buttonEdge);
        ab.setEnabled(o.canBuy && !full && s.money >= cartTotal() + item.price);
        if (item.kind === 'spawn') ab.setData('tour', 'add');
        return;
      }
      const b = this.button(c, 620, y + 8, 150, 50, owned ? o.ownedWord(item) : need ? 'Locked' : `${o.buyWord(item)} $${item.price}`, () => {
        if (o.onBuy?.(item)) return;
        const msg = E.buy(s, item.id, o.where ?? 'store');
        saveGame(s);
        this.refreshHud();
        close();
        o.reopen(tab, page, msg);
      }, C.button, C.buttonEdge);
      b.setEnabled(o.canBuy && !owned && !need && s.money >= item.price);
    });
    this.text(c, 190, top + 384, o.message, 15, C.amber, 580).fitLines(2);
    if (o.cart) {
      const lines = cartLines();
      const words = lines.length ? lines.map((l) => `${l.n} × ${l.item.name.toLowerCase()}`).join(', ') : 'empty';
      this.text(c, 190, top + 422, `Basket: ${words}${lines.length ? `  ·  $${cartTotal()}` : ''}`, 15, lines.length ? C.cream : C.dim, 500).fitLines(1);
      if (lines.length) this.button(c, 700, top + 416, 70, 32, 'Clear', () => { this.cart = {}; close(); o.reopen(tab, page, 'Basket emptied.'); }, C.plain, C.plainEdge);
    }
    // Bottom row: page buttons (when needed), an optional extra button, and Leave
    const y = top + 452;
    let x = 190;
    if (pages > 1) {
      const bw = o.cart ? 92 : 112;
      this.button(c, x, y, bw, 52, '◀ Back', () => { close(); o.reopen(tab, page - 1); }).setEnabled(page > 0);
      this.button(c, x + bw + 8, y, bw, 52, 'More ▶', () => { close(); o.reopen(tab, page + 1); }).setEnabled(page < pages - 1);
      this.text(c, x + 2 * bw + 18, y + 16, `${page + 1} of ${pages}`, 15, C.dim);
      x += o.cart ? 2 * bw + 80 : 310;
    }
    if (o.cart) {
      const total = cartTotal();
      this.button(c, x, y, Math.min(200, 608 - x), 52, total ? `Checkout $${total}` : 'Checkout', () => {
        const done: string[] = [];
        const extras: string[] = [];
        const boxedBefore = s.boxed?.length ?? 0;
        for (const l of cartLines()) {
          for (let k = 0; k < l.n; k++) {
            const msg = E.buy(s, l.item.id, o.where ?? 'store');
            if (!msg.startsWith('You buy') && !msg.includes('done!')) { extras.push(msg); break; }
            if (!repeatable(l.item) && !G.needsInstall(l.item)) extras.push(msg);
            done.push(l.item.name.toLowerCase());
          }
        }
        this.cart = {};
        saveGame(s);
        this.refreshHud();
        close();
        const summary = done.length ? `You buy ${done.length} item${done.length === 1 ? '' : 's'}: ${[...new Set(done)].map((n) => `${done.filter((d) => d === n).length} × ${n}`).join(', ')}.` : '';
        o.reopen(tab, page, [summary, ...extras].filter(Boolean).join(' '));
        this.newGear.push(...(s.boxed ?? []).slice(boxedBefore)); // asked about on the way out
      }, C.activity, C.activityEdge).setEnabled(total > 0 && o.canBuy).setData('tour', 'checkout');
    }
    if (o.extra) {
      const e = o.extra;
      this.button(c, x, y, Math.min(200, 608 - x), 52, e.label, () => { close(); e.onPress(); }, C.activity, C.activityEdge).setEnabled(e.enabled);
    }
    this.button(c, 620, y, 150, 52, 'Leave', () => {
      this.cart = {};
      close();
      const bought = this.newGear.filter((id) => s.boxed?.includes(id));
      this.newGear = [];
      if (bought.length) this.askInstall(bought);
    }).setData('tour', 'leave');
    if (buildings.length > 1) this.buildingDropdown(c, top, buildings, at, (id) => {
      this.gearAt = id;
      close();
      o.reopen(tab, 0);
    });
  }

  /** "Shed B ▾" in a shop's top corner. Tapping it drops the list of buildings; tapping outside puts it away. */
  private buildingDropdown(c: Phaser.GameObjects.Container, top: number, buildings: { id: string; label: string }[], at: string, pick: (id: string) => void) {
    const x = 164, w = 132, row = 46;
    const open = () => {
      const list = this.add.container(0, 0);
      c.add(list);
      list.add(this.add.rectangle(0, 0, 960, 540, 0x000000, 0.5).setOrigin(0).setInteractive().on('pointerup', () => list.destroy()));
      list.add(framePanel(this, x - 10, top + 48, w + 20, buildings.length * row + 12));
      buildings.forEach((b, k) => {
        const on = b.id === at;
        const btn = this.button(list, x, top + 55 + k * row, w, row - 2, b.label, () => (on ? list.destroy() : pick(b.id)), on ? C.button : C.plain, on ? C.buttonEdge : C.plainEdge);
        btn.setSelected(on);
      });
    };
    const label = buildings.find((b) => b.id === at)?.label;
    this.button(c, x, top + 10, w, 40, `${label}  ▾`, open, C.activity, C.activityEdge).setData('open', open);
  }

  /** Gear bought on this visit to a shop, still to be mentioned when you walk out. */
  private newGear: string[] = [];

  /**
   * Walking out of a shop with new gear (Andrew, 26 Dec): what's waiting, a button to go straight to where each
   * piece belongs, and Close.
   */
  private askInstall(ids: string[]) {
    const s = this.s;
    // One row per building: its name, where the trip ends, and what goes there
    const PLACES = [
      { prefixes: ['shelf', 'kitchen', 'tent'], name: 'Your cabin', stop: 'cabin', inside: 'cabin' },
      ...['shedd', 'shedc', 'shedb', 'shed'].map((id) => ({ prefixes: [id], name: Yard.shedName(id), stop: 'cabin', inside: id })),
      { prefixes: ['loft'], name: 'The net loft', stop: 'saltmere', inside: 'loft' },
      { prefixes: ['logyard'], name: 'The log yard', stop: 'fernhollow', inside: 'logyard' },
      { prefixes: ['barn'], name: 'The big red barn', stop: 'hollisbend', inside: 'barn' },
      { prefixes: ['mine'], name: 'The old mine', stop: 'cinderridge', inside: 'mine' },
      { prefixes: ['cannery'], name: 'The old cannery', stop: 'town', inside: '' },
    ];
    const items = G.ECON.shop.filter((i) => ids.includes(i.id));
    const rows = PLACES.map((p) => ({ ...p, items: items.filter((i) => p.prefixes.some((x) => (x.startsWith('shed') ? Yard.buildingOf(i.room ?? 'shelf') === x : (i.room ?? 'shelf').startsWith(x)))) })).filter((p) => p.items.length);
    if (!rows.length) return;
    const row = Math.min(72, Math.floor(336 / rows.length));
    const h = 164 + rows.length * row;
    const { c, close, top } = this.modal('Install your new gear?', "It's still boxed, and does nothing until you install it.", h);
    rows.forEach((p, k) => {
      const y = top + 90 + k * row;
      const mins = this.area().id === p.stop ? 0 : this.travelMinutes(p.stop);
      this.text(c, 180, y, p.name, 19, C.cream, 360).fitLines(1, 14);
      this.text(c, 180, y + 24, p.items.map((i) => i.name.replace(/:.*| \(cabin\)/, '')).join(', '), 14, C.tan, 370).fitLines(row < 60 ? 1 : 2, 12);
      this.button(c, 570, y, 210, Math.min(50, row - 4), mins ? `Go there · ${mins} min` : 'Go there', () => {
        close();
        this.goInstall(p.stop, p.inside, p.items[0].room ?? 'shelf');
      }, C.activity, C.activityEdge);
    });
    this.button(c, 380, top + h - 66, 200, 50, 'Close', close);
  }

  /** Takes you straight to where new gear goes, where its Install panel is waiting. */
  private goInstall(stop: string, inside: string, room: string) {
    const s = this.s;
    const mins = this.area().id === stop ? 0 : this.travelMinutes(stop);
    if (mins && G.advanceClock(s, mins)) return this.goToBed('Midnight. You fall asleep the moment you get home.');
    if (!inside) {
      // The cannery is a menu on the dock, not a grow space
      const door = MAP.objects.find((o) => o.id === 'cannery')!.door!;
      [this.tx, this.ty] = door;
      this.path = [];
      this.placePlayer();
      this.cameras.main.centerOn(this.player.x, this.player.y);
      saveGame(s);
      this.refreshHud();
      this.openCannery();
      return;
    }
    s.room = room;
    s.inside = inside as typeof s.inside;
    saveGame(s);
    this.scene.start('Grow', { state: s });
  }

  private openJobs() {
    const j = G.ECON.oddJobs;
    const job = E.todaysJob(this.s);
    const { c, close, top } = this.modal('Job board', 'Notes pinned up by townsfolk who need a hand.', 360);
    this.text(c, 190, top + 92, `Today's note: ${job.title}`, 19, C.cream);
    this.text(c, 190, top + 124, `One job a day: ${j.hours} hours for $${j.payMin} to $${j.payMax}. A handy safety net when you're short on cash, but mushrooms pay much better, and they keep drying out while you work.`, 16, C.tan);
    const result = this.text(c, 190, top + 200, '', 16, C.amber);
    const left = E.oddJobsLeftToday(this.s) > 0;
    const ok = left && E.oddJobHoursOk(this.s);
    const take = this.button(c, 190, top + 280, 300, 56, !left ? 'No jobs left today' : ok ? `Take the job (${j.hours} h)` : 'Too late today', () => {
      // Do the job as a short mini-game (Andrew, 17 Dec); pay and hours only come once it's finished.
      playChore(this, job.title, job.steps, () => {
        const r = E.oddJob(this.s);
        Guide.mark(this.s, 'did_job');
        saveGame(this.s);
        if (r.bedtime) {
          close();
          this.goToBed('Midnight. You finish the job and stumble home to bed.');
          return;
        }
        result.setText(r.message);
        take.setText('Come back tomorrow').setEnabled(false);
        this.refreshHud();
      });
    }, C.activity, C.activityEdge);
    take.setEnabled(ok);
    // Once you own a building in a second town, you can post a note of your own: hire help (Andrew, 17 Dec)
    if (Staff.unlocked(this.s)) {
      take.resize(240, 56);
      this.button(c, 440, top + 280, 180, 56, 'Hire help', () => { close(); this.openStaff(); }, C.button, C.buttonEdge);
      this.button(c, 630, top + 280, 140, 56, 'Leave', close);
    } else this.button(c, 510, top + 280, 260, 56, 'Leave', close);
  }

  // ---------- Staff (hired at the job board) ----------

  /** Named townsfolk you can hire. Each works one place and does one job every morning. */
  private openStaff(message = '', tab: 'picker' | 'keeper' | 'grower' | 'team' = 'picker', page = 0) {
    const s = this.s;
    const places = Staff.places(s);
    const wages = Staff.wagesPerDay(s);
    const { c, close, top } = this.modal('Hire help', 'Wages come out each morning. More racks, more pay. Can\'t pay? Day off.', 520);
    const reopen = (msg: string, t = tab, pg = page) => { saveGame(s); close(); this.openStaff(msg, t, pg); };
    // Tabs: each kind of help, with how many of each are hired. Four people show at a time; the Page button flips to the rest.
    // Growers join the board after your first Gus contract; the driver and manager once the shops ask.
    const tabs: ('picker' | 'keeper' | 'grower' | 'team')[] = ['picker', 'keeper'];
    if (Land.growersOpen(s)) tabs.push('grower');
    if (Land.stockedEnough(s) || s.land?.driver || s.land?.delivered) tabs.push('team');
    const PER = 4;
    const mine = Staff.STAFF.people.filter((p) => p.role === tab);
    const pages = Math.max(1, Math.ceil(mine.length / PER));
    page = Math.min(page, pages - 1);
    const tabW = Math.floor((608 - 6 * (tabs.length - 1)) / tabs.length);
    tabs.forEach((r, i) => {
      const all = Staff.STAFF.people.filter((p) => p.role === r);
      const n = all.filter((p) => Staff.hiredAs(s, p.id)).length;
      const label = r === 'team' ? 'Driver, manager' : `${{ picker: 'Pickers', keeper: 'Cleaners', grower: 'Growers' }[r]} ${n}/${all.length}`;
      const tb = this.button(c, 176 + i * (tabW + 6), top + 90, tabW, 36, label, () => { if (r !== tab) reopen('', r, 0); }, r === tab ? C.button : C.plain, r === tab ? C.buttonEdge : C.plainEdge);
      tb.setSelected(r === tab); // the open tab looks pushed in; the other stays bright because you can tap it
    });
    if (tab === 'team') {
      this.teamPanel(c, top, message, (msg) => reopen(msg));
      this.button(c, 620, top + 458, 150, 52, 'Leave', close);
      return;
    }
    // Growers come in steps (Q-86): at the limit, the others can't be hired and the line below says why
    const full = tab === 'grower' && Staff.growersFull(s) ? Staff.STAFF.growerLimit.full : '';
    mine.slice(page * PER, page * PER + PER).forEach((p, k) => {
      const y = top + 130 + k * 70;
      const h = Staff.hiredAs(s, p.id);
      const role = Staff.STAFF.roles[p.role];
      c.add(this.add.rectangle(176, y - 4, 608, 64, 0x000000, 0.18).setOrigin(0));
      const face = this.add.image(210, y + 28, 'portraits-staff', p.frame).setDisplaySize(60, 60);
      if (p.tint) face.setTint(Phaser.Display.Color.HexStringToColor(p.tint).color);
      c.add(face);
      this.text(c, 250, y, `${p.name} · ${role.name} · ${h ? '' : 'from '}$${h ? Staff.wageFor(s, h) : p.wage} a day`, 17, C.cream, 280);
      const n = h ? Staff.roomsAt(s, h.place) : 0;
      const where = h ? `Works at ${Staff.STAFF.places[h.place]?.name ?? 'your land'} (${n} rack${n === 1 ? '' : 's'}/room${n === 1 ? '' : 's'}). ` : '';
      this.text(c, 250, y + 23, `${where}${p.about}`, 13, h ? C.amber : C.tan, 280).fitLines(2);
      // Where they work is a drop-down: tap the button, then pick a place from the list (Andrew, 18 Dec)
      const dropdown = (bx: number, bw: number, label: string, current: string | undefined, onPick: (id: string) => void) => {
        return this.button(c, bx, y + 4, bw, 50, `${label} \u25BC`, () => {
          const mh = places.length * 42 + 10;
          const my = y + 58 + mh > top + 505 ? y - mh : y + 58; // open upwards when near the bottom of the panel
          const menu = this.add.container(0, 0);
          const catcher = this.add.rectangle(0, 0, 960, 540, 0x000000, 0.35).setOrigin(0).setInteractive();
          catcher.on('pointerup', () => menu.destroy()); // tap anywhere else to close
          menu.add([catcher, framePanel(this, bx - 20, my, bw + 40, mh)]);
          places.forEach((pl, i) => {
            menu.add(new Button(this, bx - 12, my + 6 + i * 42, bw + 24, 38, `${pl.id === current ? '\u2713 ' : ''}${pl.short}`, () => { menu.destroy(); onPick(pl.id); },
              pl.id === current ? C.plain : C.button, pl.id === current ? C.plainEdge : C.buttonEdge));
          });
          c.add(menu);
        }, C.button, C.buttonEdge);
      };
      if (h) {
        const here = places.find((pl) => pl.id === h.place);
        if (places.length > 1) dropdown(540, 150, here?.short ?? 'Move', h.place, (id) => { if (id !== h.place) reopen(Staff.hire(s, p.id, id)); });
        else this.button(c, 540, y + 4, 150, 50, 'Hired', () => {}).setEnabled(false);
        this.button(c, 700, y + 4, 76, 50, 'Fire', () => reopen(Staff.letGo(s, p.id)));
      } else if (places.length > 1) {
        dropdown(560, 216, 'Hire at', undefined, (id) => reopen(Staff.hire(s, p.id, id))).setEnabled(!full);
      } else {
        this.button(c, 560, y + 4, 216, 50, 'Hire', () => reopen(Staff.hire(s, p.id, places[0].id)), C.button, C.buttonEdge).setEnabled(!full);
      }
    });
    const info = message || full || `${Staff.STAFF.roles[tab].does} ` + (wages ? `Wages: $${wages} a day in all.` : 'Tap where you want someone to work. They start tomorrow morning.');
    this.text(c, 190, top + 414, info, 15, message ? C.amber : C.tan, 580).fitLines(2);
    const cremini = tab === 'picker' && s.owned.includes('barn_buy');
    if (cremini) {
      // Cremini left two days open into portobellos; say whether pickers wait for that (Andrew, 19 Dec)
      const on = Staff.pickPortobellos(s);
      this.button(c, 176, top + 458, 300, 52, `Cremini: ${on ? `wait, +$${Staff.STAFF.portobelloExtra}/day` : 'pick right away'}`, () => reopen(Staff.setPickPortobellos(s, !on)), C.activity, C.activityEdge);
    }
    if (pages > 1) this.button(c, 486, top + 458, 124, 52, `Page ${page + 1}/${pages}`, () => reopen('', tab, (page + 1) % pages), C.activity, C.activityEdge);
    if (cremini || pages > 1) this.button(c, 620, top + 458, 150, 52, 'Leave', close);
    else this.button(c, 350, top + 458, 260, 52, 'Leave', close);
  }

  /** The job board's third note: your driver (and what they leave for you) and your manager. */
  private teamPanel(c: Phaser.GameObjects.Container, top: number, message: string, reopen: (msg: string) => void) {
    const s = this.s;
    const face = (p: { frame: number; tint?: string }, y: number) => {
      const f = this.add.image(210, y, 'portraits-staff', p.frame).setDisplaySize(60, 60);
      if (p.tint) f.setTint(Phaser.Display.Color.HexStringToColor(p.tint).color);
      c.add(f);
    };
    const driver = Staff.STAFF.people.find((p) => p.role === 'driver')!;
    const hired = s.land?.driver === driver.id;
    c.add(this.add.rectangle(176, top + 134, 608, 132, 0x000000, 0.18).setOrigin(0));
    face(driver, top + 170);
    this.text(c, 250, top + 142, `${driver.name} · Driver · $${driver.wage} a day`, 17, C.cream, 370);
    this.text(c, 250, top + 165, `${driver.about} ${Staff.STAFF.roles.driver.does}`, 13, C.tan, 370).fitLines(2);
    this.button(c, 640, top + 144, 136, 46, hired ? 'Fire' : 'Hire', () => reopen(hired ? Land.fireDriver(s) : Land.hireDriver(s, driver.id)), hired ? C.plain : C.button, hired ? C.plainEdge : C.buttonEdge);
    // What the driver leaves in your basket (for the cannery, Bea's menu, or yourself)
    this.text(c, 190, top + 204, 'Tap any the driver should leave for you:', 13, C.tan, 580);
    const kinds = Object.keys(s.journal).filter((id) => G.growableSpecies().includes(id) && !T.onlyBeaBuys(id)).slice(0, 10);
    kinds.forEach((id, i) => {
      const kept = s.land?.keep.includes(id) ?? false;
      this.button(c, 182 + (i % 5) * 120, top + 220 + Math.floor(i / 5) * 27, 116, 24, `${kept ? '\u2713 ' : ''}${G.species(id).name}`, () => { Land.toggleKeep(s, id); reopen(''); }, kept ? C.button : C.plain, kept ? C.buttonEdge : C.plainEdge);
    });
    const boss = s.land?.manager ? Staff.person(s.land.manager) : undefined;
    c.add(this.add.rectangle(176, top + 274, 608, 134, 0x000000, 0.18).setOrigin(0));
    const pay = `$${Land.LAND.managerPay} a day on top of their wage`;
    if (boss) {
      face(boss, top + 318);
      this.text(c, 250, top + 286, `${boss.name} · Manager · ${pay}`, 17, C.cream, 520);
      const left = Staff.places(s).filter((p) => !(s.land?.tour?.day === s.day && s.land.tour.places.includes(p.id)));
      this.text(c, 250, top + 312, s.land?.toured ? 'Books deep cleans before audits, and sends one short report each morning.' : `Walk ${boss.name} round: go inside every place you own on the same day. Still to show today: ${Land.listAnd(left.map((p) => p.short))}.`, 14, s.land?.toured ? C.tan : C.amber, 520).fitLines(3);
    } else if (!s.land?.delivered) {
      this.text(c, 190, top + 286, 'A manager', 17, C.cream, 580);
      this.text(c, 190, top + 312, "Not yet: once your driver has made a first delivery, one of your team can run things.", 15, C.tan, 570);
    } else {
      this.text(c, 190, top + 282, `Pick who runs things (${pay}):`, 15, C.cream, 580);
      Staff.hired(s).slice(0, 12).forEach((h, i) => {
        const p = Staff.person(h.id)!;
        this.button(c, 184 + (i % 4) * 150, top + 306 + Math.floor(i / 4) * 34, 142, 30, p.name, () => reopen(Land.chooseManager(s, h.id)), C.button, C.buttonEdge);
      });
    }
    this.text(c, 190, top + 414, message || `Wages: $${Staff.wagesPerDay(s) + (hired ? driver.wage : 0) + (boss ? Land.LAND.managerPay : 0)} a day in all.`, 15, message ? C.amber : C.tan, 580).fitLines(2);
  }

  // ---------- The old cannery and the apothecary (Andrew, 17 Dec) ----------

  /** The old cannery on the dock: buy it and its gear, then go inside to make dried packs and teas. */
  private openCannery(tab = 0, page = 0, message = '') {
    const s = this.s;
    // A boxed dehumidifier waits here until you put it in (Andrew, 26 Dec)
    const boxed = Can.owns(s) ? G.ECON.shop.filter((i) => i.id === 'cannery_dehumidifier' && s.boxed?.includes(i.id)) : [];
    if (boxed.length && !this.overlay) {
      this.cameras.main.stopFollow(); // the panel sits still; the cannery menu picks the camera up again
      this.overlay = installPanel(this, 'The old cannery', boxed, () => {
        this.overlay = undefined;
        s.boxed = s.boxed!.filter((id) => id !== 'cannery_dehumidifier');
        saveGame(s);
        this.openCannery(tab, page, 'Dehumidifier installed. Damp days no longer spoil your drying.');
      });
      return;
    }
    // The infusion bench only shows once you've had a truffle to put in it
    const items = G.ECON.shop.filter((i) => i.soldAt === 'cannery' && (i.id !== 'cannery_infuser' || (s.truffles?.raked ?? 0) + (s.truffles?.pigFinds ?? 0) > 0 || s.owned.includes(i.id)));
    this.shopPanel({
      title: 'The old cannery',
      subtitle: (Can.owns(s) ? 'Your drying room on the dock.' : 'Boarded up, smelling faintly of sardines. For sale.') + ' The dehumidifier is sold at the general store and the co-op.',
      groups: [{ label: 'Cannery upgrades', items }], tab, page, message, canBuy: true,
      buyWord: (i) => (i.id === 'cannery_buy' ? 'Buy' : 'Add'), ownedWord: () => 'Done',
      reopen: (t, p, m) => this.openCannery(t, p, m),
      extra: { label: 'Go inside', enabled: Can.owns(s), onPress: () => this.openDryingRoom() },
    });
  }

  /** Inside the cannery: each station holds one batch. Load it, wait a night, collect into the pantry. */
  private openDryingRoom(message = '', page = 0) {
    const s = this.s;
    const damp = Can.dampRisk(s);
    const sub = damp
      ? 'A damp day: batches put on the drying racks today might pick up a little mold.'
      : 'Turn leftover and grade C mushrooms into dried packs and teas.';
    const { c, close, top } = this.modal('The drying room', sub, 520);
    const all = Can.stations(s);
    const PER = 3;
    const pages = Math.max(1, Math.ceil(all.length / PER));
    page = Math.max(0, Math.min(page, pages - 1));
    all.slice(page * PER, page * PER + PER).forEach((st, k) => {
      const y = top + 96 + k * 76;
      const now = Can.stationState(s, st.id);
      c.add(this.add.rectangle(176, y - 4, 608, 66, 0x000000, 0.18).setOrigin(0));
      this.text(c, 190, y, st.name, 18, C.cream, 360);
      const nights = st.kind === 'dry' ? Can.dryNights(s) : 1;
      const bench = Can.CAN.recipes.find((r) => r.kind === 'infuse');
      const line = now.state === 'empty' ? (st.kind === 'dry' ? `Empty. Dried packs take ${nights === 1 ? 'one night' : `${nights} nights`}${Can.hasOven(s) ? ' (the oven helps)' : ''}.` : st.kind === 'tea' ? 'Empty. Teas and broth take one night.' : `Empty. Truffle oil takes ${bench?.days ?? 3} nights.`)
        : now.state === 'working' ? `${now.recipe.name}: ready ${now.readyDay <= s.day + 1 ? 'tomorrow morning' : `in ${now.readyDay - s.day} days`} (about grade ${now.grade}).`
        : `${now.recipe.name} is ready (grade ${now.grade})!`;
      this.text(c, 190, y + 26, line, 14, now.state === 'ready' ? C.amber : C.tan, 360);
      const reopen = (msg: string) => { saveGame(s); close(); this.openDryingRoom(msg, page); };
      if (now.state === 'ready') this.button(c, 600, y + 4, 170, 50, 'Collect', () => reopen(Can.collect(s, st.id)), C.activity, C.activityEdge);
      else if (now.state === 'working') this.button(c, 600, y + 4, 170, 50, st.kind === 'infuse' ? 'Steeping…' : 'Drying…', () => {}).setEnabled(false);
      else this.button(c, 600, y + 4, 170, 50, 'Make…', () => { close(); this.openRecipes(st.id, st.kind, page); }, C.button, C.buttonEdge);
    });
    const n = Can.pantryCount(s);
    const pantry = n ? `Pantry: ${n} product${n === 1 ? '' : 's'} ready to sell at the apothecary in town.` : 'Pantry: empty.';
    this.text(c, 190, top + 340, message || pantry, 15, message ? C.amber : C.tan, 580).fitLines(4);
    this.button(c, 190, top + 452, 130, 52, 'Gear', () => { close(); this.openCannery(); });
    if (pages > 1) {
      this.button(c, 330, top + 452, 84, 52, '◀', () => { close(); this.openDryingRoom('', page - 1); }).setEnabled(page > 0);
      this.button(c, 422, top + 452, 84, 52, '▶', () => { close(); this.openDryingRoom('', page + 1); }).setEnabled(page < pages - 1);
      this.text(c, 516, top + 468, `${page + 1} of ${pages}`, 15, C.dim);
    }
    this.button(c, 620, top + 452, 150, 52, 'Leave', close);
  }

  private productPicture(x: number, y: number, r: Can.Recipe) {
    return r.art ? this.add.image(x, y, r.art) : this.add.image(x, y, 'products', r.frame);
  }

  /** What a station can make: each recipe with what it needs, what it sells for, and its label. */
  private openRecipes(stationId: string, kind: Can.StationKind, page = 0) {
    const s = this.s;
    const { c, close, top } = this.modal(kind === 'dry' ? 'Drying rack' : kind === 'tea' ? 'Tea table' : 'Infusion bench', `Uses your lowest grades first, never order mushrooms. You have $${s.money}.`, 520);
    Can.recipesFor(s, kind).forEach(({ recipe: r, have }, k) => {
      const y = top + 90 + k * 80;
      const why = Can.cantLoad(s, stationId, r);
      const grade = Can.previewGrade(s, r);
      c.add(this.add.rectangle(176, y - 4, 608, 74, 0x000000, 0.18).setOrigin(0));
      c.add(this.productPicture(206, y + 32, r));
      this.text(c, 240, y, `${r.name} · $${r.price} at grade A`, 16, why ? C.dim : C.cream, 370);
      this.text(c, 240, y + 22, `Uses ${T.kg(r.grams)}${r.what ? ` ${r.what}` : ''} + $${r.supplies} supplies · you have ${T.kg(have)}${grade ? `, makes grade ${grade}` : ''}`, 13, why ? C.amber : C.tan, 370).fitLines(1);
      this.text(c, 240, y + 42, `"${r.lore}"`, 12, C.dim, 370).fitLines(2);
      this.button(c, 620, y + 8, 150, 50, 'Make', () => {
        playChore(this, r.name, Can.CAN.steps[kind].map((st) => ({ ...st, item: st.item === '{mushroom}' ? artFor(r.speciesId) ?? 'mush-pearl-oyster' : st.item })), () => {
          const res = Can.load(s, stationId, r.id);
          saveGame(s);
          close();
          if (res.bedtime) return this.goToBed('Midnight. You leave the batch drying and stumble home to bed.');
          this.openDryingRoom(res.message, page);
        });
      }, C.activity, C.activityEdge).setEnabled(!why);
    });
    this.button(c, 190, top + 452, 200, 52, '◀ Back', () => { close(); this.openDryingRoom('', page); });
    this.button(c, 620, top + 452, 150, 52, 'Leave', close);
  }

  /** Bellows Apothecary: buys dried packs and teas, a set number each week at full price. */
  private openApothecary(page = 0, chosen: Record<string, number> = {}, message = '') {
    const s = this.s;
    const A = Can.APO;
    const open = Can.apoOpen(s.minutes);
    const { c, close, top } = this.modal(A.name, open ? A.hello : `Closed right now. Open ${Can.apoHours()}.`, 520);
    this.levelNote(c, top, 'port_bellows');
    const reopen = (p: number, ch: Record<string, number>, msg = '') => { close(); this.openApothecary(p, ch, msg); };
    const bottom = top + 452;
    c.add(this.add.image(525, bottom + 18, 'portrait-ida'));
    if (!Can.owns(s) || !Can.licensed(s)) {
      const lic = E.shopItem('kitchen_licence')!;
      this.text(c, 190, top + 100, Can.owns(s) ? `${A.noLicence}\n\nA ${lic.name.toLowerCase()} costs $${lic.price}. ${lic.description}` : A.noCannery, 16, C.tan, 580);
      const result = this.text(c, 190, top + 300, message, 15, C.amber, 580);
      if (Can.owns(s)) {
        this.button(c, 190, bottom, 300, 52, `Get licensed ($${lic.price})`, () => {
          result.setText(E.buy(s, lic.id));
          saveGame(s);
          this.refreshHud();
          if (Can.licensed(s)) this.time.delayedCall(1400, () => reopen(0, {}));
        }, C.button, C.buttonEdge).setEnabled(open && s.money >= lic.price);
      }
      this.button(c, 620, bottom, 150, 52, 'Leave', close);
      return;
    }
    const rows = [...(s.pantry ?? [])].sort((a, b) => a.recipeId.localeCompare(b.recipeId) || a.grade.localeCompare(b.grade));
    const PER = 4;
    const pages = Math.max(1, Math.ceil(rows.length / PER));
    page = Math.min(page, pages - 1);
    if (!rows.length) this.text(c, 190, top + 100, 'Your pantry is empty. Make dried packs and teas at the old cannery on the dock, then bring them here.', 16, C.tan, 580);
    rows.slice(page * PER, page * PER + PER).forEach((p, k) => {
      const r = Can.recipe(p.recipeId);
      if (!r) return;
      const key = `${p.recipeId}:${p.grade}`;
      const pick = Math.min(p.count, chosen[key] ?? 0);
      const y = top + 88 + k * 66;
      c.add(this.add.rectangle(176, y - 4, 608, 60, 0x000000, 0.18).setOrigin(0));
      c.add(this.productPicture(206, y + 26, r));
      this.text(c, 240, y, `${r.short} · grade ${p.grade} · $${Can.unitPrice(r.id, p.grade)}`, 16, C.cream, 300);
      this.text(c, 240, y + 24, `You have ${p.count} · full price for ${Can.fullPriceLeft(s, r.id)} more this week`, 13, C.dim, 300);
      const set = (v: number) => reopen(page, { ...chosen, [key]: Math.max(0, Math.min(p.count, v)) }, message);
      this.button(c, 548, y + 4, 44, 44, '−', () => set(pick - 1)).setEnabled(open && pick > 0);
      c.add(this.add.text(624, y + 26, `${pick}`, { fontFamily: SANS, fontSize: '17px', color: hex(pick ? C.cream : C.dim) }).setOrigin(0.5));
      this.button(c, 656, y + 4, 44, 44, '+', () => set(pick + 1)).setEnabled(open && pick < p.count);
      this.button(c, 706, y + 4, 66, 44, pick >= p.count ? 'None' : 'All', () => set(pick >= p.count ? 0 : p.count)).setEnabled(open);
    });
    if (pages > 1) {
      this.text(c, 190, top + 358, `Page ${page + 1} of ${pages}`, 14, C.dim);
      this.button(c, 600, top + 350, 84, 34, 'Back', () => reopen(page - 1, chosen, message)).setEnabled(page > 0);
      this.button(c, 692, top + 350, 84, 34, 'More', () => reopen(page + 1, chosen, message)).setEnabled(page < pages - 1);
    }
    const total = Can.priceProducts(s, chosen);
    const cheap = total.cheap ? ` (${total.cheap} past what Ida wants this week, at ${Math.round(A.overflowFactor * 100)}%)` : '';
    this.text(c, 190, top + 392, message || (total.count ? `Selling ${total.count} for $${total.value}${cheap}.` : `Labels say what folks say about each mushroom. ${A.note}`), 14, message ? C.amber : C.tan, 580).fitLines(3);
    this.button(c, 190, bottom, 240, 52, total.count ? `Sell for $${total.value}` : 'Sell', () => {
      const msg = Can.sellProducts(s, chosen);
      saveGame(s);
      this.refreshHud();
      reopen(0, {}, msg);
    }, C.button, C.buttonEdge).setEnabled(open && total.count > 0);
    this.button(c, 620, bottom, 150, 52, 'Leave', close);
  }

  /**
   * The town sign (the fast travel point, Andrew 20 Dec): a full-screen painted map of the land (Andrew, 21 Dec).
   * Tap a town you've walked to, then Travel. The drawing is in src/ui/travelMap.ts, its places in src/data/travelMap.json.
   */
  private openTravel() {
    const cam = this.cameras.main;
    cam.stopFollow(); // hold the camera still, as the other menus do
    const c = this.add.container(Math.round(cam.scrollX), Math.round(cam.scrollY)).setDepth(20);
    this.overlay = c;
    const close = () => {
      c.destroy();
      this.overlay = undefined;
      cam.startFollow(this.player, true, 0.2, 0.2);
      this.refreshHud();
    };
    drawTravelMap(this, c, {
      here: this.area().id,
      visited: this.s.visited,
      roadClosed: (id) => {
        const road = Roads.roadTo(id);
        return !!road && !Roads.roadOpen(this.s, road);
      },
      island: !!this.s.islandSighted,
      level: (town) => townLevel(this.s, town as TownId),
      trip: (id) => {
        const mins = this.travelMinutes(id);
        const arrive = this.s.minutes + mins;
        return arrive >= 24 * 60 ? `${mins} min trip, past midnight` : `${mins} min trip, arrive ${G.clockText(arrive)}`;
      },
      onTravel: (id) => {
        close();
        this.fastTravel(id);
      },
      onClose: close,
    });
    this.input.keyboard?.once('keydown-ESC', () => this.overlay === c && close());
  }

  /** How long a fast trip from here to a place takes: as long as the farther end needs. */
  private travelMinutes(id: string) {
    // Add up the road legs between here and there (shortest way), never less than the basic trip time
    let from = this.area().id;
    if (!MAP.miniMap.legs.some(([a, b]) => a === from || b === from)) {
      // Out in the woods or on a road: count from the nearest stop on the map
      const near = (id: string) => Math.abs(MAP.places[id].tile[0] - this.tx) + Math.abs(MAP.places[id].tile[1] - this.ty);
      from = Object.keys(MAP.places).sort((a, b) => near(a) - near(b))[0];
    }
    const best: Record<string, number> = { [from]: 0 };
    const todo = [from];
    while (todo.length) {
      const at = todo.shift()!;
      for (const [a, b, mins] of MAP.miniMap.legs) {
        const next = a === at ? b : b === at ? a : undefined;
        if (next && (best[next] === undefined || best[at] + mins < best[next])) { best[next] = best[at] + mins; todo.push(next); }
      }
    }
    return Math.max(G.ECON.fastTravelMinutes, best[id] ?? 0);
  }

  /** Moves the player to a place on the map (the clock runs on the way). The caller closes any menu first. */
  private fastTravel(id: string) {
    this.endHunt(false);
    const p = MAP.places[id];
    const bedtime = G.advanceClock(this.s, this.travelMinutes(id));
    if (bedtime) return this.goToBed('Midnight. You fall asleep the moment you get home.');
    [this.tx, this.ty] = p.tile;
    this.facing = 'down';
    this.path = [];
    this.placePlayer();
    this.cameras.main.centerOn(this.player.x, this.player.y);
    saveGame(this.s);
    this.refreshHud();
    this.checkTown();
  }

  // ---------- Saltmere, the next town up the coast ----------

  /** The two steps to a stall in Saltmere, as a checklist. */
  private saltmereSteps() {
    const t = T.saltmere(this.s);
    const tick = (done?: boolean) => (done ? '✔' : '☐');
    const trial = T.SALT.cafe.trial;
    return `${tick(t.trial)} 1. Fill Tess's trial order at her café: ${trial.grams} g of grade ${trial.minGrade} mushrooms you grew.\n`
      + `${tick(t.permit)} 2. Buy a stall permit at the harbour market: $${T.SALT.permit.price}.`;
  }

  /** A road sign's words: "Road closed: ..." (or "Road open") first, then what's needed. The flavour paragraph goes to make room. */
  private roadSignBody(id: Roads.RoadId, walk: string): string {
    const open = Roads.roadOpen(this.s, id);
    if (!open) Guide.mark(this.s, 'road_seen'); // sets off the "road closed" milestone card
    else Guide.mark(this.s, `read_${id}`); // reading the open sign clears its "road open" card
    // While the road is shut, only say how to open it. The steps for selling in the town beyond come once it's open
    // (they can't be done from this side: the harbour market, Tess's café and the co-op are all up the road).
    if (!open) return `${Roads.signLine(this.s, id)}\n\n${Roads.ROADS[id].meanwhile}`;
    // Once open, the sign just reminds you what's up the road (Andrew, 20 Dec), not how to sell there
    return `${Roads.signLine(this.s, id)}\n\n${Roads.ROADS[id].there}\n\n${walk}`;
  }

  private openRoadSign() {
    const t = T.saltmere(this.s);
    const been = this.s.visited.includes('saltmere');
    const { c, close, top } = this.modal('Coast Road  →  Saltmere', 'A harbour town up the coast. Marge\'s sister Tess runs a café there.', 440);
    const walk = been ? 'Fast travel there from any town sign.' : 'Walk east along the coast road. Your first trip is on foot; after that, the town signs can take you.';
    this.text(c, 190, top + 96, this.roadSignBody('coast', walk), 16, C.tan, 580);
    this.button(c, 350, top + 440 - 76, 260, 56, 'Got it', close);
  }

  /** The old net loft by Saltmere harbour: buy it, fit it out, and grow chestnuts in its sea air. */
  private openLoft(tab = 0, page = 0, message = '') {
    const s = this.s;
    const bought = s.owned.includes('loft_buy');
    const items = G.ECON.shop.filter((i) => i.soldAt === 'loft');
    const groups = [{ label: 'Loft upgrades', items }];
    const level = items.filter((i) => s.owned.includes(i.id)).length;
    this.shopPanel({
      title: bought ? `The old net loft · level ${level} of ${items.length}` : 'The old net loft',
      subtitle: (bought ? 'Your loft by the harbour.' : 'Boarded up and for sale.') + ' Chestnut kits and loft gear are sold at the general store and the co-op.',
      groups, tab, page, message, canBuy: true,
      buyWord: (i) => (i.kind === 'slot' ? (i.id === 'loft_buy' ? 'Buy' : 'Build') : 'Buy'),
      ownedWord: (i) => (i.kind === 'slot' ? 'Done' : 'Owned'),
      reopen: (t, p, m) => { if (m) this.scene.restart({ state: s, at: 'loft', say: m }); else this.openLoft(t, p); },
      extra: {
        label: 'Go inside', enabled: bought, onPress: () => {
          s.room = 'loft';
          s.inside = 'loft';
          saveGame(s);
          this.scene.start('Grow', { state: s });
        },
      },
    });
  }

  /** Saltmere's market before you have a stall: the harbour master's checklist. */
  private openPermitOffice() {
    const t = T.saltmere(this.s);
    const p = T.SALT.permit;
    const hours = T.marketHours('saltmere', this.s);
    const open = T.isOpenAt(hours, this.s.minutes);
    const { c, close, top } = this.modal(T.SALT.market.name, open ? 'The harbour master looks you over. "New face. Selling?"' : `Closed right now. Open ${T.hoursOf(hours)}.`, 420);
    this.text(c, 190, top + 96, `Stalls here go to growers a local will vouch for.\n\n${this.saltmereSteps()}`, 16, C.tan, 580);
    const result = this.text(c, 190, top + 250, '', 15, C.amber, 580);
    const bottom = top + 420 - 76;
    const buy = this.button(c, 200, bottom, 300, 56, `Buy permit ($${p.price})`, () => {
      result.setText(T.buyPermit(this.s));
      saveGame(this.s);
      this.refreshHud();
      if (T.saltmere(this.s).permit) {
        buy.setEnabled(false);
        this.time.delayedCall(1600, () => {
          close();
          this.openMarket('saltmere');
        });
      }
    }, C.button, C.buttonEdge);
    buy.setEnabled(open && !!t.trial && this.s.money >= p.price);
    if (open && t.trial && this.s.money < p.price) result.setText(`You need $${p.price - this.s.money} more for the permit.`);
    this.button(c, 560, bottom, 200, 56, 'Leave', close);
  }

  /** Tess's café: the trial order, then friendly chat (and hints of what's next). */
  private openCafe() {
    const cafe = T.SALT.cafe;
    const t = T.saltmere(this.s);
    const open = T.isOpenAt(cafe, this.s.minutes);
    if (open) Guide.mark(this.s, 'tess_asked'); // Tess has told you about her trial order
    const { c, close, top } = this.modal(cafe.name, open ? 'Warm bread, sea-fog windows, a chalkboard menu.' : `Closed right now. Open ${T.hoursOf(cafe)}.`, 420);
    this.levelNote(c, top, 'saltmere');
    const bottom = top + 420 - 76;
    if (!open) {
      this.text(c, 190, top + 96, 'The chairs are up on the tables. Come back when Tess is in.', 16, C.tan, 580);
      this.button(c, 350, bottom, 260, 56, 'Leave', close);
      return;
    }
    if (t.trial) {
      // Once you grow chestnuts, Tess orders them every week
      const news = [T.cafeCheck(this.s), Lab.plateCheck(this.s)].filter(Boolean).join(' ') || undefined;
      if (news) saveGame(this.s);
      const line = news ?? cafe.after[(this.s.day + Math.floor(this.s.minutes / 120)) % cafe.after.length];
      const permit = t.permit ? '' : '\n\nTess: "Have you got your permit at the market yet? Tell the harbour master I sent you."';
      this.text(c, 190, top + 96, line + permit, 16, C.tan, 580);
      const w = T.weeklyOrder(this.s);
      const pink = Lab.plate(this.s);
      const order = this.text(c, 190, top + (pink ? 176 : 200), T.weeklyText(this.s), 15, C.cream, 580);
      if (pink) {
        // The lab's mushroom of the week, beside her chestnuts
        const line = this.text(c, 190, top + (w ? 246 : 200), Lab.plateText(this.s), 15, C.cream, 580).fitLines(5, 12);
        const give = this.button(c, 376, bottom, 190, 56, `Deliver ${F.speciesName(pink.p.id).toLowerCase()}`, () => {
          line.setText(Lab.deliverPlate(this.s)).setColor(hex(C.amber));
          this.refreshTruffles(); // Tess pins up her harbour plan after the first plate
          saveGame(this.s);
          this.refreshHud();
          give.setEnabled(false);
        }, C.activity, C.activityEdge);
        give.setEnabled(Lab.plateGrams(this.s, pink.cfg) >= pink.cfg.grams);
        give.onDisabledPress = () => { if (Lab.plate(this.s)) line.setText(Lab.plateText(this.s)).setColor(hex(C.amber)); }; // why it's grey
      }
      else this.text(c, 190, top + (w ? 262 : 200), Lab.plateLater(this.s), 15, C.cream, 580);
      if (w) {
        const deliver = this.button(c, pink ? 176 : 200, bottom, pink ? 190 : 300, 56, 'Deliver chestnuts', () => {
          order.setText(T.deliverWeekly(this.s)).setColor(hex(C.amber));
          saveGame(this.s);
          this.refreshHud();
          deliver.setEnabled(false);
        }, C.activity, C.activityEdge);
        deliver.setEnabled(O.gramsReady(this.s, w.cfg) >= w.cfg.grams);
        this.button(c, pink ? 576 : 560, bottom, pink ? 190 : 200, 56, 'Leave', close);
      } else this.button(c, pink ? 576 : 350, bottom, pink ? 190 : 260, 56, 'Leave', close);
      return;
    }
    const have = T.trialGramsReady(this.s);
    this.text(c, 190, top + 96, cafe.trial.ask, 16, C.tan, 580);
    const status = this.text(c, 190, top + 220, `You have ${have} g that counts (grade ${cafe.trial.minGrade}, grown by you).`, 15, C.cream, 580);
    const deliver = this.button(c, 200, bottom, 300, 56, `Hand over ${cafe.trial.grams} g`, () => {
      status.setText(T.deliverTrial(this.s)).setColor(hex(C.amber));
      saveGame(this.s);
      this.refreshHud();
      deliver.setEnabled(false);
    }, C.activity, C.activityEdge);
    deliver.setEnabled(have >= cafe.trial.grams);
    this.button(c, 560, bottom, 200, 56, 'Leave', close);
  }

  // ---------- Fernhollow, up the river road ----------

  /** The two steps to selling at the Fernhollow river co-op, as a checklist. */
  private fernSteps() {
    const t = T.fernhollow(this.s);
    const tick = (done?: boolean) => (done ? '✔' : '☐');
    const letter = t.letter ? '' : `\n      ${T.letterHint(this.s)}`;
    return `${tick(t.letter)} 1. Get a letter of introduction from Wren in Port Bellows.${letter}\n`
      + `${tick(t.member)} 2. Buy a membership share at the river co-op: $${T.FERN.membership.price}.`;
  }

  /** The signpost at the north edge of Port Bellows: what's up the river, and what it takes. */
  private openRiverSign() {
    const t = T.fernhollow(this.s);
    const been = this.s.visited.includes('fernhollow');
    const { c, close, top } = this.modal('River Road  →  Fernhollow', 'A mill village up the river, in the old mossy forest. Otis runs the co-op there.', 460);
    const walk = been ? 'Fast travel there from any town sign.' : 'Walk north up the river road. Your first trip is on foot; after that, the town signs can take you.';
    this.text(c, 190, top + 96, this.roadSignBody('river', walk), 16, C.tan, 580);
    this.button(c, 350, top + 460 - 76, 260, 56, 'Got it', close);
  }

  /** The river co-op before you're a member: Otis checks for Wren's letter, then sells you a share. */
  private openCoopDesk() {
    const f = T.FERN;
    const t = T.fernhollow(this.s);
    const p = f.membership;
    const open = T.isOpenAt(f.market, this.s.minutes);
    const { c, close, top } = this.modal(f.market.name, open ? f.hello : `Closed right now. Open ${T.hoursOf(f.market)}.`, 440);
    this.text(c, 190, top + 104, `The co-op buys from members only. Members can sell here, buy the log yard east of the co-op, and ride the grain cart to Hollis Bend once the towns have grown. Sell here often to rise from Bronze to Gold standing, for better prices.\n\n${this.fernSteps()}`, 16, C.tan, 580);
    const result = this.text(c, 190, top + 280, '', 15, C.amber, 580);
    const bottom = top + 440 - 76;
    const join = this.button(c, 200, bottom, 300, 56, `Join the co-op ($${p.price})`, () => {
      result.setText(T.joinCoop(this.s));
      saveGame(this.s);
      this.refreshHud();
      if (T.fernhollow(this.s).member) {
        join.setEnabled(false);
        this.time.delayedCall(1800, () => {
          close();
          this.openMarket('fernhollow');
        });
      }
    }, C.button, C.buttonEdge);
    join.setEnabled(open && !!t.letter && this.s.money >= p.price);
    if (open && t.letter && this.s.money < p.price) result.setText(`Otis reads Wren's letter. "Well, if Wren says so." You need $${p.price - this.s.money} more for the membership share.`);
    else if (open && t.letter) result.setText(`Otis reads Wren's letter. "Well, if Wren says so. A share is $${p.price}."`);
    this.button(c, 560, bottom, 200, 56, 'Leave', close);
  }

  // ---------- Hollis Bend, the farm valley east of Fernhollow ----------

  /** The signpost at the road out of Fernhollow: what's down the road, and what it takes. */
  private openValleySign() {
    const been = this.s.visited.includes('hollisbend');
    const { c, close, top } = this.modal('East road  →  Hollis Bend', 'A farm valley of golden fields, red barns, and a grain elevator.', 460);
    const walk = been ? 'Fast travel there from any town sign.' : 'Walk east along the road. Your first trip is on foot; after that, the town signs can take you.';
    this.text(c, 190, top + 96, this.roadSignBody('valley', walk), 16, C.tan, 580);
    this.button(c, 350, top + 460 - 76, 260, 56, 'Got it', close);
  }

  /** The county office: pay once to book the food-safety inspection. */
  private openInspector() {
    const o = T.HOLLIS.office;
    const t = T.hollisbend(this.s);
    const p = T.HOLLIS.certificate;
    const open = T.isOpenAt(o, this.s.minutes);
    const { c, close, top } = this.modal(o.name, open ? o.hello : `Closed right now. Open ${T.hoursOf(o)}.`, 440);
    const status = t.certified ? "You're certified! Show the grocer a clean record and keep it that way."
      : t.booked !== undefined ? `${o.inspector} is booked for day ${t.booked}. Check every grow space for mold before then. If she finds any, she just comes back a week later, free.`
      : `A failed inspection costs nothing except a ${p.retryDays}-day wait.`;
    this.text(c, 190, top + 104, `To sell to the wholesale grocer:\n\n${T.inspectionSteps(this.s)}\n\n${status}`, 16, C.tan, 580);
    const result = this.text(c, 190, top + 296, '', 15, C.amber, 580);
    const bottom = top + 440 - 76;
    const book = this.button(c, 200, bottom, 300, 56, `Book inspection ($${p.price})`, () => {
      result.setText(T.bookInspection(this.s));
      saveGame(this.s);
      this.refreshHud();
      book.setEnabled(false);
    }, C.button, C.buttonEdge);
    book.setEnabled(open && !t.certified && t.booked === undefined && this.s.money >= p.price);
    this.button(c, 560, bottom, 200, 56, 'Leave', close);
    // Once Bea has asked for it, the restaurant licence can be booked here too
    if (t.certified && this.s.towns?.cinderridge?.asked && !T.licensed(this.s)) {
      book.setVisible(false);
      const price = T.licencePrice(this.s);
      const block = T.licenceBlock(this.s);
      result.setText(block ?? `${T.RIDGE.licence.name}: three inspections, with the dates given when you book.`);
      const lic = this.button(c, 200, bottom, 300, 56, price ? `Book licence ($${price})` : 'Book licence (free)', () => {
        result.setText(T.bookLicence(this.s));
        saveGame(this.s);
        this.refreshHud();
        lic.setEnabled(false);
      }, C.button, C.buttonEdge);
      lic.setEnabled(open && !block && this.s.money >= price);
    }
  }

  /** The wholesale grocer before you're certified: a short desk screen pointing to the county office. */
  private openGrocerDesk() {
    const g = T.HOLLIS.grocer;
    const open = T.isOpenAt(g, this.s.minutes);
    const { c, close, top } = this.modal(g.name, open ? g.hello : `Closed right now. Open ${T.hoursOf(g)}.`, 380);
    this.text(c, 190, top + 104, `${g.owner} shakes his head. "I can't buy from a grower without a food-safety certificate. Go see the county office, two doors down."\n\n${T.inspectionSteps(this.s)}`, 16, C.tan, 580);
    this.button(c, 350, top + 380 - 76, 260, 56, 'Leave', close);
  }

  /** Feed & seed: the same stock as the general store (one shop rule), open 7 to 17. */
  private openFeedStore(tab = 0, page = 0, message = '') {
    const h = T.HOLLIS.feedStore;
    const open = T.isOpenAt(h, this.s.minutes);
    const stock = E.storeItems(this.s);
    const groups = STORE_TABS.map((g) => ({ label: g.label, items: stock.filter((i) => g.kinds.includes(i.kind)) })).filter((g) => g.items.length);
    this.shopPanel({
      title: h.name,
      subtitle: open ? h.hello : `Closed right now. Open ${T.hoursOf(h)}.`,
      groups, tab, page, message, canBuy: open, buyWord: () => 'Add', ownedWord: () => 'Owned', where: 'coop', cart: true,
      reopen: (t, p, m) => this.openFeedStore(t, p, m),
    });
  }

  /** The Pruitts' big red barn: buy it once you're certified, add racks as you grow, and grow cremini and portobello on compost trays. */
  private openBarn(tab = 0, page = 0, message = '') {
    const s = this.s;
    if (!T.hollisbend(s).certified) {
      const { c, close, top } = this.modal('The big red barn', 'Faded red paint, wide doors, and a hayloft full of swallows.', 330);
      this.text(c, 190, top + 100, `June Pruitt leans on the fence. "We'd sell the barn to a grower, but only a certified one. The county's strict about food out here. Book the inspection at the county office, and come back when you've passed."\n\n${T.inspectionSteps(s)}`, 16, C.tan, 580);
      this.button(c, 350, top + 330 - 76, 260, 56, 'Leave', close);
      return;
    }
    const bought = s.owned.includes('barn_buy');
    const work = Yard.workOn(s, 'barn');
    const items = G.ECON.shop.filter((i) => i.soldAt === 'barn');
    const level = items.filter((i) => s.owned.includes(i.id)).length;
    this.shopPanel({
      title: bought ? `The big red barn · level ${level} of ${items.length}` : 'The big red barn',
      subtitle: work ? Yard.workText(s, work) : (bought ? 'Your barn, hot and dry. Every rack makes it bigger.' : 'For sale by the Pruitts, with two racks.') + ' Trays and gear are sold at the stores.',
      groups: [{ label: 'Barn upgrades', items }], tab, page, message, canBuy: true,
      buyWord: (i) => (i.id === 'barn_buy' ? 'Buy' : 'Build'),
      ownedWord: () => 'Done',
      reopen: (t, p, m) => { if (m) this.scene.restart({ state: s, at: 'barn', say: m }); else this.openBarn(t, p); },
      extra: {
        label: 'Go in', enabled: bought, onPress: () => {
          s.room = 'barn';
          s.inside = 'barn';
          saveGame(s);
          this.scene.start('Grow', { state: s });
        },
      },
    });
  }

  // ---------- Cinder Ridge, the mountain town at the end of the road ----------

  /** The signpost where the road leaves Hollis Bend: what's up the mountain, and what opens the road. */
  private openRidgeSign() {
    const been = this.s.visited.includes('cinderridge');
    const { c, close, top } = this.modal('East road  →  Cinder Ridge', 'A cold mountain town on an old mining slope. The lodge chef buys only the best.', 460);
    const walk = been ? 'Fast travel there from any town sign.' : 'Walk east up the mountain road. Your first trip is on foot; after that, the town signs can take you.';
    this.text(c, 190, top + 96, this.roadSignBody('ridge', walk), 16, C.tan, 580);
    this.button(c, 350, top + 460 - 76, 260, 56, 'Got it', close);
  }

  /** The lodge: Bea's desk until you're her supplier, then her market (with a button back to her desk). */
  private openLodge() {
    if (T.lodgeSupplier(this.s) && this.s.towns?.cinderridge?.mineLease) return this.openMarket('cinderridge');
    Ui.openLodgeDesk(this);
  }

  /** The trading post: the same stock as the general store (one-shop rule), open 7 to 18. */
  private openTradingPost(tab = 0, page = 0, message = '') {
    const h = T.RIDGE.tradingPost;
    const open = T.isOpenAt(h, this.s.minutes);
    // Its own things first (the truffle rake is only sold up here: Andrew, 26 Dec), then what every shop has
    const stock = [...G.ECON.shop.filter((i) => i.soldAt === 'tradingpost'), ...E.storeItems(this.s)];
    const groups = STORE_TABS.map((g) => ({ label: g.label, items: stock.filter((i) => g.kinds.includes(i.kind)) })).filter((g) => g.items.length);
    this.shopPanel({
      title: h.name,
      subtitle: open ? h.hello : `Closed right now. Open ${T.hoursOf(h)}.`,
      groups, tab, page, message, canBuy: open, buyWord: () => 'Add', ownedWord: () => 'Owned', where: 'coop', cart: true,
      reopen: (t, p, m) => this.openTradingPost(t, p, m),
    });
  }

  /** Wick the lamp-trimmer's cottage: he kept the mine lit, and knows the old workings. */
  private openWick() {
    const w = Fa.CAVE.words;
    const { c, close, top } = this.modal("Wick's cottage", 'Lamps on every shelf, all of them spotless.', 320);
    c.add(this.add.image(230, top + 150, 'portraits-staff', Staff.person('wick')?.frame).setScale(1.5));
    this.text(c, 296, top + 104, Fa.chamberOpen(this.s) ? w.wickAfter : w.wickBefore, 17, C.tan, 480);
    this.button(c, 350, top + 320 - 76, 260, 56, 'Leave', close);
  }

  private goInMine(deep: boolean) {
    const s = this.s;
    s.inside = 'mine';
    if (!deep) s.room = 'mine';
    saveGame(s);
    this.scene.start(deep ? 'Cave' : 'Grow', { state: s });
  }

  /** The old mine: boarded up until Bea has her truffles, then leased here, with a second expansion, the gallery. */
  private openMine(tab = 0, page = 0, message = '', building = false) {
    const s = this.s;
    const words = T.RIDGE.mine;
    if (!s.towns?.cinderridge?.mineLease) {
      const { c, close, top } = this.modal('The old mine', 'Cold air creeps out between the boards.', 300);
      this.text(c, 190, top + 100, words.note, 16, C.tan, 580);
      this.button(c, 350, top + 300 - 76, 260, 56, 'Leave', close);
      return;
    }
    const leased = s.owned.includes('mine_lease');
    const items = G.ECON.shop.filter((i) => i.soldAt === 'mine');
    // Once the deep chamber is open, the door asks which way (and still leads to anything left to build)
    if (leased && Fa.chamberOpen(s) && !building) {
      const left = items.some((i) => !s.owned.includes(i.id));
      const h = left ? 380 : 316;
      const { c, close, top } = this.modal(words.openTitle, 'Which way?', h);
      this.button(c, 280, top + 96, 400, 56, 'The deep chamber', () => { close(); this.goInMine(true); }, C.activity, C.activityEdge);
      this.button(c, 280, top + 162, 400, 56, 'The tunnel', () => { close(); this.goInMine(false); }, C.button, C.buttonEdge);
      if (left) this.button(c, 280, top + 228, 400, 56, 'Build more', () => { close(); this.openMine(0, 0, '', true); }, C.plain, C.plainEdge);
      this.button(c, 380, top + h - 72, 200, 50, 'Leave', close);
      return;
    }
    const level = items.filter((i) => s.owned.includes(i.id)).length;
    this.shopPanel({
      title: leased ? `${words.openTitle} · level ${level} of ${items.length}` : words.openTitle,
      subtitle: leased ? words.openAbout : words.forSale,
      groups: [{ label: 'The mine', items }], tab, page, message, canBuy: true,
      buyWord: (i) => (i.id === 'mine_lease' ? 'Lease' : 'Build'),
      ownedWord: () => 'Done',
      reopen: (t, p, m) => this.openMine(t, p, m, building),
      extra: { label: 'Go in', enabled: leased, onPress: () => this.goInMine(false) },
    });
  }

  /** The old log yard behind the Fernhollow mill: co-op members can buy it and grow shiitake and pioppino on logs. */
  private openLogYard(tab = 0, page = 0, message = '') {
    const s = this.s;
    if (!T.fernhollow(s).member) {
      const { c, close, top } = this.modal('The old log yard', 'Mossy oak logs stacked under a sagging tarp.', 300);
      this.text(c, 190, top + 100, `${T.FERN.owner} leans on the gate. "This yard's for co-op members. Join up at the mill first and we'll talk."`, 16, C.tan, 580);
      this.button(c, 350, top + 300 - 76, 260, 56, 'Leave', close);
      return;
    }
    const bought = s.owned.includes('logyard_buy');
    const items = G.ECON.shop.filter((i) => i.soldAt === 'logyard');
    const groups = [{ label: 'Yard upgrades', items }];
    const level = items.filter((i) => s.owned.includes(i.id)).length;
    this.shopPanel({
      title: bought ? `The log yard · level ${level} of ${items.length}` : 'The log yard',
      subtitle: (bought ? 'Your log yard, east of the mill.' : 'For sale, east of the mill.') + ' Log kits and yard gear are sold at the co-op and the general store.',
      groups, tab, page, message, canBuy: true,
      buyWord: (i) => (i.kind === 'slot' ? (i.id === 'logyard_buy' ? 'Buy' : 'Build') : 'Buy'),
      ownedWord: (i) => (i.kind === 'slot' ? 'Done' : 'Owned'),
      reopen: (t, p, m) => { if (m) this.scene.restart({ state: s, at: 'logyard', say: m }); else this.openLogYard(t, p); },
      extra: {
        label: 'Go in', enabled: bought, onPress: () => {
          s.room = 'logyard';
          s.inside = 'logyard';
          saveGame(s);
          this.scene.start('Grow', { state: s });
        },
      },
    });
  }
}
