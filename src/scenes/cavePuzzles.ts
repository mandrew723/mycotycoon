// The five puzzles that wake the made-up mushrooms (Andrew's picks, 24 Dec: the player has to work something out, not
// follow instructions), and answering Doug's knocks while he grows. The words are in src/data/fantastic.json, the rules
// in src/game/puzzleRules.ts, the boards in src/data/puzzleBoards.json, and the pictures in puzzleArt.ts.
import Phaser from 'phaser';
import boards from '../data/puzzleBoards.json';
import * as Fa from '../game/fantastic';
import * as R from '../game/puzzleRules';
import { artFor } from '../game/catalog';
import { speciesName } from '../game/forage';
import { saveGame } from '../game/save';
import type { CaveGrow } from '../game/types';
import { Button } from '../ui/Button';
import { playChime } from '../ui/goalArt';
import { playKnock, playScratch } from '../ui/knock';
import { ART_SCALE as PX, CARE_ICON, ICON, UI, framePanel } from '../ui/pixel';
import { C, SANS, SERIF, hex } from '../ui/theme';
import type { CaveScene } from './CaveScene';
import { showPopup } from './PopupScene';
import { drawCarving, drawCrate, drawFan, drawGear, drawMark, drawScratcher, drawThing, drawTurnArrow, picture } from './puzzleArt';

const P = Fa.CAVE.puzzles;
const W = Fa.CAVE.words;
const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (m, k: string) => String(vars[k] ?? m));

interface Frame {
  c: Phaser.GameObjects.Container;
  say: (text: string, color?: number) => void;
  /** A wrong answer. False if that took you past bedtime (the puzzle is then gone). */
  wrong: (text: string) => boolean;
  win: (text: string) => void;
}

/** Everything the puzzles share: the panel, the clues, Wren's hints, the message line, wrong answers, and winning. */
function frame(h: CaveScene, id: Fa.CaveId, ask: string, hints: () => string[], onHint: () => void): Frame {
  const { c, close } = h.sheet(`${speciesName(id)}  ·  ${Fa.mushroom(id).puzzle}`, 916, 516);
  h.words(c, 480, 62, ask, 18, C.tan, 860).fitLines(1, 14);
  const message = h.words(c, 480, 430, '', 17, C.amber, 840).setOrigin(0.5);
  const say = (text: string, color = C.amber) => { message.setText(text).setColor(hex(color)).fitLines(2, 13); };
  const wrens = () => hints().slice(0, Fa.hintsHad(h.s, id)).map((t) => `${W.wrenSays}: "${t}"`);
  c.add(new Button(h, 40, 462, 150, 50, 'My clues', () => showPopup(h, `Clues for ${speciesName(id)}`, [...Fa.cluesHave(h.s, id).map((k) => `${k.from}: ${k.text}`), ...wrens()].join('\n\n'), 17), C.plain, C.plainEdge));
  c.add(new Button(h, 198, 462, 150, 50, W.askWren, () => {
    if (Fa.hintsHad(h.s, id) >= hints().length) return showPopup(h, W.askWren, [...wrens(), W.wrenDone].join('\n\n'), 17);
    const bed = Fa.takeHint(h.s, id);
    saveGame(h.s);
    h.refresh();
    if (bed) return h.bed();
    onHint();
    showPopup(h, W.askWren, `${wrens().join('\n\n')}\n\n(${Fa.CAVE.wrongMinutes} minutes go by.)`, 17);
  }, C.plain, C.plainEdge));
  c.add(new Button(h, 770, 462, 150, 50, 'Leave', close, C.plain, C.plainEdge));
  return {
    c, say,
    wrong: (text) => {
      const bed = Fa.wrongAnswer(h.s, id);
      saveGame(h.s);
      h.refresh();
      if (bed) { h.bed(); return false; }
      say(`${text} (${Fa.CAVE.wrongMinutes} minutes go by.)`);
      return true;
    },
    win: (text) => {
      const line = Fa.solve(h.s, id);
      saveGame(h.s);
      playChime(h);
      const w = h.sheet('Solved!', 640, 440);
      const pic = h.add.image(480, 106, artFor(id)!).setOrigin(0.5, 0).setScale(PX * 1.5);
      w.c.add(pic);
      h.tweens.add({ targets: pic, scale: { from: 1, to: PX * 1.5 }, duration: 500, ease: 'Back.easeOut' });
      h.words(w.c, 480, 268, `${text}\n\n${line}`, 17, C.tan, 570).fitLines(6, 14);
      const spot = Fa.freeSpot(h.s, id);
      const cost = Fa.plantCost(h.s, id);
      if (spot >= 0) {
        w.c.add(new Button(h, 210, 414, 330, 52, cost.kit ? 'Plant it (1 cremini kit)' : cost.price ? `Plant it ($${cost.price} for a tray)` : 'Plant it now', () => { w.close(); h.plant(id, spot); }, C.button, C.buttonEdge).setEnabled(h.s.money >= cost.price));
        w.c.add(new Button(h, 560, 414, 190, 52, 'Later', w.close, C.plain, C.plainEdge));
      } else w.c.add(new Button(h, 380, 414, 200, 52, 'OK', w.close));
    },
  };
}

