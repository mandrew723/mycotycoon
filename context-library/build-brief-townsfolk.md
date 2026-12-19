# Build brief · Wandering townsfolk with hint lines (Q-57)

Written 18 Dec 2026 by the design lead (Opus thread "Add depth and build Hollis Bend") for a Sonnet build thread. Build this **after Hollis Bend step 1 (PR #34) is merged, and before the barn** (Andrew, 18 Dec).

Repo `mandrew723/mycotycoon`, branch from latest `main`. Follow CLAUDE.md: words and numbers in data files, build + play on desktop and phone sideways, PR with a plain summary and preview link. Next minor version after #34 (v0.30.0 if #34 is v0.29.0).

## Andrew's ask ✅ (18 Dec)
"Townsfolk should randomly mill around, not frequently, but you might always see 1 or 2 at a time, and you can talk to them. One or two lines from the townsfolk, and they should give the player tips... really story-based lines that, if the player reads them, give an idea of what to prepare for. Like the townsfolk in Breath of the Wild: they say things that relate to the game but are not obvious tips."

## Design rules
- **One or two people out in each town** during the day (8 AM to 7 PM), none at night. Who is out changes a few times a day (every 3 game hours), so a return visit can meet someone new.
- They **stroll slowly** inside their town on walkable tiles, pausing often (a step every 1 to 3 seconds, about half the time standing still). They never stand on a door tile or a signpost tile, and they **don't block** you (you can walk through them), so nobody gets stuck.
- **Talking:** stand next to someone (or tap them) and the action button reads "Talk to Junie", same as buildings ("prompt"). Space/Enter or tap shows one or two lines with their name, using the existing `say()` toast or a small speech panel. Talking takes **no game time**. They turn to face you.
- **The hint rule:** the first time you talk to someone each day they give a **hint line** about what's coming, said in their own words. After that, the same day, they give a **story line** (world flavour). No numbers, no game words ("humidity", "spawn", "grade"), never "you should". Weekday names and mushroom names are fine.
- Hints read **live game state** (forecast, today's demand spike, orders, mold, next gate), so they're useful, not random. If no hint fits, they give a story line.
- Fair: hints are a bonus, never the only way to learn something; the forecast, notebook and signs still say it plainly.

## Hint kinds (pick the highest that fits, with a bit of randomness so people don't all say the same thing)
| Kind | When it fits | Example line (write 2 to 4 per kind) |
|---|---|---|
| rainSoon | rain in the forecast in the next 1 to 3 days | Old Fenwick: "My knee's been aching since breakfast. Rain by Thursday, mark my words." |
| afterRain | it rained today or yesterday | "Everything smells like wet earth. My grandma would've been out in those woods with a basket by now." (Fernhollow: the mossy woods; Saltmere: the headland) |
| hotDry | a hot or windy day in the next 2 days | "Radio says it'll be a scorcher Saturday. Even the cows will want a fan." |
| foggy | fog tomorrow | "Fog's coming in thick tonight. Good night to stay in and keep things damp." |
| surge | today's demand spike is in another town | "My cousin in Saltmere says the café can't get enough blue oysters today." |
| orderDue | Marge's or Tess's order is due within 2 days | "Marge was fretting at the bakery. Something about her order for Friday." |
| mold | any of your grow spots has mold now | "My aunt lost a whole loaf shelf to mold once. She always said: cut it out the day you see it." |
| inspection | the Hollis inspection is booked | "Inspector Maple's car was headed your way. She checks every corner, that one." |
| nextGate | you haven't passed the next gate yet: Saltmere (Tess's trial), Fernhollow (Wren's letter: needs more wild finds), Hollis Bend (certificate) | "Tess up in Saltmere is always hunting for good local mushrooms." / "Wren says a real forager knows five wild ones by heart." / "The grocer in Hollis Bend only buys from certified growers. My brother passed his inspection on the second try." |
| idle (story) | always | town life, history, the uncle who left you the cabin, the Pruitts, the mill |

Each line is a template in the data file, with `{weekday}`, `{mushroom}`, `{town}` where needed. Put the hint kinds' rules (how many days ahead, which towns) in the data file too.

## The people (names 🟡, Andrew can rename them; don't reuse Marge, Wren, Tess, Otis, Dell, Gus, Maple, Ida, Pip, Old Hal, Rosa, Moss)
- **Port Bellows:** Old Fenwick (retired fisherman, weather by his knee), Junie (a kid who asks questions), Mrs. Abernathy (the baker, hears all the gossip).
- **Saltmere:** Cal (harbour master's son), Nell and Ray (a retired couple on holiday).
- **Fernhollow:** Sky (a hiker), Bram (the miller's apprentice).
- **Hollis Bend:** June Pruitt (Dell's mum), Ty (a farmhand), plus Dell on days the hay cart isn't in Port Bellows' market hours (optional).
Each person: id, name, town (area id), a sprite tint or frame, a few own story lines, and which hint kinds they like to give (Fenwick: weather; Abernathy: orders, surges, gossip; Junie: next gate, mold; June Pruitt: inspection, hot days).

## Data and code (suggested)
- New `src/data/townsfolk.json`: `_readme` in plain words, `hours` (out from/until), `perTown` (1 to 2), `shuffleHours` (3), `stepSeconds` [1, 3], `people` (above), `hints` (kind → rule + lines), `story` (shared town lines by town).
- New `src/game/townsfolk.ts`: who is out (seeded by day and 3-hour block, so it's the same if you leave and come back within the block), `talk(s, personId)` returns the lines and records `s.talked = { day, ids[] }` (optional field, old saves load fine), and the hint picker reading weather, `s.surge`, orders, grows' `contamination`, `s.towns`.
- `MapScene`: spawn sprites for the people out in the **area you're in** (and its neighbours if visible), simple random-walk tweening on walkable tiles, prompt and tap to talk. Keep it light on phones: at most 2 per town, update their steps on a timer, not every frame.
- Stand-in look: reuse the `map-player` spritesheet frames with a Phaser tint per person until art arrives.

## Not in this build
Townsfolk inside buildings, gifts or friendship levels, quests from townsfolk, night walkers, portraits. (Possible later hooks: town levels, Q-55.)

## Library updates when built
`04-systems.md` (new short section "Townsfolk"), `07-open-questions.md` Q-57 (mark built, list what's still 🟡: names, how often hints vs story), `README.md` changelog, on both copies (shared folder and Andrew's Mac `/Users/andrewfox/MycoTycoon/context-library/`).

## Art request for the ChatGPT brief (next free number after #50)
`map-folk.png`: 10 townsfolk, each 12 frames of 24x32 (same frame order as `map-player`: down, left, right, up, 3 each), one row per person in the order listed above, cozy Pacific Northwest small-town clothes (fisherman's slicker, baker's apron, hiker's pack, farm overalls), neutral faces.
