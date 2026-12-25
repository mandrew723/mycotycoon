import Phaser from 'phaser';
import * as Fa from '../game/fantastic';
import * as G from '../game/growLogic';
import { artFor } from '../game/catalog';
import { ClockTicker } from '../game/clockTicker';
import { speciesName } from '../game/forage';
import { weekdayShort } from '../game/orders';
import { saveGame } from '../game/save';
import type { CaveGrow, GameState } from '../game/types';
import { Button } from '../ui/Button';
import { StatusBar } from '../ui/StatusBar';
import { showGoalNews } from '../ui/goalArt';
import { ART_SCALE as PX, ICON, UI, framePanel } from '../ui/pixel';
import { C, SANS, SERIF, hex } from '../ui/theme';
import { showCards } from './CardsScene';
import { popupOpen } from './PopupScene';
import { openKnock, openPuzzle } from './cavePuzzles';

// The deep chamber: five stone shelves and Mother Mossy's nook, where only the made-up mushrooms grow.
// The rules are in src/game/fantastic.ts, the words in src/data/fantastic.json, the puzzles in cavePuzzles.ts.
// Flat stand-in picture until the chamber art arrives (art request: cave-chamber.png, 480x270).

const BAR_Y = 468;
const SPOT_X = [98, 246, 394, 542, 690, 860];
const SHELF_Y = 340; // the top of the stone shelves
const GLOW = 0x5fe0c8;

export class CaveScene extends Phaser.Scene {
  s!: GameState;
  overlay?: Phaser.GameObjects.Container;
  private clock = new ClockTicker();
  private dayText!: Phaser.GameObjects.Text;
  private status!: StatusBar;
  private message!: Phaser.GameObjects.Text;
  private parts!: Phaser.GameObjects.Container; // everything on the shelves, drawn again on each change
  private puzzleBtn!: Button;
  private openOn?: string;

  constructor() {
    super('Cave');
  }

  init(data: { state: GameState; puzzle?: string }) {
    this.s = data.state;
    this.openOn = data.puzzle;
  }

  preload() {
    if (!this.textures.exists('map-pig')) this.load.spritesheet('map-pig', 'assets/pixel/map-pig.png', { frameWidth: 24, frameHeight: 24 });
    for (const id of [...Fa.CAVE_IDS, 'cremini']) {
      const art = artFor(id);
      if (art && !this.textures.exists(art)) this.load.image(art, `assets/pixel/${art}.png`);
    }
  }

