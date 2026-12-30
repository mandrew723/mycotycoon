import Phaser from 'phaser';
import data from '../data/sound.json';
import type { GameState } from '../game/types';
import { today } from '../game/weather';

// All the game's sound (Andrew, 30 Dec), made on the spot by the browser, so there are no sound files to load or license.
//  - The air: sea, wind, rain, birds by day, crickets by night, and a crackling stove indoors.
//  - Music: a slow, sparse tune picked note by note from a gentle scale, with long rests.
//  - Small effects: a till, a page turning, misting, fanning, picking.
// How loud each one is lives in src/data/sound.json. The Menu switches between everything, no music, and off.

type Place = 'title' | 'cabin' | 'map' | 'island' | 'quiet';
type Setting = 'all' | 'nomusic' | 'off';
export type Effect = 'page' | 'till' | 'mist' | 'fan' | 'pick' | 'tap';
const KEY = 'mycotycoon-sound';
const V = data.volume;
const NIGHT_FROM = 19 * 60, DAY_FROM = 6 * 60;

let game: Phaser.Game | undefined;
let ctx: AudioContext | undefined;
let master: GainNode, air: GainNode, music: GainNode, fx: GainNode;
let noise: AudioBuffer;
const beds: Record<string, GainNode> = {};
let setting: Setting = read();
let place: Place = 'title';
let state: GameState | undefined;
let sold = -1;
let nextNote = 0, step = 0, nextChirp = 0, nextCrackle = 0;

function read(): Setting {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'off' || v === 'nomusic' ? v : 'all';
  } catch {
    return 'all';
  }
}

export function startSound(g: Phaser.Game) {
  game = g;
  g.sound.mute = setting === 'off';
  setInterval(tick, 250);
}

/** Builds the sound graph into any audio context (the game's own, or an offline one when it's being checked). */
function build(c: AudioContext) {
  ctx = c;
  const gain = (v: number, to: AudioNode) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
  const limiter = c.createDynamicsCompressor(); // nothing can ever come out harshly loud
  limiter.connect(c.destination);
  master = gain(setting === 'off' ? 0 : 1, limiter);
  air = gain(1, master);
  music = gain(setting === 'all' ? 1 : 0, master);
  fx = gain(1, master);
  noise = c.createBuffer(1, c.sampleRate * 5, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Long, steady sounds: filtered noise, swelling slowly
  const bed = (name: string, type: BiquadFilterType, freq: number, swell: number, depth: number) => {
    const src = c.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const wave = c.createGain();
    wave.gain.value = 1 - depth;
    const lfo = c.createOscillator(), amount = gain(depth, wave.gain as unknown as AudioNode);
    lfo.frequency.value = swell;
    lfo.connect(amount);
    lfo.start();
    beds[name] = gain(0, air);
    src.connect(f).connect(wave).connect(beds[name]);
    src.start(0, Math.random() * 4);
  };
  bed('sea', 'lowpass', 420, 0.11, 0.55);
  bed('wind', 'bandpass', 300, 0.07, 0.6);
  bed('rain', 'highpass', 2400, 0.05, 0.12);
  bed('stove', 'lowpass', 160, 0.4, 0.3);
}

const dark = () => !!state && (state.minutes >= NIGHT_FROM || state.minutes < DAY_FROM);

/** How loud each steady sound should be right now. */
function levels(): Record<string, number> {
  const rain = state && today(state).type === 'rainy' ? 1 : 0;
  const windy = state && today(state).wind === 'windy' ? 1.8 : 1;
  switch (place) {
    case 'title': return { sea: V.sea, wind: V.wind * 0.6, rain: 0, stove: 0 };
    case 'cabin': return { sea: 0, wind: V.wind * 0.35 * windy, rain: V.rain * 0.35 * rain, stove: V.stove };
    case 'map': return { sea: V.sea * 0.7, wind: V.wind * windy, rain: V.rain * rain, stove: 0 };
    case 'island': return { sea: V.sea, wind: V.wind * 0.5, rain: 0, stove: 0 };
    default: return { sea: 0, wind: 0, rain: 0, stove: 0 };
  }
}

function tick() {
  const mgr = game?.sound as Phaser.Sound.WebAudioSoundManager | undefined;
  // The browser only allows sound after the first tap; until then there is nothing to do
  if (!mgr?.context || mgr.context.state !== 'running' || setting === 'off') return;
  try {
    if (!ctx) build(mgr.context);
    schedule();
  } catch {
    /* no sound: fine */
  }
}

function schedule(ahead = 0.6) {
  const c = ctx!, now = c.currentTime;
  const want = levels();
  for (const k of Object.keys(beds)) beds[k].gain.setTargetAtTime(want[k] ?? 0, now, 1.2);
  const outside = place === 'map' || place === 'title';
  if (outside && now >= nextChirp) {
    if (dark()) cricket(now + 0.05);
    else if (!(state && today(state).type === 'rainy')) bird(now + 0.05);
    nextChirp = now + (dark() ? 1.2 + Math.random() * 1.6 : 2.5 + Math.random() * 6);
  }
  if (place === 'cabin' && now >= nextCrackle) {
    burst(air, now + 0.02, 0.025, 'bandpass', 1200 + Math.random() * 2500, V.crackle * (0.4 + Math.random()));
    nextCrackle = now + 0.12 + Math.random() * 1.1;
  }
  if (nextNote < now) nextNote = now + 0.3; // the tab was asleep, or the game has just started
  while (nextNote < now + ahead) nextNote += tune(nextNote);
}

// ---------- Music ----------

/** Plays the next beat of the tune and says how long until the one after. */
function tune(at: number): number {
  const night = dark() || place === 'island';
  const t = night ? data.music.night : data.music.day;
  const beat = 60 / t.tempo;
  const bars = t.chords.length * t.beatsPerChord;
  const i = step++;
  if (i >= bars * t.repeats) {
    step = 0;
    return t.restSeconds; // a long quiet spell, so it never becomes a loop you notice
  }
  const chord = t.chords[Math.floor((i % bars) / t.beatsPerChord)];
  if (i % t.beatsPerChord === 0) {
    note(chord[0] / 2, at, beat * t.beatsPerChord * 1.1, V.bass, 'sine');
    chord.slice(1).forEach((f, k) => note(f, at + k * 0.07, beat * 3, V.chord, 'triangle'));
  } else if (Math.random() < t.melodyChance) {
    // Melody: mostly chord notes, an octave up, so it always sits well with the bar under it
    const f = Math.random() < 0.7 ? chord[1 + Math.floor(Math.random() * (chord.length - 1))] : t.scale[Math.floor(Math.random() * t.scale.length)];
    note(f * 2, at + (Math.random() < 0.25 ? beat / 2 : 0), beat * 2, V.melody, 'sine');
  }
  return beat;
}

function note(freq: number, at: number, len: number, vol: number, type: OscillatorType, out: AudioNode = music) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.05);
}

