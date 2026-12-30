# History: how the 3D board and the generated maps got here

**Not rules, and don't read it by default.** These are the old `CLAUDE.md` notes, word for word, up to v.0621: why something looks the way it
does, which tool cut which sheet, what was tried and dropped. Search it for a version, file or art name when you need that. What holds now is in
`docs/BOARD-3D.md` and `docs/MAPS.md`; where they differ, those win. Don't add to this file: git has the history from here on.

## The 3D board (v.0475 to v.0564)

- **🧊 2.5D board (v.0475, GM: first test).** Direction (GM, Dec 2026): the 3D board is the future of the app. Players use laptops,
  so phones are low priority: 3D becomes the default on every screen (GM, TV, decks), with 2D kept only as a fallback and for
  ✏️ Edit until 3D covers it. While 3D is in progress, new visuals go into 3D, not the 2D board. Stay in the browser (Three.js);
  a game engine (Unity/Godot) is for the later real-time DCC game, not the VTT.
  Details: `1578-board-25d.js`, drawn by the graphics
  card with Three.js (`assets/vendor/three`, MIT). Shift+D or ⚙️ Toggles → 🧊 2.5D board switches the screen you're on (remembered per
  device, so a TV window on the same PC follows). It's a second way of drawing the same state, never a second set of rules:
  map picture as the floor, rock raised as blocks, closed doors as panels, tokens as standing miniatures that glide, torches as
  flickering lights with shadows. Since v.0503 tokens can be selected and moved in 3D (below); every other action still happens
  on the 2D board or the side panels.
  v.0477 (GM): rock is found from the map's real walls (a fill from the tokens and start spots that never crosses a wall; what it
  can't reach is rock), never by re-running the generator (old or hand-edited maps didn't match and buried tokens); maps whose
  walls aren't on grid lines get raised wall lines instead. v.0537: on generated maps the start spots decide what is floor; a token
  standing in rock only opens its own squares (it used to turn all the rock, and its roofs, into open floor). Fog on players' screens is soft shading by square (`v25Vis`: unexplored
  dark, explored-but-unseen dim, in sight full), never black boxes. The 3D view's mouse and wheel events stop at its own layer,
  so the 2D board's drag handlers can't grab the mouse (left-drag turns, right-drag slides, wheel zooms).
  **New 3D test features are on by default (v.0479, GM):** anything being tried in the 2.5D board starts switched on, with a
  per-device off switch in ⚙️ Toggles, so the GM sees it without hunting for it.
  💨 Smoke fog (v.0479, GM picked the painted-smoke option): three see-through noise layers just above the rock tops, thick over
  unexplored ground, a thin haze over explored-but-unseen, none in sight; GM sees it at half strength. Every layer stays above the
  rock (a lower layer hides inside rock but not over floor, so unexplored rooms would show through). Unexplored ground stays solid
  dark underneath on players' screens. While there's smoke the view draws ~30 times a second when idle.
  🚪 3D doors (v.0480, GM art): a closed door's panel wears the GM's door sheet (`tools/cut_door3d.py SHEET THEME` →
  `assets/tiles/THEME/door3d_{front,back,left,right,top}.webp`): front and back on the two sides, hinge and lock edges on the
  ends, top edge on top; one door per square in wider doorways. Stone's set serves every biome for now.
  🧱 3D walls (v.0482, GM art): every rock face that looks onto floor wears one of the GM's square stone panels
  (`tools/cut_wall3d.py SHEET THEME` → `wall3d_{stone,bars,breach,alcove,rings}.webp`), one square wide and the full wall height
  (GM: square panels, so bricks keep their shape). ~78% plain stone, the four special panels scattered by square and side
  (`V25_WALL_KINDS`; same map = same walls everywhere). Look only: bars and the breach aren't openings.
  v.0483 (GM: not a fan of the rock tops): the wall tops wear the GM's matching roof tiles (`cut_wall3d.py SHEET THEME --roof` →
  `roof3d_{stone,bars,breach,vault,rings}.webp`), one per square, stitched edge to edge; plain stone except each special tile about 1 in 100 (v.0485, GM), scattered
  the same way. The rock box keeps only its sides (its top is an invisible material).
  🪙 Token bases (v.0486, GM art): `tools/cut_base3d.py SHEET THEME` → `base3d_{stone,wood,runes,grate}_{top,rim}.webp`; disc on top,
  rim strip round the side. Crawlers carved stone, Mobs iron grate, Bosses ancient runes, anything else iron-bound wood
  (`V25_BASE_OF`, Claude's pick). Friend/foe colour kept as a blue/red glow ring on the floor round each base.
  🧍 Figures (v.0487, GM: "model Cody"): a crawler with a sheet in `assets/figures/NAME/` (listed in `assets/figures/manifest.json`)
  stands as a full-height painted figure instead of the portrait card. `tools/cut_figure.py SHEET NAME --8` cuts an 8-direction
  sprite sheet (S, SE, E, NE, N, NW, W, SW in a row, each the figure facing that way seen from the south); the view shown is the
  one matching how the figure looks from the camera. A 3-view sheet (front, side, back) also works. Facing is look only, per screen:
  the way the figure last moved, south to start. (Health tint removed in v.0538.) Cody has one.
  v.0488 (GM): animated figures. `tools/cut_figure_gif.py GIF NAME` cuts an animated 8-direction sheet (same layout) into one
  frame strip per direction (`anim_*.webp`, manifest "anim": frames, ms, size); the figure plays the loop (each token starts at
  its own point in it), pixel-crisp. v.0489 (GM): animation skipped for now; Cody is back on his still sheet (the code and tool
  stay). Next sheets come from Gemini on flat magenta, no labels or guide lines (the white fringe was hard to cut cleanly); the figure
  cutters need magenta support added when the first one arrives.
  v.0490: `cut_figure.py` reads the background from the sheet's border: a flat colour (magenta) is keyed out with the outline's
  blend cleaned; white still works. An optional TOP-DOWN view under the row is cut as `top` and shown, lying on the base and turned
  to the figure's facing, when the camera looks within ~25° of straight down; about the size of the base (v.0492, GM: they were comically big).
  v.0491 (GM: the painted floor shadow under the feet looks meh): the cutter drops it (the key colour darkened, in the bottom of each
  view; all round the top-down view). The whole party has figures: Cody (mage), Alyssa (winged paladin), Frank (swamp gunslinger),
  David Rang (rogue, folder `david`), Donny (forest ranger). Sheets: 8 in a row on flat magenta, optional TOP-DOWN below.
  v.0518 (GM: that sheet was Karl, David had no picture): the `david` folder is now `karl` (a crawler named Karl gets it); David
  Rang shows his portrait card until his own sheet comes.
  v.0515 (GM: more accurate crawler sprites, one at a time): figures are being redone to show each crawler's current equipped gear
  from `crawlers/roster.json` over street clothes. Cody first: Wizard Cloak (grey, hood down), Sword Cane in staff form, tragus clamp;
  T-shirt, jeans, sneakers (source `assets/skin/source/gemini-cody-v2.webp`). Cut in the browser like `cut_figure.py --8` (no
  Python that day), plus a stronger magenta clean-up: any magenta-tinted pixel in the figure is pulled toward grey (fine for
  figures with no purple of their own; ask for no purple/pink in the prompt).
  v.0516: Alyssa redone the same way: Baseball Helmet, red Cloak of the Str, Club (right hand), the round hand-emblem Shield
  (left arm), Sneakers of the Swolbard, olive T-shirt and joggers; no wings (she's Human and no gear gives wings; GM can ask for them
  back). Source `gemini-alyssa-v2.webp`. Cut rules refined for her: the magenta clean-up only works on a 4 px outline band and
  takes the key's share out of red and blue (so a red cloak keeps its colour), and the floor-shadow remover only takes strongly
  magenta pixels (light sneakers with a pink cast were being cut away). Use these refined rules for the next crawlers:
  `tools/cut_figure_browser.js` (how to run it is in its header).
  v.0517: Frank redone the same way (cut with that tool): Acruba Bush Hat (croc-tooth band), Croc Skin Bandolier, Flintlock of
  the Gator (croc-jaw muzzle, right hand), Flintlock of the Deathroll (twisted dark barrel, left hand), Hawaiian shirt, cargo
  shorts, hiking boots; the old sheet's long rifle is gone (he doesn't own one). Source `gemini-frank-v2.webp`.
  v.0519: David Rang's first real figure (`assets/figures/david`, source `gemini-david-v2.webp`). Nothing equipped in the roster,
  so business casual from his backstory (Office Drone), empty hands in a light fighting stance (Unarmed Combat). No picture of him
  existed, so his look was Claude's pick (GM asked): messy sandy-blond hair (Gemini drew it brown), stubble, round wire glasses.
  The cutter also strips magenta from every visible pixel now (the soft edge's outer pixels and magenta caught between fingers
  showed as a purple rim); Cody, Alyssa and Frank were re-cut with it.
  v.0520: Donny redone (the last of the party): Enchanted Cloak of the Freeman (green, hood down), Chest Armor (brown leather vest),
  Gloves of the Bomb Tech (scorched work gloves), Tactical Eye Patch, the Plain Ole Bow (left hand, fuse cord at the grip), a quiver
  with one dynamite arrow; grey-green work shirt, cargo trousers, hiking boots. Old sheet's goggles and spiked pauldron gone. Gemini
  put the patch on the other eye in the west view; re-roll the sheet if that bothers the GM. Source `gemini-donny-v2.webp`.
  v.0521 (GM: Mob figures next): Mobs are done in the order they appear on the GM's saved Prickly Pack Alley board (Barflie,
  Canidna, Pack Rat, Homogenous Humors; swarms keep their cloud). Barflie first (`assets/figures/barflie`, source
  `gemini-barflie.webp`): a beer-gut drunk with a housefly's head and wings, table-leg club and beer bottle. The book's art
  couldn't be viewed (no PDF renderer on the GM's PC), so the look is Claude's, from the name and stat block; the GM can
  correct it. Gemini's see-through wings came out pale and solid after cutting, which reads fine; its top-down view is
  really a front view from above.
  v.0522: Canidna (`assets/figures/canidna`, source `gemini-canidna.webp`): a feral dog with an echidna's quills (Claude's look
  from the name and Spike Ball; GM can correct). New: a manifest entry's `"h"` is the figure's height as a share of a crawler's
  (Canidna 0.55), so animals aren't person-tall; `v25FigTex` draws the view that much lower on a wider canvas, and damage
  numbers / spell aim points use `o.figH`. The browser cutter now takes row views at least half as tall as the tallest
  (a low animal is under a quarter of the sheet). Thin quill tips keep a faint red edge from the magenta (reads as blood).
  v.0523: Pack Rat (`assets/figures/pack-rat`, `"h": 0.4`, source `gemini-pack-rat.webp`): a cat-sized mangy rat with a
  bundle of stolen junk tied on its back (Claude's look). Its tail curls below its feet in some views, so it was cut with
  `cutFig(url, prefix, { band: true })`: every row view keeps the sheet's own scale and placement (one shared height band)
  instead of each being stretched to fill the picture. Use `band` for any sheet whose views differ in height. The Pack Rat
  swarm keeps its cloud. Bestiary note: the "Pack Rats" entry has the Homogenous Humors' stats (import mix-up, check p.32).
  v.0524: Homogenous Humors (`assets/figures/homogenous-humors`, `"h": 0.75`, source `gemini-homogenous-humors.webp`, cut with
  `band`): a floating ball of the four humours marbled together with one evil eye, hovering on drips of ooze (it flies). Claude's
  look from the name and stat block. That finishes every Mob on the Prickly Pack Alley board (swarm aside).
  v.0525 (GM: Bogbricks next): Scat Thug (`assets/figures/scat-thug`, `"h": 0.6`, source `gemini-scat-thug.webp`, `band` cut):
  an upright raccoon thug (GM: in the book's art they're raccoons) with a bone-tipped spear, a dung pellet, rope belt, snare and
  pouch. Still to do in Bogbricks: Gobblin' Gators, Trash Princess, Riff Roughers, Rayzer, Hide-Hitter Crib Daddy (Boss).
  Petite Mobs ≈ 0.6 h. Ask the GM what the book's art shows before writing a Mob's prompt (Claude can't open the PDFs here).
  v.0526: Gobblin' Gators (`assets/figures/gobblin-gators`, `"h": 0.45`, source `gemini-gobblin-gators.webp`, `band` cut): a
  half-size alligator on stubby legs with full-size gaping jaws, from the Toolkit's description (GM's Toolkit, Bogbricks Mobs).
  Book descriptions can now be read: the Toolkit PDF's text streams unpack with .NET's DeflateStream (no renderer needed; the
  art itself still can't be seen). Use the text only to write prompts in our own words; never copy it into this repo.
  v.0531 (GM: fix the Bogbricks bestiary gaps): checked every Bogbricks entry against the Toolkit (pp. 18-27); stats all matched,
  attacks didn't. Added the missing Gnawtria (p. 18; bite Armor-Piercing, Swim), Riff Roughers' Cutlass, the Trash Princess's
  Seduction (the book has the target make a free INT Stat Check vs 14 instead of an Evade; the app rolls it as an Evade, so the
  entry carries a ⚑ warn) and her Thunderclap's 10 ft push-back as a note (no push-back rule in the app yet), and the Rayzer's
  Magic Missile now reaches Line of Sight (range 1000 + tag, as crawlers' Magic Missile).
  v.0532 (GM: remove it): the stray "Pack Rats" entry (an import copy holding the Homogenous Humors' stats) is gone; "Pack Rat" is
  the real one (checked against p. 32, as are the Humors, whose review flag went with it). Boards and encounters used "Pack Rat".
  `tools/site-build.ps1` (the GM's no-Python build, outside this repo) now rebuilds the @@json data blocks too.
  v.0527: Trash Princess (`assets/figures/trash-princess`, `"h": 0.6`, source `gemini-trash-princess.webp`, `band` cut): a female
  raccoon (the book: female Scat Thugs) in a garbage-bag gown with a newspaper frill, bottle-cap crown and stained gold cape,
  lobbing a rotten fish, a leaking trash-bag purse on her arm. Outfit is Claude's pick; no pink/purple so the keying stays clean.
  v.0528: Riff Roughers (`assets/figures/riff-roughers`, `"h": 0.8` (the book: ~4 ft, a foot taller than Scat Thugs), source
  `gemini-riff-roughers.webp`, `band` cut): a coatimundi-headed swashbuckler in a faded navy frock coat, mustard waistcoat and
  tricorn with a cutlass. The sheet's little green breath wisps were loose specks, so the cutter left them out.
  v.0529: Rayzer (`assets/figures/rayzer`, `"h": 0.7`, source `gemini-rayzer.webp`, `band` cut): a flying stingray with two
  eyestalks, mottled grey-green on top, its long barbed tail hanging down to the base so the body floats (the way to show a
  flier with a standing figure). Gemini drew the front view from below, so from the front it shows its pale belly.
  v.0530: Hide-Hitter Crib Daddy, the Bogbricks Boss (`assets/figures/hide-hitter-crib-daddy`, no `"h"`: crawler height (Medium),
  source `gemini-crib-daddy.webp`): the book's oversized raccoon in a blue fedora and red tie and nothing else, big claws, a
  drumstick in each paw. His drum kit (a weapon rack in the rules) isn't on the figure; it could be its own 3D object later.
  Cut with `{ band: true, haze: true }`: the new `haze` option keys out see-through smoke painted over the magenta (his stink
  haze left mauve smudges). That finishes every Bogbricks Mob that's in the bestiary.
  🧍 **Real 3D crawler (v.0550, GM: "test out a 3d crawler", wrapped in art, "so we can add armor later"; `1594-body-3d.js`)**: one shared jointed body
  (`assets/figures/body3d.json`: tubes made of rings, plus bones; ~3,300 triangles, one draw call) for every crawler, wrapped in one picture per
  crawler (`assets/figures/NAME/body.webp`, each tube unrolled in its own patch). Cody is the test, baked from his painted sheet by
  `tools/bake_body3d_cody.py`; the others keep their sheets. Things worn or held are more parts in the same list on the same bones (`bodies.NAME.wear`:
  Cody's cloak and cane), so armour made once fits everyone; choosing parts from equipped gear isn't built yet. Turns, walks when moving,
  breathes. Coloured by `v25TokLight` like the figures, plus cheap shading towards the strongest light, the same on Light 3D. ⚙️ Toggles → 🧍 3D
  crawler (on by default); 👥 puts the test body on everybody as a speed test (off by default: it hides who's who).
  🧍 **Made-up 3D figures (v.0552, GM: a "paper doll", players' "custom crawlers", male and female, faces, hair, facial hair, clothes)**: `t.figure = { sex, head, skin,
  hair, beard, hc, top, tc, bottom, bc, shoes }` (numbers; order and counts in `DOLL_KEYS`, 1594), on Cody's skeleton, all from the GM's sheets (`assets/skin/source/gemini-*`):
  one look = one picture and one draw call. Clothes' pictures are the GM's sheets (`tools/build_clothes3d.py`: drawn on a flat green mannequin, front and back; plain grey ones can be dyed). No real brands: the
  sneaker's logo was painted out (public repo). Chosen on the GM's crawler sheet (Overview).
  **One real body (v.0560, GM: "wire up the body top to bottom … mostly seamless"; "scrap the old hair models … the ones we arent using anymore")**: everything is cut from MakeHuman's one person (public domain,
  `makehumancommunity/mpfb2`), fitted to our skeleton by `tools/mh_fit.py`: `build_mh_body3d.py` (body, hands, a gripping fist, and every top and bottom as that body pushed outward, so sleeves, hips and hems have no
  joins) and `build_mh_head3d.py` (6 men, 5 women, 4 hairstyles, 6 beards; a new face = one line in `WHO`). Hair and beards are distances from a grid every head carries, so one style fits all. The stitched heads, drawn hair
  and beards, tube bodies and their tools and sheets were deleted (in git before v.0560). Only cape, cane and shoes are still tubes.
  **What's covered isn't built (GM: "hide the hidden parts … to reduce the load on the pc")**: skin under clothes, hair and shoes is left out in `dollLoad`; armour must do the same. Dressed crawlers are ~7,000-9,900
  triangles (12,520 before): keep them under 11,000. Neighbouring pieces share exact edge points (a scenario checks): slim pieces with `slim()`, which never moves an open edge.
  The party (Cody, Alyssa, Frank, David, Donny) stand as these by default (`DOLL_PARTY`, GM: "use the new models for his character … the same for the other crawlers"); Painted art on their sheet brings the painting back. Still missing for them: helmet, hats, eye patch, glasses, shield, club, guns, bow, bandolier.
  v.0555 (GM: "more like a cape than a cloak so its easier to do other armor pieces with it"): the cape hangs from the shoulders down the back, clear of the chest and arms, and shows only while the Cape slot is filled (`dollCape`).
  v.0557 (GM: "is there a better source … than gemini"): heads became real 3D shapes instead of stitched drawings. Armour candidate: Quaternius' modular outfits (CC0; the GM has to download them).
  v.0558 (GM: "a bit of a caveman forehead"): keep MakeHuman's brow pulled back (`eyebrows-trans-backward`) and the forehead a little forward (`forehead-trans-forward` ~.5); its plain young man slopes back over a heavy brow. `forehead-nubian-incr` stretches the skull: don't.
  v.0559: figure files load through `dollURL` (the version is in the address), so a rebuilt head or body shows at once instead of the browser's saved copy. Any art rebuilt under the same name needs this.
  v.0561 (GM: scalp showing through the long hair): long hair is on the head grid like every other style, hanging from ear height to the shoulders; a new long style must do the same, never a free-standing shell.
  🛡️ **Armor on the figure (v.0562, GM: "cloth / leather / mail / plate"; `1595-armor-3d.js`, `tools/build_armor3d.py`)**: what's equipped in Head, Torso, Arms, Legs, Feet and Gloves shows as one of four looks, freely
  mixed. **Look only, no rule reads it.** An item's `armor` field picks it (empty = from its name, 'none' = don't show); an item that's neither (Baseball Helmet, Sneakers) changes nothing until it gets its own piece. Built by
  `python tools/build_mh_body3d.py MPFB2 NODE_FOLDER armor`: the body pushed outward like the clothes, plus shaped helms, shoulder caps, skirts, boots, cuffs; one helm fits every face; all pictures painted in code. Each slot has a fixed place
  in the picture (`CELL` / `ARMOR_CELLS`, keep the two the same).
  **Test Dummy (v.0562, GM: "a test crawler that is saved that you add each new item to")**: in `crawlers/roster.json`, carries one of every wearable piece the figures can show. **Every new wearable or held 3D piece gets added to it in the same change.**
  ⚔️ **Held and worn gear (v.0563, GM: "use existing gear and art to make the gear the characters already have look correct and function"; `1596-gear-3d.js`, `tools/build_gear3d.py`)**: what's in the hands shows (a plain
  one of its kind for every weapon, by its Attack Skill, else its name), plus eye patch, bandolier and a quiver with a bow. The party's own pieces look like their painted sheets; the hand shield is the GM's drawing itself. Shields go on the
  left arm and bows in the left hand whichever slot they're in. `armor` on a hand item overrides its look. Held things are made once, upright round the right fist, and mirrored for the left; a new one is one more `Thing` there plus a
  `GEAR_NAMES` entry. Hats are head-only armor looks (5 ball, 6 bush).
  🎨 **Armor colors (v.0563, GM: "a large amount of random armor other than maybe color changing")**: an item's `dye` (a number in `ARMOR_DYES`), else a colour word in its name, else a magic item ("… of …", "Enchanted …") gets its own from
  its name; plain names keep the stock look. 🎲 Random armor in the Item Maker rolls piece, material and colour (no stats).
  Next: the crawler wizard's figure chooser, sword and shield variety.
  📦 Objects in 3D (v.0494, GM art): the GM's chest sheet (`tools/cut_chest3d.py SHEET THEME` → `chest3d_{lid,lidL,lidR,front,back,
  left,right,bottom}.webp`) is built into a chest model (box body + half-round lid) that stands for every Dungeon Loot Box object
  (`v25Objects`, turned by its place). New 3D objects follow this pattern: a Gemini sheet of the object's faces laid out flat,
  a cutter, a small model builder. Look only; the objects players get are unchanged.
  v.0495 (GM art): new Cover objects Wooden Crate, Iron-bound Crate, Barrel and Keg (`0320-objects.js`; half cover like the
  sarcophagus, in Stone's generator cover list), drawn in 3D from the GM's sheet (`tools/cut_props3d.py` → `prop3d_*.webp`,
  `v25PropModel`): crates as boxes, the barrel upright with a gentle bulge, the keg lying down.
  v.0496 (GM art): Stone Pillar, Round Column, Broken Pillar and Broken Column (same: Cover objects in Stone's cover list;
  `cut_props3d.py SHEET THEME --pillars`): full ones wall-high with their cap, broken ones ~0.6 high with a see-through jagged
  break and a rubble core inside. Objects don't block movement or sight in the rules (only half cover): making pillars, crates
  and barrels block would be a GM ruling.
  ⚰️ Coffins and sarcophagi (v.0539, GM art, "not too many faces"): Wooden / Open Coffin, Stone / Open Sarcophagus (Cover objects, one square, half cover;
  `1585-board-25d-coffins.js`): `tools/cut_coffin3d.py SHEET THEME NAME` packs a 4-piece sheet (lid, long side, short end, inside) into
  one texture, one draw call each; the open one is really hollow, its lid leaning on it. The knight on
  the lid and the skeletons are raised shapes.
  🪑 Furniture (v.0540, GM art; `1586-board-25d-furniture.js`, `tools/cut_furniture3d.py`): Table, Desk, Chair, Stool, Bookshelf, Cabinet, one texture, one draw
  call each; still the movable barricade objects. Shelves and desks stand flat against a wall beside them, chairs face their table. Claude's call: furniture size 3+ is half cover, chairs and stools aren't.
  🧱 Walls in relief (v.0548, GM: 3D effects on the alcoves and bars; `1592-walls-in-relief.js`): the four special panels are built from the same pictures
  (`V25_RELIEF`, points in picture pixels): alcoves and barred cells are recesses about 0.3 deep behind raised stone surrounds, breaches have loose stones,
  rings hang off their plates. A rock block with a recess stops short on that side. One mesh per picture for the whole map. Still look only. The 🔪 cutaway uses flat panels.
  ⚙️ Machines and alchemy (v.0547, GM art; `1591-machine-props.js`): Boiler, Gear Machine, Control Panel, Pipes, Cauldron, Alchemy Still, Brick Furnace, Alchemy Circle.
  New part sheets: `tools/cut_parts3d.py` packs any 3x2 sheets into one texture and prints where each piece is. Moving parts go in `V25PM.live` (stepped
  whenever the board draws, never forcing drawing). `flat: true` on a template = a floor drawing that shares its squares. `V25_BACKED` = stands back to its wall.
  📦 Crate stacks (v.0545, GM; `1590-crate-stacks.js`): Crate Stack (1x1), Crate Pile (2x1), Crate Heap (2x2) from the existing crate pictures, four arrangements
  each by id (`v25StackCrates`), at most three meshes per stack; storerooms and corner piles use them.
  🎨 Looks (v.0544, GM art): the same furniture with another picture: `PROP_LOOKS` in 1586, a prop's `look` / `look2` (a long one's other half), a pick
  from its id if unset; rooms choose fitting ones, 🎨 in the prop's panel steps through. Bookshelves have seven, table tops (Table, Desk, Long, Banquet) seven;
  both sheets are cut by `cut_furniture3d.py` into the one 2048 px furniture texture.
  📐 Big props (v.0543, GM: bigger than one 5 ft square; `1589-big-props.js`): a template's `fw` / `fh` is its size in squares, x / y its top-left; always ask
  `objDims(o)` / `objCells(o)`, never `o.x, o.y` alone. Long and Banquet Table, Long Bookshelf, Great Sarcophagus, Great Pillar, Great Column, Big Crate, Vat, all
  from existing art. Claude's call: they can't barricade a door. ⟳ Turn in the prop's panel turns any prop.
  ⚠️ Traps in 3D (v.0542, GM art; `1588-board-25d-traps.js`, `tools/cut_traps3d.py`): all 13 library traps stand as models and play when they go off
  (`trap.sprungAt`; about 3.6 s), then stay sprung or reset if they re-arm. A new trap is one more `V25_TRAP` entry: add parts, return `pose(k, t)`.
  Players still only get a trap once it's spotted or sprung; the GM's unspotted ones have their faded icon floating above. Traps without a model keep the icon.
  **Nothing overlaps (v.0539, GM):** the generator moves Mobs off props, treasure, walls and each other (`genSpread`, only the ones that
  landed badly); a prop placed or dragged by hand onto another slides to the nearest free square (`objSettle`; Alt stacks it; traps may share).
  💡 Lighting pass (v.0497, GM: the 3D board didn't look convincing): figures and portrait cards are panels (`v25TokTurn`) coloured
  by the light where they stand (`v25TokLight`: map light + every light that reaches them through `clearSight`, torch-coloured,
  following the flicker; never below ~40% on players' screens, ~55% on the GM's, so pieces stay readable). Nothing glows on its
  own any more (no `emissive` on walls, roofs, doors, props, bases): less flat ambient, more hemisphere light, so shapes keep
  their form. Soft contact shadows under tokens, their feet and every prop (`v25Blob`), and dark fades where walls meet the
  floor (`v25WallAO`).
  🔥 Torches + glow (v.0498, GM): every placed light (not carried lights or a loot box's shimmer) shows an iron bracket to the
  nearest wall, a stick and a living flame in the light's colour (`v25Flames`, shader `V25_FLAME_FS`, follows the flicker; hidden
  by the same fog picture as surfaces, so unexplored torches never show). Glow (bloom) is our own small pass (`v25Draw`: board
  drawn off-screen, bright parts picked out, blurred at half and quarter size, laid back, then tone-mapped; no extra library).
  ⚙️ Toggles → 🔥 2.5D torch glow switches it per device, on by default; off draws as before. With glow on the smoke shader
  converts its colours to linear light (`uLin`). Next steps offered then (normal maps, taller walls with a cutaway, haze, sharper picture) came in v.0501.
  🔥 Built torches (v.0499, GM art + GM pick): the GM's wall-torch sheet (`assets/skin/source/gemini-torch3d.webp`) was first tried as
  a box wearing its six skins; it read as a painted cut-out, so after a side-by-side the GM picked building it from real pieces
  (`v25TorchKit` / `v25Torch`): the sheet's plank (`tools/cut_torch3d.py` → `torch3d_back.webp`, the only face used) on the wall,
  an iron arm, a round banded handle, an open iron cage with corner spikes, glowing crossed logs, two flame tongues among the bars,
  rising sparks and a smoke wisp. Iron and wood are shared merged shapes (few draw calls per torch). The 3D point light sits
  inside the cage (look only; rules keep the map's light spot) so the bars stand dark against the fire. Same fog hiding as before;
  lights away from walls get the torch without plank and arm. The camera can't come closer than 3 squares, so judge torch art
  from there.
  v.0500 (GM: lines of flames floating above the torches): fire never shows above wall height (`V25_CAP`: flame, sparks and
  smoke fade out just under the wall top; in the cutaway that space is solid ceiling rock, and flame tips from other rooms floated
  over the roofs in rows). Torches hang 0.12 lower so their flame fits. Flames and smoke stand upright (turn only round the
  vertical) with soft edges; each spark takes a new random path every loop and climbs about half as far (they made fixed streams).
  🏰 Taller walls + cutaway, haze, relief, sharp picture (v.0501, GM: "lets do it", all from existing art): walls are 1.5 squares
  high (`V25_H`; Claude's pick between 1 and 2 so overview cameras still see into rooms). The chosen panel stays at the bottom and
  plain stone panels stack above, cut off at the top, never stretched; doors (0.92), windows and pillars keep their own heights,
  and a stone lintel closes the gap over each doorway. 🔪 Cutaway (`V25C`, in `v25Vis`): whole rock squares in a band from the
  camera's focus toward the camera drop to a 0.32 stub, with a stone lid laid on each cut square (no hollow shells). Only squares
  that can actually hide the focus are cut (band length = room + wall height / tan of the camera's elevation); looking straight
  down it fades out; torches on a cut wall hide with it. 🌫️ Haze (`V25Z`): exact in-scatter from up to 8 torches nearest the
  focus, only in air under the wall tops, and on players' screens only torches a crawler sees right now. 🪨 Stone relief
  (`v25Bump`): normal maps worked out from the GM's own pictures when they load (light = raised, dark mortar = sunken) on walls,
  roofs, doors, lintels and the floor picture. ✨ Sharp picture: drawn at 1.5x (or the screen's own sharpness) and textures get
  full anisotropic filtering. Each is a ⚙️ Toggles switch per device, on by default (✨ costs speed on weak laptops).
  v.0502 (GM: the cutaway looked super weird, skip it for now): 🔪 wall cutaway starts OFF on every screen (new key `dccvtt.cut25d2`);
  the code and switch stay. Walls stay 1.5 high.
  🖱️ Playable 3D, part one (v.0503, GM picked "make the 3D board playable" as the next step): select and move in 3D
  (`1579-board-25d-play.js`). Only a still click counts (a drag still turns/slides the camera). Click a token: selected as on the
  2D board, and picked up (pulsing cyan ring) if it may move now; a cyan square follows the pointer; click a square to move there.
  A 3D move runs the 2D drop code itself (GM: `endPointer` → `moveRules`, Actions, spotting, travel time; deck: the same
  `deckMove` request, checked by the GM side), never its own rules. GM: Shift+click or right-click = target, Alt+click = place
  anyway, a Mob picked up in Declare plans its move. Deck: tap your crawler then a square; tap anyone else to inspect. TV: view only.
  The move area is the 2D drawing (`moveFieldDraw`) on a canvas laid on the 3D floor, faded by the fog on players' screens.
  Rings: cyan picked up, gold selected, orange target (deck: orange = inspected), red pulsing = can be hit by the attack being aimed.
  🚪 Doors in 3D (v.0504, GM pick): a click on a closed door's panel (or the stone over it), or on the floor of an open doorway
  when no token is picked up, is handed to that door's 2D icon (`#doorMarks .doorMk`, still on the page) as the same mouse
  event, so every door layer runs unchanged: GM left-click opens/closes, GM right-click opens the door settings; a deck tap opens
  the deck's door menu (reach, Step 4 and Action checks; the GM side checks the request). A token standing in front of a door is
  picked first. Hand cursor and the door icon's tooltip over doors. Fixed with it: the 3D doors' rebuild key counted the kind's
  length ('door' and 'open' are both 4), so opened doors stayed drawn shut in 3D since v.0480.
  ⚔️ Attacks in 3D (v.0505, GM pick): clicking an attack, Spell or heal icon still starts 1408's aiming (`aim`); in 3D every token
  it can hit gets a pulsing red ring and a dashed line from the actor, with a crosshair and the attack's tooltip, and clicking one
  calls 1408's own `aimFire` (same request, same GM-side checks). Picking a spot (💣 throws, 🌀 Puddle Jumper, 💡 Torch orb) reads the
  3D floor through `expBoardCell` (it read the hidden 2D board before, so 3D picks landed on the wrong square), with a square
  following the pointer and the picked spot marked. GM: a Mob declaration's 📍 Move to / 🎯 Aim pick works on the 3D floor too.
  Next part: combat effects in 3D.
  🧍 Mob figures (v.0506, GM: the sprite mechanic will cover all Mobs eventually): a Mob or Boss uses the figure folder named after
  its type, lower case with dashes (`v25FigSlug`: "The Bar Render" → `assets/figures/the-bar-render/`), so every Mob of that type
  shares it; a new Mob sheet is only art + a manifest entry. Swarms keep their cloud. (Its Health tint went in v.0538.)
  First one: The Bar Render (Claude's match for the GM's sheet of an old man with a molotov and a beer; rename the folder if it's
  meant for another boss). No Python on the GM's PC that day, so it was cut in the browser with the same magenta keying as
  `cut_figure.py`; source `assets/skin/source/gemini-bar-render.webp` (3×3 labelled grid: N NE E / SE S SW / W NW TOP-DOWN).
  🎆 Combat effects in 3D, first pass (v.0507, GM: "start moving stuff over and we can refine it over time"): `1580-board-25d-fx.js`
  shows the 2D effects in 3D as they are, nicer 3D versions to come one at a time. The 2D effect canvases (`#bloodLayer`, `#fxUnder`,
  `#bloodSpray`, `#fxOver`: blood, spell zones, buff auras, trails, hit bursts, the dynamite throw) are copied onto one picture
  on the 3D floor (~30 times a second only while something plays; fog-faded for players); damage numbers rise above the 3D
  figure's head; a hit shakes the figure and flashes it red; a death bursts into shards with a ring and a soft glow.
  v.0508 (GM pick: explosion and plan markers): the 2D board's `#overlay` picture (throw range, blast / splash squares, Mob
  declaration ghosts, paths, area templates, attack lines and name tags, selection line, unseen-attacker ghosts, orb and
  Puddle Jumper marks) is turned into an image whenever it changes and drawn on top of the same floor picture: same filtering
  as 2D, so players get no more. Left out: 1408's `.aimLine` (3D draws its own) and the GM's wall/light outlines (`geomSVG`,
  wrapped in `.v25geom`; the real walls show). A bang's blast area fades like 2D's (redrawn ~12 times a second while it fades);
  other 2D pulsing doesn't carry over. Not moved yet: elevation lift (markers lie at floor level).
  ✨ Real 3D spell effects (v.0509, GM pick): `1581-board-25d-spells.js` builds the spell-type effects as 3D pieces in the air,
  chest to chest (Magic Missile from the eyes): eye lasers (thicker with more Mana), lightning that re-forks every 45 ms, beams,
  bolts with a trail and a slight arc, bursts (soft billowing puffs, sparks, floor ring; the dynamite blast too), heals (motes
  spiralling up a fading column) and shields (a wireframe dome that pops in). Each uses its 2D instance's start and length (`FXI`)
  and reaches the target at the same point as the 2D drawing, so everything timed to the animation still lines up; misses veer
  past the target as in 2D. A claimed effect is skipped by the 2D drawing (no flat double). Players' screens: built in 3D only
  when both ends are in a crawler's sight right now, otherwise it stays the fog-faded floor copy.
  ⚔️ Melee and weapons in 3D (v.0510, GM pick), same file and same rules: slash = glowing swoosh round the target (cuts through at
  `dmgImpactMs`' 260 ms), bite = toothed jaws that snap shut at 300 ms, arrow = a modelled arrow on a gentle arc that sticks in
  and fades (a miss flies past), spit = green globs and a splat, gunshot = muzzle flash, smoke and a tracer bullet (shotgun
  pellets spread from `v.gun.shot`, timings from 1464's GUN_FLASH / GUN_HIT), melee miss = a grey whiff with a glint.
  🧨 The rest (v.0511, GM pick "Remaining effects"), same file and same rules: the dynamite throw (a modelled stick with a burning
  fuse lobs and tumbles, bounces on a miss, then flash, fireball, shock ring, embers, falling debris and rising smoke, on 1485's
  `dynTimes` so the bang lands when 2D's does), dirt clod (a lumpy clod rises from the floor, hangs over the caster, flies and
  bursts into chunks and dust), vortex (funnel and dark core, tendrils back to the caster), teleport (light pillars and a streak),
  summon (turning circle and star, spikes jutting up), aura (rune rings on the floor and at chest height) and every ranged miss
  the 2D board draws as the generic miss (a grey tracer past the target and the floating "MISS!" tag). Nothing is flat any more.
  🧊 **3D is the default board (v.0512, GM pick)** on every screen (GM, TV, decks; phones too): new key `dccvtt.view25d2`, on unless
  that device switched it off (Shift+D or ⚙️ Toggles → 🧊 3D board). `v25Follow` (1578, run after every board draw) picks the view:
  the GM screen drops to 2D while ✏️ Edit is open (its tools are 2D only) and comes back to 3D when Edit goes live. A browser that
  can't load 3D stays 2D. Filled in what 3D didn't show (`1582-board-25d-things.js`): items on the ground (`state.drops`) and
  objects with no 3D model (stairwell, sarcophagus, traps the GM sees, markers…) stand as their 2D icon over a soft shadow (GM
  click: a drop goes to its 2D icon's pick-up code, an object is selected; decks get the door-style hand-off); on players'
  screens only on explored ground, dimmed out of sight. The generator's puddles are painted into the 3D floor picture.
  Still 2D only: ✏️ Edit and its tools, painted water squares on library maps, placed props (wall skins, prop doors).
  ⛰️ Heights in 3D (v.0513, GM pick): the Height brush's squares (`state.fog.elev`) shape the 3D floor: each square of the floor
  picture at its own height, a stone cliff face (casts shadows) on every step (`v25TerrainGeo`, 1578). A level (5 ft) is drawn
  `V25_LIFT` = 0.5 squares high (v.0514, GM: taller; 0.3 before. A 15 ft ledge is wall height; true scale, 1, would out-top the walls). Tokens stand on the
  highest square under their base and step up or down as they walk; items, objects, the move area and effect copy on the
  floor (`v25Drape`), hover/aim squares, clicks (raycast on the floor) and spell effects follow the heights. A flat board pays
  nothing (`V25.elevOn` null). Look only; rules read the heights as before.
  Fog speed (v.0533, GM: the 3D board crawled on the laptop): the smoke reads a noise picture made once (`v25SmokeNoise`) instead of
  working its noise out per pixel, and is painted at half size on its own picture laid over the board (`v25SmokeDraw`). Also fixed: v.0501 had put a `//` note in the middle of a line, which switched off the v.0476
  shadow saving below (torch shadows were redrawn every frame). Never add a `//` note before other code on the same line.
  ⚡ Auto quality (v.0534, GM: still chugging on the laptop; `1583-board-25d-auto.js`): each screen watches its own frame rate and steps
  its picture down (0-5: resolution, edge smoothing, haze, glow, idle draw rate) until it keeps up; remembered per device, on by
  default, ⚙️ Toggles → ⚡ 3D auto quality. The 📈 meter shows the step and the graphics chip. New costly 3D looks should have a step here.
  Also v.0534: surfaces skip torches out of reach and unexplored ground (same picture, less work), and glow off uses the same
  off-screen road as glow on.
  💡 **Light 3D (v.0536, GM: full 3D struggles on the laptop, where the game is mostly played; `1584-board-25d-light.js`)**: same board,
  figures and effects, but torchlight is painted once into a small light map (2x2 dots per square, walls block it by `clearSight`) and
  only repainted when a light, wall or door changes; no live lights, shadow maps, relief, haze or glow. About 4x cheaper. Per
  device: ⚙️ Toggles → 💡 Light 3D (off unless chosen); ⚡ auto quality turns it on from step 2 (3, 4 and 5 are Light 3D at lower
  resolution). v.0538 (GM: improve the resolution, it runs really well): Light 3D follows ✨ sharp picture too (1.5x). Every surface material must go through `v25Vis` (`{ plain: true }` for things fog doesn't dim) so it works in both. **The
  laptop is the target: a new 3D look must also work, or have a cheap stand-in, on Light 3D.**
  🌫️ **Still fog (v.0536, GM: ditch the moving fog for now)**: the drifting smoke starts off (new key; the switch stays); one flat, unmoving
  sheet of mist just above the wall tops replaces it (`v25Mist`), on by default.
  Speed (v.0476): shadows are worked out only when walls, doors, rock or lights change (`shadowsDirty`; flicker only changes
  brightness), the view draws every frame only while something moves (camera, gliding tokens, a change; `V25.dirty`) and
  ~15 times a second otherwise, at the screen's normal resolution. Moving things (tokens) never cast shadows.

## Maps and content

- Maps live in `maps/` as a **read-only library**: the app imports a map onto the board being edited; users don't add or remove
  library maps from the app. Separately, a neighborhood → board selection loads saved, already-set-up boards (several versions
  of the same battle map allowed) without changing the library.
- **🎲 Generated battle spaces** (`src/js/map/1564-dungeon-generator.js`): ✏️ Edit builds rooms, corridors, doors and real
  walls from a seed (same seed + settings = same map), plus treasure piles, hidden traps and wall torches; nothing is placed in
  the first room, where the crawlers start.
  **Plain ground (v.0493, GM):** no painted ground stuff any more: rubble, pillars, decorated floor squares, the stairwell sticker
  and the flat wall edging are out of generation (`GEN_PLAIN_GROUND`), and rubble/pillars are gone from the rules side too (the
  Pillars & rubble slider is gone). Generated maps are plain floor + rock texture; the GM will add real objects instead (3D-first).
  The notes below on pillars, rubble, stickers and flat walls describe the parked look.
  v.0445 (GM: too many rectangles joined by 1-square halls): rooms come as small chambers, ordinary rooms, long galleries
  and big halls; shapes add T, U, diamond, ragged blob and notched corners (Odd room shapes default 70%); each hallway picks
  its own width up to the Widest hallway slider (default 3: mostly 1, some 2, a few 3) and about a third wind with two turns.
  v.0535 (GM: battle arenas, shorter hallways): Layout has **Arena** (one room the size of the board) and **Two big rooms**
  (`genBig`); **Longest hallway** slider (`hallLen`): 10 = "any" = the scattered layout exactly as before (old seeds unchanged),
  below that rooms grow off each other (`genPacked`), 1 = "none" = one square of rock with a doorway between. Big rooms are split into
  areas (`L.rooms`; the real number is `L.count`) so Mobs, treasure, cover, water and torches spread out; the crawlers' end stays clear, and Monsters above
  0 always puts at least one group in. Sliders a layout ignores are greyed out (`GEN_UNUSED`).
  v.0446: the first room is the entrance (the roomiest of a few early rooms). Its 🚩 start spots (6, open floor round its
  middle, `genStartSpots`) are saved as the board's start spots, so crawlers stand there, new crawlers appear there and fights
  and resets start there. Mobs never start in it unless ⚔️ Ambush start is ticked (then one or two wait in its far corner).
  v.0447: **Monsters** slider (share of rooms that get a group of 1-3 Mobs of one kind) and a **Mobs from** list (every
  bestiary neighborhood/threat list; defaults to the current neighborhood, else First Floor Mobs). Never Bosses or NPCs,
  never the entrance or saferoom; made Mobs (`genMob`) are replaced on each Generate/Reroll, hand-dropped Mobs are kept. Art comes from labeled square tiles: Gemini sheets
  (5×4, magenta gutters, straight-overhead flat light) cut with `tools/cut_tiles.py SHEET THEME` into `assets/tiles/THEME/`
  with a `manifest.json`; walls sit exactly on tile edges and pieces are rotated to fit (base pieces: wall on top; corner
  top+left; corridor top+bottom; dead end top+left+bottom). Plain floor is `floor`, decorated floor `floorx` (used less). The
  stone set is two Gemini sheets (40 tiles); Caves, Sewer, Office, Hellfire and Frozen have one sheet each.
  Organic biomes (caves, hellfire, frozen) crop, turn and mirror open floor at random; brick/tile/carpet biomes only mirror it,
  so their seams stay straight. **Continuous floor (v.0412):** a biome with a seamless floor texture (one big Gemini image,
  added with `tools/add_texture.py IMAGE THEME floor`, which mends leftover seams) is painted in layers instead of square by
  square: one unbroken floor under all open ground (one texture spans 6 squares), wall strips cut from the wall tiles laid
  along every floor/rock edge (inside corners use the corner tile's join, outside corners a solid wall block; no corner
  caps), and soft-edged stickers for stairs, saferoom, pillars, rubble and a few decorated squares.
  **Flat walls (v.0421, current look):** walls are fully top-down, only their tops showing (GM: the three-quarter wall faces
  made turns and hallway joins look wrong). A flat corner sheet (5 styles: posts, bevelled, towers, angled, crumbling × 4
  directions, magenta, no gutters) cut with `tools/cut_flatwalls.py SHEET THEME`: straight runs come from the arms, walls
  sit centred on the wall line, and the same corner piece serves inside and outside corners. The generator's Corners choice
  picks the style (Posts default, Bevelled, Towers, Angled, Mixed). All six biomes have them (v.0424); the older pieces below are only a fallback.
  **Wall pieces (v.0417, older three-quarter look, now only a fallback):** a walls-only Gemini sheet (5×4 on magenta: straight ×5, inside corner ×5, outside block ×5,
  end, end, door frame, broken, torch; white or magenta gutters) cut with `tools/cut_walls.py SHEET THEME` replaces the
  trimmed wall strips: drawn in three-quarter view (top walls thick, side/bottom walls thin, as painted), straddling the wall
  line (45% in the rock). Outside corners: the room-side wall runs on past the corner and stops with the sheet's finished
  wall end (v.0418), and since v.0420 the painted corner whose arms run along both walls (GM: hallway joins looked bad);
  the wall end is the fallback. A second corner sheet (`--corners`: rows of bottom-left,
  bottom-right, top-right inside corners, then blocks) gives each direction its own painted corner and the bottom-wall
  thickness (v.0419); directions without art mirror the top-left corner. Stone has them; other biomes fall back to strips until their sheets come in.
  **Live doors (v.0426):** generated maps don't paint doors into the picture; `src/js/map/1566-gen-doors.js` draws each
  door on top from a flat door sheet (`tools/cut_doors.py SHEET THEME`: rows closed ×5, open ×5, smashed ×5, then
  portcullis down/up, archway, barricade, secret), showing closed / open / smashed / barricaded from the real door state on
  every screen, under the fog. The art's wall stubs sit on the doorway's corners; the door markers go see-through over it.
  Biomes without a door sheet borrow Stone's. Library maps are untouched.
  v.0442: on art doors the old drawn door swinging open/shut is gone (the art shows it; sounds stay); the door icon floats
  over the door with no box (it's the tap target); a smashed art door's icon is gone. Library maps keep the old swing.
  **Torches and braziers (v.0427):** the generator puts wall torches on any wall of a room, some in corners, and about
  one in six as a free-standing brazier/fire bowl; `src/js/map/1567-gen-lights.js` draws them under the fog from a light
  sheet (`tools/cut_lights.py SHEET THEME`; a single row of better wall torches with `--row [--skip N]`). Each sprite is
  split into the torch body (turned to face its wall) and its flame, which is always drawn upright and flickers (fire
  rises; GM saw Gemini's trailing flames as upside down). The light sits on the flame. Light sprites: no painted glow.
  v.0428: drawn at 70% of a square (braziers 80%), held at the wall, and above the tokens so a torch stays visible over
  whoever stands under it. v.0441: the upright flame's base sits on the torch head (the end of the painted flame nearest the
  bracket, `sprite.h`), so sideways torches no longer have fire floating beside them.
  v.0443: only the GM's four newest wall torches are used (`GEN_TORCH_ONLY`; no fire basket, corner torches, braziers or
  candle pieces; a corner spot gets a wall torch). The painted flame is a still image; the flicker comes from the light.
  v.0444: the four torches are the GM's original images with the flame still on them (`cut_lights.py --row --skip 4
  --whole`), no split-off flame. v.0446: torches drawn at 47% of a square (about 2/3 of before).
  **Puddles (v.0434):** pools of water on generated maps are the GM's painted puddles (`tools/cut_puddles.py SHEET THEME`:
  a 5x4 magenta sheet; rows 1-3 free-standing puddles, row 4 straight-edged pieces for walls, not used yet). The cutter makes
  the water body see-through (floor shows) and keeps the rim bright, and writes each puddle's 32x32 shape mask. The generator
  turns, mirrors and sizes a puddle to fit inside its room (2-5 squares) and the mask becomes the ¼-square water, so the water
  you see is the water the rules use (>50% of a square = water). `1568-gen-puddles.js` draws them above the map picture and
  the plain water fill skips those cells. Only for the water liquid; biomes without the sheet borrow Stone's.
  v.0435: deep-water rooms the same way: one big puddle stretched over most of the room (water) with the same puddle at
  ~55% size, drawn darker, in its middle (deep). v.0438: with puddle art, all generated water is puddles: flooded rooms are
  one big stretched puddle, cave floods fit theirs inside the flooded squares, and water that won't fit is left out (never
  the square fill); a flooded room gets no extra pool on top.
  Solid rock between rooms: `tools/add_texture.py IMAGE THEME rock` paints it as one continuous darkened texture too
  (v.0425, spans 8 squares; Stone has one, other biomes still use rock tiles).
  Rules and walls come from the same map data either way. All six biomes have textures (brick, tile and carpet ones shift by whole squares so their
  grid lines up with the map). Without any art a placeholder look is
  drawn in code. More sheets per theme = more variety. Biomes (Stone dungeon, Caves, Sewer, Office, Hellfire, Frozen) pick tile
  art, default layout (Dungeon, Caves, Maze, Dungeon + caves), pool liquid and cover; set pieces: stairwell, a real saferoom (Explore only since v.0458: battle maps never get one),
  pools, flooded (knee-deep) and deep-water rooms (shallow rim, deep core), loot boxes, cover, light level. Border sheets
  (`--layout blend`, folder `A-B`) are for where two grounds meet; blending them into maps is the next step. Cut so far:
  grass-dirt, stone-grass, stone-water, shallow-deep, rock-lava, brick-sludge, snow-ice, cave-water, stone-cave, cave-acid, carpet-tile, brick-stone. Gemini often
  swaps the last-row strip/cap/inner tiles, so check each sheet's labels by eye after cutting. The same tiles
  and rules are meant to grow into Explore-mode floors later.
- Round puddles are out (v.0461, GM): puddles 1-5 of the Stone sheet (near-perfect circles) are marked `"kind": "round"` in
  `assets/tiles/stone/manifest.json` and never used; only the irregular ones (6-15) make pools. Re-cutting the sheet with
  `cut_puddles.py` writes them back as pools, so mark them again.
- **Full rooms, a group in each (v.0549, GM: "lose some sliders", rooms "reasonably full of props in each space", "every room should include a number of
  enemies equal to crawlers +- 1"):** the Props and Monsters sliders are gone, these are rules now. Every room is furnished to about 30% of its squares
  (`dressFill`, each theme's `fill` list; never over 42%), the entrance too, with the start spots kept clear. Every room except the entrance (and a saferoom)
  gets one kind of Mob, as many as there are crawlers on the board, one more or one fewer (`genPopulate`, `genCrew`; four if the board has no crawlers);
  an Arena is one room, so one group. Mobs are put out of sight of the start spots where the room allows; ⚔️ Ambush start adds one or two extra in the
  entrance. Caves: the Rooms slider is how many groups. Rooms are at least 5x5, so seeds from before v.0549 give different maps. Also gone: Odd room
  shapes, Widest hallway, Extra hallways, Doors, Torches (now about 3 per 4 rooms), Corners (did nothing since v.0493), with their old defaults in
  `GEN_FIXED`; Pools, Flooded rooms and Deep water are one Water slider (`genFull`). Notes elsewhere that name those sliders describe older versions.
  3D: all props that don't move are joined into one shape per picture (`v25JoinProps`, `1593-props-one-shape.js`), so full rooms stay cheap to draw.
- **Rooms laid out by purpose (v.0541, GM: not just randomly placed):** `src/js/map/1587-room-dressing.js` gives each room a purpose (`DRESS`: pillars in
  rows, crypt, stores piled in corners, study, mess hall) and lays its props out to match; every room is
  dressed (v.0549). A new kind of room is one more `DRESS` entry using `put(name, x, y, turn)`. Ways in stay clear and connected; chests go last, against a
  wall away from the ways in. `o.turn` (quarter turns) is how a prop faces in 3D; objects without it turn by their id.
  v.0546 (GM: rooms with themes and props): thirteen themes (machine room since v.0547), each a named `DRESS` entry (pillared hall, crypt, storeroom, library, dining hall, kitchen, alchemy
  lab, gambling den, war room, vault, ritual chamber, ransacked room). 🎭 Room themes in the generator picks which may appear (`o.themes`, none = all); a theme
  gets less likely each time it's used on a map. The folded generator bar tells the GM what the rooms became (`GEN_THEMED`, never in the shared state).
- **Stitched water (v.0540, GM: flat at the walls, any size):** all water on generated Stone maps is one sheet per pool for any set of
  quarter-squares, painted from the GM's seamless all-water picture (`genWaterSheet` + `genPoolPatches` in 1564, `genFillPic` in 1568; both boards use
  the same picture): flat against rock, ragged shore on open floor. The puddle sheet's pictures aren't drawn on new maps any more
  (older saved boards still show theirs; shelved biomes use them for outlines).
- **No treasure on the floor (v.0540, GM):** the generator puts Treasure Chest objects instead (the 3D chest; Treasure chests slider).
  What's inside gets special rules the GM hasn't set yet; until then nothing in the app opens one.
- Water sliders (v.0457): Pools, Flooded rooms and Deep water are the share of rooms that get them; any setting above 0 gives
  at least one (roomiest rooms first), and a pool that doesn't fit tries other spots.
- Generating a map or a Blank canvas also washes away the blood from earlier fights (v.0455).
- Reset to start restores saved Mob positions and door states, returns crawlers to their start squares, and re-covers explored
  fog so only what crawlers currently see is revealed.

## The older GM-less plan and the shelved biomes

- **GM-less play (solo and co-op):** an auto-GM mode so the app runs without a human GM. Solo: one player crawler plus CPU
  companions. Co-op: several players each claim a crawler on their own deck (or online), CPU crawlers fill empty seats. Staged:
  (1) skirmish on existing battle maps with the GM steps automated (auto-advance, auto-approve Mob plans, formula DCs);
  (2) a full crawl on the generated Explore maze (encounters, traps, saferooms, loot, floor timer); (3) a System AI narrator
  (canned lines; any live-AI narrator must be optional, since no API keys can live in this public repo). Waits until combat
  is locked in and Explore mode is back. Also a testbed for the later real-time DCC game.
- **Other biomes are shelved (v.0481, GM: focus on the one).** Only the Stone dungeon (first-floor look) is worked on (and, in the game, Gaslamp: section 8b): new map
  art and features (2D and 3D) are built for Stone only. Caves, Sewer, Office, Hellfire and Frozen show greyed out as
  "(shelved)" in the generator's Biome list (`GEN_OPEN_BIOMES` in `1564-dungeon-generator.js`); their art and code stay, and
  they borrow Stone's pieces when they come back. Don't spend work on them unless the GM un-shelves one.
