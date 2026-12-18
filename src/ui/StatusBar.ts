import Phaser from 'phaser';
import { basketGrams } from '../game/economy';
import { kitsInStock, kitsTotal, species, spotName, stageLabel, supplies } from '../game/growLogic';
import type { GameState } from '../game/types';
import { showPopup } from '../scenes/PopupScene';
import { showCards } from '../scenes/CardsScene';
import * as Wx from '../game/weather';
import { C, SANS, hex } from './theme';

// Money, basket and kits in the top-right corner. Basket and kits are tappable chips
// that open a panel listing what you have.
export class StatusBar {
  private money: Phaser.GameObjects.Text;
  private basket: Phaser.GameObjects.Text;
  private kits: Phaser.GameObjects.Text;
  private weather: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, private s: GameState) {
    const chip = (onTap?: () => void) => {
      const t = scene.add.text(0, 10, '', {
        fontFamily: SANS, fontSize: '17px', color: hex(C.cream),
        backgroundColor: onTap ? hex(C.plain) : undefined, padding: { x: 10, y: 9 },
      }).setOrigin(1, 0).setScrollFactor(0).setDepth(9);
      if (onTap) t.setInteractive({ useHandCursor: true }).on('pointerup', onTap);
      return t;
    };
    this.kits = chip(() => this.showKits());
    this.basket = chip(() => this.showBasket());
    this.money = chip();
    this.weather = chip(() => this.showForecast());
    this.refresh();
  }

  refresh() {
    const s = this.s;
    this.kits.setText(`Kits: ${kitsTotal(s)} ▾`);
    this.basket.setText(`Basket: ${basketGrams(s)} g ▾`);
    this.money.setText(`$${s.money}`);
    const wx = Wx.today(s);
    this.weather.setText(`${Wx.label(wx).icon} ${wx.tempF}\u00b0F \u25BE`);
    let x = 944;
    for (const t of [this.kits, this.basket, this.money, this.weather]) {
      t.setX(x);
      x -= t.width + 8;
    }
  }

  private showForecast() {
    showPopup(this.scene, '7-day forecast', Wx.forecastText(this.s)
      + '\n\nWeather nudges your care a little: dry, hot or windy days dry kits a bit faster; calm or hot days make the air go stale a bit faster; rain and fog keep things damp. Days further out are more likely to change.', 15);
  }

  private showBasket() {
    showCards(this.scene, 'basket', this.s);
  }

  private showKits() {
    const s = this.s;
    const ids = kitsInStock(s);
    const stock = ids.length
      ? `In the cupboard:\n${ids.map((id) => `${species(id).kitName} × ${s.kitStock[id]}`).join('\n')}`
      : 'In the cupboard: none. Buy kits at the general store in Port Bellows.';
    const shelf = s.grows.map((g, i) => {
      const where = s.grows.length > 1 ? spotName(s, i) : 'Shelf';
      return g ? `${where}: ${species(g.speciesId).name}, ${stageLabel(g).title.toLowerCase()}` : `${where}: empty`;
    });
    // Home-made bag supplies (18 Dec), only once you have any
    const sup = supplies(s);
    const spawn = Object.entries(sup.spawn).filter(([, n]) => n > 0).map(([id, n]) => `${species(id).name.toLowerCase()} spawn × ${n}`);
    const bits = [
      sup.straw ? `straw bundles × ${sup.straw}` : '', sup.strawBags ? `straw bags × ${sup.strawBags}` : '', ...spawn,
      sup.compost ? `rich compost × ${sup.compost}` : '', sup.heap ? `compost heap: ${sup.heap} scoop${sup.heap === 1 ? '' : 's'}` : '',
    ].filter(Boolean);
    const home = bits.length ? `\n\nFor home-made bags:\n${bits.join('\n')}` : '';
    showPopup(this.scene, 'Your kits', `${stock}${home}\n\nGrowing:\n${shelf.map((l, i) => (s.grows[i]?.homemade ? l.replace(': ', ': home-made ') : l)).join('\n')}`);
  }
}
