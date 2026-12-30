# 05 · Art and Audio Direction

## Decided direction ✅
- **Phase 1 (prototype): flat UI.** Simple screens, buttons, numbers and text, in the spirit of Oregon Trail menus. Used to test and tune gameplay quickly.
- **Phase 2 (real game): pixel art,** in the spirit of classic Game Boy-era monster-collecting RPGs (top-down, walkable towns and routes) and modern cozy pixel games like *Stardew Valley*. Inspiration only, no copying.
- ✅ **Art source:** AI tools and/or free asset packs, not a hired artist (for now). 🟡 Pick one consistent pack or style early so everything matches, and check each asset's license allows commercial use.
- **Phase 2 detail:** The game will graduate to pixel art. Build the prototype so art can be swapped in later without rewriting the game (keep visuals separate from game rules).
- **Feeling:** cozy.

## Visual style options (reference)
| Option | What it looks like | Good for | Watch out for |
|---|---|---|---|
| A. Pixel art | Chunky retro pixels | Cozy farming feel, solo/small team friendly | Very common in the genre |
| B. Hand-drawn / storybook | Watercolor or ink, like a nature field guide | Educational tone, standing out | More art effort per item |
| C. Low-poly 3D | Simple 3D shapes, soft colors | Showing a growing farm space | Needs 3D skills or tools |
| D. Flat vector / UI-first | Clean shapes, like a nice app | Fast to build, works in a browser | Can feel less "alive" |

✅ Andrew chose **A (pixel art)** for the final game and **D (flat UI)** for the prototype. 🟡 Storybook touches could still show up in the journal.

## Look and palette ✅ (Andrew, 1 Dec)
- ✅ **Day = Look A, "Foggy coast forest":** cedar-brown walls, sea fog off Port Bellows, moss and evergreen outside. Main look of the game.
- ✅ **Night = Look B, "Lantern evening":** warm lamp glow, deep plum-brown walls, night-blue window. Used after dark and at bedtime.
- 🟡 Look C, "Field-guide paper" (four ink tones, only mushrooms in colour) is kept as an idea for the journal and menus.
- 🟡 **Rule: mushrooms are always the brightest, most saturated thing on screen**, so rare finds pop.
- Mockups: `art-direction/looks-v1.html` (three looks) and `art-direction/mushrooms-v1.html` (detailed sprites) in the project folder.

| Role | Day (A) | Night (B) |
|---|---|---|
| Wall | #7a5a40 | #5c3b32 |
| Wall lines | #5f4431 | #472c25 |
| Floor | #433227 | #2f201c |
| Window sky | #b8ccd0 | #27304f |
| Trees | #3e6a56 | #1b2340 |
| Shelf wood | #9a7550 | #80523a |
| UI panel | #22302b | #291b20 |
| UI text | #eef2e6 | #fbe9d0 |
| Lamp glow | soft #ffe2a0 | strong #ffb54d |

Mushroom colours (both): pearl #ebe2d2, blue oyster #79a1c6, pink #e98ea5, gold/chanterelle #f4ba4a, lion's mane #f3ebd9. At night they get a warm lamp tint.

## First pixel art in the game 🟡 (1 Dec, PR #5)
- The grow shelf now uses placeholder pixel sprites (cabin corner, bag stages, 4 pearl oyster stages, mold), drawn by a script in the day palette. Each is a PNG in the game's `public/assets/pixel/` folder, so real AI or free-pack art can replace them one by one.

## Who makes the art ✅ (Andrew, 13 Dec)
- ✅ **ChatGPT makes the artwork** (Andrew's ChatGPT desktop project, connected to the MycoTycoon folder). No paid image API, no browser automation.
- ✅ **Workflow:** ChatGPT follows `art-direction/chatgpt-art-brief.md` → Andrew saves each finished picture into `art-direction/inbox/` → Andrew tells Claude "pick up the new art" → Claude cleans it up to the exact pixel grid and fits it into the game.
- ✅ **Style: "enhanced pixel art".** The placeholder art is too basic. Richer, shaded pixel art (4 to 6 shades per material, top-left light, dithering, coloured outlines, small details) that stays crisp on a real pixel grid: no blur or anti-aliasing.
- ✅ **Style reference (Andrew, 13 Dec):** ChatGPT's second pearl oyster (`art-direction/style-reference/`) sets the look for all new art.
- ✅ **Bigger sprites for the extra detail (Andrew, 13 Dec):** 24 px map tiles and mushrooms, 24x32 player, 48 px close-up mushrooms, shown at 2x instead of 3x so things stay the same size on screen. Full size list in the brief.
- 🟡 **Player character look (Q-32):** gender-neutral forager in a moss-green rain jacket and wide-brim hat.

## Camera views ✅ (Andrew, 1 Dec)
- ✅ **Two views:** a top-down view for walking the woods and Port Bellows, and a close-up "shelf" view for growing and caring for mushrooms.
- ✅ **Sprite sizes:** 16x16 pixels for mushrooms on the walking map; 32x32 for the close-up grow view and the journal. Growth stages (pins, babies, ready, too late) are drawn as separate pictures.
- ✅ **Faces only on fantastical mushrooms** (e.g. Doorbell Doug), so players can always tell real from made-up at a glance. Real species stay realistic.
- ✅ The level of detail in `art-direction/mushrooms-v1` is right (Andrew: "detail looks great").

## Mood words 🟡
Damp forest morning. Cozy cabin. Curious naturalist's notebook. Satisfying harvest.

## Must-show moments (for storyboards)
1. First walk in the woods and choosing your mushroom.
2. Mycelium spreading through a bag (time-lapse feel).
3. Pins popping up, then a big harvest cluster.
4. First sale at a market stall.
5. Zooming out on a big farm you built.

## Audio 🟡
Built in v0.75.0, all made by the browser, so there are no sound files or licences. Volumes and tunes are in `src/data/sound.json`; 🟡 all of it until Andrew has listened.
- Sea, wind, rain, birds by day, crickets by night, and a crackling stove in the cabin.
- A slow, sparse day tune and a night tune, with long rests between.
- A till when money comes in, a page turning, misting, fanning, and picking.
- Menu and title screen button: on, no music, off.

## The world's look ✅ direction, 🟡 details (Andrew, 30 Dec; v0.75.0)
✅ Not a Stardew look-alike. Day is foggy, night is lanterns. Port Bellows first, other towns later (they already get the light and fog).
- Light changes through the day and with the weather (`src/data/light.json`). Windows glow in the evening and go dark near midnight. Signs and names always stay readable.
- Trees no longer stand in rows, and grass creeps over path edges, in Port Bellows and the cabin woods.
- **Glowing threads:** after dark, thin green lines run through the ground from the cabin to where mushrooms are up today. Two at first, and one more for every $250 earned.
