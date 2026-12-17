# 07 · Open Questions

Answer any of these in any order, even with a one-word reply. When one is answered, Claude updates the matching file and removes it here.

## Big picture (answer these first)
- **Q-01 · Realism.** How true to real mushroom growing should it be? Close to real (players could actually try it at home), or loosely inspired and simplified for fun?
- **Q-02 · Audience (partly answered).** First players are Andrew's friends. Still open: if it's ever released, who is it for, and any age to avoid?
- **Q-08 · The money moment.** What pushes the hobby to start earning? Rising costs, a friend asking to buy, a story event, the player's choice?

## Player journey and story
- **Q-06 · First choice.** At the start, how many mushrooms can the player choose from, and does the choice matter later?

## Content
- **Q-16 · Foraging safety (partly answered).** The ID approach is decided (expert first, then the field guide puzzle). Still open: should the game show a real-world safety reminder, such as "never eat wild mushrooms without an expert"?


## Systems
- **Q-15 · Currencies.** Money only, or money plus reputation/stars?
- **Q-30 · Seasons.** Should the weather follow seasons (wet winters, dry summers)? (Built for now: no seasons. Forecast accuracy is decided: further-out days are more likely to be wrong.)

## Style

- **Q-21 · Event tone.** Oregon Trail events can be harsh (losing a whole batch). How punishing can random events be while still feeling cozy? *(Game v0.4 has a first version of contamination to react to: always a one-day warning, and only one kit at risk. See `04-systems.md` 4.2.)*
- **Q-25 · Temperature (partly answered).** Temperature now comes from the daily weather and speeds up drying on hot days. Still open: should it become its own meter to manage (for example heat waves in summer), or stay in the background until bigger grow spaces?

- **Q-32 · Player character.** One fixed character (gender-neutral forager), or let players pick a look at the start?
- **Q-34 · Missed orders.** Right now missing Marge's order costs nothing. Should it cost something small later (like reputation, see Q-15), or stay penalty-free because the game is cozy?
- **Q-38 · Market limits feel.** Each market now pays full price for only so much of each mushroom a day, then half price. After playing: does it feel like a fair push to expand, or like a punishment? Are the amounts too tight or too loose?
- **Q-40 · Tending the loft from afar.** The loft's racks can be tended from the grow screen wherever you are, like the shed. Should caring for (or picking) loft bags need you to be in Saltmere, to make travel matter more?
- **Q-39 · Saltmere's gate.** Is a trial order for Tess plus a $250 permit the right size of hurdle for the first new market?
- **Q-41 · Wild mushrooms for orders (AI playtest, 16 Dec).** Right now wild-picked mushrooms count toward Marge's orders, which lets a lucky forager fill a $96 lion's mane order before growing any. Should orders take only mushrooms you grew, or is a lucky wild find a fair shortcut? Also to check after playing: the 16 Dec rebalance (pricier grown mushrooms, 3 forage spots a day, kits that hold steady overnight, a smaller first order) is a 🟡 GUESS.
- **Q-42 · Shaggy mane melting (17 Dec).** Shaggy manes sell at full price for 4 game hours, then lose value and melt at 8 hours (or overnight). After playing: is that a fun rush or too harsh? Is $8 per 100 g worth the walk to the headland?
- **Q-43 · Market surges (your idea, 17 Dec, for later).** When some markets want one mushroom more than usual: how big a boost (say 1.5x to 2x price and a bigger full-price amount?), how long it lasts (a day, a few days?), and how you hear about it (a notice board, a customer, the forecast-style screen)? Only once more towns exist.
- **Q-44 · Chestnut price (17 Dec).** Pearl oyster now sells at $11, blue $12, lion's mane $20, but chestnut at $14 with a $14 kit and a $500 loft. Should chestnut pay more (say $18 to $20) so the loft feels worth it?
- **Q-36 · Lion's mane misting.** Lion's mane bruises when you mist it by hand, so it needs the humidifier first. Fun twist, or annoying?

## Answered (1 Dec 2026)
- Q-12: Real **and** fantastical, funny-named mushrooms, with rarity tiers.
- Q-17: Flat UI for the prototype, pixel art for the final game.
- Q-03: Pokémon Game Boy games and Stardew Valley for the pixel look. Likes farming-sim economy, not farming-sim feel.
- Q-04: PC first, mobile alongside (both at once if possible).
- Q-07: Foraging continues all game; the player walks a world with fast travel.
- Fantastical share: a small share of the roster is fantastical (10 active, 18 benched).
- Magic and medicinal: no magic mushrooms for now. Medicinal benefits are OK, handled lightly (see `03c-medicinal-lore.md`).
- Q-19: Mushroom names mix parody and original, leaning original.
- Q-11: First playable has pearl oyster, blue oyster, lion's mane, chanterelle (forage-only) and Doorbell Doug (silly, must be found first).
- Q-18: Not everything can be farmed. Chanterelle, porcini, matsutake, black trumpet and white truffle stay forage-only; morel and black truffle are huge late-game projects.
- Q-20: Fantastical species sit next to their real parents in the journal.
- Q-22: White truffle is the only real Legendary.
- Q-23: Yes to curiosities (inedible/toxic, sold to museums and collectors, never eaten).
- Q-16 (part): Finds start Unconfirmed; an expert confirms them early on; the field guide book later unlocks self-ID as a puzzle.
- Q-10: Yes to a storyline that sets tone without being critical.
- Q-24: Burnt-out worker inherits a cabin on land near the quaint town of Port Bellows.
- Q-05: A clock ticks during the day; sleeping ends the day (changed after playtesting).
- Goals: learning project for friends to play; selling it is a long-term dream. 5 to 8 hours a week. Andrew directs, Claude builds. Start free. Mushrooms only grown in the game.
- Q-26: 32-pixel detail is right for close-ups; faces go on fantastical mushrooms only.
- Q-13: Daily care taps (Mist and Fan each day). Dials or mini-games could come later as upgrades.
- Q-27: The farmers' market is open every day.
- Q-28: Harvests stay fresh forever (no spoilage).
- Q-29: First prices OK, then rebalanced the same day so mushrooms beat odd jobs: $8 per 100 g pearl oyster, $10 kit, $20 tent, $35 second spot, one odd job a day for $3 to $5.
- Weather: minor but real effect on drying and fresh air; further-out forecast days are more likely to be wrong, revised nightly.
- Q-14: Money unlocks things (gear and spaces). A few things still need experience first, like growing a wild-only species.
- Progression: tiers counter → shelf → grow tent → old shed → business approved; gear automation early, staff late; picking and clean-up by hand until staff; foraging always available.
- World: first visit to a place is on foot, then fast travel unlocks.
- Q-33 (13 Dec): Capacity grows forever both ways: endless upgrade levels per building, and new grow houses come with new towns and climates. Demand stays the real limit.
- Q-09 (13 Dec): No ending; the game goes on forever. Late game, the player is a business owner who sometimes explores.

- Q-37 (14 Dec): The field guide is only needed for mushrooms you've never found; known ones are recognized on sight.
- Q-35 (16 Dec): After the shed comes expansion to new towns: Saltmere first (trial order + permit, daily market limits, net loft with chestnuts, shaggy manes on the headland).

## Your own ideas
- Is there anything already in your head (a scene, a mechanic, a character, a name) that isn't captured anywhere here? That's the most valuable input of all.
- Q-31 (13 Dec): Sprites 1.5x bigger for enhanced pixel art: 24 px map, 48 px close-up, shown at 2x.
