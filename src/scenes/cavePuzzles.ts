// The five puzzles that wake the made-up mushrooms (Andrew, 22 Dec: one per town), and answering Doug's knocks
// while he grows. The answers and words are in src/data/fantastic.json, the rules in src/game/fantastic.ts.
import Phaser from 'phaser';
import * as Fa from '../game/fantastic';
import { artFor } from '../game/catalog';
import { speciesName } from '../game/forage';
import { clockText } from '../game/growLogic';
import { saveGame } from '../game/save';
import type { CaveGrow } from '../game/types';
import { Button } from '../ui/Button';
import { playChime } from '../ui/goalArt';
import { playKnock, playScratch } from '../ui/knock';
import { ART_SCALE as PX, CARE_ICON, ICON, UI, framePanel } from '../ui/pixel';
import { C, SANS, SERIF, hex } from '../ui/theme';
import type { CaveScene } from './CaveScene';
import { showPopup } from './PopupScene';

const P = Fa.CAVE.puzzles;
const W = Fa.CAVE.words;
const INK = '#4a2f1f', INK_SOFT = '#6a4a34';

interface Frame {
  c: Phaser.GameObjects.Container;
  close: () => void;
  say: (text: string, color?: number) => void;
  /** A wrong answer. False if that took you past bedtime (the puzzle is then gone). */
  wrong: (text: string) => boolean;
  win: (text: string) => void;
  hint: () => boolean;
}

/** Everything the puzzles share: the panel, the clues button, the message line, wrong answers, Wren's hint, and winning. */
function frame(h: CaveScene, id: Fa.CaveId, ask: string, hint: string, onHint: () => void): Frame {
  const { c, close } = h.sheet(`${speciesName(id)}  ·  ${Fa.mushroom(id).puzzle}`, 916, 516);
  h.words(c, 480, 62, ask, 18, C.tan, 840);
  const message = h.words(c, 480, 408, '', 17, C.amber, 840).setOrigin(0.5);
  message.setY(418);
  const note = h.words(c, 480, 432, '', 16, C.cream, 840);
  const showHint = () => note.setText(Fa.hintOn(h.s, id) ? W.hintFrom + `"${hint}"` : '').fitLines(1, 13);
  showHint();
  c.add(new Button(h, 48, 462, 200, 50, 'My clues', () => showPopup(h, `Clues for ${speciesName(id)}`, Fa.cluesHave(h.s, id).map((k) => `${k.from}: ${k.text}`).join('\n\n'), 17), C.plain, C.plainEdge));
  c.add(new Button(h, 752, 462, 160, 50, 'Leave', close, C.plain, C.plainEdge));
  const say = (text: string, color = C.amber) => { message.setText(text).setColor(hex(color)).fitLines(2, 13); };
  return {
    c, close, say,
    hint: () => Fa.hintOn(h.s, id),
    wrong: (text) => {
      const had = Fa.hintOn(h.s, id);
      const bed = Fa.wrongAnswer(h.s, id);
      saveGame(h.s);
      h.refresh();
      if (bed) { h.bed(); return false; }
      say(`${text} (${Fa.CAVE.wrongMinutes} minutes go by.)`);
      showHint();
      if (!had && Fa.hintOn(h.s, id)) onHint();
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
      h.words(w.c, 480, 268, `${text}\n\n${line}`, 17, C.tan, 570).fitLines(5, 14);
      const spot = Fa.freeSpot(h.s, id);
      const cost = Fa.plantCost(h.s, id);
      if (spot >= 0) {
        w.c.add(new Button(h, 210, 414, 330, 52, cost.kit ? 'Plant it (1 cremini kit)' : cost.price ? `Plant it ($${cost.price} for a tray)` : 'Plant it now', () => { w.close(); h.plant(id, spot); }, C.button, C.buttonEdge).setEnabled(h.s.money >= cost.price));
        w.c.add(new Button(h, 560, 414, 190, 52, 'Later', w.close, C.plain, C.plainEdge));
      } else w.c.add(new Button(h, 380, 414, 200, 52, 'OK', w.close));
    },
  };
}

