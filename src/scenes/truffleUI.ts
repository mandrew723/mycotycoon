// The screens for truffles, pigs and Bea's three stages (Q-80). The rules are in src/game/truffles.ts and src/game/towns.ts.
import Phaser from 'phaser';
import * as T from '../game/towns';
import * as Sig from '../game/signature';
import { openAuction, openBreakthrough } from './signatureUI';
import * as Tr from '../game/truffles';
import * as Guide from '../game/guide';
import { saveGame } from '../game/save';
import { playChore } from './MiniGameScene';
import { Button } from '../ui/Button';
import { C, hex } from '../ui/theme';
import type { MapScene } from './MapScene';

/** A button that does something, shows what happened, and draws the menu again. */
function after(h: MapScene, close: () => void, reopen: (message: string) => void, run: () => string) {
  return () => {
    const message = run();
    saveGame(h.s);
    h.refreshTruffles();
    h.refreshHud();
    close();
    reopen(message);
  };
}

function money(h: MapScene) {
  return `You have $${h.s.money}.`;
}

// ---------- The home barn ----------

export function openHomeBarn(h: MapScene, message = '') {
  const s = h.s;
  const w = Tr.TRUFFLES.words;
  const b = Tr.TRUFFLES.barn;
  if (!Tr.barnLevel(s)) {
    const { c, close, top } = h.modal(w.plotTitle, money(h), 340);
    h.text(c, 190, top + 96, `${w.plotNote} A pig barn holds ${b.stalls} stalls and a feed bin.`, 17, C.tan, 580);
    h.text(c, 190, top + 190, message, 15, C.amber, 580);
    h.button(c, 200, top + 264, 300, 56, `${w.buildBarn} ($${b.price})`, after(h, close, (m) => openHomeBarn(h, m), () => Tr.buildBarn(s)), C.button, C.buttonEdge)
      .setEnabled(s.money >= b.price);
    h.button(c, 560, top + 264, 200, 56, 'Leave', close);
    return;
  }
  const pigs = Tr.pigs(s);
  const { c, close, top } = h.modal(w.barnTitle, `Feed bin: ${Tr.feedBin(s)} scoop${Tr.feedBin(s) === 1 ? '' : 's'}  ·  ${pigs.length} of ${Tr.stalls(s)} stalls  ·  ${money(h)}`, 520);
  const reopen = (m: string) => openHomeBarn(h, m);
  if (!pigs.length) h.text(c, 190, top + 100, w.noPigs, 17, C.tan, 580);
  pigs.slice(0, 4).forEach((p, i) => {
    const y = top + 86 + i * 70;
    c.add(h.add.rectangle(176, y - 2, 608, 66, 0x000000, 0.18).setOrigin(0));
    h.text(c, 188, y + 2, p.name, 18, C.cream, 150).fitLines(1, 14);
    h.text(c, 188, y + 26, [Tr.restedLine(s, p), pigStatus(h, p)].filter(Boolean).join('\n'), 13, C.tan, 190).fitLines(2, 11);
    h.button(c, 384, y + 8, 76, 46, 'Name', after(h, close, reopen, () => { Tr.nextName(s, p); return ''; }));
    let x = 466;
    if (Tr.canTrain(s, p)) {
      h.button(c, x, y + 8, 150, 46, 'Train', () => {
        close();
        playChore(h, `Training ${p.name}`, [Tr.TRUFFLES.pig.trainStep], () => {
          const said = Tr.train(s, p);
          saveGame(s);
          h.refreshHud();
          openHomeBarn(h, said);
        });
      }, C.activity, C.activityEdge);
      x += 156;
    }
    if (Tr.arrived(s, p) && !Tr.fed(s, p) && p.place === 'barn' && Tr.feedBin(s) > 0) {
      h.button(c, x, y + 8, 76, 46, 'Feed', after(h, close, reopen, () => (Tr.feed(s, p) ? `${p.name} munches happily.` : '')));
      x += 82;
    }
    if (!p.move && Tr.arrived(s, p) && p.place === 'barn' && Tr.trained(p)) {
      const pens = Tr.GROVE_IDS.filter((g) => Tr.hasPen(s, g));
      pens.forEach((g) => {
        h.button(c, x, y + 8, 150, 46, `${g === 'firpasture' ? 'Fir' : 'Orchard'} pen $${Tr.TRUFFLES.trailer.price}`,
          after(h, close, reopen, () => Tr.sendPig(s, p, g)), C.button, C.buttonEdge).setEnabled(s.money >= Tr.TRUFFLES.trailer.price);
        x += 156;
      });
      if (!pens.length) h.text(c, x, y + 14, 'Build a pen at a grove first.', 13, C.amber, 770 - x);
    }
  });
  h.text(c, 190, top + 372, message, 15, C.amber, 580).fitLines(3, 13);
  const bottom = top + 452;
  if (Tr.barnLevel(s) < 2) {
    h.button(c, 190, bottom, 300, 52, `Two more stalls ($${b.level2Price})`, after(h, close, reopen, () => Tr.buildBarn(s)), C.button, C.buttonEdge)
      .setEnabled(s.money >= b.level2Price);
  }
  h.button(c, 620, bottom, 150, 52, 'Leave', close);
}

