// The Feedback button and its form. They are ordinary web page parts laid over the game, not drawn by it,
// so they still work if the game itself freezes, and phones bring up their own keyboard.
import type Phaser from 'phaser';
import data from '../data/feedback.json';
import { freshPicture, note, snapshot, startRecorder, watchErrors, type Snapshot } from './recorder';
import { canSend, pack, saveFile, send, type Kind } from './report';
import { TEST_MODE } from '../game/testMode';
import './feedback.css';

let game: Phaser.Game | undefined;
let opening = false;
let form: HTMLElement | undefined;
const NAME_KEY = 'mycotycoon-feedback-name';
// What was being written, kept if the form is closed by accident
const draft: { kind: Kind; words: string } = { kind: 'bug', words: '' };

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', words = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = words;
  return e;
};
/** Full screen only shows what is inside the full-screen part of the page. */
const host = () => document.fullscreenElement ?? document.body;

const beetle = el('button', 'fb-beetle');
beetle.type = 'button';
beetle.title = data.tab;
beetle.setAttribute('aria-label', data.tab);
const beetleArt = el('img');
beetleArt.src = 'assets/pixel/ui-beetle.png';
beetleArt.alt = '';
beetleArt.draggable = false;
beetle.append(beetleArt);
beetle.addEventListener('click', openFeedback);
// A tap on the beetle is not a tap on the game under it
for (const ev of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'touchcancel']) beetle.addEventListener(ev, (e) => e.stopPropagation());

/** How far down the open menu's frame starts, or undefined with no menu open. */
function menuTop(g: Phaser.Game): number | undefined {
  const frame = (list: Phaser.GameObjects.GameObject[]) => (list.find((o) => o.type === 'NineSlice') as Phaser.GameObjects.NineSlice | undefined)?.y ?? 0;
  if (g.scene.isActive('Ledger')) return 0; // an open book fills the screen
  for (const key of ['Popup', 'MiniGame', 'Cards']) if (g.scene.isActive(key)) return frame(g.scene.getScene(key).children.list);
  for (const sc of g.scene.getScenes(true)) {
    const menu = (sc as unknown as { overlay?: Phaser.GameObjects.Container }).overlay;
    if (menu?.list) return frame(menu.list);
  }
  return undefined;
}

/**
 * Where the beetle goes, in the game's own 960x540 measurements: in the top bar, just left of the weather (Andrew, 24 Dec).
 * It stays on top of menus, so what's on them can be reported too. A tall menu has its title or tabs in that spot,
 * so there it moves right, to a gap they all have. tools/check-layout.cjs checks that it covers nothing.
 */
function beetleSpot(g: Phaser.Game): [number, number] {
  if (g.scene.isActive('Title')) return TEST_MODE ? [48, 46] : [932, 32]; // no top bar there
  if (g.scene.isActive('Yard')) return [932, 32]; // the corner of its panel
  if ((menuTop(g) ?? 540) < 30) return [708, 28];
  return [(g.registry.get('beetleX') as number | undefined) ?? 540, 28];
}

let spot: [number, number] = [540, 28];
function placeBeetle() {
  if (!game) return;
  if (beetle.parentElement !== host()) host().append(beetle);
  const r = game.canvas.getBoundingClientRect();
  const k = r.width / game.scale.width;
  const size = 32 * k, padX = 5, padY = 8; // the tap area is a little bigger than the picture
  beetleArt.style.width = beetleArt.style.height = `${size}px`;
  beetle.style.padding = `${padY}px ${padX}px`;
  beetle.style.left = `${r.left + spot[0] * k - size / 2 - padX}px`;
  beetle.style.top = `${r.top + spot[1] * k - size / 2 - padY}px`;
}

/** Before the game loads: start listening for errors. */
export function prepareFeedback() {
  watchErrors(() => {
    // Glows red: the game may have frozen, but the beetle is part of the page, so it still works
    beetle.classList.add('fb-crashed');
    beetle.title = data.crashed;
  });
}

