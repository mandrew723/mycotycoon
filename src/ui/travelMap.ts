import Phaser from 'phaser';
import data from '../data/travelMap.json';
import { C, PIXEL, hex } from './theme';

// The travel map that opens from a town sign (Andrew, 21 Dec): one big painted picture of the land with the
// towns' own signs on it. Tap a sign and its lantern lights, then tap Travel in the bar along the bottom.
// Towns you haven't walked to yet are hidden in fog. Positions and words are in src/data/travelMap.json.
// This file only draws the map; what's open, trip times and the trip itself come from MapScene.

type StopId = keyof typeof data.stops;
interface Stop {
  name: string; at: number[]; tap: number[]; you: number[];
  sign?: number; level?: string; fog?: number; mark?: number[];
}
const STOPS = data.stops as Record<StopId, Stop>;

export interface TravelMapInfo {
  here: string; // the area the player is in
  visited: string[];
  roadClosed: (id: string) => boolean;
  island?: boolean; // the island past the headland has come out of the fog (all five made-up mushrooms grown)
  level: (town: string) => number;
  trip: (id: string) => string; // "30 min, arrive 10:30 AM"
  onTravel: (id: string) => void;
  onClose: () => void;
}

/** The travel map's pictures. Call from the scene's preload. */
export function loadTravelMap(scene: Phaser.Scene) {
  if (!scene.textures.exists('travel-map')) scene.load.image('travel-map', 'assets/pixel/travel-map.png');
  if (!scene.textures.exists('travel-fog')) scene.load.spritesheet('travel-fog', 'assets/pixel/travel-fog.png', { frameWidth: 480, frameHeight: 270 });
  if (!scene.textures.exists('map-mushrooms')) scene.load.spritesheet('map-mushrooms', 'assets/pixel/map-mushrooms.png', { frameWidth: 24, frameHeight: 24 });
  if (!scene.textures.exists('travel-signs')) scene.load.spritesheet('travel-signs', 'assets/hd/travel-signs.png', { frameWidth: 276, frameHeight: 184 });
}