function pigStatus(h: MapScene, p: Tr_Pig): string {
  const s = h.s;
  if (!Tr.arrived(s, p)) return 'Arrives tomorrow morning.';
  if (p.move) return `Riding to ${Tr.placeName(p.move.to)} tomorrow.`;
  const where = p.place === 'barn' ? '' : `In the pen at ${Tr.placeName(p.place)}. `;
  const train = Tr.trained(p) ? 'Trained' : `Training: ${p.trained} of ${Tr.TRUFFLES.pig.trainDays} days`;
  return `${where}${train}, ${Tr.fed(s, p) ? 'fed' : 'hungry'}.`;
}
type Tr_Pig = ReturnType<typeof Tr.pigs>[number];

// ---------- The pens ----------

export function openPen(h: MapScene, grove: Tr.GroveId, message = '') {
  const s = h.s;
  const w = Tr.TRUFFLES.words;
  const price = Tr.TRUFFLES.pen.price;
  const where = Tr.TRUFFLES.groveNames[grove];
  const reopen = (m: string) => openPen(h, grove, m);
  if (!Tr.hasPen(s, grove)) {
    const { c, close, top } = h.modal(w.penTitle, `${where}  ·  ${money(h)}`, 340);
    h.text(c, 190, top + 96, `${w.penSpot} A pen is built once, and Dell's trailer can then bring a pig here.`, 17, C.tan, 580);
    h.text(c, 190, top + 200, message, 15, C.amber, 580);
    h.button(c, 200, top + 264, 300, 56, `Build the pen ($${price})`, after(h, close, reopen, () => Tr.buildPen(s, grove)), C.button, C.buttonEdge).setEnabled(s.money >= price);
    h.button(c, 560, top + 264, 200, 56, 'Leave', close);
    return;
  }
  const t = Tr.TRUFFLES.trailer;
  const n = Tr.trough(s, grove);
  const { c, close, top } = h.modal(`${w.penTitle}, ${where.replace(/^The /, '')}`, `Trough: ${n} scoop${n === 1 ? '' : 's'}  ·  Feed bin at home: ${Tr.feedBin(s)}  ·  ${money(h)}`, 520);
  const pigs = Tr.pigs(s);
  if (!pigs.length) h.text(c, 190, top + 100, w.noPigs, 17, C.tan, 580);
  pigs.slice(0, 4).forEach((p, i) => {
    const y = top + 86 + i * 70;
    const here = p.place === grove && !p.move;
    c.add(h.add.rectangle(176, y - 2, 608, 66, 0x000000, 0.18).setOrigin(0));
    h.text(c, 188, y + 2, p.name, 18, C.cream, 200).fitLines(1, 14);
    const block = here ? Tr.huntBlock(s, p) : undefined;
    const left = Tr.findsLeft(s, p);
    const rested = Tr.restedLine(s, p);
    const feedShown = here && Tr.arrived(s, p) && !Tr.fed(s, p) && n > 0;
    const ready = `${rested ? '' : 'Ready to hunt: '}${left} find${left === 1 ? '' : 's'} left today.`;
    // With the bonus line above it, the second line drops the pig's name to stay short
    const short = block && rested ? block.replace(`${p.name} is `, '').replace(/^./, (ch) => ch.toUpperCase()) : block;
    h.text(c, 188, y + 26, [rested, here ? short ?? ready : pigStatus(h, p)].filter(Boolean).join('\n'), 13, block ? C.amber : C.tan, feedShown ? 196 : 288).fitLines(3, 11);
    if (here) {
      h.button(c, 484, y + 8, 140, 46, 'Hunt', () => { close(); h.startHunt(p, grove); }, C.activity, C.activityEdge).setEnabled(!block);
      if (feedShown) h.button(c, 392, y + 8, 84, 46, 'Feed', after(h, close, reopen, () => (Tr.feed(s, p) ? `${p.name} munches happily.` : '')));
      h.button(c, 630, y + 8, 144, 46, `Home $${t.price}`, after(h, close, reopen, () => Tr.sendPig(s, p, 'barn'))).setEnabled(s.money >= t.price);
    } else if (!p.move && Tr.arrived(s, p) && p.place !== grove && Tr.trained(p)) {
      h.button(c, 556, y + 8, 218, 46, `Drive here $${t.price}`, after(h, close, reopen, () => Tr.sendPig(s, p, grove)), C.button, C.buttonEdge).setEnabled(s.money >= t.price);
    }
  });
  h.text(c, 190, top + 372, message || `Dell brings up to ${t.trailerScoops} scoops from your bin with each pig.`, 15, message ? C.amber : C.tan, 580).fitLines(3, 13);
  const bottom = top + 452;
  h.button(c, 190, bottom, 300, 52, 'Fill the trough', after(h, close, reopen, () => {
    const moved = Tr.fillTrough(s, grove);
    return moved ? `You carry ${moved} scoop${moved === 1 ? '' : 's'} to the trough.` : 'No feed in your bin, or the trough is full.';
  })).setEnabled(Tr.feedBin(s) > 0 && n < t.trailerScoops);
  h.button(c, 620, bottom, 150, 52, 'Leave', close);
}

