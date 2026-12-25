import Phaser from 'phaser';
import { GOALS } from '../game/goals';

// Doorbell Doug's knocks and scratches, made on the spot (no sound files). Silent if sound is off or not allowed:
// everything he says is also shown on screen.

function audio(scene: Phaser.Scene): AudioContext | undefined {
  if (!GOALS.chime) return undefined;
  const mgr = scene.sound as Phaser.Sound.WebAudioSoundManager;
  if (!mgr.context || mgr.mute) return undefined;
  if (mgr.context.state === 'suspended') void mgr.context.resume();
  return mgr.context;
}

/** A round, woody knock. */
export function playKnock(scene: Phaser.Scene) {
  try {
    const ctx = audio(scene);
    if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), v = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(110, t + 0.09);
    v.gain.setValueAtTime(0.35, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(v).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.16);
  } catch {
    /* no sound: fine */
  }
}

/** One long scratch. */
export function playScratch(scene: Phaser.Scene, seconds = 0.6) {
  try {
    const ctx = audio(scene);
    if (!ctx) return;
    const t = ctx.currentTime, buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 350));
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
    n.buffer = buf;
    f.type = 'bandpass';
    f.frequency.value = 1800;
    v.gain.setValueAtTime(0.14, t);
    v.gain.linearRampToValueAtTime(0.001, t + seconds);
    n.connect(f).connect(v).connect(ctx.destination);
    n.start(t);
  } catch {
    /* no sound: fine */
  }
}