/** Waits a moment, then does something, unless the puzzle has been closed since. */
function soon(h: CaveScene, f: Frame, ms: number, fn: () => void) {
  h.time.delayedCall(ms, () => f.c.active && fn());
}

/** An invisible place to tap. */
function tapAt(h: CaveScene, c: Phaser.GameObjects.Container, x: number, y: number, w: number, tall: number, fn: () => void) {
  c.add(h.add.zone(x, y, w, tall).setInteractive({ useHandCursor: true }).on('pointerup', fn));
}

export function openPuzzle(h: CaveScene, id: Fa.CaveId) {
  if (id === 'doorbell_doug') doorstep(h);
  else if (id === 'captain_pinchworth') boat(h);
  else if (id === 'grumpus') gearbox(h, id);
  else if (id === 'puffball_mcgee') chainPop(h, id);
  else fortunes(h, id);
}

// ---------- 1. Doorbell Doug: the doorstep test ----------

type Signal = (typeof P.doug.signals)[number];
const signalById = (id: string) => P.doug.signals.find((x) => x.id === id)!;
const SIGNAL_ICON: Record<string, [string, number]> = {
  mist: ['ui-care', CARE_ICON.mist], fan: ['ui-care', CARE_ICON.fan], pick: ['ui-icons', ICON.harvest], cut: ['ui-icons', ICON.clean],
};

/** Doug himself, who knocks (a bounce, a ring, and a sound for each) and scratches (a shake and a sound). */
function dougKnocker(h: CaveScene, c: Phaser.GameObjects.Container, x: number, y: number) {
  const ring = h.add.circle(x, y, 60).setStrokeStyle(5, 0x9ff5e2).setAlpha(0);
  const img = h.add.image(x, y, artFor('doorbell_doug')!).setScale(PX * 1.25);
  c.add([ring, img]);
  let timers: Phaser.Time.TimerEvent[] = [];
  const stop = () => { timers.forEach((t) => t.remove()); timers = []; };
  c.once('destroy', () => { stop(); h.tweens.killTweensOf([ring, img]); });
  const knock = () => {
    playKnock(h);
    h.tweens.killTweensOf([ring, img]);
    img.setY(y).setAngle(0);
    ring.setAlpha(1).setScale(0.7);
    h.tweens.add({ targets: img, y: y - 14, duration: 70, yoyo: true });
    h.tweens.add({ targets: ring, scale: 1.25, alpha: 0, duration: 260 });
  };
  const scratch = (ms: number) => {
    playScratch(h, ms / 1000);
    h.tweens.killTweensOf([ring, img]);
    ring.setAlpha(0);
    img.setY(y).setAngle(0);
    h.tweens.add({ targets: img, angle: { from: -9, to: 9 }, duration: 60, yoyo: true, repeat: Math.round(ms / 120), onComplete: () => img.setAngle(0) });
  };
  /** Plays signals one after another; 'at' says which one is playing (-1 when he's finished). */
  const play = (signals: Signal[], slow: boolean, at: (i: number) => void) => {
    stop();
    const gap = slow ? 420 : 290, rest = slow ? 1000 : 750;
    let t = 250;
    signals.forEach((sig, i) => {
      timers.push(h.time.delayedCall(t, () => at(i)));
      if (sig.knocks) for (let k = 0; k < sig.knocks; k++) timers.push(h.time.delayedCall(t + k * gap, knock));
      else timers.push(h.time.delayedCall(t, () => scratch(slow ? 900 : 650)));
      t += (sig.knocks ? sig.knocks * gap : slow ? 900 : 650) + rest;
    });
    timers.push(h.time.delayedCall(t - rest + 150, () => at(-1)));
  };
  return { play };
}

