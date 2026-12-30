# 02 · Player Journey

The story of how a player goes from knowing nothing to running a business. Each **stage** unlocks new tools, species and ideas, and teaches one main lesson.

| Stage | Name (🟡) | Where you grow | Main lesson | Money? |
|---|---|---|---|---|
| 0 | **The Walk** | The woods (foraging) | Mushrooms are amazing and varied | No |
| 1 | **First Flush** | Kitchen counter, a grow kit | Mushrooms need humidity, fresh air, and patience | No |
| 2 | **The Hobbyist** | Closet / spare room, tubs and bags | Clean technique beats contamination | Gifts, trading with neighbors |
| 3 | **Side Hustle** | Garage or shed, shelving and a grow tent | Some customers want specific things | First sales: farmers' market stall |
| 4 | **Small Farm** | Converted shed or shipping container | Scaling up, scheduling, consistency | Restaurants, subscriptions |
| 5 | **MycoTycoon** | Warehouse or barn farm | Running a business: staff, brand, products | Shops, wholesale, product lines |

## Grow-space tiers ✅ (Andrew approved the [progression plan v1](https://claude.ai/artifact/8qHoM36kPpfeTnfQUL5FhS), 2 Dec; costs 🟡)
The stages above are the story arc. These tiers are where you actually grow, and each one sells gear that takes over a hand chore.

| Tier | Where | Bags | What it adds | New risk | Rough cost 🟡 |
|---|---|---|---|---|---|
| 1 · Kitchen counter (built) | Cabin counter | 1 to 2 | Hand care, first harvest, first sale | Lose one cheap kit | $10 kits, $20 tent, $35 2nd spot |
| 2 · The shelf | Cabin shelving rack | up to 4 | Humidifier, timer fan, blue oyster, first town order, foraging journal | Still one bag at a time | Rack $60, humidifier $40, timer fan $30 |
| 3 · The grow tent | Spare room | up to 8 | Climate controller, lion's mane, weekly orders | Shared air: ignored mold can jump to the next bag | Tent $150, controller $120 |
| 4 · The old shed | Outbuilding on your inherited land | 20+ | Repair in stages, racks, clean-room door and air filter, first restaurant buyer | Whole-room outbreak; missed restaurant order costs reputation | Repairs $400 to $600 in stages |
| 5 · MycoTycoon | Barn or warehouse | many | Staff, brand, products | Business-sized | 🔒 later |

- ✅ The old shed is a start. Think bigger later (tycoon scale), but within the cozy spirit.
- ✅ Foraging is always an option, at every tier.

## Stage details

### Stage 0 · The Walk 🟡
The game opens in the woods. A friendly guide character shows the player a few mushrooms. The player **chooses which mushroom they want to try growing first** (this is the "choose your mushroom" moment from the pitch). ❓ Q-06

## The world ✅ (details 🟡)
- ✅ The player **walks around a world**: woods, your home, the town, markets, suppliers.
- ✅ **Fast travel is the default** to places you've already discovered or bought.
- ✅ **The first trip to any new place is on foot**, so discovering it feels earned. Fast travel unlocks after that.
- 🟡 **Recommendation:** Foraging spots stay walk-around areas, because walking is where rare finds happen. Fast travel gets you to the edge of the woods, not to the mushroom.
- ✅ Foraging continues all game as a source of rare finds (answers Q-07).

### Stage 1 · First Flush 🟡
A beginner-friendly grow kit (likely oyster mushrooms). Teaches the basic care actions. Nearly impossible to fail. Ends with the first harvest and a "you did it" moment.

