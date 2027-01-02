# Milestones and tips: the reference 🟡

**What this is.** Every card the game's guide can show: starter tips, milestones and town welcomes. For each card it gives when it shows, what it says, where it points, and what closes it. There is also a map of the paths through the first days. ✅ Andrew (20 Dec): keep one running document that is checked and updated as the game grows.

**The rule for every thread (keep this list true).**
1. Before changing a tip or milestone, read this file.
2. A build that adds a town, building, gate, order type or new item worth pointing out also adds its card here *and* in `src/data/milestones.json` (the words), with its rule in `src/game/guide.ts` (when it shows and closes). A new town always gets a town welcome.
3. Walk its path in section 3: does it collide with a card that's already due at the same moment? Does any other message (pop-up line, dialog, banner) say the same thing? If so, say it once.
4. Unsure what a card should say? Write a 🟡 guess here and add a question to `07-open-questions.md`.
5. Add one line to the changelog at the bottom.

Status: built and playtested through game v0.44.0 (21 Dec 2026; Cinder Ridge added). The idea is ✅ decided by Andrew; individual words and triggers are 🟡 until he has played them.

---

## 1. The rules ✅ / 🟡

- ✅ **One card at a time.** The card on screen stays until you tap Got it or do its next step. A card that comes due meanwhile waits its turn (v0.42.1).
- ✅ **Never repeats.** A milestone that's closed, dismissed, or whose moment passed while it was on screen never comes back. Starter tips only come back for a new kit if the first kit was lost before you learned that step.
- ✅ **Got it on every card**, plus **Hide** (folds it to a small chip) and **Skip tips** (two taps; turns off tips, milestones and welcomes; the Journey tab still works).
- ✅ **No sleep tips before evening.** The only bedtime tip is on day 1 from 9 PM.
- ✅ **Take me there.** A card about a building or sign has a button that walks you to its door (from the cabin it steps outside first). A card about a button on screen (Mycopedia, Mist) gets a glowing frame instead.
- ✅ **Walk to town first** (Andrew, 22 Dec): until you've walked into a town, a card about a place there has **no** Take me there button; it ends with "Walk down the road to {place} to find it." instead, and the town's welcome shows you around when you arrive. After that visit the same card (even one still open) has the button and drops the extra line. Cards about your cabin and shed always have the button.
- 🟡 **Priority.** Milestones ("extras") come before starter steps; among milestones, the first one in the file wins. Starter steps show in order, and a step that is waiting for its moment (bedtime, harvest...) shows nothing in the meantime.
- 🟡 **Hidden behind menus.** Cards wait while a shop, pop-up, mini-game or goal banner is open.
- 🟡 **Town welcomes** pause the clock while you stand and read; ✅ you can still walk with one open (Andrew, 20 Dec), and the clock runs while you move. Taps on the card itself go to the card. They wait until a Take me there walk has arrived. ✅ After a Take me there walk (Andrew, 20 Dec) the welcome also waits while you stand at that door and while you're inside, and shows when you come back out (e.g. first wild find → Take me there to Wren → Wren's cottage → then the Port Bellows welcome). Walk away from the door instead and it shows straight away. Each shows once per game.
- 🟡 **Say it once.** With tips on, a card replaces a pop-up line that would say the same (first wild find, road opening).
- 🟡 **Where the card sits.** Cabin: on the left wall, or the right wall if the left would cover a kit's buttons. Outdoors: top right.
- 🟡 **Only true numbers.** Hours, prices and amounts are filled in from the data files ({market}, {permit}...). If one can't be filled, the card is left out rather than showing a blank.
- 🟡 **Old saves.** A save from before the guide gets everything it's already past quietly marked done. Town welcomes still show once on the next visit.

## 2. Every card

Columns: **Shows when** = what has to be true for the card to come up. **Closes by itself when** = besides Got it. A card with only a cabin or outdoor version shows only there.

### 2a. Starter steps (in order, one at a time)
| ID | Journey name | Shows when | Card says | Take me there / points at | Closes by itself when |
|---|---|---|---|---|---|
| `open_kit` | Your first kit | New game, no kit started yet | Cabin: Welcome to your cabin! Your first grow kit is ready. Tap the + on the shelf to open it.<br>Outdoors: Your first grow kit is waiting on the cabin shelf. Walk back to the cabin and go inside to start it. | Cabin (shelf / buttons) | A kit is started |
| `wait` | Kit started | First kit started (cabin only) | Kit started! It stays sealed for a few days while the white fuzz fills the bag. Nothing to do yet, so go outside and explore: the woods have wild mushrooms and Port Bellows is down the road. *(cabin only)* | – | You go outside after starting the kit, or it's 9 PM on day 1 |
| `bedtime` | Bedtime | Day 1, from 9 PM, kit still sealed | Cabin: It's getting late! Tap the moon to sleep. Your kit keeps growing overnight, and you can skip days until the bag opens.<br>Outdoors: It's getting late! Head to the cabin and tap the moon to sleep. Your kit keeps growing overnight. | Cabin (shelf / buttons) | You sleep, or it is day 2 |
| `care` | The bag opens | ✅ A bag has started to pin, and you're in the cabin (Andrew, 22 Dec) | The bag is open and tiny mushrooms are on the way! Under the bag are two bars: moisture on top, fresh air below. Tap Mist (the drop) and Fan to keep both bars past the white line. *(cabin only)* | Cabin (shelf / buttons) | You've tapped both Mist and Fan once |
| `daily` | Your daily routine | Right after the Mist and Fan tip, while a bag is open (cabin only) | Mushrooms grow overnight. Each morning, give them a Mist and a Fan. Bags dry out a little at night, so another Mist in the evening helps. *(cabin only)* | – | You sleep once, or the bag is ready |
| `harvest` | Ready to harvest | A bag says Ready! | Cabin: Your mushrooms are ready! Tap the bag, then tap Harvest. (Picking before it says Ready! gives you fewer, lower-grade mushrooms.)<br>Outdoors: Your mushrooms are ready to pick! Head to the cabin to harvest them. | Cabin (shelf / buttons) | You harvest |
| `sell` | First harvest | Just after the first harvest | You've harvested your first bag! Now take it to the farmers' market. It's open {market}. | Farmers' market | No grown mushrooms left in your basket (sold, or used on an order) |
| `store` | First sale | After the first harvest is gone from the basket | First sale, the hobby is earning! Spend it on straw and grain spawn to make more bags of your own. The general store (open {store}) sells ready-made kits once you've made {own_bags}. Your bag will rest, then fruit again. | General store | You walk to the general store |
| `finale` | The basics | After the store tip | Cabin: That's the basics! The Mycopedia (the open book) keeps your news and orders and tracks every mushroom you find, and Activities has chores for spare hours, like making your own grow bags. {next_goal}<br>Outdoors: That's the basics! Go to the cabin each morning to tend your kits, sell at the market, and explore when you have time. {next_goal} | – | Only Got it |

### 2b. While the first kit is sealed ("day 2" walk-through)
Only while the first kit is still sealed and nothing has been harvested. These are milestones, so they come before starter steps, except at 9 PM on day 1 when they hold back for the bedtime tip.