function doorstep(h: CaveScene) {
  const id = 'doorbell_doug', s = h.s, seed = Fa.puzzleSeed(s, id), tastes = Object.keys(R.TASTES);
  const taste = tastes[seed % tastes.length], likes = R.TASTES[taste];
  const cave = Fa.cave(s);
  if (!cave.doorsteps) {
    const first = R.firstSteps(R.rng(seed), taste);
    cave.doorsteps = [first.yes, first.no];
    saveGame(s);
  }
  const tried = cave.doorsteps;
  let step = [-1, -1, -1], last = -1, answered: boolean | undefined,  exam: R.Step[] | undefined, said: (boolean | undefined)[] = [], marked = false, notes = false;
  const f = frame(h, id, P.doug.ask, () => P.doug.hints.map((t) => fill(t, { taste: (P.doug.tastes as Record<string, string>)[taste] })), () => undefined);
  const test = h.add.container(0, 0), sheet = h.add.container(0, 0);
  f.c.add([test, sheet]);
  const who = dougKnocker(h, test, 112, 170);
  const parts = h.add.container(0, 0);
  test.add(parts);
  const know = new Button(h, 356, 462, 280, 50, P.doug.ready, () => {
    if (!exam) { exam = R.dougExam(R.rng(seed + (Fa.cave(s).misses[id] ?? 0) * 7919 + tried.length), taste, tried); said = []; marked = false; notes = false; }
    else if (!notes) { answer(); return; } else notes = false;
    f.say('');
    draw();
  }, C.activity, C.activityEdge);
  const peek = new Button(h, 644, 462, 118, 50, 'My notes', () => {
    if (marked) exam = undefined; else notes = !notes;
    f.say('');
    draw();
  }, C.plain, C.plainEdge);
  f.c.add([know, peek]);

  const trio = (c: Phaser.GameObjects.Container, x: number, y: number, d: number[], gap: number, size: number) => d.forEach((t, i) => t >= 0 && c.add(drawThing(h, x + (i - 1) * gap, y, t, size)));
  const ring = () => {
    const d = step as R.Step, yes = likes(d);
    if (tried.some((x) => R.sameStep(x, d))) f.say(P.doug.again, C.tan);
    else {
      tried.push([...d]);
      last = tried.length - 1;
      saveGame(s);
      f.say(yes ? P.doug.yes : P.doug.no, yes ? C.green : C.amber);
    }
    who.play([signalById(yes ? 'mist' : 'fan')], false, () => undefined);
    answered = yes;
    draw();
  };
  const answer = () => {
    const right = exam!.filter((d, i) => likes(d) === said[i]).length;
    if (right === 6) return f.win(P.doug.win);
    marked = true;
    if (f.wrong(fill(P.doug.wrong, { n: right }))) draw();
  };
  const drawTest = () => {
    // His doorstep: three places
    parts.add(h.add.rectangle(350, 214, 330, 14, 0x5a4a3c).setStrokeStyle(2, 0x3a2e24));
    for (let i = 0; i < 3; i++) {
      const x = 250 + i * 100;
      parts.add(h.add.rectangle(x, 162, 90, 90, 0x10231f).setStrokeStyle(3, step[i] < 0 && i === step.indexOf(-1) && !exam ? C.cream : 0x3f7a70));
      if (exam) continue;
      tapAt(h, parts, x, 162, 96, 96, () => { step[i] = -1; answered = undefined; f.say(''); draw(); });
    }
    trio(parts, 350, 162, step, 100, 64);
    if (exam) return;
    parts.add(new Button(h, 526, 136, 104, 54, 'Ring', ring, C.activity, C.activityEdge).setEnabled(!step.includes(-1)));
    // What his last knock meant, right under him
    if (answered !== undefined) parts.add(h.add.text(112, 232, answered ? `✓ ${P.doug.likes}` : `✗ ${P.doug.dislikes}`, { fontFamily: SERIF, fontSize: '20px', color: answered ? hex(C.green) : hex(C.amber) }).setOrigin(0.5));
    // Things to leave there
    for (let t = 0; t < 6; t++) {
      const x = 88 + t * 101;
      parts.add(framePanel(h, x - 47, 246, 94, 128, UI.paperPanel));
      parts.add(drawThing(h, x, 298, t, 60));
      parts.add(h.add.text(x, 340, `${R.wet(t) ? 'Wet' : 'Dry'} ${P.doug.things[R.kindOf(t)]}`, { fontFamily: SANS, fontSize: '14px', color: '#4a2f1f' }).setOrigin(0.5, 0));
      tapAt(h, parts, x, 310, 94, 128, () => { const i = step.indexOf(-1); if (i < 0) return; step[i] = t; f.say(''); draw(); });
    }
    h.words(parts, 338, 384, P.doug.means, 16, C.tan, 560);
  };
  const drawNotes = () => {
    [true, false].forEach((yes, k) => {
      const x = 718 + k * 140;
      h.words(parts, x, 94, yes ? '✓ Likes' : '✗ No', 18, yes ? C.green : C.amber, 138);
      parts.add(h.add.rectangle(x, 260, 134, 286, 0x10231f, 0.8).setStrokeStyle(2, 0x3f7a70));
      const list = tried.map((d, i) => ({ d, i })).filter((q) => likes(q.d) === yes).slice(-7);
      list.forEach(({ d, i }, n) => {
        if (i === last) parts.add(h.add.rectangle(x, 137 + n * 40, 128, 38, C.gold, 0.25));
        trio(parts, x, 137 + n * 40, d, 40, 32);
      });
    });
  };
  const drawExam = () => {
    h.words(sheet, 480, 92, P.doug.exam, 18, C.cream, 840);
    exam!.forEach((d, i) => {
      const x = 184 + (i % 3) * 296, y = 122 + Math.floor(i / 3) * 144, ok = marked && likes(d) === said[i];
      sheet.add(framePanel(h, x - 140, y, 280, 136, UI.paperPanel));
      trio(sheet, x, y + 42, d, 70, 50);
      if (marked) {
        sheet.add(h.add.text(x, y + 98, `${ok ? '✓' : '✗'} ${likes(d) ? 'One knock: he likes it' : "Two knocks: he doesn't"}`, { fontFamily: SANS, fontSize: '17px', color: ok ? '#2f6a2f' : '#9a3020' }).setOrigin(0.5));
        return;
      }
      sheet.add(new Button(h, x - 128, y + 78, 126, 46, 'Likes', () => { said[i] = true; draw(); }, C.care, C.careEdge).setSelected(said[i] === true));
      sheet.add(new Button(h, x + 2, y + 78, 126, 46, "Doesn't", () => { said[i] = false; draw(); }, C.care, C.careEdge).setSelected(said[i] === false));
    });
  };
  const draw = () => {
    parts.removeAll(true);
    sheet.removeAll(true);
    test.setVisible(!exam || notes);
    if (!exam || notes) { drawTest(); drawNotes(); } else drawExam();
    know.setText(!exam ? P.doug.ready : notes ? 'Back to the six' : "That's my answer").setEnabled(!exam || notes || (!marked && said.filter((x) => x !== undefined).length === 6));
    peek.setVisible(!!exam).setText(marked ? 'Try more' : 'My notes').setEnabled(!notes);
  };
  f.say(tried.length > 2 ? '' : P.doug.start, C.tan);
  draw();
}

