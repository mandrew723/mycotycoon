// The screens for Saltmere's comeback: Tess's harbour plan and Pink Night on the terrace.
// The rules are in src/game/harbour.ts and the words in src/data/harbour.json.
import Phaser from 'phaser';
import * as H from '../game/harbour';
import * as F from '../game/forage';
import * as Guide from '../game/guide';
import { saveGame } from '../game/save';
import { artFor } from '../game/catalog';
import { C } from '../ui/theme';
import type { MapScene } from './MapScene';

const N = H.HARBOUR.night;
const LIKING = {
  love: { label: 'Loved it', color: C.gold }, like: { label: 'Liked it', color: C.cream },
  meh: { label: 'Not for them', color: C.dim }, empty: { label: 'No plate', color: C.dim },
};

/** The board by the harbour: every job, what the next one does, and what it still needs. */
export function openHarbour(h: MapScene, message = '') {
  const s = h.s, b = H.board(s);
  Guide.mark(s, 'read_harbour');
  saveGame(s);
  const { c, close, top } = h.modal(H.HARBOUR.title, H.HARBOUR.hello, 520);
  b.rows.forEach((r, i) => {
    h.text(c, 190, top + 84 + i * 34, `${r.done ? '✔' : r.now ? '▸' : '☐'} ${r.text}`, 17, r.done ? C.dim : r.now ? C.gold : C.tan, 580).fitLines(1, 14);
  });
  c.add(h.add.rectangle(190, top + 226, 580, 1, 0xffffff, 0.2).setOrigin(0));
  h.text(c, 190, top + 238, b.about, 17, C.cream, 580).fitLines(3, 14);
  h.text(c, 190, top + 316, message || b.status, 16, message ? C.amber : C.tan, 580).fitLines(3, 13);
  h.text(c, 190, top + 402, b.visitors, 15, C.dim, 580);
  const act = (run: () => string) => () => {
    const said = run();
    saveGame(s);
    h.refreshHud();
    close();
    openHarbour(h, said);
  };
  const y = top + 520 - 76;
  if (b.pay) h.button(c, 176, y, 180, 56, b.pay.label, act(() => H.payJob(s)), C.button, C.buttonEdge).setEnabled(b.pay.ok);
  if (b.give) h.button(c, b.pay ? 370 : 176, y, b.pay ? 230 : 330, 56, b.give.label, act(() => H.givePinks(s)), C.activity, C.activityEdge).setEnabled(b.give.ok);
  if (b.pay || b.give) h.button(c, 614, y, 170, 56, H.W('leave'), close);
  else h.button(c, 350, y, 260, 56, H.W('leave'), close);
}

/** The terrace: who has booked and what they're hoping for. On the night, pick a mushroom for each table. */
export function openTerrace(h: MapScene, plates: (string | undefined)[] = []) {
  const s = h.s, b = H.bookings(s);
  if (!b) return;
  Guide.mark(s, 'read_wishes');
  saveGame(s);
  const tonight = H.dinnerTime(s) && !H.servedToday(s);
  const { c, close, top } = h.modal(N.title, H.terraceLine(s), 530);
  const step = b.guests.length > 5 ? 60 : 70;
  b.guests.forEach((g, i) => {
    const y = top + 84 + i * step, dish = plates[i];
    c.add(h.add.rectangle(170, y, 620, step - 6, 0x000000, 0.18).setOrigin(0));
    const wide = tonight ? 390 : 596;
    h.text(c, 182, y + (step > 60 ? 5 : 1), g.who, 15, C.gold, wide).fitLines(1, 13);
    h.text(c, 182, y + (step > 60 ? 24 : 18), `"${g.says}"`, step > 60 ? 15 : 14, C.cream, wide).fitLines(2, 12);
    if (!tonight) return;
    if (dish) c.add(h.add.image(606, y + (step - 6) / 2, artFor(dish)!).setScale(1));
    h.button(c, 634, y + 5, 148, step - 16, dish ? F.speciesName(dish) : N.choose, () => {
      close();
      pickDish(h, plates, i);
    }, dish ? C.plain : C.activity, dish ? C.plainEdge : C.activityEdge);
  });
  const y = top + 530 - 70;
  if (!tonight) { h.button(c, 350, y, 260, 54, N.leave, close); return; }
  h.button(c, 200, y, 330, 54, N.serve, () => {
    const res = H.serve(s, b.guests.map((_, i) => plates[i]));
    close();
    if (!res) return openTerrace(h);
    saveGame(s);
    h.refreshHud();
    showServed(h, res);
  }, C.button, C.buttonEdge).setEnabled(b.guests.some((_, i) => plates[i]));
  h.button(c, 560, y, 200, 54, N.leave, close);
}