  create() {
    const s = this.s;
    this.overlay = undefined;
    this.clock.reset();
    s.inside = 'mine';
    for (const id of [...Fa.CAVE_IDS, 'cremini']) {
      const art = artFor(id);
      if (art && this.textures.exists(art)) this.textures.get(art).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    if (this.textures.exists('map-pig')) this.textures.get('map-pig').setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.drawRoom();
    this.parts = this.add.container(0, 0);

    framePanel(this, -8, -8, 976, 62).setDepth(5);
    this.dayText = this.add.text(20, 12, '', { fontFamily: SERIF, fontSize: '24px', color: hex(C.cream) }).setDepth(6);
    this.add.text(375, 15, Fa.CAVE.words.place, { fontFamily: SERIF, fontSize: '19px', color: hex(C.tan) }).setOrigin(0.5, 0).setDepth(6);
    this.status = new StatusBar(this, s, () => !this.overlay);
    this.add.rectangle(150, 108, 660, 58, 0x10231f, 0.86).setOrigin(0).setStrokeStyle(2, 0x3f7a70, 0.9).setDepth(5);
    this.message = this.add.text(480, 137, '', { fontFamily: SANS, fontSize: '17px', color: hex(C.cream), align: 'center', wordWrap: { width: 630 } }).setOrigin(0.5).setDepth(6);

    framePanel(this, -8, BAR_Y, 976, 80).setDepth(5);
    const btn = (x: number, w: number, label: string, fn: () => void, color: number, edge: number, icon?: number) =>
      new Button(this, x, BAR_Y + 8, w, 60, label, () => !this.overlay && !popupOpen(this) && fn(), color, edge, icon).setDepth(6);
    this.puzzleBtn = btn(12, 180, 'Puzzles', () => this.choose(), C.activity, C.activityEdge);
    btn(200, 180, 'Cave air', () => showCards(this, 'caveair', s), C.plain, C.plainEdge, ICON.notebook);
    btn(388, 180, 'Wait 1 hour', () => this.wait(), C.night, C.nightEdge, ICON.sleep);
    btn(576, 172, 'Mine tunnel', () => this.leave('Grow'), C.plain, C.plainEdge);
    btn(756, 192, 'Go outside', () => this.leave('Map'), C.button, C.buttonEdge, ICON.map);

    const burst = Fa.settle(s);
    saveGame(s);
    this.say(burst[0] ?? Fa.CAVE.words.enter);
    const onClosed = () => this.refresh();
    this.game.events.on('cards-closed', onClosed);
    this.events.once('shutdown', () => this.game.events.off('cards-closed', onClosed));
    if (this.openOn && Fa.puzzleReady(s, this.openOn)) openPuzzle(this, this.openOn as Fa.CaveId);
  }

  /** The room: dark teal rock, glowing pools of light, and drifting motes. */
  private drawRoom() {
    if (this.textures.exists('cave-chamber')) this.add.image(0, 0, 'cave-chamber').setOrigin(0).setScale(PX);
    else {
      const g = this.add.graphics();
      const bands = [0x0c1a20, 0x0f2329, 0x123036, 0x153b3f, 0x184547, 0x153b3f, 0x123036, 0x0f2329];
      bands.forEach((col, i) => g.fillStyle(col, 1).fillRect(0, i * 68, 960, 68));
      for (const [x, y, r] of [[180, 250, 150], [470, 210, 190], [760, 260, 160]]) for (let k = 5; k > 0; k--) g.fillStyle(GLOW, 0.035).fillEllipse(x, y, r * k * 0.6, r * k * 0.42);
      // Stone teeth hanging from the roof
      g.fillStyle(0x0a1418, 1);
      for (let x = 0; x < 960; x += 38) g.fillTriangle(x, 50, x + 38, 50, x + 19, 80 + ((x * 13) % 60));
      // The floor, and a glowing trickle across it
      g.fillStyle(0x0d1a1c, 1).fillRect(0, 384, 960, 156);
      g.fillStyle(0x13292b, 1);
      for (let x = 0; x < 960; x += 64) g.fillRect(x + ((x * 7) % 20), 384 + ((x * 11) % 50), 40, 6);
      // Mother Mossy's tunnel mouth, on the right
      g.fillStyle(0x0a1215, 1).fillEllipse(860, 300, 150, 190).fillRect(785, 300, 150, 84);
      g.lineStyle(4, 0x2a4a48, 1).strokeEllipse(860, 300, 150, 190);
      // The shelves
      SPOT_X.forEach((x, i) => {
        if (i === Fa.MOSSY_SPOT) return;
        g.fillStyle(0x0a1518, 0.5).fillEllipse(x, SHELF_Y - 55, 124, 150);
        g.fillStyle(0x2f4b4c, 1).fillRect(x - 60, SHELF_Y, 120, 12);
        g.fillStyle(0x223a3c, 1).fillRect(x - 52, SHELF_Y + 12, 104, 14);
        g.fillStyle(GLOW, 0.5).fillRect(x - 60, SHELF_Y, 120, 2);
      });
    }
    for (let i = 0; i < 34; i++) {
      const m = this.add.rectangle(Phaser.Math.Between(0, 960), Phaser.Math.Between(90, 440), i % 3 ? 2 : 4, i % 3 ? 2 : 4, i % 4 ? 0x9ff5e2 : 0xf6f1b8, 1).setAlpha(0);
      this.tweens.add({ targets: m, y: m.y - Phaser.Math.Between(40, 110), x: m.x + Phaser.Math.Between(-30, 30), alpha: { from: 0, to: 0.75 }, duration: Phaser.Math.Between(2500, 5200), delay: Phaser.Math.Between(0, 3000), yoyo: true, repeat: -1 });
    }
  }

  say(text: string) {
    this.message.setText(text).fitLines(2, 13);
    this.refresh();
  }

  refresh() {
    const s = this.s;
    this.refreshClock();
    this.status.refresh();
    this.puzzleBtn.setText(Fa.CAVE_IDS.some((id) => Fa.puzzleReady(s, id)) ? 'Puzzles •' : 'Puzzles');
    this.tweens.killTweensOf(this.parts.list);
    this.parts.removeAll(true);
    Fa.spots(s).forEach((g, i) => this.drawSpot(g, i));
    if (!this.overlay) showGoalNews(this, s); // never over an open puzzle
  }

  private refreshClock() {
    this.dayText.setText(`${weekdayShort(this.s.day)}, day ${this.s.day}  ·  ${G.clockText(this.s.minutes)}`);
  }

  private label(x: number, y: number, text: string, size: number, color: number, width = 142) {
    const t = this.add.text(x, y, text, { fontFamily: SANS, fontSize: `${size}px`, color: hex(color), align: 'center', wordWrap: { width } }).setOrigin(0.5, 0);
    this.parts.add(t);
    return t;
  }

  /** One shelf: what's on it, how it's doing, and the one thing you can do with it. */
  private drawSpot(g: CaveGrow | null, i: number) {
    const s = this.s, x = SPOT_X[i], nook = i === Fa.MOSSY_SPOT;
    const act = (label: string, fn: () => void, color = C.button, edge = C.buttonEdge) => {
      this.parts.add(new Button(this, x - 62, 416, 124, 46, label, () => !this.overlay && !popupOpen(this) && fn(), color, edge));
    };
    if (!g) {
      if (nook && !Fa.solved(s, Fa.MOSSY)) {
        this.label(x, 374, 'A side tunnel', 16, C.tan);
        act('Look in', () => (Fa.puzzleReady(s, Fa.MOSSY) ? openPuzzle(this, Fa.MOSSY) : this.say(Fa.CAVE.words.mossyShut)), C.activity, C.activityEdge);
        return;
      }
      this.label(x, 374, nook ? 'Her empty nook' : 'Empty', 16, C.tan);
      act('Plant', () => (nook ? this.plant(Fa.MOSSY, i) : this.choose(i)));
      return;
    }
    const name = speciesName(g.id), ready = Fa.ripe(s, g), mcgee = g.id === 'puffball_mcgee' ? Fa.mcgee(s, g) : undefined;
    // It grows from a small lump to its full size; McGee keeps going
    const days = Fa.mushroom(g.id).grow.days;
    const share = Phaser.Math.Clamp(1 - (g.ripeDay - s.day) / days, 0, 1);
    const scale = mcgee?.awake ? 1 + Math.log2(mcgee.grams / 100) * 0.4 : ready ? 2 : g.id === 'puffball_mcgee' ? 0.5 + share * 0.5 : 0.75 + share * 1;
    const art = artFor(g.id);
    if (art) {
      const img = this.add.image(x, SHELF_Y + 6, art).setOrigin(0.5, 1).setScale(scale);
      if (!ready) img.setTint(0x9fc7c2);
      if (ready || g.knock) this.tweens.add({ targets: img, angle: { from: -3, to: 3 }, duration: 420, yoyo: true, repeat: -1 });
      this.parts.add(img);
    }
    this.label(x, 372, name, 15, C.cream).fitLines(1, 12);
    const status = g.knock ? 'Knock knock!' : mcgee?.awake ? `${mcgee.grams >= 1000 ? `${mcgee.grams / 1000} kg` : `${mcgee.grams} g`} and growing` : ready ? 'Ready!' : Fa.daysLeft(s, g);
    this.label(x, 392, status, 15, g.knock || ready ? C.amber : C.tan).fitLines(1, 12);
    if (ready) act('Pick', () => this.pick(i), C.activity, C.activityEdge);
    else if (g.knock) act('Answer', () => openKnock(this, g), C.care, C.careEdge);
    else if (g.id === 'grumpus') act('Peek', () => this.askPeek(g), C.plain, C.plainEdge);
  }

  // ---------- What you can do ----------

  private pick(i: number) {
    const r = Fa.harvest(this.s, i);
    saveGame(this.s);
    this.say(r.lines[0] ?? '');
    if (r.bedtime) return this.bed();
    if (r.lines.length > 1) this.note(r.island ? 'Something has changed' : 'A fortune', r.lines.slice(1).join('\n\n'));
  }

  private askPeek(g: CaveGrow) {
    const n = Fa.mushroom('grumpus').grow;
    const { c, close } = this.sheet('Peek at Grumpus?', 560, 250);
    this.words(c, 480, 210, `He gives ${Math.round(n.peekLoss! * 100)}% less each time you look. Left alone, he'd give ${Fa.gramsNow(this.s, g)} g.`, 18, C.tan, 480);
    c.add(new Button(this, 230, 325, 230, 54, 'Leave him be', close, C.button, C.buttonEdge));
    c.add(new Button(this, 500, 325, 230, 54, 'Peek anyway', () => {
      Fa.peek(g);
      saveGame(this.s);
      close();
      this.say(`Grumpus glares at you. He'll give ${Fa.gramsNow(this.s, g)} g now.`);
    }, C.plain, C.plainEdge));
  }

  plant(id: Fa.CaveId, spot: number) {
    const said = Fa.plant(this.s, id, spot);
    saveGame(this.s);
    this.say(said);
  }

  /**
   * The five mushrooms as cards. From an empty shelf it's for planting; from the Puzzles button it's for solving.
   * Either way each card shows the next thing to do for that mushroom.
   */
  choose(spot?: number) {
    const s = this.s;
    const { c, close } = this.sheet(spot === undefined ? 'The five puzzles' : 'What will you plant?', 900, 400);
    const ids = spot === undefined ? Fa.CAVE_IDS : Fa.CAVE_IDS.filter((id) => id !== Fa.MOSSY);
    const w = 164, gap = 10, left = 480 - (ids.length * w + (ids.length - 1) * gap) / 2;
    ids.forEach((id, k) => {
      const x = left + k * (w + gap), y = 124, found = Fa.foundWild(s, id), done = Fa.solved(s, id);
      c.add(framePanel(this, x, y, w, 250, UI.paperPanel));
      const img = this.add.image(x + w / 2, y + 10, artFor(id)!).setOrigin(0.5, 0).setScale(PX);
      if (!found) img.setTintFill(0x3a2a20).setAlpha(0.8);
      c.add(img);
      const line = (yy: number, t: string, size: number, col: string, font = SANS) => c.add(this.add.text(x + w / 2, y + yy, t, { fontFamily: font, fontSize: `${size}px`, color: col, align: 'center', wordWrap: { width: w - 32 } }).setOrigin(0.5, 0));
      line(108, found ? speciesName(id) : '???', 16, '#4a2f1f', SERIF);
      line(150, done && spot !== undefined ? this.costLine(id) : Fa.mushroom(id).puzzle, 15, '#7a5a40');
      const b = (label: string, fn: () => void, col: number, edge: number) => c.add(new Button(this, x + 10, y + 194, w - 20, 44, label, fn, col, edge));
      if (done && spot !== undefined) b('Plant', () => { close(); this.plant(id, spot); }, C.button, C.buttonEdge);
      else if (done) line(204, '✓ Solved', 17, '#2f6a2f');
      else if (Fa.puzzleReady(s, id)) b('Solve it', () => { close(); openPuzzle(this, id); }, C.activity, C.activityEdge);
      else b(found ? `Clues ${Fa.cluesHave(s, id).length} of 3` : 'Not found yet', () => { close(); showCards(this, 'caveair', s, id); }, C.plain, C.plainEdge);
    });
    c.add(new Button(this, 380, 396, 200, 50, 'Back', close, C.plain, C.plainEdge));
  }

  private costLine(id: Fa.CaveId): string {
    const cost = Fa.plantCost(this.s, id);
    return `${Fa.mushroom(id).grow.days} days${cost.kit ? ', takes 1 cremini kit' : cost.price ? `, and $${cost.price} for a tray` : ''}`;
  }

  private wait() {
    const bed = G.advanceClock(this.s, Fa.CAVE.waitMinutes);
    const burst = Fa.settle(this.s);
    saveGame(this.s);
    if (bed) return this.bed();
    this.say(burst[0] ?? Fa.CAVE.words.waited);
  }

  // ---------- Panels (the clock stops while one is open) ----------

  /** A panel in the middle of the screen. */
  sheet(title: string, w: number, h: number) {
    this.overlay?.destroy();
    const c = this.add.container(0, 0).setDepth(10);
    const top = (540 - h) / 2;
    c.add([this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive(), framePanel(this, 480 - w / 2, top, w, h)]);
    // On a tall panel the feedback beetle sits in the title's row, to the right (src/feedback/feedback.ts), so leave it room
    this.words(c, 480, top + 16, title, 25, C.cream, top < 30 ? 410 : w - 40, SERIF).fitLines(1, 18);
    this.overlay = c;
    const close = () => {
      c.destroy();
      if (this.overlay === c) this.overlay = undefined;
      this.refresh();
    };
    return { c, close, top };
  }

  words(c: Phaser.GameObjects.Container, x: number, y: number, text: string, size: number, color: number, width: number, font = SANS) {
    const t = this.add.text(x, y, text, { fontFamily: font, fontSize: `${size}px`, color: hex(color), align: 'center', wordWrap: { width }, lineSpacing: 3 }).setOrigin(0.5, 0);
    c.add(t);
    return t;
  }

  /** A short piece of news to tap away. */
  note(title: string, body: string) {
    const { c, close, top } = this.sheet(title, 640, 310);
    this.words(c, 480, top + 66, body, 18, C.tan, 570).fitLines(5, 14);
    c.add(new Button(this, 380, top + 238, 200, 52, 'OK', close));
  }

  // ---------- The clock, and leaving ----------

  update(_time: number, delta: number) {
    if (this.overlay || popupOpen(this)) return;
    const t = this.clock.tick(this.s, delta);
    if (!t.moved) return;
    if (t.bedtime) return this.bed();
    if (t.hourChanged) {
      const burst = Fa.settle(this.s);
      saveGame(this.s);
      const news = [...burst, ...(this.s.news ?? [])];
      this.s.news = [];
      if (news.length) this.say(news.join(' '));
      else this.refresh();
    } else this.refreshClock();
  }

  /** Midnight: you nod off right here, in the mine. */
  bed() {
    this.s.room = 'mine';
    this.s.inside = 'mine';
    saveGame(this.s);
    this.scene.start('Grow', { state: this.s, sleepReason: 'Midnight. The dripping dark sings you to sleep.' });
  }

  private leave(to: 'Grow' | 'Map') {
    saveGame(this.s);
    if (to === 'Grow') {
      this.s.room = 'mine';
      this.scene.start('Grow', { state: this.s });
    } else this.scene.start('Map', { state: this.s, at: 'mine' });
  }
}