/** Doug knocks while he grows: one signal, one answer. */
export function openKnock(h: CaveScene, g: CaveGrow) {
  const sig = signalById(g.knock!.signal);
  const { c, close } = h.sheet('Doug is knocking', 760, 400);
  const who = dougKnocker(h, c, 480, 190);
  const msg = h.words(c, 480, 262, P.doug.knockAsk, 17, C.tan, 680);
  const choices = P.doug.signals.map((x, i) => {
    const b = new Button(h, 124 + i * 180, 314, 172, 58, x.label, () => {
      const r = Fa.answerKnock(h.s, g, x.id);
      saveGame(h.s);
      if (r.bedtime) return h.bed();
      if (r.right) { close(); h.say('Doug gives a happy little knock. That\'s exactly what he wanted.'); return; }
      h.refresh();
      msg.setText(`Not that. (${Fa.CAVE.wrongMinutes} minutes go by.) Listen again?`).setColor(hex(C.amber));
    }, C.care, C.careEdge).setIconArt(...SIGNAL_ICON[x.id]).setEnabled(false);
    c.add(b);
    return b;
  });
  const play = () => who.play([sig], false, (i) => { if (i < 0) choices.forEach((b) => b.setEnabled(true)); });
  c.add(new Button(h, 230, 398, 240, 50, 'Listen again', play, C.activity, C.activityEdge));
  c.add(new Button(h, 490, 398, 240, 50, 'Later', close, C.plain, C.plainEdge));
  play();
}

// ---------- 2. Captain Pinchworth: level the boat ----------

const CRATES = 'ABCDE';

