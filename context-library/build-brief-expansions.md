# Build brief · Step 5: more expansions for every grow room and the cannery, tied to town levels

Written 19 Dec 2026 by the design lead (Opus thread "Add depth and build Hollis Bend") for a Sonnet build thread. **Build after PR #46 (goals, contracts, hen of the woods, town levels) is merged**, because this uses its town levels (`towns.json` `townLevels`: thresholds $500 / $1,500 / $4,000 / $10,000, +25% market demand per level).

Repo `mandrew723/mycotycoon`, branch from latest `main`. Follow CLAUDE.md: numbers in data files, build + play on desktop and phone sideways, PR with plain summary and preview link. Next minor version.

## Andrew's ask ✅ (19 Dec)
"If the towns grow with more sales in the markets, we need a few extra expansions for every grow room. And the cannery needs a few more expansions as well." Levels for the older buildings were already step 5 of the approved plan (Q-33: endless upgrade levels per building; demand is the real limit).

## The one rule that ties it together
**A building's next expansion needs its town to have grown.** Each new expansion has a `townLevel` requirement: the town the building is in (cabin, tent, shed, cannery → Port Bellows; loft → Saltmere; log yard → Fernhollow; barn → Hollis Bend) must be at least that level. So when a town grows and its market wants 25% more, you can add about one more rack there to supply it. Capacity and demand grow together, and every town is worth selling in.
- In the shop list, a locked expansion shows "🔒 Needs Saltmere town level 3 (you're level 2)". Use the same locked look as `requires`.
- Add `townLevel` as a new optional field on shop items in `economy.json`, explained in its `_readme`. Items already owned stay owned (old saves fine).

## New grow room expansions (all 🟡; 8 spots per rack unless noted)
| Building | New item | Adds | Price | Needs town level |
|---|---|---|---|---|
| Cabin shelf | Kitchen shelf | +4 spots (shelf) | $120 | Port Bellows 2 |
| Grow tent | Second grow tent | new room `tent2`, 8 | $300 | Port Bellows 2 |
| Old shed | Lean-to rack | `shed3`, 8 | $600 | Port Bellows 2 |
| Old shed | Shed loft rack | `shed4`, 8 | $1,000 | Port Bellows 3 |
| Old shed | Back room | `shed5`, 8 | $1,600 | Port Bellows 4 |
| Net loft | Loft rack 3 | `loft3`, 8 | $700 | Saltmere 2 |
| Net loft | Loft rack 4 | `loft4`, 8 | $1,100 | Saltmere 3 |
| Net loft | Boathouse rack | `loft5`, 8 | $1,700 | Saltmere 4 |
| Log yard | Log rack 3 | `logyard3`, 8 | $700 | Fernhollow 2 |
| Log yard | Log rack 4 | `logyard4`, 8 | $1,100 | Fernhollow 3 |
| Log yard | Creekside rack | `logyard5`, 8 | $1,700 | Fernhollow 4 |
| Barn | Barn level 6: the silo room | `barn6`, 8 | $3,500 | Hollis Bend 3 |
| Barn | Barn level 7: the hay barn | `barn7`, 8 | $5,000 | Hollis Bend 4 |

- New rooms copy their building's settings in `rooms.json` (town, dryFactor, spread, cleanMinutes, place). Each requires the previous rack (`requires`).
- **Gear must cover new racks:** every humidifier, fan, climate system, filter or scrubber that says it covers "every rack" of a building must list the new rooms too (check `rooms` arrays in economy.json). Species `rooms` lists (chestnut: loft; shiitake/pioppino: log yard; cremini: barn) must include the new racks. Hired staff `places` in `staff.json` too.
- Building screens show the level: "The old shed · level 3 of 5", like the barn.
- **Place buttons:** home can now have up to 8 spaces (cabin, tent, tent 2, shed 1 to 5). Make sure the place buttons on the grow screen still fit and are tappable on a phone held sideways (two rows, or a scrolling strip). Check this carefully.
- Bought at the building on the map (they are building work, `soldAt` the building), except the cabin's kitchen shelf and the second tent, which are store items like the first tent and shelf rack.

## Cannery expansions (Port Bellows) 🟡
Today: drying rack 1, drying rack 2, one tea table, dehumidifier; the apothecary buys a weekly maximum of each product.
| New item | Does | Price | Needs |
|---|---|---|---|
| Third drying rack | station `dry3` | $300 | Port Bellows 2 |
| Second tea table | station `tea2` | $350 | Port Bellows 2 |
| Fourth drying rack | station `dry4` | $500 | Port Bellows 3 |
| Drying oven | every drying batch is ready **1 day sooner** (min 1) | $700 | Port Bellows 3 |
| Third tea table | station `tea3` | $600 | Port Bellows 4 |
- Bought at the cannery on the map (`soldAt: cannery`), each needs the one before it in its line.
- **Tie to town growth:** the apothecary's `weeklyMax` for every product grows **25% per Port Bellows town level** (same as markets), so more stations have somewhere to sell. Show "Ida takes up to N this week" as now.
- Tinctures stay a later big step (Q-49), not in this build.

## Pacing and fairness
- Each town's level 2 should arrive naturally from normal selling there (it's $1,500 earned in that town), so the first new expansion in each building comes a few game days after you'd want it, not much later.
- Expansion prices climb so the last ones (barn 7 at $5,000, shed/loft/log yard 5 around $1,600 to $1,700) are long goals for a player who has maxed today's game.
- More racks also mean bigger mold outbreaks (the room spread rules already do this). Risk matches reward.

## Library updates when built
`04-systems.md` (building levels and the town-level rule; cannery expansions), `04d-processing-and-staff.md` (new stations, oven, apothecary growth), `07-open-questions.md` (Q-33 note: built for all buildings), `README.md` changelog, `02-player-journey.md` if needed. Shared folder copy; Andrew's Mac copy needs syncing by a thread that can reach it.

## Art requests (optional; next free numbers in the ChatGPT brief)
None required: new racks reuse each building's rack background. Optional later: a second-tent picture and drying oven picture for the cannery screen.
