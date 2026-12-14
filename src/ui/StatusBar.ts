import Phaser from 'phaser';
import { basketGrams, basketSummary, hoursText } from '../game/economy';
import { kitsInStock, kitsTotal, species, spotName, stageLabel } from '../game/growLogic';
import type { GameState } from '../game/types';
import { showPopup } from '../scenes/PopupScene';
import * as Wx from '../game/weather';
import { FORAGE } from '../game/forage';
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
        backgroundColor: onTap ? hex(C.plain) : undefined, padding: { x: 9, y: 5 },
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
    const rows = basketSummary(this.s);
    const total = rows.reduce((n, r) => n + r.value, 0);
    const body = rows.length === 0
      ? 'Your basket is empty. Harvest mushrooms on the shelf and they go in here, ready to sell at the farmers\' market in Port Bellows.'
      : rows.map((r) => `${r.name}, grade ${r.grade}:  ${r.grams} g  (about $${r.value})`).join('\n')
        + `\n\nTotal ${basketGrams(this.s)} g, worth about $${total}. Sell it at the farmers' market in Port Bellows, open every day ${hoursText('market')}.`;
    const finds = this.s.finds ?? [];
    const unconfirmed = finds.length
      ? `\n\nAlso ${finds.length} unconfirmed wild find${finds.length > 1 ? 's' : ''} (${finds.reduce((n, f) => n + f.grams, 0)} g). Take them to ${FORAGE.expert.name}'s cottage in Port Bellows to identify them before selling.`
      : '';
    showPopup(this.scene, 'Your basket', body + unconfirmed);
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
    showPopup(this.scene, 'Your kits', `${stock}\n\nGrowing:\n${shelf.join('\n')}`);
  }
}
