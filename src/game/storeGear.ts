// How the store's Gear tab is sorted: by building, with short names. Words and order live in src/data/storeGear.json.
import data from '../data/storeGear.json';
import { alreadyOwned } from './economy';
import { ECON } from './growLogic';
import type { GameState, ShopItem } from './types';

interface Building { id: string; label: string; rooms?: string[]; racks?: string }
const BUILDINGS = data.buildings as Building[];
const NAMES = data.names as Record<string, string>;
const SPOTS = data.spots as Record<string, string>;

/** The item an add-on belongs to ("shed_fan+shed3" -> "shed_fan"); a later shed's air filter counts as the shed's. */
const mainId = (i: ShopItem) => i.id.split('+')[0].replace(/^shed[b-z]_cleanroom$/, 'shed_cleanroom');

const inBuilding = (b: Building, room: string) => (b.racks ? new RegExp(`^${b.racks}\\d*$`).test(room) : !!b.rooms?.includes(room));

export function gearBuilding(i: ShopItem): string {
  return (BUILDINGS.find((b) => i.room && inBuilding(b, i.room)) ?? BUILDINGS[BUILDINGS.length - 1]).id;
}

/** The buildings these items are for, in the order the player gets them. */
export function gearBuildings(items: ShopItem[]): { id: string; label: string }[] {
  return BUILDINGS.filter((b) => items.some((i) => gearBuilding(i) === b.id));
}

/** "Climate system, rack 3": the building button already says which building. */
export function gearName(i: ShopItem): string {
  const id = mainId(i);
  const name = NAMES[id];
  if (!name) return i.name;
  const main = ECON.shop.find((m) => m.id === id);
  if (main?.perExtraRoom === undefined) return name;
  const room = i.room ?? 'shelf';
  return `${name}, ${SPOTS[room] ?? data.rack.replace('{n}', room.match(/\d+$/)?.[0] ?? '1')}`;
}

/** One building's gear: each system then its add-ons rack by rack, air filters after them, and what you own at the bottom. */
export function gearIn(s: GameState, items: ShopItem[], building: string): ShopItem[] {
  const order = (i: ShopItem) => [
    alreadyOwned(s, i) ? 1 : 0,
    i.moldFactor ? 1 : 0,
    ECON.shop.findIndex((m) => m.id === mainId(i)),
    Number(i.room?.match(/\d+$/)?.[0] ?? 1),
  ];
  return items.filter((i) => gearBuilding(i) === building).sort((a, b) => {
    const x = order(a), y = order(b);
    const k = x.findIndex((v, n) => v !== y[n]);
    return k < 0 ? 0 : x[k] - y[k];
  });
}
