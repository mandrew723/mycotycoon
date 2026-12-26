// New gear arrives boxed (Andrew, 26 Dec): this panel shows what's waiting and puts it all in place with one tap.
// Used by the grow screen (every grow space) and the cannery.
import Phaser from 'phaser';
import type { ShopItem } from '../game/types';
import { gearEffect } from '../game/growLogic';
import { Button } from './Button';
import { framePanel } from './pixel';
import { C, SANS, SERIF, hex } from './theme';

export function installPanel(scene: Phaser.Scene, place: string, items: ShopItem[], onInstall: () => void): Phaser.GameObjects.Container {
  // Placed where the camera is looking (tap areas in a fixed-to-screen container don't line up once it has scrolled)
  const cam = scene.cameras.main;
  const c = scene.add.container(Math.round(cam.scrollX), Math.round(cam.scrollY)).setDepth(20);
  const row = items.length > 3 ? 64 : 84;
  const h = 170 + items.length * row;
  const top = (540 - h) / 2;
  c.add([scene.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive(), framePanel(scene, 220, top, 520, h)]);
  c.add(scene.add.text(480, top + 18, 'New gear to install', { fontFamily: SERIF, fontSize: '26px', color: hex(C.cream) }).setOrigin(0.5, 0));
  c.add(scene.add.text(480, top + 54, place, { fontFamily: SANS, fontSize: '16px', color: hex(C.tan) }).setOrigin(0.5, 0));
  items.forEach((item, k) => {
    const y = top + 90 + k * row;
    const art = item.autoHumidity && item.autoFreshAir ? 'gear-climate' : item.autoHumidity ? 'gear-humidifier' : item.autoFreshAir ? 'gear-fan' : '';
    if (art && scene.textures.exists(art)) c.add(scene.add.image(284, y + 30, art).setDisplaySize(art === 'gear-humidifier' ? 45 : 60, 60));
    else {
      // No picture of its own: a parcel
      c.add(scene.add.rectangle(284, y + 30, 52, 42, 0xb8864e).setStrokeStyle(3, 0x6b4a26));
      c.add(scene.add.rectangle(284, y + 30, 10, 42, 0xe0c48a));
    }
    c.add(scene.add.text(336, y + 6, item.name.replace(/:.*/, ''), { fontFamily: SERIF, fontSize: '19px', color: hex(C.cream), wordWrap: { width: 384 }, maxLines: 1 }));
    c.add(scene.add.text(336, y + 34, gearEffect(item), { fontFamily: SANS, fontSize: '15px', color: hex(C.amber), wordWrap: { width: 384 }, maxLines: 1 }));
  });
  c.add(new Button(scene, 360, top + h - 68, 240, 52, items.length > 1 ? 'Install them' : 'Install', () => {
    c.destroy();
    onInstall();
  }, C.activity, C.activityEdge));
  return c;
}