/** Draws the whole map into a container (the caller places it on screen and removes it). */
export function drawTravelMap(scene: Phaser.Scene, c: Phaser.GameObjects.Container, info: TravelMapInfo) {
  const text = (x: number, y: number, s: string, size: number, color: number, boxed = true) => {
    const t = scene.add.text(x, y, s, {
      fontFamily: PIXEL, fontSize: `${size}px`, color: hex(color),
      ...(boxed ? { backgroundColor: '#22302bd9', padding: { x: 8, y: 2 } } : { stroke: '#10201a', strokeThickness: 4 }),
    }).setOrigin(0.5, 0);
    c.add(t);
    return t;
  };
  const tapArea = ([x, y, w, h]: number[], onTap: () => void) => {
    const z = scene.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    z.on('pointerup', onTap);
    c.add(z);
  };

  // The picture. It also catches taps, so nothing behind the map can be pressed.
  c.add(scene.add.image(0, 0, 'travel-map').setOrigin(0).setInteractive());
  const ids = Object.keys(STOPS) as StopId[];
  const known = (id: StopId) => info.visited.includes(id);
  for (const id of ids) {
    const fog = STOPS[id].fog;
    if (!known(id) && fog !== undefined) c.add(scene.add.image(0, 0, 'travel-fog', fog).setOrigin(0).setScale(2));
  }

  const glow = scene.add.graphics();
  c.add(glow);

  // Wild places you've found: a mushroom and a name. Not stops, but tapping one says what grows there.
  for (const l of data.landmarks) {
    if (!info.visited.includes(l.area)) continue;
    const [x, y] = l.at;
    c.add(scene.add.image(x, y - 12, 'map-mushrooms', l.mushroom));
    text(x, y, l.name, 16, C.cream, false);
    tapArea([x - 60, y - 26, 120, 48], () => select(undefined, l.text));
  }

  // The island: out at sea, seen but not reached yet. A flat stand-in until its art arrives (travel-island.png).
  if (info.island) {
    const { at: [x, y], tap, name, text: words } = data.island;
    if (scene.textures.exists('travel-island')) c.add(scene.add.image(x, y, 'travel-island').setOrigin(0.5, 1));
    else {
      const g = scene.add.graphics();
      g.fillStyle(0xdde6e3, 0.55).fillEllipse(x, y - 2, 150, 20);
      g.fillStyle(0x3c5b4c, 1).fillEllipse(x, y - 6, 116, 20).fillTriangle(x - 46, y - 8, x - 12, y - 50, x + 20, y - 8).fillTriangle(x - 8, y - 8, x + 24, y - 36, x + 52, y - 8);
      g.fillStyle(0x6f9a72, 1).fillTriangle(x - 26, y - 32, x - 12, y - 50, x - 4, y - 34);
      g.fillStyle(0xe7d9ae, 1).fillEllipse(x + 30, y - 3, 40, 6);
      g.fillStyle(0xeef2e6, 0.6).fillEllipse(x - 40, y - 26, 60, 9).fillEllipse(x + 46, y - 20, 50, 8);
      c.add(g);
    }
    text(x, y + 2, name, 16, C.cream, false);
    tapArea(tap, () => select(undefined, words));
  }

  const signs: Partial<Record<StopId, Phaser.GameObjects.Image>> = {};
  for (const id of ids) {
    const p = STOPS[id];
    const [x, y] = p.at;
    if (!known(id)) {
      const [mx, my] = p.mark ?? p.at;
      c.add(scene.add.text(mx, my, '?', { fontFamily: PIXEL, fontSize: '44px', color: '#3f5350' }).setOrigin(0.5));
      if (info.roadClosed(id)) c.add(scene.add.text(mx, my + 24, 'Road closed', { fontFamily: PIXEL, fontSize: '17px', color: '#3f5350' }).setOrigin(0.5, 0));
    } else if (p.sign !== undefined) {
      const img = scene.add.image(x, y, 'travel-signs', p.sign * 2).setOrigin(0.5, 1).setScale(0.5);
      c.add(img);
      signs[id] = img;
      if (p.level) text(x, y + 2, `Level ${info.level(p.level)}`, 16, C.cream);
    } else text(x, y, p.name, 18, C.cream);
    tapArea(p.tap, () => select(id));
  }

  const here = STOPS[info.here as StopId];
  if (here) {
    const [x, y] = here.you;
    c.add(scene.add.image(x, y, 'map-player', 0).setOrigin(0.5, 1));
    text(x, y + 2, 'You are here', 16, C.amber);
  }

  // The slim bar along the bottom: a hint, or the place you tapped with its trip time and Travel
  const bar = { x: 180, y: 476, w: 600, h: 52 };
  const plain = (x: number, y: number, w: number, h: number, fill: number, alpha: number) =>
    scene.add.rectangle(x, y, w, h, fill, alpha).setOrigin(0).setStrokeStyle(2, C.wall);
  c.add(plain(bar.x, bar.y, bar.w, bar.h, C.panel, 0.94).setInteractive());
  const name = scene.add.text(bar.x + 18, bar.y + bar.h / 2, '', { fontFamily: PIXEL, fontSize: '20px', color: hex(C.cream) }).setOrigin(0, 0.5);
  const about = scene.add.text(0, bar.y + bar.h / 2, '', { fontFamily: PIXEL, fontSize: '17px', color: '#d6c9a8' }).setOrigin(0, 0.5);
  const middle = scene.add.text(bar.x + bar.w / 2, bar.y + bar.h / 2, '', {
    fontFamily: PIXEL, fontSize: '18px', color: hex(C.cream), align: 'center', wordWrap: { width: bar.w - 30 },
  }).setOrigin(0.5);
  c.add([name, about, middle]);
  let goal: StopId | undefined;
  const flat = (x: number, y: number, w: number, h: number, label: string, fill: number, ink: number, onTap: () => void) => {
    const box = plain(x, y, w, h, fill, 0.94).setInteractive({ useHandCursor: true });
    const t = scene.add.text(x + w / 2, y + h / 2, label, { fontFamily: PIXEL, fontSize: '19px', color: hex(ink) }).setOrigin(0.5);
    box.on('pointerup', onTap);
    c.add([box, t]);
    return [box, t];
  };
  const go = flat(bar.x + bar.w - 116, bar.y + 4, 110, bar.h - 8, 'Travel', C.amber, C.frame, () => goal && info.onTravel(goal));
  flat(824, 10, 124, 44, 'Stay here', C.panel, C.cream, info.onClose);

  /** Shows a stop (or a line of words) in the bar, and lights that town's lantern if you can go there. */
  function select(id?: StopId, words: string = data.words.hint) {
    goal = id && known(id) && id !== info.here ? id : undefined;
    glow.clear();
    for (const k of ids) signs[k]?.setFrame(STOPS[k].sign! * 2 + (k === goal ? 1 : 0));
    if (goal) {
      const [x, y] = STOPS[goal].at;
      if (signs[goal]) for (let r = 100; r > 40; r -= 10) glow.fillStyle(0xffd678, 0.07).fillEllipse(x, y - 44, r * 2, r * 1.4);
      name.setText(STOPS[goal].name);
      about.setText(info.trip(goal)).setX(name.x + name.width + 14);
      middle.setText('');
    } else {
      name.setText('');
      about.setText('');
      if (id) words = id === info.here ? data.words.here : info.roadClosed(id) ? data.words.closed : data.words.unknown;
      middle.setText(words).fitLines(2, 16);
    }
    for (const o of go) o.setVisible(!!goal);
  }
  select();
}
