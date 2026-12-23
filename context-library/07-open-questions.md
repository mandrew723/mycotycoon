# 07 · Open Questions

Answer any of these in any order, even with a one-word reply. When one is answered, Claude updates the matching file and removes it here.

## Big picture (answer these first)
- **Q-01 · Realism.** How true to real mushroom growing should it be? Close to real (players could actually try it at home), or loosely inspired and simplified for fun?
- **Q-02 · Audience (partly answered).** First players are Andrew's friends. Still open: if it's ever released, who is it for, and any age to avoid?
- **Q-08 · The money moment.** What pushes the hobby to start earning? Rising costs, a friend asking to buy, a story event, the player's choice?

## Player journey and story
- **Q-06 · First choice.** At the start, how many mushrooms can the player choose from, and does the choice matter later?

## Content
- **Q-16 · Foraging safety (partly answered).** The ID approach is decided (expert first, then the field guide puzzle). Still open: should the game show a real-world safety reminder, such as "never eat wild mushrooms without an expert"?


## Systems
- **Q-15 · Currencies.** Money only, or money plus reputation/stars?
- **Q-30 · Seasons.** Should the weather follow seasons (wet winters, dry summers)? (Built for now: no seasons. Forecast accuracy is decided: further-out days are more likely to be wrong.)

