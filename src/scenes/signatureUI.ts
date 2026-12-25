// Bea's signature menu on screen (stage 3): the break-through at the back of the mine, and the white truffle auction.
// The rules are in src/game/signature.ts and the words in src/data/signature.json. Bea's desk itself is in truffleUI.ts.
import * as Sig from '../game/signature';
import { saveGame } from '../game/save';
import { C, SANS, SERIF, hex } from '../ui/theme';
import type { MapScene } from './MapScene';

const W = Sig.WORDS;

/** The last wall gives way: a short scene, tinted blue-green with drifting motes. The clock is paused while it shows. */
export function openBreakthrough(h: MapScene) {
  const { c, close } = h.modal('', '', 540);
  c.add(h.add.rectangle(0, 0, 960, 540, 0x0b2a30, 1).setOrigin(0).setInteractive());
  // The opening at the back of the mine, glowing
  [[300, 0.07], [220, 0.09], [150, 0.12], [90, 0.16]].forEach(([r, a]) => c.add(h.add.ellipse(480, 270, r * 2, r * 1.6, 0x4fd6c4, a)));
  for (let i = 0; i < 46; i++) {
    const x = Phaser.Math.Between(20, 940), y = Phaser.Math.Between(20, 520);
    const mote = h.add.rectangle(x, y, i % 3 ? 4 : 6, i % 3 ? 4 : 6, i % 5 ? 0xbdf5e8 : 0xfff3c4, Phaser.Math.FloatBetween(0.3, 0.9));
    c.add(mote);
    const t = h.tweens.add({ targets: mote, y: y - Phaser.Math.Between(30, 90), x: x + Phaser.Math.Between(-30, 30), alpha: 0.1, duration: Phaser.Math.Between(2200, 4200), yoyo: true, repeat: -1 });
    mote.once('destroy', () => t.remove());
  }
  const line = (text: string, y: number, size: number, color: number, font: string, delay: number) => {
    const t = h.add.text(480, y, text, { fontFamily: font, fontSize: `${size}px`, color: hex(color), align: 'center', wordWrap: { width: 720 } }).setOrigin(0.5).setAlpha(0);
    c.add(t);
    const tw = h.tweens.add({ targets: t, alpha: 1, duration: 700, delay });
    t.once('destroy', () => tw.remove());
  };
  line(W.breakTitle, 104, 34, C.cream, SERIF, 0);
  W.breakLines.forEach((text, i) => line(text, 200 + i * 66, 22, C.cream, SANS, 700 + i * 1300));
  h.button(c, 340, 430, 280, 60, W.breakButton, close, C.activity, C.activityEdge);
}

/** Three bids come in one after another, and the highest takes the white truffle. */
export function openAuction(h: MapScene, back: (message: string) => void) {
  const res = Sig.holdAuction(h.s);
  if (!res.bids) return back(res.message);
  saveGame(h.s);
  h.refreshHud();
  const { c, close, top } = h.modal(W.auctionTitle, W.auctionIntro, 400);
  const fade = (o: Phaser.GameObjects.Text, delay: number) => {
    const tw = h.tweens.add({ targets: o.setAlpha(0), alpha: 1, duration: 300, delay });
    o.once('destroy', () => tw.remove());
  };
  res.bids.forEach((bid, i) => {
    const top_ = i === res.bids!.length - 1;
    const t = h.text(c, 240, top + 100 + i * 48, `${W.auctionBids[i % W.auctionBids.length]}: $${bid.toLocaleString('en-US')}`, top_ ? 24 : 19, top_ ? C.gold : C.tan, 480);
    fade(t, 500 + i * 1100);
  });
  fade(h.text(c, 190, top + 260, res.message, 17, C.cream, 580), 500 + res.bids.length * 1100);
  h.button(c, 350, top + 400 - 76, 260, 56, 'Done', () => { close(); back(res.message); });
}