function boat(h: CaveScene) {
  const id = 'captain_pinchworth', seed = Fa.puzzleSeed(h.s, id), b = boards.boats[seed % boards.boats.length] as R.Boat;
  const sizes = R.shuffle(R.rng(seed), [40, 48, 56, 64, 72]); // how big a crate looks says nothing about its weight
  const right = R.boatAnswers(b)[0], sure = right[4] < 0 ? 3 : 4; // sure: the seat Wren's last hint gives away
  const tries: number[][] = [];
  const load = [-1, -1, -1, -1, -1];
  let held = -1, off = -1, done = false; // off: the crate you last took off the boat
  const f = frame(h, id, P.boat.ask, () => P.boat.hints.map((t) => fill(t, { crate: CRATES[right[sure]], seat: P.boat.seats[sure] })), () => undefined);
  const cx = 370, deck = 268, gap = 88, n = b.crates.length, dockX = (k: number) => 202 + k * 112;
  const g = h.add.graphics();
  // The marker: it slides toward the side that's down
  g.fillStyle(0x10231f, 1).fillRoundedRect(cx - 200, 98, 400, 26, 8).lineStyle(2, 0x3f7a70, 1).strokeRoundedRect(cx - 200, 98, 400, 26, 8);
  for (let i = -12; i <= 12; i++) g.lineStyle(i ? 1 : 4, i ? 0x6f9a90 : C.gold, 1).lineBetween(cx + i * 15, i % 3 ? 112 : 104, cx + i * 15, 122);
  f.c.add(g);
  const marker = h.add.triangle(cx, 96, 0, 0, 20, 0, 10, 16, C.amber).setOrigin(0.5, 0.5);
  f.c.add(marker);
  // The boat, which leans about its middle
  const hull = h.add.container(cx, deck);
  const wood = h.add.graphics();
  wood.fillStyle(0x5a3a24, 1).fillPoints([[-330, 0], [330, 0], [280, 56], [-270, 56]].map(([x, y]) => new Phaser.Geom.Point(x, y)), true);
  wood.fillStyle(0x7a5232, 1).fillRect(-336, -6, 672, 14).fillStyle(0x4a2f1c, 1).fillRect(-300, 26, 580, 4);
  wood.fillStyle(0x8a6a48, 1).fillRect(-5, -120, 10, 116).fillStyle(0xe8dcc0, 1).fillTriangle(8, -118, 8, -66, 44, -72);
  hull.add(wood);
  f.c.add(hull);
  hull.add(h.add.image(-3 * gap, -4, artFor(id)!).setOrigin(0.5, 1).setScale(PX * 0.85));
  const cargo = h.add.container(0, 0);
  hull.add(cargo);
  const sea = h.add.graphics();
  sea.fillStyle(0x2c5f74, 0.92).fillRect(34, 306, 672, 100).fillStyle(0x4c8aa0, 1);
  for (let x = 40; x < 690; x += 46) sea.fillRect(x, 306 + (x % 3), 26, 4);
  // The dock, with the cargo on it
  for (let x = 150; x <= 590; x += 110) sea.fillStyle(0x4a2f1c, 1).fillRect(x - 6, 400, 12, 14);
  sea.fillStyle(0x4a2f1c, 1).fillRect(130, 400, 480, 11).fillStyle(0x8a6a48, 1).fillRect(130, 398, 480, 8);
  f.c.add(sea);
  const dock = h.add.container(0, 0);
  f.c.add(dock);

  const lean = () => R.lean(b, load);
  const tip = (first = false) => {
    const at = Phaser.Math.Clamp(lean(), -12, 12), ms = first ? 0 : 500;
    h.tweens.killTweensOf([hull, marker]);
    h.tweens.add({ targets: hull, angle: at * 0.75, duration: ms, ease: 'Back.easeOut' });
    h.tweens.add({ targets: marker, x: cx + at * 15, duration: ms, ease: 'Back.easeOut' });
  };
  f.c.once('destroy', () => h.tweens.killTweensOf([hull, marker]));
  const changed = () => {
    if (load.filter((k) => k >= 0).length === n && !tries.some((t) => t.every((k, i) => k === load[i]))) tries.push([...load]);
    tip();
    draw();
    const aboard = load.filter((k) => k >= 0).length === n, at = lean();
    if (held >= 0) f.say(fill(P.boat.seat, { crate: CRATES[held] }), C.tan);
    else if (!aboard) f.say(!at ? P.boat.level : off >= 0 ? fill(P.boat.back, { crate: CRATES[off] }) : '', C.tan);
    else if (at) f.say(fill(Math.abs(at) <= 2 ? P.boat.near : P.boat.off, { side: at < 0 ? P.boat.bow : P.boat.stern }));
    else {
      done = true;
      f.say('');
      soon(h, f, 900, () => f.win(P.boat.win));
    }
  };
  const seat = (i: number) => {
    if (done) return;
    // A crate taken off goes back to the dock, not picked up (tester feedback, 25 Dec). With nothing picked up, a tap on an
    // empty seat loads the crate you just took off, so moving one still takes two taps.
    const was = load[i];
    if (was < 0 && held < 0 && off < 0) return;
    load[i] = held >= 0 ? held : was < 0 ? off : -1;
    held = -1;
    off = was;
    changed();
  };
  // Every full load you've tried, with where the marker stopped, so there's nothing to memorise (Andrew, 25 Dec)
  const drawTries = () => {
    h.words(dock, 818, 96, P.boat.tries, 18, C.cream, 200, SERIF);
    if (!tries.length) h.words(dock, 818, 130, P.boat.triesNone, 15, C.tan, 180);
    tries.slice(-6).forEach((t, i) => {
      const y = 142 + i * 46, now = t.every((k, j) => k === load[j]), to = 818 + Phaser.Math.Clamp(R.lean(b, t), -12, 12) * 7;
      dock.add(h.add.rectangle(818, y, 204, 42, now ? 0x3a4a22 : 0x10231f).setStrokeStyle(2, now ? C.gold : 0x3f7a70));
      t.forEach((k, j) => dock.add(h.add.text(818 + R.SEATS[j] * 28, y - 8, k < 0 ? '·' : CRATES[k], { fontFamily: SERIF, fontSize: '18px', color: hex(k < 0 ? C.tan : C.cream) }).setOrigin(0.5)));
      dock.add([h.add.rectangle(818, y + 12, 172, 3, 0x6f9a90), h.add.rectangle(818, y + 12, 4, 13, C.gold), h.add.circle(to, y + 12, 5, C.amber)]);
    });
  };
  const draw = () => {
    cargo.removeAll(true);
    dock.removeAll(true);
    drawTries();
    R.SEATS.forEach((pos, i) => {
      const x = pos * gap, k = load[i];
      if (k < 0) cargo.add(h.add.rectangle(x, -10, 64, 6, held >= 0 ? C.gold : 0xd8c8a0, held >= 0 ? 1 : 0.5));
      else cargo.add(drawCrate(h, x, -6, sizes[k], CRATES[k]));
      tapAt(h, cargo, x, -38, gap - 4, 100, () => seat(i));
    });
    for (let k = 0; k < n; k++) {
      const x = dockX(k);
      if (load.includes(k)) continue;
      if (k === held) dock.add(h.add.rectangle(x, 400 - sizes[k] / 2, sizes[k] + 10, sizes[k] + 10).setStrokeStyle(4, C.gold));
      dock.add(drawCrate(h, x, 398, sizes[k], CRATES[k]));
    }
    for (let k = 0; k < n; k++) tapAt(h, dock, dockX(k), 364, 108, 84, () => { if (done || load.includes(k)) return; held = held === k ? -1 : k; off = -1; changed(); });
  };
  f.say(P.boat.pick, C.tan);
  tip(true);
  draw();
}

// ---------- 3. Grumpus: the grumpy gearbox ----------