export function openPuzzle(h: CaveScene, id: Fa.CaveId) {
  if (id === 'doorbell_doug') doug(h);
  else if (id === 'captain_pinchworth') host(h);
  else if (id === 'grumpus') pickLog(h);
  else if (id === 'puffball_mcgee') sum(h);
  else mineMap(h);
}

function shuffled<T>(list: T[]): T[] {
  return Phaser.Utils.Array.Shuffle([...list]);
}

// ---------- 1. Doorbell Doug: the knock code ----------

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

function dougPattern(): Signal[] {
  for (;;) {
    const list = Array.from({ length: P.doug.length }, () => Phaser.Utils.Array.GetRandom(P.doug.signals));
    if (new Set(list.map((x) => x.id)).size >= P.doug.kinds) return list;
  }
}

function doug(h: CaveScene) {
  let round = 0, pattern = dougPattern(), answers: string[] = [], heard = false;
  const f = frame(h, 'doorbell_doug', P.doug.ask, P.doug.hint, () => draw());
  const who = dougKnocker(h, f.c, 480, 160);
  const title = h.words(f.c, 150, 140, '', 20, C.cream, 220, SERIF);
  const listen = new Button(h, 640, 134, 210, 54, 'Listen', () => play(), C.activity, C.activityEdge);
  f.c.add(listen);
  const boxes = pattern.map((_, i) => {
    const x = 300 + i * 120;
    const box = h.add.rectangle(x, 268, 110, 62, 0x10231f, 1).setStrokeStyle(3, 0x3f7a70);
    const t = h.add.text(x, 268, '', { fontFamily: SANS, fontSize: '17px', color: hex(C.cream), align: 'center' }).setOrigin(0.5);
    f.c.add([box, t]);
    return { box, t };
  });
  const buttons = P.doug.signals.map((sig, i) => {
    const b = new Button(h, 90 + i * 198, 322, 186, 60, sig.label, () => answer(sig.id), C.care, C.careEdge).setIconArt(...SIGNAL_ICON[sig.id]);
    f.c.add(b);
    return b;
  });
  const draw = (at = -1) => {
    title.setText(`Round ${round + 1} of ${P.doug.rounds}`);
    listen.setText(heard ? 'Listen again' : 'Listen');
    boxes.forEach(({ box, t }, i) => {
      box.setStrokeStyle(3, i === at ? C.gold : i === answers.length && heard && at < 0 ? C.cream : 0x3f7a70).setFillStyle(i === at ? 0x24504a : 0x10231f);
      const seen = f.hint() && heard ? `\n(${pattern[i].seen})` : '';
      t.setText((answers[i] ? signalById(answers[i]).label : '?') + seen);
    });
  };
  const ready = (on: boolean) => buttons.forEach((b) => b.setEnabled(on));
  const play = () => {
    answers = [];
    heard = true;
    ready(false);
    listen.setEnabled(false);
    who.play(pattern, f.hint(), (i) => {
      draw(i);
      if (i >= 0) return;
      ready(true);
      listen.setEnabled(true);
    });
    draw();
  };
  const next = () => { pattern = dougPattern(); answers = []; heard = false; ready(false); draw(); };
  const answer = (id: string) => {
    if (answers.length >= pattern.length) return;
    answers.push(id);
    draw();
    if (answers.length < pattern.length) return;
    if (pattern.some((sig, i) => sig.id !== answers[i])) {
      if (f.wrong('That\'s not what he asked for. Tap Listen for a new one.')) next();
      return;
    }
    round++;
    if (round >= P.doug.rounds) return f.win(P.doug.win);
    f.say(`Yes! That's just what he wanted. Tap Listen for round ${round + 1}.`, C.green);
    next();
  };
  ready(false);
  draw();
}

