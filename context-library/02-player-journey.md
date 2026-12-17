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

**New-player guide ✅ (Andrew, 17 Dec):** a first-time player is walked through the simple mechanics when a new game starts. ✅ Tips are plain notes, not a character. 🟡 First version (game v0.21, pending playtest): one small tip card at a time, with a glowing frame and arrow on the button it means. It moves on by itself when you do the thing: open the kit, wait while it's sealed (Go outside or Skip days), Mist and Fan, the daily routine, harvest when Ready!, sell at the market, then a short wrap-up. One-off tips for the first walk outdoors and the first mold. Tips never stop the clock, "Skip tips" turns them off for that game, and games started before the guide never see it. Words in `src/data/guide.json`.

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

## Story and characters ✅
✅ There is a storyline. It sets the tone but isn't critical to gameplay: players who skip dialogue can still play fine.

### Premise ✅ (Andrew, 1 Dec)
The player is **burnt out from working for "the man."** Out of the blue comes a unique opportunity: an **inherited cabin on some land** near the quaint town of **Port Bellows**. They move there to start over, and mushrooms become the new life. (A mix of the earlier "inheritance" and "fresh start" ideas.)

🟡 Open to develop: who left the cabin and why, what's on the land (woods, a creek, an old shed?), and whether a long-term goal like the legendary mushroom hint gets folded in.

### Port Bellows 🟡
A small, quaint town: the hub for shops, the market, suppliers, and recurring characters. Details (coastal? a harbor, given "Port"?) to workshop.

### Characters 🟡
✅ **Wren**, a retired forager in Port Bellows, is the expert who confirms wild finds.
Recurring characters introduce new mechanics naturally: a mentor (an old forager, maybe the expert who confirms finds), a neighbor, a chef, a market vendor, a rival grower.
