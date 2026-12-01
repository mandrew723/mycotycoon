# 04 · Systems

A "system" is a set of rules the game runs on. Each one below is a skeleton: what it does, its parts, and the questions it raises.

## 4.1 Growing (the heart of the game) 🟡
Real cultivation, simplified into game steps:

1. **Start culture.** Get the mushroom's "seed": spores, a culture, or a store-bought kit.
2. **Make spawn.** Grow the culture on grain. (Unlocked after Stage 1.)
3. **Prepare substrate.** Mix the spawn into its food: straw, sawdust, logs, coffee grounds, compost.
4. **Colonize.** The batch sits somewhere warm and dark while white fuzz (mycelium) spreads. Player mostly waits and watches for mold.
5. **Fruit.** Move it to fruiting conditions: humidity, fresh air, some light. Tiny "pins" appear.
6. **Harvest.** Pick at the right moment. Too early = small. Too late = lower quality.
7. **Flush again.** Most batches give 2–4 harvests before they're spent. Spent substrate can become compost (nice recycling loop).

**Conditions the player manages:** temperature, humidity, fresh air, light, cleanliness.
❓ Q-13 How hands-on should this be? Mini-games (misting, cleaning) vs. setting dials and waiting?

## 4.2 Contamination and problems 🟡
- Mold (green, black), bacteria, pests (fungus gnats), drying out, too little fresh air (long leggy mushrooms).
- **Cleanliness score** per batch: better technique and equipment = lower risk.
- Every problem has a visible sign, so players learn to spot it.
- Failure should teach. The game explains what went wrong.
- ✅ **Risk matches reward.** Early on, contamination barely hurts (lose one cheap kit). As the business grows, it hits harder: a whole grow room, a missed restaurant order, a reputation hit. 🟡 Bigger farms get better tools to manage that risk (separate rooms, lab gear, staff who catch problems early) so it stays fair.

**🟡 First version, built for playtesting (1 Dec, game v0.4).** Not confirmed by Andrew yet. Numbers live in `src/data/contamination.json`.
- **Shelf cleanliness** (0 to 100%) drops about 20% a night, and faster when overripe mushrooms drop spore dust. A new **Clean** button wipes it back to 100%; it costs 30 minutes of the clock.
- **Mold risk tonight** is always shown in words (Low / Medium / High) with the reason, e.g. "dirty shelf" or "wet caps". A sealed bag lowers the risk.
- Two contaminants so far: **green mold** (comes from a dirty shelf) and **bacterial blotch** (comes from caps left dripping wet).
- **Always a warning first.** Mold shows up as a spot in the morning report and on the bag. Tap **Cut out** that day and the kit is saved (a small quality hit). Ignore it, and it spreads overnight and the kit is ruined. Then **Throw out** frees the shelf, and a fresh kit is free.
- Every loss explains the lesson ("Green mold loves a dirty shelf...").
- Rough odds: cleaning every day or two, a spot shows up about once every 3 to 7 kits. Never cleaning, about one spot per kit.
- Only the "one kit" level of risk exists now. Bigger levels (whole room, orders, reputation) come with bigger grow spaces.

## 4.2b Barriers and costs ✅ (details 🟡)
Andrew's direction: everything comes at a cost. Barriers should be high both to **cultivating** rare mushrooms and to **reaching the markets** that buy them.

**Cultivation barriers 🟡:** expensive equipment (pressure cooker, flow hood, climate control), rare cultures that must be found or bought, long grow times, higher contamination risk, more space and electricity, skill levels required to even attempt.