- **Q-55 · Towns that grow (Andrew, 18 Dec).** If you help a town's economy enough, more people move there and its farmers' market buys more at full price. Fits the daily "full price up to X kg" limits each market already has. Open: what counts as helping (sales, orders, buying from townsfolk like Dell's straw?), how fast a town grows, and whether it shows on the map (new houses, more stalls). BUILT as 🟡 (19 Dec, game v0.32.0): helping = money from selling there plus orders delivered there; levels 1 to 5 ($500, $1,500, $4,000, $10,000); each level +25% full-price limits, grocer +2%; shows as a level and a news line, no new houses yet. Still open: buying from townsfolk counting, houses on the map.

- **Q-56 · Hollis Bend and more depth (18 Dec).** Andrew and his wife finished everything in about 2 hours (all purchases add up to about $5,000). Plan v1 (🟡): Hollis Bend town + food-safety inspection gate (fail = 7-day wait only), big barn with levels 1 to 5, cremini/portobello and golden oyster, wholesale grocer crate contracts with streaks, hen of the woods on one oak every 28 days, town levels (Q-55), then levels for the shed, loft and log yard. Open: the order, the inspection rule, buy or rent the barn, 28-day return instead of seasons (Q-30). Plan doc: https://claude.ai/artifact/UEmH32aAdcyHiHLCaLGA8x ANSWERED in part (Andrew, 18 Dec): the build plan and order are approved; start with the Hollis Bend town. Also ANSWERED (Andrew, 18 Dec): inspection fail = 7-day wait only; buy the barn outright from the Pruitts; no seasons for now, hen of the woods returns every 28 days.
- **Q-57 · Wandering townsfolk (Andrew, 18 Dec).** DECIDED: one or two townsfolk now and then walk around town; tap or talk to them for one or two lines. The lines are story-like hints, not obvious tips (like Breath of the Wild townsfolk): "rainy week coming, the forecast says", "saw a moldy log out by the creek, no time to forage". Build after the Hollis Bend town, before the barn. BUILT 18 Dec (game v0.30.0, PR #36): hints read live game state (forecast, demand spike, orders, mold, inspection, next step). Still 🟡: the names, how many lines each person has, how often hints vs story, hours out and how often they move (all in `src/data/townsfolk.json`).

- **Q-60 · Goals from the start (Andrew, 19 Dec).** DECIDED: add long goals from early game (streaks, sales goals, foraging goals) that reward the player as they play; folded into step 4 with grocer contracts, hen of the woods and town levels (`build-brief-goals-step4.md`). ANSWERED (Andrew, 19 Dec): some rewards are money, plus badges for milestones like special mushrooms, selling amounts and finding new towns; if you break a streak you keep what it earned (the 10-day mold-free badge stays). BUILT 19 Dec (game v0.32.0, PR #46): 8 goal tracks with ribbons and Collect, 19 badges, best-run streaks. See `04-systems.md` 4.5e.

- **Q-61 · Expansions keep up with towns (Andrew, 19 Dec).** DECIDED: a few more expansions for every grow room and the cannery, since towns grow. Design (🟡 numbers): each new expansion needs its town at a set town level, so capacity grows with demand; shed, loft, log yard to 5 racks, barn to 7, cabin shelf, second tent; cannery gets 2 more drying racks, 2 more tea tables and a drying oven; the apothecary buys 25% more per Port Bellows level (`build-brief-expansions.md`). BUILT 19 Dec as 🟡 (game v0.33.0): see `04-systems.md` 4.4a and `04d-processing-and-staff.md`. One call the build made on its own: dried packs now take 2 nights (were 1) so the drying oven can save a night; tell the build thread if you'd rather the oven do something else. Still open: art for a second tent and the drying oven, and whether the nine place buttons at home are too many on a phone.
- **Q-62 · Graphical Your Kits menu (Andrew, 19–20 Dec). BUILT in game v0.34.1 (PR #51).** DECIDED: the Kits chip opens picture cards, readable on a phone, with what's growing on its own tab. Plan (🟡 details): Kits tab and Growing tab, 8 big cards a page, nothing under 16px, building buttons on Growing, supplies get stand-in pictures until art request `ui-supplies` arrives (`build-brief-your-kits.md`). Still open: is 'Growing' the right tab name, and should tapping a Growing card take you to that spot (left out for now)?
- **Q-63 · Milestones and town welcomes (Andrew, 20 Dec).** DECIDED: milestones congratulate the player on what they just did and point to the next step or building (e.g. first harvest, then sell at the farmers' market, mind its hours); the first walk into each town shows a welcome that explains its buildings; a running list lives in `milestones.md`. Plan (🟡): starter tips and milestones become one guide; a Show me arrow on the building; town welcomes pause the clock; a Journey tab in the Mycopedia to reread them (`build-brief-milestones.md`).
- **Q-64 · Turning milestones off (20 Dec).** 🟡 Built as the guess (v0.35.0), waiting for Andrew's play. Guess: Skip tips turns off both tips and milestone cards; the Journey tab still works. Or should milestones keep showing when tips are off?
- **Q-65 · Old saves and milestones (20 Dec).** 🟡 Built as the guess (v0.35.0), waiting for Andrew's play. Guess: games started before milestones skip the ones already passed, but each town welcome shows once on the next visit to that town. OK, or skip those too?
- **Q-66 · Lock the road to each next town (Andrew, 20 Dec).** DECIDED: lock the road itself, after research on other games (Stardew, Animal Crossing, Pokémon, Slime Rancher, Oregon Trail). ✅ Andrew approved the keys: coast road bridge is rebuilt at Port Bellows town level 2; the river road toll gate opens with Wren's letter; the valley road opens with Fernhollow co-op membership. 🟡 Details (towns already visited stay open, blockers are visible with a sign saying what opens them, a milestone when each opens) in `build-brief-road-locks.md`. ✅ No paid shortcuts past a lock for now (Andrew, 20 Dec). **BUILT 20 Dec (game v0.36.0, PR on branch claude/project-thread-oi3ui4-roads): all three roads, stand-in art, waiting for Andrew's play.**
- **Q-67 · A reason to sell at the co-op (Andrew, 20 Dec).** Andrew: after paying $350 there's little incentive to sell at the co-op. ✅ DECIDED: co-op ranks, and standing drops if you stop selling there. ❌ Not Otis's consignment shelf. 🟡 Built in game v0.38.0 (PR #57): points = dollars sold at the co-op, fading 10% a day (✅ fade speed chosen by Andrew); Bronze/Silver/Gold give better prices and more full-price demand there (04-systems 4.5j). OPEN: Andrew to play it and tune the numbers; whether ranks should add perks like rare spawn or cheaper logs.
- **Q-68 · 🔒 LATER: sail to a new island (Andrew, 20 Dec).** Once this land's towns are all explored, the player sails to a new island. The island only opens once the business on the current land is fully managed and fully automated, and consignment (leaving goods for a shop to sell for you) should be part of that. Not to be built yet.
- **Q-71 · More wild mushrooms in the inland towns (Andrew, 20 Dec).** ✅ DECIDED (plan approved as listed). Fernhollow village and Hollis Bend each get their own forage patch, like Saltmere. Fernhollow: bitter oyster, black trumpet, bleeding tooth, cauliflower mushroom, Grumpus (very rare, made-up). Hollis Bend: giant puffball, wine cap, phoenix oyster, devil's fingers, Puffball McGee (very rare, made-up). HELD BACK for later towns: morel, enoki, nameko, porcini and truffles (Cinder Ridge: truffles from a pig-only orchard, Andrew 20 Dec), matsutake (Larchmere), cordyceps, reishi, king oyster and the other benched made-up mushrooms. 🟡 Odds, sizes and prices are guesses. Built v0.43.0 (PR 67). Still open: what the two made-up mushrooms DO once found (Grumpus gives more if left alone, Puffball McGee swells then pops: for when they can be grown); whether wine cap and phoenix oyster get growing kits; Cinder Ridge's patch (morel after rain on the burned ridge) when that town is built.

## Style

- **Q-21 · Event tone.** Oregon Trail events can be harsh (losing a whole batch). How punishing can random events be while still feeling cozy? *(Game v0.4 has a first version of contamination to react to: always a one-day warning, and only one kit at risk. See `04-systems.md` 4.2.)*
- **Q-25 · Temperature (partly answered).** Temperature now comes from the daily weather and speeds up drying on hot days. Still open: should it become its own meter to manage (for example heat waves in summer), or stay in the background until bigger grow spaces?

- **Q-32 · Player character.** One fixed character (gender-neutral forager), or let players pick a look at the start?
- **Q-34 · Missed orders.** Right now missing Marge's order costs nothing. Should it cost something small later (like reputation, see Q-15), or stay penalty-free because the game is cozy?
- **Q-38 · Market limits feel.** Each market now pays full price for only so much of each mushroom a day, then half price. After playing: does it feel like a fair push to expand, or like a punishment? Are the amounts too tight or too loose?
- **Q-39 · Saltmere's gate.** Is a trial order for Tess plus a $250 permit the right size of hurdle for the first new market?
- **Q-42 · Shaggy mane price (17 Dec).** The melting timer is a keeper. Still to check: is $8 per 100 g worth the walk to the headland?
- **Q-43 · Demand spikes (17 Dec).** Built as you described (morning news, 1.5x, one day). After playing: about 2 mornings in 5 the right amount? Should a spike also raise how much the market takes at full price?
- **Q-44 · Chestnut price (17 Dec).** Pearl oyster now sells at $11, blue $12, lion's mane $20, but chestnut at $14 with a $14 kit and a $500 loft. Should chestnut pay more (say $18 to $20) so the loft feels worth it?
- **Q-47 · Inland gates.** Journal letter, food-safety inspection, chef's tasting: do these feel like fair hurdles?
- **Q-36 · Lion's mane misting.** Lion's mane bruises when you mist it by hand, so it needs the humidifier first. Fun twist, or annoying?

## Answered (1 Dec 2026)
- **Q-41 · Wild mushrooms for orders → ANSWERED (Andrew, 17 Dec):** only mushrooms you grow count toward orders. Wild finds still sell at the market. The 16 Dec rebalance numbers stay a 🟡 GUESS until played.
- Q-12: Real **and** fantastical, funny-named mushrooms, with rarity tiers.
- Q-17: Flat UI for the prototype, pixel art for the final game.
- Q-03: Pokémon Game Boy games and Stardew Valley for the pixel look. Likes farming-sim economy, not farming-sim feel.
- Q-04: PC first, mobile alongside (both at once if possible).
- Q-07: Foraging continues all game; the player walks a world with fast travel.
- Fantastical share: a small share of the roster is fantastical (10 active, 18 benched).
- Magic and medicinal: no magic mushrooms for now. Medicinal benefits are OK, handled lightly (see `03c-medicinal-lore.md`).
- Q-19: Mushroom names mix parody and original, leaning original.
- Q-11: First playable has pearl oyster, blue oyster, lion's mane, chanterelle (forage-only) and Doorbell Doug (silly, must be found first).
- Q-18: Not everything can be farmed. Chanterelle, porcini, matsutake, black trumpet and white truffle stay forage-only; morel and black truffle are huge late-game projects.
- Q-20: Fantastical species sit next to their real parents in the journal.
- Q-22: White truffle is the only real Legendary.
- Q-23: Yes to curiosities (inedible/toxic, sold to museums and collectors, never eaten).
- Q-16 (part): Finds start Unconfirmed; an expert confirms them early on; the field guide book later unlocks self-ID as a puzzle.
- Q-10: Yes to a storyline that sets tone without being critical.
- Q-24: Burnt-out worker inherits a cabin on land near the quaint town of Port Bellows.
- Q-05: A clock ticks during the day; sleeping ends the day (changed after playtesting).
- Goals: learning project for friends to play; selling it is a long-term dream. 5 to 8 hours a week. Andrew directs, Claude builds. Start free. Mushrooms only grown in the game.
- Q-26: 32-pixel detail is right for close-ups; faces go on fantastical mushrooms only.
- Q-13: Daily care taps (Mist and Fan each day). Dials or mini-games could come later as upgrades.
- Q-27: The farmers' market is open every day.
- Q-28: Harvests stay fresh forever (no spoilage).
- Q-29: First prices OK, then rebalanced the same day so mushrooms beat odd jobs: $8 per 100 g pearl oyster, $10 kit, $20 tent, $35 second spot, one odd job a day for $3 to $5.
- Weather: minor but real effect on drying and fresh air; further-out forecast days are more likely to be wrong, revised nightly.
- Q-14: Money unlocks things (gear and spaces). A few things still need experience first, like growing a wild-only species.
- Progression: tiers counter → shelf → grow tent → old shed → business approved; gear automation early, staff late; picking and clean-up by hand until staff; foraging always available.
- World: first visit to a place is on foot, then fast travel unlocks.
- Q-33 (13 Dec): Capacity grows forever both ways: endless upgrade levels per building, and new grow houses come with new towns and climates. Demand stays the real limit. (19 Dec: built for every building, each new rack gated by its town's level, Q-61.)
- Q-09 (13 Dec): No ending; the game goes on forever. Late game, the player is a business owner who sometimes explores.

- Q-37 (14 Dec): The field guide is only needed for mushrooms you've never found; known ones are recognized on sight.
- Q-45/Q-46 (17 Dec): Next chapters go inland in this order: Fernhollow (river forest), Hollis Bend (farm valley), Cinder Ridge (mountains).
- Q-40 (17 Dec): Grow buildings are tended only in their own town; the place buttons switch only between buildings where you are.
- Q-35 (16 Dec): After the shed comes expansion to new towns: Saltmere first (trial order + permit, daily market limits, net loft with chestnuts, shaggy manes on the headland).

- **Q-73 · Early progression and automation costs (Andrew, 20 Dec).** ✅ DECIDED, built in game v0.45.0 (see 04-systems 4.4c): store kits after 3 home-made bags; shed after the grow tent; climate systems after the shed and a little dearer; automation bought per space with add-ons. ✅ Andrew (20 Dec): ALL automation waits for the shed, the cabin humidifier and timer fan included (lion's mane waits too). Numbers are guesses to tune after play.

## Your own ideas
- Is there anything already in your head (a scene, a mechanic, a character, a name) that isn't captured anywhere here? That's the most valuable input of all.
- Q-31 (13 Dec): Sprites 1.5x bigger for enhanced pixel art: 24 px map, 48 px close-up, shown at 2x.
- Q-48 (17 Dec): The processing facility is the old cannery on the Port Bellows dock, not Hollis Bend.
- Q-49 to Q-52 (17 Dec): Teas and dried packs first, tinctures later as the big step. Reishi is growable only for teas and tinctures. Staff are named townsfolk. Unpaid staff take the day off instead of quitting. (Still open from Q-50: cordyceps, turkey tail, chaga, snow fungus.)
- Q-54 (18 Dec): Home-made bags. ANSWERED by Andrew: yes, build the first version (prep makes straw bags, compost gives rich compost, spawn at the store, bags a bit riskier); straw comes from a farmer at the Port Bellows market, not the store. Numbers are 🟡. Follow-up (Andrew, 20 Dec): compost is now the bedding for cremini trays (2 scoops, +25%), a small boost for any other kit (1 scoop, +10%), and sellable to Dell Pruitt ($8, 2 a day) or the Fernhollow co-op ($4, 6 a day); see 04-systems 4.9. Tray and boost numbers 🟡.
- Q-53 (18 Dec): Shops. ANSWERED by Andrew: all kits, equipment and automations are sold at the general store or any co-op, not at the shed, loft or cannery. Buildings (repairs, racks) stay on the map. ANSWERED (Andrew, 18 Dec): Saltmere does not need a shop. Still OPEN 🟡: should co-op and store prices ever differ? Log yard gear prices ($70 / $45 / $120) are guesses.
- **Q-58 (18 Dec, barn build).** 🟡 Golden oyster's heat bonus needs a 75°F day, but the weather is the same everywhere and only about 5% of days reach it. To make the bonus show up I made the barn run 10°F warmer than the weather (`warmthF` in `rooms.json`), about 1 day in 5. Keep that, or should the whole valley be warmer, or the cabin too? Recommended: keep the barn-only warmth.
- **Q-59 (18 Dec, barn build).** 🟡 Barn pacing. With the brief's numbers a full rack of cremini first pays out about 2 weeks after planting (9 days colonizing, 2 pinning, 3 fruiting) and the grocer pays 70%, so about $400 per flush per rack at grade A. Level 2 ($800) is paid back in about 20 to 30 game days from the barn alone, not 6 to 10. Playtest first; if it drags, the cheapest fixes are 1,000 g trays or a $11 cremini price. Also: portobello demand at the coast markets (300 g) is my guess, and the grocer only takes whole 2 kg crates, so a small golden oyster batch sells better at the coast markets.
- **Q-72 step 1 built (21 Dec, v0.44.0).** 🟡 Guesses to tune after play: lodge price 1.6x, 300 g/day full price, rare +20%; the gate is paid at the lodge price; the 3 gate kinds are kept back from other orders; wild finds count for the gate; audits are skipped by an unattended-mold kit the same way the inspector is; road key set at 3 contracts (Andrew floated 3 to 5); the signpost mini map moved Fernhollow and Hollis Bend to fit a third stop; Hank, Wilda and the four new helpers are stand-in art (requests #81-88).
- **Q-75 · Visiting stall at the market (Andrew, 21 Dec).** ✅ DECIDED: a visiting stall beside the hay with coffee grounds, a hand-painted sign, or a mystery spawn jar. 🟡 Still to tune after play (game v0.48.0): prices $3 / $6 / $3, coffee saves 1 day, the sign adds 20% full-price demand for the day at every town level (✅ Andrew, 22 Dec), the jar has a 1 in 4 chance of two bags; sellers take turns one per day.
- **Q-78 (21 Dec, fair audits).** ✅ ANSWERED (Andrew, 21 Dec): a paid deep clean guarantees that audit passes. Prices: $5 per rack one of your cleaners looks after, $12 per rack without. Audit rules are unchanged: every 30 days, 2-day heads-up, a fail stops that buyer for 7 days, and then the auditor looks again.
- **Q-79 · Keep town levels growing together (Andrew, 21 Dec).** ✅ DECIDED: level 2 gate plus a catch-up price, built in game v0.48.0 (04-systems 4.5k). OPEN: tune the 10% per level and 30% cap after play.
- **Q-80 · Bea's trust in three stages (Andrew, 22 Dec).** ✅ DECIDED. Andrew found the lodge far too easy and wanted Cinder Ridge to be the compelling late-game chapter. Stage 1: the county restaurant licence (🟡 $1,200; three inspections, each announced at least 2 days ahead so you can book a deep clean, Andrew's rule) plus one delivery of 5 different grade A kinds, 1 kg each, at least one wild, opens selling to the lodge. Stage 2: 500 g of grade A truffles in 2 kinds (only a pig finds grade A) opens the mine. Stage 3: 24 truffle oil, 2 kg of mine mushrooms and 200 g of truffle earn Bea's weekly tasting-menu order and white truffle auctions. Bea buys white truffles at any time. Saves that are already Bea's supplier keep it (stage 1 done). After that: auctions, your own truffle orchard, pig keeper (🔒 later). Brief: `build-brief-cinder-ridge-2-truffles.md`. 🟡 All numbers.
- **Q-80 build (22 Dec).** 🟡 To check after play: every number; whether stage 2 should need one kind from each grove; whether "at least one wild" should mean one whole 1 kg kind (as built).
- **Q-80 mine build (22 Dec).** 🟡 To check after play: every number; fair luck at 15 picks (on the burned ridge that is about five rainy spells); whether the mine should need mine-only mold.
- **Q-82 · Teaching the first home-made bag (Andrew, 22 Dec).** ✅ DECIDED: a forced step-by-step tour replaces the one long tip, and the job board tip shows when the player is short for their first bag. 🟡 To check after play: the words; stopping the clock during the tour; starting it only in Port Bellows.
- **Q-83 · Economy check (23 Dec).** 🟡 Suggestions from simulated games, waiting for Andrew: a market limit on wild finds and one forage spot (not two) in the mossy woods; 300 g (not 500 g) for Bea's truffle order; the mine takes only enoki and nameko, at about $18 each; the last rack or two in each building at about half price; the island boat at about $25,000. Smaller ones, and what was and was not tested, are in the report: https://claude.ai/artifact/3APxeM1qyXst56KBBwC4dN
