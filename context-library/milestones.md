# Milestones: the running list 🟡

**What this file is:** the one place that lists every milestone in the game: what sets it off, what it says, and what it points at. ✅ Andrew (20 Dec): "we need to start a running document for these milestones that gets updated and referred to as we expand the game."

**Keep it up to date (rule for every thread):** whenever a build adds a town, a building, a gate (permit, letter, inspection) or a new kind of order, add its milestone rows here in the same pull request, and copy the words into `src/data/milestones.json`. A new town always gets a **town welcome**. If a thread isn't sure what a milestone should say, it writes a 🟡 guess here and adds a question to `07-open-questions.md`.

Status: **built 20 Dec 2026** (game v0.35.0, words in `src/data/milestones.json`, rules in `src/game/guide.ts`). The idea is ✅ decided by Andrew. Every individual line and trigger below is 🟡 until he plays it.

**How it was built (differences from the plan below):**
- The M-ids here are the doc's labels; in the code each milestone has a short id (`sell` = M2, `store` = M3, `first_order` = M4, `order_done` = M5, `first_wild` = M6, `two_kits` = M7, `mold` = M8, `rack`, `tent`, `shed`, `goals` = M12, `shed_sealed`, `town_level`, then `tess_asks`, `tess_done`, `permit`, `loft`, `letter`, `member`, `logyard`, `booked`, `failed`, `certified`, `barn`, `contract`).
- S2 and the new S2b `bedtime` follow Andrew's 20 Dec change: S2 closes once you've been outside (or at 9 PM); S2b only shows on day 1 from 9 PM until you sleep.
- Words were reworded slightly so every number is filled from data: Marge's order card now says "better than the market" (not "double"), the rack card no longer names the tent's price, and M5 no longer promises Marge will be back. Gus's contract card and Tess's Friday order use {due}, {crate} and {tess_day}.
- The headland note (H1) was not turned into a card: the existing pop-up line on first visit already covers it.
- A card is left out (not shown with a blank) if a number it needs can't be filled in.
- Town welcomes replace the old one-line toast on first entry to Port Bellows, Saltmere, Fernhollow and Hollis Bend. When a goal or badge banner is showing, the welcome and all cards wait for it to finish. The clock is paused while a welcome is open. Walking is paused with it.
- Journey tab: "Read again" for a town welcome opens all its pages in one scrolling pop-up (no arrow), not the pages-with-arrow card.
- Old saves get a guide when they load: everything they're already past is silently done, no card floods. Each town welcome shows once on the next walk into that town. Games with tips turned off (Skip tips) see no cards or welcomes, but the Journey tab still works.
- Closing: a card closes on Got it, or by itself once its next step is done (e.g. the tent card closes when you buy the shed roof). The first due card in file order shows, one at a time.
- Inspection failed is detected from the booking being a week away (retryDays is more than 1 day).

---

## 1. What a milestone is ✅ (Andrew, 20 Dec)

"A milestone will also guide the player to the next step or important building based off of what they've just done." Each one has two halves:
1. **Well done:** names what you just did. "You've harvested your first bag!"
2. **Next step:** what to do now, and where. "Now take it to the farmers' market in Port Bellows. The market is open 8 AM to 4 PM."

✅ "When you enter a new town for the first time, a milestone should pop up that orients the player to the town." That's a **town welcome** (section 4).

### How milestones fit with what's already in the game 🟡
| Thing | What it's for | Example |
|---|---|---|
| **Starter tips** (since v0.21) | Teach a button, in the first game day or two | "Tap Mist and Fan to keep both bars past the white line." |
| **Milestones** (new) | Celebrate a step and point to the next one, for the whole game | "First sale! Next: the general store sells more kits." |
| **Goals** (since v0.32) | Long tracks that pay money, never end | Grower: 5 kg grown |
| **Badges** (since v0.32) | Trophies you keep | "Co-op member" badge |

