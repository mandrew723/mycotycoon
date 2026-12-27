// "What's new" on the title screen: a button, and a paged panel of short notes (words in src/data/releaseNotes.json).
import Phaser from 'phaser';
import notes from '../data/releaseNotes.json';
import { Button } from './Button';
import { C, SANS, SERIF, hex } from './theme';
import { framePanel } from './pixel';
import { SLOT_COUNT, loadSlot } from '../game/save';

const SEEN_KEY = 'mycotycoon-notes-seen';
/** Changes whenever a line or a date is added, which brings the "New!" marker back. */
const stamp = `${notes.entries[0].date}:${notes.entries.reduce((n, e) => n + e.lines.length, 0)}`;

const PANEL = { x: 150, y: 24, w: 660, h: 492 };
const TEXT_X = PANEL.x + 40, TEXT_W = PANEL.w - 80;
const TOP = PANEL.y + 70, BOTTOM = PANEL.y + PANEL.h - 104;

/** True when there are notes this player hasn't opened. A first-time player has nothing to catch up on. */
function unread(): boolean {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    if (seen === null && !Array.from({ length: SLOT_COUNT }, (_, i) => loadSlot(i + 1)).some(Boolean)) {
      localStorage.setItem(SEEN_KEY, stamp);
      return false;
    }
    return seen !== stamp;
  } catch {
    return false; // private browsing can block storage
  }
}

function markRead() {
  try {
    localStorage.setItem(SEEN_KEY, stamp);
  } catch { /* private browsing */ }
}

/** The button that opens the notes, with its "New!" marker beside it. */
export function newsButton(scene: Phaser.Scene, x: number, y: number, open: () => void) {
  let marker: Phaser.GameObjects.Text | undefined;
  new Button(scene, x - 100, y, 200, 50, notes.button, () => {
    markRead();
    marker?.destroy();
    open();
  });
  if (unread()) {
    marker = scene.add
      .text(x + 112, y + 25, notes.marker, {
        fontFamily: SERIF, fontSize: '20px', color: '#5a3520', backgroundColor: '#f4ba4a', padding: { x: 8, y: 4 },
      })
      .setOrigin(0, 0.5);
  }
}

/** The notes panel. It covers the screen until closed; `closed` runs when it goes away. */
export function newsPanel(scene: Phaser.Scene, closed: () => void): Phaser.GameObjects.Container {
  const panel = scene.add.container(0, 0).setDepth(100);
  const shade = scene.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
  const frame = framePanel(scene, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  const title = scene.add.text(480, PANEL.y + 20, notes.title, { fontFamily: SERIF, fontSize: '28px', color: hex(C.cream) }).setOrigin(0.5, 0);
  panel.add([shade, frame, title]);

  // Lay the notes out into pages, so long lists never need scrolling on a phone. A date repeats on each page it spans.
  const pages: Phaser.GameObjects.Text[][] = [[]];
  let y = TOP;
  const write = (words: string, x: number, width: number, style: Phaser.Types.GameObjects.Text.TextStyle) =>
    scene.add.text(x, y, words, { fontFamily: SANS, wordWrap: { width }, lineSpacing: 3, ...style });
  for (const entry of notes.entries) {
    let dated = false;
    for (const line of entry.lines) {
      const text = write(line, TEXT_X + 18, TEXT_W - 18, { fontSize: '19px', color: hex(C.cream) });
      const need = () => (dated ? 0 : 34) + text.height;
      if (y + need() > BOTTOM && pages[pages.length - 1].length) {
        pages.push([]);
        y = TOP;
        dated = false;
      }
      const page = pages[pages.length - 1];
      if (!dated) {
        const date = write(entry.date, TEXT_X, TEXT_W, { fontFamily: SERIF, fontSize: '22px', color: hex(C.gold) });
        page.push(date);
        y += 34;
        dated = true;
      }
      text.setY(y);
      const dot = write('•', TEXT_X, 18, { fontSize: '19px', color: hex(C.tan) });
      page.push(dot, text);
      y += text.height + 9;
    }
    y += 10;
  }
  pages.forEach((p) => panel.add(p));

  const buttonY = PANEL.y + PANEL.h - 70;
  const close = () => {
    scene.input.keyboard?.off('keydown-ESC', close);
    panel.destroy();
    closed();
  };
  panel.add(new Button(scene, 390, buttonY, 180, 50, notes.close, close));
  scene.input.keyboard?.on('keydown-ESC', close);
  scene.events.once('shutdown', () => scene.input.keyboard?.off('keydown-ESC', close));

  if (pages.length > 1) {
    let at = 0;
    const count = scene.add.text(480, buttonY - 20, '', { fontFamily: SANS, fontSize: '15px', color: hex(C.tan) }).setOrigin(0.5);
    const back = new Button(scene, PANEL.x + 30, buttonY, 64, 50, '◀', () => show(at - 1));
    const on = new Button(scene, PANEL.x + PANEL.w - 94, buttonY, 64, 50, '▶', () => show(at + 1));
    panel.add([count, back, on]);
    const show = (i: number) => {
      at = i;
      pages.forEach((p, n) => p.forEach((t) => t.setVisible(n === at)));
      back.setEnabled(at > 0);
      on.setEnabled(at < pages.length - 1);
      count.setText(notes.page.replace('{page}', String(at + 1)).replace('{pages}', String(pages.length)));
    };
    show(0);
  }
  return panel;
}
