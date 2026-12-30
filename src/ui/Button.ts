import Phaser from 'phaser';
import { C, PIXEL } from './theme';
import { ART_SCALE, UI, framePanel } from './pixel';

/** Frames in ui-arrows.png (16x16 each): left, right. */
const ARROW_FRAME: Record<string, number> = { '◀': 0, '▶': 1 };

// A big, touch-friendly button that works with mouse and finger.
// Drawn with the wooden button frames from ui-kit.png, with an optional icon from ui-icons.png.
export class Button extends Phaser.GameObjects.Container {
  /** Runs when a greyed (disabled) button is tapped, e.g. Sleep before 6 PM says why (Andrew, 20 Dec). */
  onDisabledPress?: () => void;
  private bg: Phaser.GameObjects.NineSlice;
  private label: Phaser.GameObjects.Text;
  private icon?: Phaser.GameObjects.Image;
  private enabledState = true;
  private selectedState = false;
  private mark: Phaser.GameObjects.Rectangle;
  private dot?: Phaser.GameObjects.Arc;
  private bw: number;
  private bh: number;
  private tint?: number;
  private lastPress = -Infinity;
  private pressed: () => void;
  /** A second press sooner than this (in milliseconds) is ignored. Mist and Fan lower it: tapping them repeatedly is normal. */
  repeatGapMs = 250;
  private hit: Phaser.GameObjects.Zone;
  /** True when the button shows only a centred picture (the page arrows), no words. */
  private centredArt = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    onPress: () => void,
    color: number = C.button,
    _edge: number = C.buttonEdge,
    iconFrame?: number,
  ) {
    super(scene, x, y);
    this.bw = w;
    this.pressed = onPress;
    this.bh = h;
    // Warning buttons (like erasing a save) get a red-brown tint so they stand apart.
    if (color === C.danger) this.tint = 0xff8a7a;
    this.bg = framePanel(scene, 0, 0, w, h, UI.button);
    this.label = scene.add
      .text(w / 2, h / 2 - 1, text, {
        fontFamily: PIXEL, fontSize: '20px', color: '#fff6e2', fontStyle: '600', stroke: '#4a2814', strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.mark = scene.add.rectangle(w / 2, h - 7, w - 28, 3, 0xfff6e2).setVisible(false);
    this.add([this.bg, this.label, this.mark]);
    if (iconFrame !== undefined) {
      this.icon = scene.add.image(0, h / 2, 'ui-icons', iconFrame).setScale(ART_SCALE).setOrigin(0, 0.5);
      this.add(this.icon);
    }
    // A plain ◀ or ▶ button shows the painted page arrows (ui-arrows art #68) instead of the text arrow.
    const arrow = ARROW_FRAME[text];
    if (arrow !== undefined && scene.textures.exists('ui-arrows')) {
      scene.textures.get('ui-arrows').setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.label.setText('');
      this.icon = scene.add.image(0, h / 2, 'ui-arrows', arrow).setScale(ART_SCALE).setOrigin(0.5);
      this.centredArt = true;
      this.add(this.icon);
    }
    this.fit();
    this.draw(false);
    // An invisible hit box exactly over the drawn button. (Making the container itself
    // interactive shifted the tap area by half a button, so taps hit the neighbour.)
    const hit = scene.add.zone(0, 0, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    this.hit = hit;
    this.add(hit);
    hit.on('pointerdown', () => this.enabledState && this.draw(true));
    hit.on('pointerout', () => this.draw(false));
    hit.on('pointerup', () => {
      this.draw(false);
      // Ignore a second press within a quarter second, so a double-tap or double-click
      // doesn't buy twice (playtest fix, 16 Dec). Normal quick tapping still works.
      const now = scene.time.now;
      if (now - this.lastPress < this.repeatGapMs) return;
      this.lastPress = now;
      if (this.enabledState) onPress();
      else this.onDisabledPress?.();
    });
    scene.add.existing(this);
  }

  /** Holding the button down keeps pressing it (used by fast forward, so 100% to 200% isn't 20 taps). */
  holdRepeat(delayMs = 400, everyMs = 110) {
    let timer: Phaser.Time.TimerEvent | undefined;
    const stop = () => timer?.remove();
    this.hit.on('pointerdown', () => {
      stop();
      timer = this.scene.time.delayedCall(delayMs, () => {
        timer = this.scene.time.addEvent({ delay: everyMs, loop: true, callback: () => {
          this.lastPress = this.scene.time.now; // so letting go doesn't add one more step
          if (this.enabledState) this.pressed();
        } });
      });
    });
    this.hit.on('pointerup', stop).on('pointerout', stop);
    this.repeatGapMs = 80;
    return this;
  }

  private draw(pressed: boolean) {
    this.bg.setFrame(!this.enabledState ? UI.buttonOff : pressed || this.selectedState ? UI.buttonDown : UI.button);
    if (this.tint && this.enabledState) this.bg.setTint(this.tint);
    else this.bg.clearTint();
    // The pressed frame is drawn lower, so the label sinks with it.
    const sink = pressed || this.selectedState ? 2 : 0;
    this.mark.setVisible(this.selectedState).setY(this.bh - 7 + sink);
    this.label.setY(this.bh / 2 - 1 + sink);
    this.icon?.setY(this.bh / 2 + sink);
  }

  /** Show a picture from any sprite sheet beside the words (e.g. the Flip it icon, ui-flip). */
  setIconArt(key: string, frame?: number, scale: number = ART_SCALE) {
    if (!this.scene.textures.exists(key)) return this;
    this.scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.icon?.destroy();
    this.icon = this.scene.add.image(0, this.bh / 2, key, frame).setScale(scale).setOrigin(0, 0.5);
    this.addAt(this.icon, this.getIndex(this.hit));
    // A button with no words shows its picture in the middle.
    if (!this.label.text) {
      this.icon.setOrigin(0.5);
      this.centredArt = true;
    }
    this.fit();
    this.draw(false);
    return this;
  }

  /** Keeps the button still while the map scrolls under it, its tap area too (Phaser moves only the outside by itself). */
  pin() {
    this.setScrollFactor(0);
    for (const o of this.list) (o as Phaser.GameObjects.Zone).setScrollFactor(0);
    return this;
  }

  /** A small gold dot in the corner: something new is waiting inside. */
  setDot(on: boolean) {
    if (on && !this.dot) {
      this.dot = this.scene.add.circle(this.bw - 11, 11, 6, C.gold).setStrokeStyle(2, 0x2b1a10).setScrollFactor(this.scrollFactorX, this.scrollFactorY);
      this.addAt(this.dot, this.getIndex(this.hit));
    }
    this.dot?.setVisible(on);
    return this;
  }

  /** Turn the picture on the button, e.g. a page arrow into an up arrow. */
  turnIcon(angle: number) {
    this.icon?.setAngle(angle);
    return this;
  }

  setText(text: string) {
    if (this.label.text === text) return this;
    this.label.setText(text);
    this.fit();
    return this;
  }

  /** Shrink the label until it fits inside the button, next to its icon if it has one. */
  private fit() {
    if (this.centredArt) {
      this.icon?.setX(this.bw / 2);
      return;
    }
    const iconW = this.icon ? this.icon.displayWidth + 4 : 0;
    let size = 20;
    this.label.setFontSize(size);
    while (this.label.width + iconW > this.bw - 18 && size > 12) this.label.setFontSize(--size);
    const total = this.label.width + iconW;
    const left = (this.bw - total) / 2;
    if (this.icon) this.icon.setX(left);
    this.label.setX(left + iconW + this.label.width / 2);
  }

  /** Where the button sits on screen (used by the new-player guide to outline it). */
  area(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.x, this.y, this.bw, this.bh);
  }

  /** False while the button is greyed out. */
  get isEnabled(): boolean {
    return this.enabledState;
  }

  /** The words on the button. */
  caption(): string {
    return this.label.text;
  }

  /** Let taps count a little outside the drawn button (used by Mist and Fan). */
  padTap(pad: number) {
    this.hit.setPosition(-pad, -pad).setSize(this.bw + 2 * pad, this.bh + 2 * pad);
    this.hit.input!.hitArea.setSize(this.bw + 2 * pad, this.bh + 2 * pad);
    return this;
  }

  /** Change the button's size (used by the small buttons that sit on each grow bag). */
  resize(w: number, h: number) {
    if (w === this.bw && h === this.bh) return this;
    this.bw = w;
    this.bh = h;
    this.mark.setSize(w - 28, 3).setX(w / 2);
    this.bg.setSize(Math.round(w / ART_SCALE), Math.round(h / ART_SCALE));
    this.hit.setSize(w, h);
    this.hit.input!.hitArea.setSize(w, h);
    this.fit();
    this.draw(false);
    return this;
  }

  /**
   * Marks the button as the one you are looking at (the open tab): it looks pushed in with a light bar
   * under its words. It stays at full strength, so it never looks switched off. Only a button that
   * really can't be used is faded (setEnabled(false)).
   */
  setSelected(on: boolean) {
    this.selectedState = on;
    this.draw(false);
    return this;
  }

  setEnabled(on: boolean) {
    this.enabledState = on;
    this.label.setAlpha(on ? 1 : 0.6);
    this.icon?.setAlpha(on ? 1 : 0.5);
    this.draw(false);
    return this;
  }
}
