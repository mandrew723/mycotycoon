# Build brief · Graphical "Your Kits" menu: Kits tab + Growing tab (Q-62)

Written 20 Dec 2026 by the design lead (Opus thread "Plan the graphical Your Kits menu") for a Sonnet build.

Repo `mandrew723/mycotycoon`. **Build on the existing PR #51 branch `claude/project-thread-lrfkfx`** (do not start a new branch). PR #51 already holds two finished changes that must stay exactly as they are: tap anywhere on a "What will you grow?" tile, and mushroom pictures beside kits in the store/co-op shop menu. Follow CLAUDE.md: words and numbers in data files, `npm run build`, play it on desktop and on a phone held sideways, then update the PR text. Version: bump `package.json` to **0.34.1**.

## Andrew's asks ✅ (19–20 Dec)
1. "The kits menu is all text-based right now. We need to make it more graphical." (The "Kits: N ▾" chip, top right of the grow room screen.)
2. After trying the first picture-card version: "The pictures are there, but now the text is too small. Let's move the inventory of what's growing in our grow slots to another tab in that same menu and make it graphic."

## What's there now (PR #51, commit 9114e4d)
- `src/ui/StatusBar.ts` → `showKits()` opens `CardsScene` in mode `'kits'`.
- `src/scenes/CardsScene.ts` → `drawKits()`: 164x180 cards (5 across, 10 per page) for kits and spawn, then supplies and every grow spot squeezed into a tan text block underneath that shrinks to 10px. That text block is what Andrew means by "too small". It goes away completely.
- `tabs()` only draws for the Mycopedia modes. Kits gets its own pair of tabs (below), not the Mycopedia ones.

## The design

### One rule for text size ✅ (Andrew's "too small")
The game is 960x540 and shrinks to fit the phone. On a phone held sideways it shows at about 0.7x, so 12px in the code reads like 8px. In this menu:
- **Nothing smaller than 16px.** Any "shrink to fit" loop stops at 16px. If a word still doesn't fit, shorten the words (they live in the data file), don't shrink the text.
- Card names **18px** (serif). Counts **24px bold**. Heading stays 26px; the line under it 16px.
- Fewer, bigger cards: **4 across, 2 down (8 per page)**, each **204 wide x 170 tall**, 16px gaps across, 8px gap down. Grid starts at x 48, y 108 (so it ends at 456, above the Close button at 462).

### Layout of the popup (both tabs)
- Top left: two tabs, **Kits** and **Growing** (120 x 40 each, same style as the Mycopedia tabs). The one you're on is bright, the other dimmed. The Growing tab label gets a red "!" (`Growing !`) when anything in `attentionList(s)` needs you. 🟡
- Top middle: heading ("Your kits" / "What's growing").
- Top right: ◀ ▶ page buttons, only when there's more than one page (existing `paged()`; change `PER_PAGE` for these two modes to 8).
- Row 2 (y about 66): on Kits, the one-line summary (16px). On Growing, the building buttons (see below) on the left and the summary on the right.
- Bottom: a one-line tip on the left (16px, width 600), Close on the right (unchanged).
- The chip opens on **Kits**. 🟡 (Remember the last tab while the game is open? No; always Kits. Simple.)

### Kits tab: what you can start
Order: store kits, then grain spawn, then supplies. One card each, only for things you have more than zero of.

| Card | Picture | Words |
|---|---|---|
| Grow kit | the mushroom's art (`K.artFor(id)`, 48px drawn at 2x = 96px) centred at the top | name (18px serif); kind line "Grow kit" (16px) |
| Grain spawn | same mushroom art, with a small cream "spawn" tag in the bottom left corner of the picture 🟡 | name; kind line "Spawn, for home-made bags" |
| Straw bundles | supply picture (see Art) | "Straw bundles"; "Prep turns these into straw bags" |
| Straw bags | supply picture | "Straw bags"; "Ready for spawn" |
| Rich compost | supply picture | "Rich compost"; "Mixed into home-made bags" |
| Compost heap | supply picture | "Compost heap"; "Tend it to make rich compost" (count = scoops) |

- **The count is a badge**, not a text line: a dark round-cornered chip in the top right corner of the picture, "×3" in 24px bold cream. This frees a line and reads at a glance.
- Tap a card → the existing `showPopup` with 2 or 3 plain sentences about it (from the data file), for example for a kit: "A store-bought grow kit. Tap + on an empty spot to start it." 🟡
- Nothing at all: the friendly empty message stays (17px+): "No kits right now. The general store in Port Bellows sells them."
- Summary line: "3 kits and 2 bags of spawn, ready to start." / "Nothing to start yet."
- Tip line: "Kits and supplies are bought at the general store and co-ops."

### Growing tab: what's in your grow spots
One card per grow spot you own, **including empty ones**, in the same order as the grow screen (`roomsOwned` order, then spot order), so a card and its spot on the shelf match.

**Building buttons** (only when you own spots in more than one building): Cabin, Shed, Loft, Log yard, Barn. The Cabin covers the cabin shelf, kitchen shelf and both tents (`isCabinRoom`). Each button shows a red "!" if any spot in that building needs you. Tapping one shows only that building's spots (8 per page). Opens on the building you're standing in (`townInside` / `s.inside`), else Cabin. This keeps it usable when you own 100+ spots. 🟡