// ---------- The Pruitt farm ----------

export function openFarm(h: MapScene, message = '') {
  const s = h.s;
  const w = Tr.TRUFFLES.words;
  const price = Tr.TRUFFLES.pig.price;
  const { c, close, top } = h.modal(w.farmTitle, money(h), 340);
  // Before the truffles, it's just the neighbours' farm
  const words = !s.truffles?.seen ? w.farmNote : !Tr.barnLevel(s) ? w.farmNoBarn : Tr.pigs(s).length >= Tr.stalls(s) ? w.farmNone : Tr.W('farmAsk', { price });
  h.text(c, 190, top + 96, words, 17, C.tan, 580);
  h.text(c, 190, top + 200, message, 15, C.amber, 580);
  if (s.truffles?.seen && Tr.barnLevel(s) && Tr.pigs(s).length < Tr.stalls(s)) {
    h.button(c, 200, top + 264, 300, 56, `Buy a piglet ($${price})`, after(h, close, (m) => openFarm(h, m), () => Tr.buyPiglet(s)), C.button, C.buttonEdge).setEnabled(s.money >= price);
  }
  h.button(c, 560, top + 264, 200, 56, 'Leave', close);
}

// ---------- Bea's desk: her trust, in three stages ----------

/** Which of Bea's stages you're on (1, 2 or 3). */
export function beaStage(h: MapScene): number {
  return !T.lodgeSupplier(h.s) ? 1 : !h.s.towns?.cinderridge?.mineLease ? 2 : 3;
}

function checklist(h: MapScene, c: Phaser.GameObjects.Container, lines: T.CheckLine[], top: number, cols = 2) {
  const half = Math.ceil(lines.length / cols);
  lines.forEach((line, i) => {
    const col = i < half ? 0 : 1;
    h.text(c, 190 + col * 298, top + (i - col * half) * 27, `${line.done ? '✔' : '☐'} ${line.text}`, 15, line.done ? C.cream : C.tan, cols === 1 ? 580 : 286).fitLines(1, 12);
  });
}