function gearbox(h: CaveScene, id: Fa.CaveId) {
  const seed = Fa.puzzleSeed(h.s, id), round = Math.min(Fa.stage(h.s, id), 1);
  const set = boards.gears[seed % boards.gears.length], g = set[round] as R.Gears;
  const placed: number[] = [], wants: [string, number, number][] = [['F', R.findPeg(g.rows, 'F'), g.fan]];
  if (g.scratcher) wants.push(['S', R.findPeg(g.rows, 'S'), g.scratcher]);
  const start = R.findPeg(g.rows, 'W');
  let ran: ReturnType<typeof R.turn> | undefined, done = false;
  const f = frame(h, id, P.gears.ask[round], () => P.gears.hints, () => draw());
  const dx = 68, dy = 59, left = 480 - ((g.rows[0].length - 0.5) * dx) / 2 + dx / 4, top = 246 - ((g.rows.length - 1) * dy) / 2;
  const at = (peg: number): [number, number] => { const r = Math.floor(peg / 100); return [left + (peg % 100) * dx + (r % 2 ? dx / 2 : 0), top + r * dy]; };
  const back = h.add.graphics();
  back.fillStyle(0x13292b, 1).fillRoundedRect(218, 92, 524, 306, 10).lineStyle(2, 0x3f5a58, 1).strokeRoundedRect(218, 92, 524, 306, 10);
  f.c.add(back);
  h.words(f.c, 126, 104, fill(P.gears.round, { n: round + 1 }), 18, C.cream, 176, SERIF);
  const count = h.words(f.c, 126, 136, '', 18, C.tan, 176);
  f.c.add(h.add.image(834, 178, artFor(id)!).setScale(PX * 1.2));
  const parts = h.add.container(0, 0);
  f.c.add(parts);
  let turning: Phaser.GameObjects.Graphics[] = [];
  const stop = () => { h.tweens.killTweensOf(turning); turning = []; };
  f.c.once('destroy', stop);

  const open = new Button(h, 400, 462, 240, 50, P.gears.open, () => {
    if (done) return;
    ran = R.turn(g, placed);
    const off = wants.map(([ch, peg, want]) => ({ ch, still: !ran!.dirs.has(peg), wrong: ran!.dirs.has(peg) && ran!.dirs.get(peg) !== want }));
    const still = off.find((x) => x.still), wrong = off.find((x) => x.wrong);
    draw();
    if (ran.jam) return f.say(P.gears.jam);
    if (wrong) return f.say(wrong.ch === 'F' ? P.gears.fanWrong : P.gears.scratcherWrong);
    if (still) return f.say(still.ch === 'F' ? P.gears.fanStill : P.gears.scratcherStill);
    done = true;
    f.say(round ? '' : P.gears.next, C.green);
    soon(h, f, round ? 1500 : 2400, () => {
      if (round) return f.win(P.gears.win);
      Fa.nextStage(h.s, id);
      saveGame(h.s);
      gearbox(h, id);
    });
  }, C.activity, C.activityEdge);
  f.c.add(open);

  const tap = (peg: number) => {
    if (done) return;
    const i = placed.indexOf(peg);
    if (i >= 0) placed.splice(i, 1);
    else if (placed.length < g.gears) placed.push(peg);
    else return f.say(P.gears.none);
    ran = undefined;
    f.say('');
    draw();
  };
  const draw = () => {
    stop();
    parts.removeAll(true);
    count.setText(fill(P.gears.left, { n: g.gears - placed.length }));
    const hint = Fa.hintsHad(h.s, id) >= 3 ? g.answer[0] : -1;
    g.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      const peg = R.pegId(r, c), [x, y] = at(peg);
      if (ch === '#') { parts.add(h.add.ellipse(x, y + 4, 46, 36, 0x3a4644)); parts.add(h.add.ellipse(x - 5, y - 3, 28, 18, 0x4c5a57)); return; }
      const on = ch !== '.' || placed.includes(peg), dir = ran?.dirs.get(peg);
      if (!on) parts.add([h.add.circle(x, y, 7, 0x8a6a48), h.add.circle(x, y, 3, 0x4a2f1c)]);
      else {
        const want = wants.find((k) => k[1] === peg), bad = ran && !ran.jam && want && dir !== undefined && dir !== want[2];
        const gear = drawGear(h, x, y, bad ? 0xb8523c : ch === 'W' ? 0x4c8aa0 : ch === '.' ? 0xa87a48 : 0x5f8f6a);
        parts.add(gear);
        const top = ch === 'F' ? drawFan(h, x, y) : ch === 'S' ? drawScratcher(h, x, y) : undefined;
        if (top) parts.add(top);
        if (dir !== undefined) {
          const both = top ? [gear, top] : [gear];
          turning.push(...both);
          if (ran!.jam) h.tweens.add({ targets: both, angle: { from: -4, to: 4 }, duration: 60, yoyo: true, repeat: 7, onComplete: () => both.forEach((k) => k.active && k.setAngle(0)) });
          else h.tweens.add({ targets: both, angle: 360 * dir, duration: 3200, repeat: -1 });
        }
      }
      if (peg === hint && ch === '.') parts.add(h.add.circle(x, y, 31).setStrokeStyle(4, C.gold));
      if (ch === '.') tapAt(h, parts, x, y, dx - 6, dy - 2, () => tap(peg));
    }));
    parts.add(drawTurnArrow(h, ...at(start), 1, 0xbfe6f2));
    for (const [, peg, want] of wants) parts.add(drawTurnArrow(h, ...at(peg), want, C.gold));
    // What's what, beside the board
    const key = (y: number, pic: Phaser.GameObjects.Graphics, text: string) => { parts.add(pic); parts.add(h.add.text(88, y, text, { fontFamily: SANS, fontSize: '16px', color: hex(C.tan), wordWrap: { width: 122 } }).setOrigin(0, 0.5)); };
    key(208, drawGear(h, 60, 208, 0x4c8aa0).setScale(0.6), 'Mill wheel');
    key(258, drawFan(h, 60, 258), 'His fan');
    if (g.scratcher) key(308, drawScratcher(h, 60, 308), 'Back scratcher');
  };
  draw();
}

