// Remembers the last half minute of play, so a bug report can show what led up to it:
// small pictures of the game, what was tapped, which screens opened, error messages, and the saved game.
// Everything stays in memory on the player's device; it only leaves if they send a bug report.
//
// Why pictures and not a video: recording a game's canvas is unreliable on iPhones, keeps the phone
// working hard the whole time, and Claude reads pictures, not videos.
import Phaser from 'phaser';
import type { GameState } from '../game/types';
import data from '../data/feedback.json';

const REC = data.recording;
const KEEP_MS = REC.seconds * 1000;
const SAVE_EVERY_MS = 5000;

export interface Frame { at: number; blob: Blob }
export interface LogLine { at: number; what: string; x?: number; y?: number }

const frames: Frame[] = [];
const saves: { at: number; json: string }[] = [];
const log: LogLine[] = [];
const errors: LogLine[] = [];
let game: Phaser.Game | undefined;
let nextFrame = 0;
let nextSave = 0;
let encoding = false;
let onCrash: (() => void) | undefined;

const now = () => performance.now();

export function note(what: string, x?: number, y?: number) {
  log.push({ at: now(), what: what.slice(0, 200), x, y });
  if (log.length > 400) log.shift();
}

function noteError(what: string) {
  // The same error every frame would push out the first one, which matters most
  if (errors.some((e) => e.what === what.slice(0, 1500))) return;
  errors.push({ at: now(), what: what.slice(0, 1500) });
  if (errors.length > 30) errors.splice(10, 1);
}

const describe = (v: unknown) => {
  if (v instanceof Error) return v.stack ?? v.message;
  if (typeof v === 'string') return v;
  try { return JSON.stringify(v) ?? String(v); } catch { return String(v); }
};

/** Listens for errors from the very start, before the game itself has loaded. */
export function watchErrors(crashed: () => void) {
  onCrash = crashed;
  window.addEventListener('error', (e) => {
    if (!e.error) return; // browser grumbles and add-ons, not the game
    noteError(describe(e.error ?? e.message));
    onCrash?.();
  });
  window.addEventListener('unhandledrejection', (e) => noteError(`Unhandled: ${describe(e.reason)}`));
  const say = console.error;
  console.error = (...args: unknown[]) => {
    noteError(args.map(describe).join(' '));
    say.apply(console, args);
  };
}

/** The game being played right now, if one is. */
export function currentState(): GameState | undefined {
  const scenes = game?.scene.scenes ?? [];
  for (const live of [true, false]) {
    for (const sc of scenes) {
      const s = (sc as unknown as { s?: GameState }).s;
      if (s && typeof s.minutes === 'number' && (live ? sc.sys.isActive() : sc.sys.isPaused())) return s;
    }
  }
  return undefined;
}

/** The screens that are open, and where the player stands on the map. */
export function openScreens(): string[] {
  return (game?.scene.scenes ?? []).filter((sc) => sc.sys.isActive() || sc.sys.isPaused()).map((sc) => {
    const at = sc as unknown as { tx?: number; ty?: number };
    return typeof at.tx === 'number' ? `${sc.sys.settings.key} (tile ${at.tx}, ${at.ty})` : sc.sys.settings.key;
  });
}

/** What the tapped thing says: a button's caption, or its words, or its picture's name. */
function nameOf(o: Phaser.GameObjects.GameObject): string {
  const box = o.parentContainer as unknown as { caption?: () => string } | null;
  const words = box?.caption?.() || (o as unknown as { text?: string }).text;
  const picture = (o as unknown as { texture?: { key: string } }).texture?.key;
  return words ? `"${words.replace(/\s+/g, ' ').slice(0, 60)}"` : (picture ?? o.type);
}

function takePicture(g: Phaser.Game, small: HTMLCanvasElement, t: number) {
  const ctx = small.getContext('2d');
  if (!ctx) return;
  encoding = true;
  try {
    ctx.drawImage(g.canvas, 0, 0, small.width, small.height);
    small.toBlob((blob) => {
      encoding = false;
      if (blob) frames.push({ at: t, blob });
      frames.sort((a, b) => a.at - b.at); // a slow one can finish after a newer one
      while (frames.length && frames[0].at < t - KEEP_MS) frames.shift();
    }, 'image/jpeg', REC.quality);
  } catch {
    encoding = false; // a device that can't copy the picture still sends the rest
  }
  // Copying may take at most about 4% of the time: a slow phone takes fewer pictures, so the game stays smooth
  nextFrame = t + Math.min(3000, Math.max(REC.everyMs, (now() - t) * 25));
}