export function startFeedback(g: Phaser.Game) {
  game = g;
  startRecorder(g);
  g.events.on('postrender', () => {
    const next = beetleSpot(g);
    if (next[0] === spot[0] && next[1] === spot[1]) return;
    spot = next;
    placeBeetle();
  });
  g.scale.on('resize', placeBeetle);
  window.addEventListener('resize', () => setTimeout(placeBeetle, 100));
  document.addEventListener('fullscreenchange', () => {
    if (form) host().append(form);
    setTimeout(placeBeetle, 100);
  });
  placeBeetle();
}

/**
 * Shows the player exactly what will be sent: a bug plays its last half minute over and over,
 * and everything else shows the one picture of the screen they were on.
 */
function clipPlayer(snap: Snapshot) {
  const box = el('div', 'fb-clip');
  const urls = snap.frames.map((f) => URL.createObjectURL(f.blob));
  const words = el('div', 'fb-small', data.noClip);
  if (!urls.length) {
    box.append(words);
    return { box, show: (_bug: boolean) => undefined, stop: () => undefined };
  }
  const img = el('img');
  img.alt = '';
  box.append(img, words);
  const seconds = Math.min(data.recording.seconds, Math.max(1, Math.round((snap.end - snap.frames[0].at) / 1000)));
  let i = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  const show = (bug: boolean) => {
    clearInterval(timer);
    words.textContent = bug ? data.clip.replace('{seconds}', String(seconds)) : data.still;
    img.src = urls[urls.length - 1];
    if (bug) timer = setInterval(() => { img.src = urls[i]; i = (i + 1) % urls.length; }, 150);
  };
  return { box, show, stop: () => { clearInterval(timer); urls.forEach((u) => URL.revokeObjectURL(u)); } };
}