// ---------- 4. Puffball McGee: chain pop ----------

function chainPop(h: CaveScene, id: Fa.CaveId) {
  const seed = Fa.puzzleSeed(h.s, id), round = Math.min(Fa.stage(h.s, id), 2);
  const b = boards.rooms[seed % boards.rooms.length][round];
  let room: R.Room = b.room, busy = false;
  const before: R.Room[] = [];
  const f = frame(h, id, fill(P.pop.ask, { n: b.pops }), () => P.pop.hints, () => draw(room));
  h.words(f.c, 130, 120, fill(P.pop.round, { n: round + 1 }), 20, C.cream, 176, SERIF);
  h.words(f.c, 130, 164, P.pop.left, 17, C.tan, 176);
  const size = 74, rows = room.length, cols = room[0].length, x0 = 480 - ((cols - 1) * size) / 2, y0 = 246 - ((rows - 1) * size) / 2;
  const floor = h.add.graphics();
  room.forEach((row, r) => row.forEach((_, c) => floor.fillStyle((r + c) % 2 ? 0x1c3a38 : 0x234543, 1).fillRect(x0 + c * size - size / 2, y0 + r * size - size / 2, size, size)));
  f.c.add(floor);
  const parts = h.add.container(0, 0), puffs = h.add.container(0, 0);
  f.c.add([parts, puffs]);
  const undo = new Button(h, 750, 170, 160, 52, 'Undo', () => { if (busy || !before.length) return; room = before.pop()!; f.say(''); draw(room); }, C.plain, C.plainEdge);
  const again = new Button(h, 750, 232, 160, 52, 'Start over', () => { if (busy || !before.length) return; before.length = 0; room = b.room; f.say(''); draw(room); }, C.plain, C.plainEdge);
  f.c.add([undo, again]);
  const stop = () => h.tweens.killTweensOf(puffs.list);
  f.c.once('destroy', () => h.tweens.killTweensOf(puffs.list));

  const draw = (now: R.Room, was?: R.Room) => {
    stop();
    parts.removeAll(true);
    puffs.removeAll(true);
    for (let i = 0; i < b.pops; i++) parts.add(h.add.circle(130 + (i - (b.pops - 1) / 2) * 34, 204, 11, i < b.pops - before.length ? C.gold : 0x2c4644).setStrokeStyle(2, 0x6f9a90));
    undo.setEnabled(!busy && before.length > 0);
    again.setEnabled(!busy && before.length > 0);
    const hint = Fa.hintsHad(h.s, id) >= 3 && !before.length ? R.popAnswers(room, b.pops)[0]?.[0] : undefined;
    now.forEach((row, r) => row.forEach((n, c) => {
      if (!n) return;
      const x = x0 + c * size, y = y0 + r * size, scale = [0, 0.62, 0.96, 1.36][n];
      const img = h.add.image(x, y, artFor(id)!).setScale(scale);
      if (n === 3) img.setTint(0xffd9c2);
      puffs.add(img);
      if (was && was[r][c] !== n) h.tweens.add({ targets: img, scale: { from: [0, 0.62, 0.96, 1.36][was[r][c]] || 0.3, to: scale }, duration: 200, ease: 'Back.easeOut' });
      else if (n === 3) h.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 320, yoyo: true, repeat: -1 });
      if (hint?.[0] === r && hint[1] === c) puffs.add(h.add.circle(x, y, 34).setStrokeStyle(4, C.gold));
      if (!busy) tapAt(h, puffs, x, y, size - 2, size - 2, () => tap(r, c));
    }));
  };
  const WAVE = 320; // how long each step of a chain takes, in milliseconds
  const puff = (r: number, c: number, far: boolean) => {
    const x = x0 + c * size, y = y0 + r * size;
    const cloud = h.add.circle(x, y, 20, 0xe8dcc0, 0.8);
    parts.add(cloud);
    h.tweens.add({ targets: cloud, scale: 1.7, alpha: 0, duration: 330 });
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const reach = far && room[r + dy * 2]?.[c + dx * 2] !== undefined ? 2 : 1, go = size * reach;
      if (room[r + dy]?.[c + dx] === undefined) continue; // nothing flies off the floor
      const dot = h.add.circle(x, y, far ? 8 : 6, 0xf6e9c8);
      parts.add(dot);
      h.tweens.add({ targets: dot, x: x + dx * go, y: y + dy * go, alpha: { from: 1, to: 0 }, duration: 330 });
    }
  };
  const tap = (r: number, c: number) => {
    if (busy) return;
    if (before.length >= b.pops) return f.say(fill(P.pop.more, { n: R.leftIn(room) }));
    busy = true;
    f.say('');
    before.push(room);
    const { room: after, waves } = R.pop(room, r, c);
    let was = room;
    waves.forEach((w, i) => soon(h, f, i * WAVE, () => {
      draw(w.room, was);
      w.popped.forEach(([y, x]) => puff(y, x, w.far));
      was = w.room;
    }));
    soon(h, f, waves.length * WAVE, () => {
      room = after;
      busy = false;
      const left = R.leftIn(room);
      if (left) {
        draw(room);
        if (before.length >= b.pops) f.say(fill(P.pop.more, { n: left }));
        return;
      }
      busy = true;
      draw(room);
      f.say(round < 2 ? P.pop.next : '', C.green);
      soon(h, f, round < 2 ? 1500 : 500, () => {
        if (round === 2) return f.win(P.pop.win);
        Fa.nextStage(h.s, id);
        saveGame(h.s);
        chainPop(h, id);
      });
    });
  };
  draw(room);
}

