import Phaser from 'phaser';
import { openWaiting } from './LedgerScene';
import { checkPages, companyLabel } from '../game/ledger';
import { listenForSales, playSound, soundPlace } from '../ui/sound';
import { installPanel } from '../ui/installPanel';
import * as G from '../game/growLogic';
import * as Gear from '../game/gear';
import { ClockTicker, clockLabel } from '../game/clockTicker';
import { saveGame } from '../game/save';
import type { GameState, Grow } from '../game/types';
import { Button } from '../ui/Button';
import { StatusBar, fitPlace } from '../ui/StatusBar';
import { timeTap } from './SpeedScene';
import { popupOpen, showPopup } from './PopupScene';
import { showGuide, TOUR_BUTTONS, overlaySpot, type TourSpot } from './GuideScene';
import { buildingOf, shedName } from '../game/yard';
import * as Guide from '../game/guide';
import { TOUR_PLACE, tourOn, tourStep } from '../game/bagTour';
import { playChore } from './MiniGameScene';
import { showCards, showMycopedia } from './CardsScene';
import * as Goals from '../game/goals';
import { showGoalNews } from '../ui/goalArt';
import { artFor, allArt } from '../game/catalog';
import * as O from '../game/orders';
import * as T from '../game/towns';
import * as H from '../game/homemade';
import * as Fa from '../game/fantastic';
import * as Staff from '../game/staff';
import * as Land from '../game/land';
import { bookDeepClean, deepCleanOffer } from '../game/deepClean';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { MOLD, OYSTER, PIXEL_SHEETS, bagLook, loadBagSheets } from '../ui/bagArt';
import { ART_SCALE as PX, CARE_ICON, ICON, UI, crisp, framePanel, loadSharedArt } from '../ui/pixel';

// The grow screen. The room picture (480x270 pixel art, drawn 2x) fills the whole screen, and each
// bag carries its own controls: humidity and fresh-air bars along its bottom, Mist and Fan in its top
// corners, a "+" on an empty spot and a Harvest button when it's ready (Andrew's playtest asks, 16 Dec).

/** One mushroom on the planting picker: how many store kits and home-made bags you could start. */
interface KitCard {
  id: string;
  store: number;
  home: number;
  goStore: (compost: boolean) => string;
  goHome: (compost: boolean) => string;
}

const PIXEL_SPRITES = ['shelf-room-day', 'shelf-room-night', 'gear-humidifier', 'gear-fan', 'gear-climate', 'grow-tent-day', 'shed-rack', 'logyard-rack', 'barn-rack', 'mine-rack'];
/**
 * Where bags stand in each kind of grow space, in screen pixels (the art is drawn 2x, so screen = art x 2).
 * 'xs' are the bag centres along a shelf, 'shelves' the y of each shelf top the bags stand on.
 * The cabin shelf shows as many bags as you own spots (1 to 4), centred on the shelf.
 */
const LAYOUT: Record<string, { art: string; xs: number[]; shelves: number[] }> = {
  shelf: { art: 'shelf-room-day', xs: [320, 480, 640, 800], shelves: [344] },
  tent: { art: 'grow-tent-day', xs: [225, 395, 565, 735], shelves: [268, 400] },
  rack: { art: 'shed-rack', xs: [320, 480, 640, 800], shelves: [280, 444] },
  logs: { art: 'logyard-rack', xs: [320, 480, 640, 800], shelves: [280, 444] },
  barn: { art: 'barn-rack', xs: [320, 480, 640, 800], shelves: [280, 444] },
  mine: { art: 'mine-rack', xs: [320, 480, 640, 800], shelves: [280, 444] },
};
/** Grow spaces drawn with a rack picture: everything outside the cabin (the net loft borrows the shed's until it has its own). */
const isRack = (roomId: string) => !G.isCabinRoom(roomId);
const layoutFor = (roomId: string) => LAYOUT[roomId.startsWith('mine') ? 'mine' : roomId.startsWith('barn') ? 'barn' : roomId.startsWith('logyard') ? 'logs' : isRack(roomId) ? 'rack' : roomId.startsWith('tent') ? 'tent' : 'shelf'];
/** Where the cabin shelf's bags go when you own fewer than four spots. */
const SHELF_X: Record<number, number[]> = { 1: [576], 2: [480, 680], 3: [400, 576, 752], 4: [320, 480, 640, 800] };
/** The most bags any one grow space shows at once (two rows of four). */
const MAX_SPRITES = 8;
/** Bottom bar and the info panel at the top right. */
const BAR_Y = 468;
const INFO = { x: 340, y: 58, w: 604, h: 98 };
/** Mist and Fan on each bag: big enough for a thumb, and never tucked under the info panel (Andrew, 21 Dec). */
const CARE_SIZE = 48;
/** Extra tappable edge round each of them, so a thumb that lands just off the button still counts. */
const CARE_PAD = 5;
const CARE_TOP = INFO.y + INFO.h + 3;

interface SlotArt {
  bag: Phaser.GameObjects.Image;
  shroom: Phaser.GameObjects.Image;
  mold: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  hit: Phaser.GameObjects.Zone;
  mist: Button;
  fan: Button;
  action: Button;
  ready: Phaser.GameObjects.Text;
}

const ORDER = { x: 168, y: 128, w: 166, h: 28 }; // the grower's order button, under the helpers and left of the details panel

export class GrowScene extends Phaser.Scene {
  private s!: GameState;
  private startData: { sleepReason?: string; message?: string } = {};
  private feedbackFull = '';
  private feedbackLines = 2;

  private dayText!: Phaser.GameObjects.Text;
  private status!: StatusBar;
  private art!: Phaser.GameObjects.Graphics;
  private rackLetter!: Phaser.GameObjects.Text;
  private bg!: Phaser.GameObjects.Image;
  private climateArt!: Phaser.GameObjects.Image;
  private chamberTab!: Phaser.GameObjects.Text;
  private books!: Phaser.GameObjects.Zone;
  private sparkle!: Phaser.GameObjects.Graphics;
  private roomTabs: Phaser.GameObjects.Text[] = [];
  private orderBtn?: Button;
  private orderKey = '';
  private placeText!: Phaser.GameObjects.Text;
  private humidifier!: Phaser.GameObjects.Image;
  private fanArt!: Phaser.GameObjects.Image;
  private helperKey = '';
  private helperArt: Phaser.GameObjects.GameObject[] = [];
  private slots: SlotArt[] = [];
  private reveal?: number; // the ready bag whose Harvest button shows (mouse over it, or tapped on a phone)
  private slotSpots: { x: number; baseY: number; i: number }[] = []; // where each bag on screen is, for hover
  private stageTitle!: Phaser.GameObjects.Text;
  private riskText!: Phaser.GameObjects.Text;
  private feedback!: Phaser.GameObjects.Text;

  private activitiesBtn!: Button;
  private sleepBtn!: Button;
  private outsideBtn!: Button;
  private goalsBtn!: Button;
  private overlay?: Phaser.GameObjects.Container;
  private gearTags: Phaser.GameObjects.Text[] = []; // what each piece of gear is set to, when it isn't normal
  private clock = new ClockTicker();
  private lastShownClock = '';
  private settled = 0; // how long the cabin has been calm, so a ledger page never cuts in

  constructor() {
    super('Grow');
  }

  init(data: { state: GameState; sleepReason?: string; message?: string }) {
    this.s = data.state;
    delete this.s.outside; // indoors: Continue opens this building
    this.startData = { sleepReason: data.sleepReason, message: data.message };
  }

  preload() {
    loadSharedArt(this);
    this.load.spritesheet('portraits-staff', 'assets/pixel/portraits-staff.png', { frameWidth: 64, frameHeight: 64 });
    for (const key of PIXEL_SPRITES) this.load.image(key, `assets/pixel/${key}.png`);
    for (const key of allArt()) if (!this.textures.exists(key)) this.load.image(key, `assets/pixel/${key}.png`);
    loadBagSheets(this);
  }

