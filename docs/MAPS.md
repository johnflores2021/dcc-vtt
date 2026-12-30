# 🗺️ Maps: the library and the generator

Shared by the table app and the game. This is what holds now; the older looks and which tool cut which sheet are in `docs/HISTORY.md`.

## 1. The library

- `maps/` is a **read-only library**: the app imports a map onto the board being edited; maps are added or removed in the repo, not from the app. Saved, already-set-up boards are separate (`boards/`), with several versions of one battle map allowed.
- This repo is public: no licensed map art.
- Reset to start restores Mob positions and door states, returns crawlers to their start squares, and covers the fog again except what crawlers see right now. A new map also washes away old blood.

## 2. The generator (`1564-dungeon-generator.js`)

- Same seed + settings = same map. Rules and walls come from the same map data, whatever the art.
- **Only the Stone dungeon is worked on** (plus the game's own quarters, `docs/GAME.md`). Caves, Sewer, Office, Hellfire and Frozen are shelved (`GEN_OPEN_BIOMES`, v.0481, GM): their art and code stay; spend no work on them unless the GM brings one back.
- **Plain ground (GM):** the floor is one unbroken texture with no painted rubble, pillars or stickers (`GEN_PLAIN_GROUND`). Real 3D objects instead.
- The entrance is a roomy early room with 6 start spots (`genStartSpots`). No Mobs start there unless ⚔️ Ambush start is on.
- **Every room is furnished** to about 30% of its squares, never over 42% (`dressFill`), and **every other room gets one kind of Mob**, as many as there are crawlers, give or take one (`genPopulate`; four with no crawlers). Never Bosses or NPCs. Mobs start out of sight of the start spots where the room allows. An Arena counts as one room.
- Generate and Reroll replace the Mobs it made (`genMob`) and keep the ones placed by hand.
- Battle maps never get a saferoom.
- Layouts: Dungeon, Caves, Maze, Dungeon + caves, Arena, Two big rooms (`genBig`). Longest hallway: 10 = scattered as before, lower = rooms grown off each other (`genPacked`), 1 = just a doorway. Rooms are at least 5x5. Sliders a layout ignores are greyed out (`GEN_UNUSED`); retired sliders keep fixed values (`GEN_FIXED`).
- **Rooms have a purpose (`1587-room-dressing.js`):** each theme is a named `DRESS` entry using `put(name, x, y, turn)`. A new kind of room is one more entry. Ways in stay clear and connected; chests go last, against a wall away from the ways in. A theme gets less likely each time it's used on a map.
- **Water** is one painted sheet per pool from the GM's seamless picture (`genWaterSheet`, `genPoolPatches`, `genFillPic`): flat against rock, ragged on open floor. The water you see is the water the rules use. No round puddles (GM): sheet puddles 1-5 are marked `"kind": "round"` in Stone's manifest; re-cutting that sheet wipes the mark, so put it back.
- **No treasure on the floor (GM):** Treasure Chest objects instead. In the table app nothing opens one yet; the GM hasn't set the rules.
- Doors aren't painted into the picture: `1566-gen-doors.js` draws each from its real state, under the fog. Wall torches: about 3 per 4 rooms, only the GM's four (`GEN_TORCH_ONLY`), light sitting on the flame.

## 3. Gemini art for maps

- Tile sheets: 5x4 on magenta, straight overhead, flat light, cut with the scripts in `tools/` (each script's header says how) into `assets/tiles/THEME/` with a `manifest.json`.
- Seamless floors and rock: `tools/add_texture.py IMAGE THEME floor|rock`.
- Gemini often swaps the last row's pieces: check every label by eye after cutting.