**New-player guide ✅ (Andrew, 17 Dec):** a first-time player is walked through the simple mechanics when a new game starts. ✅ Tips are plain notes, not a character. 🟡 First version (game v0.21, pending playtest): one small tip card at a time, with a glowing frame and arrow on the button it means. It moves on by itself when you do the thing: open the kit, wait while it's sealed (Go outside or Skip days), Mist and Fan, the daily routine, harvest when Ready!, sell at the market, then a short wrap-up. One-off tips for the first walk outdoors and the first mold. Tips never stop the clock, "Skip tips" turns them off for that game, and games started before the guide never see it. Words now in `src/data/milestones.json` (v0.35.0, see `milestones.md`). ✅ **Milestones (Andrew, 20 Dec):** after each important step a card says well done and points to the next step or building, and the first walk into each town shows a welcome to its buildings. Full running list: `milestones.md`.

### Stage 2 · The Hobbyist 🟡
The player makes their own batches instead of buying kits. Contamination appears as the first real challenge. New species unlock by reading, experimenting, or meeting people.

### Stage 3 · Side Hustle 🟡
The moment "the hobby needs to earn money." Something nudges the player: costs rising, a friend asking to buy some, a market stall opportunity. ❓ Q-08
First customers, first prices, first profit.

### Stage 4 · Small Farm 🟡
Bigger space, more batches at once. Orders with deadlines (e.g. a restaurant wants 5 kg of lion's mane every week). Equipment upgrades matter.

### Stage 5 · MycoTycoon 🟡
Hire helpers, build a brand, sell products (dried mushrooms, grow kits of your own).

**Late game ✅ (Andrew, 13 Dec):** by now the player is **a business owner who sometimes explores**. Running the business is the main activity; foraging trips and rare-species projects are the treats in between.
**No ending ✅ (answers Q-09):** the game goes on forever. 🟡 It still needs long-term goals so "forever" doesn't turn into bigger numbers (being brainstormed).
**How the business grows ✅ (Andrew, 13 Dec):** mainly **outward to new towns** (your mushrooms sell in every town on the coast), with **your own brand** as the secondary goal (dried packs, grow kits, teas on shop shelves).
**Capacity grows forever ✅ (Andrew, 13 Dec, answers Q-33):** both ways, each with its own job.
- **Upgrade what you own, with no cap.** Every grow house has levels (more racks, better air, clean room, automation). Each level costs more and adds a little contamination risk, and the building visibly grows.
- **New buildings come with new towns.** Each town's climate suits different mushrooms, so a new grow house means new species, not just more of the same.
- **Demand is the real limit.** Extra capacity only pays if towns, customers and contracts are buying, so you expand markets first and upgrade to keep up.
🟡 **Towns as chapters (suggestion):** each new town brings a market with one gate to get in (permit, reputation or certificate), a new climate, a building to buy, and one signature rare mushroom. After the chapters, "forever" continues through rotating contracts, seasonal festivals, the journal and the white truffle hunt.
✅ **Chapter 2: Saltmere (Andrew, 16 Dec: "build Saltmere as pitched").** Started because a fully kitted shed and cabin left nothing to work toward. Saltmere is the harbour town up the coast road, where Marge's sister **Tess** runs a café.
1. **A goal you can see:** a Coast Road sign at the east edge of Port Bellows. The first trip is on foot; fast travel after that.
2. **The gate:** fill Tess's trial order (vouches for you), then buy a stall permit at the harbour market.
3. **The reason to go:** every market pays full price for only so much of each mushroom (see `04-systems.md` 4.5c), so a second market is how a bigger farm keeps paying.
4. **New building and mushroom:** an old net loft by the harbour (cool, damp sea air) grows chestnut mushrooms, which the café buys every week. King oyster later.
5. **Signature wild find:** shaggy manes on the headland. They melt into ink within hours, so you sell them fast.
Build order: (1) road, town, permit, market demand: built 16 Dec, game v0.16.0; (2) net loft and chestnuts: built 16 Dec, game v0.17.0; (3) headland with melting shaggy manes: built 17 Dec, game v0.19.0. Details and numbers 🟡.

✅ **Chapters 3 to 5: going inland (Andrew, 17 Dec: all three, in this order; answers Q-45 and Q-46).** Places, order and route ✅; buildings, species, gates and characters 🟡 (gates: Q-47). Andrew asked for at least three more places, not all on the coast. The pitch follows a real Pacific Northwest trip: coast, then mossy river forest, then farm valley, then mountains. Each step inland is farther, costs more and pays more. On the travel map they sit on one dotted line: Saltmere ··· **Port Bellows** ··· Fernhollow ··· Hollis Bend ··· Cinder Ridge.

| | Ch 3 · **Fernhollow** | Ch 4 · **Hollis Bend** | Ch 5 · **Cinder Ridge** |
|---|---|---|---|
| Look and feel | Mill village up the river in old, mossy rainforest; giant ferns, a waterwheel, rope bridge | Wide golden farm valley; oak groves, hazel orchards, red barns, a grain elevator | Mountain town on an old mining slope; pines, snow on the peaks, a fire-scarred ridge, a hiking lodge |
| Climate | Rains most days, deep fog: misting is easy, mold risk is higher | Hot, dry summers: things dry out fast, humidifiers matter | Cold, with snow; the mine stays the same all year, so weather doesn't matter inside |
| Building to buy | **Log yard** by the mill: logs grow **shiitake** (slow, long wait, then flush after flush) and **pioppino** | **Big barn**: the first tycoon-sized grow house; **cremini/portobello** by the crate, plus **golden oyster** | **Old mine tunnel**: cool and dark, grows cold-lovers **enoki** and **nameko** |
| Signature wild find | **Chanterelle** in the moss, with the toxic **jack-o'-lantern** look-alike nearby (an ID test) | **Hen of the woods** (maitake) on one old oak; it comes back to the same tree every year | **Morels** on the burned ridge, but only after rain; the top prize of the inland trip |
| Market | River co-op shop: steady, pays a little more for anything grown on logs | **Wholesale grocer**: buys huge amounts at a lower price (volume business) | **Lodge restaurant**: pays luxury prices for small amounts, loves rare finds |
| The gate | Wren's letter of introduction. ✅ Andrew, 20 Dec: earned by identifying 3 different wild mushrooms yourself with the field guide (was: 5 she confirmed) (rewards foragers) | A food-safety certificate: pay for it and pass a cleanliness inspection of your grow spaces (contamination skills pay off) | Chef's tasting: bring the lodge chef a rare wild find, then lease the mine |
| Character idea | Otis, the old mill keeper | The Pruitts, a farm family who rent you the barn | Bea, the lodge chef |
| Player hook | Logs are a "plant now, harvest for weeks" idle hook | First time numbers get big: crates, trucks, staff later | Long trek, rare treasures, best prices |

- ✅ Processing (tinctures, teas, dried packs) lives in an old cannery on the Port Bellows dock, not Hollis Bend (Andrew, 17 Dec; see `04d-processing-and-staff.md`). Hollis Bend's food-safety certificate could double as its kitchen licence.
- 🟡 Optional fantastical tie-ins (all benched now): Hen-ry the Eighth (maitake) at Hollis Bend, Chanterelle-o-Mine at Cinder Ridge's mine shafts.
- **Fernhollow build (17 Dec, PR #25, game v0.22.0, merged 17 Dec):** step 1 built: River Road sign north of Port Bellows, the map grows 20 rows north (river road, village, mossy woods); gate 🟡 = Wren's letter once 5 different wild species are confirmed, then a $350 co-op membership; Otis's river co-op is a third market (takes lion's mane best); mossy woods spots: chanterelle (60%), jack-o'-lantern (25%), hedgehog (15%). Step 2 built (PR #28, v0.24.0): the log yard behind the mill (members only, $600, second rack $350), shiitake logs (8 days to start, 5 harvests, $16/100 g) and pioppino logs (6 days, 3 harvests, $18/100 g), grown only there. Both merged 17 Dec with ChatGPT art #38 to #43. Numbers 🟡 in `src/data/towns.json`, `forage.json`, `economy.json`, `species.json`.
- **Hollis Bend build (18 Dec, game v0.29.0, step 1):** the valley map east of Fernhollow (new golden wheat and dry grass tiles), county office with the food-safety inspection ($400 once, 7-day wait if there is mold, no repeat charge), Hollis wholesale grocer (grown mushrooms only, 2 kg crates, 70% pay, no limit), feed & seed (same stock as the general store), the Pruitt farm, grain elevator, big red barn and old oak as notes only. Numbers 🟡. Not built yet: wandering townsfolk (Q-57), the barn, contracts, hen of the woods, town levels.
- **Hollis Bend build step 3 (18 Dec, game v0.31.0):** the big red barn is built: certified growers buy it from the Pruitts ($1,500) and add four more racks ($7,800 in all), with cremini (portobello if left two days), golden oyster and barn gear. Numbers 🟡. See `04-systems.md` 4.5c.
- **Hollis Bend build step 4 (19 Dec, game v0.32.0):** Gus's weekly grocer contracts with streak bonus, hen of the woods at the old oak every 28 days, town levels for every market town, plus a Goals page and badges that start on day 1 (see `04-systems.md` 4.5e). Numbers 🟡.
- ✅ **Hollis Bend plan (18 Dec, Andrew approved the plan and order, Q-56):** 1) the town: road past Fernhollow, food-safety certificate gate, wholesale grocer that buys by the 5 kg crate; 2) wandering townsfolk with hint lines (Q-57); 3) the big barn with levels 1 to 5, cremini/portobello and golden oyster; 4) grocer contracts with streaks, hen of the woods on one oak, town levels (Q-55); 5) levels for the shed, loft and log yard. Numbers and details 🟡. Plan doc: https://claude.ai/artifact/UEmH32aAdcyHiHLCaLGA8x
- 🟡 Benched places for later: **Larchmere**, an alpine lake resort (matsutake, gift shop); **Sulfur Springs**, a hot-springs spa town whose wellness shop buys reishi and cordyceps (fits the medicinal stage).

