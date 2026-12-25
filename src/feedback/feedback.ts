// The Feedback button and its form. They are ordinary web page parts laid over the game, not drawn by it,
// so they still work if the game itself freezes, and phones bring up their own keyboard.
import type Phaser from 'phaser';
import data from '../data/feedback.json';
import { note, snapshot, startRecorder, watchErrors, type Snapshot } from './recorder';
import { canSend, pack, saveFile, send, type Kind } from './report';
import './feedback.css';

let game: Phaser.Game | undefined;
let crashed = false;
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
beetle.title = data.crashed;
beetle.setAttribute('aria-label', data.crashed);
const beetleArt = el('img');
beetleArt.src = 'assets/pixel/ui-beetle.png';
beetleArt.alt = '';
beetleArt.draggable = false;
beetle.append(beetleArt);
beetle.addEventListener('click', openFeedback);
// A tap on the beetle is not a tap on the game under it
for (const ev of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'touchcancel']) beetle.addEventListener(ev, (e) => e.stopPropagation());

/**
 * The everyday beetle is drawn by the game, in the top bar (src/ui/beetle.ts). This one only appears after an error:
 * the game may have frozen, but this is part of the page, so it still opens the form. It sits at the right side.
 */
function placeBeetle() {
  if (!game || !crashed) return;
  if (beetle.parentElement !== host()) host().append(beetle);
  const r = game.canvas.getBoundingClientRect();
  const strip = innerWidth - r.right;
  const size = Math.max(24, Math.min(32, Math.round((r.height * 32) / 540)));
  beetleArt.style.width = beetleArt.style.height = `${size}px`;
  const beside = strip >= size + 4;
  const pad = beside ? Math.min(10, (strip - size) / 2) : 0; // beside the game there's room for a bigger tap area
  beetle.style.padding = `${pad}px`;
  beetle.style.left = `${beside ? r.right : r.right - size - 1}px`;
  beetle.style.top = `${r.top + r.height * data.beetleHeight - size / 2 - pad}px`;
}

/** Before the game loads: start listening for errors. */
export function prepareFeedback() {
  watchErrors(() => {
    crashed = true;
    placeBeetle();
  });
}

export function startFeedback(g: Phaser.Game) {
  game = g;
  startRecorder(g);
  g.scale.on('resize', placeBeetle);
  window.addEventListener('resize', () => setTimeout(placeBeetle, 100));
  document.addEventListener('fullscreenchange', () => {
    if (form) host().append(form);
    setTimeout(placeBeetle, 100);
  });
  placeBeetle();
}

/** Plays the remembered pictures over and over, so the player sees exactly what a bug report shows. */
function clipPlayer(snap: Snapshot) {
  const box = el('div', 'fb-clip');
  const urls = snap.frames.map((f) => URL.createObjectURL(f.blob));
  if (!urls.length) {
    box.append(el('div', 'fb-small', data.noClip));
    return { box, stop: () => undefined };
  }
  const img = el('img');
  img.alt = '';
  let i = 0;
  const show = () => { img.src = urls[i]; i = (i + 1) % urls.length; };
  show();
  const timer = setInterval(show, 150);
  const seconds = Math.max(1, Math.round((snap.end - snap.frames[0].at) / 1000));
  box.append(img, el('div', 'fb-small', data.clip.replace('{seconds}', String(Math.min(seconds, data.recording.seconds)))));
  return { box, stop: () => { clearInterval(timer); urls.forEach((u) => URL.revokeObjectURL(u)); } };
}

export function openFeedback() {
  if (form || !game) return;
  const g = game;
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
    clip.box.hidden = draft.kind !== 'bug';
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
