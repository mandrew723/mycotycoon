# Build brief · Hush Island (Q-84)

Part one, the shore, is **built as a test start** (game v0.58.0, 23 Dec 2026): add `?test` to the game address, go to page 2, and pick Hush Island. Players can't reach it any other way yet. The readable plan, with the reasoning, is at https://claude.ai/artifact/B6wDfrPa3awdgeZzbeP8DV

## Decided ✅ (Andrew, 1 Jan 2027), built in v0.84.0
The island is now played in **trips**, and the shore is trip one: wake all three knots, and only then get the pink oyster. Trip two, the mainland goalposts, and the outline of all six trips are in `build-brief-island-2-meadow.md`. This replaces "the first knot gives the pink oyster, the second gives the king oyster" (25 Dec).

## Decided ✅ (Andrew, 24 Dec 2026, after playing the first days)
- The island is a whole new way to play, so the game must **guide the player through how it works and what the goal is**.
- The island's job is to **transform the mainland's economy**. No new mainland levels.
- A bigger economy is not just more mushrooms or more money. **The towns the player already knows come back to life.** Late-game money changes the towns and their people.
- Each island mushroom transforms one town, and brings a change you can see, something new to do, and a big project to pay for. **Saltmere is first, as the test.**

🟡 Claude's match, not decided: pink oyster = Saltmere (Tess's café becomes a destination, harbour lights, visitors), king oyster = Cinder Ridge (the lodge fills up, the old main street reopens), beech = Hollis Bend (Gus ships beyond the valley), reishi = Port Bellows (the apothecary becomes a small clinic), orange cordyceps = Fernhollow (the old mill runs again). Nicer-looking grow buildings are a reward along the way, not the main thing.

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

- **A guided start (v0.63.0).** The goal comes first: the view glides to the nearest knot, and a note says what waking it is for. Then one new idea a day: day 1 planting only, with an arrow over the thing to tap; day 2 the other two mushrooms; day 3 the Hush, which is quiet until then; day 4 working by hand. Buttons stay hidden until they've been explained. A sign at the edge of the screen shows the way to the next knot, and tapping Knots shows the goal and how far along you are.
- **Planting.** Pearl oysters eat fallen logs, wine caps eat dry leaves (the fast one), and shaggy manes crack hard ground. Threads creep outward each night. A big enough meal earns starters back.
- **The Hush.** Each night the grey takes the thinnest and furthest new ground, 3 squares up to 12, then it ebbs. The squares are marked in violet all day. Stones, or filling in around a square, protect it. It never takes ground you had when a knot last woke.
- **Effort.** 6 a day at first, 8 after two knots: plant 1, ring with stones 1, carry water 2, haul a log or break hard ground 3, settle a new mushroom 2, water it 2, feed it 1 plus a starter.
- **Knots.** Three. 🟡 The west knot needs 4 green squares touching it, the east and north knots 6 (v0.84.0). Each gives a journal page and one starter of each kind, and makes everything joined to it yours for good. The Hush takes 2 more squares a night for each knot awake.
- **New mushrooms, one at a time** ✅ (Andrew, 25 Dec and 1 Jan). The pink oyster shows itself when all three shore knots are awake. 🟡 The first two knots each give a journal page, one starter of each kind, and one more effort a day, for good. Settle the new mushroom on the ground it likes (eaten logs or leaves), then look after it: each stage it wants water (rain does that for free) or a starter to feed on, and it only grows on nights it got it. The Hush is gone by then, so it takes 3 stages.
- **Badges** for the fewest nights on this trip: 🟡 Gold 18, Silver 28, Bronze. Shown when the last knot wakes; not yet on the Badges page.
- **Supply boat.** 4 starters every third morning. A kind is on offer once 6 packs of its cousins are growing at home (oysters, cremini, lion's mane). The mix is picked at your boat. Anyone who has run out of a kind gets one free, and after 10 nights without waking a knot the boat brings extra, so nobody gets stuck.
- **Pay.** $100 for each night something grew, up to 7 nights a trip.

**Checked by simulation (v0.84.0):** a strong computer player wakes the shore in 11 to 16 nights, a medium one in 10 to 19, and a careless one in 19 to 56. Nobody got stuck.

## The mushroom lab: pink oyster, as built (v0.63.0) 🟡
Words and numbers are in `src/data/lab.json`, rules in `src/game/lab.ts`, and the screen is `openLab()` in `MapScene.ts`.

- **It opens** in the empty cottage by the Port Bellows dock the day you carry the pink oyster home. A card points to it.
- **Study:** $1,000 and 3 kg of oysters you grew, then one night. **Notes:** $2,500, with 4 free kits. Then pick one at grade A. **Buyers:** $1,500, which opens Saltmere and the co-op, and Tess's plate.
- **The crop:** $22 for 100 g on the day it's picked, 35% of that the next day, gone after a day and a half. Fast, two harvests, 25% heavier in the heat. About $8 a spot a day.
- **Tess's pink plate:** 500 g by Tuesday, picked that same day, at 1.8 times the price. One a week.
- **Goal:** sell 5 kg on the day it's picked, for the Tickled pink badge (planned as 10 kg, halved).
- **Back to the island:** once you've grown one at grade A, you bring 3 pink starters each time you row over (once a mainland day). They eat both dry leaves and fallen logs, 2 squares a night. The supply boat can carry more once 6 packs grow at home. This replaces the "wet ground" idea, so it's useful on the shore straight away.
- The king oyster's project isn't built. Once you bring one home, the lab says so.

## The rest of the lab (plan only) 🟡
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
3. ✅ The lab with the pink oyster (v0.63.0). ✅ **Saltmere comes back to life** (v0.65.0, `build-brief-saltmere.md`). Next: the king oyster with Cinder Ridge.
4. The self-running land and the boat (`build-brief-land-automation.md`). This is what lets real players sail. The boat costs $25,000 (Q-83).
5. The young forest (beech, reishi), the dark hollow (cordyceps; the five made-up mushrooms from the mine each get a job), and the heart.

Names in the save file: `s.island` (this brief), `s.islandSighted` (the day the island was seen) and `s.cave.harvested` (the deep chamber).

## Art (✅ ChatGPT's pictures #115 to #119 fitted 25 Dec, v0.63.0; keep file names and sizes)
- `map-lab` 48x48: the cottage by the dock turned into a lab. `mush-pink-oyster` 48x48, and `pink-oyster-stages` 240x60 (4 frames, same order as the golden oyster's). The stand-ins are recoloured from the blue cottage and the golden oyster.
- `island-tiles` 480x24, 20 frames of 24x24: dry leaves x3, hard ground x3, fallen log, dead tree, grey rock, grey sand, grey sea x2, then alive: grass x3 (plain, flowers, tall), tree, rock, sand, sea x2.
- `island-knots` 144x48, 3 frames: sleeping stump, awake stump with a face, the mother root.
- `island-finds` 32x16, 2 frames: pink oyster, king oyster. `island-tent`, `island-boat`, and `island-bird` (2 frames of 16x16).