🟡 Recommended: starter tips and milestones become **one guide with one card style and one data file**. The starter tips are just the first few milestones. Goals and badges stay as they are: they are rewards, milestones are directions. When a badge and a milestone happen at the same moment (first sale, new town), the badge banner shows first and the milestone card follows it.

## 2. The rules 🟡
- **One card at a time.** If two milestones happen together, the second waits until the first is closed.
- **Never hidden behind menus.** Cards wait while a shop, popup or mini-game is open (same as tips today).
- **"Take me there" (Andrew, 20 Dec; replaces the "Show me" arrow on tips and milestones).** A card about a building or sign has a Take me there button that walks the player to its door (from the cabin it steps outside first; the player then taps the building's button to go in). A card about a button on screen (Mycopedia, the cabin shelf) still gets the glowing frame. Town welcome pages still use the arrow, because the clock is paused while they are open.
- **The clock.** Starter tips and one-line milestones don't stop the clock. A town welcome (several short pages) pauses the clock while it's open, like a shop menu, so reading is never a penalty (fairness).
- **Got it.** Every milestone card has Got it. A milestone also closes by itself once you do its next step.
- **Look it up later.** The Mycopedia gets a **Journey** tab: the current next step at the top, then every milestone you've passed, newest first, so a player who closed one too fast can read it again. Town welcomes can be replayed from there.
- **Turning it off.** "Skip tips" asks "Turn off tips and milestone cards?" (two taps, as now). The Journey tab keeps working either way, so nothing is lost.
- **Only true things.** Hours, prices and amounts are filled in from the game's data files ({market}, {price}), never typed into the words, so they stay right after a rebalance.
- **Old saves.** Milestones you're already past are quietly marked done (no flood of cards). Town welcomes still show once on your next visit to each town you know, because they help.
- **Fair and cozy.** No "you must", no timers, no nagging. A milestone never repeats once closed.

## 3. Chapter 1: home and Port Bellows

The starter steps (S) are today's tips, reworded as milestones where they finish something.

| ID | Sets it off | Card says (🟡 words) | Points at |
|---|---|---|---|
| S1 open_kit | New game | Welcome to your cabin! Your first grow kit is ready. Tap the + on the shelf to open it. | Shelf + |
| S2 wait | Kit opened | Kit started! It stays sealed for a few days while white fuzz fills the bag. Nothing to do yet, so go outside and explore: the woods have wild mushrooms and Port Bellows is down the road. ✅ No mention of sleeping here (Andrew, 20 Dec). | Go outside |
| S2b bedtime | ✅ First day only, when the clock reaches 9 PM (Andrew, 20 Dec), while the kit is still sealed | It's getting late! Head home and tap the moon to sleep. Your kit keeps growing overnight, and you can skip days until the bag opens. | Moon (in the cabin), Go home (on the map) |
| S3 care | Bag opens | The bag is open and tiny mushrooms are on the way! Tap Mist and Fan to keep both bars past the white line. | Mist, Fan |
| S4 daily | Mist and Fan used | Each morning, give them a Mist and a Fan. Another Mist in the evening helps. (No sleep nudge: Andrew, 20 Dec, no tip may ask you to sleep before 9 PM on day 1.) | none |
| M1 first_ready | First bag Ready! | Your mushrooms are ready! Tap the bag, then Harvest. | Bag |
| **M2 first_harvest** | First harvest | **You've harvested your first bag! Now take it to the farmers' market in Port Bellows. The market is open {market}, so plan your walk.** (Andrew's example) | Go outside, then the market |
| M3 first_sale | First sale | First sale, the hobby is earning! The general store sells more kits and gear (open {store}). Your bag rests now, then fruits again. | General store |
| M4 first_order | Marge places her first order | Marge wants {grams} of grade {grade} {species} by {day}. It pays double. Check it any time in Mycopedia, Orders. | Mycopedia |
| M5 order_done | First order delivered | Order filled! Marge will be back with more. Orders pay better than the market, so keep an eye out. | |
| M6 first_wild | First wild mushroom picked | A wild find! Wild mushrooms start "unconfirmed". Show them to Wren at her cottage in Port Bellows and she'll tell you what they are. | Wren's cottage (on the very first wild find the milestone replaces the separate find note, Andrew 20 Dec; with tips off the note still shows) |
| M7 two_kits | Second kit growing at once | Two kits going! A humidifier or timer fan at the store does the misting or fanning for you. | General store |
| M8 first_mold | First mold spot | Mold! Tap Cut out today, before it spreads. Tap Clean every day or two to keep it away. | Cut out |
| M9 rack | Shelving rack bought | More shelf space! When the shelf is full, a grow tent for the spare room is next ($150 at the store). | |
| M10 tent | Grow tent bought | Your tent is up. Bags share air in a tent, so mold can jump to a neighbour. Next big step: fix up the old shed beside the cabin. | Old shed |
| M11 shed | Shed roof and door fixed | The shed is open for growing! When you're ready to sell more, follow the Coast Road east of Port Bellows to Saltmere. | Coast Road sign |
| M12 first_goal | First goal reached | (today's tip) Open the Mycopedia, Goals, then Collect. | Mycopedia |
| M13 shed_sealed | Shed walls sealed | The old cannery on the Port Bellows dock is for sale. It turns mushrooms into teas and dried packs. | Old cannery |
| M14 town_level | A town reaches level 2 | {town} is growing! Its market pays full price for more now, and new racks are on sale for buildings there. | |

### T1 Town welcome: Port Bellows (first walk into town)
Pages, each with the arrow on that building:
1. **Port Bellows.** Welcome to town! Here's what's here.
2. **Farmers' market.** Sell what you grow and find. Open {market}. Each market pays full price for only so much of each mushroom a day.
3. **General store.** Kits, growing guides and gear. Open {store}.
4. **Wren's cottage.** Wren is an expert forager. Bring her wild finds and she'll confirm what they are.
5. **Job board.** One odd job a day for a little cash, if you're ever short.
6. **Signpost.** You've walked here, so the signposts now let you travel fast between places you know.
7. **The dock.** The old cannery is boarded up and for sale. Something for later.

## 4. Town welcomes for the other towns

### T2 Saltmere (first walk into Saltmere)
1. **Saltmere.** A harbour town up the coast. Its market buys a lot of blue oyster.
2. **Harbour market.** Open {saltmere_market}. You need a stall permit ({permit}), and a local has to vouch for you first.
3. **Tess's café.** Tess can vouch for you. Talk to her (open {cafe}).
4. **The net loft.** An old loft for sale ({loft}). Sea air keeps bags damp, and it's the only place chestnut mushrooms grow.
5. **Signpost.** Fast travel to Saltmere is unlocked.
- On the way: **H1 headland** (first visit): Shaggy manes come up here every morning. They melt within hours of picking, so sell them fast.

| ID | Sets it off | Card says | Points at |
|---|---|---|---|
| M20 tess_asks | Tess gives the trial order | Tess wants {grams} of grade A mushrooms you grew. Bring them to her café. | Tess's café |
| M21 tess_done | Trial delivered | Tess vouched for you! Buy your stall permit at the harbour market. | Harbour market |
| M22 permit | Permit bought | You can sell in Saltmere now. Two markets means twice the full-price demand. | |
| M23 loft | Net loft bought | Your loft is ready. Chestnut notes and kits are sold at the loft. Once you own the chestnut notes, Tess orders chestnuts every Friday. | Net loft |

### T3 Fernhollow (first walk into Fernhollow)
1. **Fernhollow.** A mill village on the river, inland from Port Bellows.
2. **River co-op.** Otis's co-op: a market (open {coop}) and a shop with the same kits and gear as the general store. Members only: a share costs {membership}.
3. **The log yard.** Out back of the co-op. Grow shiitake and pioppino on logs that fruit again and again. For co-op members.
4. **The mossy woods.** Across the river. Chanterelles after rain, but mind the look-alike jack-o'-lanterns.
5. **Signpost.** Fast travel to Fernhollow is unlocked.

| ID | Sets it off | Card says | Points at |
|---|---|---|---|
| M30 letter | Wren writes the letter (5 wild species) | Wren gave you a letter for Otis! Take the River Road north from Port Bellows to Fernhollow. | River Road sign |
| M31 member | Co-op share bought | You're a co-op member! Sell here, shop here, and buy the log yard out back. Keep selling here to rise from Bronze to Gold standing for better prices. | Log yard |
| M32 logyard | Log yard bought | Logs take a while to start but fruit many times. Shiitake and pioppino notes are sold at the yard. | |

### T4 Hollis Bend (first walk into Hollis Bend)
1. **Hollis Bend.** A farm valley east of Fernhollow. Big buyers, big rules.
2. **County office.** Book a food-safety inspection ({certificate}). If every grow spot is mold-free that morning, you're certified.
3. **Wholesale grocer.** Gus buys grown mushrooms by the 2 kg crate, any amount, at a lower price. Certified growers only. Open {grocer}.
4. **Feed & seed.** The same kits and gear as the general store.
5. **The big red barn.** The Pruitts will sell it, but only to a certified grower.
6. **The old oak.** Locals say something special grows at its roots now and then.
7. **Signpost.** Fast travel to Hollis Bend is unlocked.

| ID | Sets it off | Card says | Points at |
|---|---|---|---|
| M40 booked | Inspection paid | Inspector Maple comes tomorrow morning. Cut out any mold tonight! | |
| M41 failed | Inspection failed | Not this time. Clean up the mold; she'll be back on day {day}, no charge. | |
| M42 certified | Certified | Certified! Gus at the grocer will buy from you, and the Pruitts will sell you the barn. | Grocer, barn |
| M43 barn | Barn bought | The barn grows cremini in trays. Wait two days past ready and they open into portobellos, which sell for more. | Barn |
| M44 contract | First grocer contract (Monday) | Gus wants {crates} crates of {species} by Saturday. Contracts pay full price, and more for each one in a row. | Mycopedia |

## 4b. Roads opening (Q-66, ✅ Andrew 20 Dec; words 🟡; built v0.36.0)
Built as: R0 = `road_closed` (shows after you read a closed road's sign; Got it), R1 = `coast_open`, R2 = the `letter` card reworded to mention the toll gate (one card), R3 = the `member` card with a line about the grain cart (one card). `coast_open` closes when you first walk into Saltmere.
| ID | Sets it off | Card says | Points at |
|---|---|---|---|
| R0 road_closed | First time reading a closed road's sign | The road ahead is closed. The sign says what opens it, and the Journey tab keeps track. | |
| R1 coast_open | Port Bellows reaches level 2 | Port Bellows is growing, and the town fixed the coast road bridge! Saltmere is up the coast to the east. | Coast Road sign |
| R2 river_open | Wren's letter | With Wren's letter, the gatekeeper will let you up the River Road to Fernhollow. | River Road sign |
| R3 valley_open | Co-op membership | Members ride the grain cart: the valley road to Hollis Bend is open. | Hollis Bend sign |

R2 replaces M30 (the letter) and R3 adds to M31 (membership): show one card, not two.

## 5. Not decided yet
See `07-open-questions.md` Q-63 to Q-65. Cinder Ridge (chapter 5) gets its town welcome when it is built.


**Day 2 walk-through (Andrew, 20 Dec): while the first kit is still sealed and nothing has been grown yet (day 2 on), one card at a time, each with Take me there where it names a place.**

| Id | Sets it off | Says | Takes you to |
|---|---|---|---|
| D2a d2_forage | First kit sealed (from the day you start it; sleeping can skip day 2), no wild mushroom picked yet | The kit is still sealed, so now's a good time to forage. Sparkles in the woods are wild mushrooms. | (none: the woods) |
| (first_wild, M6 above) | First wild pick | Show unconfirmed finds to Wren | Wren's cottage |
| D2b d2_market | After the Wren card, wild finds in the basket | Wild finds sell at the farmers' market ({market}); grown mushrooms pay better and only they count for orders. | Farmers' market |
| D2c d2_jobs | First kit sealed, you've been to town | The job board has one odd job a day for a little pay. | Job board |
| D2d d2_straw | Same, and no straw yet | A farmer sells straw at the market. Back home: Activities, Prep the next batch. | Farmers' market |

Old saves that have ever harvested never see these.

**Got it on every card (Andrew, 20 Dec).** Every tip and milestone card has a Got it button that dismisses it for good (the Journey tab still lists it). Cards about roads also close themselves once you read the open road's sign (`read_coast`, `read_river`, `read_valley`) or walk into the town beyond, so "Wren's letter" and the other road cards no longer hang around.

**Once only (Andrew, 20 Dec).** A milestone that is pushed aside by a newer one (for example the wild-find card when Marge's order card arrives) counts as seen and never comes back. Starter steps still wait their turn.


**Welcome cards have Hide (v0.37.3).** A town welcome card has a Hide button that folds it to a small chip named after the town (e.g. "Port Bellows ▾"). While folded the game clock runs and the player can walk; tapping the chip opens the card again (clock held again) on the same page.


**Playthrough check (v0.42.1, 20 Dec).** Every milestone and tip path was traced after PRs 56 to 60. Changes (all 🟡 until Andrew plays them):
- **A card on screen stays until it's closed.** Before, a card earlier in the list could push the one you were reading off the screen and mark it "seen", which made cards flash up and vanish (for example after the Port Bellows welcome, the straw card appeared for a moment and was replaced by the wild-finds card). Now a newer card waits its turn. Milestones still never repeat.
- **The day-1 bedtime tip isn't buried.** At 9 PM on day 1 the "while you wait" cards (forage, market, jobs, straw) hold back so the bedtime tip can show.
- **Going outside before opening the kit no longer skips "Kit started".**
- **New: `first_lost` (A lost kit).** If the first kit is lost to mold before it was ever picked, this card shows instead of "First sale, the hobby is earning!" (which used to show even though nothing had been sold). Points at the general store. The starter steps pick up again with the next kit.
- **New: `field_guide` (The field guide).** Buying the Pocket field guide gets a card: read it in the Mycopedia; once Wren has checked a kind twice you can identify the next one yourself. Points at the Mycopedia.
- **The bag opens while you're outdoors:** the Mist and Fan tip now has outdoor words ("head home") with Take me there.
- **Wording:** the shed card says when the coast road bridge is still out ({coast_note}); the coast-road card no longer repeats "Port Bellows is growing" right after the town-level card; the straw card mentions grain spawn (a home-made bag needs both); the last starter tip says Activities has chores (odd jobs are on the job board in town).

| ID | Sets it off | Card says | Points at |
|---|---|---|---|
| first_lost | First kit ruined before any harvest, nothing growing | Your first kit was lost to mold. It happens to every grower! Start a fresh kit, or buy one at the general store (open {store}). | General store |
| field_guide | Pocket field guide bought | Your own field guide! Read it any time in the Mycopedia, under Field guide. Once Wren has checked a kind of mushroom for you twice, you can identify the next one yourself. | Mycopedia |
- **No saying the same thing twice (v0.42.1, Andrew asked 20 Dec).** With tips on, the "road open" pop-up line no longer shows on top of the road's milestone card (Wren's letter, co-op membership, coast bridge): the card says it, and the line stays in the notebook. When Port Bellows reaches level 2, one card (coast_open) now says both "the town is growing" and "the bridge is fixed"; the "A town grows" card waits for the next town that grows.
- **Cabin card keeps clear of the kit buttons (v0.42.1).** The card sits on the left wall, which covered kit 1's Mist button on the very tip that says "tap Mist". Now, if the card would cover a kit button, it moves to the right wall (over the kit details panel) when that covers fewer buttons.
