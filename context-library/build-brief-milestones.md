# Build brief: milestones and town welcomes (Q-63) 🟡

For a Sonnet build thread. Design: `context-library/milestones.md` (the running list; words and triggers are there). Written 20 Dec 2026 by the Opus design thread. Open a **new pull request** (PR #51 is someone else's). Bump the version to the next minor (v0.35.0 if #51 has merged as v0.34.x).

## Goal
Grow today's starter tips (`src/data/guide.json`, `src/game/guide.ts`, `src/scenes/GuideScene.ts`, PR #24) into one guide that runs the whole game: milestones that say "well done, here's the next step", and a multi-page welcome the first time you walk into each town.

## 1. Data: `src/data/milestones.json` (new; words only, no code needed to edit)
- Move the starter steps and extras from `guide.json` into it (keep `guide.json` only if removing it is messy; one source of words is the goal).
- Each milestone: `id`, `cabin` / `map` text (as tips today), optional `point` (a map object id from `map.json` `objects`, e.g. `"market"`, `"house1"` for Wren, `"sign-coast"`; or a button name in the grow screen such as `"goOutside"`), optional `gotIt`.
- Each town welcome: `id` (`welcome_town`, `welcome_saltmere`, `welcome_fernhollow`, `welcome_hollisbend`), `area` (the `visited` id that sets it off), and `pages`: `[{ "title", "text", "point" }]`.
- Placeholders filled from data files, never typed: `{market}`, `{store}`, `{saltmere_market}`, `{cafe}`, `{coop}`, `{grocer}` (opening hours via `hoursText` or the towns.json hours), `{permit}`, `{loft}`, `{membership}`, `{certificate}` (prices), and order fields `{grams} {grade} {species} {day} {crates}`. Unknown placeholders: leave the card out rather than show `{x}`.
- A `_readme` in plain words, like the other data files.

## 2. Rules: `src/game/guide.ts`
- Keep the existing step logic (S1 to S4, `DONE`/`READY`, `firstKitGone` safety) and add the milestone triggers from `milestones.md` sections 3 and 4. Use real state: `s.harvests`, sales and `s.stats` counters, `s.visited`, orders (`orders.ts`), owned shop items, `s.guide.done` flags, inspection/certificate state, contracts. Where there is no clean signal, `mark()` a flag at the place the thing happens (as Mist and Fan do now).
- ✅ **S2 / S2b (Andrew, 20 Dec):** the 'wait' tip no longer mentions sleep or Skip days. A new S2b 'bedtime' tip shows only on day 1 once the clock reaches 9 PM (and only if the player hasn't slept yet); it closes when they sleep. Update `guide.ts`'s `wait` rule so S2 is done once the player has gone outside or it's 9 PM, and S2b handles sleeping.
- **Queue:** at most one card; the first due milestone in file order wins. A milestone closes on Got it, or by itself once its next step is done (e.g. M2 closes on the first sale, but M3 must still show).
- **Badge first:** if a goal/badge banner is showing, wait until it's gone.
- **Old saves:** saves with no `s.guide` today never see tips. Change that: give them `s.guide = { done: [...], off: false }` with every milestone they're already past marked done, silently (follow the `quietStart()` pattern in goals). Town welcomes for towns already in `s.visited` stay un-done, so each shows once on the next walk into that town.
- `skipAll` still turns off cards (both starter tips and milestones).
- A **journey log**: `s.guide.log: { id, day }[]`, appended when a milestone first shows. Needed for the Journey tab.

## 3. Showing it: `src/scenes/GuideScene.ts`
- Same card, title "Milestone" (starter steps keep "Tip"). Card lists Got it and Skip tips as now. Skip tips confirmation reads "Turn off tips and milestones? Tap again".
- **Show me arrow:** on the map, if `point` is a map object on screen, draw the existing glowing frame + bobbing arrow on its door/sprite. If it's off screen, a small amber arrow at the screen edge pointing at it. In the cabin/grow screen a map `point` means: arrow on Go outside. `MapScene.guideTarget` needs an object lookup (by id, in screen coordinates; the camera scrolls).
- **Town welcome:** a slightly larger card with "1 of 6", Back / Next, and Done on the last page; the arrow moves to each page's building. **Pause the clock while it's open** (as the townsfolk talk panel does, `MapScene` ~line 605). Show it once the player has stepped into the town area (right after `s.visited.push(a.id)`, ~line 789), and never stack it on top of the badge banner for the same town.
- Cards stay hidden while menus/popups/mini-games are open (existing `guideBusy` / `popupOpen`).
- Check card size on a phone held sideways: nothing under 16px at 960x540 (phones show about 0.7x), card must not cover the map's bottom-left buttons or the top bar.

## 4. Journey tab in the Mycopedia
- New tab "Journey" on the Mycopedia screen (`CardsScene`). Top: "Next step" = the current due milestone's text (or "You're all caught up!"). Below: the log, newest first, "Day 12 · First sale! ...". Each town welcome row has a "Read again" button that opens the welcome (clock paused).
- Works even with tips turned off.

## 5. Not in this build
Cinder Ridge welcome (town not built). Voice/character (tips stay plain notes, ✅ 17 Dec). Rewards for milestones (goals and badges already reward). New art: none needed (arrows drawn in code).

## 6. Check before opening the PR
- `npm run build` passes.
- Play a new game from the first kit to the first sale: S1 → S4, M1, M2 (with market hours), M3, then the Port Bellows welcome on the first walk into town (it may come before M2 if the player walks to town early; that's fine).
- Use a test save (or the console) to step into Saltmere, Fernhollow and Hollis Bend for the first time: each welcome shows once, pages point at the right buildings, the clock is paused, Done closes it, and it's in the Journey tab.
- An old save loads with no flood of cards.
- Desktop size and phone sideways screenshots in the PR.
- Update `milestones.md` with anything that changed (words, ✅/🟡), the README changelog, and `04-systems.md` (short section pointing to `milestones.md`).