**Market progression ✅:**
- The game should **naturally prepare the player** for each new market (orders, characters, and goals that build the skills and reputation it needs).
- An **optional "buy your way in"** shortcut also exists (e.g. pay for a premium stall, a distributor, or a certification upfront).
- Players can grow **horizontally** (run several farmers' markets) or **vertically** (use each market as a stepping stone to the next). Both should be viable paths.

**Market barriers 🟡:** markets unlock in steps, each with an entry cost and a requirement. Examples: market stall permit fee; restaurants need a reputation score and a proven reliable supply; specialty shops need packaging and a food-safety certificate; collectors and high-end buyers must be met through events or contacts. You can grow something rare and still have nowhere to sell it yet.

**Balance rule 🟡:** the reward for a rare success must clearly beat its cost, so the risk feels worth it.

## 4.3 Knowledge and skills 🟡
- A **Mushroom Journal**: species pages fill in as you discover, grow, and master each one.
- **Skill levels** (e.g. Cleanliness, Cultivation, Business) that improve by doing.
❓ Q-14 Should progress be unlocked mostly by money, by knowledge/experience, or both?

## 4.4 Space and equipment 🟡
- Spaces: counter → closet → spare room → shed → container → warehouse.
- Equipment examples: spray bottle, tubs, humidifier, fan, thermometer, grow tent, shelving, still-air box, pressure cooker, flow hood, climate controller, packaging station.
- Each upgrade makes a condition easier to control, or lets you run more batches.

## 4.5 Economy and selling 🔒 (mostly LATER, Stage 3+)
- **Rarity pricing ✅:** rarer = much higher price, but fewer buyers who can access it.
- **Currency:** ❓ Q-15 Just money, or also something like reputation/stars?
- **Costs:** supplies (substrate, grain, bags), electricity, rent for bigger spaces, staff wages.
- **Sales channels (unlock over time):** friends and neighbors → farmers' market → restaurants → weekly subscription boxes → shops → wholesale.
- **Prices** depend on species, freshness, quality, and demand.
- **Products:** fresh, dried, grow kits, maybe sauces or seasonings. 🟡 Avoid medicinal/health claims for products like reishi; keep it about cooking.
- **Orders and contracts:** "Chef Rosa wants 3 kg of lion's mane by Friday."

## 4.6 Staff and automation 🔒 LATER (Stage 5)
Hire helpers to handle chores so the player can focus on bigger decisions.

## 4.7 Foraging 🟡
The opening activity, and an ongoing source of rare finds. ✅ Finding a rare mushroom in the wild must feel richly rewarding (money, journal entry, possibly a new culture to grow from). 🟡 Rarer finds need better locations, seasons, weather, or forager skill.
✅ **Find before you grow (fantastical):** a fantastical mushroom can't be grown until the player finds it in the wild at least once. The first find gives the culture to grow it from. In the journal, each fantastical species sits next to its real parent.
⚠️ **Safety note (important):** Real wild mushrooms can be deadly and have toxic look-alikes. The game should not teach real-world identification as if it were reliable. 🟡 **GUESS:** Use clearly gamified foraging, plus an in-game reminder never to eat wild mushrooms without an expert. ❓ Q-16 (reminder part still open)

✅ **Identifying finds (Andrew, 1 Dec):** wild finds come home **Unconfirmed**. Early on, an expert character must confirm them before you can sell. Later, getting the **field guide** book lets you identify finds yourself through an ID puzzle; a wrong ID that gets sold costs a lot of reputation. Full detail: `03-mushroom-species.md` section 5.

## 4.8 Saving, settings, accessibility 🟡
Auto-save. Pause anytime. Colorblind-friendly signals for mold (don't rely only on color). Readable text sizes.

## 4.9 Time ✅
- A clock ticks during the day (updated after playtesting, 1 Dec). Sleeping ends the day.
- ✅ **Things to do between care tasks** (Andrew, 1 Dec). Each one uses clock time. All of them should exist as options, even if some are built later:
  1. **Forage walk:** explore the woods for wild and rare finds.
  2. **Visit Port Bellows:** chat with townsfolk, pick up tips, move the story along.
  3. **Prep the next batch:** get substrate and spawn ready ahead of time.
  4. **Tend the compost:** turn spent substrate into compost (the recycling loop).
  5. **Odd jobs in town:** small tasks for pocket money, useful early before mushrooms sell.
- 🟡 To decide: how long an in-game day lasts in real minutes, and whether shops and markets have opening hours.