/** Doug knocks while he grows: one signal, one answer. */
export function openKnock(h: CaveScene, g: CaveGrow) {
  const sig = signalById(g.knock!.signal);
  const { c, close } = h.sheet('Doug is knocking', 760, 400);
  const who = dougKnocker(h, c, 480, 190);
  const msg = h.words(c, 480, 262, 'Listen, then give him what he asked for.', 17, C.tan, 680);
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

// ---------- 2. Captain Pinchworth: find his crew ----------

function host(h: CaveScene) {
  let picked = '';
  const cards = shuffled(P.host.cards);
  const f = frame(h, 'captain_pinchworth', P.host.ask, P.host.hint, () => draw());
  const w = 284, tall = 152, gap = 8, left = 480 - (3 * w + 2 * gap) / 2; // three across, two down
  const parts = h.add.container(0, 0);
  f.c.add(parts);
  const sure = new Button(h, 380, 462, 200, 50, 'This one!', () => {
    if (picked === P.host.answer) return f.win(P.host.win);
    const name = P.host.cards.find((k) => k.id === picked)!.name;
    picked = '';
    if (f.wrong(`The Captain turns his back on the ${name.toLowerCase()}.`)) draw();
  }, C.activity, C.activityEdge);
  f.c.add(sure);
  const draw = () => {
    parts.removeAll(true);
    cards.forEach((k, i) => {
      const x = left + (i % 3) * (w + gap), y = 90 + Math.floor(i / 3) * (tall + gap), out = f.hint() && !P.host.hintLeaves.includes(k.id);
      const on = picked === k.id;
      parts.add(framePanel(h, x, y, w, tall, UI.paperPanel).setAlpha(out ? 0.35 : 1));
      if (on) parts.add(h.add.rectangle(x + 2, y + 2, w - 4, tall - 4).setOrigin(0).setStrokeStyle(5, C.gold));
      parts.add(h.add.image(x + 62, y + tall / 2, artFor(k.id)!).setScale(PX).setAlpha(out ? 0.35 : 1));
      parts.add(h.add.text(x + 114, y + 18, k.name, { fontFamily: SERIF, fontSize: '19px', color: INK }).setAlpha(out ? 0.4 : 1));
      parts.add(h.add.text(x + 114, y + 44, k.facts.join('\n'), { fontFamily: SANS, fontSize: '16px', color: INK_SOFT, wordWrap: { width: w - 132 }, lineSpacing: 1 }).setAlpha(out ? 0.4 : 1));
      if (out) return;
      parts.add(h.add.zone(x, y, w, tall).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => { picked = k.id; draw(); }));
    });
    sure.setEnabled(!!picked);
  };
  draw();
}

// ---------- 3. Grumpus: pick his log ----------

type LogCard = (typeof P.log.cards)[number];

function drawLog(h: CaveScene, x: number, y: number, k: LogCard): Phaser.GameObjects.Graphics {
  const g = h.add.graphics();
  const bark = Phaser.Display.Color.HexStringToColor(k.bark).color;
  g.fillStyle(0x000000, 0.2).fillEllipse(x, y + 27, 140, 12);
  g.fillStyle(bark, 1).fillRoundedRect(x - 66, y - 20, 126, 42, 12);
  g.fillStyle(0x000000, 0.18);
  for (let i = 0; i < 4; i++) g.fillRect(x - 54 + i * 24, y - 10 + (i % 2) * 14, 18, 3);
  g.fillStyle(0xd9b98a, 1).fillEllipse(x + 58, y + 1, 20, 40);
  g.lineStyle(2, 0xa07a4a, 1).strokeEllipse(x + 58, y + 1, 12, 26);
  const moss = k.moss === 'deep' ? 8 : k.moss === 'some' ? 3 : 0;
  g.fillStyle(0x5f8f45, 1);
  for (let i = 0; i < moss; i++) g.fillEllipse(x - 54 + i * (k.moss === 'deep' ? 14 : 34), y - 18 + (i % 2) * 4, 24, 16);
  if (k.damp !== 'dry') {
    g.fillStyle(0x7fb8d8, 1);
    const drops = k.damp === 'soaked' ? 7 : 2;
    for (let i = 0; i < drops; i++) g.fillEllipse(x - 50 + i * (k.damp === 'soaked' ? 16 : 60), y + 26 + (i % 2) * 6, 5, 9);
  }
  // Leaves or needles beside it
  if (k.tree === 'needles') { g.lineStyle(3, 0x3f7a4f, 1); for (let i = 0; i < 4; i++) g.lineBetween(x - 62, y - 22, x - 70 + i * 9, y - 38); }
  else g.fillStyle(0x8fae4f, 1).fillEllipse(x - 60, y - 30, 22, 13).fillEllipse(x - 44, y - 34, 18, 11);
  return g;
}

