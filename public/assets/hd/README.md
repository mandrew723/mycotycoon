# Sharper pictures (not pixel-snapped)

Some pictures need more detail than the 48x48 pixel art gives, so the game uses ChatGPT's big versions here
(Andrew, 20 Dec: the mushroom ID puzzle needs higher-resolution pictures).

How they are made: take the `__big.png` from `art-direction/inbox/` (drawn on magenta #FF00FF), remove the magenta
(edges blended, not hard-cut), and shrink each frame to 192x192. Pure-magenta specks inside a drawing (e.g. on the wine cap's rim) are filled with the colour around them, not cut out. Same frame order as the matching file in `../pixel/`.

| File | Size | Frames | Used for |
|---|---|---|---|
| id-undersides.png | 960x192 | gills, ridges, pores, teeth, smooth (#80) | ID puzzle "What is under the cap?" picture tiles |
| id-habitat.png | 384x192 | on wood, on the ground | ID puzzle "Where did it grow?" picture tiles |
| id-flipside.png | 5184x192 | the 27 wild mushrooms turned over (order in ../pixel/README.md; frames 10-21 from id-flipside-inland, #79; 22-26 from id-flipside-ridge, #108) | ID puzzle Flip it view |
| travel-signs.png | 552x920 | one row per town (Port Bellows, Saltmere, Fernhollow, Hollis Bend, Cinder Ridge), unlit then lit, 276x184 each | the travel map's town signs, drawn at half size |
| travel-island.png | 216x120 | the island that appears once all five made-up mushrooms are grown (art #113) | the travel map, drawn at half size |

The small pixel versions in `../pixel/` stay as a fallback.
