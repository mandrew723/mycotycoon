# Saltmere comes back to life ✅ plan (Andrew, 25 Dec 2026), 🟡 numbers and words

**Status: built in game v0.65.0, on the island pull request. Waiting for Andrew's play.**

✅ Andrew (24 Dec): the island's mushrooms change the mainland's economy by bringing the towns the player already knows back to life, with no new levels. Saltmere is the first, as the test. ✅ (25 Dec, "build this out, I like it"): the plan below. The pink oyster is Saltmere's mushroom.

## The plan ✅
Tess's first pink plate gets people talking. She pins a harbour plan to a board by the café. Three jobs, in order. Each costs money and pink oysters picked that same day, and each changes the town.

| Job | Cost 🟡 | What you see | What changes 🟡 |
|---|---|---|---|
| Harbour lights | $3,000, 500 g of pinks | Seven lamps that glow after dark, two moored boats, townsfolk out until 9 PM | The market closes at 9 PM, not 5 PM. From 5 PM, that day's pinks sell for 25% more. Saltmere pays 10% more and buys 50% more of everything, for good |
| Tess's terrace | $6,000, 1 kg of pinks | Tables outside the café, two visitors around town | Pink Night, every Saturday. Another 10% and 50% |
| The old lighthouse | $12,000, 2 kg of pinks, after 3 Pink Nights | The dark lighthouse is lit and turns at night, a ferry, up to four visitors | Pink Night has six tables, not five. Another 10% and 50%, so 30% and 150% in all |
| Harbour festival, again and again | $8,000, then $4,000 more each time, 1.5 kg of pinks. One Pink Night between festivals | Flags and evening fireworks, more at each of the first festivals | For 3 days the market takes even more on top, and pays 25% more |

✅ Andrew (1 Jan 2027, "proceed with both"): every finished job makes Saltmere pay more and buy more of everything you grow, for good, because a player felt pinks weren't worth it and the jobs gave little back. 🟡 10% and 50% a job.

Pinks can be brought bit by bit. A job with everything it needs is finished the next morning.

## Pink Night ✅ idea, 🟡 rules
- Saturdays, 5 PM to 9 PM. Five guests book at least a few days ahead. Their wishes are on the terrace and on the Orders page, so the week can be spent growing for them.
- A wish never names a mushroom ("I gave up bacon last month. Cheer me up, and cheer up my plate too."). Each mushroom has two tastes, shown when you choose. Both right: loved, $150. One right: liked, $60. None: $15. Every table loved: $350 more.
- 200 g a table, grade B or better, one table per kind. Pinks must be picked that day. At least one guest always wants pinks.
- Always fair: each guest's favourite is a different mushroom the player has already grown. At most one wants a wild one, and only a kind the player has found before that isn't rare.
- Missing a night costs nothing. New guests book.

## The money check 🟡
Simulated: a careful player serving only grown mushrooms earns about $700 a night, up to $1,100 when every table loves it, and a random one about $200. Selling every full-price gram at Saltmere for three days makes about $4,700 on normal days and $8,900 in a festival, so a festival gives back about half its first price and less each time. That is on purpose: it is what late-game money is for.

## Where it lives
Words and numbers `src/data/harbour.json`, rules `src/game/harbour.ts`, screens `src/scenes/harbourUI.ts`, places in `src/data/map.json` (`show`), visitors at the end of `src/data/townsfolk.json`. The save has `s.harbour`. Test starts: Saltmere wakes up, Pink Night, The ferry is back. Badges: Lamplighter, Full house, Keeper of the light, and Festival maker.

## Art
Stand-ins are in the game. Requests #121 to #124 in the art brief.

## After Andrew's play
- Is Pink Night a treat or a chore? Are the wishes too easy or too hard?
- Do the prices feel like something to work toward?
- If the pattern works, king oyster does the same for Cinder Ridge.