| ID | Journey name | Shows when | Card says | Take me there / points at | Closes by itself when |
|---|---|---|---|---|---|
| `d2_jobs` | Odd jobs | ✅ You're in Port Bellows with the welcome read, still owe yourself a first bag, can't afford the straw and spawn for it, and have nothing in your basket to sell; a job is still going today (Andrew, 22 Dec). Comes before `d2_forage`. | Short on cash? Straw and grain spawn for a grow bag of your own cost {bag_cost}, and you have {money}. The job board has one odd job a day for a little pay. *(outdoors only)* | Job board | You do an odd job, or its moment passes |
| `d2_forage` | Forage while you wait | First kit sealed, you have been outside, nothing picked yet. Held back while the bedtime tip is due. | Cabin: The kit is still sealed, so now's a good time to forage. Tap Go outside, then look for sparkles in the woods. They're wild mushrooms.<br>Outdoors: The kit is still sealed, so now's a good time to forage. Sparkles in the woods are wild mushrooms: walk to one and tap it to pick it. | – | You pick a wild mushroom |
| `d2_market` | Selling wild finds | First kit sealed, after the wild-find card, a confirmed wild find in your basket | Wild finds sell at the farmers' market, open {market}. Mushrooms you grow pay better, and only those count for orders. | Farmers' market | Basket has no wild finds |
| `d2_straw` | Make your own bags | Only in saves from before the first-bag tour (v0.53.0): first kit sealed, you have been to Port Bellows, no straw | Want to grow more? Start a bag of your own with straw from the farmers' market. It's open {market}. | Farmers' market | You have straw or a straw bag |

### 2b-2. The first-bag tour ✅ (Andrew, 22 Dec, Q-82; 🟡 words, in `src/data/bagTour.json`)
A second tour, after Marge's: the player makes their first grow bag one step at a time and **can't do anything else until it's done**. The screen dims, the one thing to tap glows, and every other tap only makes the card hop.