export function startRecorder(g: Phaser.Game) {
  game = g;
  const small = document.createElement('canvas');
  small.width = REC.width;
  small.height = Math.round((REC.width * g.scale.height) / g.scale.width);

  // Right after the game draws is the only moment its picture can be copied
  g.events.on(Phaser.Core.Events.POST_RENDER, () => {
    const t = now();
    if (t >= nextFrame && !encoding) {
      takePicture(g, small, t);
    }
    if (t >= nextSave) {
      const s = currentState(); // none on the home screen or between screens: try again soon
      nextSave = t + (s ? SAVE_EVERY_MS : 500);
      if (s) saves.push({ at: t, json: JSON.stringify(s) });
      while (saves.length > 1 && saves[0].at < t - KEEP_MS - SAVE_EVERY_MS) saves.shift();
    }
  });

  const follow = () => {
    for (const sc of g.scene.scenes) {
      const key = sc.sys.settings.key;
      sc.sys.events.on('create', () => {
        note(`Screen opened: ${key}`);
        // Scenes drop their listeners when they close, so this is added afresh each time
        sc.input.on('gameobjectdown', (p: Phaser.Input.Pointer, o: Phaser.GameObjects.GameObject) => note(`Pressed ${nameOf(o)} in ${key}`, Math.round(p.x), Math.round(p.y)));
      });
      sc.sys.events.on('shutdown', () => note(`Screen closed: ${key}`));
    }
  };
  if (g.isRunning) follow();
  else g.events.once(Phaser.Core.Events.READY, follow);

  window.addEventListener('pointerdown', (e) => {
    if (e.target !== g.canvas) return;
    const r = g.canvas.getBoundingClientRect();
    note('Tap', Math.round(((e.clientX - r.left) / r.width) * g.scale.width), Math.round(((e.clientY - r.top) / r.height) * g.scale.height));
  }, true);
  window.addEventListener('keydown', (e) => {
    // Never what someone types into the form, only keys pressed while playing
    if (!e.repeat && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) note(`Key ${e.key}`);
  }, true);
  document.addEventListener('visibilitychange', () => note(document.hidden ? 'Left the game (tab hidden)' : 'Came back to the game'));
}

/** Takes a picture of the very next moment. Gives up after half a second (a frozen game), leaving the last one taken. */
export function freshPicture(): Promise<void> {
  return new Promise((done) => {
    const g = game;
    const small = document.createElement('canvas');
    if (!g) return done();
    small.width = REC.width;
    small.height = Math.round((REC.width * g.scale.height) / g.scale.width);
    const take = () => {
      clearTimeout(timer);
      try {
        // Made on the spot, unlike the regular pictures: a tiny pause doesn't matter as the form opens
        small.getContext('2d')?.drawImage(g.canvas, 0, 0, small.width, small.height);
        const bytes = Uint8Array.from(atob(small.toDataURL('image/jpeg', REC.quality).split(',')[1]), (c) => c.charCodeAt(0));
        frames.push({ at: now(), blob: new Blob([bytes], { type: 'image/jpeg' }) });
      } catch { /* the last regular picture will do */ }
      done();
    };
    const timer = setTimeout(() => {
      g.events.off(Phaser.Core.Events.POST_RENDER, take);
      done();
    }, 500);
    g.events.once(Phaser.Core.Events.POST_RENDER, take);
  });
}

/** Everything remembered right now. Copied, so it doesn't change while the form is open. */
export function snapshot() {
  const s = currentState();
  const end = now();
  return {
    end,
    frames: [...frames],
    log: log.filter((l) => l.at > end - 2 * KEEP_MS),
    errors: [...errors],
    saveBefore: saves[0] ? { at: saves[0].at, json: saves[0].json } : undefined,
    saveNow: s ? JSON.stringify(s) : undefined,
    day: s?.day,
    minutes: s?.minutes,
    screens: openScreens(),
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
