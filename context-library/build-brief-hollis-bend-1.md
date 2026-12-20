# Build brief · Hollis Bend, step 1 (the town, the inspection, the grocer)

Written 18 Dec 2026 by the design lead (Opus thread "Add depth and build Hollis Bend") for a Sonnet build thread. Andrew approved the plan and the order (Q-56). Plan doc: https://claude.ai/artifact/UEmH32aAdcyHiHLCaLGA8x

Repo: `mandrew723/mycotycoon`, branch from latest `main` (v0.28.0, after PR #33). Follow CLAUDE.md: numbers in data files, build + play on desktop and phone sideways, PR with plain summary and preview link. Bump the version to **v0.29.0**.

## Decided by Andrew (18 Dec) ✅
- Build order: 1) this step (town + inspection + grocer), 2) wandering townsfolk with hint lines (Q-57), 3) the big barn, 4) grocer contracts, hen of the woods, town levels, 5) levels for the older buildings.
- Failing the inspection costs nothing except a **7-day wait**.
- The barn is **bought outright** from the Pruitts (step 3, not now).
- No seasons. Hen of the woods returns every **28 days** (step 4, not now).

**Not in this step:** the barn interior, cremini, golden oyster, contracts, hen of the woods foraging, townsfolk walking around, town levels. Only show the barn and oak as map objects with a note (hooks for later).

## What to build (numbers are 🟡 guesses, all in data files)

### 1. The map: a farm valley east of Fernhollow
- `src/data/map.json` is 110 x 46. Columns 47 to 109 of rows 0 to 19 are solid trees right now, so the valley fits there **without resizing the map or moving any coordinates**.
- Open a road east from the Fernhollow village (around rows 6 to 8, x 44 to 47; the log yard door is at [41,8], keep it clear) through the trees into the valley. Keep a tree border on row 0, row 19 to 20 and column 109.
- Valley look with existing tiles: wide fields of tall grass `,` boxed by fences `f`, dirt paths `=`, a few oaks `T` in groves, flowers `*`, rocks `o`. 
- **New tiles (optional but wanted):** append two frames to `public/assets/pixel/map-tiles.png` (currently 14 frames, 336x24): frame 14 `w` = golden wheat field (recolour the tall-grass frame to straw gold, walkable), frame 15 `g` = dry golden grass (recolour grass, walkable). Add them to `TILE_FRAME` in `src/scenes/MapScene.ts` and to the walkable list, update the map legend in map.json `_readme` and the table in `public/assets/pixel/README.md` (16 frames). Python PIL is available in the container. If this gets fiddly, skip it and use `,` and `.`.
- New area, listed **before** `fernhollow` and `riverroad` in `areas` (boxes are checked in order): `{ "id": "hollisbend", "fromX": 47, "toX": 109, "fromY": 0, "toY": 19, "name": "Hollis Bend" }`.
- First-visit line in `checkTown()`: log it and say e.g. "Welcome to Hollis Bend! Golden fields, red barns, and a grain elevator. The wholesale grocer buys by the crate. Fast travel is now open at the signposts."
- New place for fast travel: `"hollisbend": { "name": "Hollis Bend", "tile": [...], "travelMinutes": 70, "mini": [86, 12] }`, add `"hollisbend"` to `start`, and add `["fernhollow", "hollisbend"]` to `miniMap.branches`.

### 2. Map objects (reuse existing sprites for now)
| id | sprite (stand-in) | action / note |
|---|---|---|
| sign-valley (in Fernhollow, at the road out) | map-sign | action `valleysign`: like `openRiverSign()`: what's ahead, the two steps (certificate, then sell), walk there once first |
| sign-hollis | map-sign | action `travel` (signpost) |
| hollis-office "County office" | map-house-blue | action `inspector` |
| hollis-grocer "Hollis wholesale grocer" | map-store | action `grocer` |
| hollis-feed "Feed & seed" | map-market or map-store | action `feedstore`: same stock as the general store (one shop rule, 04-systems), like `openCoopShop()`, hours 7 to 17 |
| hollis-farm "The Pruitt farm" | map-house | note: Dell's family farm; they wave from the porch |
| hollis-barn "The big red barn" | map-shed | note: "The Pruitts' big red barn, empty since the cows went. Dell says they might sell it to the right grower one day." (hook for step 3) |
| hollis-elevator "Grain elevator" | map-mill | note only |
| hollis-oak "The old oak" | none or a `T` cluster + sign | note: "A huge old oak at the edge of the orchard. Wren once said hen of the woods grows at its roots." (hook for step 4) |

