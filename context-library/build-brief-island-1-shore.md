# Build brief · Hush Island (Q-84)

Part one, the shore, is **built as a test start** (game v0.58.0, 23 Dec 2026): add `?test` to the game address, go to page 2, and pick Hush Island. Players can't reach it any other way yet. The readable plan, with the reasoning, is at https://claude.ai/artifact/B6wDfrPa3awdgeZzbeP8DV

## Decided ✅ (Andrew, 23 Dec 2026)
- The island is **asleep, and you wake it** by planting mushrooms in the ground. Money buys nothing there.
- While you're away, **the mainland pays a set amount and nothing can go wrong**: its calendar stands still.
- You find **your uncle's old camp and journal**, which explain why he left you the cabin.
- **The mainland supplies the island** with starters. The load is the **same size whatever your farm**; a bigger farm gives you **more choice** of what's in it.
- It must be **hard work from the moment you land**. A player who has finished Cinder Ridge is used to working for a goal.
- **What you discover goes home.** New mushrooms combine with the current economy and bring new abilities, goals, and badges to the mainland, through a mushroom lab that late-game money pays for.
- Raising the new mushrooms takes **a compelling amount of time**, with enough to do at each step to pull the player on to the next one.

Everything else here is 🟡: the name Hush Island, all words and numbers, the three starters, the Hush, effort, the badges, and the five new species.

## The shore, as built 🟡
All numbers, words, and the map are in `src/data/island.json`. Rules are in `src/game/island.ts`, and the screen is `src/scenes/IslandScene.ts`.

- **Planting.** Pearl oysters eat fallen logs, wine caps eat dry leaves (the fast one), and shaggy manes crack hard ground. Threads creep outward each night. A big enough meal earns starters back.
- **The Hush.** Each night the grey takes the thinnest and furthest new ground, 3 squares up to 12, then it ebbs. The squares are marked in violet all day. Stones, or filling in around a square, protect it. It never takes ground you had when a knot last woke.
- **Effort.** 6 a day: plant 1, ring with stones 1, carry water 2, haul a log or break hard ground 3, settle a new mushroom 2, water it 2, feed it 1 plus a starter.
- **Knots.** Three. Each wakes when enough living squares touch it, gives a journal page and one starter of each kind, and makes everything joined to it yours for good.
- **New mushrooms.** The first knot gives pink oyster, the second gives king oyster. Settle one on the ground it likes (eaten logs, cracked hard ground), then look after it: each stage it wants water (rain does that for free) or a starter to feed on, and it only grows on nights it got it. On new ground it takes 5 stages, but the Hush can reach it, which costs one stage. On ground that's yours for good it takes 8.
- **The last knot waits** until both new mushrooms have been grown.
- **Badges** for the fewest nights: Gold 19, Silver 25, Bronze. Shown at the end only; not yet on the Badges page.
- **Supply boat.** 4 starters every third morning. A kind is on offer once 6 packs of its cousins are growing at home (oysters, cremini, lion's mane). The mix is picked at your boat. Anyone who has run out of a kind gets one free, and after 10 nights without waking a knot the boat brings extra, so nobody gets stuck.
- **Pay.** $100 for each night something grew, up to 7 nights a trip.

**Checked by simulation:** a careful planner always finished, usually in 18 to 28 nights (a few runs on a small farm took 32 to 43). Resting without planting never wins, and neither does planting at random without looking after the new mushrooms.

## The mushroom lab (plan only) 🟡
Wren runs it in Port Bellows. Each species has three steps: study it (cash plus kilos you already grow), learn to grow it (first packs, then one grade A harvest), and open its buyers (launch, then the first delivery). Afterwards the supply boat can carry it, and it does a job in the next part of the island.

| Species | Found | Opens at home | Study + grow + buyers | Uses up | Goal and badge | Island job |
|---|---|---|---|---|---|---|
| Pink oyster | Shore | Same-day selling: double on the day it's picked, little after. Tess's weekly pink plate | $1,000 + $2,500 + $1,500 | 3 kg oysters | Sell 10 kg on the day picked: Tickled Pink | Wet ground |
| King oyster | Shore | Still racks (one rack with its air off). Bea's forest scallops | $1,000 + $3,000 + $2,000 | 5 kg cremini | 5 of Bea's scallop orders: Long Live the King | Pushes through roots |
| Beech | Young forest | Hot pot box: beech, enoki, and nameko from the cannery | $1,500 + $3,500 + $2,500 | 5 kg enoki or nameko | 50 boxes: Boxed In | Slow, but the Hush can't take its ground |
| Reishi | Young forest | Tincture bench. Grows on logs at Fernhollow, sold at the apothecary. Folklore only, no health claims (`03c`) | $1,500 + $4,000 + $3,000 | 5 kg shiitake | 40 bottles: Bitter Success | Eats old stumps |
| Orange cordyceps | Dark hollow | Mail orders beyond the coast, for a tonic with lion's mane and reishi | $2,000 + $4,500 + $3,500 | 5 kg lion's mane | 10 mail orders: Long Way From Home | Lights the way to the heart |
| The Humongous Fungus | Heart | Shows every secret foraging spot. Can't be farmed or sold | Nothing | Nothing | Wake the island: You've Been Standing on It | None |

Bigger goals: Bea's island table (all five, grade A, in one week), all five sold in one day, 100 products shipped by mail, and $25,000 cleared in 30 days after wages and kits.

**Money check (rough math from the economy thread, 23 Dec, not full games):** the total is $37,000. With a $25,000 boat, a careful player sails around day 147 and finishes all five around day 270 with $250 to $5,100 left; casual, day 302 to 309; the best optimizer, day 205 to 236. Cash piles up again afterwards (careful: $34,000 to $42,000 sixty days later), so the end needs **one thing to buy again and again** whose price rises each time. New crops should earn $8 to $12 a spot a day, and each needs a buyer who takes at least a rack's daily harvest. Give any new wild species a market limit in `towns.json`.

## Build order
1. ✅ The shore, as a test start.
2. After Andrew plays it: tune, then paint the art (requests below).
3. The lab, with pink oyster and king oyster and their buyers, goals, and badges.
4. The self-running land and the boat (`build-brief-land-automation.md`). This is what lets real players sail. The boat costs $25,000 (Q-83).
5. The young forest (beech, reishi), the dark hollow (cordyceps; the five made-up mushrooms from the mine each get a job), and the heart.

Names in the save file: `s.island` (this brief), `s.islandSighted` (the day the island was seen) and `s.cave.harvested` (the deep chamber).

## Art needed (stand-ins are in the game; keep file names and sizes)
- `island-tiles` 480x24, 20 frames of 24x24: dry leaves x3, hard ground x3, fallen log, dead tree, grey rock, grey sand, grey sea x2, then alive: grass x3 (plain, flowers, tall), tree, rock, sand, sea x2.
- `island-knots` 144x48, 3 frames: sleeping stump, awake stump with a face, the mother root.
- `island-finds` 32x16, 2 frames: pink oyster, king oyster. `island-tent`, `island-boat`, and `island-bird` (2 frames of 16x16).
