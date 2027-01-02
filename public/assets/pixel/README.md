# Pixel art

Made by ChatGPT from the art brief (`art-direction/chatgpt-art-brief.md` in Andrew's MycoTycoon folder).
Every picture is shown at exactly 2x. To replace one, keep the same file name, size and frame order.

| File | Size | Frames (left to right) | Used? |
|---|---|---|---|
| shelf-room-day.png / shelf-room-night.png | 480x270 | one scene (the game shows the shelf part) | grow screen (night after 7 PM) |
| grow-bags.png | 6 x 54x60 | started, 1/3 white, 2/3 white, fully white, cut open, spent | grow screen |
| pearl-oyster-stages.png | 4 x 60x60 | pins, babies, ready, too late | grow screen |
| mold.png | 2 x 36x36 | small spot, bag lost to mold | grow screen |
| blue-oyster-stages.png / lions-mane-stages.png | 4 x 60x60 | pins, babies, ready, too late | grow screen |
| grow-tent-day.png / shed-rack.png | 480x270 | one scene (the game shows its left edge, a middle stretch of shelf and its right edge, side by side) | tent and shed racks (dimmed at night) |
| gear-climate.png | 36x36 | | tent and shed, once a climate controller is owned |
| map-shed.png / map-shed-fixed.png | 48x48 | | map (fixed once the roof is patched) |
| map-shedb.png / map-shedc.png / map-shedd.png | 48x48 | | map: Sheds B, C, and D (art #132 to #134) |
| map-shed-wings.png (and shedb, shedc, shedd) | 96x48 | 4 frames of 24x48: crates, stove, glasshouse, loading porch | map: racks 2 to 5; roof top at y=9, eave y=20, mirrored on the left side (art #131 to #134) |
| map-barn-wings.png | 120x72 | 5 frames of 24x72: side door, vent, silo, glass bay, hay hoist | map: the Hollis Bend barn's extra racks (art #135; the game shows the glass bay before the silo, to match the room names) |
| map-netloft.png | 288x96 | 6 frames of 48x96: run-down, then one to five racks | map: Saltmere's net loft (art #136) |
| map-logyard-wings.png | 96x48 | 4 frames of 24x48 | map: log yard racks 2 to 5 (art #137) |
| map-site.png 48x48, map-scaffold.png 24x48, map-scaffold-tall.png 24x72 | | | map: building work (art #138) |
| map-builder.png | 96x32 | 4 frames of 24x32: hammer up, down, saw forward, back | map: the building crew (art #138) |
| map-mill.png | 96x72 | | map: the Fernhollow river co-op (old water mill) |
| logyard-rack.png | 480x270 | | log yard close-up background (Fernhollow) |
| grow-logs.png | 324x60 | 6 frames of 54x60, same order as grow-bags | log yard logs |
| shiitake-stages.png / pioppino-stages.png | 240x60 | 4 frames of 60x60: pins, babies, ready, too late | on logs |
| mush-shiitake.png / mush-pioppino.png | 48x48 | | catalog, market |
| map-logyard.png / map-logyard-fixed.png | 48x48 | | map: Fernhollow log yard (fixed once you buy it) |
| gear-humidifier.png | 36x48 | | grow screen, once owned |
| gear-fan.png | 36x36 | | grow screen, once owned |
| map-tiles.png | 21 x 24x24 | grass, tall grass, flowers, path, tree, water, water ripple, sand, planks, fence, rock, cobbles, bush, mossy log, golden wheat field, dry golden grass (Hollis Bend), snowy pine, burned ground, snow, rock on burn, charred trunk (Cinder Ridge, frames 16-20) | map |
| map-player.png | 12 x 24x32 | down x3, left x3, right x3, up x3 (stand, step, step) | map |
| map-cabin.png 72x72, map-store.png 96x72, map-market.png 72x48, map-house(-blue).png 48x48, map-board.png / map-sign.png 24x24 | | | map |
| map-townsign-portbellows / -saltmere / -fernhollow / -hollisbend / -cinderridge .png | 2 x 72x48 each | town sign at the town entrance: normal, then lit (shown from 6 PM to 6 AM); the fast travel point | map |
| map-pig.png | 10 x 24x24 | down, down step, left x2, right x2, up x2, rooting, eating (stand-in until ChatGPT art) | map: the truffle pig |
| map-homebarn.png 72x72, map-pen.png 48x24 | | stand-ins until ChatGPT art | map: your pig barn and the grove pens |
| mush-oregon-white-truffle / -oregon-black-truffle / -black-truffle / -white-truffle .png | 48x48 | stand-ins until ChatGPT art | catalog, basket, field guide |
| ui-stall.png | 3 x 48x48 | visiting stall items: coffee grounds, painted sign, mystery spawn jar ('art' in stall.json) | market |
| portraits-stall.png | 3 x 64x64 | visiting sellers: Ada, Theo, Fitch ('art' in stall.json) | market |
| travel-map.png | 960x540 | the whole land for the travel map: buildings, roads, river, and coast, painted by ChatGPT (request #98) over the layout of the earlier version, with no signs or words. Drawn at 1x, not 2x, and smoothed. Moving something on it means moving its place in `src/data/travelMap.json` too | travel map (town signs) |
| travel-fog.png | 5 x 480x270 (2 across, 3 down, last one empty) | fog over a town you haven't walked to: Saltmere, Fernhollow, Hollis Bend, Cinder Ridge, Port Bellows. Drawn 2x over the whole screen | travel map |
| map-mushrooms.png | 11 x 24x24 | pearl, blue oyster, lion's mane, chanterelle, chicken of the woods, hedgehog, shaggy mane, turkey tail, jack-o'-lantern, Doorbell Doug, Puffball McGee | not yet (foraging) |
| mush-*.png | 48x48 | one mushroom each (listed in src/data/catalog.json) | catalog and basket cards; shown as a dark shadow until discovered |
| ui-kit.png | 5 x 48x48 | wood panel, paper panel, button, button pressed, button off (8-pixel borders) | everywhere |
| ui-icons.png | 12 x 16x16 | mist, fan, clean, harvest, coins, basket, sleep, notebook, drop, thermometer, map, padlock | buttons |
| title-bg.png 480x270, title-logo.png 240x72 | | | title screen |
| map-cannery.png / map-cannery-fixed.png 96x72, map-apothecary.png 48x48 | | | map (cannery fixed once bought) |
| map-barn.png 96x72, map-grocer.png 96x72, map-office.png 48x48, map-elevator.png 48x72, map-farmhouse.png 72x72, map-oak.png 48x48, map-feedstore.png 72x48 | | | map: Hollis Bend farm valley |
| map-folk.png | 12 rows x 12 frames of 24x32 (288x384) | one row per person, in townsfolk.json order (Old Fenwick, Junie, Mrs. Abernathy, Cal, Nell, Ray, Sky, Bram, June Pruitt, Ty, Old Hank, Wilda; Hank and Wilda are art #86); each row same order as map-player | map: wandering townsfolk |
| products.png | 6 x 48x48 | dried pearl, dried blue, dried lion's mane, dried chestnut, lion's mane tea, oyster broth ('frame' in cannery.json) | cannery recipes and apothecary |
| portraits-staff.png | 18 x 64x64 | Pip, Old Hal, Rosa, Moss ('frame' in staff.json; Juniper, Ansel, Cora, Wick are frames 4-7 (art #87); Tess, Bram, Dot, Fenn are frames 8-11 (art #94)); Hazel, Jonah, Mabel, Silas, Ivy, Teddy are frames 12-17 (art #120) | Hire help |
| map-lodge.png | 96x72 | Cinder Ridge lodge | map |
| map-tradingpost.png | 72x48 | Cinder Ridge trading post | map |
| map-mine.png | 72x72 | old mine entrance | map |
| map-rockslide.png | 2 frames of 48x48 (96x48) | rockslide blocker on the ridge road | map |
| portrait-ida.png / portrait-wren.png / portrait-player.png | 64x64 | | apothecary, Wren's cottage; player portrait not used yet |
| chore-items.png | 11 x 36x36 | straw bundle, chopped straw, jar, labelled jar, kitchen scraps, fish crate, log, compost lump, faded patch, fresh paint, crumbs | chore mini-games |
| chore-targets.png | 5 x 140x115 | soak bucket, shelf, dock cart, woodpile, compost heap | chore mini-games (carry) |
| chore-surfaces.png | 3 x 320x135 | compost heap, bait shop sign, church hall floor | chore mini-games (wipe) |
| chore-tools.png | 3 x 24x40 | garden fork, paintbrush, broom (working end at the bottom middle) | chore mini-games (wipe) |
| barn-rack.png | 480x270 | | barn close-up background (Hollis Bend) |
| grow-trays.png | 324x60 | 6 frames of 54x60, same order as grow-bags | barn compost trays |
| cremini-stages.png / golden-oyster-stages.png | 240x60 | 4 frames of 60x60: pins, babies, ready, too late (cremini's last frame also shows the opened portobello caps) | on trays / bags |
| mush-cremini.png / mush-portobello.png / mush-golden-oyster.png | 48x48 | | catalog, market |
| chestnut-stages.png | 240x60 | 4 frames of 60x60: pins, babies, ready, too late | on bags (net loft) |
| mush-chestnut.png | 48x48 | | catalog, market |
| mush-hen-of-the-woods.png | 48x48 | | catalog, market (art request #62) |
| ui-ribbons.png | 64x16 | 4 frames of 16x16: bronze, silver, gold, gold with a star | Goals page and banners (art request #63) |
| ui-coop-ranks.png | 96x24 | 4 frames of 24x24: Member, Bronze, Silver, Gold | Co-op standing line at the Fernhollow co-op market (art request #69) |
| ui-supplies.png | 192x48 | 4 frames of 48x48: straw bundle, straw bag, rich compost, compost heap | Your Kits menu supply cards (art request #65) |
| ui-pointer.png | 72x24 | 3 frames of 24x24: arrow pointing right, brighter arrow, sparkle ring | The guide's direction arrow (art request #67; acorn and leaves removed by Andrew, 20 Dec) |
| island-tiles.png | 480x24 | 20 of 24x24, asleep: dry leaves x3, hard ground x3, fallen log, bare tree, rock, sand, sea x2; alive: grass, flowers, long grass, fir, mossy rock, sand, sea x2 | Hush Island's ground (art #116) |
| island-meadow.png | 216x24 | 9 of 24x24: dry grass x3, thistle asleep, thistle in flower, soaked log x2, blocked spring, open spring | Hush Island's high meadow and gully. A stand-in, no art request yet |
| island-knots.png | 144x48 | 3 of 48x48: asleep, awake, the mother root | The island's great stumps (art #115) |
| island-tent.png, island-boat.png | 48x48, 72x36 | one picture each | The uncle's tent, and the rowing boat on the island and at the dock (art #117) |
| island-bird.png, island-finds.png | 32x16 | 2 of 16x16: wings up, wings down; pink oyster, king oyster | Birds on awake stumps, and the new mushrooms (art #117) |
| map-lab.png | 48x48 | one picture | Wren's mushroom lab in Port Bellows (art #119) |
| mush-pink-oyster.png, mush-king-oyster.png | 48x48 | one picture each | Cards (art #118; the king oyster isn't a crop yet). The pink pictures had holes where their pink matched the clear colour; filled when fitted |
| pink-oyster-stages.png | 240x60 | 4 of 60x60: pins, babies, ready, too late | Growing pink oysters (art #118) |
| ui-arrows.png | 32x16 | 2 frames of 16x16: arrow left, arrow right | Any plain ◀ ▶ button (Mycopedia tab scroll, page buttons) shows these automatically (art request #68) |
| item-field-guide.png | 48x48 | the Pocket Field Guide book | Store Guides tab (economy.json 'art') and the Field guide tab before you own it (art request #70) |
| fieldguide-page.png | 480x270 | the open book, full background | Behind an open field guide page, shown 2x to fill the screen; the picture sits in the frame on the left page (art request #71) |
| id-undersides.png | 240x48 | 5 frames of 48x48: gills, ridges, pores, teeth, smooth | ID puzzle "What is under the cap?" answers (frame numbers in idkey.json, art requests #72 and #80) |
| id-habitat.png | 96x48 | 2 frames of 48x48: on wood, on the ground | ID puzzle "Where did it grow?" answers (art request #73) |
| id-flipside.png | 1296x48 | 27 frames of 48x48: (0-9) shaggy mane, pearl oyster, jack-o'-lantern, Doorbell Doug, chanterelle, turkey tail, chicken of the woods, hen of the woods, hedgehog, lion's mane; (10-21, from id-flipside-inland) amethyst deceiver, lobster mushroom, bitter oyster, black trumpet, bleeding tooth, cauliflower mushroom, Grumpus, giant puffball, wine cap, phoenix oyster, devil's fingers, Puffball McGee; (22-26, from id-flipside-ridge, art #108) morel, false morel, porcini, Captain Pinchworth, Old Mother Mossy | ID puzzle Flip it view, shown 3x ('flipFrame' in idkey.json, art requests #74 and #79) |
| mush-amethyst-deceiver.png / mush-lobster.png | 48x48 | | Saltmere wild finds: catalog, basket, field guide (art requests #76, #77) |
| mush-bitter-oyster.png / mush-black-trumpet.png / mush-bleeding-tooth.png / mush-cauliflower.png / mush-grumpus.png / mush-giant-puffball.png / mush-wine-cap.png / mush-phoenix-oyster.png / mush-devils-fingers.png | 48x48 | | inland wild finds (Fernhollow, Hollis Bend): catalog, basket, field guide (art request #78) |
| ui-mycopedia.png | 23x17 | open book | The Mycopedia button (made by Claude, 30 Dec) |
| ui-caution.png | 2 x 25x22 | yellow, red | Caution sign on the map when mushrooms need you (made by Claude, 30 Dec) |
| ui-flip.png | 16x16 | the Flip it icon | On the ID puzzle's Flip it button (art request #75) |
| ui-beetle.png | 16x16 | a small copper beetle | The feedback button in the top bar (made by Claude) |
| map-hen.png | 24x24 | | hen of the woods clump at the old oak's roots (art request #64) |
| map-bridge-out.png | 96x48 | 2 frames of 48x48: closed (washed-out bridge, rope, board), open (mended bridge) | road lock, Port Bellows to Saltmere (art request #66) |
| map-tollgate.png | 96x48 | 2 frames of 48x48: bar across, bar raised | road lock, River Road (art request #66) |
| map-farmgate.png | 96x48 | 2 frames of 48x48: shut gate, swung open | road lock, valley road to Hollis Bend (art request #66) |

| portrait-bea.png | 64x64 | Bea, the Cinder Ridge lodge chef (art #88), shown on her desk | map |
| mush-*.png (11 inland cards) | 48x48 | amethyst deceiver, bitter oyster, black trumpet, bleeding tooth, cauliflower, devil's fingers, giant puffball, Grumpus, lobster, phoenix oyster, wine cap (art #76-78) | everywhere |
| mine-rack.png | 480x270 | stand-in until ChatGPT art (request #103) | mine close-up background |
| grow-bottles.png | 324x60 | 6 frames of 54x60, same order as grow-bags; stand-in (#104) | mine bottles |
| enoki-stages.png / nameko-stages.png | 240x60 | pins, babies, ready, too late; stand-ins (#105) | on bottles |
| mush-enoki / -nameko / -porcini / -morel / -false-morel / -captain-pinchworth / -old-mother-mossy .png | 48x48 | stand-ins (#106, #107) | catalog, basket, field guide |
| ui-care.png | 40x20 | 2 frames of 20x20: water droplet (Mist), fan blade (Fan) | Mist and Fan buttons on the grow screen, "needs water" and "needs air" badges in Your Kits (art request #102) |
| map-pig.png | 240x24 | 10 frames of 24x24: down 2, left 2, right 2, up 2, rooting, chewing | map: the truffle pig (art #99) |
| map-homebarn.png 72x72, map-pen.png 48x24 | | | map: home pig barn and grove pen (art #100) |
| mush-oregon-white-truffle / -oregon-black-truffle / -black-truffle / -white-truffle.png | 48x48 | | catalog, market (art #101) |
| mine-rack.png | 480x270 | | mine close-up background (art #103) |
| grow-bottles.png | 324x60 | 6 frames of 54x60, same order as grow-bags | mine bottles (art #104) |
| enoki-stages.png / nameko-stages.png | 240x60 | 4 frames of 60x60: pins, babies, ready, too late | on mine bottles (art #105) |
| mush-enoki / -nameko / -porcini / -morel / -false-morel / -captain-pinchworth / -old-mother-mossy.png | 48x48 | | catalog, market (art #106, #107) |
| cave-chamber.png | 480x270 | ledge tops at y=170, middles at x=49, 123, 197, 271, 345; tunnel mouth at x=430 | the deep chamber (art #110) |
| doorbell-doug / captain-pinchworth / grumpus / puffball-mcgee / old-mother-mossy -stages.png | 180x60 | 3 frames of 60x60: tiny, half grown, full size and awake | growing in the deep chamber (art #111) |
| product-oil.png | 48x48 | | truffle oil at the cannery and lodge (art #109) |
| map-lamp.png 24x48, map-terrace.png 72x48, map-ferry.png 96x48, map-bunting.png 96x24 | | art requests #121, #122 | map: Saltmere's harbour |
| map-lighthouse.png / map-lighthouse-lit.png | 48x96 | dark, then lit (art request #123) | map: Saltmere |
| map-folk.png rows 13 to 16 | 12 frames of 24x32 each | Pilar, Otto, Mina, Bastian: art request #124 | map: Saltmere's visitors |
| island-sprouts.png | 96x24 | 4 frames of 24x24: pearl oyster, wine cap, shaggy mane, pink oyster | the mushrooms you plant on Hush Island (art request #125) |
| map-boat-old.png / map-fishingboat.png | 72x36 | | the leaky boat on the Port Bellows dock before it's mended; a fishing boat at Saltmere (art request #126) |
| puzzle-doug.png | 150x30 | 5 frames of 30x30: floor, darker floor, rock, peg, jar | Doug's sliding puzzle (art request #127) |
| puzzle-boat.png / puzzle-crate.png | 336x90 / 40x40 | deck line at row 58, mast in the middle | Captain Pinchworth's puzzle (art request #128) |
| puzzle-gears.png | 252x36 | 7 frames of 36x36: wooden, mill, green, and red gears, peg, rock, fan | Grumpus's puzzle (art request #129) |
| puzzle-fortunes.png | 256x32 | 8 frames of 32x32: sun, moon, miner, crow, finds, loses, lantern, coin | Mother Mossy's puzzle (art request #130) |