export function openLodgeDesk(h: MapScene, message = '') {
  const s = h.s;
  const l = T.RIDGE.lodge;
  const open = T.isOpenAt(l, s.minutes);
  const certified = !!T.hollisbend(s).certified;
  const stage = beaStage(h);
  if (open && stage === 1) {
    Guide.mark(s, 'lodge_asked'); // sets off the "Bea's delivery" card, and keeps the ready mushrooms back in the basket
    if (!T.cinderridge(s).asked) { T.cinderridge(s).asked = true; saveGame(s); }
  }
  const onMenu = Sig.onTheMenu(s);
  const { c, close, top } = h.modal(l.name, onMenu ? "You're on the signature menu." : `Bea's trust: stage ${stage} of 3`, 520);
  // The ladder: the current stage is lit, the ones ahead keep their secrets
  l.stages.forEach((st, i) => {
    const x = 176 + i * 205, n = i + 1, done = n < stage || (onMenu && n === 3), now = n === stage && !done;
    c.add(h.add.rectangle(x, top + 80, 198, 46, now ? 0x8a6a2a : 0x000000, now ? 0.9 : 0.25).setOrigin(0).setStrokeStyle(2, now ? C.gold : C.panelEdge));
    h.text(c, x + 8, top + 85, `${done ? '✔ ' : ''}${n}. ${st.name}`, 14, done || now ? C.cream : C.dim, 182).fitLines(1, 11);
    h.text(c, x + 8, top + 105, done ? 'Done' : now ? 'Now' : '???', 13, now ? C.gold : C.dim, 182);
  });
  if (h.textures.exists('portrait-bea')) c.add(h.add.image(728, top + 178, 'portrait-bea').setDisplaySize(96, 96));
  const reopen = (m: string) => openLodgeDesk(h, m);
  const bottom = top + 520 - 68;
  const ban = T.buyerBanText(s, 'cinderridge');
  const words = !open ? `The chairs are up and the kitchen is dark. Bea is in ${T.hoursOf(l)}.`
    : stage === 1 ? l.gate.ask : stage === 2 ? l.truffle.ask
    : onMenu ? Sig.WORDS.done.replace('{day}', Sig.SIG.weekly.offerWeekday).replace('{oil}', String(Sig.SIG.oil.weeklyMax)) : Sig.WORDS.ask;
  h.text(c, 190, top + 140, words, 15, C.tan, 474).fitLines(4, 12);

  let note = message;
  if (stage === 1) {
    checklist(h, c, T.gateChecklist(s), top + 238);
    note ||= !certified ? l.gate.needCertificate : T.licenceBlock(s) ?? 'Everything goes over the counter at once. Ready mushrooms stay in your basket until then.';
  } else if (stage === 2) {
    checklist(h, c, T.truffleChecklist(s), top + 248);
    note ||= ban ?? 'Only a pig finds grade A truffles. They go over the counter all at once.';
  } else {
    checklist(h, c, Sig.checklist(s), top + 238, 1);
    const order = Sig.menuOrder(s);
    note ||= ban ?? (!onMenu ? (Sig.oilCount(s) < Sig.SIG.ask.oil ? Sig.WORDS.askNote : Sig.WORDS.askReady)
      : order ? `Due ${Sig.SIG.weekly.dueWeekday} (day ${order.dueDay}), pays about $${Sig.orderPayNow(s)} when it's all in. Weeks in a row: ${Sig.menuStreak(s)}.`
      : Sig.WORDS.firstLater.replace('{day}', Sig.SIG.weekly.offerWeekday));
  }
  h.text(c, 190, top + 348, note, 15, message ? C.amber : C.tan, 580).fitLines(3, 12);

  // Extra buttons: the licence, and a white truffle whenever you have one
  const extra: { label: string; on: boolean; run: () => void }[] = [];
  if (stage === 1 && !T.licensed(s) && certified && !T.licenceBlock(s)) {
    const price = T.licencePrice(s);
    extra.push({ label: price ? `Book licence ($${price})` : 'Book licence (free)', on: open && s.money >= price, run: after(h, close, reopen, () => T.bookLicence(s)) });
  }
  if (T.whiteGrams(s) && !onMenu) extra.push({ label: `Sell white truffle $${T.whiteValue(s)}`, on: open, run: after(h, close, reopen, () => T.sellWhite(s)) });
  if (T.whiteGrams(s) && onMenu) {
    const why = Sig.auctionBlock(s);
    const later = why === Sig.WORDS.auctionDone ? 'Auction again tomorrow' : why && open && !ban ? why : 'White truffle auction';
    extra.push({ label: later, on: !why, run: () => { close(); openAuction(h, reopen); } });
  }
  if (stage > 1 && Sig.oilSpare(s)) extra.push({ label: `Sell ${Sig.oilSpare(s)} oil $${Sig.oilSpareValue(s)}`, on: open && !ban, run: after(h, close, reopen, () => Sig.sellOil(s)) });
  extra.forEach((b, i) => h.button(c, 190 + i * 296, top + 398, 284, 46, b.label, b.run, C.button, C.buttonEdge).setEnabled(b.on));

  let main: Button | undefined;
  if (stage === 1) {
    main = h.button(c, 190, bottom, 300, 52, `Hand over ${l.gate.kinds} x 1 kg`, () => {
      const r = T.deliverGate(s);
      saveGame(s);
      h.refreshHud();
      close();
      if (T.lodgeSupplier(s)) openLodgeThanks(h, r); else reopen(r);
    }, C.activity, C.activityEdge);
    main.setEnabled(open && certified && T.licensed(s) && T.gateReadyKinds(s).length >= l.gate.kinds && T.gateHasWild(s));
  } else {
    if (stage === 3 && !onMenu) {
      main = h.button(c, 190, bottom, 300, 52, 'Hand over the menu', () => {
        const r = Sig.deliverSignature(s);
        saveGame(s);
        h.refreshHud();
        close();
        if (r.ok) openLodgeThanks(h, r.message, { label: 'Go and look', run: () => openBreakthrough(h) }); else reopen(r.message);
      }, C.activity, C.activityEdge);
      main.setEnabled(open && !ban && Sig.ready(s));
    } else if (stage === 3) {
      main = h.button(c, 190, bottom, 300, 52, Sig.menuOrder(s) ? 'Deliver the order' : 'No order yet', after(h, close, reopen, () => Sig.deliverOrder(s)), C.activity, C.activityEdge);
      main.setEnabled(open && !ban && !!Sig.menuOrder(s) && Sig.ready(s));
    }
    if (stage === 2) {
      main = h.button(c, 190, bottom, 300, 52, `Hand over ${l.truffle.grams} g`, () => {
        const done = !T.truffleReady(s);
        const r = T.deliverTruffles(s);
        saveGame(s);
        h.refreshHud();
        close();
        if (!done && s.towns?.cinderridge?.mineLease) openLodgeThanks(h, r); else reopen(r);
      }, C.activity, C.activityEdge);
      main.setEnabled(open && !ban && T.truffleReady(s));
    }
    h.button(c, 500, bottom, 150, 52, 'Sell here', () => { close(); h.openMarket('cinderridge'); });
  }
  h.button(c, 660, bottom, 114, 52, 'Leave', close);
}