- **Starts when** all of these are true: a game started in v0.53.0 or later, standing in Port Bellows with Marge's welcome read, no home-made bag yet, the first kit is sealed (or its harvest is sold, or it was lost), an empty shelf spot, enough money for the straw and spawn, and the shops it needs are open. It waits for any other card to be closed first, except `d2_forage`, `d2_jobs`, `store`, and `finale`, which it replaces.
- **Steps** (each finishes when you own the result, so anything you already have is skipped): "Let's go" → **1 Straw** (market, Shop, Dell's hay cart, Buy 1) → **2 Grain spawn** (general store, Supplies, Add, Checkout) → **3 Prep** (cabin, Activities, Prep the next batch and its chore) → **4 Plant** (+, Home-made) → "You made your own grow bag!", which says {own_bags} bags open the store's kits.
- **Can't get stuck:** the clock stands still during the tour (the chore still takes its hour), so shops can't close and the day can't end. It carries on where it was after closing the game. If a step ever can't be finished, the tour lets go and waits for another chance.
- **The way out:** the Menu button still works, and turning tips off there ends the tour.
- The Journey tab keeps a short recap of the steps.

### 2c. Home and Port Bellows (chapter 1)
| ID | Journey name | Shows when | Card says | Take me there / points at | Closes by itself when |
|---|---|---|---|---|---|
| `pins_out` | Something's happening | ✅ Your first bag starts to pin while you're out, or you leave before giving it a Mist and a Fan (Andrew, 22 Dec) | Something's happening at the cabin! Head back and take a look at your grow bag. *(outdoors only)* | Cabin | You've done the Mist and Fan tip |
| `need_spawn` | Grain spawn | ✅ You have a straw bag (from Prep the next batch) but no grain spawn (Andrew, 20 Dec) | Your first straw bag is ready! To turn it into a grow bag, it needs grain spawn (the mushroom's seed). Buy a bag at the general store (open {store}), then tap + on an empty shelf spot. | General store | You have spawn, or no straw bag left |
| `compost_heap` | Your compost heap | ✅ A spent kit is on the compost heap (scoops waiting; Andrew, 20 Dec) | A spent kit on the heap becomes compost. Tap Activities, then Tend the compost, and by morning it's rich compost. It's good for growing: 2 scoops under cremini trays in the barn, 1 scoop in any other kit. | – | You tend the heap, or you have rich compost, or the heap is empty |
| `compost_ready` | Rich compost | ✅ You have rich compost in the bin (Andrew, 20 Dec) | Rich compost! Spread 2 scoops under a cremini tray in the barn for a big harvest. Any other kit takes 1 scoop for a small boost. When you tap + to plant, a Rich compost switch shows it. Or sell scoops: Dell Pruitt's hay cart pays more but takes only 2 a day, and the Fernhollow co-op pays less but takes more. | – | Only Got it |
| `mold` | First mold | A bag has mold (cabin only) | Mold! A spot showed up on a bag overnight. Open Activities and tap Cut out the mold today, before it spreads. Cleaning the shelf there every day or two keeps it away. *(cabin only)* | Activities button (glow) | The mold is cut out |
| `first_lost` | A lost kit | First kit ruined before any harvest, nothing growing | Your first kit was lost to mold. It happens to every grower! Make a fresh bag of your own: straw from the farmers' market, grain spawn from the general store (open {store}). | General store | A kit is growing again, or you harvest |
| `goals` | First goal | You reach your first goal | You reached your first goal! Open the Mycopedia (the open book), tap the Goals tab, then Collect for the reward. | Mycopedia button | You open the Mycopedia (or Got it) |
| `first_order` | First order | Marge's first order arrives | Marge wants {grams} g of grade {grade} {species} by {day}. Bring it to her cottage by the harbour: it pays better than the market. Check it any time in the Mycopedia, under Orders. | Marge's cottage (Take me there) | You visit Marge's cottage with the order, or it's delivered or ended |
| `order_done` | First order delivered | First order delivered | Order filled! Orders pay better than the market, so keep an eye out for more. | – | Only Got it |
| `first_wild` | First wild find | First wild mushroom picked (replaces the usual find note) | A wild find! Wild mushrooms start out "unconfirmed". Show them to Wren at her cottage in Port Bellows and she'll tell you what they are. | Wren's cottage | Wren confirms a find (or Got it) |
| `field_guide` | The field guide | Pocket field guide bought | Your own field guide! Read it any time in the Mycopedia, under Field guide. Once Wren has checked a kind of mushroom for you twice, you can identify the next one yourself. Name {letter_ids} kinds yourself and Wren will write you a letter. | Mycopedia button | You open the Mycopedia (or Got it) |
| `street_lamps` | Dark street lamps | In Port Bellows after the market has closed for the day, you've harvested, own the shelving rack (or dismissed `two_kits`), can afford a lamp, no lamp is fixed yet, and the first-bag tour is done | The street lamps are out, so Port Bellows shuts early. You can fix one for {lamp_price}. Light them all, and the market and general store stay open later. *(outdoors only)* | The lamp by the market | You fix a lamp |
| `two_kits` | Two kits growing | Two kits growing at once, before you own the shelving rack | Two kits going, and your shelf is full! For more room, buy a shelving rack at the general store (open {store}). | General store | You buy the shelving rack (or Got it) |
| `rack` | A shelving rack | ✅ You own the shelving rack, its new spots are filled, and you have no grow tent yet (Andrew, 21 Dec) | Your shelf is full again! For more room, the next step is a grow tent for the spare room, at the general store (open {store}). | General store | Grow tent bought |
| `tent` | A grow tent | Grow tent bought | Your tent is up! Harvests are smaller than on the shelf, but there's room for 8 more bags. They share air, so mold can jump to a neighbour. Next big step: the old shed. Tap its door to rebuild it on any spot you like. | Old shed | Shed roof fixed |
| `shed` | The shed is open | The morning the crew finishes the shed | The shed is open for growing! Harvests are smaller than at the cabin, but shed gear can mist and fan for you. Buy it at the general store (open {store}). It comes boxed, so go into the shed to install it. | General store | You install any shed humidifier, fan or climate system |
| `shed_sealed` | Shed walls sealed | Shed walls sealed | Sealed walls, and a bigger shed! Every rack needs clear ground beside it: the land board by your cabin moves buildings and sells more woods. Next, the old cannery on the Port Bellows dock is for sale. It turns mushrooms into teas and dried packs. | Old cannery | Cannery bought |
| `town_level` | A town grows | A town other than Port Bellows reaches level 2 (Port Bellows level 2 is told by `coast_open`) | {town} is growing! Its market pays full price for more now, and new racks are on sale for the buildings there. If a town falls behind the others, its market pays more until it catches up. | – | Only Got it |
| `road_closed` | A closed road | Retired (20 Dec): never shows. The sign panel already says what opens the road. | The road ahead is closed. The sign says what opens it, and the Journey tab keeps track. | – | Only Got it |

### 2d. Saltmere (chapter 2)
| ID | Journey name | Shows when | Card says | Take me there / points at | Closes by itself when |
|---|---|---|---|---|---|
| `coast_open` | The coast road opens | Port Bellows reaches level 2 (the bridge is fixed) | Port Bellows is growing! Its market wants more now, and the town has fixed the coast road bridge. Saltmere is up the coast to the east, with a second market to sell at. | Coast Road sign | You walk into Saltmere, or read the open Coast Road sign |
| `tess_asks` | Find Tess's café | ✅ You've walked into Saltmere and haven't heard Tess's order yet (26 Dec) | Want a stall here? Tess can vouch for you. Her café is north-east of the town sign (open {cafe}), so go and ask her how. | Tess's café | You go into the café while it's open, or deliver the order |
| `tess_done` | Tess vouched for you | Trial order delivered | Tess vouched for you! Buy your stall permit ({permit}) at the Saltmere harbour market (open {saltmere_market}). | Harbour market | Stall permit bought |
| `permit` | Saltmere stall permit | Stall permit bought | You can sell in Saltmere now. Two markets means twice the full-price demand. {next_goal} | – | Only Got it |
| `loft` | The net loft | Net loft bought | Your loft is ready. Chestnut notes and kits are sold at the loft. Once you own the chestnut notes, Tess orders chestnuts every {tess_day}. | Net loft | Only Got it |
| `hire_help` | Hire help | ✅ The next time you're outdoors after your first second-town building, net loft or log yard (or barn), whichever comes first, once its card is closed with Got it (Andrew, 20 Dec); not if you've already hired someone | With buildings in two towns, you can hire help now! Townsfolk will pick or clean for you every morning, for a daily wage. See who's free at the job board in Port Bellows. *(outdoors only)* | Job board | You hire someone |

### 2e. Fernhollow (chapter 3)
| ID | Journey name | Shows when | Card says | Take me there / points at | Closes by itself when |
|---|---|---|---|---|---|
| `letter_ready` | Ready for Wren's letter | ✅ You've identified 3 different wild mushrooms yourself with the field guide (Andrew, 20 Dec), no letter yet | You've named {letter_ids} wild mushrooms yourself! Wren will want to hear about it. Visit her cottage in Port Bellows. | Wren's cottage | You get the letter |
| `letter` | Wren's letter | You visit Wren after identifying 3 kinds yourself (she writes the letter) | Wren gave you a letter for Otis! With it, the gatekeeper will let you through the toll gate and up the River Road to Fernhollow. | River Road sign | You walk into Fernhollow, or read the open River Road sign |
| `member` | Co-op member | Co-op share bought | You're a co-op member! Sell here, shop here, and buy the log yard east of the co-op. Keep selling here to raise your standing for better prices. The grain cart takes members to Hollis Bend once {valley_towns} are all town level {valley_level}. | Log yard | Log yard bought, or you read the open valley road sign |
| `valley_open` | The valley road opens | ✅ You're a co-op member and Port Bellows, Saltmere, and Fernhollow are all town level 2 (Andrew, 21 Dec) | {valley_towns} have all grown, so the grain cart is rolling! Hollis Bend is a farm valley down the road east of Fernhollow, with a grocer who buys by the crate. | Valley road sign | You walk into Hollis Bend, or read the open valley road sign |
| `logyard` | The log yard | Log yard bought | Logs take a while to start but fruit many times. Shiitake and pioppino notes are sold at the yard. | – | Only Got it |

### 2f. Hollis Bend (chapter 4)
| ID | Journey name | Shows when | Card says | Take me there / points at | Closes by itself when |
|---|---|---|---|---|---|
| `booked` | Inspection booked | Inspection paid for | Inspector Maple comes tomorrow morning. Cut out any mold tonight! | – | You pass or fail |
| `failed` | Inspection failed | Inspection failed (she returns in a week) | Not this time. Clean up the mold; the inspector will be back on day {day}, no charge. | – | You pass, or the retry is tomorrow |
| `certified` | Certified | Inspection passed | Certified! Gus has a contract for you at the grocer: pick a mushroom you already grow, and deliver it on time for full price. The Pruitts will sell you the barn now, and Gus pays triple for the cremini it grows. | Grocer | You pick a contract |
| `barn` | The big red barn | The morning the crew finishes the barn | The barn grows cremini in trays, and Gus's contracts pay triple for them. Spread 2 scoops of your own rich compost under a tray for a bigger harvest. Wait two days past ready and they open into portobellos, which sell for more. | Big red barn | Only Got it |
| `contract` | First grocer contract | Never (retired 26 Dec, Q-86): `certified` says it, because Gus's first offer comes the same morning | Gus's contracts pay full price, and more for each one in a row. (Kept only so older saves can reread it in the Journey tab) | – | – |

### 2g. Town welcomes (multi-page; the arrow shows each place)
✅ **Led by the town's key person** (Andrew, 20 Dec): each welcome opens with a greeting page from them, every page is their words with their name under it, and the arrow still shows each place. Hosts (`hosts` in `milestones.json`, keyed by town): Port Bellows **Marge**, Saltmere **Tess**, Fernhollow **Otis**, Hollis Bend **Gus**, Cinder Ridge **Bea**. A new town needs a host and a greeting.
- *Marge:* "Hi there! You must be the new neighbour up at the cabin. I'm Marge, my stall is right next to yours at the market. Come on, I'll show you around."
- *Tess:* "Well, hello! You're the mushroom grower from Port Bellows, aren't you? I'm Tess. Welcome to Saltmere! Come with me, I'll show you around."
- *Otis:* "Well now, a new face! I'm Otis, I run the river co-op. Welcome to Fernhollow. Let me walk you round."
- *Gus:* "Afternoon! I'm Gus, I run the wholesale grocer. Welcome to Hollis Bend. Let me show you around."
- *Bea:* "Hello. I'm Bea, head chef at the lodge. Welcome to Cinder Ridge. I only buy the very best, so keep your eyes open while I show you round."

The page lists below are the pages after the greeting, in the host's voice; wording in the JSON is the source of truth.

**Port Bellows** (first walk into `town`, id `welcome_town`)
1. **Port Bellows.** A small town with friendly people. Tap Next and follow the arrows to see each place.
2. **Farmers' market.** That's the farmers' market, where we both sell. It's open {market}. Each market pays full price for only so much of each mushroom a day. A visiting stall comes every day, too.
3. **General store.** The general store has kits, growing guides, and gear. It's open {store}.
4. **Wren's cottage.** Wren is our expert forager. Bring her your wild finds and she'll tell you what they are.
5. **Marge's cottage.** And that's my cottage! When I ask you for mushrooms, bring them here to me.
6. **Town sign.** You've walked here, so this big town sign now lets you travel fast between towns you know. Every town has one.
7. **The dock.** The old cannery is boarded up and for sale. Something for later, maybe.

**Saltmere** (first walk into `saltmere`, id `welcome_saltmere`)
1. **Saltmere.** Our little harbour town. Folks here can't get enough blue oyster.
2. **Harbour market.** It's open {saltmere_market}. You'll need a stall permit ({permit}), and a local has to vouch for you first.
3. **Tess's café.** That's my café (open {cafe}). Come and talk to me and I'll happily vouch for you.
4. **The net loft.** That old loft is for sale ({loft}). The sea air keeps bags damp, and it's the only place chestnut mushrooms grow.
5. **Sea grass.** Sparkles in the sea grass and flowers around town are wild mushrooms: shaggy mane, a purple little amethyst deceiver, and, if you're lucky, a lobster mushroom. More after rain. (v0.43.0)
6. **Town sign.** Fast travel to Saltmere is unlocked: use this town sign.

**Fernhollow** (first walk into `fernhollow`, id `welcome_fernhollow`)
1. **Fernhollow.** A mill village on the river, inland from Port Bellows. Quiet, but we like it.
2. **River co-op.** That's my co-op: a market (open {coop}) and a shop with the same kits and gear as the general store. Members only, mind. A share costs {membership}.
3. **The log yard.** East of the co-op is the log yard. Grow shiitake and pioppino on logs that fruit again and again. For co-op members.
4. **The mossy woods.** Across the river. Chanterelles after rain, but mind the look-alike jack-o'-lanterns.
5. **Forage by the mill.** Sparkles in the ferns and old forest around the village are wild mushrooms. Black trumpets, a big cauliflower mushroom, and a glowing bitter oyster if you're lucky. (v0.43.0)
6. **Town sign.** Fast travel to Fernhollow is unlocked: use this town sign.

**Hollis Bend** (first walk into `hollisbend`, id `welcome_hollisbend`)
1. **Hollis Bend.** A farm valley east of Fernhollow. Big buyers, big rules.
2. **County office.** That's the county office. Book a food-safety inspection ({certificate}). If every grow spot is mold-free that morning, you're certified.
3. **Wholesale grocer.** That's my shop. I buy grown mushrooms by the {crate} crate, any amount, at a lower price. Certified growers only. I'm open {grocer}.
4. **Feed & seed.** The same kits and gear as the general store.
5. **The big red barn.** The Pruitts will sell you that barn, but only if you're a certified grower.
6. **The old oak.** Locals say something special grows at its roots now and then.
7. **Forage in the fields.** Sparkles in the meadows and orchard edges are wild mushrooms: giant puffballs, wine caps, phoenix oysters, and some odd things too. (v0.43.0)
8. **Town sign.** Fast travel to Hollis Bend is unlocked: use this town sign.

### 2h. Cinder Ridge (chapter 5, v0.44.0, 🟡 all words are guesses until Andrew plays them)
| ID | Journey name | Shows when | Card says | Take me there / points at | Closes by itself when |
|---|---|---|---|---|---|
| `ridge_hint` | The mountain road | You have delivered at least one of Gus's contracts on time and the ridge road is still shut | Contract delivered! The county is watching: deliver {ridge_need} of Gus's contracts on time (they don't have to be in a row) and it clears the rockslide on the mountain road past Hollis Bend. You've done {ridge_have}. | The ridge sign (`sign-ridge`) | The road opens, or you have been to Cinder Ridge |
| `ridge_open` | The mountain road opens | The 3rd contract is delivered on time (the rockslide is cleared; the notebook line says so too) | The county cleared the rockslide! Cinder Ridge is a cold mountain town up the road, east of Hollis Bend. The lodge's chef buys only the very best. | The ridge sign | You walk into Cinder Ridge, or read the open sign |
| `lodge_ask` | Bea's delivery | You open the lodge desk while it is open, and you aren't her supplier yet | Bea wants two things. First, the county restaurant licence, booked at the lodge or the county office. Then five mushrooms, all grade A, 1 kg each, at least one of them wild, delivered together. The lodge is open {lodge}. | The lodge (`ridge-lodge`) | You become her supplier |
| `lodge_supplier` | Bea's supplier | You hand over stage 1's delivery | You're Bea's supplier! The lodge pays luxury prices for small amounts. You can also hire a grower for every place now. Bea's next ask is grade A truffles, which grow under the trees below town. Keep mold away: her auditor visits every {audit_days} days. | The lodge | Only Got it |
| `audit_soon` | An auditor is coming | The first time any auditor's two-day heads-up is given (Gus or Bea) | An auditor is on the way! Gus and Bea each check your grow spaces every {audit_days} days. Any mold, and that buyer stops buying for a week. For a sure pass, book a deep clean: go into any grow room and tap Activities. | – | Only Got it |
| `audit_failed` | A failed audit | The first time a buyer stops buying after a failed audit | The auditor found mold, so that buyer won't buy for a week. Your certificate and contract streak are safe. The auditor looks again the day the week is up. Two days before, book a deep clean in a grow room's Activities. | – | The week is up |
| `licence_booked` | Licence inspections | You book the three licence inspections | Inspections booked for {licence_days}. Each one needs every grow space free of mold. For a sure pass, book a deep clean up to two days before: go into any grow room and tap Activities. | – | Only Got it, or the visits end |
| `licence_passed` | Restaurant licence | The third clean inspection | Licensed! Now bring Bea five mushrooms, all grade A, 1 kg each, at least one of them wild, all at once. | The lodge (`ridge-lodge`) | You become her supplier |
| `grove_first` | Truffle groves | Your first walk into a truffle grove | Truffles hide under these trees, and nothing shows on top. Get a truffle rake at the Cinder Ridge trading post ({rake}), then tap Rake here anywhere among the trees and try different spots. Later, a pig can sniff them out. | The trading post (`ridge-post`) | You own a rake or a barn |
| `raked_first` | Your first truffle | Your first raked truffle | A truffle! Show a new kind to Wren first. Raked ones are never better than grade B, and Bea wants grade A. That takes a pig, and a pig needs a barn. Build one at the land board by your cabin. | Land board by the cabin (`land-board`) | Your barn is built |
| `barn_built` | Your pig barn | The morning the crew finishes the pig barn | Your barn is up. Buy a piglet at the Pruitt farm in Hollis Bend ({piglet}), and pig feed at the general store ({feed} a scoop). No feed just means no hunting. | The Pruitt farm (`hollis-farm`) | You own a piglet |
| `pig_trained` | A trained pig | A pig finishes its 5 days of training | {pig} is trained! Build a pen at a truffle grove below Cinder Ridge, then have Dell's trailer drive {pig} there. A night in your barn rests a pig: {rested_finds} finds a day for {rested_days} days. | – | The pig is at a pen, or has found a truffle |
| `pig_hunt` | The truffle hunt | A trained pig is standing at a pen | {pig} is at the pen. Tap the pen, then Hunt, and walk among the trees. When {pig} roots, tap Dig fast, or the truffle gets eaten. | – | The pig finds its first truffle |
| `pig_first` | A pig's truffle | The pig's first truffle | A pig truffle! Bea wants {truffle_grams} g of grade A, two kinds, at once. A truffle keeps about five days before it loses value. | The lodge | Only Got it |
| `mine_ready` | The mine lease | Bea's truffle delivery is handed over (and the tunnel is not leased yet) | Bea has her truffles, and the county signed the mine lease over. Go to the old mine, up the slope from the lodge, to lease it. | `ridge-mine` | The tunnel lease is bought |
| `mine_open` | The mine tunnel | The tunnel lease is bought | The tunnel is yours: cold and dark all year, so the weather never matters in here. Buy the enoki or nameko growing notes at the trading post, then their kits. Buy its mister and fan, and they tend them for you. Tap one to change its setting. | `ridge-post` | A bottle is started in the tunnel |
| `menu_ask` | Bea's signature menu | The tunnel is leased (and the signature menu is not delivered yet) | Bea's last ask is {menu_oil} bottles of truffle oil, {menu_mush} of enoki or nameko, and {menu_truffle} of truffle, all at once. Make the oil on an infusion bench, bought at the old cannery in Port Bellows ({infuser}). | `ridge-lodge` | The signature menu is delivered |
| `menu_order` | The tasting menu | Bea's first weekly order arrives (a Monday morning) | Bea's weekly order is in! Check the Orders page, and hand it in at the lodge by {menu_due}. White truffles can now go to auction there, from {auction_time}. | `ridge-lodge` | The order is delivered or passes |
| `cave_air` | The cave air is loose | Bea's crew has broken through (the deep chamber is open) | Whatever was in that air, it's loose now, and it can wake the strangest mushrooms you've met. People in each town know a little about them. Open the Cave air page in your Mycopedia to see who to ask. | Mycopedia button | You have your first clue |
| `cave_puzzle` | Three clues | The first mushroom you've found wild and have all three clues for | You have all three clues for {ready_name}. Go to the old mine, step into the deep chamber, and tap Puzzles. | `ridge-mine` | Any puzzle is solved |
| `cave_first` | Grown from cave air | You pick your first made-up mushroom | You grew {grown_name}! Only Bea buys mushrooms like this, at the lodge. Something out at sea stirs a little each time you grow a new one. There are five. | `ridge-lodge` | The island appears |
| `island_seen` | The fog lifts | All five made-up mushrooms have been grown | Out past the headland, the fog lifts for the first time anyone can remember. There's an island! To get there you'll need a boat, and a farm that runs without you. | `sign-cinder` | Only Got it |

**Cinder Ridge** (first walk into `cinderridge`, id `welcome_cinderridge`)
1. **Cinder Ridge.** A cold mountain town on an old mining slope: pines, snow on the peaks, and a fire-scarred ridge. The end of the road, for now.
2. **The lodge.** That's my lodge. I only buy from proven suppliers, so expect to earn it: a restaurant licence first, then a very big delivery. I'm open {lodge}. (`ridge-lodge`)
3. **Trading post.** The trading post has the same kits and gear as the general store, and it's the only place with truffle rakes. Open {post}. (`ridge-post`)
4. **The old mine.** The old mine is boarded up, cold, and dark. I hold the lease. Bring me truffles and we'll talk about it. (`ridge-mine`)
5. **Under the trees.** Folks say the foothills below town keep a secret buried under the trees. And on the burned ridge, morels come up the morning after rain.
6. **Town sign.** One last thing: the town sign. Fast travel to Cinder Ridge is unlocked. (`sign-cinder`)

Other things that are **not** cards: the audit heads-up also shows as a morning-report line, a banner and a line on the Orders page; a failed audit shows as a morning-report line and a line on the Orders page and in the Gus and lodge screens; Bea's weekly order also shows as a morning-report line and on the Orders page; the badges "Top of the road" (walked into Cinder Ridge), "Chef's pick" (Bea's supplier) and "Spotless" (first audit passed), "Liquid gold" (first truffle oil), "Signature dish" (on Bea's menu), and "Record bid" (a $3,000 auction) have banners. Morels also get a morning-report line the day after rain (once you've been to Cinder Ridge), and the badges "Ash treasure" (first morel) and "Pine prize" (first porcini) have banners.

### 2i. Hush Island notes 🟡 (test start only, v0.58.0; words in `src/data/island.json`)
The island has no guide cards. It uses one hint line at the top of the screen, pop-up notes, and on day 1 an arrow over the thing to tap (hint, lessons, and arrow are all off when tips are off). The mainland cards that point to the boat are `ready_to_sail` (section 2l) and `island_more` (section 2k).

| Note | Shows when |
|---|---|
| Hush Island | The first landing, once |
| What you're here to do | Right after landing: the view glides to the nearest knot first |
| Each mushroom eats its own ground | Morning of day 2. The other two starters appear |
| The Hush | Morning of day 3. The Hush starts, and its count and the weather appear |
| Your own two hands | Morning of day 4, or as soon as you have a new mushroom to settle. The Work button appears |
| Your goal | You tap Knots in the top bar. Between trips, it lists what the mainland needs first |
| Pink oyster (or king oyster), ready to go | You pick up a fully grown new mushroom. Says it's time to row home |
| Past the edge of the map | Your first landing once the goalpost is met (trip two). Says pinks eat the soaked logs in the gully |
| The high meadow is dry | The first morning green ground reaches the meadow. Damp ground, water, and springs |
| Your uncle's journal | You tap his camp: every page found so far, in order |
| A knot wakes, with its journal page | The morning a knot wakes, once each |
| A new mushroom | Right after the last knot of a trip wakes: pink oyster on the shore, king oyster in the high meadow. Says where to settle it and that it only grows when looked after |
| The shore (or high meadow) is awake | The last knot of the trip is awake. Nights taken, your badge, and a clue about what's under the island |
| Your boat | You use the boat, here or at the Port Bellows dock (the old boat is always there). Shows your pay, what's in your pack, and the next supply load. Between trips, the dock shows the goalpost checklist |
| Effort / Tonight and tomorrow | You tap Effort, the weather, or the Hush in the top bar |

Short lines under a tapped square say why to do a job there (water, stones, a spring), that a dry patch waits for water, and what a far knot or spring needs. The first two knots also say you have one more effort a day.

The hint line shows the first of these that is true: day 1 planting, the shore is awake, how to use Work mode or the starter in hand, a new mushroom is fully grown, a mushroom to pick, out of effort, a new mushroom to settle, a new mushroom wants something, a grown one to row home, the violet squares (a reminder every other day; the marks themselves show every day), a blocked spring in reach, the gully to cross, a knot that's ready to wake tonight, and how far the nearest knot is from waking. Between trips, the line says to take the mushroom home, and then that there's nothing more to wake until the mainland is ready. The sign at the edge of the screen points to the boat when it's time to go home.

### 2j. The mushroom lab 🟡 (v0.63.0)
| Card | Shows when | Closes when | Points to |
|---|---|---|---|
| `lab_open` | You bring a new mushroom home from the island | The study has started | The lab |
| `lab_learn` | The morning the study is finished (the morning report says so, too) | You buy the growing notes | The lab |
| `lab_grown` | You pick your first pink oyster at grade A, before you've found buyers. Also says the rest of the island can wait | You pay to find buyers | The lab |

Tess asks for her pink plate herself, on the lab's last step and in her café, so there's no card for it. Her café says why a plate can't be handed over yet (picked before today, too few, too low a grade), when she wants the next one, or that she needs to hear of pinks first. The plate is on the Orders page, and the driver's morning line says when pinks were left in the basket for her. The pink oyster has a Catalog entry but no field guide page, because it doesn't grow wild.

**Path:** `lab_open` → study → sleep → `lab_learn` → notes and 4 kits → grade A harvest → `lab_grown` → buyers → Tess's plate → Saltmere's harbour (2k).

### 2k. Saltmere comes back to life 🟡 (v0.65.0)
| Card | Shows when | Closes when | Points to |
|---|---|---|---|
| `harbour_plan` | You've delivered Tess's first pink plate | You read the harbour plan | The harbour board |
| `harbour_lights` | The morning the lights are finished. Says to try the evening market | You sell pinks at the evening market, or the terrace is finished | Saltmere market |
| `island_more` | The goalpost is met (grade A pink, harbour lit, pinks sold at an evening market) and the shore is awake. Says to row back | Trip two starts | The boat |
| `pink_night` | The morning the terrace is finished. Says when, where the wishes are, and what to bring | You host a Pink Night | The terrace |
| `harbour_ferry` | The morning the lighthouse is lit. Also introduces the festival | A festival has its money and its pinks | The harbour board |

`harbour_lights` and `harbour_ferry` say what Saltmere pays and buys by then (`{salt_pays}`, `{salt_buys}`, from `comeback` in `harbour.json`).

The morning report says when a job is done, the day before Pink Night, on the day, if you missed it, and when a festival starts and ends.

**Path:** Tess's first plate → `harbour_plan` → pay and bring pinks → sleep → `harbour_lights` → evening market → `island_more` → trip two on the island. The terrace and the lighthouse can be done before or after it: `pink_night` → three Saturdays → pay and bring pinks → `harbour_ferry` → festivals.

### 2l. The farm that runs itself (Q-81, v0.66.0, 🟡 words and unlock tasks)
The cards come in this order, each after its step is reached. All have Got it and Skip tips.

| Id | Name | Shows when | Says | Take me there | Closes when |
|---|---|---|---|---|---|
| `growers_open` | Growers | You've delivered your first Gus contract, after `ridge_hint` (or once the ridge road is open) | You've earned some help. Hire a grower at the job board for any one place. They clear old packs and start new ones, so choose the place you're most tired of replanting. | `jobs` | A grower is hired |
| `growers_all` | A grower everywhere | You've picked a made-up mushroom, after `cave_first`, a place still has no grower, and you haven't reached the island | Your farm is big enough to run itself. Hire a grower for every place at the job board, and the shops will start to notice. | `jobs` | Every place has a grower |
| `standing_order` | Standing orders | Your first grower is hired | Tell your grower what to grow. Go inside, pick a rack, and tap the Order button. Racks you skip stay yours to run. | That grower's building | One standing order is set |
| `driver_open` | Shop shelves | Every place you own has a grower | Shops will sell for you if they like what they see. Sell {stock} in {stock_kinds} kinds, all in one go, at the market in {stock_towns} towns. | The next town's shop not stocked yet | All three towns are stocked |
| `driver_hire` | A driver | Three towns are stocked | The shops want your mushrooms every day. Hire a driver at the job board. | `jobs` | A driver is hired |
| `manager_open` | A manager | The driver's first delivery | One of your team is ready to run things. Pick who at the job board, then go inside every place you own on the same day. | `jobs` | A manager is chosen and shown round |
| `runs_itself` | Running itself | The manager has seen every place | Now see if the farm can run itself for {self_days} days. Help out all you like. Goals shows what's still missing. | Mycopedia glows | 3 days have counted |
| `ready_to_sail` | Ready to sail | 3 days counted, the island has appeared, and you haven't sailed | The farm can manage without you. {boat_line} ("Repair the old boat on the dock." or "Your boat is ready on the dock.") | `boat` | You sail |

Not cards: the **Sail to the island** checklist (Mycopedia, Goals, from the first made-up mushroom), the manager's one-line morning report (with why a day didn't count), and the driver's and growers' morning lines (a grower also says when climate gear on one of their racks is still in its box). If the 3 days are done before all five made-up mushrooms are grown, `ready_to_sail` waits, and the checklist says what's missing. The old boat on the Port Bellows dock is there from the start; its screen lists what you still need.

### 2m. The next big goal ✅ (26 Dec; 🟡 words, `goals` in `milestones.json`; rules in `nextGoal`, `guide.ts`)
`{next_goal}` in a card, and **Next step** on the Journey tab when no card is waiting, show the first of these that still applies, from your first harvest (or your first visit to Saltmere) up to joining the Fernhollow co-op. When none applies, a card says "Happy growing!" in its place. In order: grow Port Bellows to level 2 (money to go) → walk the Coast Road → ask Tess → buy the stall permit → get the field guide → name wild mushrooms yourself (how many so far) → visit Wren for the letter → walk the River Road → join the co-op. Later chapters have none yet.

When a card sends you to a town you haven't walked to, the arrow at the screen's edge now has the town's name under it.

### 2n. Your uncle's ledger 🟡 (30 Dec, v0.75.0; words in `src/data/ledger.json`, rules in `src/game/ledger.ts`)
Not guide cards: the book is a screen of its own, and the guide waits while it's open. A new page shows a banner, then opens by itself once you've been calm in the cabin for a moment. One page per visit, at least two game hours apart. All of them stay in the Mycopedia's **Ledger** tab, where the business can be renamed. Saves from before the ledger get the opening once, on their next cabin visit, with reached pages already found.

| Page | Turns up when |
|---|---|
| The opening, then naming your business | A new game starts |
| A free basket | You pick your first wild mushroom |
| My own bag | You start your first home-made bag |
| Lights in the ground | You're outside near home or in Port Bellows once the threads glow (about 8:15 PM) |
| Market day | Your first grown batch is sold |
| A promise kept | Your first order is delivered |
| The bank | $500 earned in all |
| Lamp oil | All six street lamps are lit |
| Torn out | $1,500 earned in all |

## 3. Paths through the first days

The main path, then the side roads. Each arrow is one card.

**Main path:** start → `open_kit` (tap + on the shelf) → `wait` ("Kit started", go outside) → outside: `d2_forage` → pick a wild mushroom: `first_wild` (go see Wren) → walk into Port Bellows: **Port Bellows welcome** → `first_wild` comes back (you're in town now, next to Wren) → Wren confirms: `d2_market` → sell the finds → **first-bag tour** (or, with too little money and nothing to sell, `d2_jobs` → an odd job → the tour) → 9 PM day 1: `bedtime` → sleep (it skips the sealed days) → bag opens: `care` → `daily` → bag ready: `harvest` → `sell` (go to the market) → `store` (first sale; go to the store) → `finale`.

**Side roads, and what happens:**
| If the player... | Then |
|---|---|
| Goes outside before starting the kit | `open_kit` shows outdoors with Take me there to the cabin. Going out early doesn't count, so `wait` still shows once the kit is started. |
| Goes to town before foraging | Welcome, then `d2_jobs` (you start $1 short of a first bag). After the job, the first-bag tour starts if the shops are open. `d2_forage` shows once `d2_jobs` is closed. |
| Picks wild mushrooms before going to town | `first_wild` stays on screen through the walk; the welcome shows on arrival; then `first_wild` comes back until Got it. |
| Never goes outside on day 1 | `wait` stays up until 9 PM, then `bedtime`. |
| Is still reading a "while you wait" card at 9 PM | That card stays until closed, then `bedtime` (the others hold back). |
| Loses the first kit to mold before picking | `mold` first (cabin), then `first_lost` (start a fresh kit, or buy one). The steps then pick up again with the next kit (`care`, `harvest`, `sell`...), only for the steps not yet learned. "First sale" never shows without a harvest. |
| Gets Marge's order while another card is up | `first_order` waits its turn, then shows next (it's high in the list). |
| The bag pins while outdoors | `pins_out` says something is happening at the cabin; `care` waits there. Got it on `pins_out` doesn't use up `care`. |
| The bag becomes ready while outdoors | `harvest` outdoors says head home to pick; then `sell` points to the market. |
| Sells to Marge's order instead of the market | `sell` closes (basket empty), then `store`. |
| Has already visited the store before the first sale | `store` is skipped (its next step is done) and `finale` shows. |
| Doesn't have the money, or the shops are shut, all through the first kit | The first-bag tour starts after the first sale instead, in place of the `store` card. |
| Makes a bag on their own first | The tour never shows. |
| Preps a straw bag without any grain spawn | `need_spawn`: buy spawn at the store, then tap + on an empty spot. |
| Turns tips off (Skip tips, or the Menu switch in the top bar) | No cards or welcomes. The Journey tab still lists past cards and the next step. |

**Later chapters, in the usual order:** `two_kits` → `rack` → `tent` → `shed` (says if the coast bridge is still out) → `shed_sealed` → Port Bellows level 2: `coast_open` (one card for "town is growing" and "bridge fixed") → Saltmere welcome → `tess_asks` → `tess_done` → `permit` → `loft` → `hire_help` (next time outdoors). Field guide bought → identify 3 kinds yourself: `letter_ready` → visit Wren: `letter` → Fernhollow welcome → `member` → `logyard` (→ `hire_help` if this is your first second-town building) → Port Bellows, Saltmere, and Fernhollow all level 2: `valley_open` → Hollis Bend welcome → `booked` → `failed` or `certified` → `barn`. First Gus contract delivered: `ridge_hint` → `growers_open` → `standing_order` (one at a time, in that order). A closed road's sign at any point: `road_closed` (once). Any other town reaching level 2: `town_level` (once).

## 4. Messages that are not cards (so cards don't repeat them)
| Moment | Other message | Card |
|---|---|---|
| First walk into a town | Notebook line; the old pop-up shows only with tips off | Town welcome |
| First wild find | Find note shows only with tips off | `first_wild` |
| Road opens (letter, bridge, valley road) | Pop-up line only with tips off; always in the notebook | `letter`, `coast_open`, `valley_open` |
| A town falls behind the biggest one | Morning-report line, once each time the gap grows; gold "+10% prices" at its market | `town_level` explains it (once) |
| Town levels up | Sale result line + banner "now town level N" | `coast_open` (Port Bellows) or `town_level` (others) |
| Goal reached | Goal banner + chime | `goals` (first time only: how to collect) |
| Co-op rank up | Pop-up line | none (the `member` card mentions ranks) |
| Ridge road opens (3rd contract) | Pop-up line only with tips off; always in the notebook | `ridge_open` |
| Auditor due in 2 days (licence inspector too) | Morning-report line, banner, Orders page line | `audit_soon` (first time only) |
| Audit passed or failed | Morning-report line, notebook, Orders page | `audit_failed` (first fail only); pass has the badge "Spotless" |

## 5. Not decided yet
Q-63 to Q-65 in `07-open-questions.md` (Skip tips covering milestones too; old saves). The deep chamber and the five puzzles will add their cards when they are built.

## Changelog
- **26 Dec (faster middle game, v0.77.0, Q-86):** `certified` now sends you to pick Gus's first contract; `contract` retired; `growers_open` moved to the first delivered contract, after `ridge_hint`; `lodge_supplier` says you can hire a grower for every place; new `growers_all`. New test starts "Gus's first contract" and "First grower". No new town, welcome, or field guide page. {crates}, {species} for contracts, and {due} are no longer used. Growers now say in the morning report when their racks' climate gear is still boxed (Q-87). 30 Dec (v0.78.0): `certified` and `barn` say Gus pays triple for cremini, and there's a new test start, "Barn owner's contract".
- **30 Dec (building art, v0.79.0, Q-90):** no new cards and no changed words. Net loft and log yard racks now take a building day, so their upgrade lists show the morning the crew finishes, as the shed and barn do. The Hollis Bend signpost and its farm gate stand two steps further east to leave room for the log yard. New test start "Big buildings". No new town, welcome, or field guide page.
- **30 Dec (build your yard and market prices, v0.76.0, Q-90, Q-91):** no new cards. `tent` says the shed goes on any spot you like, `shed_sealed` explains that racks need clear ground and names the land board, and `raked_first` points to the land board (`land-board`; the flat spot is gone). `shed`, `barn`, and `barn_built` now show the morning the crew finishes. New test starts "Build your yard" and "A full shed". No new town, welcome, or field guide page. The Mycopedia button is now an open book, so `finale` and `goals` say so.
- **26 Dec (where do I go next, first chapters):** `tess_asks` is back as "Find Tess's café"; `finale` and `permit` end with the next big goal; Journey's Next step shows it too; the edge arrow names the town; new placeholder `{next_goal}`.
- **25 Dec (boat and island pay, v0.67.0):** new card `ready_to_sail` with `{boat_line}`; `island_seen` now says you need a boat and a farm that runs without you. New test start "Ready to sail".
- **25 Dec (farm runs itself, part 1, v0.66.0):** new cards `growers_open`, `standing_order`, `driver_open`, `driver_hire`, `manager_open`, and `runs_itself` (section 2l); new placeholders `{stock}`, `{stock_kinds}`, `{stock_towns}`, and `{self_days}`. No new town or welcome, and no field guide page (no new mushroom).
- **24 Dec (new deep chamber puzzles, v0.61.0):** checked `cave_air`, `cave_puzzle`, and `cave_first`; no card changed, because none describes a puzzle. The clues in town and Wren's hints are new (`src/data/fantastic.json`).
- **25 Dec (clearer Doug, easier boat, v0.61.1):** checked `cave_air`, `cave_puzzle`, and `cave_first`; no card changed, because none describes a puzzle.
- **25 Dec (Slippery Doug, boat weight notes, v0.62.0):** checked `cave_air`, `cave_puzzle`, and `cave_first`; no card changed. Doug's three town clues now describe how he slides.
- **23 Dec (deep chamber, Q-80 part C, v0.57.0):** new cards `cave_air`, `cave_puzzle`, `cave_first`, and `island_seen`; new placeholders `{ready_name}` and `{grown_name}`; seven badges (one for each made-up mushroom grown, "Cave whisperer" for all five, and "Land ho" for the island). Clues are pop-ups from the person or page that has them, saved on the Cave air page, not cards. Knocks, ripening, bursts, and fortunes are morning-report lines or notes in the chamber. The five field guide pages say how each one grows once its puzzle is solved.
- **23 Dec (Cinder Ridge signature menu, Q-80 part B):** new cards `menu_ask` and `menu_order`; new placeholders `{menu_oil}`, `{menu_mush}`, `{menu_truffle}`, `{menu_due}`, and `{auction_time}`; badges "Liquid gold", "Signature dish", and "Record bid". Bea's break-through is a scene, not a card; the deep chamber card comes with the puzzles build.
- **20 Dec 2026 (v0.35.0):** guide built (starter tips + milestones + town welcomes in one), Journey tab.
- **20 Dec (v0.36.0):** road cards (`road_closed`, `coast_open`; letter and membership cards reworded).
- **20 Dec (v0.37.x):** Take me there buttons, the day-2 walk-through cards, bedtime tip only from 9 PM on day 1, Got it and Hide on every card, the first wild find shows only the card, the job board mentioned once.
- **20 Dec (v0.42.1):** full playthrough check. Card on screen stays until closed (cards no longer flash past); bedtime tip not buried; "Kit started" not skipped; new `first_lost` and `field_guide` cards; outdoor version of `care`; no repeated road news; one card for Port Bellows level 2; cabin card keeps clear of kit buttons; wording fixes. This file rewritten as a reference (the earlier plan version is in the repo history).
- **20 Dec (v0.42.2):** ✅ Wren's letter now needs 3 wild mushrooms identified yourself with the field guide (was 5 she confirmed); new `letter_ready` card sends you to her; the field guide card mentions it. You can walk with a town welcome open.
- **20 Dec (v0.42.2):** ✅ new `need_spawn` tip when you have a straw bag but no grain spawn (Andrew).
- **20 Dec (v0.42.3):** ✅ Marge's orders are handed in at her cottage, not the market (Andrew: you deliver to the person's house or restaurant). `first_order` now points at her cottage; the Port Bellows welcome has a Marge's cottage page. Wren no longer pays a finder's fee. New games start with 2 shelf spots (Andrew), so the `rack` card can show again when you buy the shelving rack.
- **20 Dec (v0.43.0):** the Saltmere, Fernhollow and Hollis Bend welcomes each gain a forage page just before the Signpost page (Saltmere "Sea grass", Fernhollow "Forage by the mill", Hollis Bend "Forage in the fields"), so the Saltmere welcome is 6 pages and the other two have one more page. No other card changed.
- **20 Dec (v0.42.5):** ✅ `mold` now sends you to Activities (Clean moved there); town welcomes wait until you come out of the building a Take me there walk led to (Andrew).
- **20 Dec (v0.45.0, Q-73):** ✅ Andrew's progression rebalance: store kits open after {own_bags} (3) home-made bags, the shed's roof needs the grow tent, and all automation (cabin humidifier and fan too) needs the shed. `store` now says to make your own bags and when kits open; `first_lost` says to make a fresh bag; `two_kits` says to mist and fan by hand until the shed. No new cards: starting the third bag says kits are open, and locked items in the shops say what they need.
- **20 Dec (v0.43.0):** ✅ new `compost_heap` and `compost_ready` tips explain what compost is for (cremini bedding, small boost for other kits, selling to Dell and the co-op); `barn` card mentions compost bedding (Andrew).
- **20 Dec (v0.42.6):** ✅ new `hire_help` card outdoors after your first second-town building, the net loft or the log yard (Andrew). Staff now unlock with either (or the barn).
- **20 Dec (shed tip):** the `shed` card now points to the general store and the shed automations (humidifier, timer fan, climate system) instead of Saltmere; it closes when you buy one. `coast_open` still tells the Saltmere story.
- **20 Dec (log yard):** wording fixed: the Fernhollow log yard is east of the co-op (was 'out back'), in the member card, welcome page, Otis's line, shop text and co-op screens.
- **20 Dec (Kit started):** `wait` now only shows once a kit is really started; tapping Got it on `open_kit` first no longer brings up "Kit started!".
- **20 Dec (writing rule):** Oxford comma in every list of three or more (rule added to CLAUDE.md); existing card, welcome, and menu text swept.
- **20 Dec (redundant cards):** `rack` and `road_closed` retired; `field_guide`, `goals`, `first_wild` and `first_order` now close once their step is done (opening the Mycopedia, Wren confirming a find, visiting Marge's cottage with an order).
- **20 Dec (Tess):** `tess_asks` retired (it repeated what Tess said when you left the café).
- **20 Dec (Activities menu):** removed the line about foraging and Port Bellows at the bottom of the Activities menu; the cards cover it.
- **20 Dec (cabin wording):** cards and warnings now say the cabin, not home (bedtime, bag opens, ready to harvest, basics, straw, dry/stuffy warnings).
- **20 Dec (Mycopedia):** always opens on the Field guide tab; without the book it says "Buy the Pocket Field Guide". The `field_guide` card closes only once you own the book and open the Mycopedia.
- **20 Dec (Menu):** the Menu button "Save slots" is now "Home screen", and the line under the title reads "Your game saves automatically."
- **20 Dec (shop):** the Pocket field guide is the first item in the general store and co-op lists until it is bought, then it leaves the shop (hideWhenOwned).
- **20 Dec (market Buy):** the Port Bellows market's Hay cart button is now a Buy button in the bottom row. It opens a Buy list (src/data/marketBuy.json) with straw from Dell's hay cart for now.
- **21 Dec (buttons and signs):** the market's Buy button is now called Shop. Town signs and selling places show the town's level on the map, and the Fernhollow sign moved beside the River Road. No card changes. The goal and badge banner now waits while a menu or map is open.
- **20 Dec (shops):** every shop (general store, co-op, shed, loft, log yard, barn, cannery) hides one-time items once bought; only kits and grain spawn stay on the shelf. A tab with nothing left disappears.
- **21 Dec (v0.44.0):** ✅ Cinder Ridge (Q-72 step 1). New cards `ridge_hint`, `ridge_open`, `lodge_ask`, `lodge_supplier`, `audit_soon`, `audit_failed` and the Cinder Ridge welcome (6 pages); the ridge sign is a road-lock sign like the others; new badges.
- **21 Dec (v0.48.0):** ✅ visiting stall at the Port Bellows market (Andrew). No new card: Marge's market welcome page now says a visiting stall comes every day.
- **21 Dec (v0.48.0):** `audit_soon` and `audit_failed` now point to the deep clean (grow room, Activities). No new cards: the worker cards explain themselves.
- **21 Dec (v0.47.1):** ✅ `compost_ready` mentions the Rich compost switch in the planting picker (Andrew: compost was too hard to notice).
- **21 Dec (v0.47.1):** ✅ `two_kits` now says the shelf is full and points to the shelving rack at the general store; `rack` is back, shown once the rack's spots are filled (not right after buying it); `finale` says "Go to the cabin". The no-book Identify message gains Continue foraging and keeps the find waiting.
- **21 Dec (v0.48.0, Q-79):** ✅ the valley road now needs co-op membership and Port Bellows, Saltmere, and Fernhollow all at town level 2. New `valley_open` card; `member` no longer says the road is open; `town_level` explains the catch-up price.
- **22 Dec (Cinder Ridge truffles, Q-80):** `lodge_ask` and `lodge_supplier` rewritten; new cards `licence_booked`, `licence_passed`, `grove_first`, `raked_first`, `barn_built`, `pig_trained`, `pig_hunt`, `pig_first`, `mine_ready`; Cinder Ridge welcome lodge and mine pages reworded; four truffle field guide pages and four badges. `{gate_grams}` is gone; new placeholders `{licence_days}`, `{rake}`, `{piglet}`, `{feed}`, `{pig}`, and `{truffle_grams}`.
- **22 Dec (rested pig, Andrew):** `pig_trained` now says a night in the home barn rests a pig: 4 finds a day for 5 days. No new card. Placeholders `{rested_finds}` and `{rested_days}`.
- **22 Dec (Cinder Ridge mine, Q-80 part A):** `mine_ready` now sends you to the mine; new card `mine_open`; the Cinder Ridge welcome mentions morels.
- **22 Dec (small playtest notes):** ✅ Port Bellows tour says to follow the arrows; cards about a town you haven't walked to yet ask you to walk there instead of offering Take me there; `sell` drops "so plan your walk" (Andrew).
- **22 Dec (v0.53.0, Q-82):** ✅ new forced first-bag tour (straw, spawn, prep, plant) replaces the long `d2_straw` tip; `d2_jobs` moved to when you're short for your first bag, and the Job board page left Marge's tour (Andrew).
- **22 Dec (v0.53.0):** ✅ misting and fanning is only taught once a bag pins, and only in the cabin (Andrew). `two_kits` no longer mentions it (that card shows while both bags are sealed), `daily` waits for an open bag, and new `pins_out` sends you back to the cabin if a bag pins while you're out.
- **1 Jan 2027 (v0.81.0):** the mine gets a mister. `mine_open` now says a mister and fan, once bought, tend the bottles. No new card.
- **24 Dec (v0.60.0, Q-85):** the feedback beetle in the top bar, and Send feedback in the Menu. No new card: it isn't something the player needs to succeed. The form explains itself.
- **25 Dec (no marks, Andrew):** the squirrel scratch marks are gone. `grove_first` now says nothing shows on top, and to tap Rake here anywhere among the trees.
- **25 Dec (v0.65.0, Q-84):** Saltmere comes back to life: `harbour_plan`, `harbour_lights`, `pink_night`, and `harbour_ferry` (2k).
- **26 Dec (one new island mushroom at a time, v0.68.0, Q-84):** no new cards. `lab_grown` now sends you back to the island. New island notes "Pink oyster, ready to go" (time to row home) and "Back with pink oysters". New test start "Back to the island".
- **26 Dec (install automation, Cinder Ridge rake, Andrew):** gear from a shop's Gear tab arrives boxed (not the rake). Walking into where it belongs shows a "New gear to install" panel with one Install button; the `shed` card says so and now closes on install. The truffle rake is sold only at the trading post (`grove_first`, the trading post welcome, and the no-rake message say so).
- **26 Dec (install reminder, Andrew):** leaving a shop after buying gear opens "Install your new gear?": one row per building with a Go there button (travel time shown; it goes straight inside, where the Install button waits), and Close. It shows every time, not once (an exception to the no-repeat rule, at Andrew's request).
- **30 Dec (v0.75.0, Q-88, Q-89):** new card `street_lamps`; new section 2n for the ledger. The market and store hours in cards follow the lamps. Test starts: The ledger opening, and Evening in Port Bellows.
- **1 Jan (Tess's order and Saltmere's comeback, v0.80.0, Q-84):** no new cards. `harbour_lights` and `harbour_ferry` now say how much more Saltmere pays and buys (`{salt_pays}` and `{salt_buys}` replace `{ferry_more}`). New test start "Pinks for Tess".
- **1 Jan (fan and humidifier settings, v0.83.0, Q-92):** no new cards. The message after installing gear says to tap it to change its setting, and `mine_open` says so for the mine. Enoki's and nameko's kit notes say which setting they like. New test start "Fan and mister settings".
- **1 Jan (island trips one and two, v0.84.0, Q-84):** new card `island_more`. `lab_grown` no longer sends you straight back to the island, and `harbour_lights` says to try the evening market. New island notes "Past the edge of the map", "The high meadow is dry", and "The high meadow is awake"; "Back with pink oysters" is gone. New Goals button "Back to the island". Test starts: new "One knot to go", "The first evening market", and "Top of the meadow"; "Back to the island" is now "The high meadow".