Add each new action to the `action` type in MapScene and the `use()` switch. New buildings for the ChatGPT brief are listed at the end.

### 3. The gate: food-safety certificate and inspection
Data in `src/data/towns.json` under a new `"hollisbend"` key, for example:
```
"hollisbend": {
  "office": { "name": "Hollis county office", "openHour": 9, "closeHour": 17, "inspector": "Inspector Maple" },
  "certificate": { "name": "food-safety certificate", "price": 400, "retryDays": 7 },
  "grocer": { "name": "Hollis wholesale grocer", "openHour": 6, "closeHour": 14, "owner": "Gus", "crateGrams": 2000, "priceFactor": 0.7, "vendorLines": [...], "hello": "...", "after": [...] },
  "feedStore": { "name": "Hollis feed & seed", "openHour": 7, "closeHour": 17 }
}
```
Rules:
- At the county office (open hours): pay $400 once to book. The inspector comes **the next morning**.
- On that morning (where the morning report is built, next to `rollSurge()` in `src/game/towns.ts`): if **no grow spot in any room has mold**, you pass: `towns.hollisbend.certified = true`, morning line "Inspector Maple came by at dawn... Certified!". If any room has mold, you fail: the inspector books herself again for `retryDays` later **at no cost**, and the line names the room with mold and the new day. Never charge again.
- The office screen shows a checklist like `fernSteps()`: ☐ 1 book the inspection ($400), ☐ 2 pass it (no mold in any grow room that morning), plus the booked day if any.
- Save state: add `hollisbend?: { booked?: number; certified?: boolean }` to `towns` in `src/game/types.ts`. Old saves must load fine without it.

### 4. The wholesale grocer (a new market)
- Add `'hollisbend'` to `MarketId` and `TOWN_NAMES` in `src/game/towns.ts`; `marketHours()` returns the grocer's hours.
- Only certified growers can sell; otherwise the grocer's door shows a short desk screen pointing to the county office.
- Buys **grown mushrooms only** (no wild finds: food safety). Hide wild groups in the market list there, with one line saying why.
- **By the crate:** the + and − steps are `crateGrams` (2 kg), "All" picks the most whole crates you have, and you can't sell a part crate. Show "You have 4.6 kg · 2 crates".
- **No daily limit**, and every crate pays `priceFactor` (70%) of the normal price, grades still count. Put it in `priceAtMarket()`: for the grocer skip demand and multiply by priceFactor. That's the trade: Port Bellows pays full price for a little, then 50%; the grocer pays 70% for any amount.
- No surges at the grocer for now (leave `rollSurge` as it is).

### 5. Pacing and fairness checks
- Hollis Bend should feel like a step up: a new save should reach it after Fernhollow, around hour 2 of play. It is open to walk anytime, the money gate is the certificate.
- Mold is the only inspection test, so the clean-room filter and good habits pay off (Andrew's "risk matches reward").

## Library updates when it's built
- `02-player-journey.md`: a "Hollis Bend build" note under the Chapters 3 to 5 table, like the Fernhollow one (PR, version, numbers 🟡).
- `04-systems.md` 4.5c: the grocer (crates, 70%, no limit, grown only) and the inspection rule.
- `README.md` changelog line.
- Both copies: `/mnt/project-files/context-library/` and Andrew's Mac `/Users/andrewfox/MycoTycoon/context-library/`.

## Art requests to add to the ChatGPT brief (`art-direction/chatgpt-art-brief.md`, next free numbers after #43)
- map-tiles frames 14 to 15: golden wheat field, dry golden grass (24x24 each, appended to map-tiles.png).
- map-barn.png (big red barn, 96x72), map-grocer.png (wholesale warehouse with loading dock, 96x72), map-office.png (county office, 48x48), map-elevator.png (grain elevator, 48x72), map-farmhouse.png (Pruitt farmhouse, 72x72), map-oak.png (big old oak, 48x48).
- Later steps (barn inside, cremini, golden oyster, hen of the woods) get their own requests then.
