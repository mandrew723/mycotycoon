# 00 · Vision

## Elevator pitch
✅ **DECIDED (genre):** *Oregon Trail meets idle/tycoon games*, with a cozy feeling.
🟡 **GUESS (wording):** *MycoTycoon is a cozy mushroom farming game where you start by foraging in the woods, learn to grow your favorite mushrooms at home, and slowly turn a kitchen hobby into a thriving mushroom business.*

**Setting ✅:** your uncle sold mushrooms for thirty years, wrote down a fortune, and left you his cabin, one grow kit, his ledger, and $5. You move to the quaint town of **Port Bellows** to do better, and to find out where the money went. (Andrew, 30 Dec: lead with the ledger. The burnt-out job is now one line.)

## The pillars
Every feature should support at least one of these. If it supports none, cut it.

1. 🟡 **Learn by growing.** The game teaches real (simplified) mushroom cultivation. Players should finish the game knowing more than when they started. ❓ Q-01
2. 🟡 **Cozy, then clever.** It starts calm and forgiving. Business decisions add strategy later, but never stress-out pressure.
3. 🟡 **Visible growth.** Your space visibly grows: a windowsill, then a closet, a shed, a barn, a farm. Players should *see* their progress.
4. ✅ **Always a reason to come back.** Hooks that keep the player growing are a top priority. Every stage needs a next goal the player can see and wants. See "Hooks" in `01-core-loop.md`.
5. ✅ **Rarity is the prize, and everything has a cost.** Rare mushrooms (found or grown) pay off big. Getting there is hard: high barriers to cultivating rare species *and* to reaching the markets that buy them.

## Who it's for
🟡 **GUESS:** Players who like cozy farming and life sims, light management games, and nature/hobby topics. Likely ages 12+. ❓ Q-02

## How it should feel
✅ Cozy (confirmed by Andrew). 🟡 Calm, curious, a bit earthy and whimsical. The satisfaction of checking on something you planted and finding it ready.

## What it is NOT
🟡 ✅ Not a farming simulator in *feel* (Andrew doesn't enjoy that), but it borrows the farming-sim *economy*: buying equipment and supplies, hiring help, upgrading. Not a survival game. Not a hardcore spreadsheet simulator, though money and numbers matter more than in a pure farming sim. Not a real-world mushroom identification guide (see safety note in `04-systems.md`).

## Comparable games (for tone and genre, not to copy)
✅ **Oregon Trail** (journey, resource choices, risk events told through simple screens and text) **meets idle/tycoon games** (numbers going up, upgrades, long-term progression).
🟡 Other genre touchpoints to study: cozy farming sims (e.g. *Stardew Valley*), small tycoon/management games (e.g. *Game Dev Tycoon*), crafting-by-experimenting games (e.g. *Potion Craft*), and idle/incremental games for long-term progression. ❓ Q-03

## Platform and scope
✅ **DECIDED:** PC first, with mobile kept in view from day one. Both at once would be ideal. Andrew wants to test gameplay on his phone throughout the day.
🟡 **Recommendation:** build the flat-UI prototype as a web page. The same link then runs on a PC and in a phone's browser with no app store, which is perfect for testing on the go. For the pixel-art game, pick an engine that exports to both PC and mobile (for example Godot, which is free). Design screens and controls so they work with both touch and mouse from the start.

## Project goals and constraints ✅ (Andrew, 1 Dec)
- **Why we're making it:** mainly to learn how games are made and to have friends play it. Releasing and selling it is a long-term dream, not the current goal.
- **Time:** about 5 to 8 hours a week from Andrew, at most.
- **Roles:** Andrew stays purely in the director's chair (ideas, decisions, playtesting). Claude does the building: code, data, and assembling art.
- **Budget:** start free (free tools, free or AI-made assets). Paid options stay open if gameplay or art needs them later.
- **Real-life growing:** mushrooms are grown only in the game; the game isn't tied to Andrew growing real mushrooms.