// ---------- 5. Old Mother Mossy: her fortunes ----------

function fortunes(h: CaveScene, id: Fa.CaveId) {
  const seed = Fa.puzzleSeed(h.s, id), w = R.makeWalls(R.rng(seed), 10);
  const fresh = () => R.newFortune(R.rng(seed + 31 * (1 + Fa.stage(h.s, id)) + 977 * (h.s.cave!.misses[id] ?? 0)), w, Fa.stage(h.s, id) > 0);
  let ask = fresh(), lit = -1;
  let say: { night?: boolean; who?: number; lost?: boolean; what?: number } = {};
  const M = P.marks, f = frame(h, id, M.ask, () => M.hints.map((t) => fill(t, { idea: M.who[ask.f.who].toLowerCase() })), () => { if (Fa.hintsHad(h.s, id) >= 3) lit = 2 + ask.f.who; draw(); });
  const parts = h.add.container(0, 0);
  f.c.add(parts);
  const read = new Button(h, 400, 462, 240, 50, M.read, () => {
    const right = say.night === ask.f.night && say.who === ask.f.who && say.lost === ask.f.lost && say.what === ask.f.what;
    if (!right) {
      if (!f.wrong(M.wrong)) return;
      ask = fresh();
    } else if (Fa.stage(h.s, id)) return f.win(M.win);
    else {
      Fa.nextStage(h.s, id);
      saveGame(h.s);
      f.say(M.next, C.green);
      ask = fresh();
    }
    say = {};
    lit = -1;
    draw();
  }, C.activity, C.activityEdge);
  f.c.add(read);

  /** Four marks in a row. Tap one to light up the same mark everywhere. */
  const marks = (x: number, y: number, k: R.Carving, size: number, gap: number) => {
    const all = R.marksOf(k.f);
    k.order.forEach((o, i) => {
      const { idea, down } = all[o], mx = x + (i - 1.5) * gap;
      parts.add(h.add.rectangle(mx, y, gap - 4, size + 10, lit === idea ? 0x7a5a1c : 0x1a2f2e).setStrokeStyle(2, lit === idea ? C.gold : 0x3f5a58));
      parts.add(drawMark(h, mx, y, w.marks[idea], down, size, lit === idea ? 0xffe9a8 : 0xbfe9dc));
      tapAt(h, parts, mx, y, gap, size + 12, () => { lit = lit === idea ? -1 : idea; draw(); });
    });
  };
  const draw = () => {
    parts.removeAll(true);
    w.walls.forEach((k, i) => {
      const x = 142 + (i % 3) * 206, y = 92 + Math.floor(i / 3) * 158;
      parts.add(h.add.rectangle(x, y + 76, 200, 152, 0x2a3a3a).setStrokeStyle(2, 0x4c6462));
      parts.add(drawCarving(h, x, y + 52, 190, 94, k.f));
      marks(x, y + 126, k, 32, 47);
    });
    h.words(parts, 804, 90, Fa.stage(h.s, id) ? M.second : M.title, 19, C.cream, 220, SERIF);
    marks(804, 142, ask, 40, 56);
    const row = <K extends keyof typeof say>(n: number, key: K, options: string[], value: (i: number) => (typeof say)[K], icon: string) => options.forEach((text, i) => {
      const wide = 228 / options.length, x = 690 + wide * (i + 0.5), y = 206 + n * 54, on = say[key] === value(i);
      parts.add(h.add.rectangle(x, y, wide - 4, 49, on ? 0xf3e2b8 : 0xc9b48a).setStrokeStyle(on ? 4 : 2, on ? C.gold : 0x6a4a34));
      parts.add(picture(h, x, y - 7, `${icon}${i}`, 28));
      parts.add(h.add.text(x, y + 15, text, { fontFamily: SANS, fontSize: '13px', color: '#4a2f1f' }).setOrigin(0.5));
      tapAt(h, parts, x, y, wide - 2, 52, () => { say[key] = value(i); f.say(''); draw(); });
    });
    row(0, 'night', M.when, (i) => i === 1, 'when');
    row(1, 'who', M.who, (i) => i, 'who');
    row(2, 'lost', M.luck, (i) => i === 1, 'luck');
    row(3, 'what', M.what, (i) => i, 'what');
    read.setEnabled(Object.keys(say).length === 4);
  };
  draw();
}
