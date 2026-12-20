# Build brief: locked roads to the next town (Q-66) ✅ idea, 🟡 details

For a Sonnet build thread. Written 20 Dec 2026 by the Opus design thread. ✅ Andrew (20 Dec): lock the road itself to each next town; "those recommendations are great" (the three keys below). Build it **after the milestones PR** (`build-brief-milestones.md`), on its own new PR, because each road opening gets a milestone card.

## Why (research summary, 20 Dec)
Stardew's broken bus and bridges, Animal Crossing's rivers and cliffs, and Pokémon's roadblocks work because the lock is **visible**, has a **story reason**, and opens with something the player is **already doing**. Players dislike hidden locks, plain time locks, and keys that teach nothing. So: every lock shows what opens it, and every key is a skill that chapter teaches.

## The three roads
| Road | Blocker on the map (just past the existing sign) | Opens when | Story |
|---|---|---|---|
| Coast road to Saltmere (`sign-coast`, 46,31) | A washed-out footbridge with a rope and a "Bridge out" board | **Port Bellows reaches town level 2** (`townLevels`, today $500 sold/delivered there) | The town rebuilds the bridge with its market money: "Port Bellows is growing, and the town has fixed the coast road bridge!" |
| River road to Fernhollow (`sign-river`, 41,21) | A toll gate across the road | **Wren's letter** (5 wild species confirmed; `towns.ts` `maybeGiveLetter`) | The gatekeeper lets foragers with a letter through. The letter is still what Otis reads at the co-op. |
| Valley road to Hollis Bend (`sign-valley`, 45,7) | A farm gate, closed | **Fernhollow co-op membership** bought | Otis: "The grain cart goes down to Hollis Bend every morning. Members ride along." |

- Put the blocker on a road tile so the player can't walk past (as walls/water do). Tapping the blocker or reading the sign shows what opens it, in plain words with progress: "The bridge is out. Port Bellows will fix it once the town reaches level 2 (now level 1, $320 of $500)."
- The existing sign panels (`roadsign`, `riversign`, `valleysign` in `MapScene`) gain a top line: "Road closed: ..." or "Road open".
- Places past the lock stay off-limits too: the headland (coast road), the mossy woods (river road). They become part of the reward.
- **Signpost map:** a locked town's stop shows a small lock and "Road closed". Fast travel needs the road open (and the first walk, as now).
- **Townsfolk** "next big step" hints should talk about the bridge, the toll gate or the grain cart (words in `townsfolk.json`).
- **Old saves:** a town already in `s.visited` keeps its road open, whatever the key. Saves without it lock as normal.
- When a road opens: morning news line (or at once, if it happens during the day), and a milestone card that points at the road's sign (`milestones.md`: R1, R2, R3).
- Words, keys and amounts in a data file (`towns.json` → `roads`), e.g. `{ "coast": { "sign": "sign-coast", "block": [x, y], "needs": { "townLevel": ["port_bellows", 2] } } }`, `needs` also `{ "letter": true }` and `{ "member": "fernhollow" }`, so the keys can be swapped without coding.
- Art: draw stand-ins in code or reuse tiles; add art request(s) to `art-direction/chatgpt-art-brief.md` for `map-bridge-out`, `map-tollgate`, `map-farmgate` (16 px map scale, closed + open frames).

## Not in this build
Cinder Ridge's road (town not built). Paying to skip a lock: ✅ no paid shortcuts for now (Andrew, 20 Dec).

## Check before opening the PR
`npm run build`; new game: coast road blocked, sell until Port Bellows level 2, road opens with a card; letter opens the toll gate; membership opens the farm gate; an old save that has been to Saltmere walks straight through; desktop and phone-sideways screenshots in the PR. Update `04-systems.md` (4.5b), `milestones.md`, README changelog, and mark Q-66 built.