  create() {
    // Keep pixel art crisp when scaled up (no blurring), without affecting text.
    crisp(this, ['portraits-staff', ...allArt(), ...PIXEL_SPRITES, ...PIXEL_SHEETS.map(([k]) => k), 'ui-kit', 'ui-icons', 'ui-care']);
    // Older saves don't know which building you're in: work it out from the room on screen
    const r0 = this.s.room ?? 'shelf';
    this.s.inside ??= r0.startsWith('shed') ? buildingOf(r0) as 'shed' : r0.startsWith('loft') ? 'loft' : r0.startsWith('logyard') ? 'logyard' : r0.startsWith('barn') ? 'barn' : r0.startsWith('mine') ? 'mine' : 'cabin';
    // Only buildings in the town you walked into can be shown (Andrew, 17 Dec)
    if (G.townOfRoom(G.currentRoom(this.s)) !== G.townInside(this.s)) this.s.room = G.roomsHere(this.s)[0] ?? 'shelf';
    this.reveal = undefined;
    // Coming in from outside: make sure the picked spot is one in the place you're looking at
    const here = G.spotsIn(this.s, G.currentRoom(this.s));
    if (!here.includes(this.s.selected)) this.s.selected = here[0] ?? 0;
    this.slots = [];
    this.helperKey = '';
    this.helperArt = [];
    this.overlay = undefined;
    this.feedbackFull = '';
    this.clock.reset();
    this.cameras.main.setBackgroundColor('#2f201c');

    // The whole room picture fills the screen behind everything
    this.bg = this.add.image(0, 0, 'shelf-room-day').setOrigin(0).setScale(PX);
    this.climateArt = this.add.image(0, 0, 'gear-climate').setOrigin(0).setScale(PX).setVisible(false);
    this.rackLetter = this.add.text(0, 0, '', {
      fontFamily: SERIF, fontSize: '20px', color: '#4a2f1f', backgroundColor: '#eef2e6', padding: { x: 9, y: 3 },
    }).setOrigin(0.5).setVisible(false);
    // Gear you own stands on the cabin floor
    this.humidifier = this.add.image(300, BAR_Y + 18, 'gear-humidifier').setOrigin(0.5, 1).setScale(PX).setVisible(false);
    this.fanArt = this.add.image(390, BAR_Y + 18, 'gear-fan').setOrigin(0.5, 1).setScale(PX).setVisible(false);

    // Tap a fan, humidifier, or climate controller to change its setting (Andrew, 1 Jan)
    const tappable = (img: Phaser.GameObjects.Image, dials: Gear.Dial[]) => img.setInteractive({ useHandCursor: true }).on('pointerup', () => this.openGear(dials));
    tappable(this.humidifier, ['damp']);
    tappable(this.fanArt, ['air']);
    tappable(this.climateArt, ['damp', 'air']);
    this.gearTags = [0, 1].map(() => this.add.text(0, 0, '', { fontFamily: SANS, fontSize: '14px', color: hex(C.cream), backgroundColor: hex(C.panel), padding: { x: 5, y: 2 }, align: 'center' }).setOrigin(0.5, 0).setDepth(2).setVisible(false));

    for (let i = 0; i < MAX_SPRITES; i++) {
      const bag = this.add.image(0, 0, 'grow-bags', 0).setOrigin(0.5, 1).setScale(PX);
      const shroom = this.add.image(0, 0, 'pearl-oyster-stages', OYSTER.ready).setScale(PX).setVisible(false);
      const mold = this.add.image(0, 0, 'mold', MOLD.spot).setScale(PX).setVisible(false);
      const label = this.add.text(0, 0, '', {
        fontFamily: SERIF, fontSize: '15px', color: hex(C.cream), backgroundColor: hex(C.panel), padding: { x: 6, y: 2 },
      }).setOrigin(0.5, 0).setDepth(4.5); // above the Mist and Fan of the shelf below, so its number stays readable
      // Tapping the bag itself picks it, so its details show at the top right
      const hit = this.add.zone(0, 0, 110, 130).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.tapBag(i));
      this.slots.push({ bag, shroom, mold, label, hit } as SlotArt);
    }
    // Bars, the empty-spot outline and warning marks are drawn over the bags
    this.art = this.add.graphics().setDepth(1);
    // Each bag's own buttons sit on top of everything
    this.slots.forEach((slot, i) => {
      slot.mist = new Button(this, 0, 0, CARE_SIZE, CARE_SIZE, '', () => this.onBag(i, () => (playSound('mist'), Guide.mark(this.s, 'mist'), G.mist(this.s))), C.care, C.careEdge).setDepth(4).setIconArt('ui-care', CARE_ICON.mist);
      slot.mist.repeatGapMs = 60;
      slot.mist.padTap(CARE_PAD);
      slot.fan = new Button(this, 0, 0, CARE_SIZE, CARE_SIZE, '', () => this.onBag(i, () => (playSound('fan'), Guide.mark(this.s, 'fan'), G.fan(this.s))), C.care, C.careEdge).setDepth(4).setIconArt('ui-care', CARE_ICON.fan);
      slot.fan.repeatGapMs = 60;
      slot.fan.padTap(CARE_PAD);
      slot.action = new Button(this, 0, 0, 100, 44, '', () => this.bagAction(i)).setDepth(4);
      slot.ready = this.add.text(0, 0, 'Ready!', { fontFamily: SANS, fontSize: '12px', color: hex(C.amber) }).setOrigin(0.5).setDepth(2).setVisible(false);
      this.tweens.add({ targets: slot.ready, alpha: { from: 1, to: 0.45 }, duration: 600, yoyo: true, repeat: -1 });
    });