// ---------- The air ----------

function burst(out: AudioNode, at: number, len: number, type: BiquadFilterType, freq: number, vol: number, sweepTo?: number) {
  const c = ctx!, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noise;
  f.type = type;
  f.frequency.setValueAtTime(freq, at);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, at + len);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + len * 0.2);
  g.gain.linearRampToValueAtTime(0, at + len);
  src.connect(f).connect(g).connect(out);
  src.start(at, Math.random() * 4);
  src.stop(at + len + 0.02);
}

function chirp(at: number, from: number, to: number, len: number, vol: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + len * 0.3);
  g.gain.linearRampToValueAtTime(0, at + len);
  o.connect(g).connect(air);
  o.start(at);
  o.stop(at + len + 0.02);
}

function bird(at: number) {
  const base = 2200 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4), vol = V.bird * (0.4 + Math.random() * 0.6);
  const up = Math.random() < 0.5 ? 1.25 : 0.8;
  for (let i = 0; i < n; i++) chirp(at + i * 0.13, base, base * up, 0.09, vol);
}

function cricket(at: number) {
  const f = 4000 + Math.random() * 400;
  for (let i = 0; i < 6; i++) chirp(at + i * 0.055, f, f * 1.01, 0.035, V.cricket);
}

// ---------- Effects ----------

export function playSound(e: Effect) {
  if (!ctx || setting === 'off' || ctx.state !== 'running') return;
  try {
    effect(e, ctx.currentTime + 0.01);
  } catch {
    /* no sound: fine */
  }
}

function effect(e: Effect, t: number) {
  if (e === 'page') burst(fx, t, 0.28, 'bandpass', 1400, V.page, 4200);
  else if (e === 'mist') burst(fx, t, 0.3, 'highpass', 4500, V.mist);
  else if (e === 'fan') burst(fx, t, 0.4, 'bandpass', 350, V.fan, 900);
  else if (e === 'tap') note(520, t, 0.05, V.tap, 'triangle', fx);
  else if (e === 'pick') [330, 495].forEach((f, i) => note(f, t + i * 0.06, 0.14, V.pick, 'triangle', fx));
  else {
    // The till: a drawer clunk, then two bright bells
    burst(fx, t, 0.07, 'bandpass', 700, V.till);
    [1318, 1976].forEach((f, i) => note(f, t + 0.08 + i * 0.09, 0.7, V.till, 'triangle', fx));
  }
}

// ---------- What the rest of the game calls ----------

/** Each screen says where the player is, so the right air plays. */
export function soundPlace(p: Place, s?: GameState) {
  if (s !== state) sold = s?.totalEarned ?? -1;
  place = p;
  state = s;
}

/** Rings the till when money has come in since the last look. */
export function listenForSales(s: GameState) {
  if (s !== state) return;
  if (sold >= 0 && s.totalEarned > sold) playSound('till');
  sold = s.totalEarned;
}

export const soundLabel = () => data.labels[setting];

/** The Menu button: everything, then no music, then off, then round again. */
export function nextSound() {
  setting = setting === 'all' ? 'nomusic' : setting === 'nomusic' ? 'off' : 'all';
  try {
    localStorage.setItem(KEY, setting);
  } catch {
    /* storage blocked: it lasts until the game is closed */
  }
  if (game) game.sound.mute = setting === 'off'; // the goal chime and Doug's knocks too
  if (!ctx) return;
  master.gain.setTargetAtTime(setting === 'off' ? 0 : 1, ctx.currentTime, 0.05);
  music.gain.setTargetAtTime(setting === 'all' ? 1 : 0, ctx.currentTime, 0.2);
}

/** For checking the sound without speakers (npm run dev only): renders some seconds of a place to numbers. */
export async function renderForCheck(p: Place, s: GameState | undefined, seconds: number, effects: Effect[] = []): Promise<Float32Array> {
  const off = new OfflineAudioContext(1, 22050 * seconds, 22050);
  const keep = { ctx, setting };
  setting = 'all';
  soundPlace(p, s);
  build(off as unknown as AudioContext);
  nextNote = 0; step = 0; nextChirp = 0; nextCrackle = 0;
  schedule(seconds);
  effects.forEach((e, i) => effect(e, 1 + i));
  const out = await off.startRendering();
  ctx = undefined; // the game builds its own again
  setting = keep.setting;
  return out.getChannelData(0);
}
