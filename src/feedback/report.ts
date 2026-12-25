// Packs up a piece of feedback, and sends it (or saves it as a file).
// Where it goes is one address in src/data/feedback.json; nothing else in the game knows about it.
import data from '../data/feedback.json';
import { TEST_MODE } from '../game/testMode';
import type { Snapshot } from './recorder';

export type Kind = 'bug' | 'question' | 'comment' | 'suggestion';

const toBase64 = (b: Blob) => new Promise<string>((done, fail) => {
  const r = new FileReader();
  r.onload = () => done(String(r.result).split(',')[1] ?? '');
  r.onerror = () => fail(r.error);
  r.readAsDataURL(b);
});

const secondsBefore = (at: number, end: number) => Math.round((at - end) / 100) / 10; // -12.5 = 12.5 seconds before the form opened

export interface Packed { id: string; body: string }

/** One piece of feedback as text. A bug carries the last half minute of pictures, taps, errors, and the saved game; the rest carry one picture of the screen. */
export async function pack(kind: Kind, words: string, name: string, snap: Snapshot): Promise<Packed> {
  const id = `${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}`;
  const base = {
    app: 'mycotycoon', format: 1, id, kind, words, name,
    sentAt: new Date().toISOString(),
    version: __APP_VERSION__,
    page: location.origin + location.pathname,
    testMode: TEST_MODE,
    day: snap.day, minutes: snap.minutes, screens: snap.screens,
    device: {
      browser: navigator.userAgent,
      window: `${innerWidth}x${innerHeight}`,
      screen: `${screen.width}x${screen.height}`,
      pixelRatio: devicePixelRatio,
      touch: navigator.maxTouchPoints > 0,
    },
  };
  const line = (l: Snapshot['log'][number]) => ({ t: secondsBefore(l.at, snap.end), what: l.what, x: l.x, y: l.y });
  const picture = async (f: Snapshot['frames'][number]) => ({ t: secondsBefore(f.at, snap.end), jpg: await toBase64(f.blob) });
  if (kind !== 'bug') return { id, body: JSON.stringify({ ...base, frames: await Promise.all(snap.frames.slice(-1).map(picture)) }) };

  const full = {
    ...base,
    log: snap.log.map(line),
    errors: snap.errors.map(line),
    saveBefore: snap.saveBefore && { t: secondsBefore(snap.saveBefore.at, snap.end), json: snap.saveBefore.json },
    saveNow: snap.saveNow,
  };
  let frames = await Promise.all(snap.frames.map(picture));
  let body = JSON.stringify({ ...full, frames });
  // Too big to send: keep every other picture (always the newest) until it fits
  while (body.length > data.recording.maxSendMB * 1024 * 1024 && frames.length > 1) {
    frames = frames.filter((_, i) => (frames.length - 1 - i) % 2 === 0);
    body = JSON.stringify({ ...full, frames });
  }
  return { id, body };
}

export const canSend = () => data.sendTo !== '';

/** 'busy' means the inbox's daily limit is reached. */
export async function send(p: Packed): Promise<'sent' | 'busy' | 'failed'> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 60000);
  try {
    // Plain text, no cookies: the only kind of message a Google script accepts from another site
    const r = await fetch(data.sendTo, { method: 'POST', body: p.body, credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: stop.signal });
    const answer = (await r.json()) as { ok?: boolean; busy?: boolean };
    return answer.ok ? 'sent' : answer.busy ? 'busy' : 'failed';
  } catch {
    return 'failed';
  } finally {
    clearTimeout(timer);
  }
}

/** Saves the feedback as a file (a phone offers its Share menu where it can). Returns the file's name, or null if the player backed out. */
export async function saveFile(p: Packed): Promise<string | null> {
  const name = `mycotycoon-feedback-${p.id}.txt`;
  const file = new File([p.body], name, { type: 'text/plain' });
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return name;
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return null;
      // Sharing refused: download it instead
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return name;
}
