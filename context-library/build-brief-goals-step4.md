# Build brief · Step 4: goals for the whole game, grocer contracts, hen of the woods, town levels

Written 19 Dec 2026 by the design lead (Opus thread "Add depth and build Hollis Bend") for a Sonnet build thread. Repo `mandrew723/mycotycoon`, branch from latest `main` (after PR #44). Follow CLAUDE.md: words and numbers in data files, build + play on desktop and phone sideways, PR with plain summary and preview link. Next minor version.

## Why (Andrew, 18 to 19 Dec)
Andrew maxed the barn and everything else and asked what's left to work toward. He asked for **long goals from early in the game too, not just late**: "streaks and sales goals and foraging goals that can award the player as they play." Step 4 of the approved plan (grocer contracts, hen of the woods, town levels) now also carries a **goals ledger** that starts on day 1.

Andrew's answers on reward style are pending (Q-60). Build with the 🟡 recommendations below; they are all data, easy to change.

## Build in this order (one PR is fine, or two: A+B, then C+D)

### A. The goals ledger (start of game to forever)
A new **Goals** page in the notebook (next to the journal/log; a "Goals" button or tab), and a small toast + chime when a goal is reached. Rewards are collected with one tap on the page ("Collect"), so it feels like opening a present.

- Goals come in **tracks**. Each track has tiers that keep going forever: the first few are written out in data, then each next tier doubles the target and grows the reward (so there is always a next goal, Q-09 "no ending").
- Tiers show as ribbons: bronze, silver, gold, then "gold ×2", "gold ×3"…
- The page shows each track's next target with a progress bar ("Harvest 25 kg: 18.4 of 25 kg").
- Counters are stored in a new optional `s.stats` (old saves start at zero, except where the save already knows: `totalEarned`, `found`).

Tracks and first tiers (🟡 all numbers):
| Track | Counts | Tiers (then doubling) | Rewards (🟡 recommended mix) |
|---|---|---|---|
| Grower | grams harvested (grown, not wild) | 1 kg, 5 kg, 25 kg, 100 kg, 250 kg | $20, a free pearl kit, $150, $400, $1,000 |
| Top quality | grade A harvests | 5, 25, 100, 300 | 2 spawn bags, $75, $250, $750 |
| Seller | money earned (`totalEarned`) | $100, $1,000, $5,000, $20,000, $50,000 | $10, $50, $250, $1,000, $2,500 |
| Market regular | **best** run of days in a row with a sale at any market or the grocer | 3, 7, 14, 30 days | 3 straw, $60, $200, $600 |
| Forager | wild mushrooms picked | 10, 50, 150, 400 | $15, $60, $200, $500 |
| Field guide | different wild species confirmed | 3, 5, 8, all | $25, $75, $200, a "Master forager" ribbon + $500 |
| Good neighbour | orders filled (Marge, Tess, grocer contracts) | 3, 10, 25, 60 | $40, $120, $300, $800 |
| Clean grower | **best** run of days with no mold anywhere (only counts days you have something growing) | 7, 14, 30, 60 | $40, $120, $300, $800 |

- **Streaks are gentle:** goals use your **best** run, so breaking a streak never takes away a ribbon; the page shows "current run 4, best 9". (Cozy, fair, still a reason to come back daily.)
- Rewards: mostly money, some free supplies (kits, spawn, straw) that fit where you are. Free items go straight into stock. **No goal unlocks anything** that money or a find doesn't already unlock (Q-14: money unlocks gear and spaces), so goals are a bonus, never a wall.
- First-game tips (`guide.json`): add one tip the first time a goal is reached: "Goals are in your notebook. Tap Collect for the reward."

### B. Grocer weekly contracts with streaks (Hollis Bend)
- After certification, every **Monday** Gus offers a contract at the grocer: N crates of one mushroom you can grow (cremini once you own the barn, otherwise any grown species you have the guide for), due **Saturday**.
- Pays the contract price: crates × crate value at **100%** (not the grocer's usual 70%), plus a **streak bonus**: +10% for each contract in a row delivered on time, up to +50%.
- Each contract in the streak asks for a bit more (start 2 crates, +1 per streak step, cap 8).
- **Missing one never costs money**: the streak goes back to zero and the next Monday brings a fresh, smaller contract.
- Deliver at the grocer (a "Deliver contract" button like Marge's order). Contracts count for the Good neighbour goal. The morning news on Monday mentions a new contract if you're certified.
- Data: a `contract` block in `towns.json` `hollisbend`.

### C. Hen of the woods on the old oak (Hollis Bend) ✅ every 28 days (Andrew, 18 Dec)
- The `hollis-oak` map object becomes a forage spot: **every 28 days** (first appearance the first time a day number divisible by 28 comes after you've visited Hollis Bend) a hen of the woods clump appears at the oak's roots and **stays 3 days**.
- New wild find `hen_of_the_woods` (real name maitake), rarity "rare", big clump 600 to 1,200 g, **$22 per 100 g**, Wren confirms it like other finds (finder bonus too), own catalog card `mush-hen-of-the-woods`.
- Hooks: a townsfolk hint kind `oak` ("June says the old oak's got that frilly mushroom at its roots again") when it's up; the oak's note says roughly when it's next due once you've found it ("Wren says it comes back about every four weeks"). Counts for Forager and Field guide goals.

### D. Towns that grow (Q-55, town levels)
- Each market town (Port Bellows, Saltmere, Fernhollow, Hollis Bend) has a **town level 1 to 5**, filled by the money you earn selling there plus orders delivered there.
- Thresholds 🟡: $500, $1,500, $4,000, $10,000 for levels 2 to 5.
- Each level up: that market's full-price limits (`max` and `perDay` in demand) grow by **25%**; the grocer pays **+2%** per level (70% → 78% at level 5). A short news line: "More folks are moving to Saltmere. The harbour market wants more mushrooms now."
- Show it on the market screen title: "Saltmere harbour market · town level 2" with a small bar.
- Counts toward nothing else; it is its own endless-ish hook (Q-55 open bits answered here as 🟡: helping = selling and orders; shows as a level and news line, no new houses on the map yet).

## Fairness checklist
- Early goals land in the first 10 minutes (1 kg harvested, $100 earned, 3-day market run, 10 wild picks) so new players feel it right away.
- Rewards stay small next to income at each stage (about one to three good days' earnings), so they feel nice without breaking the economy.
- No timers that punish being away: contracts miss gently, streaks use best runs.

## Library updates when built
`04-systems.md` (new section "Goals and streaks", grocer contracts, town levels, hen of the woods), `03a-real-species.md` / `species-roster.csv` for hen of the woods if needed, `07-open-questions.md` (Q-55 built, Q-60 answers), `README.md` changelog, `02-player-journey.md` Hollis Bend step 4 note. Andrew's Mac copy will need syncing by a thread that can reach it.

## Art requests for the ChatGPT brief (next free numbers)
- `mush-hen-of-the-woods.png` 48x48 catalog card (frilly grey-brown clump).
- `ui-ribbons.png`: 4 frames of 16x16 (bronze, silver, gold, gold star) for the Goals page.
- Optional: a hen of the woods map sprite 24x24 at the oak's roots.