## Story and characters ✅
✅ There is a storyline. It sets the tone but isn't critical to gameplay: players who skip dialogue can still play fine.

### Premise ✅ (Andrew, 30 Dec: "Yes, lead with the ledger"; replaces 1 Dec)
The story is told through **money**. Your uncle sold mushrooms along this coast for thirty years and wrote every dollar in a ledger. It says he earned $214,306 and spent $214,301. He left you the cabin, one grow kit, and the $5. Where did it go? You hand in your notice in the city (one line; the burnt-out job is no longer the story) and take over.

- ✅ A new game opens on the ledger. 🟡 Two pages, under a minute, and skippable. On the second page you **name your business**.
- 🟡 His old pages turn up as you do what he once did: a first find, a first bag, a first sale, the glowing threads, an order, the street lamps, and money earned ($500, $1,500). Each has a dry joke, a true lesson, and $5 left over. They open by themselves in the cabin, one per visit, and stay in the Mycopedia's Ledger tab.
- 🟡 **Never say where the money went before Hush Island.** Early pages only hint: rope, spawn for more bags than he could hold, lamp oil. The $1,500 page says "the money was never lost. It was planted."
- 🔒 Pages for later towns, trade journeys, and monthly challenges come in later builds.

### Port Bellows 🟡
A small, quaint town: the hub for shops, the market, suppliers, and recurring characters. Details (coastal? a harbor, given "Port"?) to workshop.

### Characters 🟡
✅ **Wren**, a retired forager in Port Bellows, is the expert who confirms wild finds.
Recurring characters introduce new mechanics naturally: a mentor (an old forager, maybe the expert who confirms finds), a neighbor, a chef, a market vendor, a rival grower.

✅ **Cinder Ridge late game (Andrew, 22 Dec, Q-80):** licence and big delivery → lodge supplier → truffle rake → home barn and pig → Bea's truffle delivery → (to build) the mine, truffle oil, and her tasting menu.
Built 22 Dec (v0.53.0): the mine tunnel and gallery, morels and porcini, and the two new made-up mushrooms in the wild.