**Each card:**
- **Picture (top, about 124px tall):** the bag exactly as the grow screen draws it, at the same 2x size: the bag/log/tray frame for its stage, the mushroom stage sprite on top (pins, babies, ready, too late), the mold spot or the "ruined" mold. Same art, same frame rules. See "Share the bag drawing" below; don't write a second copy of those rules.
- **Corner tag (top left):** the spot's name, for example "Shed 2 · 5" or "Cabin · 1", 16px cream on a dark chip. 🟡 (This reads better than `spotName`'s "Shed 2 5"; add a small `spotTag(s, i)` beside `spotName` in `growLogic.ts`.)
- **Status icon (top right):** a 32px icon so it never relies on colour alone, from the most urgent problem in `attentionList` for this spot:
  - mold spot or ruined → red warning triangle (the same one the grow screen draws)
  - needs misting → drop icon (`ICON.drop`); needs fresh air → fan icon (`ICON.fan`)
  - ready to pick → harvest icon (`ICON.harvest`)
  - spent → no icon (the status line says it)
- **Line 1:** mushroom name, 18px serif (empty spot: "Empty").
- **Line 2:** the stage in 16px bold, coloured: Ready!/Portobello! green `#2f6a2f`; mold spot, ruined, drying out, needs air `#9a2f1f`; everything else `INK_SOFT`. Words come from `stageLabel(g).title`, except a spot with a problem shows the short problem instead ("Mold spot!", "Needs misting", "Needs air"). Colonizing shows "Colonizing · day 3 of 10" if it fits at 16px, else just "Colonizing".
- **Empty spot:** the dashed outline with a "+" like the grow screen, greyed; line 2 "Free to plant".
- **Tap a card** → `showPopup` with the spot name as the title and `stageLabel(g).detail` plus each of this spot's `attentionList` sentences. No jumping between screens. 🟡

**Summary line:** "12 spots · 9 growing · 2 ready to pick · 1 needs help" (only the parts that aren't zero).
**Tip line:** "Tap a card for details. Head to that building to tend it."

### Share the bag drawing (important for the build)
`GrowScene.drawSlot` decides which bag frame, which mushroom frame and which mold frame to show. Move that decision into a small shared function, for example `src/ui/bagArt.ts`:
`bagLook(g, roomId) → { bagKey, bagFrame, shroomKey?, shroomFrame?, shroomTint?, mold?: 'spot' | 'lost', moldTint? }`
plus the `SPECIES_SHEET`, `BAG`, `OYSTER`, `MOLD` tables and the sheet list (`PIXEL_SHEETS`). GrowScene and CardsScene both use it. The grow screen must look and behave exactly as before (check: colonizing frames, open bag with pins/babies/ready, overripe, portobello wide caps, dull tint under quality 65, mold spot, ruined, spent; logs in the log yard; trays in the barn). CardsScene must load those sheets in `preload` if they aren't loaded yet.

### Where the words and numbers live ✅ (CLAUDE.md rule)
New file **`src/data/kitsMenu.json`** with a `_readme`:
- tab names (`"Kits"`, `"Growing"`), headings, summary and tip sentences, empty messages;
- the kind line and the tap sentences for kit and spawn cards;
- the supply cards: key in `supplies()` (`straw`, `strawBags`, `compost`, `heap`), name, kind line, tap sentence, art frame number;
- the building buttons: label and which room ids they cover (by prefix: `shed`, `loft`, `logyard`, `barn`; Cabin = the rest);
- the problem words for line 2 ("Mold spot!", "Ruined", "Needs misting", "Needs air", "Free to plant").
Layout sizes (card size, font sizes, 8 per page) stay as constants at the top of the kits part of `CardsScene.ts`, with a comment.

### Art 🟡
- Kits, spawn and grow spots use art that already exists.
- **Supplies have no art yet.** Until it arrives, draw simple flat stand-ins with Phaser shapes in the card's picture area (straw bundle: a tied yellow sheaf; straw bag: a cream bag with yellow showing; rich compost: a dark brown sack; heap: a dark brown mound). Keep the drawing in one function so it's easy to delete later.
- Add **art request `ui-supplies.png`** to `art-direction/chatgpt-art-brief.md` (next free request number): 4 frames of 48x48 in one strip, in this order: 0 straw bundle, 1 straw bag (filled, tied), 2 sack of rich compost, 3 compost heap. When it lands, CardsScene uses it instead of the stand-ins (check `textures.exists('ui-supplies')`).

## Done means
- Both tabs work with: a new game (1 kit, 1 empty spot), a save with kits + spawn + all four supplies, and a big save with several buildings (use the dev/save tools or edit a save). Paging and building buttons work.
- No text in this popup under 16px. Checked on a phone-sized landscape window (e.g. 844x390) as well as desktop.
- The grow screen looks exactly as before.
- `npm run build` passes. PR #51 text updated in plain words, with the preview link `https://mandrew723.github.io/mycotycoon/preview/pr-51/`.
- Library: add a line to `04-systems.md` (UI section) and a README changelog entry; mark Q-62 built. Copy changed library files to `/mnt/project-files/context-library/`.

## Not in this build 🔒
- Jumping from a Growing card to that spot on the grow screen.
- Selling, starting or buying from this menu.
- Changing the Basket popup.
