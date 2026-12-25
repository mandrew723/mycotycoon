# MycoTycoon Context Library

**Status:** Draft v0.41 (17 Dec 2026). Skeleton only. Expect most sections to change.

This folder is the single source of truth for what MycoTycoon *is*. It is written for two readers:

1. **Andrew** (the designer), to organize and grow ideas.
2. **Claude Code** (the builder), to understand the game before writing any code.

## How to read the markers

| Marker | Meaning |
|---|---|
| ✅ **DECIDED** | Andrew has confirmed this. Build on it. |
| 🟡 **GUESS** | Claude filled this in as a starting point. Not confirmed. Change freely. |
| ❓ **Q-##** | An open question for Andrew. All of them are collected in `07-open-questions.md`. |
| 🔒 **LATER** | Deliberately postponed. Don't design or build it yet. |

Right now, almost everything is 🟡. That's expected. The goal of v0.1 is to give you something to react to.

## Files

| File | What's in it |
|---|---|
| `00-vision.md` | The one-page pitch: what the game is, who it's for, how it should feel. |
| `01-core-loop.md` | The moment-to-moment and day-to-day things the player repeats. |
| `02-player-journey.md` | The arc from curious forager to hobby grower to mushroom business owner. |
| `03-mushroom-species.md` | Species overview: the three ratings (FIND, GROW, SELL), rarity tiers, and design rules. Replaces the old 15-species placeholder list. |
| `03a-real-species.md` | 31 real edible mushrooms, plus "curiosities" you find but never eat. |
| `03b-fantastical-species.md` | Invented, funny-named mushrooms (10 active, 18 benched), each a cousin of a real one. |
| `03c-medicinal-lore.md` | Real mushrooms and their supposed health benefits, handled lightly, to use if we want. No magic mushrooms. |
| `species-roster.csv` | All 65 species in one table. Opens in Excel or Numbers; Claude Code can load it as game data. |
| `04-systems.md` | How growing, contamination, money, upgrades, skills and customers work. |
| `milestones.md` | **Running list** of every milestone and town welcome: what sets it off, what it says, what it points at. Add rows whenever a town or building is built. |
| `build-brief-road-locks.md` | Brief: the road to each next town is locked until a key (Q-66). |
| `build-brief-milestones.md` | Brief: milestones, town welcomes and the Journey tab (Q-63). |
| `build-brief-your-kits.md` | Brief: the Kits chip as a picture menu with a Kits tab and a Growing tab (Q-62). |
| `build-brief-expansions.md` | Step 5 brief: more racks for every building and more cannery stations, gated by town level. |
| `build-brief-island-1-shore.md` | Brief: Hush Island. The shore (built as a test start), the mushroom lab, the five new species, and the build order (Q-84). |
| `04d-processing-and-staff.md` | Late game: the cannery for dried goods, teas and tinctures, and hiring staff (first proposal). |
| `05-art-and-audio.md` | Look, feel, and sound direction. |
| `06-glossary.md` | Shared vocabulary, both real mycology terms and game terms. |
| `07-open-questions.md` | Every question waiting on Andrew, in one place. |

## How to update it

- When you decide something, change 🟡 to ✅ and delete the matching question in `07-open-questions.md`.
- Keep each file short. If a section grows past a page, split it into its own file.
- Add a line to the changelog below so Claude Code can see what moved.

## Handing it to Claude Code

When it's time to build, put this folder at the root of the code project and keep the `CLAUDE.md` file next to it. Claude Code reads `CLAUDE.md` automatically at the start of every session, and that file points it here.

## Changelog

