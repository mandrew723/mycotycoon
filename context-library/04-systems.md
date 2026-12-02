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
✅ **Care taps (Andrew, 1 Dec, after playtesting):** Mist and Fan are always tappable and move the meters in small steps so the player can dial them in (pearl oyster: Mist +10% humidity; Fan +15% fresh air and -4% humidity). 🟡 Air now dries 3% and goes stale 4% an hour (was 4% and 6%) so two kits are less of a chore. Numbers in `src/data/species.json`.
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

## 4.4b Weather and forecast (first version built 🟡)
✅ **Andrew, 1 Dec:** misting and fanning depend on the weather, with a forecast for each of the next 7 days. Humidity, rain, wind and temperature are the main factors.
🟡 How it works now (numbers in `src/data/weather.json`):
- Each day is Sunny, Cloudy, Foggy, Rainy or Blustery, with a temperature (°F), outdoor humidity (%) and wind (calm, breezy, windy). Weather comes in spells (40% chance tomorrow repeats today).
- ✅ **Minor but real effect (Andrew, 1 Dec).** Dry outdoor air dries the shelf a bit faster; rain and fog slow drying (between 0.75x and 1.3x). Hot days (over 75°F) dry things 10% faster. Wind dries a little.
- Calm days make fresh air go stale 20% faster; windy days 20% slower; hot days 10% faster.
- Tap today's weather at the top (cabin or map) to see the 7-day forecast, with a tip per day ("Mist less, fan more"). ✅ **Forecasts can be wrong (Andrew, 1 Dec):** each night the forecast is revised, and days further out change more often (10% for tomorrow up to 35% for 6 days out, per night). Far days are marked "likely" or "unsure". If today turns out different, the morning news says so.
- The morning news says today's weather. Rain falls and fog thickens on the map to match.
- Temperature only affects drying for now; it isn't its own meter (see Q-25).

## 4.5 Economy and selling (first version built 🟡)
✅ Andrew approved selling as the next gameplay element (1 Dec), to make the first loop: grow, sell, buy a second kit or gear, grow more.

**First version, built for playtesting (game v0.7).** Numbers live in `src/data/economy.json`. ✅ Andrew OK'd the first prices (1 Dec), then approved a rebalance the same day (below).
- **Money** in whole dollars. You start with $5 and one kit.
- **Basket:** harvests go in the basket with their grade. ✅ Harvests stay fresh forever for now (Andrew, 1 Dec).
- **Selling:** at the Port Bellows farmers' market, ✅ open every day (Andrew, 1 Dec), 8 AM to 4 PM (🟡 hours). Pearl oysters $8 per 100 g at grade A; B gets 75%, C 50%. One perfect kit earns about $38 (about 3x its $10 cost).
- **Kits cost money:** a new pearl oyster kit is $10 at the general store (open 8 AM to 6 PM). A lost or spent kit is no longer replaced for free.
- **First upgrades:** humidity tent $20 (air dries 40% slower), second shelf spot $35 (grow two kits at once; tap a kit to pick which one the buttons act on). Clean wipes the whole shelf.
- **Safety net:** a job board in town offers one 4-hour odd job a day for $3 to $5, so a player who loses everything can always earn back a kit.
- ✅ **Balance rule (Andrew, 1 Dec):** mushrooms must clearly out-earn odd jobs. Before this fix, unlimited odd jobs paid $15 to $20 a day against about $1.30 a day of profit per kit.
- First market has no entry barrier yet. Market barriers (permits, reputation) come with later markets.
- **Rarity pricing ✅:** rarer = much higher price, but fewer buyers who can access it.
- **Currency:** ❓ Q-15 Just money, or also something like reputation/stars?
- 🔒 **Later (Andrew, 1 Dec):** a proper economy balance pass once there are more species and markets.
- **Later 🔒:** electricity, rent, wages, restaurants, subscriptions, shops, wholesale, dried products, orders and contracts ("Chef Rosa wants 3 kg of lion's mane by Friday"). 🟡 Avoid medicinal/health claims on products.

## 4.5b The walkable map (first version built 🟡)
- ✅ Two camera views: top-down for walking, close-up shelf for growing. ✅ First visit on foot, then fast travel.
- 🟡 One small map (`src/data/map.json`, editable rows of letters): cabin clearing, forest path over a creek, then Port Bellows with the market, general store, job board, cottages and a dock.
- 🟡 Grid walking like classic handheld RPGs: arrow keys/WASD, or tap where you want to go. Walking cabin to town takes about an in-game hour; the clock runs while you walk and pauses inside shop menus.
- 🟡 Walking into Port Bellows the first time unlocks the signposts: fast travel between cabin and town costs 20 in-game minutes.
- ✅ (Andrew, 1 Dec) While out on the map, a warning chip and a pop-up notice say when a kit needs attention (drying out, stuffy, mold spot, ready to pick, spent, ruined). Tap it for details.
- ✅ (Andrew, 1 Dec) The basket and kits counters at the top are tappable and list what you have to sell and what kits are in stock.
- 🟡 Evenings tint the map plum (night look B) from 6 PM; midnight on the map sends you home to bed.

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
