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
✅ **Care style (Q-13):** daily care taps, Mist and Fan each day. Dials or mini-games could come later as upgrades.
✅ **Care taps (Andrew, 2 Dec, after playtesting):** Mist and Fan are always tappable and move the meters in small steps so the player can dial them in (pearl oyster: Mist +10% humidity; Fan +15% fresh air and -4% humidity). 🟡 Air now dries 3% and goes stale 4% an hour (was 4% and 6%) so two kits are less of a chore. Numbers in `src/data/species.json`.
✅ **Grow screen layout (Andrew, 17 Dec, after a friend's playtest; built v0.19.0):** the room picture (cabin shelf, tent, shed or loft) fills the whole screen. Each bag carries its own controls: two small bars along its bottom (humidity, fresh air), small Mist and Fan buttons in its top corners, and a small glowing "Ready!" tag when it's ready. ✅ (Andrew, 17 Dec) The Harvest button shows only while you point at a ready bag with a mouse, or after you tap it on a phone, so it doesn't hide the mushrooms. An empty spot shows a big "+" to start a kit (no more Start kit button). A see-through strip at the top right shows the chosen bag's details and tips; tap it for the notebook. The old "Pick early" double-tap is gone: Harvest shows only when ready.
✅ **Full screen on phones (Andrew, 17 Dec; built v0.19.3):** the title screen has a Full screen button where the browser allows it (Android, iPad, computers). iPhone browsers don't allow it, so iPhones get a tip instead: Share, then Add to Home Screen. Opened from the home screen, the game runs as its own app with no browser bars, with a mushroom icon, and keeps clear of the notch.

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
- 🟡 **Bigger spaces, bigger risk (built 14 Dec, PRs #10 to #12, waiting for Andrew's playtest).** Numbers in `src/data/rooms.json`.
  - **Grow tent: shared air.** A spot not cut out the day it appears can give each bag next to it (left, right, above, below) a spot overnight (50%). A ruined bag left in the tent spreads at 25% a night. Sealed bags catch it half as often.
  - **Old shed: rack outbreak.** A spot not cut out can spread to any bag on the same rack (30% each). The clean-room door and air filter halve that, and halve the base mold chance.
  - **Always fair:** spreading only ever gives a spot (the usual one-day warning), never ruins a bag outright. The morning news and the neighbours' cards warn that a spread is possible. Clean works on the space you're in (shelf 30 min, tent 45, shed rack 60).

### Risk by tier ✅ (approved in the progression plan, 2 Dec; details 🟡)
- Counter and shelf: lose one kit at most.
- Grow tent: shared air, so ignored mold can jump to a neighbour bag. The tent warns you when a neighbour is at risk.
- Old shed: a whole-room outbreak is possible, and a missed restaurant order costs reputation. The clean-room door and air filter manage it.
- 🟡 **Fairness guard:** every new risk arrives with the gear that manages it. No risk is ever invisible.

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
- ✅ **Expansion is next on Andrew's mind (2 Dec):** more shelves, an outbuilding, and automation, because keeping two bags alive by hand is a chore.
- ✅ **Hand care is the lesson, not the job (progression plan, 2 Dec).** You learn misting and fanning by hand, then each tier sells **gear automation** that does the routine for you: 🟡 **humidifier** (keeps humidity in range, no misting), **timer fan** (fresh air on its own), then a **climate controller** (both in one, handles weather swings). Gear automation starts early; staff come later.
- ✅ **Picking and clean-up stay by hand** until staff are hired (picking is the reward moment). Spotting and cutting out mold and choosing what to grow also stay with the player.
- ✅ **Money unlocks things:** gear and new spaces are bought with money. 🟡 A few things still need experience first (e.g. growing a species you've only found in the wild), but the store isn't gated by milestones. Locked items show what they need.
- 🟡 **First gear, built for playtesting (game v0.8.0, live: merged 2 Dec).** Prices in `src/data/economy.json` (🟡 guesses):
  - **Humidifier, $40:** keeps humidity at least 10 points above the bottom of the good range, so no misting needed.
  - **Timer fan, $30:** keeps fresh air at least 15 points above the bottom of the good range; each run dries the air 4%.
  - **Shelving rack, $40 (was $60, v0.64.0):** +2 spots (4 in total). Needs the second shelf spot first.
- 🟡 **Build order:** shelf rack + humidifier + timer fan first, then foraging walk and journal, then locked species cards + blue oyster + Marge's order, then the grow tent tier, then the old shed.
- 🟡 **Built 14 Dec for playtesting (PRs #10, #11, #12; merge in that order).** All prices are guesses, in `src/data/economy.json` and `src/data/rooms.json`.
  - **New species unlock with money:** a one-time **growing guide** at the store teaches each new mushroom and makes its kits available. Blue oyster guide $15 (kits $12). Lion's mane guide $30, after the humidifier (kits $25). Locked kits show a 🔒 and what they need; the journal lists every growable species with its lock.
  - **Blue oyster:** likes it wetter and airier than pearl. Picked on a cool day (60°F or less), caps come out extra blue and sell for 25% more.
  - **Lion's mane:** wants very damp air but bruises when misted by hand (each mist costs 4 quality), so the humidifier does the work. Needs little fresh air. Slow (about 18 days, two flushes), $16 per 100 g.
  - **Grow tent (tier 3), $100 (was $150, v0.64.0) after the shelving rack:** 8 more bags in the spare room, harvests 1.5 times bigger than the shed's (✅ Andrew, 23 Dec; the cabin and kitchen shelves are 2.5 times bigger, 🟡 numbers), dries 40% slower than the open shelf. **Climate controller, $120:** misting and fanning for the whole tent. Tabs switch between Shelf and Tent.
  - **Old shed (tier 4):** on the map next to the cabin, fixed up in stages at the shed: roof and door $150 (rack A, 8 bags, drafty: dries 30% faster), climate system $150, sealed walls and rack B $200 (8 more bags, no more drafts), clean-room door and air filter $250. Up to 28 bags in all.
  - Gear works only in its own space. Picking, cleaning and cutting out mold stay by hand.

## 4.4 Your land and buildings (built 30 Dec, game v0.76.0, Q-90)

- ✅ (Andrew) You choose where the shed goes, buildings can be moved, and woods around the cabin can be bought. Racks stay inside one building, which gets bigger with each one. Building takes time in the game. Once a shed has all five racks, another can go up. The barn in Hollis Bend starts with two racks.
- 🟡 **The land board** by the cabin opens the land from above. Six pieces of woods, $250 to $4,500, each dearer than the last whichever you pick, with a small find in each.
- 🟡 **Where it stands matters:** damp ground by the river dries racks 30% slower but adds 15% to the mold chance. Buildings that touch add 30% to it. A new rack needs clear ground at the side of the shed. No building can block a door or the road.
- 🟡 **Times and prices:** in `src/data/yard.json`, and `buildDays` in `economy.json`. The $2,000 barn includes its second rack. The pig barn is bought at the board.
- 🟡 **How it looks (v0.79.0):** each rack is its own room: crates, stove, glasshouse, loading porch, always in that order. Sheds B to D are green boards, red brick, and cream with a copper roof. The barn has five different sections, the net loft grows upward, and the log yard grows along the road, one building day per rack. A new Shed B to D takes two days: marked-out ground first, then scaffolding. A builder works from 7 AM to 6 PM, and flags hang on the morning it's finished.
- **Older games** keep everything they paid for: buildings stand where they were, a shed with four or five racks gets the riverside free, and a one-rack barn gets its second rack free.
- **Selling (Q-91):** ✅ a price bar shows today's exact prices. 🟡 Tap a mushroom to compare towns.

## 4.4a More racks, kept in step with town growth (built 19 Dec, game v0.33.0; all numbers 🟡)
✅ Decided (Andrew, 19 Dec, Q-61): "If the towns grow with more sales in the markets, we need a few extra expansions for every grow room. And the cannery needs a few more too." Built as `build-brief-expansions.md`.
- **The rule:** an expansion can only be bought once the town its building is in has reached a set town level (`townLevel` on the shop item in `economy.json`; towns come from `rooms.json`; the cannery is in Port Bellows). A locked item reads "Needs Saltmere town level 3 (you're level 2)". Things you already own stay owned. So when a town grows and its market takes 25% more, you can add a rack to supply it.
- **Home (Port Bellows):** kitchen shelf $120 (4 kits, a new "Kitchen" tab, level 2), second grow tent $300 (level 2), old shed lean-to $600 (level 2), shed loft rack $700 (level 3), back room $800 (level 4). The shed has five levels in all.
- **Net loft (Saltmere):** racks 3 to 5, $700 (level 2), $800 (3), $900 (4). **Log yard (Fernhollow):** racks 3 to 5, same prices and levels. **Barn (Hollis Bend):** level 6 the silo room $2,000 (town level 3), level 7 the hay barn $2,500 (level 4). Level 5 is $1,900. (Last racks cut to about half, v0.63.2, Q-83.)
- Each new rack needs the one before it. Every building screen shows "level N of M". Gear that says it covers every rack (humidifiers, fans, climate systems, air filters, misting lines, scrubbers), the species room lists and staff places all include the new racks. Bigger rooms spread mold more widely, so risk grows with reward.
- The kitchen shelf is its own space (not extra spots on the cabin shelf) so the picture and the bag layout stay simple. The cabin humidifier and fan cover it.
- Home can now show up to nine place buttons stacked down the left edge of the grow screen (cabin, kitchen, tent, tent 2, shed 1 to 5).

## 4.4c Early progression gates and per-space automation (Andrew, 20 Dec, Q-73; game v0.45.0, numbers 🟡)
✅ Decided (Andrew, 20 Dec): make your own bags before buying kits, build out the cabin before the shed, climate systems only once you have the shed, and automation no longer follows expansions for free. Hired help is unchanged (it opens with your first building in a second town).
- ✅ **Your own bags first.** Store kits (at the general store, the co-op and every building) stay locked until you have started 🟡 **3 home-made bags** (`storeKitsAfterHomemade` in `economy.json`). The starter kit is free. Grain spawn and growing guides are not locked. Locked kits read "Make 3 grow bags of your own first (1 of 3 made)." Starting the third bag says the store and the co-op sell kits now. Older saves keep kits open.
- ✅ **Cabin before shed.** 🟡 The shed's roof needs the grow tent (which needs the shelving rack): everything the cabin can buy at that point. The kitchen shelf and second tent still wait for Port Bellows level 2 and stay later cabin upgrades (making them a shed gate would push the shed to about day 30 with 24 bags tended by hand).
- ✅ **All automation after the shed (Andrew chose this, 20 Dec).** Every humidifier, timer fan and climate system, the cabin's small ones included, needs the shed roof fixed (`alsoRequires`). Until then everything is misted and fanned by hand (up to 12 bags). Lion's mane needs the humidifier, so it waits for the shed too.
- ✅ **Climate a little dearer (🟡 prices):** shed $95→$110, tent $120→$140, loft $150→$170, log yard $120→$130, barn $260→$280. The shed's climate system now costs about the same as its humidifier and fan together ($105), so neither choice is a trap.
- ✅ **Automation is bought per space.** A humidifier, fan, mister or climate system covers only its first space. Every other space it can reach is an add-on, sold at the store and the co-op once you own that space ("Shed climate system: add Shed 2"). 🟡 Add-on prices (`perExtraRoom`, about 60% of the gear): cabin humidifier $25 / fan $20 (kitchen), tent controller $85 (tent 2), shed humidifier $35 / fan $25 / climate $65, loft fan $25 / climate $100, log yard sprinkler $40 / fan $25 / climate $75, barn mister $90 / fans $55 / climate $165. A fully automated 7-rack barn: about $1,270 of climate, against about $16,000 of racks. Air filters, scrubbers and sealed walls still cover the whole building. Older saves keep automation wherever it already reached.

## 4.5f The Orders page ✅ (Andrew, 19 Dec; built in game v0.34.0, 🟡 wording)
Andrew: "a menu that shows outstanding orders that also calculates how many more we need to grow versus how much we have."
- A new **Orders** tab on the Catalog / Goals / Badges screen (the tab shows how many orders are open), and an **Orders** button on the basket screen.
- One row per open order (Marge's, Tess's weekly chestnuts, Gus's grocer contract): who, what, grade, due day and days left, what it pays, and a bar. **Green = in your basket** (counted the same way the game keeps mushrooms back: best grades first, shared out between orders in turn); **gold = growing now and ready before it's due** (one pick per bag, using each bag's next flush and current quality); the rest is "still to grow".
- A one-line tip: deliver now, keep the growing bags healthy, start about N more kits today (a new kit takes about colonize + pin + fruit days), or "too late to start from scratch" when a new kit can't make the due day.
- Logic only reads the basket and the bags: `src/game/ordersBoard.ts`. It never changes orders or prices.
- Not counted: Tess's one-off trial order (it takes any mushroom and isn't kept back).

## 4.5g The Your Kits menu ✅ (Andrew, 19-20 Dec; built in game v0.34.1, PR #51, 🟡 wording)
Andrew: the Kits chip was all text, then "the pictures are there, but now the text is too small. Move the inventory of what's growing to another tab in that same menu and make it graphic."
- The **Kits chip** (top right of the grow screen) opens a menu with two tabs, **Kits** and **Growing** (always opens on Kits). Cards are 4 across, 2 down, 8 a page, and **nothing in the popup is smaller than 16px** (a phone shows the game at about 0.7x).
- **Kits tab:** a card for each kit, bag of grain spawn and supply you have (straw bundles, straw bags, rich compost, compost heap scoops), with a count badge. Tap one for a short explanation. Supplies use flat stand-in pictures until art request 65 (`ui-supplies`) arrives.
- **Growing tab:** one card for every grow spot you own, empty ones too, in the same order as the grow screen. Each shows the bag exactly as the grow screen draws it (shared code in `src/ui/bagArt.ts`), a spot tag ("Shed 2 · 5"), a status icon (warning, water drop, fan, harvest), the mushroom and its stage. Building buttons (Cabin, Shed, Loft, Log yard, Barn) show when you own spots in more than one building, with a red "!" where something needs you. Tap a card for details.
- All words and numbers are in `src/data/kitsMenu.json`.

## 4.4b Weather and forecast (first version built 🟡)
✅ **Andrew, 2 Dec:** misting and fanning depend on the weather, with a forecast for each of the next 7 days. Humidity, rain, wind and temperature are the main factors.
🟡 How it works now (numbers in `src/data/weather.json`):
- Each day is Sunny, Cloudy, Foggy, Rainy or Blustery, with a temperature (°F), outdoor humidity (%) and wind (calm, breezy, windy). Weather comes in spells (40% chance tomorrow repeats today).
- ✅ **Minor but real effect (Andrew, 2 Dec).** Dry outdoor air dries the shelf a bit faster; rain and fog slow drying (between 0.75x and 1.3x). Hot days (over 75°F) dry things 10% faster. Wind dries a little.
- Calm days make fresh air go stale 20% faster; windy days 20% slower; hot days 10% faster.
- Tap today's weather at the top (cabin or map) to see the 7-day forecast, with a tip per day ("Mist less, fan more"). ✅ **Forecasts can be wrong (Andrew, 2 Dec):** each night the forecast is revised, and days further out change more often (10% for tomorrow up to 35% for 6 days out, per night). Far days are marked "likely" or "unsure". If today turns out different, the morning news says so.
- The morning news says today's weather. Rain falls and fog thickens on the map to match.
- Temperature only affects drying for now; it isn't its own meter (see Q-25).

## 4.5 Economy and selling (first version built 🟡)
✅ Andrew approved selling as the next gameplay element (1 Dec), to make the first loop: grow, sell, buy a second kit or gear, grow more.

**🟡 First version, built for playtesting (game v0.7). Pending playtest: not merged into the game yet.** Numbers live in `src/data/economy.json`. ✅ Andrew OK'd the first prices (2 Dec), then approved a rebalance the same day (below).
- **Money** in whole dollars. You start with $5 and one kit.
- **Basket:** harvests go in the basket with their grade. ✅ Harvests never spoil (Andrew, 2 Dec).
- **Selling:** at the Port Bellows farmers' market, ✅ open every day (Andrew, 2 Dec), 8 AM to 4 PM. Pearl oysters $8 per 100 g at grade A; B gets 75%, C 50%. One perfect kit earns about $38 (about 3x its $10 cost).
- **Kits cost money:** a new pearl oyster kit is $10 at the general store (open 8 AM to 6 PM). A lost or spent kit is no longer replaced for free.
- ✅ **Starting shelf (Andrew, 20 Dec):** a new game starts with **2 shelf spots** and one starter kit (4 was too many). The "Second shelf spot" item never shows (you already have it); the shelving rack ($40) adds 2 more, for 4. Old saves keep the spots they have.
- **Shop (live, game v0.8.0):** the general store now also sells the humidifier, timer fan and shelving rack (see 4.4), shown on store pages.
- **First upgrades:** humidity tent $20 (air dries 40% slower), second shelf spot $20 (was $35; grow two kits at once; tap a kit to pick which one the buttons act on). Clean wipes the whole shelf.
- **Safety net:** a job board in town offers one 4-hour odd job a day for $3 to $5, so a player who loses everything can always earn back a kit.
- ✅ **Balance rule (Andrew, 2 Dec):** mushrooms must clearly out-earn odd jobs. Before this fix, unlimited odd jobs paid $15 to $20 a day against about $1.30 a day of profit per kit.
- First market has no entry barrier yet. Market barriers (permits, reputation) come with later markets.
- **Rarity pricing ✅:** rarer = much higher price, but fewer buyers who can access it.
- **Currency:** ❓ Q-15 Just money, or also something like reputation/stars?
- **Economy balance pass 🔒 LATER:** Andrew wants a proper economic analysis at some point; current numbers are good for now (2 Dec).
- 🟡 **Orders (built 14 Dec, PR #10, waiting for playtest).** After your first sale, Marge at the market places an order: first **300 g of grade A pearl oyster by Saturday, paying double** (✅ from the approved plan). Later orders ask for blue oyster and lion's mane once you own their guides, then repeat at random, 2 days apart. ✅ Andrew, 20 Dec: Marge asks at her market stall, but you hand orders in at **Marge's cottage** (the blue house by the harbour in Port Bellows, any time of day), never at a market: orders go to the person's house or restaurant. Sell all keeps the order's share back. Missing one costs nothing for now (see Q-34). Days now have weekday names; day 1 is a Monday. Words and numbers in `src/data/orders.json`.
- **Visiting stall ✅ (Andrew, 21 Dec, Q-75; game v0.48.0, 🟡 names, prices, and effects).** In the Port Bellows market's buy list, beside the hay, a different seller comes each day, taking turns: **coffee grounds** (Ada, $3; the next home-made bag is ready 1 day sooner; keep up to 3), a **hand-painted sign** (Theo, $6; advertising for one day: for the rest of today the market buys 20% more of each mushroom at full price, the same share at every town level (✅ Andrew, 22 Dec; was 50%). The shop list, purchase message, and market screen say it plainly, with no percentage), and a **mystery spawn jar** (Fitch, $3; grain spawn for an oyster you've grown or found, 1 in 4 chance of two bags; one a day). Coffee only saves time and compost only adds harvest size, so they don't compete. Each stall window says what comes tomorrow. Words and numbers in `src/data/stall.json`.
- **Later 🔒:** electricity, rent, wages, restaurants, subscriptions, shops, wholesale, dried products, orders and contracts ("Chef Rosa wants 3 kg of lion's mane by Friday"). 🟡 Avoid medicinal/health claims on products.

## 4.5b The walkable map (first version built 🟡, pending playtest)
- ✅ Two camera views: top-down for walking, close-up shelf for growing. ✅ First visit on foot, then fast travel.
- 🟡 One small map (`src/data/map.json`, editable rows of letters): cabin clearing, forest path over a creek, then Port Bellows with the market, general store, job board, cottages and a dock.
- 🟡 Grid walking like classic handheld RPGs: arrow keys/WASD, or tap where you want to go. Walking cabin to town takes about an in-game hour; the clock runs while you walk and pauses inside shop menus.
- 🟡 Walking into Port Bellows the first time unlocks the town signs: fast travel between cabin and town costs 20 in-game minutes.
- ✅ **Town signs are the fast travel points** (Andrew, 20 Dec; plus the signpost at the cabin, 21 Dec: Andrew still wants to fast travel from home): road signs are for information only; each town has a big town sign at its entrance (art `map-townsign-*`, lit 6 PM to 6 AM) that opens the travel map. Built in v0.43.
- ✅ **Travel map** (Andrew, 21 Dec; replaces the small dotted-road map of 17 Dec): using a town sign opens a full-screen painted map of the land. Each town shows its own painted sign and its town level. Tap a sign and its lantern lights; one slim bar along the bottom shows the trip time and arrival time with a Travel button, so there are no "Go" buttons on the map. Towns you haven't walked to are hidden in fog with a "?" (and "Road closed" while the road is shut). Wild places you've found, like the headland, show as a mushroom and a name; tap one to read what grows there. Places and words are in `src/data/travelMap.json`, trip times in `src/data/map.json` (`miniMap`), the drawing in `src/ui/travelMap.ts`. Built in game v0.48.
- ✅ **Going in is a deliberate step** (Andrew, 17 Dec): walking into a building or sign no longer opens it. Standing at a door or in front of a sign shows a button ("Go inside your cabin ▶", "Read the signpost ▶"); tap it, or press Space, Enter or E on a computer (the button shows [Space] there). Tapping a far-off building walks you to its door; tapping it again there goes in. Button wording is in `src/data/map.json` (`prompt`).
- ✅ (Andrew, 2 Dec, changed 30 Dec) While out on the map, a pulsing caution sign shows when a kit needs attention (drying out, stuffy, mold spot, ready to pick, spent, ruined). Tap it for details. ✅ No pop-up message (Andrew, 30 Dec: it covered too much of the screen). 🟡 The sign hops when something new comes up.
- ✅ (Andrew, 2 Dec) The basket and kits counters at the top are tappable and list what you have to sell and what kits are in stock.
- ✅ **More map areas (unlocked by Andrew, 16 Dec):** the coast road east of Port Bellows leads to Saltmere (see 4.5c). Other areas with different climates come with later towns.
- ✅ **Locked roads (Andrew, 20 Dec, Q-66; not built yet):** the road to each next town is blocked until a key: the coast road bridge is rebuilt when Port Bellows reaches town level 2, the River Road toll gate opens with Wren's letter, the valley road to Hollis Bend opens with Fernhollow co-op membership. See `build-brief-road-locks.md`.
- 🟡 Evenings tint the map plum (night look B) from 6 PM; midnight on the map sends you home to bed.

## 4.5c Coast towns and market demand (built 16 Dec, game v0.16.0 🟡)
✅ Decided (Andrew, 16 Dec): Saltmere as the first new town, with daily market limits. Numbers are 🟡 guesses in `src/data/towns.json`.
- **The coast road:** a Coast Road sign at the east edge of Port Bellows explains what's up the coast and what it takes. Walking from Port Bellows square to Saltmere takes about 40 in-game minutes. Walking into Saltmere the first time unlocks its town sign; fast travel to or from Saltmere takes 45 minutes.
- **Market demand:** each market pays full price for only so much of each grown mushroom. 🟡 Port Bellows takes up to 1.5 kg pearl, 1.2 kg blue, 0.9 kg lion's mane; Saltmere up to 1.2 kg pearl, 1.5 kg blue, 1.2 kg lion's mane. About a third of that comes back each morning. Past it, mushrooms sell at half price. ✅ Wild finds have a limit too (Andrew, 23 Dec, Q-83): 🟡 200 g of each kind at full price per market, 100 g back each morning. Orders don't count. The market screen shows what's left and warns before you sell.
- **Saltmere's gate:** (1) Tess's trial order at her café: 500 g of grade A mushrooms you grew, paid at 1.5x; (2) a $250 stall permit at the harbour market (open 9 AM to 5 PM). The café is open 7 AM to 7 PM.
- Marge's orders are still handed in at Port Bellows; selling in Saltmere keeps the order's share back.
- **The net loft (step 2, built 16 Dec, game v0.17.0 🟡):** bought and fitted out at the loft itself on Saltmere harbour. Buy it $500 (rack of 8 bags), second rack $350, loft timer fan $45, loft climate system $150. Sea air keeps bags damp (they dry half as fast). Mold spreads along a rack, like the shed.
- **Chestnut mushrooms 🟡:** only grow in the loft. Growing notes $40 and kits $14 are sold at the loft. About 10 days to two harvests (280 g first flush), $14 per 100 g. Markets take up to 0.6 kg (Port Bellows) and 0.9 kg (Saltmere) at full price. Placeholder picture: a brown-tinted pearl oyster until the art arrives.
- **Tess's weekly order 🟡:** once you own the chestnut notes, Tess orders 600 g of chestnuts, grade B or better, every Friday, paying 1.75x ($147). Hand it in at the café. Missing one costs nothing (Q-34). Sell all keeps both Marge's and Tess's shares back.
- ✅ **Tend each town's buildings there (Andrew, 17 Dec, answers Q-40):** the place buttons only switch between grow buildings in the town you walked into: the cabin, tent and shed at home; the loft in Saltmere. Go outside always leaves by the door you came in. The place buttons are stacked down the left edge.
- ✅ **Choose how much to sell (Andrew, 17 Dec; built v0.19.0):** the market shows a picture card for each mushroom you have, with how much you have and how much this market still pays full price for today. Pick an amount for each with − / + (100 g steps), All or None; the total weight and dollars update; then tap Sell. Replaces Sell all, so you can send different mushrooms to different markets.
- ✅ **Demand spikes (Andrew, 17 Dec; built v0.19.0):** some mornings the news says, for example, "Lion's mane is in high demand in Saltmere today. Buyers will pay 1.5x normal prices." ✅ 1.5x, and it lasts that day only. ✅ About 1 spike in 5 is a big day at 2x (Andrew, 17 Dec). The market's card for that mushroom says "in demand, 1.5x today!". 🟡 Guesses: about 2 mornings in 5; one market you can sell at (Saltmere once you have the permit) and one mushroom you know how to grow; the full-price amount stays the same. Numbers in `src/data/towns.json` (surges).
- 🟡 **The headland (built 17 Dec, v0.19.0):** a grassy point above the sea, down a short path off the middle of the coast road. Each morning 2 shaggy mane spots appear there (+2 on rainy days, +1 foggy), with bigger clumps (150 to 300 g) than in the woods. ✅ Shaggy manes melt (approved plan, 16 Dec), the one exception to "harvests never spoil": 🟡 full price for 4 game hours after picking (✅ Andrew, 17 Dec: "the melting timer is a great add"), then the price slides to 30%, and at 8 hours they melt into ink and are gone. Any left at bedtime melt overnight. Finds waiting for Wren don't melt until she hands them back. The basket and market show "melts in N h". Shaggy mane price raised from $5 to $8 per 100 g for the rush. Numbers in `src/data/forage.json` (headland, melting). Saltmere's three steps are now all built.
- 🟡 **Hollis Bend: inspection and wholesale grocer (built 18 Dec, game v0.29.0, Q-56; all numbers 🟡 in `src/data/towns.json`):** the farm valley east of Fernhollow. *Gate:* pay $400 once at the county office; Inspector Maple comes the next morning. If no grow spot in any room has mold you are certified for good. If there is mold she books herself again 7 days later at no cost (✅ Andrew, 18 Dec: a failed inspection costs nothing except the 7-day wait). Skipping days stops on inspection morning. *Wholesale grocer (Gus, 6 AM to 2 PM):* certified growers only; buys **grown mushrooms only** (no wild finds, food safety), **by the 2 kg crate** (no part crates), **no daily limit**, every crate pays **70%** of the normal price (grades count, no demand spikes). The trade: Port Bellows pays full price for a little then 50%; the grocer pays 70% for any amount. The Hollis feed & seed sells the same stock as the general store (one shop rule). The old oak is a map note only (hook for step 4); the barn is built, see the next bullet.
- 🟡 **The big red barn (built 18 Dec, game v0.31.0, step 3 of the Hollis Bend plan; ✅ buy outright, all numbers 🟡 in `economy.json`, `rooms.json`, `species.json`, `towns.json`):** *Buying:* you must be certified first (June Pruitt: "We'd sell the barn to a grower, but only a certified one"). The barn and its levels are the buildings, so they are bought **at the barn on the map**: barn $1,500 (rack of 8 trays), level 2 $800, level 3 hayloft $1,200, level 4 old stalls $1,800, level 5 milking parlour $2,500 (**$7,800 in all**, 40 trays). The barn screen says "level N of 5" and has Go in. *The rooms:* Barn to Barn 5, a **hot, dry valley** (air dries 1.4x faster than the cabin; the barn also counts as 10°F warmer than the weather for heat bonuses), bigger buildings bigger risk (mold spreads along the whole rack, 35% a night, always a one-day spot first). Staff can be hired to work the barn. The rack picture borrows the shed's until `barn-rack` arrives. *Cremini and portobello (barn only):* tray $18, notes $80, 9 days to colonize, 3 harvests, 800 g a tray, $9 per 100 g (cheap and common, the money is in volume). Pick on the ready day or the day after for cremini. Wait **two days** after ready and the caps open: **portobello**, 20% heavier, **$14 per 100 g**, its own catalog card; one more day and it is overripe, and every day waiting is dirtier air (more mold risk) than picking on time. Small demand at the coast and Fernhollow markets (Port Bellows 600 g, Saltmere and Fernhollow 400 g; portobello 🟡 300 g each), the grocer takes any amount. *Golden oyster (any bag space except the log yard, also as a home-made bag):* guide $40 (needs the food-safety certificate: "the grocer asked for them"), kit $12, spawn $5; 3 days to colonize, 2 harvests of 260 g; **picked on a hot day (75°F or more, barn counts +10°F) it is 25% heavier**; **spoils fast**: full price for 24 hours after picking, then slides to 40% by 48 hours and is gone (it does not melt at bedtime). $14 per 100 g; markets Port Bellows 600 g, Saltmere 600 g, Fernhollow 400 g. *Barn gear (general store, co-op, feed & seed, once you own the barn):* misting line $150, big fans $90, climate system $260, air scrubber $300 (mold half as likely). Not in this step: grocer contracts, hen of the woods, town levels, levels for the older buildings.

## 4.5d Townsfolk who stroll around ✅ (Andrew, 18 Dec; built in game v0.30.0, 🟡 names and lines)
- One or two people are out in each town between 8 AM and 7 PM, nobody at night. Who is out changes every 3 game hours (so a later visit can meet someone new). They wander slowly on open ground inside their own town, pause a lot, never stand on a door or signpost, and never block you.
- Stand beside someone (or tap them) and the button says "Talk to Junie". A small panel shows their name and one or two lines. Talking takes no game time.
- First chat of the day = a **hint** about something coming up, picked from what is really going on in the game: rain or fog or a hot day ahead, today's demand spike, Marge's or Tess's order due soon, mold on a grow spot, the booked inspection, or the next big step (Saltmere, Fernhollow, Hollis Bend). Each person leans towards the kinds they like. Later chats the same day = **story** lines. Hints never use numbers or game words and never say "you should".
- **Bigger library (v0.38.0, 20 Dec):** after the hint, story lines come from a pool: the person's own lines (about ten each), their town's lines, and **reaction lines** that fit the player's progress right now (newcomer, first harvest, wild finds, market streak, tidy shelves, town level 2 / 4, long run, well off, lost kits, morning, evening). Reaction lines are picked more often (`reactWeight`) so progress gets noticed; no line repeats within the last dozen. Reactions are 'lines' (anyone), 'byTown', or 'people' (one person's voice). To add more, add lines in `townsfolk.json`; to add a new kind, add its words and a rule in `reactionApplies()` in `townsfolk.ts`.
- Fair: hints are only a bonus. The forecast, notebook and signs still say everything plainly.
- Words, names, hours and numbers are all in `src/data/townsfolk.json`. People (🟡): Old Fenwick, Junie, Mrs. Abernathy (Port Bellows); Cal, Nell, Ray (Saltmere); Sky, Bram (Fernhollow); June Pruitt, Ty (Hollis Bend). They use the player sprite with a colour tint until `map-folk` art arrives (art request 52).
- Not built: townsfolk inside buildings, friendship, quests from townsfolk, night walkers, portraits. "It rained yesterday" hints only know about today's rain.

## 4.5e Goals, badges, contracts, hen of the woods and town levels (built 19 Dec, game v0.32.0, PR #46; all numbers 🟡)
✅ Decided (Andrew, 19 Dec, Q-60): long goals from early in the game (streaks, sales, foraging) that reward the player as they play; **some rewards are money, plus badges** for milestones (special mushrooms, selling amounts, finding new towns); **breaking a streak never takes away what it earned** ("if you've kept mold away for 10 days, but on the 11th day you get mold, you should be able to keep your 10-day mold badge").
- ✅ **Town forage patches (Andrew, 20 Dec, v0.43.0, Q-71):** Saltmere, Fernhollow village and Hollis Bend each have their own forage patch, so every town has something to find (the mossy woods and cabin woods already did). Each patch is a box on the map (`forageBoxes` in map.json: where, and which tile letters to skip: cobbles, paths, sand, docks, doors, and in Hollis Bend wheat and fields) and gets 2 forage spots each morning (+2 rain, +1 fog) from its own list in `forage.json` (`zones`), picked by weight. Finds marked `zoneOnly` never appear at the cabin woods' spots. Old saves get a new patch's spots the first time the map opens after the update. Patch finds (🟡 all odds, sizes and prices are guesses):
  - **Saltmere** (sea grass and flowers around the town): shaggy mane 55 (100 to 250 g, still melts), amethyst deceiver 33 (curiosity), lobster mushroom 12 (rare, $24/100 g).
  - **Fernhollow** (ferns and old forest around the mill): bitter oyster 40 (uncommon curiosity, glows), black trumpet 25 (rare, $26/100 g), bleeding tooth 18 (rare curiosity), cauliflower mushroom 12 (rare, $18/100 g, 500 to 1,200 g), Grumpus 5 (very rare, made-up, journal only).
  - **Hollis Bend** (meadows, orchard edges, oak groves): giant puffball 30 (common, $5/100 g, 400 to 1,500 g), wine cap 28 (common, $9), phoenix oyster 27 (common, $9), devil's fingers 12 (rare curiosity), Puffball McGee 3 (very rare, made-up, journal only; it already had its picture).
  - Each new mushroom has a journal page, a field guide page (the two made-up ones are rumour pages), an ID puzzle row, and a stand-in picture (`tint` in forage.json) until its art arrives. The ID puzzle gets a fifth underside answer, "Smooth: nothing underneath" (puffballs, devil's fingers, cauliflower), shown as a text button until its picture exists; with 21 kinds in the book the puzzle's small pictures wrap onto two rows.
  - HELD BACK for later towns: morel, enoki, nameko, porcini and truffles (Cinder Ridge; truffles only via a pig, per Andrew 20 Dec), matsutake, cordyceps, reishi, king oyster. The species roster's `wild_at` column says where every wild species lives or is held.
- ✅ **Goal cash rewards halved (Andrew, 20 Dec, v0.42.5):** goals paid too much early on, so every money reward in `goals.json` is half what it was (e.g. first 1 kg grown $20 → $10, first $100 earned $10 → $5, 10 wild picks $15 → $8). Kits, spawn and straw rewards are unchanged.
- **Goals page:** a Goals button next to Catalog (cabin bottom bar and map bottom left); the Catalog screen has tabs Catalog / Goals / Badges. Eight tracks, each with tiers that never end (after the written tiers each next one doubles the target and the money reward): Grower (kg grown: 1, 5, 25, 100, 250 kg), Top quality (grade A harvests: 5, 25, 100, 300), Seller (money earned: $100, $1k, $5k, $20k, $50k), Market regular (best run of days with a sale at a market or the grocer: 3, 7, 14, 30), Forager (wild picks: 10, 50, 150, 400), Field guide (different wild species confirmed: 3, 5, 8, all; ends with the Master forager badge), Good neighbour (orders filled incl. contracts: 3, 10, 25, 60), Clean grower (best run of days with no mold while something grows: 7, 14, 30, 60). Ribbons: bronze, silver, gold, then gold ×2, ×3... Reaching a goal shows a banner and a chime; the reward waits until you tap **Collect**. Rewards are mostly money, plus a free pearl kit, 2 spawn bags and 3 straw early on; goal money does not count toward the Seller goal; nothing is locked behind a goal (Q-14).
- **Streaks count the best run**, so a broken streak never removes a ribbon. The row shows the best and the current run.
- **Badges:** 19 one-off badges, earned automatically and kept for good: first sale, each new town (Saltmere, Fernhollow, Hollis Bend), stall permit, co-op member, inspection passed, barn bought, a rare find, a very rare find (secret), chanterelle, hen of the woods (secret), $500 and $2,000 days, $10k and $100k earned, 5 contracts in a row, a town at level 5, Master forager.
- Old saves: harvests, money earned and wild finds already count; their banners are skipped and replaced by one "New: Goals and badges!" banner, with rewards waiting.
- **Grocer contracts (Gus, Hollis Bend, after certification):** ✅ (Andrew, 26 Dec, Q-86; 🟡 numbers) the morning you're certified, and on Mondays when you have no contract, Gus offers N crates of either of two mushrooms you already grow (from the three you grow the most of). You pick one at the grocer, and it's due the first Saturday at least 12 days later. An offer waits until you pick. Pays every crate at **100%** of its value (grade counts), plus **+10% per contract in a row** delivered on time (cap +50%). Starts at 2 crates, +1 per streak step, cap 8. Missing one costs nothing: the streak goes to zero and next Monday brings a smaller one. Deliver at the grocer; the basket keeps the contract's share back everywhere. Monday morning news announces it. **Barn owners are the exception:** ✅ (Andrew, 30 Dec: "the pressure needs to come from gus's orders"): one of the two choices is always cremini, at **triple** the full price, due the first Saturday at least 15 days later (trays take 14 days to a first pick). The first such offer comes the first free morning after you own the barn and know cremini, without waiting for Monday. Before you own it, the picking screen says what the barn would earn. 🟡 triple (double paid less than ordinary lion's mane), 15 days, and cremini only (`towns.json` `contract.barn`). Nobody without a barn is asked for cremini.
- **Hen of the woods (maitake):** at the old oak in Hollis Bend, **every 28 days** (days divisible by 28, first one after your first visit), stays 3 days or until picked. Rare, 600 to 1,200 g, $22 per 100 g, Wren confirms it like other finds; never shows up at ordinary forage spots. Townsfolk hint when it's up; once found, the oak's note says when the next is due.
- **Town levels (Q-55):** each market town (Port Bellows, Saltmere, Fernhollow, Hollis Bend) has level 1 to 5, filled by money from selling there plus orders delivered there ($500, $1,500, $4,000, $10,000 for levels 2 to 5). Each level: +25% to that market's full-price limits; the grocer pays +2% (70% → 78%). A news line and banner on level up; the market screen shows "Town level N" with a bar (tap for details). No new houses on the map yet.
- Numbers: `src/data/goals.json`, `towns.json` (contract, townLevels), `forage.json` (oak).

## 4.6 Staff 🔒 LATER (Stage 5)
✅ Gear automation starts at tier 2 (the shelf; see 4.4). People stay late: staff arrive at tier 5.
✅ Picking, cleaning and cutting out mold stay by hand until staff are hired.
Hire helpers to handle chores so the player can focus on bigger decisions.
🟡 First proposal (17 Dec) for staff and the processing facility: see `04d-processing-and-staff.md`.

## 4.7 Foraging 🟡
✅ **Always available** at every tier (Andrew, 2 Dec). 🟡 First-version plan from the progression plan:
- A short woods walk on the map. Forage spots show as small sparkles; tap to pick. Spots refresh each morning, with **more after rain**.
- Each find is rolled by rarity: mostly common, sometimes uncommon, rarely rare (chanterelle), very rarely something special (Doorbell Doug).
- The **journal** shows every species as a grey silhouette until found. A first find fills the page (no money; Andrew, 20 Dec).
- **Bad-luck protection:** after a few trips with nothing uncommon, the next one is guaranteed, so short play sessions stay fair.
- 🟡 **Species unlocks:** pearl oyster at start; blue oyster after selling 1 kg of pearl, then buy its culture ($15); lion's mane after owning the grow tent and confirming 5 wild finds (hates direct misting); Doorbell Doug by finding it; chanterelle forage-only.
- 🟡 **Orders:** first one is "Marge wants 300 g of grade A pearl oyster by Saturday and pays double." Later orders open tiers (a restaurant order is the doorway to the shed).

### First version, built for playtesting (PR #8, pending playtest) 🟡
Numbers in `src/data/forage.json`.
- **Spots:** 4 forage spots appear each morning in the cabin woods (+2 on rainy days, +1 on foggy days). Picking one takes 10 minutes.
- **Rarity weights:** common 70, uncommon 24, rare 5, special 1.5.
- **Bad-luck protection:** an uncommon find is guaranteed within 6 picks, a rare within 25.
- **9 finds:** shaggy mane, wild pearl oyster, turkey tail, hedgehog, chicken of the woods, jack-o'-lantern, chanterelle, wild lion's mane, Doorbell Doug.
- **The expert:** ✅ **Wren** (name approved by Andrew, 2 Dec: "earthy"), a retired forager in Port Bellows, confirms finds for free (fees may come later). Edible finds go to the basket at grade A; curiosities go to the journal only.
- **First-find bonus:** ✅ none. Wren identifies finds for free and pays nothing (Andrew, 20 Dec: the old $5 finder's fee gave too much money early and pushed buying kits over making your own). Identifying with the field guide pays nothing either.
- ✅ **Catalog → Field guide (Andrew, 20 Dec):** the Catalog tab is gone; the Field guide is the one place for wild mushrooms. It stays a **$25 book** at the general store (Andrew chose this over free). Before you buy it, the Field guide tab says where to get it and shows how many wild mushrooms you know (and any waiting for Wren); the Mycopedia always opens on the Field guide tab (Andrew, 20 Dec), which before you own the book says to buy it at the general store. Once Wren has checked a mushroom twice, its card shows an amber "★ ID it yourself" tag. 🟡 Side effect: grown-only mushrooms (blue oyster, chestnut, cremini...) no longer have a picture card in the Mycopedia; they still show in the Kits menu and the basket. *Old Catalog rule, for the record:* (the journal, Andrew 14 Dec): one picture card per species. Undiscovered ones are dark shadows of their art (name "???", only rarity and where it comes from). Discovered ones show their art, name, usual price range per 100 g (grade C to grade A), and how often you've grown or found them; tap a card to read it. Plus the real-world safety note. Pages and pictures are listed in `src/data/catalog.json`. ✅ Opens anywhere (Andrew, 17 Dec): a Catalog button sits at the bottom left of the outdoor map too (C on a keyboard), as well as in the cabin.
- ✅ **Recognition (Andrew, 14 Dec):** a species already in your catalog is recognized when you pick it, so only new species go to Wren.
- ✅ **Gear belongs to one place (Andrew, 14 Dec):** cabin gear (humidifier, timer fan, humidity tent) only works in the cabin. The shed sells its own at the shed: humidifier $60, timer fan $45 (🟡 prices), or the climate system that does both.
- ✅ **Place buttons (Andrew, 14 Dec):** the switcher on the grow screen says Cabin, Tent, Shed (and Shed 2 once the second rack is built). Walking into the cabin, or sleeping, always shows the cabin.
- ✅ **One shop rule (Andrew, 18 Dec, built v0.26.0):** every kit, growing guide and piece of equipment or automation is bought at the **general store in Port Bellows or at the Fernhollow river co-op** (members), whichever is nearer, and the two sell the same things. The **buildings themselves** (shed roof and walls, the loft, its second rack, the log yard and its rack, the cannery and its second drying rack) are still bought on the map at the building, because they are places, not gear. A shop only lists gear once you own the building it is for, so the lists stay short. Moved to the shops: shed humidifier, fan, climate system and air filter; chestnut guide and kits; loft fan and climate system; shiitake and pioppino guides and logs; cannery dehumidifier. Each building's screen now says where its gear is sold. Kits bought away from their building say where to start them. Hollis Bend and later co-ops should sell the same stock.
- 🟡 **Log yard automation (18 Dec, prices are guesses):** misting sprinkler $70 (keeps logs damp), breeze fan $45, or the log yard climate system $120 (both jobs, both racks). Works in the log yard only, same rules as the shed and loft gear. Picking and mold stay by hand.
- ✅ **Store tabs (Andrew, 14 Dec):** the general store groups items into Grow kits, Guides, Gear and More space; the shed into Repairs and Shed gear. Four items a page, with Back and More buttons when a tab has more.
- ✅ **Gear tab by building (Andrew, 1 Jan 2027, v0.81.0):** a dropdown in the shop's top-left corner picks the building (Cabin, Shed, Shed B to D, Net loft, Log yard, Barn, Mine, Other), listing only those with gear on the shelf; the tabs and list stay where they were (he did not like side buttons). Inside one: each system, then its add-ons rack by rack, then air filters, with bought items at the bottom marked Owned. No "fit out the whole building" bundle and no hints about missing add-ons (Andrew, 1 Jan: the player should be attentive enough to look). Order and short names: `src/data/storeGear.json`.
- ✅ **Basket view (Andrew, 14 Dec):** tapping the basket shows a card per mushroom with its art, how many grams you have, the grades, and roughly what it's worth. Mushrooms kept back for an order say so. Finds still waiting for Wren show with a ? and no name.
- Not built yet: the field guide ID puzzle, and growing Doorbell Doug.
The opening activity, and an ongoing source of rare finds. ✅ Finding a rare mushroom in the wild must feel richly rewarding (money, journal entry, possibly a new culture to grow from). 🟡 Rarer finds need better locations, seasons, weather, or forager skill.
✅ **Find before you grow (fantastical):** a fantastical mushroom can't be grown until the player finds it in the wild at least once. The first find gives the culture to grow it from. In the journal, each fantastical species sits next to its real parent.
⚠️ **Safety note (important):** Real wild mushrooms can be deadly and have toxic look-alikes. The game should not teach real-world identification as if it were reliable. 🟡 **GUESS:** Use clearly gamified foraging, plus an in-game reminder never to eat wild mushrooms without an expert. ❓ Q-16 (reminder part still open)

✅ **Identifying finds (Andrew, 1 Dec):** wild finds come home **Unconfirmed**. Early on, an expert character must confirm them before you can sell. Later, getting the **field guide** book lets you identify finds yourself through an ID puzzle; a wrong ID that gets sold costs a lot of reputation. Full detail: `03-mushroom-species.md` section 5.

## 4.8 Saving, settings, accessibility 🟡
Auto-save. ✅ **Four save slots** (Andrew, 17 Dec): up to four games at once, picked on the title screen. Any slot can be restarted at any time (two taps to confirm). A save from before slots moves into slot 1. Pause anytime. Colorblind-friendly signals for mold (don't rely only on color). Readable text sizes.

✅ **Release notes** (Andrew, 26 Dec; built v0.70.2): the title screen has a "What's new" button that opens short notes on recent updates, with a "New!" marker until a returning player opens it. 🟡 Every word. Words in `src/data/releaseNotes.json`.

### 4.8c Hush Island ✅ idea (Andrew, 23 Dec, Q-84; shore built v0.58.0 as a test start, 🟡 numbers)
Mushrooms are planted in the ground to wake a sleeping island, on 6 effort a day, while the Hush takes back thin ground each night. Two new mushrooms are raised there, one at a time (✅ Andrew, 25 Dec: the next knot waits until the last find grows at grade A on your farm), and carried home to Wren's lab in Port Bellows (pink oyster built v0.63.0, king oyster planned), where they become crops. ✅ Andrew, 24 Dec: the island guides the player through its mechanics and goal, and its mushrooms bring the towns the player knows back to life, one town each, Saltmere first (built v0.65.0: harbour lights, Tess's terrace with a weekly Pink Night, the old lighthouse, and a harbour festival to pay for again and again; `build-brief-saltmere.md`). Rules, the lab's costs, and the build order: `build-brief-island-1-shore.md`.

### 4.8b Feedback from testers ✅ (Andrew, 24 Dec 2026, Q-85; game v0.60.0, 🟡 details)
- ✅ A small beetle in the top bar, just left of the weather (moved there from the right side, Andrew, 24 Dec), easy to avoid but visible enough to notice. On the home screen it sits in the top right corner, and on Hush Island between the weather and the knots. ✅ It stays on top of every menu, so what's on the menu can be reported too; on tall menus it moves a little right, clear of the title and tabs. It opens one form with four choices: bug, question, comment, or suggestion.
- ✅ Questions, comments, and suggestions carry one picture of the screen they were sent from (Andrew, 24 Dec).
- ✅ A bug carries the last 30 seconds of play. 🟡 That's small pictures (up to two a second, fewer on slow phones), not a video: video recording is unreliable on iPhones, works the phone hard the whole time, and Claude reads pictures but can't watch video. It also carries recent taps and keys, error messages, the saved game from just before and now, the version, and the device. The form says so, and shows the pictures.
- ✅ It goes to a private inbox: the private `mycotycoon-feedback` repo on Andrew's GitHub, through a small free Google script (set-up in `tools/feedback/README.md`). 🟡 Limits: 100 a day, 20 in 10 minutes. The script's address is in `src/data/feedback.json` (Andrew set it up on 24 Dec); if sending fails, the form offers to save a file instead.
- 🟡 The clock stops while the form is open. The Menu has a Send feedback button too. After an error the beetle glows red, and it works even if the game has frozen. On a phone held sideways, typing gives the whole space above the keyboard to the words.
- For Claude: `node tools/feedback/read.cjs <file>` turns a report into a summary, picture sheets, and saves to replay.

## 4.9 Time ✅
- A clock ticks during the day (updated after playtesting, 1 Dec). Sleeping ends the day.
- ✅ **Things to do between care tasks** (Andrew, 1 Dec). Each one uses clock time. All of them should exist as options, even if some are built later:
  1. **Forage walk:** explore the woods for wild and rare finds.
  2. **Visit Port Bellows:** chat with townsfolk, pick up tips, move the story along.
  3. **Prep the next batch:** get substrate and spawn ready ahead of time.
  4. **Tend the compost:** turn spent substrate into compost (the recycling loop).
  5. **Odd jobs in town:** small tasks for pocket money, useful early before mushrooms sell.
- ✅ **Chores are mini-games** (Andrew, 17 Dec): tending the compost, prepping the next batch and each job-board job are short, easy games, low focus but more than one button press, working by touch and mouse. 🟡 First version (game v0.20): three moves, *wipe* (drag over spots: turn compost lumps, repaint a sign, sweep crumbs), *carry* (drag or tap things to a spot: crates, logs, scraps, straw, jars) and *tap* (chop straw, label jars). About 5 to 10 seconds, no timer, no way to fail; the clock pauses while you play and the hours pass when you finish; stopping halfway costs nothing. The job board shows one job per day, so it can't be rerolled. Steps live in `src/data/activities.json` and `economy.json`. Art requests #34 to #37.
- ✅ **Chores make home-made bags (Andrew, 18 Dec, answers Q-54; built game v0.27.0, 🟡 numbers):** the two home chores feed growing, which is Stage 2 "The Hobbyist" (make your own batches instead of buying kits). Oysters only (pearl, blue), because real oysters grow on soaked straw. Numbers in `src/data/homemade.json`.
- ✅ **Compost has three jobs (Andrew, 20 Dec, built game v0.43.0, 🟡 numbers):** in real life only button mushrooms (cremini, portobello) truly grow on compost, so rich compost from Tend the compost is the **bedding for cremini trays** in the barn: starting a tray uses 2 scoops if you have them (+25% harvests); a tray still works without it. Every **other kit or home-made bag**, anywhere, takes **1 scoop for a small +10% boost** (used automatically when you start it). And you can **sell it**: Dell Pruitt at the hay cart pays more ($8 a scoop) but takes only 2 a day; the Fernhollow co-op pays less ($4) but takes 6 a day (Sell compost button / Compost button). This replaces the old flat +20% boost for home-made bags. Early cards `compost_heap` and `compost_ready` explain all this. The planting picker ("What will you grow?") always shows a Rich compost line: an ON/OFF switch when you have compost (default ON), or a hint on how to make some (v0.47.1). Numbers in `homemade.json` (`bedding`, `boost`, `compostBuyers`).
  - *Compost:* each spent kit you compost adds a scoop to the heap (up to 6; a ruined kit is bagged up and taken away instead). *Tend the compost* turns it; by the next morning those scoops are **rich compost** (bin holds 6). The chore is greyed out when the heap is empty or already turned today.
  - *Straw:* ✅ (Andrew, 18 Dec) bought from a farmer, not the store, to make more use of townsfolk: **Dell Pruitt's hay cart** at the Port Bellows market (same hours), straw bundles $2, carry up to 10. Dell is from Hollis Bend, a small hint of the farm valley chapter.
  - *Prep the next batch:* chop and soak one straw bundle into one **straw bag**. Greyed out without straw.
  - *Grain spawn:* sold at the general store and the co-op, new "Supplies" tab: pearl $4, blue $5 (after the blue oyster guide).
  - *Home-made bag:* the "+" on an empty spot offers it next to store kits. Uses a straw bag and one spawn, so about $6 against a $10 kit, plus two chore hours. If you have rich compost, a scoop goes in automatically and every harvest is 20% bigger.
  - *Risk matches reward:* home-made bags get mold 1.5x as often as store kits, shown in the mold risk line ("home-made bag").
  - *Later ideas, not to build yet:* make your own spawn from a culture (pressure cooker, still-air box); rich compost unlocks white button mushrooms, which really grow on compost; selling your own kits as part of your brand.
- ✅ The day runs from 6 AM to midnight. ✅ Slowed 10% (Andrew, 17 Dec, after a friend said time moved a bit fast): 11 real seconds per game hour. ✅ Slowed another 20% (Andrew, 26 Dec, testers found it too fast): the clock runs at 80% of that speed, 13.75 real seconds per game hour, so a full day lasts about 4 real minutes.
- ✅ **Fast forward** (Andrew, 26 Dec, v0.72.0): tap the time in the top-left corner to speed the clock up in 5% steps. 🟡 Up to 200% (Claude's pick), hold + or − to repeat, a "Normal speed" button, the speed shows beside the time, it is remembered with that save, and the clock is paused while the panel is open. Numbers in `src/data/time.json`.
- 🟡 To decide: whether shops and markets have opening hours.

## Milestones, tips and town welcomes 🟡 (v0.35.0, 20 Dec)
One guide runs the whole game: starter tips, milestone cards ("well done, here's the next step") and a welcome the first time you enter each town. The list, triggers and words are in `milestones.md`; the words themselves are in `src/data/milestones.json`, the rules in `src/game/guide.ts`. Cards never stack (one at a time), wait behind menus and goal/badge banners, point at the building with a glowing arrow, and can be turned off with Skip tips. Town welcomes pause the clock. The Mycopedia's Journey tab keeps the next step and everything shown so far.

## 4.5h Locked roads to the next town ✅ idea (Andrew, 20 Dec, Q-66; built v0.36.0, 🟡 details)
The road to each next town is blocked just past its signpost until you have its key: the coast bridge (Port Bellows reaches town level 2), the River Road toll gate (Wren's letter), the valley farm gate (Fernhollow co-op membership and, ✅ since 21 Dec, Port Bellows, Saltmere, and Fernhollow all at town level 2; see 4.5k). The signposts say "Road closed: ..." with how far along you are, the headland and mossy woods are behind the locks too, the signpost map shows a padlock and "Road closed", townsfolk hint at each lock, and each opening gives a milestone card. A town you have already walked to keeps its road open, so old saves are never locked out. Keys, tiles and words are in `src/data/towns.json` under `roads`; rules in `src/game/roads.ts`. Blockers are drawn in code until the art arrives (`map-bridge-out`, `map-tollgate`, `map-farmgate`, art-brief request 66).



### 4.5i Sleep only from 6 PM, and the Menu button ✅ DECIDED (Andrew, 20 Dec 2026; game v0.37.2)
- The Sleep button (it reads "Skip days" while every kit is sealed and needs no care) does nothing before 6 PM, every day. Until then it is greyed out. ✅ Changed (Andrew, 20 Dec, v0.42.5): the greyed button just says "Sleep" (no time on it), and tapping it says "Too early for bed! Go explore, forage, or sell in town, and come back around 6 PM if you want to turn in." (`tooEarly` in `time.json`). You still fall asleep on your own at midnight. The hour is `sleepFromHour` in `src/data/time.json`.
- No tip or milestone mentions sleeping before evening: the only sleep card is the day-1 bedtime tip from 9 PM.
- Save slots moved out of Activities into a small Menu button. ✅ Moved (Andrew, 20 Dec, v0.42.5): Menu now sits at the right end of the top bar, on the cabin and the map, and the top bar's words have no grey boxes behind them (they spoiled the look).
- ✅ Clean moved into Activities (Andrew, 20 Dec, v0.42.5): fewer buttons along the bottom. The first Activities row is "Clean the shelf · 30 min" (the room you're looking at), above Prep the next batch; with a mold spot it reads "Cut out the mold" in red, and the Activities button shows a dot. The bottom bar is now Mycopedia, Activities, Go outside, Sleep. The menu has Save slots and a Tips and milestones on/off switch.
- Closed shops are obvious (Andrew, 20 Dec): on the map every shop with opening hours (farmers' market, general store, apothecary, Saltmere market and café, Fernhollow co-op, Hollis Bend grocer, county office, feed & seed) is dimmed with a red "Closed · opens 8:00 AM" sign after hours, and shows an amber "Closes 4:00 PM" sign in its last hour. Tapping a closed door still says when it opens. Hours come from the existing data files.

### 4.5j Co-op ranks 🟡 (Andrew, 20 Dec 2026, Q-67; game v0.38.0)
- Andrew's problem: the $350 co-op share let you sell at the co-op, but once paid there was little reason to sell there; it was one more market taking about the same amounts as the coast.
- ✅ Co-op ranks (Andrew picked "ranks" from the coordinator's brainstorm). ✅ Standing must drop if you stop selling at the co-op (Andrew).
- ✅ Fade speed (Andrew, 20 Dec): points shrink 10% every morning, so a week away loses about half.
- 🟡 How it works: every dollar you make selling at the co-op is a standing point. Ranks: Member (0), Bronze (300 points), Silver (900), Gold (2,000). Bronze: the co-op pays 5% more and takes 25% more of each mushroom at full price; Silver +10% / +50%; Gold +15% / +75%. Slipping a rank (or gaining one) is a line in the morning report.
- 🟡 Pacing guess: selling about $30 a day there on average holds Bronze, about $90 holds Silver, about $200 holds Gold (steady points are roughly 10x the daily average).
- The co-op market shows "Co-op standing: rank · points · next rank at N"; tap it for what each rank gives. Otis's desk lists member perks before you buy the share; the "Co-op member" milestone mentions ranks.
- Numbers and words: `src/data/towns.json` (`fernhollow.ranks`). Rules: `src/game/coopRank.ts`.
- Not built (from the brainstorm, ask Andrew first): rank perks like rare spawn, cheaper logs, steady prices, a request board, supply credit.

### 4.5k Towns grow together ✅ (Andrew, 21 Dec 2026, Q-79; game v0.48.0)
- Andrew's problem: co-op ranks make Fernhollow pay best, so it outgrew the earlier towns.
- ✅ **Gate:** Hollis Bend opens with co-op membership plus Port Bellows, Saltmere, and Fernhollow all at town level 2 ($500 sold or delivered in each). The road sign lists what is still missing. This makes Saltmere (Tess's trial order and the stall permit) a required stop. A road that has already opened, or a town already walked to, stays open.
- ✅ **Catch-up price:** among those three towns, counting only the ones you can sell in, a town below the highest level pays 10% more for each level it is behind, up to 30%. It stops by itself once the levels match, and applies to everything sold at that market, wild finds included. Not to orders.
- 🟡 Shown as a gold "+10% prices" under the town level at the market (tap for why), and once in the morning report when a town falls further behind.
- Co-op ranks are unchanged. A Gold co-op (+15%) still beats a town one level behind (+10%), but not one two levels behind (+20%).
- Why both: in a simulation, a gate alone worked once and then the towns drifted apart again. Level 3 was too slow a gate ($1,500 in each town).
- Numbers and words: `src/data/towns.json` (`townLevels.catchUp`, `roads.valley.needs`). Rules: `catchUpBonus()` in `src/game/towns.ts`, `src/game/roads.ts`.
- ❌ Otis's consignment shelf (Claude's first idea): Andrew said no for now (20 Dec). 🔒 LATER: consignment is held for the island expansion (see 07-open-questions Q-68).

## 4.5k Cinder Ridge town, lodge gate and audits ✅ DECIDED (Andrew, 20 Dec 2026, Q-72; game v0.44.0, 🟡 numbers)
- Road key: 3 of Gus's grocer contracts delivered on time, not in a row (`towns.json` `roads.ridge.needs.contracts`; raise to 5 after playtest). Counter `towns.hollisbend.contractsDone`.
- Lodge (Bea, 11 AM to 9 PM): one delivery of 3 different grade-A kinds at 500 g each, wild finds count, plus the food-safety certificate. The three kinds are kept back from other orders; paid at the lodge price. Afterwards she buys everything at 1.6x, 300 g/day full price per species, rare +20% (🟡).
- Audits (`towns.json` `audits`): Gus and Bea each every 30 days, heads-up 2 days before (log + banner, and the Orders page), pass = next in 30 days, fail (mold in the rooms) = that buyer will not buy for 7 days, Gus's current contract is cleared, streak and certificate kept. Code: `src/game/towns.ts` (`auditMorning`).
- Audit order (21 Dec, bug fix): each morning the cleaners work first, then the auditor looks. Before this the auditor came first, so cleaners could not help. A cleaner can still miss a spot (15% for a new hire, down to 2%).
- Deep clean (✅ Andrew, 21 Dec, including the guaranteed pass and prices, Q-78): from the 2-day heads-up, pay in a grow room's Activities or on a cleaner's card. Every grow space is scrubbed the night before the visit, so that audit passes. $5 per rack with one of your cleaners, $12 without (`towns.json` `audits.deepClean`). Code: `src/game/deepClean.ts`.
- Worker cards (✅ Andrew, 21 Dec): tap a worker in a grow room to see a bigger picture, reassign or fire them, and choose cremini or portobellos for all barn pickers.
- Job board: 6 pickers, 6 cleaners (`staff.json`), shown 4 per page.
- Map: map.json widened to 150 columns; Cinder Ridge at columns 110-149; signpost mini map spaced Fernhollow, Hollis Bend, Cinder Ridge.
- Not yet: mine tunnel, morels, porcini, enoki, nameko (step 2); truffles, pigs, barn, oil (step 3).

## 4.5m Cinder Ridge: Bea's trust, truffles, and pigs ✅ DECIDED (Andrew, 22 Dec 2026, Q-80; 🟡 numbers)
- **Bea's trust** is three stages shown at the lodge. Stage 1: restaurant licence ($1,200; inspections 3, 6, and 9 days after booking; each announced 2 days ahead; any mold fails, rebook free after 7 days) plus one delivery of 5 grade A kinds, 1 kg each, one kind wild. Stage 2: 300 g grade A truffles, 2 kinds (was 500 g; ✅ Andrew, 23 Dec, Q-83). Stage 3: listed, not built.
- **Groves:** fir pasture (Oregon white and black) and truffle orchard (black, rare white). 8 spots each, about 15% a day to ripen, rot after 7 days.
- **Rake** ($40): 30 minutes, 35% chance, half come up unripe; never better than grade B.
- **Home barn** ($1,200, 2 stalls; $1,500 for 4). **Piglet** $250 from the Pruitts, 5 training days, name picked from a list. **Feed** $3 a scoop at the general store. No feed only means no hunting.
- **Pens** $300 per grove. Dell's trailer $35 plus 7 scoops of feed.
- **Hunt:** 3 finds a day; 2.5 seconds to tap Dig, or the pig eats the truffle and that spot rests 10 days. Pig truffles are grade A.
- **Selling:** truffles keep about 5 days at full price. White truffles sell only to Bea, any time.
- **Choices made in the build, change if wrong:** stage 2 accepts both kinds from one grove; Wren's first check teaches a truffle (no ID puzzle); the mine stays shut and says so.
- All numbers live in `src/data/truffles.json` and `src/data/towns.json`.
- **Rested pig (✅ Andrew, 22 Dec; 🟡 numbers):** a trained pig that has slept a night in the home barn finds 4 a day, not 3, for 5 days, counted from the day she reaches a pen (a pig going up straight from training counts as rested). A bonus only; nothing happens if she stays in the pen. Shown on her card at the pen and the barn.


## 4.5n Cinder Ridge: the old mine and the ridge's wild finds ✅ DECIDED (Andrew, 22 Dec 2026, Q-80; 🟡 numbers)
- **Lease:** after Bea's truffle delivery, at the mine. Tunnel $2,000 (one rack of 8 bottles); gallery $3,000 (two more racks, Cinder Ridge town level 2). Cold-room fan $180, $105 for each gallery rack, after the shed roof like all automation. Cold-room mister (v0.81.0, fixes a gap a tester found: the mine could only be aired, so unattended bottles came out grade C): the same prices and rules. ✅ Each room has its own add-on; no one-purchase fit-out, for the mine or for Sheds B to D, because finding each add-on is part of paying attention (Andrew, 1 Jan 2027).
- **Climate:** always 50°F, and the weather never changes how fast bottles dry or go stale. Mold spreads along a rack (25%).
- **Enoki** (mine only): 10 + 3 + 4 days, 2 harvests of 400 g, $18 per 100 g. Notes $90, bottle $14. **Nameko:** 8 + 2 + 3 days, 3 harvests of 350 g, $18 per 100 g. ✅ Nothing else grows in the mine (Andrew, 23 Dec, Q-83). Notes $110, bottle $16. Sold at stores.
- Pickers and cleaners can work the mine. Gus's contracts don't ask for mine mushrooms.
- **Wild:** morels ($45 per 100 g) and the poisonous false morel on the burned ridge, only the morning after a rainy day; porcini ($30), hedgehogs, and chanterelles in the snow under the pines.
- **Made-up mushrooms:** Captain Pinchworth (Saltmere) and Old Mother Mossy (burned ridge), journal pieces for now. **Fair luck:** each of the five is guaranteed by the 15th pick in its patch until you've found it.

## Installing gear ✅ DECIDED (Andrew, 26 Dec 2026, Q-87; game v0.73.0, 🟡 details)

Anything from a shop's Gear tab (humidifiers, fans, climate systems, humidity tent, air filters, dehumidifier, bigger compost heap) arrives boxed and does nothing until it is installed. Walking into where it belongs shows a panel with one Install button. The truffle rake is sold only at the Cinder Ridge trading post.

## Truffle oil and Bea's signature menu (Q-80 part B) · built 23 Dec, 🟡 numbers
Built: the infusion bench ($800, shows at the cannery once you've had a truffle; 40 g of truffle and $6 of oil make 4 bottles in 3 nights), Bea's signature delivery, her weekly tasting menu (1.2x the lodge price, +10% a week up to +50%), 6 bottles a week over the counter at $35, the white truffle auction (one an evening from 5 PM, highest of 2x, 3x, and 4x), and the break-through scene that sets the deep chamber open. To check after play: every number; with one bench, 24 bottles takes at least 18 nights; the auction as written always pays 4x, so it is a short show rather than a gamble. Words and numbers: `src/data/signature.json` and `cannery.json`.

## The deep chamber, the five puzzles, and the island (Q-80 part C) · built 23 Dec, ✅ design (Andrew, 22 Dec), 🟡 numbers and words
Everything here is in `src/data/fantastic.json` (words, clues, answers, numbers).
- **Opens** when Bea's signature menu is delivered. The mine door then asks: deep chamber or tunnel. Workers can't be placed there.
- ✅ **How hard (Andrew, 23 Dec):** compelling and slightly difficult, but not hard: just enough to get the player thinking.
- ✅ **Thinking, not a checklist (Andrew, 24 Dec, after playing):** the first five puzzles were too easy: they felt like a checklist of actions. The player must have "brain-equity" in the solving; reading clues and doing prescribed actions is not enough. From 20 ideas he picked The Doorstep Test (swapped for Slippery Doug on 25 Dec), Level the Boat, The Grumpy Gearbox, Chain Pop, and Mossy's Fortunes. Built the same day (v0.61.0). 🟡 how hard each one is.
- 🟡 **Every game is different:** each game gets its own version of each puzzle, so friends can't pass answers along. Boards come from `src/data/puzzleBoards.json`, made and checked by `tools/make-puzzles.mjs` (each can be solved, has few answers, and has a tempting wrong idea).
- 🟡 **Clues are evidence, never instructions.** Each is something somebody noticed, true in every game.
- **Unlocking a mushroom:** find it in the wild, collect its three clues in its own town, then solve its puzzle. The Mycopedia's **Cave air** page lists all five, the clues you have, and where to look for the rest. People who hold a clue are always out 8 AM to 7 PM.
- **Wrong answers** cost 10 minutes and nothing else, and trying things out is free. 🟡 Wren gives three hints when asked, 10 minutes each: where to look, how it works, and nearly the answer. Your clues can be read from inside the puzzle. Solved once, solved for good.
- **Growing:** five shelves for any mix, and Mossy only in her own nook. No mold, misting, or weather. Only Bea buys them.

| Mushroom | Puzzle (answer) | Grows | How it behaves |
|---|---|---|---|
| Doorbell Doug | **Slippery Doug (✅ Andrew, 25 Dec, in place of The Doorstep Test):** he slides over a wet floor until something stops him, and must stop on his jar. Three floors: no pegs, one peg to place, then two. | 10 days, 300 g, $60 per 100 g | Knocks on days 3, 6, and 9 and waits 2 days for the right answer; a missed knock costs quality. Once you've grown one, he tells you each morning which bags need care. |
| Captain Pinchworth | **Level the Boat:** load four crates of unknown weight until the boat sits flat; one seat stays empty, the game says how many notches each crate moves the marker, and you can write down each crate's weight. Distance from the mast counts as much as weight. | 12 days, 500 g, $50 | Needs a cremini tray: one cremini kit, or $40 for a tray. |
| Grumpus | **The Grumpy Gearbox:** two boards. Lay a limited number of gears so his fan, and then his back scratcher too, turn the right way. | 14 days, 400 g, $70 | Every peek costs 15%, down to 40%. |
| Puffball McGee | **Chain Pop:** three rooms. Clear each in 2 or 3 pops by planning the chain. Full puffballs blow twice as far, so the order matters. | 10 days, up to 3.2 kg, $12 | The morning he's ready he starts at 100 g and doubles every hour from a random hour (7 to 10 AM). Too late and he bursts, then regrows in 5 days. |
| Old Mother Mossy | **Mossy's Fortunes:** work out her marks from six old fortunes and their pictures, then read two new ones. A mark upside down means the opposite. | 14 days, 200 g, $150 | Tells a fortune at each harvest, in turn: 4 free kits, a ripe white truffle, or Bea paying 25% more for 4 days. |

- **The island:** the fifth different one you pick makes the fog lift. A card says so, and an island shows on the travel map. Sailing there is Q-81.
- **No marks on the ground (✅ Andrew, 25 Dec; replaces the scratch clues):** raking is a guess on any grove tile, and finding the exact spot is the pig's job. 🟡 Rake chance raised from 35% to 75% (it applies only when a ripe truffle is on your tile or next to it): about 1 rake in 4 or 5 should find one.

## The farm that runs itself (Q-81) · part 1 built 25 Dec, ✅ design (Andrew, 22 and 25 Dec), 🟡 numbers and words
✅ **Growers come in steps (Andrew, 26 Dec, Q-86):** one grower, for any one place, after your first delivered Gus contract; one for every place once Bea takes you on as a supplier. The driver, the manager, and the boat still wait for the first made-up mushroom.

Growers keep racks planted from a standing order, a driver sells the morning's picking on shop shelves (they keep 15%), and a manager looks after it all. Three days that the team could have handled alone will unlock sailing. Full rules and what was built: `build-brief-land-automation.md`.

## Port Bellows street lamps ✅ idea (Andrew, 30 Dec 2026, Q-89; game v0.75.0, 🟡 details)
✅ A side quest: fix the street lights so business can stay open longer. It is the small, early echo of Saltmere's harbour lights and lighthouse.
- 🟡 Six lamps start out dark. Walk up to one and pay $15. It lights up for good.
- 🟡 With all six lit, the farmers' market closes at 7 PM (was 4 PM) and the general store at 8 PM (was 6 PM). The apothecary keeps its hours.
- 🟡 Marge tells you your uncle used to keep them going, and a ledger page follows.
- Numbers and words: `src/data/lamps.json`. Rules: `src/game/lamps.ts`.

## Land and buildings ✅ DECIDED, not built (Andrew, 30 Dec 2026, Q-90)
✅ Players place their own buildings and buy land around the cabin, because expanding doesn't look like much today. Closer to RollerCoaster Tycoon than Stardew. It is the next build after the ledger, ahead of trade journeys and challenges. Plan and show Andrew the layout rules first.
🟡 Ideas only: limited land, spots that affect profit (damp and shady saves misting, crowding spreads mold), and a working yard with crates, a loading area, and your company sign.