    // Top bar
    framePanel(this, -8, -8, 976, 62).setDepth(5);
    this.dayText = this.add.text(20, 12, '', { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) }).setDepth(6);
    timeTap(this, this.s, () => !this.overlay, () => this.refreshClock());
    this.placeText = this.add.text(360, 15, 'Your cabin', { fontFamily: SERIF, fontSize: '19px', color: hex(C.tan) }).setOrigin(0.5, 0).setDepth(6);
    this.status = new StatusBar(this, this.s, () => !this.overlay); // the Menu sits at the end of the top bar (Andrew, 20 Dec)
    // Tabs to switch between grow spaces, once you have more than one
    this.roomTabs = [];
    this.orderBtn = undefined;
    this.orderKey = '';
    Object.keys(G.ROOMS).forEach((id) => {
      const tab = this.add.text(16, 62, G.room(id).short, {
        fontFamily: SERIF, fontSize: '17px', color: hex(C.cream), backgroundColor: hex(C.panel), padding: { x: 10, y: 8 },
      }).setDepth(6).setInteractive({ useHandCursor: true }).setVisible(false);
      tab.on('pointerup', () => this.switchRoom(id));
      tab.setData('room', id);
      this.roomTabs.push(tab);
    });

    // The way through to the deep chamber, once Bea's crew has broken through the back wall
    this.chamberTab = this.add.text(16, 62, Fa.CAVE.words.tab, {
      fontFamily: SERIF, fontSize: '16px', color: hex(C.cream), backgroundColor: hex(C.activity), padding: { x: 10, y: 8 },
    }).setDepth(3).setVisible(false).setInteractive({ useHandCursor: true });
    this.chamberTab.on('pointerup', () => {
      if (this.overlay || popupOpen(this)) return;
      saveGame(this.s);
      this.scene.start('Cave', { state: this.s });
    });
    // The old books by the cabin stove twinkle while they still hold a clue
    this.books = this.add.zone(130, 424, 110, 44).setOrigin(0).setDepth(4);
    this.books.on('pointerup', () => {
      const found = !this.overlay && !popupOpen(this) && Fa.clueAt(this.s, 'books');
      if (!found) return;
      const said = Fa.learn(this.s, found.id, found.clue);
      saveGame(this.s);
      showPopup(this, said.title, said.text);
      this.refresh();
    });
    this.sparkle = this.add.graphics().setDepth(4).setVisible(false);
    for (const [x, y, r] of [[152, 440, 7], [184, 450, 5], [212, 438, 8]]) this.sparkle.fillStyle(0xfff1a8, 1).fillTriangle(x - 2, y, x + 2, y, x, y - r).fillTriangle(x - 2, y, x + 2, y, x, y + r).fillTriangle(x, y - 2, x, y + 2, x - r, y).fillTriangle(x, y - 2, x, y + 2, x + r, y);
    this.tweens.add({ targets: this.sparkle, alpha: { from: 0.25, to: 1 }, duration: 700, yoyo: true, repeat: -1 });

    // Top right: the picked bag's details and the latest message, on a see-through panel
    this.add.rectangle(INFO.x, INFO.y, INFO.w, INFO.h, 0x1f2a24, 0.82).setOrigin(0).setStrokeStyle(2, 0x0f1512, 0.9).setDepth(5);
    const tx = INFO.x + 14, tw = INFO.w - 28;
    this.stageTitle = this.add.text(tx, INFO.y + 6, '', { fontFamily: SANS, fontSize: '17px', color: hex(C.cream), wordWrap: { width: tw }, maxLines: 1 }).setDepth(6);
    this.riskText = this.add.text(tx, INFO.y + 30, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.cream), wordWrap: { width: tw }, maxLines: 2 }).setDepth(6);
    this.feedback = this.add.text(tx, INFO.y + 52, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.amber), wordWrap: { width: tw }, maxLines: 2 }).setDepth(6);
    // Tap the panel to read the whole message in the notebook
    this.add.zone(INFO.x, INFO.y, INFO.w, INFO.h).setOrigin(0).setDepth(6).setInteractive({ useHandCursor: true })
      .on('pointerup', () => !this.overlay && showCards(this, 'notebook', this.s));

    // Bottom: actions for the whole space and the day
    framePanel(this, -8, BAR_Y, 976, 80).setDepth(5);
    const by = BAR_Y + 8, bh = 60;
    const btn = (x: number, w: number, label: string, fn: () => void, color: number, edge: number, icon?: number) =>
      new Button(this, x, by, w, bh, label, fn, color, edge, icon).setDepth(6);
    // Clean moved into Activities (Andrew, 20 Dec: fewer buttons along the bottom)
    // One book for the notebook, orders, goals and badges (Andrew, 19 Dec); a dot shows when something is waiting
    this.goalsBtn = btn(12, 96, '', () => !this.overlay && showMycopedia(this, this.s), C.plain, C.plainEdge).setIconArt('ui-mycopedia'); // the open book (Andrew, 30 Dec)
    this.activitiesBtn = btn(116, 340, 'Activities', () => this.showActivities(), C.activity, C.activityEdge);
    this.outsideBtn = btn(464, 340, 'Go outside', () => this.goOutside(), C.button, C.buttonEdge, ICON.map);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.hoverAt(p));
    this.sleepBtn = btn(812, 136, 'Sleep', () => this.doSleep(), C.night, C.nightEdge, ICON.sleep);
    this.sleepBtn.onDisabledPress = () => !this.overlay && this.setFeedback(G.tooEarlyText());
    // Back from the Goals page: the dot may have gone
    const onClosed = () => this.refresh();
    this.game.events.on('cards-closed', onClosed);
    this.events.once('shutdown', () => this.game.events.off('cards-closed', onClosed));

    this.refresh();
    if (this.startData.message) this.setFeedback(this.startData.message);
    if (this.startData.sleepReason) this.doSleep(this.startData.sleepReason);
    this.offerInstall();
    soundPlace(this.s.inside === 'cabin' ? 'cabin' : 'quiet', this.s);
    if (this.s.ledger?.opening && this.s.inside === 'cabin' && !this.overlay) openWaiting(this, this.s);
    this.settled = 0;
    showGuide(this, this.s, 'cabin');
    // Showing a new manager round: walking into a building counts it
    const seen = Land.visit(this.s, G.townOfRoom(G.currentRoom(this.s)));
    if (seen) {
      saveGame(this.s);
      this.setFeedback(seen);
    }
  }

  /** "Grower's order", once your grower works this place: what to keep planted on this rack. */
  private drawOrderButton(roomId: string) {
    const place = Land.placeOfRoom(roomId);
    const show = !!place && !!Land.growerAt(this.s, place);
    const want = this.s.land?.orders[roomId];
    const label = show ? `Order: ${want ? G.species(want).name : 'yours'}` : '';
    if (label === this.orderKey) return;
    this.orderKey = label;
    this.orderBtn?.destroy();
    this.orderBtn = show ? new Button(this, ORDER.x, ORDER.y, ORDER.w, ORDER.h, label, () => !this.overlay && this.showOrders(), want ? C.button : C.plain, want ? C.buttonEdge : C.plainEdge).setDepth(4) : undefined;
  }

  /** The settings panel for this rack's fan, humidifier, or climate controller (both). */
  private openGear(dials: Gear.Dial[]) {
    if (this.overlay || popupOpen(this) || tourOn(this.s)) return;
    const s = this.s, roomId = G.currentRoom(s);
    const owned = G.ownedGear(s, roomId);
    const has = { air: owned.some((i) => i.autoFreshAir), damp: owned.some((i) => i.autoHumidity) };
    const c = this.add.container(0, 0).setDepth(10);
    this.overlay = c;
    const close = () => { c.destroy(); this.overlay = undefined; };
    const kinds = [...new Set(G.spotsIn(s, roomId).map((i) => s.grows[i]).filter((g) => g && g.stage !== 'lost' && g.stage !== 'spent').map((g) => g!.speciesId))];
    const shown = kinds.slice(0, 4);
    const h = 208 + dials.length * 86 + Math.max(1, shown.length) * 24;
    const top = (540 - h) / 2;
    c.add([this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive(), framePanel(this, 190, top, 580, h)]);
    const say = (x: number, y: number, text: string, size: number, color: number, font = SANS) => {
      const t = this.add.text(x, y, text, { fontFamily: font, fontSize: `${size}px`, color: hex(color), wordWrap: { width: 530 } });
      c.add(t);
      return t;
    };
    say(480, top + 16, `${G.room(roomId).short}: ${dials.length > 1 ? 'climate controller' : Gear.dialName(dials[0])}`, 24, C.cream, SERIF).setOrigin(0.5, 0);
    say(480, top + 50, Gear.words('about'), 15, C.tan).setOrigin(0.5, 0);
    dials.forEach((d, k) => {
      const y = top + 80 + k * 86;
      say(215, y, Gear.words(d), 16, C.cream);
      Gear.LEVELS.forEach((level, i) => {
        const on = Gear.levelOf(s, roomId, d) === level;
        c.add(new Button(this, 210 + i * 136, y + 24, 130, 48, Gear.words(level), () => {
          Gear.setLevel(s, roomId, d, level);
          saveGame(s);
          close();
          this.refresh();
          this.setFeedback(Gear.words('set', { place: G.room(roomId).short, gear: Gear.dialName(d), level: Gear.words(level).toLowerCase() }));
          this.openGear(dials);
        }, on ? C.button : C.plain, on ? C.buttonEdge : C.plainEdge).setSelected(on));
      });
    });
    const y = top + 84 + dials.length * 86;
    say(215, y, Gear.words(shown.length ? 'onRack' : 'empty'), 15, C.tan);
    shown.forEach((id, i) => {
      const v = Gear.verdict(s, roomId, G.species(id), has);
      say(215, y + 22 + i * 24, v.text, 16, v.mood === 'loves' ? C.gold : v.mood === 'bad' ? C.amber : C.cream).fitLines(1, 13);
    });
    c.add(new Button(this, 380, top + h - 64, 200, 50, 'Done', close, C.plain, C.plainEdge));
  }

  private showOrders() {
    const s = this.s;
    const roomId = G.currentRoom(s);
    const c = this.add.container(0, 0).setDepth(10);
    this.overlay = c;
    const close = () => { c.destroy(); this.overlay = undefined; };
    const choices = Land.orderChoices(s, roomId);
    const rows = Math.ceil((choices.length + 1) / 2);
    const h = 170 + rows * 58;
    const top = (540 - h) / 2;
    c.add([this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive(), framePanel(this, 170, top, 620, h)]);
    c.add(this.add.text(480, top + 16, `${G.room(roomId).short}: grower's order`, { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) }).setOrigin(0.5, 0));
    c.add(this.add.text(480, top + 50, "Pick what your grower keeps planted here. Your own kits go first, then Dell Pruitt's wagon delivers at store price plus a little.", {
      fontFamily: SANS, fontSize: '14px', color: hex(C.tan), align: 'center', wordWrap: { width: 570 },
    }).setOrigin(0.5, 0));
    [undefined, ...choices].forEach((id, i) => {
      const on = s.land?.orders[roomId] === id;
      const label = id ? `${G.species(id).name} · $${Land.wagonPrice(id)}` : 'Leave this rack to me';
      c.add(new Button(this, 190 + (i % 2) * 295, top + 98 + Math.floor(i / 2) * 58, 285, 50, label, () => {
        const msg = Land.setOrder(s, roomId, id);
        saveGame(s);
        close();
        this.refresh();
        this.setFeedback(msg);
      }, on ? C.button : C.plain, on ? C.buttonEdge : C.plainEdge).setSelected(on));
    });
    c.add(new Button(this, 380, top + h - 62, 200, 50, 'Back', close, C.plain, C.plainEdge));
  }

  /** For the new-player guide: the button or bag a tip is about. */
  guideTarget(tipId: string, point?: string): Phaser.Geom.Rectangle | undefined {
    const shown = this.slots.filter((sl) => sl.bag.visible);
    switch (tipId) {
      case 'open_kit': {
        const plus = this.slots.find((sl) => sl.action.visible && sl.action.caption() === '+');
        return plus?.action.area();
      }
      case 'care': {
        const sl = shown.find((x) => x.mist.visible);
        if (!sl) return undefined;
        return Phaser.Geom.Rectangle.Union(sl.mist.area(), sl.fan.area());
      }
      case 'harvest': {
        const b = this.slotSpots.find((x) => this.s.grows[x.i]?.stage === 'ready');
        return b ? new Phaser.Geom.Rectangle(b.x - 58, b.baseY - 128, 116, 132) : undefined;
      }
      case 'wait': return this.outsideBtn.area();
      case 'bedtime': return this.sleepBtn.area(); // (only in the evening of day 1; the daily-routine tip never points at the moon)
      case 'sell': return this.outsideBtn.area();
      case 'goals': return this.goalsBtn.area();
      case 'mold': return this.activitiesBtn.area(); // Clean / Cut out lives in Activities now
      default:
        // A milestone about somewhere outdoors points at the door; Mycopedia is its own button here
        if (!point) return undefined;
        return point === 'mycopedia' ? this.goalsBtn.area() : this.outsideBtn.area();
    }
  }

  /** For the first-bag tour: the one thing to tap right now, or where to walk. */
  tourSpot(): TourSpot {
    const step = tourStep(this.s);
    if (this.overlay) return overlaySpot(this.overlay, TOUR_BUTTONS[step] ?? []);
    if (step === 'prep') return { moment: 'activities', rect: this.activitiesBtn.area() };
    if (step === 'plant') {
      const plus = this.slots.find((sl) => sl.action.visible && sl.action.caption() === '+');
      return { moment: 'spot', rect: plus?.action.area() };
    }
    return { moment: 'walk', walkTo: TOUR_PLACE[step] };
  }

  guideBusy(): boolean {
    return !!this.overlay;
  }

  /** For the guide: the bag buttons on screen (Mist, Fan, Harvest...), which its card must not cover. */
  guideAvoid(): Phaser.Geom.Rectangle[] {
    return this.slots.filter((sl) => sl.bag.visible).flatMap((sl) => [sl.mist, sl.fan, sl.action]).filter((b) => b.visible).map((b) => b.area());
  }

  /** Which spot (index into grows) the k-th bag on screen is. */
  private spotAt(k: number): number | undefined {
    return G.spotsIn(this.s, G.currentRoom(this.s))[k];
  }

  /** Tapping a bag picks it; on a ready bag it also shows the Harvest button (how phones see it). */
  private tapBag(k: number) {
    const i = this.spotAt(k);
    if (this.overlay || i === undefined) return;
    const ready = this.s.grows[i]?.stage === 'ready';
    if (ready && this.reveal !== i) {
      this.reveal = i;
      if (i === this.s.selected) this.refresh();
    }
    this.selectSlot(i);
  }

  /** With a mouse, the Harvest button shows while the pointer is over a ready bag. */
  private hoverAt(p: Phaser.Input.Pointer) {
    if (this.overlay || p.wasTouch) return;
    const over = this.slotSpots.find((b) => Math.abs(p.x - b.x) <= 58 && p.y >= b.baseY - 128 && p.y <= b.baseY + 4);
    const next = over && this.s.grows[over.i]?.stage === 'ready' ? over.i : undefined;
    if (next !== this.reveal) {
      this.reveal = next;
      this.refresh();
    }
  }

  private selectSlot(i: number | undefined) {
    if (this.overlay || i === undefined || i >= this.s.grows.length || i === this.s.selected) return;
    this.s.selected = i;
    this.feedback.setText('');
    this.feedbackFull = '';
    saveGame(this.s);
    this.refresh();
  }

  /** A button on a bag: pick that bag, then do the action on it. */
  private onBag(k: number, fn: () => string) {
    const i = this.spotAt(k);
    if (this.overlay || i === undefined) return;
    this.s.selected = i;
    this.act(fn());
  }

  /** The big button on a bag: "+" starts a kit, Harvest picks, Compost / Throw out clears it. */
  private bagAction(k: number) {
    const i = this.spotAt(k);
    if (this.overlay || i === undefined) return;
    this.s.selected = i;
    const g = G.cur(this.s);
    if (!g) {
      // Only offer kits that grow here (chestnuts only grow in the net loft)
      const here = G.roomOf(this.s, i);
      const all = G.kitsInStock(this.s);
      const ids = all.filter((id) => G.growsIn(id, here));
      // Home-made bags (Andrew, 18 Dec): a straw bag plus spawn, offered next to the store kits
      const home = H.homemadeChoices(this.s, i);
      const sup = G.supplies(this.s);
      if (!all.length && !home.length) {
        this.act('No kits in the cupboard. Buy some at the general store in Port Bellows (tap Go outside).');
        return;
      }
      // Picture cards (Andrew, 18 Dec): one per mushroom, with how many store kits and home-made bags you can start
      const cards: KitCard[] = [...new Set([...ids, ...home])].map((id) => ({
        id,
        store: ids.includes(id) ? this.s.kitStock[id] : 0,
        home: home.includes(id) ? Math.min(sup.strawBags, sup.spawn[id] ?? 0) : 0,
        goStore: (mix) => G.startKit(this.s, id, mix),
        goHome: (mix) => H.startHomemade(this.s, id, mix),
      }));
      if (!cards.length) this.act(G.startKit(this.s, all[0]));
      else this.chooseKit(cards);
    } else if (g.stage === 'spent' || g.stage === 'lost') this.act(G.compost(this.s));
    else if (G.canHarvest(g)) { playSound('pick'); this.act(G.harvest(this.s)); }
  }

  /** Shows a message in the info panel, trimmed to two lines; the full text is in the notebook. */
  private setFeedback(full: string) {
    this.feedbackFull = full;
    const fits = (t: string) => this.feedback.getWrappedText(t).length <= this.feedbackLines;
    if (fits(full)) {
      this.feedback.setText(full);
      return;
    }
    const words = full.split(' ');
    while (words.length > 4 && !fits(words.join(' ') + '… (tap for more)')) words.pop();
    this.feedback.setText(words.join(' ') + '… (tap for more)');
  }

  private refresh() {
    const s = this.s;
    const g = G.cur(s);
    this.refreshClock();
    this.status.refresh();
    fitPlace(this.placeText, this.dayText, this.status, 360);

    const multi = s.grows.length > 1;
    const label = G.stageLabel(g);
    const name = multi ? `${G.spotName(s, s.selected)} · ` : '';
    if (!g) {
      const kits = G.kitsTotal(s);
      this.stageTitle.setText(`${name}${kits > 0 || H.canMakeAny(s) ? 'Empty spot. Tap + to start a kit.' : 'No kits left. Buy more at a store, or make one in Activities.'}`);
    } else this.stageTitle.setText(`${name}${g.homemade ? 'Home-made ' : ''}${g.homemade ? G.species(g.speciesId).name.toLowerCase() : G.species(g.speciesId).name}: ${label.title}${label.title.endsWith('!') ? '' : '.'} ${label.detail}`);
    this.setRiskText();
    if (g && G.needsCare(g)) {
      // The bars on the bag, in words (so colour isn't the only clue)
      const sp = G.species(g.speciesId);
      const line = Gear.careLines(sp);
      const loves = (d: Gear.Dial, v: number) => { const b = Gear.likedBand(sp, d); return b && v >= b[0] && v <= b[1] ? '♥' : '✓'; };
      const hum = g.humidity < line.dry ? '✗ dry, mist' : g.humidity >= line.wet ? '✗ too wet' : loves('damp', g.humidity);
      const air = g.freshAir < line.stale ? '✗ stuffy, fan' : loves('air', g.freshAir);
      const gear = G.gearRunning(s, G.currentRoom(s));
      const room = G.currentRoom(s);
      const set = (['damp', 'air'] as const).filter((d) => (d === 'air' ? gear.air : gear.humidity && gear.humidity !== 'tent on') && Gear.levelOf(s, room, d) !== 'normal')
        .map((d) => `${Gear.dialName(d)} ${Gear.levelOf(s, room, d)}`).join(', ');
      const auto = set ? ` (${set})` : gear.controller ? ' (controller on)' : gear.humidity || gear.air ? ' (gear on)' : '';
      const risk = this.riskText.text.replace(/^\S+ \d+% clean\s+·\s+/, '');
      this.riskText.setText(`Humidity ${g.humidity}% ${hum} · Air ${g.freshAir}% ${air}${auto} · ${risk}`);
    }
    this.stageTitle.fitLines(1, 13);
    this.riskText.fitLines(2, 13);
    // The message goes under the details, in whatever room is left (one or two lines)
    this.feedback.setY(this.riskText.y + (this.riskText.text ? this.riskText.height + 2 : 0));
    this.feedbackLines = Math.max(1, Math.min(2, Math.floor((INFO.y + INFO.h - this.feedback.y) / 18)));
    this.feedback.setMaxLines(this.feedbackLines);
    if (this.feedbackFull) this.setFeedback(this.feedbackFull);
    this.drawArt();

    // A mold spot to cut out puts a dot on Activities, where Clean / Cut out lives now
    this.activitiesBtn.setText(this.cleanState().spot ? 'Activities •' : 'Activities');
    this.sleepBtn.setText(G.sleepLabel(s)).setEnabled(G.canSleepNow(s));
    this.goalsBtn.setDot(!!Goals.rewardsWaiting(s) || !!O.activeOrder(s));
    listenForSales(s);
    checkPages(s);
    showGoalNews(this, s);
  }

  /** Draws the grow space on screen: the room picture, its gear, and every bag with its own controls. */
  private drawArt() {
    const a = this.art;
    a.clear();
    const s = this.s;
    const roomId = G.currentRoom(s);
    if (!s.spotRooms?.length) s.spotRooms = s.grows.map(() => 'shelf');
    const spots = G.spotsIn(s, roomId);
    if (!spots.includes(s.selected)) s.selected = spots[0] ?? 0;
    const inRack = isRack(roomId);
    const twoRows = roomId.startsWith('tent') || inRack;
    this.placeText.setText(roomId.startsWith('mine') ? 'The old mine' : roomId.startsWith('barn') ? 'The big red barn' : roomId.startsWith('logyard') ? 'The log yard' : roomId.startsWith('loft') ? 'The net loft' : inRack ? shedName(buildingOf(roomId)) : roomId === 'tent2' ? 'Second grow tent' : roomId === 'tent' ? 'Grow tent' : roomId === 'kitchen' ? 'The cabin kitchen' : companyLabel(s) || 'Your cabin');
    this.status.refresh();
    fitPlace(this.placeText, this.dayText, this.status, 360);

    // Tabs, once there's more than one grow space in this town
    let owned = G.roomsHere(s);
    // Too many racks for one column: this building's, and a way into each of the others
    if (owned.length > 9) {
      const of = (r: string) => (G.isCabinRoom(r) ? 'cabin' : buildingOf(r));
      const firsts = new Set<string>();
      owned = owned.filter((r) => of(r) === of(roomId) || (!firsts.has(of(r)) && !!firsts.add(of(r))));
    }
    let ty = 62;
    for (const tab of this.roomTabs) {
      const id = tab.getData('room') as string;
      const have = owned.length > 1 && owned.includes(id);
      const warn = G.spotsIn(s, id).some((i) => this.needsAttention(s.grows[i]));
      const on = id === roomId;
      const box = G.boxedGear(s, id).length > 0; // a dot: new gear to install in there
      tab.setVisible(have).setText(`${on ? '▶ ' : ''}${G.room(id).short}${warn ? ' ⚠' : ''}${box ? ' •' : ''}`)
        .setColor(hex(on ? C.cream : C.tan)).setBackgroundColor(hex(on ? C.button : C.panel));
      // Stacked down the left edge, so they never run into the details panel (Andrew, 17 Dec)
      if (have) { tab.setPosition(16, ty); ty += tab.height + 6; }
    }

    this.chamberTab.setVisible(roomId.startsWith('mine') && s.inside === 'mine' && Fa.chamberOpen(s)).setPosition(16, ty);
    const twinkle = roomId === 'shelf' && !!Fa.clueAt(s, 'books');
    this.sparkle.setVisible(twinkle);
    if (twinkle) this.books.setInteractive({ useHandCursor: true });
    else this.books.disableInteractive();

    // The room picture: the cabin is lantern-lit after 7 PM; the tent and racks just dim
    const night = s.minutes >= 19 * 60;
    const lay = layoutFor(roomId);
    this.bg.setTexture(lay.art === 'shelf-room-day' && night ? 'shelf-room-night' : lay.art)
      .setTint(lay.art !== 'shelf-room-day' && lay.art !== 'mine-rack' && night ? 0x9088a8 : 0xffffff);
    this.drawSpace(roomId);
    this.drawHelpers(roomId);
    this.drawOrderButton(roomId);

    const multi = s.grows.length > 1;
    this.slotSpots = [];
    this.slots.forEach((slot, k) => {
      const i = spots[k];
      const has = i !== undefined;
      const x = twoRows ? lay.xs[k % 4] : (SHELF_X[spots.length] ?? SHELF_X[4])[k] ?? 480;
      const baseY = lay.shelves[Math.floor(k / 4)] ?? lay.shelves[0];
      const g = has ? s.grows[i] : null;
      slot.hit.setPosition(x, baseY - 62);
      if (has) this.slotSpots.push({ x, baseY, i });
      if (has) slot.hit.setInteractive({ useHandCursor: true });
      else slot.hit.disableInteractive();
      slot.label.setVisible(has && multi).setPosition(x, baseY + 4);
      if (has && multi) {
        const sel = i === s.selected;
        // In two-row spaces the label sits between the Mist and Fan below it, so it stays short: the frame shows the pick
        slot.label.setText(`${sel && !twoRows ? '▶ ' : ''}${twoRows ? k + 1 : G.spotLabel(s, i)}${this.needsAttention(g) ? ' ⚠' : ''}`)
          .setColor(hex(sel ? C.cream : C.tan))
          .setBackgroundColor(hex(sel ? C.button : C.panel));
      }
      this.drawSlot(slot, has ? g : undefined, x, baseY, i === this.reveal);
      if (has && multi && i === s.selected) {
        // A soft frame around the picked bag
        a.lineStyle(3, 0xfff1c8, 0.85).strokeRoundedRect(x - 58, baseY - 128, 116, 132, 8);
      }
    });
  }

  /**
   * Helpers you've hired for this grow space, in a strip right of the place tabs (a long list of tabs used to
   * cover them: Andrew, 21 Dec). Tap one for their card. More than three: the last tile counts the rest.
   */
  private drawHelpers(roomId: string) {
    const crew = Staff.hired(this.s).filter((h) => Staff.STAFF.places[h.place]?.rooms.includes(roomId));
    const key = `${roomId}|${crew.map((h) => h.id + (h.off ? '-off' : '')).join(',')}`;
    if (key === this.helperKey) return;
    this.helperKey = key;
    this.helperArt.forEach((o) => o.destroy());
    this.helperArt = [];
    const ids = crew.map((h) => h.id);
    const faces = crew.length > 3 ? 2 : crew.length;
    const tile = (k: number, label: string) => {
      const x = 170 + k * 62;
      this.helperArt.push(this.add.text(x, 110, label, {
        fontFamily: SERIF, fontSize: '13px', color: hex(C.cream), backgroundColor: hex(C.panel), padding: { x: 4, y: 1 },
      }).setOrigin(0.5, 0).setDepth(3));
      const hit = this.add.zone(x, 95, 60, 74).setDepth(4).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => !this.overlay && this.showWorker(ids, k));
      this.helperArt.push(hit);
      return x;
    };
    crew.slice(0, faces).forEach((h, k) => {
      const p = Staff.person(h.id);
      if (!p) return;
      this.helperArt.push(this.workerFace(h, tile(k, h.off ? 'Day off' : p.name), 84, 48).setDepth(3));
    });
    if (crew.length > faces) {
      const x = tile(faces, 'More');
      this.helperArt.push(this.add.rectangle(x, 84, 48, 48, C.panel, 0.9).setStrokeStyle(2, C.panelEdge).setDepth(3));
      this.helperArt.push(this.add.text(x, 84, `+${crew.length - faces}`, { fontFamily: SERIF, fontSize: '20px', color: hex(C.cream) }).setOrigin(0.5).setDepth(3));
    }
  }

  /** A helper's portrait: greyed on a day off. */
  private workerFace(h: { id: string; off?: boolean }, x: number, y: number, size: number) {
    const p = Staff.person(h.id)!;
    const face = this.add.image(x, y, 'portraits-staff', p.frame).setDisplaySize(size, size);
    if (h.off) face.setTint(0x777777);
    else if (p.tint) face.setTint(Phaser.Display.Color.HexStringToColor(p.tint).color);
    return face;
  }

  /**
   * One helper's card (Andrew, 21 Dec): a big picture, what they do, where they work, and the choices about them.
   * 'ids' are the helpers to flip through; it stays the same while the card is open, even if you move someone.
   */
  private showWorker(ids: string[], at: number, message = '', firing = false) {
    const s = this.s;
    const h = Staff.hiredAs(s, ids[at]);
    const p = h && Staff.person(h.id);
    if (!h || !p) return;
    const role = Staff.STAFF.roles[p.role];
    const c = this.add.container(0, 0).setDepth(10);
    this.overlay = c;
    const close = () => { c.destroy(); this.overlay = undefined; };
    const reopen = (msg: string, i = at, list = ids, fire = false) => {
      close();
      saveGame(s);
      this.refresh();
      if (list.length) this.showWorker(list, i, msg, fire);
      else this.setFeedback(msg);
    };
    const words = (x: number, y: number, t: string, size: number, color: number, w: number) => {
      const o = this.add.text(x, y, t, { fontFamily: SANS, fontSize: `${size}px`, color: hex(color), wordWrap: { width: w } });
      c.add(o);
      return o;
    };
    c.add([this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive(), framePanel(this, 130, 14, 700, 516)]);
    c.add([framePanel(this, 156, 44, 212, 212, UI.paperPanel), this.workerFace(h, 262, 150, 192)]);
    c.add(this.add.text(392, 46, p.name, { fontFamily: SERIF, fontSize: '30px', color: hex(C.cream) }));
    const n = Staff.roomsAt(s, h.place);
    words(392, 86, `${role.name}  ·  $${Staff.wageFor(s, h)} a day  ·  ${n} rack${n === 1 ? '' : 's'} or room${n === 1 ? '' : 's'}`, 17, C.amber, 410).fitLines(1);
    words(392, 114, p.about, 16, C.tan, 410).fitLines(2);
    words(392, 160, p.role === 'picker' ? 'Picks every ready bag each morning, into your basket.' : role.does, 16, C.cream, 410).fitLines(2);
    const slip = Math.round(Staff.mistakeChance(h.daysWorked) * 100);
    words(392, 206, h.off ? "Took today off: you couldn't pay the wage." : `Worked ${h.daysWorked} day${h.daysWorked === 1 ? '' : 's'} for you. Slips up about ${slip} time${slip === 1 ? '' : 's'} in 100.`, 16, h.off ? C.amber : C.tan, 410).fitLines(2);

    // Where they work: every place you can send them, with the current one pushed in
    const places = Staff.places(s);
    words(160, 268, 'Works at', 16, C.tan, 200);
    const pw = Math.floor((640 - 10 * (places.length - 1)) / Math.max(2, places.length));
    places.forEach((pl, i) => {
      const here = pl.id === h.place;
      c.add(new Button(this, 160 + i * (pw + 10), 290, pw, 48, pl.short, () => { if (!here) reopen(Staff.hire(s, p.id, pl.id)); },
        here ? C.button : C.plain, here ? C.buttonEdge : C.plainEdge).setSelected(here));
    });
    if (p.role === 'picker' && h.place === 'hollisbend') {
      // Cremini left two days open into portobellos: the choice is for every picker in the barn
      const wait = Staff.pickPortobellos(s);
      words(160, 346, 'Cremini trays (all barn pickers)', 16, C.tan, 640);
      const pick = (x: number, label: string, on: boolean) => c.add(new Button(this, x, 368, 315, 48, label,
        () => { if (on !== wait) reopen(Staff.setPickPortobellos(s, on)); }, on === wait ? C.button : C.plain, on === wait ? C.buttonEdge : C.plainEdge).setSelected(on === wait));
      pick(160, 'Pick as cremini', false);
      pick(485, `Wait for portobellos +$${Staff.STAFF.portobelloExtra}/day`, true);
    } else if (p.role === 'keeper') {
      const deep = this.deepCleanButton(160, 368, 640, 48, (msg) => reopen(msg));
      if (deep) c.add(deep);
    }
    words(160, 422, firing ? `Fire ${p.name}? You can hire them again at the job board.` : message, 15, C.amber, 640).fitLines(2);
    c.add(new Button(this, 160, 462, 170, 46, firing ? 'Fire now' : 'Fire', () => {
      if (!firing) return reopen('', at, ids, true);
      const rest = ids.filter((id) => id !== p.id);
      reopen(Staff.letGo(s, p.id), Math.min(at, rest.length - 1), rest);
    }, C.danger, C.dangerEdge));
    if (ids.length > 1) {
      const flip = (d: number) => reopen('', (at + d + ids.length) % ids.length);
      c.add(new Button(this, 385, 462, 60, 46, '◀', () => flip(-1), C.plain, C.plainEdge));
      c.add(this.add.text(480, 485, `${at + 1} of ${ids.length}`, { fontFamily: SERIF, fontSize: '17px', color: hex(C.cream) }).setOrigin(0.5));
      c.add(new Button(this, 515, 462, 60, 46, '▶', () => flip(1), C.plain, C.plainEdge));
    }
    c.add(new Button(this, 630, 462, 170, 46, firing ? 'Keep' : 'Back', () => (firing ? reopen('') : close()), C.plain, C.plainEdge));
  }

  /** Gear on the walls and floor, the rack number, and the shed's air filter. */
  private drawSpace(roomId: string) {
    const a = this.art;
    const inRack = isRack(roomId);
    const gear = G.gearRunning(this.s, roomId);
    // Cabin gear stands on the floor
    const cabin = roomId === 'shelf' || roomId === 'kitchen';
    const humidifier = !gear.controller && !!gear.humidity && gear.humidity !== 'tent on';
    const fan = !gear.controller && !!gear.air;
    // In the cabin it stands bottom left; in tents and racks it stands clear of the bags, bottom right
    this.humidifier.setVisible(humidifier).setPosition(cabin ? 300 : 905, BAR_Y + (cabin ? 18 : 0));
    this.fanArt.setVisible(fan).setPosition(cabin ? (humidifier ? 390 : 300) : 905, BAR_Y + (cabin ? 18 : humidifier ? -96 : 0));
    if (cabin && gear.tent) {
      // The humidity tent: a clear plastic cover over the whole shelf (placeholder until pixel art)
      a.fillStyle(0xeaf4f4, 0.1).fillRoundedRect(236, 170, 690, 176, { tl: 26, tr: 26, bl: 0, br: 0 });
      a.lineStyle(2, 0xeaf4f4, 0.45).strokeRoundedRect(236, 170, 690, 176, { tl: 26, tr: 26, bl: 0, br: 0 });
    }
    // The climate box hangs on the wall, right of the bags
    this.climateArt.setVisible(!cabin && gear.controller).setPosition(roomId.startsWith('tent') ? 862 : 860, roomId.startsWith('tent') ? 160 : 170);
    // A little tag says when a setting isn't normal
    const box = !cabin && gear.controller;
    const tags: [Gear.Dial, Phaser.GameObjects.Image][] = box ? [['damp', this.climateArt], ['air', this.climateArt]] : [...(humidifier ? [['damp', this.humidifier] as [Gear.Dial, Phaser.GameObjects.Image]] : []), ...(fan ? [['air', this.fanArt] as [Gear.Dial, Phaser.GameObjects.Image]] : [])];
    this.gearTags.forEach((t) => t.setVisible(false));
    tags.filter(([d]) => Gear.levelOf(this.s, roomId, d) !== 'normal').forEach(([d, img], i) => {
      const r = img.getBounds();
      const level = Gear.words(Gear.levelOf(this.s, roomId, d));
      this.gearTags[i].setText(box ? `${d === 'air' ? 'Fan' : 'Humid'}: ${level.toLowerCase()}` : level).setPosition(r.centerX, box ? r.bottom + 2 + i * 22 : r.bottom - 20).setVisible(true);
    });
    this.rackLetter.setVisible(inRack).setText(`Rack ${roomId.match(/\d+$/)?.[0] ?? 1}`).setPosition(124, 432);
    if ((roomId.startsWith('shed') && G.installed(this.s, `${buildingOf(roomId)}_cleanroom`)) || (roomId.startsWith('barn') && G.installed(this.s, 'barn_scrubber'))) {
      // The air filter: a pale vent box (drawn, no pixel art yet) by the window
      const fx = 70, fy = 160;
      a.fillStyle(0xd8dcd6, 1).fillRect(fx, fy, 44, 34);
      a.lineStyle(2, 0x6b7471, 1);
      for (let k = 0; k < 6; k++) a.lineBetween(fx + 4, fy + 5 + k * 5, fx + 40, fy + 5 + k * 5);
    }
  }

  /** g === undefined means this spot isn't owned yet; null means owned but empty. */
  private drawSlot(slot: SlotArt, g: Grow | null | undefined, x: number, baseY: number, revealed = false) {
    const a = this.art;
    const { bag, shroom, mold, mist, fan, action } = slot;
    shroom.setVisible(false);
    mold.setVisible(false);
    mist.setVisible(false);
    fan.setVisible(false);
    action.setVisible(false);
    slot.ready.setVisible(false);
    bag.clearTint().setPosition(x, baseY + PX);
    if (g === undefined) {
      bag.setVisible(false);
      return;
    }
    if (!g) {
      // An empty spot waiting for a kit: a dashed outline with a "+" to start one
      bag.setVisible(false);
      a.lineStyle(3, 0x2a1a12, 0.7);
      for (let y = baseY - 116; y < baseY - 4; y += 14) {
        a.lineBetween(x - 46, y, x - 46, y + 7).lineBetween(x + 46, y, x + 46, y + 7);
      }
      for (let xx = x - 46; xx < x + 46; xx += 14) a.lineBetween(xx, baseY - 116, xx + 7, baseY - 116);
      this.placeAction(action, '+', x, baseY - 60, 56, 56, G.kitsTotal(this.s) > 0 || H.canMakeAny(this.s));
      return;
    }
    // Which bag, mushroom and mold pictures to show is decided in src/ui/bagArt.ts (shared with the Kits menu)
    const look = bagLook(g, G.currentRoom(this.s));
    const sp = G.species(g.speciesId);
    bag.setTexture(look.bagKey, look.bagFrame);
    bag.setVisible(true);
    const top = baseY + PX - bag.displayHeight;

    if (look.mold === 'lost') {
      // Ruined: mold all over the bag
      mold.setFrame(MOLD.lost).setPosition(x, top + 64).setVisible(true);
      if (look.moldTint === undefined) mold.clearTint(); else mold.setTint(look.moldTint);
    }
    if (g.stage === 'lost' || g.stage === 'spent') {
      this.placeAction(action, g.stage === 'lost' ? 'Throw out' : 'Compost', x, baseY - 54, 104, 44, true);
      return;
    }
    if (look.mold === 'spot') {
      // A spot of mold, with a warning marker so it doesn't rely on colour alone
      mold.setFrame(MOLD.spot).setPosition(x - 22, top + 84).setVisible(true);
      if (look.moldTint === undefined) mold.clearTint(); else mold.setTint(look.moldTint);
      const wx = x, wy = top + 60;
      a.fillStyle(0x2a1a12, 1).fillTriangle(wx - 18, wy + 16, wx, wy - 16, wx + 18, wy + 16);
      a.fillStyle(C.red, 1).fillTriangle(wx - 14, wy + 13, wx, wy - 12, wx + 14, wy + 13);
      a.fillStyle(C.cream, 1).fillRect(wx - 1, wy - 4, 3, 9).fillRect(wx - 1, wy + 7, 3, 3);
    }

    // Mushrooms growing out of the cut in the bag
    if (look.shroomKey !== undefined) {
      shroom.setTexture(look.shroomKey, look.shroomFrame).setPosition(x, top + 50 - (look.shroomLift ?? 0) * PX).setVisible(true);
      if (look.shroomTint !== undefined) shroom.setTint(look.shroomTint); else shroom.clearTint();
      if (look.overripe) a.fillStyle(0xffffff, 0.6).fillRect(x - 60, baseY - 4, 120, 4); // spore dust
    }

    // Once the bag is open: Mist and Fan in its top corners, and two little bars along its bottom
    if (G.needsCare(g)) {
      const careY = Math.max(top - 8, CARE_TOP);
      mist.setPosition(x - 16 - CARE_SIZE, careY).setVisible(true);
      fan.setPosition(x + 16, careY).setVisible(true);
      const line = Gear.careLines(sp);
      const bar = (y: number, value: number, goodMin: number, goodMax: number, liked?: [number, number]) => {
        const bx = x - 44, w = 88, h = 8;
        const ok = value >= goodMin && value <= goodMax;
        a.fillStyle(0x1d1411, 0.85).fillRect(bx - 2, y - 2, w + 4, h + 4);
        a.fillStyle(C.green, 0.3).fillRect(bx + (w * goodMin) / 100, y, (w * (goodMax - goodMin)) / 100, h);
        if (liked) a.fillStyle(C.green, 0.6).fillRect(bx + (w * liked[0]) / 100, y, (w * (liked[1] - liked[0])) / 100, h); // where it grows heavier
        a.fillStyle(ok ? C.blue : C.amber, 1).fillRect(bx, y, Math.max(3, (w * value) / 100), h);
        a.lineStyle(2, C.cream, 0.9).lineBetween(bx + (w * goodMin) / 100, y - 2, bx + (w * goodMin) / 100, y + h + 2);
      };
      bar(baseY - 30, g.humidity, line.dry, Math.min(100, line.wet - 1), Gear.likedBand(sp, 'damp'));
      bar(baseY - 16, g.freshAir, line.stale, 100, Gear.likedBand(sp, 'air'));
    }
    if (g.stage === 'ready') {
      // A small glowing "Ready" tag just above the bars; the Harvest button itself only
      // shows when you point at the bag (mouse) or tap it (phone), so it doesn't hide the mushrooms.
      if (!revealed) {
        a.fillStyle(C.amber, 0.5).fillRoundedRect(x - 30, baseY - 55, 60, 22, 11);
        a.fillStyle(0x2a1a12, 0.92).fillRoundedRect(x - 26, baseY - 52, 52, 16, 8);
      }
      slot.ready.setPosition(x, baseY - 44).setVisible(!revealed);
      if (revealed) this.placeAction(action, 'Harvest', x, baseY - 50, 96, 34, true);
    }
  }

  private placeAction(b: Button, text: string, cx: number, cy: number, w: number, h: number, on: boolean) {
    b.resize(w, h).setText(text).setPosition(cx - w / 2, cy - h / 2).setEnabled(on).setVisible(true);
  }


  update(_time: number, delta: number) {
    if (this.overlay || popupOpen(this)) return; // the clock stops while a report or panel is open
    if (tourOn(this.s)) return; // the first-bag tour stops the clock
    // A page of your uncle's ledger waits for you here, and opens itself once things are calm
    this.settled += delta;
    if (this.settled > 1500 && this.s.inside === 'cabin' && openWaiting(this, this.s)) {
      this.settled = 0;
      return;
    }
    const t = this.clock.tick(this.s, delta);
    if (!t.moved) return;
    if (t.bedtime) {
      this.doSleep('Midnight. You\'re worn out and fall asleep.');
      return;
    }
    if (t.hourChanged) {
      saveGame(this.s);
      this.refresh(); // meters move each hour
      if (this.s.news?.length) {
        this.setFeedback(this.s.news.join(' '));
        this.s.news = [];
      }
    } else if (G.clockText(this.s.minutes) !== this.lastShownClock) {
      this.refreshClock();
    }
  }

  private refreshClock() {
    this.lastShownClock = G.clockText(this.s.minutes);
    this.dayText.setText(`${O.weekdayShort(this.s.day)}, day ${this.s.day}  ·  ${clockLabel(this.s)}`);
    fitPlace(this.placeText, this.dayText, this.status, 360);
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
    this.feedbackFull = '';
    saveGame(this.s);
    this.refresh();
    this.offerInstall();
  }

  /**
   * New gear waiting in its box (Andrew, 26 Dec: "so you know you have it"): one panel, one tap to put
   * everything for this space in place, and it drops into the room.
   */
  private offerInstall() {
    const roomId = G.currentRoom(this.s);
    const items = G.boxedGear(this.s, roomId);
    if (!items.length || this.overlay) return;
    this.overlay = installPanel(this, G.room(roomId).name, items, () => {
      this.overlay = undefined;
      const msg = G.installGear(this.s, roomId);
      saveGame(this.s);
      this.refresh();
      this.setFeedback(msg);
      this.dropIn();
    });
  }

  /** The newly installed gear drops into place. */
  private dropIn() {
    for (const o of [this.humidifier, this.fanArt, this.climateArt]) {
      if (!o.visible) continue;
      const y = o.y;
      o.setY(y - 60).setAlpha(0);
      this.tweens.add({ targets: o, y, alpha: 1, duration: 450, ease: 'Bounce.easeOut' });
    }
  }

  /** "Take me there" from the cabin: step outside and the map walks you to the place. */
  guideWalk(point: string) {
    if (this.overlay) return;
    Guide.requestWalk(point);
    this.goOutside();
  }

  private goOutside() {
    if (this.overlay) return;
    saveGame(this.s);
    // You leave through the door you came in, even after switching to another building's tab
    // (tending other buildings from afar doesn't move you there).
    const r = G.currentRoom(this.s);
    const at = this.s.inside ?? (r.startsWith('shed') ? buildingOf(r) : r.startsWith('loft') ? 'loft' : r.startsWith('logyard') ? 'logyard' : r.startsWith('barn') ? 'barn' : r.startsWith('mine') ? 'mine' : 'cabin');
    this.scene.start('Map', { state: this.s, at });
  }

  /** The room you're looking at: is there a mold spot to cut out, is it less than spotless, and what to say about it. */
  private cleanState(): { spot: boolean; dirty: boolean; where: string; note: string } {
    const s = this.s;
    const r = G.currentRoom(s);
    const where = r === 'shelf' ? 'shelf' : G.room(r).name.toLowerCase().replace(/^the /, '');
    const live = G.spotsIn(s, r).map((i) => s.grows[i]).filter((k): k is Grow => !!k && k.stage !== 'spent' && k.stage !== 'lost');
    const spot = live.some((k) => k.contamination);
    const dirty = live.some((k) => k.cleanliness < 100);
    const worst = live.length ? Math.min(...live.map((k) => k.cleanliness)) : 100;
    const note = spot ? 'A mold spot! Cut it out today or it can spread tonight.'
      : !live.length ? `Nothing growing ${where === 'shelf' ? 'on' : 'in'} the ${where} to keep clean yet.`
      : dirty ? `The ${where} is ${worst}% clean. A clean space means less mold.` : `The ${where} is spotless.`;
    return { spot, dirty, where, note };
  }

  private doClean() {
    const { message, bedtime } = G.clean(this.s);
    this.act(message);
    if (bedtime) this.doSleep('Midnight. You finish scrubbing and fall into bed.');
  }

  private doSleep(reason?: string) {
    if (this.overlay) return;
    if (!reason && !G.canSleepNow(this.s)) return; // not before 6 PM
    this.clock.reset();
    const dayBefore = this.s.day;
    Guide.slept(this.s);
    // You sleep where you are: the room, the tabs and the door out all stay the building you dozed off in
    // (walking home to bed from the map is handled by the map, which sends you to the cabin).
    // Falling asleep at midnight is just one night. Only tapping Sleep yourself can sleep through until something changes.
    const { nights, report } = reason ? { nights: 1, report: G.sleep(this.s) } : G.sleepUntilSomethingHappens(this.s);
    report.push(...O.morningOrderCheck(this.s));
    report.push(...T.rollSurge(this.s));
    report.push(...T.inspectionMorning(this.s));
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
    const skip = this.add.text(940, 520, 'Tap to skip', { fontFamily: SANS, fontSize: '16px', color: hex(0xb7a6a0) }).setOrigin(1, 1);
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

  /**
   * Picking what to plant (Andrew, 18 Dec): a picture card for each mushroom you can start here,
   * showing how many store kits and home-made bags you have. Tap a button on a card to plant it.
   */
  private chooseKit(cards: KitCard[]) {
    if (this.overlay) return;
    let mix = true; // mix rich compost into this grow if you have any (the switch near the bottom turns it off)
    const c = this.add.container(0, 0).setDepth(10);
    const dim = this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    const perRow = cards.length <= 3 ? cards.length : cards.length <= 8 ? 4 : 5;
    const rows = Math.ceil(cards.length / perRow);
    const gap = 10;
    const cw = Math.min(200, Math.floor((900 - gap * (perRow + 1)) / perRow));
    const ch = rows > 2 ? 150 : 200;
    const compact = ch < 200;
    const cardsW = perRow * cw + (perRow + 1) * gap;
    const w = Math.max(cardsW, 400); // wide enough for the compost switch even with one card
    const sup = G.supplies(this.s);
    const h = 56 + rows * (ch + gap) + 70 + 64;
    const left = (960 - w) / 2;
    const top = Math.max(8, (540 - h) / 2);
    const box = framePanel(this, left, top, w, h);
    const title = this.add.text(480, top + 14, 'What will you grow?', { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0);
    c.add([dim, box, title]);
    const close = () => {
      c.destroy();
      this.overlay = undefined;
    };
    const start = (go: () => string) => {
      close();
      this.act(go());
    };
    cards.forEach((k, n) => {
      const x = left + (w - cardsW) / 2 + gap + (n % perRow) * (cw + gap);
      const y = top + 52 + Math.floor(n / perRow) * (ch + gap);
      const sp = G.species(k.id);
      c.add(framePanel(this, x, y, cw, ch, UI.woodPanel));
      // The whole tile is tappable (Andrew, 19 Dec): store kit if you have one, otherwise the home-made bag.
      // Added before the picture and buttons, so they still sit on top and keep their own taps.
      const wholeTap = k.store > 0 ? () => k.goStore(mix) : k.home > 0 ? () => k.goHome(mix) : undefined;
      if (wholeTap) {
        const zone = this.add.rectangle(x, y, cw, ch, 0xffffff, 0).setOrigin(0).setInteractive({ useHandCursor: true });
        zone.on('pointerdown', () => zone.setFillStyle(0xffffff, 0.12))
          .on('pointerout', () => zone.setFillStyle(0xffffff, 0))
          .on('pointerup', () => start(wholeTap));
        c.add(zone);
      }
      const art = artFor(k.id);
      const scale = compact ? 1 : 1.5;
      if (art && this.textures.exists(art)) {
        const pic = this.add.image(x + cw / 2, y + 8, art).setOrigin(0.5, 0).setScale(scale);
        // Tap the picture to start that kit: the store kit if you have one, otherwise the home-made bag
        const tap = k.store > 0 ? () => k.goStore(mix) : k.home > 0 ? () => k.goHome(mix) : undefined;
        if (tap) {
          pic.setInteractive({ useHandCursor: true })
            .on('pointerdown', () => pic.setTint(0xcccccc))
            .on('pointerout', () => pic.clearTint())
            .on('pointerup', () => start(tap));
        }
        c.add(pic);
      }
      const nameY = y + 8 + 48 * scale + 2;
      c.add(this.add.text(x + cw / 2, nameY, sp.name, { fontFamily: SANS, fontSize: '17px', fontStyle: 'bold', color: hex(C.cream), align: 'center', wordWrap: { width: cw - 12 } }).setOrigin(0.5, 0));
      const bh = compact ? 30 : 36;
      let by = y + ch - 8 - bh;
      if (k.home > 0) {
        c.add(new Button(this, x + 8, by, cw - 16, bh, `Home-made ×${k.home}`, () => start(() => k.goHome(mix)), C.plain, C.plainEdge).setData('tour', 'home'));
        by -= bh + 4;
      }
      if (k.store > 0) c.add(new Button(this, x + 8, by, cw - 16, bh, `Store kit ×${k.store}`, () => start(() => k.goStore(mix)), C.button, C.buttonEdge));
    });
    c.add(new Button(this, 480 - 100, top + h - 62, 200, 48, 'Back', close, C.plain, C.plainEdge).setData('tour', 'back'));
    // Rich compost (Andrew, 21 Dec): always in view. With compost you can switch it on or off for the next grow;
    // without, a line says how to get some. Mushroom-by-mushroom amounts come from homemade.json.
    const ids = cards.map((k) => k.id);
    const bed = G.HOMEMADE.bedding, boost = G.HOMEMADE.boost;
    const cremini = ids.some((id) => bed.species.includes(id));
    const yTop = top + h - 62 - 62;
    if (sup.compost > 0) {
      let btn: Button | undefined;
      let detail: Phaser.GameObjects.Text | undefined;
      const draw = () => {
        btn?.destroy();
        const pct = (f: number) => `+${Math.round((f - 1) * 100)}%`;
        const how = cremini ? `cremini trays take ${bed.scoops} scoops (${pct(bed.yieldFactor)}), other kits ${boost.scoops} scoop (${pct(boost.yieldFactor)})` : `${boost.scoops} scoop in this grow (${pct(boost.yieldFactor)})`;
        detail?.destroy();
        detail = this.add.text(480, yTop + 38, how, { fontFamily: SANS, fontSize: '14px', color: hex(C.tan), align: 'center', wordWrap: { width: w - 24 } }).setOrigin(0.5, 0);
        c.add(detail);
        btn = new Button(this, 480 - (w - 24) / 2, yTop, w - 24, 34, `Rich compost: ${mix ? 'ON' : 'OFF'}  ·  ${sup.compost} scoop${sup.compost === 1 ? '' : 's'}`, () => { mix = !mix; draw(); }, mix ? C.button : C.plain, mix ? C.buttonEdge : C.plainEdge);
        c.add(btn);
      };
      draw();
    } else {
      c.add(this.add.text(480, yTop + 4, 'Tip: no rich compost yet. Compost a spent kit, then Tend the compost (Activities), and new kits grow bigger.', { fontFamily: SANS, fontSize: '14px', color: hex(C.tan), align: 'center', wordWrap: { width: w - 40 } }).setOrigin(0.5, 0));
    }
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
      fontFamily: SANS, fontSize: '16px', color: hex(C.tan),
    }).setOrigin(0.5, 0);
    const ROW = 86;
    c.add([dim, box, title, sub]);
    const close = () => {
      c.destroy();
      this.overlay = undefined;
    };
    // Row 1: clean (or cut out mold in) the room you're looking at (Andrew, 20 Dec: moved here from the bottom bar)
    const cs = this.cleanState();
    const mins = G.room(G.currentRoom(this.s)).cleanMinutes ?? 30;
    c.add(this.add.text(204, 106 + 55, cs.note, {
      fontFamily: SANS, fontSize: '14px', color: hex(cs.spot ? C.amber : C.tan), wordWrap: { width: 552 }, maxLines: 2,
    }));
    const cleanRow = new Button(this, 200, 106, 560, 52, `${cs.spot ? 'Cut out the mold' : `Clean the ${cs.where}`}  ·  ${mins} min`, () => {
      close();
      this.doClean();
    }, cs.spot ? C.danger : C.care, cs.spot ? C.dangerEdge : C.careEdge);
    cleanRow.setEnabled(cs.spot || cs.dirty);
    c.add(cleanRow);
    G.ACTIVITIES.forEach((a, j) => {
      const i = j + 1;
      const blocked = G.activityBlocked(this.s, a.id);
      const label = `${a.name}  ·  ${a.hours} h${blocked ? `  (${blocked})` : a.status === 'placeholder' ? '  (preview)' : ''}`;
      // What it needs and what you have, e.g. "You have 2 straw bundles and 1 straw bag ready."
      c.add(this.add.text(204, 106 + i * ROW + 55, G.activityNote(this.s, a.id), {
        fontFamily: SANS, fontSize: '14px', color: hex(blocked ? C.amber : C.tan), wordWrap: { width: 552 }, maxLines: 2,
      }));
      const b = new Button(this, 200, 106 + i * ROW, 560, 52, label, () => {
        close();
        // A short mini-game first (Andrew, 17 Dec); the hours pass once it's finished.
        const v = G.pickVariant(a);
        playChore(this, a.name, a.variants[v].steps, () => {
          const { message, bedtime } = G.doActivity(this.s, a.id, v);
          saveGame(this.s);
          this.setFeedback(message);
          this.refresh();
          if (bedtime) this.doSleep('Midnight. You get home exhausted and fall straight into bed.');
        });
      }, C.plain, C.plainEdge);
      b.setEnabled(a.hours <= left && !blocked).setData('tour', a.id);
      c.add(b);
    });
    // An auditor is on the way: pay for a deep clean, so nothing that turns up overnight can fail you (Andrew, 21 Dec)
    const deep = this.deepCleanButton(200, 376, 560, 48, (msg) => { close(); this.act(msg); });
    if (deep) c.add(deep);
    c.add(new Button(this, 380, 432, 200, 52, 'Back', close, C.plain, C.plainEdge).setData('tour', 'back'));
    this.overlay = c;
  }

  /** The Deep clean button, only while an auditor's visit is announced. */
  private deepCleanButton(x: number, y: number, w: number, h: number, done: (msg: string) => void): Button | undefined {
    const o = deepCleanOffer(this.s);
    if (!o) return undefined;
    const label = o.booked ? `Deep clean booked for ${o.who}'s auditor` : `Deep clean for ${o.who}'s auditor  ·  $${o.price}`;
    return new Button(this, x, y, w, h, label, () => done(bookDeepClean(this.s)), C.activity, C.activityEdge).setEnabled(!o.booked);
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
    const line = Gear.careLines(sp);
    return g.humidity < line.dry || g.freshAir < line.stale;
  }

}
