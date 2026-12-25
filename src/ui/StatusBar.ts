import Phaser from 'phaser';
import { basketGrams } from '../game/economy';
import { kitsTotal } from '../game/growLogic';
import type { GameState } from '../game/types';
import { showPopup } from '../scenes/PopupScene';
import { showCards } from '../scenes/CardsScene';
import { openMenu } from '../scenes/MenuScene';
import * as Wx from '../game/weather';
import { addBeetle } from './beetle';
import { C, SANS, hex } from './theme';

// Weather, money, basket, kits and the Menu in the top-right corner. Basket, kits and weather open a panel when tapped.
// Plain words on the wooden bar, no grey boxes behind them (Andrew, 20 Dec: the boxes spoiled the look); the ▾ marks the tappable ones.
export class StatusBar {
  private money: Phaser.GameObjects.Text;
  private basket: Phaser.GameObjects.Text;
  private kits: Phaser.GameObjects.Text;
  private weather: Phaser.GameObjects.Text;
  private beetle: Phaser.GameObjects.Image;
  private menu?: Phaser.GameObjects.Text;

  /** canOpenMenu: when given, a Menu button (save slots, tips switch) sits at the right end of the bar (Andrew, 20 Dec). */
  constructor(private scene: Phaser.Scene, private s: GameState, canOpenMenu?: () => boolean) {
    const chip = (onTap?: () => void) => {
      const t = scene.add.text(0, 10, '', {
        fontFamily: SANS, fontSize: '17px', color: hex(C.cream),
        padding: { x: 6, y: 9 },
      }).setOrigin(1, 0).setScrollFactor(0).setDepth(9);
      if (onTap) t.setInteractive({ useHandCursor: true }).on('pointerup', onTap);
      return t;
    };
    if (canOpenMenu) this.menu = chip(() => canOpenMenu() && openMenu(scene, s)).setColor(hex(C.gold));
    this.kits = chip(() => this.showKits());
    this.basket = chip(() => this.showBasket());
    this.money = chip();
    this.weather = chip(() => this.showForecast());
    this.beetle = addBeetle(scene, 0, 28);
    this.refresh();
  }

  /** Where the bar's own things begin: the beetle's left edge. */
  get left() {
    return this.beetle.getBounds().left;
  }

  refresh() {
    const s = this.s;
    this.kits.setText(`Kits: ${kitsTotal(s)} ▾`);
    this.basket.setText(`Basket: ${basketGrams(s)} g ▾`);
    this.money.setText(`$${s.money}`);
    const wx = Wx.today(s);
    this.weather.setText(`${Wx.label(wx).icon} ${wx.tempF}\u00b0F \u25BE`);
    this.menu?.setText('Menu \u25BE');
    // Big numbers make the chips wider: shrink them a little rather than run into the place name in the middle of the bar.
    const chips = [...(this.menu ? [this.menu] : []), this.kits, this.basket, this.money, this.weather];
    let size = 17;
    let x = 944;
    for (;;) {
      x = 944;
      for (const t of chips) {
        t.setFontSize(size);
        t.setX(x);
        x -= t.width + 10;
      }
      this.beetle.x = x - 10; // just left of the weather
      if (x >= 575 || size <= 12) break;
      size--;
    }
  }

  private showForecast() {
    showPopup(this.scene, '7-day forecast', Wx.forecastText(this.s)
      + '\n\nWeather nudges your care a little: dry, hot, or windy days dry kits a bit faster; calm or hot days make the air go stale a bit faster; rain and fog keep things damp. Days further out are more likely to change.', 15);
  }

  private showBasket() {
    showCards(this.scene, 'basket', this.s);
  }

  private showKits() {
    showCards(this.scene, 'kits', this.s);
  }
}
