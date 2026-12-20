# 03 · Mushroom Species

**Status:** Species library v1.1 (1 Dec 2026). Almost everything here is 🟡 GUESS for Andrew to react to.

This file is the overview: how species are rated, the rarity tiers, and the design rules every species follows. The species themselves live in:

| File | What's in it |
|---|---|
| `03a-real-species.md` | 31 real edible mushrooms, from beginner oysters to white truffle, plus "curiosities" you find but never eat. |
| `03b-fantastical-species.md` | 10 active invented, funny-named mushrooms (each a "cousin" of a real one), plus 18 more on the bench. |
| `03c-medicinal-lore.md` | Supposed medicinal benefits of real mushrooms, and how to use them lightly in the game. |
| `species-roster.csv` | Every species in one table (ratings, tier, market). Opens in Excel, Numbers or Google Sheets. Claude Code can load it as game data. |

✅ **DECIDED:** Both real and fantastical mushrooms. Funny names are a key part of the game's personality. Real-life rarity gradients drive value. Rare finds in the wild and rare successful grows are both richly rewarded. Barriers to growing rare species and to selling them are high.
✅ **DECIDED (1 Dec):** Fantastical mushrooms are a **small share** of the roster (🟡 about 1 in 5). No magic mushrooms for now. Medicinal uses are OK, handled lightly (see `03c`).

---

## 1. Three ratings, not one 🟡

The big idea in this library: in real life, **how rare a mushroom is to find** and **how hard it is to grow** are two different things. Chicken of the woods is easy to spot on a tree but very hard to farm. Shiitake is easy to farm but you'll never find it wild outside East Asia. That mismatch is a gift for the game, because it creates two different reward moments (Andrew's "find it" and "grow it") and keeps foraging useful all game.

Every species gets three ratings from 1 to 5:

| Rating | Question it answers | 1 means | 5 means |
|---|---|---|---|
| **FIND** | How hard is it to find in the wild? | Everywhere, any season | Once in a long while, special place + season + skill or tool |
| **GROW** | How hard is it to cultivate? | Beginner kit on the counter | Years of setup, lab-grade gear, many failures. **✕** = can't be farmed at all |
| **SELL** | Which market do you need to sell it at full price? | Friends and neighbors | High-end chefs, collectors, auctions |

**Tier** (the colored label players see) comes from the hardest of the three, adjusted by feel.

### Market levels used in the SELL rating 🟡
These match the market barriers in `04-systems.md` (4.2b). Each step has an entry cost and a requirement.

| SELL | Market | 🟡 Example barrier to unlock |
|---|---|---|
| 1 | Friends and neighbors | None |
| 2 | Farmers' market stall | Stall fee + permit |
| 3 | Cafés and restaurants | Reputation + proven steady supply |
| 4 | Specialty shops and grocers | Packaging + food-safety certificate |
| 5 | High-end chefs, collectors, auctions | Met through events or contacts; invitation only |