function pickLog(h: CaveScene) {
  const said: Record<string, string> = {};
  const cards = shuffled(P.log.cards);
  const qs = P.log.questions;
  const label = (q: (typeof qs)[number], v: string) => q.options.find((o) => o[0] === v)![1];
  const f = frame(h, 'grumpus', P.log.ask, P.log.hint, () => draw());
  const parts = h.add.container(0, 0);
  f.c.add(parts);
  const fits = (k: LogCard) => qs.every((q) => !said[q.id] || (k as unknown as Record<string, string>)[q.id] === said[q.id]);
  const clear = () => { for (const q of qs) delete said[q.id]; };
  const draw = () => {
    parts.removeAll(true);
    const w = 166, gap = 9, left = 480 - (cards.length * w + (cards.length - 1) * gap) / 2;
    cards.forEach((k, i) => {
      const x = left + i * (w + gap), y = 94, out = !fits(k) || (f.hint() && !P.log.hintLeaves.includes(k.id));
      parts.add(framePanel(h, x, y, w, 194, UI.paperPanel).setAlpha(out ? 0.35 : 1));
      parts.add(drawLog(h, x + w / 2, y + 54, k).setAlpha(out ? 0.35 : 1));
      parts.add(h.add.text(x + w / 2, y + 94, k.name, { fontFamily: SERIF, fontSize: '18px', color: INK }).setOrigin(0.5, 0).setAlpha(out ? 0.4 : 1));
      parts.add(h.add.text(x + w / 2, y + 117, qs.map((q) => label(q, (k as unknown as Record<string, string>)[q.id])).join('\n'), { fontFamily: SANS, fontSize: '16px', color: INK_SOFT, align: 'center' }).setOrigin(0.5, 0).setAlpha(out ? 0.4 : 1));
    });
    const next = qs.find((q) => !said[q.id]);
    const so = qs.filter((q) => said[q.id]).map((q, i) => (i ? label(q, said[q.id]).toLowerCase() : label(q, said[q.id])));
    if (next) {
      h.words(parts, 480, 298, `${so.length ? `${so.join(', ')}. ` : ''}${next.ask}`, 19, C.cream, 840);
      const n = next.options.length;
      next.options.forEach(([v, text], i) => parts.add(new Button(h, 480 - (n * 210 - 10) / 2 + i * 210, 336, 200, 56, text, () => { said[next.id] = v; f.say(''); draw(); }, C.care, C.careEdge)));
    } else {
      const log = cards.find(fits);
      h.words(parts, 480, 298, `${so.join(', ')}. ${log ? `That's the ${log.name.toLowerCase()} log.` : P.log.none}`, 19, C.cream, 840);
      if (log) parts.add(new Button(h, 270, 336, 200, 56, 'That\'s it!', () => {
        if (log.id === P.log.answer) return f.win(P.log.win);
        clear();
        if (f.wrong(`Grumpus sniffs the ${log.name.toLowerCase()} log and scowls.`)) draw();
      }, C.activity, C.activityEdge));
      parts.add(new Button(h, log ? 490 : 380, 336, 200, 56, 'Start over', () => { clear(); draw(); }, C.plain, C.plainEdge));
    }
  };
  draw();
}

// ---------- 4. Puffball McGee: beat the burst ----------

function sum(h: CaveScene) {
  let hour = 0;
  const f = frame(h, 'puffball_mcgee', P.sum.ask, P.sum.hint, () => draw());
  const grams = (n: number) => (n >= 1000 ? `${n / 1000} kg` : `${n} g`);
  // His feed scale, and a chalkboard that Wren fills in after three wrong tries
  const g = h.add.graphics();
  g.fillStyle(0x6a4a30, 1).fillRoundedRect(110, 96, 420, 190, 8).fillStyle(0x22362f, 1).fillRect(120, 106, 400, 170);
  g.fillStyle(0x8c9aa0, 1).fillRect(640, 252, 200, 12).fillStyle(0x5c6a70, 1).fillRect(700, 264, 80, 20);
  f.c.add(g);
  const puff = h.add.image(740, 256, artFor('puffball_mcgee')!).setOrigin(0.5, 1).setScale(0.6);
  const clock = h.add.text(740, 100, '', { fontFamily: SERIF, fontSize: '20px', color: hex(C.cream) }).setOrigin(0.5, 0);
  f.c.add([puff, clock]);
  let running: Phaser.Time.TimerEvent[] = [];
  f.c.once('destroy', () => { running.forEach((t) => t.remove()); h.tweens.killTweensOf(puff); });
  /** Plays the morning out: he swells hour by hour up to the hour you chose. Too late, and he pops then (never saying when he should have). */
  const morning = (to: number, done: () => void) => {
    running = [];
    const first = P.sum.chalk[0][0], step = 260;
    puff.setAlpha(1).setAngle(0);
    for (let n = first; n <= to; n++) running.push(h.time.delayedCall((n - first) * step, () => {
      clock.setText(name(n));
      h.tweens.add({ targets: puff, scale: 0.6 + (n - first) * 0.37, duration: step * 0.7, ease: 'Back.easeOut' });
    }));
    running.push(h.time.delayedCall((to - first + 1) * step + 150, () => {
      if (to > P.sum.answer) h.tweens.add({ targets: puff, scale: puff.scale * 1.4, alpha: 0, duration: 200 });
      running.push(h.time.delayedCall(to > P.sum.answer ? 350 : 100, done));
    }));
  };
  const rest = () => { puff.setAlpha(1).setScale(0.6); clock.setText(name(P.sum.chalk[0][0])); };
  const board = h.add.text(320, 190, '', { fontFamily: SERIF, fontSize: '20px', color: '#e8efe6', align: 'center', lineSpacing: 6 }).setOrigin(0.5);
  f.c.add(board);
  const name = (n: number) => (n === 12 ? '12 noon' : `${n > 12 ? n - 12 : n} ${n < 12 ? 'AM' : 'PM'}`);
  const buttons = P.sum.hours.map((n, i) => {
    const b = new Button(h, 56 + i * 107, 312, 100, 60, name(n), () => { hour = n; f.say(''); draw(); }, C.care, C.careEdge);
    f.c.add(b);
    return b;
  });
  const sure = new Button(h, 360, 462, 240, 50, 'Pick him then', () => {
    const chosen = hour;
    sure.setEnabled(false);
    buttons.forEach((b) => b.setEnabled(false));
    f.say('');
    morning(chosen, () => {
      if (chosen === P.sum.answer) return f.win(P.sum.win);
      hour = 0;
      if (!f.wrong(chosen < P.sum.answer ? P.sum.early : P.sum.late)) return;
      buttons.forEach((b) => b.setEnabled(true));
      rest();
      draw();
    });
  }, C.activity, C.activityEdge);
  f.c.add(sure);
  const draw = () => {
    board.setText(f.hint() ? P.sum.chalk.map(([n, w]) => `${clockText(n * 60).replace(':00', '')}:  ${grams(w)}`).join('\n') : 'The chalkboard is blank.\nWork it out from your clues.');
    buttons.forEach((b, i) => b.setSelected(P.sum.hours[i] === hour));
    sure.setEnabled(!!hour);
  };
  rest();
  draw();
}

// ---------- 5. Old Mother Mossy: the old mine map ----------

function mineMap(h: CaveScene) {
  const pig = Fa.pigName(h.s);
  const w = (t: string) => t.replace('{pig}', pig);
  // The ways are in a new order each visit, except at the ore cart, where left has to be left
  const forks = P.map.junctions.map((j) => {
    const order = 'fixed' in j ? [0, 1, 2] : shuffled([0, 1, 2]);
    const wrong = shuffled([0, 1, 2].filter((k) => k !== j.answer));
    return { note: 'note' in j ? j.note : '', cart: 'scene' in j, pig: 'pig' in j, ways: order.map((k) => ({ text: j.ways[k], right: k === j.answer, out: k === wrong[0], nose: k === j.answer ? 2 : k === wrong[0] ? 0 : 1 })) };
  });
  let at = 0;
  const f = frame(h, 'old_mother_mossy', P.map.ask, P.map.hint, () => draw());
  const parts = h.add.container(0, 0);
  f.c.add(parts);
  const X = [200, 480, 760];
  const sprite = h.add.sprite(620, 268, 'map-pig', 6).setScale(PX).setOrigin(0.5, 1);
  f.c.once('destroy', () => h.tweens.killTweensOf(sprite));
  const home = () => { h.tweens.killTweensOf(sprite); sprite.setPosition(620, 268).setAngle(0).setFrame(6); };

  const sniff = (i: number) => {
    const way = forks[at].ways[i];
    home();
    h.tweens.add({
      targets: sprite, x: X[i], y: 268, duration: 350, onComplete: () => {
        const n = forks[at].pig ? way.nose : 0;
        sprite.setFrame(8);
        h.tweens.add({ targets: sprite, angle: { from: -4 - n * 6, to: 4 + n * 6 }, duration: 90, yoyo: true, repeat: 1 + n * 3, onComplete: () => sprite.setAngle(0) });
        f.say(forks[at].pig ? `${pig}: ${P.map.twitch[n]}` : w(P.map.oily), C.cream);
      },
    });
  };
  const go = (i: number) => {
    if (!forks[at].ways[i].right) { if (f.wrong(P.map.dead)) draw(); return; }
    at++;
    if (at >= forks.length) return f.win(P.map.win);
    f.say('The tunnel goes on. This feels right.', C.green);
    draw();
  };
  const draw = () => {
    home();
    parts.removeAll(true);
    const g = h.add.graphics();
    parts.add(g);
    // The trail so far, along the top
    forks.forEach((_, i) => {
      const x = 360 + i * 60;
      if (i) g.lineStyle(4, i <= at ? C.gold : 0x3f5a58, 1).lineBetween(x - 48, 102, x - 12, 102);
      g.fillStyle(i < at ? C.gold : i === at ? C.cream : 0x3f5a58, 1).fillCircle(x, 102, i === at ? 9 : 7);
    });
    g.fillStyle(0x13292b, 1).fillRect(52, 122, 856, 216);
    X.forEach((x) => {
      g.fillStyle(0x24403f, 1).fillEllipse(x, 206, 170, 150).fillStyle(0x070d0f, 1).fillEllipse(x, 212, 140, 126).fillRect(x - 70, 212, 140, 54);
      g.fillStyle(0x6a4a30, 1).fillRect(x - 78, 160, 10, 106).fillRect(x + 68, 160, 10, 106).fillRect(x - 84, 150, 168, 12);
    });
    const fork = forks[at];
    if (fork.cart) {
      g.fillStyle(0x6b7478, 1).fillRect(306, 226, 64, 40).fillStyle(0x4a5256, 1).fillRect(312, 232, 52, 28);
      g.fillStyle(0x2c3234, 1).fillCircle(302, 236, 9).fillCircle(302, 258, 9);
    }
    h.words(parts, 480, 124, fork.note || `Fork ${at + 1} of ${forks.length}`, 16, C.cream, 600);
    fork.ways.forEach((way, i) => {
      const x = X[i], out = f.hint() && way.out;
      h.words(parts, x, 274, way.text, 16, out ? C.dim : C.cream, 262).fitLines(2, 14);
      if (out) {
        g.lineStyle(8, C.red, 0.9).lineBetween(x - 44, 176, x + 44, 252).lineBetween(x + 44, 176, x - 44, 252);
        return;
      }
      parts.add(new Button(h, x - 124, 342, 118, 44, 'Sniff', () => sniff(i), C.care, C.careEdge));
      parts.add(new Button(h, x + 6, 342, 118, 44, 'Go', () => go(i), C.activity, C.activityEdge));
    });
    f.c.bringToTop(sprite);
  };
  f.c.add(sprite);
  f.say(w(P.map.sniff), C.tan);
  draw();
}
