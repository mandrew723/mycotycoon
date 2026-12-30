# Build brief · The land that runs itself (very late game)

✅ **Plan approved by Andrew, 22 Dec 2026 (Q-81).** Every number is 🟡. ✅ **Updated 25 Dec 2026** (Andrew said yes to all three changes): people unlock by doing something, not by waiting; the farm must run itself for **3** days, and helping out never costs you a day; those 3 days set your nightly pay on the island. All of Cinder Ridge is now in the main game, so this can be built. Check the numbers against a playtest and re-read the code first, because the game will have moved on. The readable version, with the reasoning, is at https://claude.ai/artifact/A6c1BMNcSnjHKnk3ee8W3Z

## The rules that matter
- ✅ People do the work, not machines. They are named townsfolk hired at the job board, and unpaid workers take the day off.
- ✅ Nothing shows until the trigger. The job board gives no hint of the new jobs before it.
- ✅ The island appears on the map once all five towns' fantastical mushrooms (Port Bellows, Saltmere, Fernhollow, Hollis Bend, and Cinder Ridge) have been grown in the mine. The player can sail only when the land runs itself.
- Workers never touch fantastical mushrooms. The mine's tunnel and gallery can be staffed. The deep chamber can't.
- The player keeps: what to grow, the fantastical mushrooms and their puzzles, foraging, pig hunts, special orders, Gus's contracts, the cannery, and Bea's menu.

## Trigger
✅ **Changed by Andrew, 26 Dec (Q-86):** growers come earlier, in steps: one after the first delivered Gus contract, one for every place once Bea takes you on. The rest of this section still holds for the driver, the manager, and the boat.

The first fantastical mushroom harvested in the deep chamber (the mine's third part, opened by Bea's signature menu, Q-80). `build-brief-cinder-ridge-3-mine.md` section C sets a flag on that harvest, which growers unlock on, and makes the island appear once all five are harvested. The boat and sailing belong to this brief. Staffable mine rooms are `mine`, `mine2`, and `mine3`; `deepchamber` is not staffable and doesn't count.

## Step 1 · Growers
- New staff role `grower`, one per place: $18 a day plus the usual $2 per extra rack. They work after the pickers each morning, clear spent and ruined packs, turn the compost heap, and start new packs in the same spots.
- Standing order per rack: a species that can grow there, or "Leave this rack to me" (the default).
- Supplies: the player's own kits first, then a delivery by Dell Pruitt's wagon at store price plus 10%. If the money runs out, the spot stays empty and the morning report says so. Delivery changes the 17 Dec rule that buying stays with the player (✅ Andrew approved it with the plan). Buying by hand still works.
- Compost: a bigger heap ($800, once) holds 30 scoops instead of 6. Growers add it to new packs using the existing scoop rules. Ruined packs never go on the heap.

## Step 2 · A driver and shop shelves
- ✅ Opens by doing, not waiting. 🟡 With a grower in every place, stock the shops yourself once: one delivery of 3 kg, in at least 3 kinds, to a shop in each of 3 towns. Then the shops ask for a driver.
- One driver, $25 a day, takes each morning's grown mushrooms to shops in towns where the player can already sell. Shops sell on consignment and keep 15%. This is the consignment that was held back in Q-68.
- Never takes wild finds, truffles, fantastical mushrooms, or anything kept back for an order. Market demand limits still apply. High-demand days are only for selling by hand.

## Step 3 · A manager and the boat
- ✅ Opens by doing, not waiting. 🟡 After the driver's first delivery, pick one of your own workers and walk them round the farm: visit each place you own with them on the same day. $40 a day. They book deep cleans before audits and send one short morning report.
- An old boat is visible on the Port Bellows dock from early in the game. Repairs cost $25,000 (✅ Andrew, 23 Dec, Q-83; was $8,000).
- It sails when the island is on the map, the boat is repaired, and the farm has had ✅ **3 days that ran themselves** (not necessarily in a row).
- ✅ **A day counts if your team could have handled it without you.** Check it once, just after the morning's crew has worked and before the player can act, so picking, cleaning, or planting later that day never costs a day:
  1. The shed, net loft, log yard, and barn each have at least 3 racks, and the mine's tunnel and gallery are open. (🟡 The economy check suggested 5 racks, not decided.)
  2. Every place has a grower, every rack has a standing order, and none of those racks has an empty spot.
  3. No ripe bag and no mold is left.
  4. Everyone was paid, and shop sales covered the day's wages and supplies.
- ✅ **Island pay.** Each night away pays the average daily profit (shop sales minus wages and supplies) of the last 3 days that counted. It is fixed when you sail and shown at the boat before you go. It stops at 7 nights, and nothing can go wrong at home. 🟡 Never less than $50. This replaces the flat $100 in `island.json` `mainland.perNight`; test starts with no such days keep $100.
- Show it as a checklist on the Goals page. When a day doesn't count, the morning report says which line failed, where, and what fixes it ("Net loft: 2 empty spots. The grower ran out of money for kits.").