You can grow or find a high-SELL mushroom before you can sell it at full price. Until then it sells for a fraction at a lower market, or it waits in the dryer (if it can be dried) or rots (if it can't).

---

## 2. Rarity tiers 🟡

One ladder for the whole game. The context library and research doc used two slightly different ladders; this one replaces both.

| Tier 🟡 | Feel | Real examples | Fantastical examples |
|---|---|---|---|
| ⚪ **Common** | Your bread and butter. Teaches the basics. | Pearl oyster, wine cap, shaggy mane | Doorbell Doug, Puffball McGee |
| 🟢 **Uncommon** | First real challenge. Better gear or a new technique. | Lion's mane, shiitake, chicken of the woods | Grumpus, Trailboots Tilly |
| 🔵 **Rare** | Expensive gear, clean lab, long waits, or luck in the woods. | Maitake, enoki, porcini, chanterelle | Sir Bramblecap, Captain Pinchworth |
| 🟣 **Epic** | A "story" mushroom. Players remember their first one. | Morel, black truffle, matsutake | The Moldfather, Fungus Amongus |
| 🟡 **Legendary** | Rumors, quest chains, once-per-save moments. | White truffle (the one real legend) | Old Mother Mossy, The Humongous Fungus |

✅ **Q-22 decided (1 Dec):** white truffle is the single real Legendary. Every other Legendary is fantastical.

---

## 3. Design rules every species follows 🟡

1. **Real growing rules, always.** Fantastical species still need a substrate, temperature, humidity, fresh air and time, so the growing system works the same for every mushroom. A fantastical mushroom = its real "parent" species' rules **plus one twist**.
2. **One hook per species.** Every mushroom has one thing that makes it memorable to play: spoils in hours, needs a dog to find, only appears after a forest fire, takes 7 years. If a species has no hook, cut it.
3. **Rare must pay.** A rare success should clearly beat its cost (see the balance rule in `04-systems.md`).
4. ✅ **Forage-only species exist on purpose.** Some prized mushrooms (chanterelle, porcini, matsutake) can't be farmed in real life. Keeping them forage-only means the woods matter even when you own a warehouse. (Q-18 decided: see below.)
7. ✅ **Fantastical mushrooms must be found before they can be grown** (Andrew, 1 Dec). You can't buy or attempt a fantastical culture until you've found that species in the wild at least once. The first find gives you its spores or culture. Every fantastical species therefore has a wild location, season or event where it can turn up.
8. ✅ **Journal layout:** fantastical species sit on the page next to their real parent, not in a separate section (Andrew, 1 Dec).
5. **Medicinal, handled lightly.** ✅ Supposed benefits (lion's mane for focus, cordyceps for endurance) appear as folk wisdom and small, cozy effects, never as medical claims or disease cures. Details and the full table in `03c-medicinal-lore.md`.
6. **Left out on purpose:** ✅ psilocybin ("magic") mushrooms, for now (Andrew, 1 Dec). 🟡 Also the *Amanita* family (death cap, fly agaric, even the edible Caesar's mushroom), because deadly look-alikes don't belong in a cozy game.

## 4. Rewards for rare species 🟡

Each species pays out at several moments, so there's always a next goal (retention hooks):

| Moment | 🟡 Reward |
|---|---|
| **First find** in the wild | Journal page unlocks (✅ no cash bonus, Andrew 20 Dec), a chance to take a culture or spores home |
| **First grow** | Bigger payout than the find, a "first harvest" celebration, a new customer contract |
| **Clean streak** (e.g. 5 batches with no contamination) | Mastery star on the journal page, better price from chefs |
| **Collection sets** | Bonus for completing groups ("Oyster family", "Forest treasures", "Silly six") |
| **Seasonal returns** | Species tied to a season bring players back ("morels are up!") |

## 5. Look-alikes, experts and the field guide

Real foraging can kill people, and many real treasures have toxic twins (chanterelle vs. jack-o'-lantern, morel vs. false morel).

✅ **DECIDED (Andrew, 1 Dec):**
- Wild finds come home as **"Unconfirmed"**. Early on, an **expert** character must check them before you can sell them.
- Later you can **learn to identify mushrooms yourself**. That skill is unlocked by getting a **field guide book**: only once you have the book can you ID finds without the expert.
- Identifying a mushroom with the book is a **puzzle**: the book walks you through its features and you match them to your find.

### ✅ How the ID puzzle works (approved 1 Dec; details still tunable)
1. You pick up an Unconfirmed find and open the field guide.
2. The book asks about one feature at a time, and you check your find (zoom in, flip it over, sniff it):
   - **Cap:** shape, color, texture
   - **Underside:** gills, pores (sponge), teeth or ridges. *(Chanterelles have blunt ridges; jack-o'-lanterns have true gills.)*
   - **Stem:** ring, color, hollow or solid
   - **Spore print:** leave the cap on paper overnight and see the color it leaves
   - **Smell:** apricot, anise, "mushroomy", rotten
   - **Where it grew:** on wood or soil, which tree, what season
   - **Bruising:** does it change color when pressed?
3. Each answer narrows the list, like a "choose your path" key. Reach one species and it becomes **Confirmed**.
4. A wrong path ends on a look-alike. Sell a wrong ID and you lose a lot of reputation.

### ✅ Progression hooks (approved 1 Dec)
- **Book upgrades:** a *Pocket Guide* covers common species; a *Regional Field Guide* adds rare ones; an *Expert's Monograph* covers look-alikes and Epic finds. Each is earned or bought.
- ✅ **Recognition (Andrew, 14 Dec):** once a species is in your catalog (Wren has confirmed one, or you've grown it), every later find of it is recognized on the spot and goes straight to your basket. Wren (and later the book) is only needed for species you haven't met yet. *(Replaces the old "confirmed several times" shortcut.)*
- ✅ **The book is for new mushrooms only (Andrew, 14 Dec):** a mushroom you've already found never needs Wren or the book again. The field guide puzzle is only for species you've never met, so you don't have to walk to Wren. A look-alike you've never met (a jack-o'-lantern when you know chanterelles) still counts as new. *Not built yet.*
- **The expert stays useful:** for species your book doesn't cover yet, or when you're unsure. Maybe they charge a fee, so learning pays off.
- **Fantastical mushrooms** have their own odd features (Doorbell Doug knocks back when you tap the cap), which keeps the puzzle funny.

### ⚠️ Safety rule
The in-game ID keys are **simplified for fun and must not be presented as real-world reliable**. A one-time note in the journal and the field guide says plainly: *never eat a wild mushroom unless an expert has identified it in person.* ❓ Q-16 (the rest of the foraging-safety approach) stays open in `07-open-questions.md`.

## 6. Data template (one block per species)

Claude Code will turn this into a data file. `species-roster.csv` already holds the ratings; the fields below are the full set.

```
id:                 pearl_oyster
name:               Pearl Oyster
latin_name:         Pleurotus ostreatus          # blank for fantastical
kind:               real                         # real / fantastical / curiosity
parent:             -                            # fantastical only: which real species it copies
tier:               common
find:               1                            # 1–5
grow:               1                            # 1–5, or x (can't be farmed)
sell:               1                            # 1–5 market level
seasons:            [autumn, spring]             # when it appears in the wild
habitat:            dead hardwood logs
substrates:         [straw, sawdust, coffee grounds]
colonize_days:      10–14
fruit_days:         5–7
ideal_temp:         15–24 °C
ideal_humidity:     85–95 %
fresh_air_need:     high                         # low / medium / high
light_need:         low
flushes:            3
contam_resistance:  high                         # low / medium / high
shelf_life_days:    5
can_dry:            yes
base_price:         ?                            # game currency, tuned later
hook:               "Forgiving. Grows on almost anything."
flavor_text:        "The friendliest mushroom in the forest."
real_world_fact:    "Oysters are one of the few meat-eating mushrooms: they trap tiny worms."
```
🟡 All real-world numbers are rough figures for flavor. Game numbers will be tuned for fun, not accuracy. ❓ Q-01

## Questions on species for Andrew
- ✅ **Q-11 decided (1 Dec):** first playable version has pearl oyster, blue oyster, lion's mane, one forage-only find (chanterelle) and one silly one (Doorbell Doug). Under the new rule, Doorbell Doug must be found in the wild first, which tests the find-then-grow hook in the prototype.
- ✅ **Q-18 decided (1 Dec):** not every mushroom can be farmed. Chanterelle, porcini, matsutake, black trumpet and white truffle stay forage-only, like real life. Morel and black truffle *can* be farmed, but only as huge late-game projects.
- ✅ **Q-19 answered (1 Dec):** names are a mix of Parody and Original, leaning Original. See `03b`.
- ✅ **Q-20 decided (1 Dec):** mixed in. Each fantastical species sits next to its real parent in the journal.
- ✅ **Q-22 decided (1 Dec):** white truffle only (above).
- ✅ **Q-23 decided (1 Dec):** yes, include **curiosities**: inedible or toxic mushrooms you photograph, collect or sell to museums and collectors, never eat.
