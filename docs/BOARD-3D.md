# 🧊 The 3D board: rules for how things are drawn

Shared by the table app and the game. This is what holds now; how it got here, and which tool cut which sheet, is in `docs/HISTORY.md` (search it, don't read it through).

## 1. Ground rules

- **3D is the board.** It's the default on every screen; new visuals go into 3D only. The table app falls back to 2D when a browser can't load 3D and while ✏️ Edit is open. The game never falls back.
- **It's a second way of drawing the same state, never a second set of rules.** A 3D move or attack runs the 2D code (`moveRules`, `aimFire`, `deckMove`, the door icon's own click), with the same checks on the GM side.
- Stay in the browser with Three.js (`assets/vendor/three`). Make every renderer with `v25Renderer` and hand it back when its screen closes.
- **The laptop is the target.** A new look must also work, or have a cheap stand-in, on Light 3D, and a costly one needs a step in auto quality (`1583`).
- Every surface material goes through `v25Vis` (`{ plain: true }` for things fog doesn't dim), so fog, Light 3D and the cutaway all work.
- **Players never see more than their crawlers could:** effects are built in 3D only when both ends are in sight right now; torches and objects only show on explored ground; ask `shownDead(t)`, never `t.dead`.
- Things being tried out start switched on, with a per-device switch in ⚙️ Toggles.
- Never put a `//` note before other code on the same line (it once switched off the shadow saving).

## 2. Speed

- Shadows are worked out only when walls, doors, rock or lights change (`shadowsDirty`). Tokens never cast shadows (except in the game's Ultra). In the game each lamp keeps its shadow picture while you walk and draws it again only when asked (`shadow.needsUpdate`, 1618); on Ultra your torch renews every frame, standing lamps two at a time.
- The view draws every frame only while something moves (`V25.dirty`), about 15 times a second otherwise.
- Props that don't move are joined into one shape per picture (`v25JoinProps`, 1593). Aim for one texture and one draw call per object.
- **Light 3D (`1584`)**: torchlight painted once into a small light map; no live lights, shadow maps, relief, haze or glow. About 4x cheaper. Auto quality turns it on from step 2.
- The moving smoke fog and the wall cutaway are off by default (GM); a still sheet of mist (`v25Mist`) stands in for the smoke.
- Art rebuilt under the same file name must load through an address with the version in it (`dollURL`), or browsers show their old copy.

## 3. Walls, floor, doors, light

- Rock comes from the map's real walls (a fill from the start spots), never from re-running the generator.
- Walls are 1.5 squares high (`V25_H`): one square panel at the bottom, plain stone above, never stretched. Doors are 0.92 high with stone over them (wall-high in the game). About 78% plain stone; special panels scattered by square, same map = same walls everywhere. The four special panels are built in relief (`V25_RELIEF`, 1592). Looks only: bars and breaches aren't openings.
- Roof tiles: plain, special ones about 1 in 100.
- Heights: a 5 ft level is drawn 0.5 squares high (`V25_LIFT`). Anything on the floor must follow it (`v25Drape`).
- Torches (`v25TorchKit`): nothing of a flame shows above wall height (`V25_CAP`), and flames stay upright.
- Nothing glows on its own (no `emissive` on walls, doors, props, bases); figures are coloured by the light where they stand (`v25TokLight`), never darker than about 40% on players' screens.

## 4. Props and objects

- A new object is a small model builder plus one texture; a Gemini sheet shows the object's faces laid out flat on magenta. `tools/cut_parts3d.py` packs any 3x2 sheets into one texture and prints where each piece is.
- Sizes: a template's `fw` / `fh` is its size in squares, x / y its top-left. Always ask `objDims(o)` / `objCells(o)`, never `o.x, o.y` alone. `o.turn` (quarter turns) is how it faces.
- `flat: true` = a floor drawing that shares its squares. `V25_BACKED` = stands back to its wall. Moving parts go in `V25PM.live`. Other pictures for the same shape: `PROP_LOOKS` (1586).
- **Nothing overlaps (GM):** the generator spreads things out (`genSpread`), and a prop dropped on another slides to the nearest free square (`objSettle`).
- Traps: a new one is one more `V25_TRAP` entry (1588): add parts, return `pose(k, t)`.
- In the table app props never block movement or sight (half cover only); in the game they do (`docs/GAME.md`).

## 5. Figures

- **Mobs** use painted sheets in `assets/figures/NAME/`, listed in `assets/figures/manifest.json`. The folder is the Mob's type in lower case with dashes (`v25FigSlug`); `"h"` is its height as a share of a crawler's. Swarms keep their cloud.
- **Mobs in 3D (v.0631, GM: "start adding real 3d models of the mobs"; he likes how these look), the game only:** every Mob of the Bogbricks since v.0639 (and what wears their figure: Old Snapper, minions). `tools/build_beasts3d.py` (four legs) and `tools/build_bogbricks3d.py` (two legs with clothes and weapon, the Rayzer) make each from its painted side and top views (shape measured off them, both paintings laid on, outlines painted out) → `assets/beasts/`; `1626-game-beasts.js` moves them (`BEASTS`: `gait` on four legs, 'walk' or 'fly'; `BEAST_HITS` for the blows). A mini boss can have a model of its own under its own name (Captain Splatter: white cap; Count Coati: red coat, gold mask). Everybody not listed keeps the painted sheet, so add them one at a time. Aim for 4,000-7,000 triangles and one 1024 picture; look at every side and at bite, flinch and death before shipping.
- If a sheet is needed: 8 views in a row (S, SE, E, NE, N, NW, W, SW) on flat magenta, no labels, no pink or purple, optional TOP-DOWN below. Cut with `tools/cut_figure.py SHEET NAME --8`, or in the browser with `tools/cut_figure_browser.js` (`band` when the views differ in height, `haze` for painted smoke).
- Ask the GM what the book's art shows before designing a Mob. The book's text may guide a prompt in our own words; never copy it into this repo.
- No Health tint on 3D figures (GM); the red flash on a hit stays.
- **Crawlers** are real 3D bodies (`1594-body-3d.js`): `t.figure` picks sex, head, hair, clothes (`DOLL_KEYS`). Everything is cut from MakeHuman's one body (`tools/mh_fit.py`, `build_mh_body3d.py`, `build_mh_head3d.py`), one picture and one draw call per look.
  - What's covered isn't built (`dollLoad`). Keep a dressed crawler under 11,000 triangles (about 7,000-9,900 today).
  - Neighbouring pieces share exact edge points (a scenario checks). Slim with `slim()`, which never moves an open edge.
  - Hair and beards sit on the grid every head carries, never as free-standing shells.
  - Heads: brow pulled back (`eyebrows-trans-backward`), forehead a little forward (`forehead-trans-forward` ~.5), never `forehead-nubian-incr`.
  - No real brands on clothes (public repo).
- **Armor (`1595`, `tools/build_armor3d.py`)** is looks only; no rule reads it. An item's `armor` field picks the look (empty = from its name, 'none' = don't show). Keep `CELL` and `ARMOR_CELLS` the same.
- **The game's crawlers look richer (v.0638, GM: "jazz up the character models and hair and armor"), the game only:** `tools/build_fig3d.py` makes its own set from the table app's armor, hair and clothes → `assets/bodies/game/` (run it again after changing any of those tools): belts, cowls, a surcoat, pouches, locks of hair, wear and dirt. `1632-game-figures.js` lights them: darker where parts close in on each other, relief from the picture, steel and hair that shine. A new armor piece that isn't of its look's own material gets a line in `FIG_PIECE`. Heads are 12% smaller than the table app's. Common cloth is a plain brown robe (`rough`, GM: "just be a brown robe"); the starry one is for Bronze and up.
- **Held and worn gear (`1596`, `tools/build_gear3d.py`)**: a new one is one more `Thing` plus a `GEAR_NAMES` entry. Shields go on the left arm, bows in the left hand. Colours: an item's `dye`, else its name (`ARMOR_DYES`).
- **Test Dummy (GM):** every new wearable or held 3D piece is added to the Test Dummy in `crawlers/roster.json` in the same change.

## 6. Clicks and effects (table app)

- Only a still click counts; a drag moves the camera. Rings: cyan picked up, gold selected, orange target, red can be hit.
- Doors: a click on the panel, or an open doorway's floor, is handed to that door's 2D icon. A token in front of it is picked first.
- Spell and weapon effects (`1581`) start and land at the same moments as their 2D versions (`FXI`, `dmgImpactMs`, `dynTimes`), so everything timed to them lines up. An effect 3D draws is skipped by 2D.
- 2D floor marks (plans, blast squares, blood) are copied onto one picture on the 3D floor (`1580`).
- Still 2D only: ✏️ Edit and its tools, painted water on library maps, placed wall skins and prop doors.