## Money check (22 Dec, game v0.50.1)
Rough model: well-grown mushrooms, best species mix, towns at level 3, no mine. Daily profit:

| | 3 to 5 racks per place | Every rack (about 200 spots, about 12 restarts a day) |
|---|---|---|
| By hand, no empty spots | $280 | $520 |
| With growers | $220 | $470 |
| Fully hands-off | $70 | $250 |

Balance rule: hands-off should earn clearly less than playing, but never lose money on a well-built land.

## Still open 🟡
- Who the growers, the driver, and the manager's new portrait are (names and art).
- Whether shop sales count toward town levels and co-op rank.

## Guiding the player ✅ (Andrew, 25 Dec: "Ensure the player understands what to do with good milestone tips")
One card per step, each naming the very next thing to do, each with Take me there. The words are 🟡. The order matters: no card shows before the one above it is done.

| Card | Shows when | Says (🟡) | Take me there | Closes when |
|---|---|---|---|---|
| `growers_open` | First made-up mushroom picked, after `cave_first` | Your farm is big enough to run itself. Hire a grower at the job board. They clear old packs and start new ones. | Job board | A grower is hired |
| `standing_order` | First grower hired | Tell your grower what to grow. Open a rack and pick a mushroom for it. Racks you skip stay yours to run. | That grower's place | One standing order is set |
| `driver_open` | A grower in every place | Shops will sell for you if they like what they see. Bring 3 kg, in 3 kinds, to a shop in 3 towns. | Nearest shop not stocked yet | A driver is hired |
| `manager_open` | The driver's first delivery | One of your team is ready to run things. Pick who at the job board, then walk them round every place you own. | Job board | A manager is chosen and walked round |
| `runs_itself` | A manager is working | Now see if the farm can run itself for 3 days. Help out all you like. Goals shows what's still missing. | Goals page (glow) | 3 days counted |
| `ready_to_sail` | 3 days counted, island on the map, boat not repaired or not used | The farm can manage without you. {boat_line} | Boat on the dock | You sail |

- `{boat_line}` is "Repair the old boat on the dock." or, once repaired, "Your boat is ready on the dock."
- If the 3 days are done before all five made-up mushrooms are grown, `ready_to_sail` waits, and the Goals page says what's missing.
- `island_seen` changes: it also says "To get there you'll need a boat, and a farm that runs without you."
- The Goals page holds one checklist, "Sail to the island", from the first grower on: growers, shops stocked, driver, manager, days counted (0 of 3), five made-up mushrooms, and the boat. It is the place to look when a card has been dismissed.
- The boat's screen says the nightly pay before you go, in one line.
- A rack that stays empty or a grower who runs out of money is a morning-report line, not a new card.
- Follow `milestones.md`: add these to section 2, walk their paths, and check they don't collide with the cave cards. Add test starts for "Growers just opened", "Manager just chosen", and "Ready to sail".

## Built: part 1 (v0.66.0, 25 Dec) 🟡
Growers, the driver, the manager, the self-run day count, the cards, and the Goals checklist. Code: `src/game/land.ts`; numbers: `src/data/staff.json` (`land`). Test starts: "Growers just opened", "Manager just chosen", and "One day to go".

Choices Claude made where the brief didn't say (all 🟡, ask Andrew):
- The driver only takes what the pickers picked that morning. What you pick yourself stays in your basket. You can also tell the driver to leave a kind for you.
- The manager keeps their old job, and the $40 is on top of their wage.
- "A delivery to a shop" is one sale at a town's market, co-op, or grocer, counted once every place has a grower. A second card, `driver_hire`, asks you to hire the driver.
- Shop shelf sales count toward money earned, not town levels or co-op rank.
- "Walking them round" means going inside a building in each place on the same day.
- A day only counts while a manager is working.
- A failed-day reason also says when a rack has no climate gear, because nothing else there gets watered.
- Names and faces (five growers and Teddy the driver) are placeholders that reuse staff faces with a tint.

Simulation (test farm, 132 spots, all climate gear, 80 nights): hands-off earned about $65 a day after everything, and 44 days counted.

## Built: part 2 (v0.67.0, 25 Dec) 🟡
The old boat (always on the dock), the $25,000 repair, island pay, `ready_to_sail`, the new `island_seen` words, and the "Ready to sail" test start. Built on top of Hush Island.
- After your first crossing you can always go back; the three days and the repair are only needed once.
- Pay is fixed each time you land, from the last 3 days that counted. With none yet (island test starts) it is $100 a night.
- As Hush Island already did, a night only pays if something grew out there.
- The repair button appears once growers can be hired.
