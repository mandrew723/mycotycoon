# Build brief · Hollis Bend step 3: the big barn, cremini and golden oyster

Written 18 Dec 2026 by the design lead (Opus thread "Add depth and build Hollis Bend") for a Sonnet build thread. Build this **after the townsfolk PR (#36) is merged** (it is stacked on #34). Plan doc: https://claude.ai/artifact/UEmH32aAdcyHiHLCaLGA8x

Repo `mandrew723/mycotycoon`, branch from latest `main`. Follow CLAUDE.md: numbers in data files, build + play on desktop and phone sideways, PR with plain summary and preview link. Next minor version after #36.

## Decided ✅
- The barn is **bought outright from the Pruitts** (Andrew, 18 Dec). No rent.
- The barn has **levels 1 to 5**; each level adds a rack. It is the big money goal and money sink of this chapter (plan approved 18 Dec).
- Gear for it is sold at the general store, the Fernhollow co-op and the Hollis feed & seed, **not** at the barn (one shop rule, Q-53). The barn and its levels are bought at the barn on the map (they're the building).
- Picking and mold stay by hand (or by hired staff), as everywhere.

## Why this matters (pacing goal)
Today everything costs about $5,000 in total. The barn alone should cost about **$7,800** across its five levels, so it carries the player from about hour 2.5 to hour 5 or 6. Each level should feel like a visible step up (another full rack of trays), and the grocer's no-limit crates are where the extra harvest goes.

## 1. Buying the barn and its levels (`soldAt: "barn"` items in economy.json)
- The map object `hollis-barn` (now a note) gets an action `barn`, like `openLoft()` / `openLogYard()`.
- **You must be certified** (`towns.hollisbend.certified`) to buy. Before that, June Pruitt says something like: "We'd sell the barn to a grower, but only a certified one. The county's strict about food out here."
- Items (all 🟡):
  | id | name | price | adds |
  |---|---|---|---|
  | barn_buy | The big red barn | $1,500 | room `barn`, 8 tray spots |
  | barn_level2 | Barn level 2: second rack | $800 | room `barn2`, 8 spots (requires barn_buy) |
  | barn_level3 | Barn level 3: hayloft rack | $1,200 | `barn3`, 8 spots (requires level 2) |
  | barn_level4 | Barn level 4: the old stalls | $1,800 | `barn4`, 8 spots |
  | barn_level5 | Barn level 5: the milking parlour | $2,500 | `barn5`, 8 spots |
- The barn screen title shows the level: "The big red barn · level 3 of 5". "Go inside" button like the loft.

## 2. The barn rooms (rooms.json)
- `barn` … `barn5`, `town: "hollisbend"`, `place: "the barn"`, short names "Barn", "Barn 2" … "Barn 5", `cols: 4`, `cleanMinutes: 60`.
- **Hot, dry valley:** `dryFactor: 1.4` (dries faster than the cabin; gear matters here).
- **Bigger buildings, bigger risk:** `spread.mode: "room"` like the shed, but a little stronger (`neighbourChance: 0.35`). Still always a one-day spot first, never instant ruin.
- Room background: reuse the shed rack art until the barn art arrives.
- Hired staff: add the barn rooms as a place they can work, the same way the shed, loft and log yard work in `staff.json` `places`.

## 3. Cremini (and portobello), barn only
Real: cremini are young brown button mushrooms grown on compost trays; left longer, the same mushroom opens into a portobello.
- New species `cremini` in species.json: `rooms` = the five barn rooms. First guesses: colonize 9 days (compost and casing), pin 2, fruit 3, rest 3, **3 flushes**, base yield **800 g** per tray (trays are big), `flushYield` [1, 0.6, 0.4]. Humidity good line about 75, likes fresh air.
- Shop (one shop rule, sold everywhere once you own the barn): "Cremini growing notes" guide $80, "Cremini compost tray" kit $18.
- Price: **$9 per 100 g** (cheap and common; the money is in volume). Demand at the markets is small (Port Bellows max 600 g, Saltmere 400 g, Fernhollow 400 g); the grocer takes any amount.
- **Portobello:** when a cremini tray is Ready, picking it the same day or the next gives cremini. If you leave it **2 more days**, the caps open and the harvest is **portobello** instead: worth **$14 per 100 g** and 20% heavier, but each day it waits it has a bit more mold risk, and one more day after that it is overripe (normal overripe rules). Sold as its own mushroom (own catalog card, `mush-portobello`). A clear "wait for more money, at a risk" choice.

## 4. Golden oyster (bag kit, any bag room, best in the heat)
Real: a bright yellow oyster mushroom that loves warm weather and is very fragile.
- New species `golden_oyster`, grows in every bag room (cabin, tent, shed, loft; not log yard; yes barn). Fast: colonize 3, pin 1, fruit 2, rest 2, 2 flushes, 260 g.
- **Heat bonus** (the opposite of blue oyster's `coolBonus`): picked on a day at or above **75°F**, the harvest is 25% heavier. Put it in data as `warmBonus { minTempF, yieldFactor, text }`.
- **Spoils fast:** reuse the melt rules (like shaggy mane in forage.json `melting`): full price for **24 hours** after picking, then down to 40%, gone after 48 hours. Sell it the same day, or the next morning at the latest.
- Shop: "Golden oyster guide" $40 (needs the certificate: "the grocer asked for them"), kit $12; also a home-made bag species (add to homemade.json `species`) with spawn $5.
- Price $14 per 100 g. Demand: Port Bellows 600 g, Saltmere 600 g, Fernhollow 400 g; grocer any amount.

## 5. Barn gear (economy.json, `room`/`rooms` = barn rooms, requires barn_buy)
| id | name | price | does |
|---|---|---|---|
| barn_mister | Barn misting line | $150 | keeps humidity up (autoHumidity), all barn racks |
| barn_fans | Big barn fans | $90 | fresh air (autoFreshAir), all barn racks |
| barn_climate | Barn climate system | $260 | both jobs, all racks (cheaper than buying both) |
| barn_scrubber | Barn air scrubber | $300 | mold half as likely in the barn (`moldFactor` 0.5) |

## 6. Hooks and fairness checks
- Each level should be affordable in a few game days of good barn harvests, not instantly: tune so level 2 takes about 6 to 10 game days after buying the barn.
- The grocer's crates make cremini pay; without the barn, cremini isn't available, so early markets aren't flooded.
- Portobello and golden oyster both give a "pay attention for more money" choice, not a chore.

## Not in this build
Grocer weekly contracts and streaks, hen of the woods on the old oak, town levels (Q-55): those are step 4. Levels for the shed, loft and log yard: step 5. Home-made cremini trays from compost: a later idea, ask Andrew first.

## Library updates when built
`02-player-journey.md` (Hollis Bend build note: step 3), `04-systems.md` (barn, levels, cremini/portobello, golden oyster, barn gear), `03a-real-species.md` and `species-roster.csv` if cremini/portobello/golden oyster rows need GROW/SELL updates, `README.md` changelog. Both copies (shared folder and Andrew's Mac).

## Art requests for the ChatGPT brief (next free numbers after #52)
- `barn-rack.png` (barn inside with a rack of 8 compost trays, same size and layout as `shed-rack.png`).
- `grow-trays.png` (compost tray frames, same frame layout as `grow-bags.png`).
- `cremini-stages.png`, `golden-oyster-stages.png` (same frame order as `pearl-oyster-stages.png`).
- `mush-cremini.png`, `mush-portobello.png`, `mush-golden-oyster.png` (48x48 catalog cards).