/** Bea's thank-you after a delivery, then on to the lodge market. */
function openLodgeThanks(h: MapScene, text: string, next?: { label: string; run: () => void }) {
  const l = T.RIDGE.lodge;
  const { c, close, top } = h.modal(l.name, 'Bea is pleased.', 360);
  h.text(c, 190, top + 92, text, 16, C.tan, 470).fitLines(8, 13);
  if (h.textures.exists('portrait-bea')) c.add(h.add.image(722, top + 175, 'portrait-bea').setDisplaySize(96, 96));
  h.button(c, 350, top + 360 - 72, 260, 52, next?.label ?? 'To the lodge market', () => { close(); if (next) next.run(); else h.openMarket('cinderridge'); });
}

// ---------- The dig ----------

/** The pig is rooting: tap Dig before the bar runs out. 'done' gets the share of the timer left (0 = too slow). */
export function openDig(h: MapScene, pigName: string, done: (left: number) => void) {
  const w = Tr.TRUFFLES.words;
  const { c, close, top } = h.modal(Tr.W('root', { name: pigName }), 'Quick, before she eats it!', 300);
  const total = Tr.TRUFFLES.hunt.digSeconds * 1000;
  // Her rooting picture (art #99): the popup covers the spot on the map where she does it
  c.add(h.add.image(262, top + 42, 'map-pig', 8).setScale(3));
  c.add(h.add.rectangle(230, top + 92, 500, 22, C.track, 1).setOrigin(0));
  const bar = h.add.rectangle(230, top + 92, 500, 22, C.gold, 1).setOrigin(0);
  c.add(bar);
  let over = false;
  const finish = (left: number) => {
    if (over) return;
    over = true;
    tween.remove();
    h.input.keyboard?.off('keydown-SPACE', key);
    close();
    done(left);
  };
  const tween = h.tweens.add({ targets: bar, scaleX: 0, duration: total, onComplete: () => finish(0) });
  const key = () => finish(bar.scaleX);
  h.input.keyboard?.on('keydown-SPACE', key);
  const b = h.button(c, 280, top + 142, 400, 120, w.dig, () => finish(bar.scaleX), C.button, C.buttonEdge);
  void b;
  void hex;
}
