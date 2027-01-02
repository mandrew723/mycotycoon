# Build brief · Hush Island, trip two: the high meadow (Q-84)

Built in v0.84.0 (1 Jan 2027). The readable plan is at https://claude.ai/artifact/XWqKcrrKJNGHqQe8YBjLhF

## Decided ✅ (Andrew, 1 Jan 2027)
- **Two trips.** Trip one wakes all three shore knots, then gives the pink oyster. Trip two opens a new area with its own three knots and the king oyster. The same knots are never put back to sleep.
- **Every round on the island waits for a goalpost on the mainland.**
- **Every island mushroom gets its own trip.** Six trips, built one at a time: "It presents a pathway to a lengthy end game which is satisfying."
- **The dry meadow with springs**, the order of the six trips, and all five goalposts below.
- **What lives under the island stays a mystery** until trip six. One clue a trip.

## The six trips
| Trip | Area | Mushroom | Goalpost at home before the next trip | Clue |
|---|---|---|---|---|
| 1 | The shore | Pink oyster | Grade A pink, Saltmere's harbour lit, pinks sold at its first evening market | The knots breathe. Something turns over in its sleep |
| 2 | The high meadow | King oyster | Bea's lodge guests | All the knots breathe together. It's one thing |
| 3 | The fallen wood | Beech | Gus's truck | The glowing lines at home lead here, under the sea |
| 4 | The misty ravine | Reishi | The clinic | In the plan |
| 5 | The dark hollow | Orange cordyceps | The mill and a feast | In the plan |
| 6 | The heart | None to farm | | The truth |

Only trips 1 and 2 are built. Don't build trip 3 before the king oyster's part on the mainland is decided.

## The goalpost before trip two, as built
Three steps, shown as a checklist at the boat, on the Goals page ("Back to the island"), and on the island under Knots: pick a grade A pink oyster on your farm, light Saltmere's harbour, and sell pinks at its evening market on the day they're picked. Never only money. You can row over before they're done, but nothing new opens. The card `island_more` says when it's time.

## Trip two, as built 🟡
Numbers, words, and the map are in `src/data/island.json` (the meadow is its top 20 rows, and the gully the next 3).
- **The shore stays green.** The Hush starts small again and can only take new ground.
- **The gully.** Soaked logs fill it from side to side. Only pink oysters eat them, so the mushroom from trip one opens trip two.
- **The dry meadow.** Threads spread only on damp ground, which is drawn darker. Rain makes everything damp. On dry nights, carry water to a patch (2 effort), or open a blocked spring (4 effort, needs green ground beside it). A spring keeps the ground within 4 squares damp for good. Wine caps eat the dry grass.
- **Three knots:** hill, hollow, and top, 5 green squares each, in any order. The player writes these journal pages, because the uncle never got this far.
- **The king oyster** shows itself when all three are awake. It settles on eaten dry grass or cracked hard ground, 3 days of care, and then goes home. The lab says its project is coming.
- **Badge:** Gold 20 nights, Silver 30, Bronze.
- **Old saves** keep every mushroom and every green square. A game with all three shore knots awake goes to the goalpost next, even if it already has a king oyster.
- **Art:** `island-meadow.png` is a stand-in.

**Checked by simulation (v0.84.0):** a strong computer player takes 14 to 20 nights, a medium one 20 to 26, and a careless one 25 to 42. Nobody got stuck.

## To judge while playing
Is the gully a good moment? Is it clear why a dry patch didn't grow? Are the springs worth their effort? Does each trip feel long enough, but not too long?