export async function openFeedback() {
  if (form || opening || !game) return;
  const g = game;
  opening = true;
  await freshPicture(); // the screen as it is now, menu and all
  opening = false;
  const snap = snapshot();
  note('Feedback form opened (game paused)'); // after the snapshot, so it only shows in a later report
  const wasPaused = g.isPaused;
  g.pause(); // the clock waits while you write

  const shade = (form = el('div', 'fb-shade'));
  const panel = el('form', 'fb-panel');
  const kinds = el('div', 'fb-kinds');
  const words = el('textarea');
  const name = el('input');
  const privacy = el('div', 'fb-small');
  const status = el('div', 'fb-status');
  const clip = clipPlayer(snap);
  const sendBtn = el('button', 'fb-btn', canSend() ? data.send : data.save);
  const saveBtn = el('button', 'fb-btn fb-plain', data.save);
  const closeBtn = el('button', 'fb-btn fb-plain', data.close);
  const doneBtn = el('button', 'fb-btn fb-done-typing', data.doneTyping);
  saveBtn.type = closeBtn.type = doneBtn.type = 'button';
  saveBtn.hidden = true; // offered only when sending fails
  status.setAttribute('role', 'status');
  words.maxLength = data.maxWords;
  words.value = draft.words;
  name.placeholder = data.name;
  name.setAttribute('aria-label', data.name);
  name.maxLength = 60;
  try { name.value = localStorage.getItem(NAME_KEY) ?? ''; } catch { /* storage blocked */ }

  const kindBtns = data.kinds.map((k) => {
    const b = el('button', 'fb-kind', k.label);
    b.type = 'button';
    b.addEventListener('click', () => { draft.kind = k.id as Kind; showKind(); });
    kinds.append(b);
    return b;
  });
  const showKind = () => {
    data.kinds.forEach((k, i) => {
      const on = k.id === draft.kind;
      kindBtns[i].classList.toggle('fb-on', on);
      kindBtns[i].setAttribute('aria-pressed', String(on));
      if (on) { words.placeholder = k.ask; words.setAttribute('aria-label', k.ask); }
    });
    clip.show(draft.kind === 'bug');
    privacy.textContent = (canSend() ? data.privacy : data.filePrivacy)[draft.kind === 'bug' ? 'bug' : 'other'];
  };
  showKind();

  // While the phone's keyboard is up, the form uses only the part of the screen that's left
  const view = window.visualViewport;
  const fit = () => {
    if (!view) return;
    shade.style.height = `${view.height}px`;
    shade.style.top = `${view.offsetTop}px`;
    // A phone held sideways has only a sliver left above the keyboard: give all of it to the box being typed in
    const typing = document.activeElement === words || document.activeElement === name;
    shade.classList.toggle('fb-typing', typing && view.height < 300 && matchMedia('(pointer: coarse)').matches);
  };
  const typed = () => {
    // iPhones leave the page nudged up after the keyboard closes
    if (document.activeElement !== words && document.activeElement !== name) window.scrollTo(0, 0);
    fit();
  };
  words.addEventListener('focus', typed);
  words.addEventListener('blur', () => setTimeout(typed));
  name.addEventListener('focus', typed);
  name.addEventListener('blur', () => setTimeout(typed));
  doneBtn.addEventListener('click', () => (document.activeElement as HTMLElement | null)?.blur());
  view?.addEventListener('resize', fit);
  view?.addEventListener('scroll', fit);
  fit();

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
  };
  const close = () => {
    if (form !== shade) return;
    note('Feedback form closed');
    draft.words = words.value;
    clip.stop();
    view?.removeEventListener('resize', fit);
    view?.removeEventListener('scroll', fit);
    window.removeEventListener('keydown', onKey, true);
    shade.remove();
    form = undefined;
    // Keys held when the form opened were let go while the game wasn't listening
    for (const sc of g.scene.getScenes(true)) sc.input.keyboard?.resetKeys();
    if (!wasPaused) g.resume();
  };
  const finish = (message: string) => {
    words.value = '';
    try { localStorage.setItem(NAME_KEY, name.value.trim()); } catch { /* storage blocked */ }
    panel.replaceChildren(el('h2', '', message), closeBtn);
    panel.classList.add('fb-done');
    closeBtn.focus();
  };

  let working = false;
  const go = async (asFile: boolean) => {
    if (working) return;
    if (!words.value.trim()) {
      status.textContent = data.needWords;
      words.focus();
      return;
    }
    working = true;
    sendBtn.disabled = saveBtn.disabled = true;
    status.textContent = asFile ? '' : data.sending;
    try {
      const p = await pack(draft.kind, words.value.trim(), name.value.trim(), snap);
      if (asFile) {
        const file = await saveFile(p);
        if (file) finish(data.saved.replace('{file}', file));
      } else {
        const result = await send(p);
        if (result === 'sent') finish(data.sent);
        else {
          status.textContent = result === 'busy' ? data.busy : data.failed;
          saveBtn.hidden = false;
        }
      }
    } catch {
      status.textContent = data.failed;
      saveBtn.hidden = false;
    }
    working = false;
    sendBtn.disabled = saveBtn.disabled = false;
  };
  panel.addEventListener('submit', (e) => { e.preventDefault(); void go(!canSend()); });
  saveBtn.addEventListener('click', () => void go(true));
  closeBtn.addEventListener('click', close);

  // The game listens to the whole page for keys and taps: keep what happens in the form to the form
  for (const ev of ['keydown', 'keyup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'touchcancel', 'wheel']) shade.addEventListener(ev, (e) => e.stopPropagation());
  // On the whole page, because pressing Send can leave nothing in the form selected
  window.addEventListener('keydown', onKey, true);

  const write = el('div', 'fb-write');
  write.append(words, name);
  const middle = el('div', 'fb-middle');
  middle.append(write, doneBtn, clip.box);
  const buttons = el('div', 'fb-buttons');
  buttons.append(closeBtn, saveBtn, sendBtn);
  panel.append(el('h2', '', data.title), kinds, middle, privacy, status, buttons);
  shade.append(panel);
  host().append(shade);
  // On a phone the keyboard would cover half the form straight away, so let them choose first
  if (!matchMedia('(pointer: coarse)').matches) words.focus();
}