/** Pick one table's mushroom from the basket, with a note on how each one tastes. */
export function pickDish(h: MapScene, plates: (string | undefined)[], table: number, page = 0) {
  const s = h.s, guest = H.bookings(s)!.guests[table];
  const can = H.dishes(s);
  const { c, close, top } = h.modal(guest.who, `"${guest.says}"`, 530);
  const choose = (id?: string) => {
    const next = [...plates];
    // Each mushroom goes to one table: picking it here takes it off the other one
    for (let i = 0; i < next.length; i++) if (id && next[i] === id) next[i] = undefined;
    next[table] = id;
    close();
    openTerrace(h, next);
  };
  if (!can.length) h.text(c, 190, top + 110, N.pickNone.replace('{grams}', String(N.grams)), 17, C.tan, 580);
  const PER = 10, pages = Math.max(1, Math.ceil(can.length / PER));
  can.slice(page * PER, page * PER + PER).forEach((id, k) => {
    const x = 170 + (k % 2) * 314, y = top + 98 + Math.floor(k / 2) * 70;
    const at = plates.indexOf(id);
    const card = h.add.rectangle(x, y, 306, 64, 0x000000, at === table ? 0.4 : 0.2).setOrigin(0).setInteractive({ useHandCursor: true });
    card.setStrokeStyle(2, at === table ? C.gold : 0xffffff, at === table ? 1 : 0.12);
    card.on('pointerup', () => choose(id));
    c.add([card, h.add.image(x + 32, y + 32, artFor(id)!).setScale(1)]);
    h.text(c, x + 64, y + 8, F.speciesName(id), 17, C.cream, 234).fitLines(1, 13);
    h.text(c, x + 64, y + 32, at >= 0 && at !== table ? `${H.tasteNote(id)} (table ${at + 1})` : H.tasteNote(id), 15, C.tan, 234).fitLines(1, 12);
  });
  const y = top + 530 - 70;
  if (pages > 1) h.button(c, 176, y, 170, 54, `More (${page + 1} of ${pages})`, () => { close(); pickDish(h, plates, table, (page + 1) % pages); });
  h.button(c, 366, y, 200, 54, N.none, () => choose(undefined)).setEnabled(!!plates[table]);
  h.button(c, 586, y, 198, 54, N.back, () => { close(); openTerrace(h, plates); });
}

/** How dinner went, table by table. */
export function showServed(h: MapScene, res: H.Served) {
  const { c, close, top } = h.modal(N.resultTitle, '', 530);
  const step = res.rows.length > 5 ? 58 : 66;
  res.rows.forEach((r, i) => {
    const y = top + 58 + i * step, look = LIKING[r.liking];
    const row = h.add.container(0, 0).setAlpha(0);
    row.add(h.add.rectangle(170, y, 620, step - 6, 0x000000, 0.18).setOrigin(0));
    if (r.dish) row.add(h.add.image(202, y + (step - 6) / 2, artFor(r.dish)!).setScale(1));
    h.text(row, 236, y + 5, r.guest.who, 15, C.tan, 380).fitLines(1, 13);
    h.text(row, 236, y + 25, r.line, 16, C.cream, 390).fitLines(1, 12);
    h.text(row, 640, y + 5, look.label, 16, look.color, 140).fitLines(1, 13);
    h.text(row, 640, y + 25, r.pay ? `+$${r.pay}` : '', 16, look.color, 140);
    c.add(row);
    const tw = h.tweens.add({ targets: row, alpha: 1, duration: 260, delay: 250 + i * 420 });
    row.once('destroy', () => tw.remove());
  });
  h.text(c, 190, top + 402, res.summary, 17, C.amber, 580).fitLines(2, 14);
  h.button(c, 350, top + 530 - 70, 260, 54, 'Good night', () => {
    close();
    if (res.bedtime) h.goToBed('Midnight. You walk home full of soup and fall into bed.');
  });
}