- **v0.1 (1 Dec 2026):** First skeleton drafted by Claude.
- **v0.2 (1 Dec 2026):** Andrew's direction folded in: Oregon Trail meets idle/tycoon; flat UI prototype then pixel art; retention hooks as a priority; real + fantastical funny-named mushrooms with rarity tiers; big rewards for rare finds; high barriers to cultivation and market access. New questions Q-18 to Q-21.
- **v0.3 (1 Dec 2026):** Species library v1: 65 species (real, fantastical, curiosities) rated on FIND, GROW and SELL. The old 15-species placeholder roster is replaced. New files `03a`, `03b`, `species-roster.csv`. New questions Q-22, Q-23.
- **v0.4 (1 Dec 2026):** PC first with mobile alongside; walkable world with fast travel; storyline premises to workshop; contamination risk scales with business; farming-sim economy without the farming-sim feel; Game Boy RPG / Stardew-style pixel art from AI or free assets; markets can grow horizontally or vertically with an optional buy-in. New question Q-24.
- **v0.5 (1 Dec 2026):** Fantastical mushrooms trimmed to a small share (10 active, 18 benched). Magic mushrooms out for now. New `03c-medicinal-lore.md` with light-touch health benefits.
- **v0.6 (1 Dec 2026):** Q-19 answered: fantastical names mix parody and original, leaning original.
- **v0.7 (1 Dec 2026):** Species questions Q-11, Q-18, Q-20, Q-22, Q-23 answered. New rule: fantastical mushrooms must be found in the wild before they can be grown; they sit next to their real parents in the journal.
- **v0.8 (1 Dec 2026):** Foraging ID decided: finds start Unconfirmed, an expert confirms early on, and the field guide unlocks a self-ID puzzle. Glossary terms added. Q-16 partly answered.
- **v0.9 (1 Dec 2026):** Story premise decided: burnt-out worker inherits a cabin near Port Bellows. Time passes by sleeping. First visit on foot, then fast travel.
- **v0.10 (1 Dec 2026):** Project goals and constraints added to the vision: learning project for friends, 5 to 8 hours a week, Andrew directs and Claude builds, start free.
- **v0.11 (1 Dec 2026):** Time changed after playtesting: a clock ticks during the day, and sleeping ends it. Activities between care tasks are being brainstormed.
- **v0.12 (1 Dec 2026):** Five activities between care tasks decided (forage, visit town, prep batch, compost, odd jobs); all should exist as options.
- **v0.13 (1 Dec 2026):** First playtest version of contamination recorded (game v0.4, all GUESS): shelf cleanliness, Clean action, mold risk in words, green mold and bacterial blotch, one-day warning spot. New question Q-25 (temperature). Glossary terms added.
- **v0.14 (1 Dec 2026):** Art: "Foggy coast forest" is the day look and "Lantern evening" the night look; two camera views (top-down for walking, close-up shelf view for growing). New question Q-26 (mushroom detail and faces).
- **v0.15 (1 Dec 2026):** Q-26 answered: 32-pixel mushroom detail for close-ups; only fantastical mushrooms have faces.
- **v0.16 (1 Dec 2026):** Caught up with grow-loop decisions: Q-13 answered (daily Mist and Fan taps); day runs 6 AM to midnight, about 3 real minutes.
- **v0.17 (1 Dec 2026):** First versions of selling (4.5) and the walkable map (4.5b) recorded from game v0.7, pending playtest (not merged yet). Fuller contamination detail in 4.2. New questions Q-27 to Q-29 (market days, freshness, prices).
- **v0.18 (2 Dec 2026):** Q-27 and Q-28 answered: the market is open every day, and harvests never spoil.
- **v0.19 (2 Dec 2026):** Q-29 answered: first-version prices approved.
- **v0.20 (2 Dec 2026):** Sleep now plays a ~5-second night animation and wakes up automatically. Economy balance pass noted as LATER.
- **v0.21 (2 Dec 2026):** Map alerts when kits need attention; tappable Basket and Kits views (4.5b).
- **v0.22 (2 Dec 2026):** Mist and Fan are always tappable, with smaller steps (4.1).
- **v0.23 (2 Dec 2026):** Weather and 7-day forecast (4.4b): misting and fanning depend on humidity, rain, wind and temperature. Q-25 partly answered; new Q-30 (seasons, forecast accuracy).
- **v0.24 (2 Dec 2026):** Weather is a minor but real effect; forecasts can be wrong, more so for far-out days. Q-30 narrowed to seasons.
- **v0.25 (2 Dec 2026):** Economy rebalance approved: pearl oyster $8 per 100 g, one odd job a day for $3 to $5, slower drying and staling. Balance rule: mushrooms must out-earn odd jobs. Expansion (shelves, outbuilding, automation) flagged as next.
- **v0.26 (2 Dec 2026):** Progression plan v1 approved: grow-space tiers (counter, shelf, grow tent, old shed, business), gear automation early and staff late, per-tier risk, foraging always available with journal and bad-luck protection, money unlocks things (Q-14).
- **v0.27 (2 Dec 2026):** First gear recorded from game v0.8.0 (pending playtest): humidifier $40, timer fan $30, shelving rack $60, sold at the general store. Gear automation at tier 2; picking, cleaning and mold cut-out by hand until staff.
- **v0.28 (2 Dec 2026):** First gear is live (PR #7 merged). First foraging version recorded (PR #8, pending playtest): daily forage spots, rarity weights, bad-luck protection, 9 finds, Wren the expert, first-find bonuses, journal.
- **v0.29 (2 Dec 2026):** Expert's name Wren approved. Future idea logged: more map areas with different terrain and climates (LATER).
- **v0.30 (13 Dec 2026):** ChatGPT now makes the art from `art-direction/chatgpt-art-brief.md`; new art goes in `art-direction/inbox/` for Claude to pick up. Style is "enhanced pixel art". New questions Q-31 (sprite sizes) and Q-32 (player character).
- **v0.31 (13 Dec 2026):** Q-31 answered: sprites 1.5x bigger (24 px map, 48 px close-up), shown at 2x.
- **v0.32 (13 Dec 2026):** Q-09 answered: the game never ends. Late game, the player is a business owner who sometimes explores (`02-player-journey.md`, Stage 5).
- **v0.33 (13 Dec 2026):** Late-game growth: mainly outward to new towns, with your own brand second. Capacity grows forever; how is new question Q-33.
- **v0.35 (14 Dec 2026):** Built for playtesting (🟡, PRs #10 to #12): blue oyster and lion's mane unlocked with growing guides, Marge's orders, the grow tent with spreading mold, and the old shed in stages (`04-systems.md` 4.2, 4.4, 4.5). New questions Q-34 to Q-36.
- **v0.36 (14 Dec 2026):** Catalog and basket as picture cards; species already in your catalog are recognized on sight, so only new ones go to Wren (`03` section 5, `04-systems.md`). New question Q-37.
- **v0.37 (14 Dec 2026):** Gear works only in its own place (the shed sells its own), place buttons say Cabin/Shed, store grouped into tabs (`04-systems.md`).
- **v0.38 (14 Dec 2026):** Q-37 answered: the field guide is only for mushrooms you've never found.
- **v0.39 (16 Dec 2026):** Expansion starts: Chapter 2 Saltmere decided (`02-player-journey.md`), first step built with daily market limits (`04-systems.md` 4.5c). Q-35 answered; new questions Q-38, Q-39.
- **v0.40 (16 Dec 2026):** Saltmere step 2 built: the net loft, chestnut mushrooms and Tess's weekly order (`04-systems.md` 4.5c). New question Q-40.
- **v0.41 (17 Dec 2026):** Proposal (🟡) for three inland chapters: Fernhollow, Hollis Bend, Cinder Ridge (`02-player-journey.md`). New questions Q-45 to Q-47.
- **v0.42 (17 Dec 2026):** First proposal for late-game processing (old cannery: dried packs, teas, tinctures, own label) and staff, all 🟡, in new `04d-processing-and-staff.md`. New questions Q-48 to Q-52.
- **v0.43 (17 Dec 2026):** Q-48 answered: processing goes in the old cannery on the Port Bellows dock.
- **v0.44 (17 Dec 2026):** Q-49 to Q-52 answered: teas and dried packs first, tinctures later; reishi only for processing; staff are named townsfolk; unpaid staff take the day off (`04d-processing-and-staff.md`).
- **v0.45 (17 Dec 2026):** Four save slots decided and built: up to four games at once, restart any slot (`04-systems.md` 4.8).
- **v0.46 (17 Dec 2026):** New-player guide decided: plain tip notes walk a first game through the basics (`02-player-journey.md` Stage 1). First version built in game v0.21.
- **v0.45 (17 Dec 2026):** Chores (compost, batch prep, odd jobs) become short mini-games (`04-systems.md` 4.9). Art requests #34 to #37 added to the art brief.
- **v0.43 (17 Dec 2026):** Q-45 and Q-46 answered: inland chapters Fernhollow, Hollis Bend, Cinder Ridge, in that order (`02-player-journey.md`).
- **v0.49 (17 Dec 2026):** First cannery and staff build recorded (game v0.25.0, pending playtest): drying room, dried packs and teas, the apothecary, hiring pickers and keepers (`04d-processing-and-staff.md`).
- **v0.34 (13 Dec 2026):** Q-33 answered: endless upgrade levels per building, new grow houses come with new towns, demand is the real limit. "Towns as chapters" added as a suggestion.
- **v0.47 (17 Dec 2026):** Catalog opens anywhere; Signpost map with stops on a dotted road; going into a building or reading a sign is now a deliberate tap or Space press (`04-systems.md` 4.5b). Built in game v0.22.
- **v0.48 (17 Dec 2026):** Fernhollow step 1 built (PR #25, 🟡 numbers): river road, village, Wren's letter + co-op membership gate, river co-op market, chanterelles in the mossy woods (`02-player-journey.md`).
- **v0.49 (17 Dec 2026):** Fernhollow step 2 (log yard, shiitake, pioppino) built and merged with its art; PR #25 merged too (`02-player-journey.md`).
- **v0.50 (18 Dec 2026):** One shop rule decided and built (game v0.26.0): all kits, guides and gear are bought at the general store or the Fernhollow co-op; buildings stay on the map. Log yard gets its own automation (🟡 prices) (`04-systems.md`).
- **18 Dec 2026:** Bug fix: sleeping in any grow room (log yard, loft, shed, tent) now wakes you in that same room, with that building's tabs, and Go outside leaves through that building's door. Walking home to bed from the map (midnight) still wakes you in the cabin.
- **v0.51 (18 Dec 2026):** Proposal (🟡, Q-54): prep and compost chores make home-made grow bags (`04-systems.md` 4.9). Merged the save-slots note from the Mac copy into 4.8.
- **v0.52 (18 Dec 2026):** Home-made bags decided and built (game v0.27.0, 🟡 numbers): compost heap, straw from Dell Pruitt's hay cart, grain spawn, 20% compost boost, 1.5x mold (`04-systems.md` 4.9). Towns that grow added as Q-55.
- **v0.53 (18 Dec 2026):** Hollis Bend and more depth: plan and build order approved (Q-56, `02-player-journey.md`). Wandering townsfolk with hint lines decided, before the barn (Q-57).
- **v0.54 (18 Dec 2026):** Hollis Bend step 1 built (game v0.29.0, 🟡 numbers): valley map, county office inspection ($400, mold = 7-day wait, free retry), wholesale grocer (grown only, 2 kg crates, 70%, no limit), feed & seed (`02-player-journey.md`, `04-systems.md` 4.5c).
- **v0.55 (18 Dec 2026):** ChatGPT's Hollis Bend art fitted (game v0.29.1, PR #35): barn, wholesale warehouse, county office, grain elevator, Pruitt farmhouse, old oak, wheat and dry grass tiles. Farmhouse 3x3, barn 4x3, elevator 2x3, oak 2x2 on the map.
- **v0.56 (18 Dec 2026):** Wandering townsfolk built (Q-57, game v0.30.0, PR #36): 10 named people stroll around the four towns by day and give a weather, orders, mold or next-step hint the first time you talk each day, then story lines. Art request 52 (`map-folk`).
- **v0.57 (18 Dec 2026):** ChatGPT art #51-52 fitted (game v0.30.1, PR #37): feed & seed shop, sprites for all 10 wandering townsfolk (row order = townsfolk.json), touched-up Hollis Bend buildings.
- **v0.58 (18 Dec 2026):** The Hollis Bend barn built (game v0.31.0, 🟡 numbers, `build-brief-barn.md`): bought outright for $1,500 once certified, five levels (racks of 8 trays, $7,800 in all), cremini that turn into portobello if left two days, golden oyster (heat bonus, spoils in a day or two), barn gear. Andrew's answers folded in: 7-day wait if inspection fails, buy the barn outright, no seasons. Art requests 53 to 59 (`04-systems.md` 4.5c, `07-open-questions.md` Q-58, Q-59).
- **v0.59 (18 Dec 2026):** ChatGPT art #53-59 fitted (game v0.31.1): barn background, compost trays, cremini and golden oyster stages, catalog cards for cremini, portobello and golden oyster (the portobello shows on cremini's last frame).
- **v0.60 (19 Dec 2026):** Step 4 brief: Goals ledger from day 1 (8 endless tracks with ribbons and rewards, gentle best-run streaks), grocer weekly contracts with streak bonus, hen of the woods every 28 days, town levels (Q-55, Q-60, `build-brief-goals-step4.md`).
- **v0.61 (19 Dec 2026):** Step 4 built (game v0.32.0, PR #46): Goals page with 8 endless tracks, ribbons and Collect; 19 badges (Q-60 ✅ Andrew: money plus badges; broken streaks keep what they earned); Gus's weekly grocer contracts with streak bonus; hen of the woods at the old oak every 28 days; town levels 1 to 5 (Q-55 built as 🟡). See `04-systems.md` 4.5e. Art requests #62-64.
- **v0.61 (19 Dec 2026):** Step 5 brief: more expansions for every grow room and the cannery, each gated by its town level (Q-61, `build-brief-expansions.md`).
- **v0.62 (19 Dec 2026):** Step 5 built (game v0.33.0, Q-61, 🟡 numbers): expansions that need the town to have grown (shed to 5 racks, loft and log yard to 5, barn to 7, kitchen shelf, second tent; cannery gets 2 drying racks, 2 tea tables and an oven; the apothecary takes 25% more per Port Bellows level). Dried packs now take 2 nights without the oven. See `04-systems.md` 4.4a.
- **v0.63 (19 Dec 2026):** Orders page built (game v0.34.0): a tab on the Catalog screen and a button on the basket screen list every open order with what's in the basket, what's growing in time, and how much is still to grow (`04-systems.md` 4.5f).
- **v0.64 (19 Dec 2026):** Cremini-to-portobello timing explained in plain words in the game (two more days after ready), and a Hire help switch so barn pickers can wait for portobellos instead of always picking cremini (`04d-processing-and-staff.md`, game v0.34.0, on PR #49).
- **v0.65 (20 Dec 2026):** Brief for a graphical Your Kits menu: Kits tab and Growing tab, big readable cards (Q-62, `build-brief-your-kits.md`).
- **v0.66 (20 Dec 2026):** Graphical Your Kits menu built (game v0.34.1, Q-62, PR #51): a Kits tab and a Growing tab of big picture cards, nothing under 16px, building buttons, supplies stand-ins until `ui-supplies` art arrives. The bag-picture rules moved to a shared `src/ui/bagArt.ts` (`04-systems.md` 4.5g).
- **v0.67 (20 Dec 2026):** Milestones decided (Q-63): a running list in `milestones.md` (well done + next step, and a welcome for each new town), plus `build-brief-milestones.md`. Q-64 and Q-65 open.
- **v0.35.0 (20 Dec 2026): milestones and town welcomes.** Starter tips and milestones are now one guide (`src/data/milestones.json`; the running list is `milestones.md`). Milestone cards congratulate and point to the next step with a glowing arrow (an edge arrow when the place is off screen); a multi-page welcome shows on the first walk into Port Bellows, Saltmere, Fernhollow and Hollis Bend and pauses the clock; a Journey tab in the Mycopedia keeps the next step and every card shown. Old saves skip what they've passed. S2 no longer mentions sleep; S2b shows at 9 PM on day 1. Goal and badge banners show first. Rule for every build from now on: a new town, building or gate adds its rows to `milestones.md` and `milestones.json`.
- **v0.68 (20 Dec 2026):** S2 tip no longer suggests sleeping; a bedtime tip at 9 PM on day 1 instead. Q-66 decided: lock the road to each next town (coast bridge at Port Bellows level 2, river toll gate with Wren's letter, valley road with co-op membership); `build-brief-road-locks.md`.
- **v0.36.0 (20 Dec 2026): locked roads (Q-66).** Coast bridge, River Road toll gate and valley farm gate stay shut until Port Bellows is level 2, you hold Wren's letter, and you're a co-op member. Signposts, signpost map, townsfolk hints and milestone cards all explain the lock. Old saves keep towns they've walked to. Words and keys in `towns.json` (`roads`). See `04-systems.md` 4.5h.
- **v0.38.0 (20 Dec 2026): a much bigger library of townsfolk lines.** Every person now has about ten story lines (in their own voice), each town has more town lines, and every hint kind has more wordings. New: **reaction lines** that notice how your game is going (first days, first harvest, wild finds, market streak, tidy shelves, town level 2 and 4, a long run, a good fortune, lost kits, morning, evening). Some are for anyone, some for one town, some for one person. People don't repeat the same line twice in a row. Words in `townsfolk.json` (`reactions`), rules in `townsfolk.ts`. See `04-systems.md` 4.5d.
- **v0.37.6 (20 Dec 2026): painted guide arrow (ChatGPT art request 67, `ui-pointer`).** The pointer is now an oak-leaf wooden arrow (turns to point the way, glows brighter as it bobs) with a sparkle ring round small targets. Replaces the drawn triangle arrows.
- **v0.38.0 (20 Dec 2026): co-op ranks (Q-67).** Selling at the Fernhollow co-op earns standing points that fade 10% a day; Bronze, Silver and Gold pay better and take more at full price there. Island expansion with consignment logged as 🔒 LATER (Q-68). See `04-systems.md` 4.5j.
- **v0.37.5 (20 Dec 2026): a folded tip or welcome keeps its direction arrow** at the screen edge / on the building, so you can still navigate with the card hidden.
- **v0.37.4 (20 Dec 2026): the job board is only mentioned once.** The day-2 odd-jobs card is skipped once the Port Bellows welcome (which lists the job board) has been read.
- **v0.37.3 (20 Dec 2026): town welcome cards have a Hide button.** It folds the welcome to a small chip (e.g. "Port Bellows ▾"); the clock runs and you can walk while it is folded; tap the chip to read on.
- **v0.37.2 (20 Dec 2026): Got it on every card; road cards close once you read the open sign; closed shops dimmed with a red Closed sign (amber Closes sign in the last hour); first wild find shows only the milestone; Sleep only from 6 PM (greyed "Sleep 6 PM" before); Menu button (save slots, tips on/off) in a corner of the cabin and map, no longer under Activities; a day-2 walk-through (forage, sell wild finds, odd jobs, straw) while the first kit is sealed; no tip mentions sleep before 9 PM; tips walk you there; road signs stop listing steps you can't reach.** A milestone about a place now has a Take me there button that walks the player to it (the arrow is gone for tips; town welcomes keep it). A closed road's sign now says only what opens it and what to do meanwhile (e.g. sell in Port Bellows to grow the town); the steps for selling in the town beyond appear once the road is open. Every lock's key can be earned before the lock: town level 2 from Port Bellows sales and orders, Wren's letter from wild finds near home, co-op membership in Fernhollow.
- **v0.37.0 (20 Dec 2026): Your Kits menu (Q-62) merged with milestones and locked roads.** The Kits tab and Growing tab now sit beside the new Journey tab; supply cards use the painted `ui-supplies` art (request 65).
- **v0.42.1 (20 Dec 2026): milestones and tips checked end to end.** A card on screen now stays until closed (no more cards flashing past), the day-1 bedtime tip is no longer buried, new cards for a lost first kit and for the field guide, and five wording fixes. See `milestones.md`, "Playthrough check".
- **v0.42.2 (20 Dec 2026): walk with a town welcome open; friendlier "no kits" line.** ✅ Andrew: you can walk around while a town welcome is open (the clock runs while you move, and stays paused while you stand and read). An empty shelf spot with no kits now says "Buy more at a store, or make one in Activities" instead of naming Port Bellows.
- **v0.42.2 (20 Dec 2026): Wren's letter needs self-IDs.** ✅ Andrew: Wren writes the letter for Fernhollow once you have identified 3 different wild mushrooms yourself with the field guide (it was 5 she confirmed for you). New milestone card `letter_ready` sends you to her; the road sign, the hint at Wren's, a townsfolk line and the field guide card say so. Saves that already have the letter keep it.
- **v0.42.2 (20 Dec 2026): grain spawn tip.** ✅ Andrew: when you have a straw bag but no grain spawn, a tip says to buy spawn at the general store and then tap + on an empty spot (`need_spawn` in `milestones.md`).
- **v0.42.3 (20 Dec 2026): orders at Marge's cottage; no finder's fee; field guide ID marker.** ✅ Andrew: orders are handed in at the person's house or restaurant, never at a market, so Marge's orders now go to Marge's cottage in Port Bellows (the market's Deliver order button is gone). Tess's are at her café as before; Gus's contract stays at his grocer (🟡 guess: the grocer is his own shop). ✅ Wren no longer pays $5 for a first find (too much money early). ✅ The Catalog tab is gone: the Field guide is the one place for wild mushrooms, and stays a $25 book (Andrew). Its list marks a mushroom "★ ID it yourself" once Wren has checked it twice. The Mycopedia always opens on the Field guide tab (Andrew, 20 Dec); before you own the book it says to buy it at the general store. 🟡 Grown-only mushrooms lose their picture card (they still show in the Kits menu). ✅ New games start with 2 shelf spots, not 4 (Andrew); the store no longer offers the second spot, and the shelving rack adds 2.
- **v0.42.6 (20 Dec 2026): hire help card.** ✅ Andrew: Hire help now unlocks with whichever second-town building you buy first (net loft, log yard or barn; Fernhollow can come before Saltmere). The next time you step outside, a card says you can hire help now, with Take me there to the job board (`hire_help` in `milestones.md`).
- **v0.43.0 (20 Dec 2026): wild mushrooms in every town.** ✅ Andrew: Saltmere had nothing to forage, and Fernhollow and Hollis Bend had almost nothing next to the mossy woods. Each now has its own forage patch with 2 sparkles a day (+2 rain, +1 fog). 🟡 Saltmere: shaggy mane, amethyst deceiver, lobster mushroom. Fernhollow: bitter oyster, black trumpet, bleeding tooth, cauliflower mushroom, Grumpus (made-up). Hollis Bend: giant puffball, wine cap, phoenix oyster, devil's fingers, Puffball McGee (made-up). Held back for later towns: morel, enoki, nameko, porcini and truffles (Cinder Ridge), matsutake, cordyceps, reishi. 12 new field guide pages (Grumpus and Puffball McGee as rumour pages), ID puzzle rows and a fifth "Smooth" underside answer, welcome cards for all three towns get a forage page. Stand-in pictures until art arrives (art requests 76 to 80 in the ChatGPT brief). Q-71 in the open questions; details in 04-systems and the species roster (`wild_at` column).
- **v0.42.5 (20 Dec 2026): tidier screen.** ✅ Andrew: the greyed Sleep button has no time on it, and tapping it tells you to go explore and come back around 6 PM. Clean moved into Activities ("Clean the shelf · 30 min", above Prep the next batch). Menu moved to the right end of the top bar, and the top bar lost its grey boxes. After a Take me there walk, a town welcome waits until you come back out of that building (or walk away). Every goal's cash reward is halved (Andrew: goals paid too much early on).
- **v0.45.0 (20 Dec 2026): early progression and automation costs (Q-73).** ✅ Andrew: store kits open after 3 home-made bags; the shed's roof needs the grow tent; all automation (cabin humidifier and fan included) needs the shed, and climate systems cost a little more; humidifiers, fans and climate systems cover one space each, with add-ons for extra racks. Older saves keep what they had. 🟡 All numbers guesses.
- **v0.43.0 (20 Dec 2026): compost gets real jobs.** ✅ Andrew: rich compost is the bedding for cremini trays in the barn (2 scoops, bigger harvests), gives any other kit a small boost (1 scoop), and sells to Dell Pruitt (pays more, takes 2 a day) or the Fernhollow co-op (pays less, takes 6 a day). Replaces the flat +20% oyster-bag boost. New early cards `compost_heap` and `compost_ready`; `barn` card mentions it (`milestones.md`, `04-systems.md` 4.9, Q-54). Numbers 🟡 in `src/data/homemade.json`.
- **v0.44.0 (21 Dec 2026):** Cinder Ridge town, build step 1 of Q-72 (PR with Gus/Bea). New town at the end of Hollis Bend's road, shut by a rockslide until 3 of Gus's weekly contracts are delivered on time (not in a row). Lodge: Bea buys only after one delivery of 3 different grade-A kinds at 500 g each plus the food-safety certificate. Gus and Bea audit every 30 days with a 2-day heads-up; a failed audit means that buyer skips you for 7 days (certificate and streak stay safe). Hire help now has 6 pickers and 6 cleaners (paged). New cards listed in milestones.md section 2h. Stand-in art; requests #81-88 in the ChatGPT brief. The mine tunnel, morels and truffles come in steps 2 and 3.
- **v0.49.0 (21 Dec 2026): new ChatGPT art fitted.** Painted travel map (request #98), faces for Tess, Bram, Dot, and Fenn (#94), pictures for the visiting stall and its sellers (#95, #96), and the Fernhollow sign fix (#97).
- **v0.48.0 (21 Dec 2026): a painted travel map.** ✅ Andrew: the map that opens from a town sign should be more beautiful, with less prominent buttons, and he picked the mockup. It is now one full-screen picture made from the town art, with each town's painted sign and level on it. Tap a sign, then Travel in the slim bar at the bottom. Towns you haven't walked to sit under fog. 🟡 Claude's additions: the arrival time in the bar, and the mushroom markers for the headland and the mossy woods. See `04-systems.md` 4.5b.
- **v0.48.0 (21 Dec 2026): visiting stall at the market (Q-75).** ✅ Andrew: coffee grounds, a hand-painted sign, or a mystery spawn jar, a different one each day. 🟡 Prices and effects.
- **v0.48.0 (21 Dec 2026): workers and fair audits.** Tap a worker in a grow room for a big picture card: reassign, fire, and the cremini or portobello choice for barn pickers (✅ Andrew). Workers stand right of the place tabs, so a long list no longer hides them. Bug fixed: auditors now come after the cleaners' morning shift. New deep clean before an audit (✅ Andrew, with the guaranteed pass and prices, Q-78). See `04-systems.md` 4.5k.
- **v0.47.1 (21 Dec 2026): compost is visible when planting.** ✅ Andrew played v0.43.0 and never saw the compost option, because it was added silently and only if you already had rich compost. Now the "What will you grow?" picker always shows a Rich compost line: a switch (ON/OFF, scoops, boost) when you have compost, or a hint on how to get some when you don't. Works for store kits, home-made bags and cremini trays. Amounts unchanged (`homemade.json`).
- **v0.47.1 (21 Dec 2026):** ✅ Andrew's early-tip fixes: the shelf-full card points to the shelving rack, the grow-tent card returns once the rack is filled, the no-book Identify message keeps the find waiting, and welcome titles stay on one line.
- **v0.48.0 (21 Dec 2026): towns grow together (Q-79).** ✅ Andrew: Hollis Bend now needs co-op membership and Port Bellows, Saltmere, and Fernhollow all at town level 2. A town that falls behind pays 10% more per level, up to 30%, until it catches up. Roads already open stay open. See `04-systems.md` 4.5k.
- **22 Dec 2026, test starts (v0.51.0):** adding `?test` to the game address opens ready-made starting points (Saltmere, Fernhollow, Hollis Bend, Cinder Ridge, Bea's tasting, lodge open) with their own save. A tool for testing, not part of the game. Contents in `src/data/testStarts.json`.
- **22 Dec 2026, truffles and the harder lodge (v0.52.0, Q-80):** ✅ built: restaurant licence, stage 1 and 2 deliveries, truffle groves, rake, home barn, pigs, pens, and test starts. Mine, truffle oil, and stage 3 are not built. 🟡 All numbers.
- **22 Dec 2026, the Cinder Ridge mine (v0.53.0, Q-80 part A):** ✅ built: the mine tunnel and gallery (enoki and nameko), morels after rain and porcini, wild Captain Pinchworth and Old Mother Mossy, and fair luck for all five made-up mushrooms. Truffle oil, Bea's signature menu, the deep chamber, and the puzzles are not built yet.
- **22 Dec 2026, art requests #99 to #108 fitted (v0.53.1):** ✅ new Mist droplet and Fan blade icons (Andrew chose a fan blade over a puff of air), and real art for the pig, pig barn, pens, truffles, mine, and mine mushrooms. The five new mushrooms have their Flip it pictures and ID puzzle rows.
- **v0.53.0 (22 Dec 2026): first-bag tour (Q-82).** ✅ Andrew: the straw, spawn, and Activities tip was too much for one message, so it's now a second tour the player follows step by step, with everything else locked until it's done. The job board tip now shows only when you can't afford your first bag and have nothing to sell. See `milestones.md` 2b-2. New `?test` start: First bag.
- **v0.61.0 (24 Dec 2026): a guided island start, and the mushroom lab (Q-84).** ✅ Andrew: guide the player through the island's mechanics and goal, and use its mushrooms to bring the known towns back to life, not to add levels. Built: one new idea a day on the island, and the pink oyster from island to lab to racks to Tess, and back to the island as a starter. Next: Saltmere. 🟡 All numbers and words.
- **v0.58.0 (23 Dec 2026): Hush Island, part one (Q-84).** ✅ Andrew: wake a sleeping island, hard work from landing, and discoveries that go home to a lab. The shore is playable from a test start only. The lab is planned, not built. 🟡 All numbers and names.
- **v0.54.0 (22 Dec 2026):** everything above in one version: truffles, the mine, the new art, the small playtest notes, and the first-bag tour.
- **v0.60.0 (24 Dec 2026):** the feedback beetle (Q-85, 04-systems 4.8b).
