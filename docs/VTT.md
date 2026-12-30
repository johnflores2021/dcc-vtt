# DCC VTT: the table app's rules

Read this for any work on the table app (GM screen, TV, player decks, desktop app). `CLAUDE.md` has the workflow and code rules.
Board looks in 3D are in `docs/BOARD-3D.md`, generated maps and the map library in `docs/MAPS.md`.
None of this applies to the game (`docs/GAME.md`), except the information rules (section 1) in shared code.

## 1. What players may know (information rules)

These are the most important rules in the app. Players must never learn more than their crawlers could.

- **Filter in `playerState()`.** Anything secret is removed there, not just hidden in the deck's UI. Since v.0471 it is one
  function in `src/js/net/0170-sync.js` with every filter step in order: add a new step there (with its version), never a new layer.
- **Mob stats and DCs stay with the GM.** Players see a Mob's name, type, size, Health %, distance, line of sight, and only
  the Debuffs the party put on it. A 📚 Lore check on that Mob type (per floor, party-wide) reveals more, and higher Lore
  Ranks reveal more (`src/js/rules/1560-mob-lore.js`).
- **Line of sight:** crawlers can't target, inspect or learn about Mobs they have no line of sight to. Mobs stay known once
  seen or peeked at; out of every crawler's sight they show as the red ping token.
- **Hidden rolls:** any roll the players don't see must call
  `hiddenLog(cat, { who, label, total, dc, nat, ok, dis, detail })` so it shows in the GM's 🙈 Hidden rolls list under the
  right subtab (`HIDDEN_CATS` in `1435-hidden-rolls.js`). Add a category if none fits.
- **Trap rolls** (Spot, Disarm) stay GM-only until the trap no longer matters: disarmed, sprung, or spotted. Passive Detect
  Trap rolls are always hidden.
- **No early reveals:** never show the damage or outcome of any attack or trap until its animation has played out.
  The 3D board draws every frame outside `renderBoard`'s holds, so it must ask `shownDead(t)`, never `t.dead` (v.0551).
- **Mob names:** no numbers anywhere (v.0466, GM): an ordinary Mob's name is its plain type ("Goblin Bomb Bard") in the log,
  roll cards, banners and lists; where it's described (Hostile cards, Inspect) it also gets a first name (Tim, Skat…) under
  the type. No numbers on token bases.

## 2. Rules authority

1. **Table rulings** (section 3) win over the book.
2. **The DCC RPG books** (Core Rulebook, GM's Toolkit, Atlas; PDFs in `C:\DCC`) for everything else. Cite the page in code
   comments when a rule comes from the book.
3. Where the book is silent, pick something simple, keep it light, and tell the GM it was your call.

Data sources: skills, spells and debuffs come from the GM's Home Brew Skills sheet (`src/data/catalog.json`); Mobs from the
books' bestiaries (`src/data/bestiary.json`). **Home-brew Skills are learnable only:** no crawler starts with home-brew content.

## 3. Table rulings

**Combat flow**
- Rounds only count while Mobs are engaged: no fight, the counter sits at 0; Round 1 starts when Mobs engage.
- A combat map can hold several separate fights. Crawlers can fight without engaging unseen Mobs: a Mob that sees a crawler
  engages, plus the Mobs that can see it.
- Dragging a token (GM or deck) moves a faded marker copy; the real token and any light it carries stay on the starting
  square until the drop is accepted (v.0464), like the TV and the fog already did.
- A moved token walks the route it can take (v.0468, GM): the move plays square by square along `findPath` (walls, doors,
  other tokens), never a straight glide through walls (`1575-walk-along-path.js`; every token, every screen; look only). Straight
  moves walk the same way (v.0469, GM: consistent, and quick enough).
- Walking into a Mob's view: spotted, movement stops with a "Spotted" callout. Out of combat the fight starts with Mobs
  acting first; mid-fight the newly alerted Mobs just join (no free scramble since v.0452) and the crawler keeps their remaining Actions.
- Attacking a Mob openly (v.0466, GM): any unaware Mob that can see it happen joins (out of a fight, the fight starts, Mobs
  first); the Mob that was attacked always knows, if it's still standing, even in the dark. A one-hit kill that nobody
  saw starts nothing.
- When Mobs notice crawlers out of combat they engage automatically and the fight jumps to Declare with Mob actions queued.
- The GM dragging a Mob into view outside a fight triggers nothing.
- During combat Setup (Step 0) players can't move their crawlers from the deck; the GM places everyone (v.0440). Nor in
  Clean Up (v.0451): crawlers move in Act (and plan a 10 ft Step in React).
- A crawler's 10 ft Step taken during Evade happens after the Mob attacks resolve (Mobs keep their declared move).
- Mob attack Debuffs apply automatically. A crawler who doesn't roll an Evade counts as hit: "On a Fail" Debuffs apply,
  Major/Critical Fail ones don't.
- The Dying countdown uses Con **Mod**, not the Con score.

**Mobs and AI**
- Mobs auto-plan their turns in Declare; the GM approves just by moving on.
- Mobs almost always prefer a crawler not currently engaged, unless they can't reach another in one turn.
- Ordinary Mobs get a 10 ft Step with each Action, like crawlers.
- Bosses: Actions = number of crawlers on the battle map; a free 10 ft Step between Actions; switch targets after each hit
  when someone else is within a Step; spend a full Move at the start of each turn to go after a new crawler (anti-tank
  cheese); never go after Dying crawlers (Hunters may). Each Boss attack plays as its own animation.
- Mob door logic: open and bash only. A bashed door breaks apart (pieces fly in the bash direction) and stays an open doorway.
- Swarms: one Mob shown as a cloud of small tokens; footprint and reach = every square its creatures occupy; they squeeze
  through gaps with no penalty (moving like a pack, 2 abreast in a 1-wide hall, 4 in a 2-wide), move through crawlers' spaces,
  can't be blocked by one crawler, try to hit several crawlers, can't spill past the lead token once it used its full move.
  A swarm of 2×2 creatures can't fit a 1×1 gap.
- Mobs can't set off traps, but take damage from a trap a crawler sets off while they're in its range.

**Stealth, spotting, doors, noise**
- Sneaking starts with no check; every Mob that gets line of sight on a sneaking crawler rolls (Surprise vs Stealth). Starting
  to sneak in a Mob's view takes a roll and an Action (failure shown in a banner), at Disadvantage while engaged.
- In a fight, a Mob already fighting the party with a line to the crawler makes starting to sneak a roll even in the dark
  (v.0453); it can't see them there, which gives Advantage and cancels the fight's Disadvantage.
- **Advantage and Disadvantage add up (v.0453):** count every source of each; whichever has more wins; a tie rolls normally
  (`combineModes`).
- Once a Mob detects a sneaking crawler, stealth is broken for everyone; only a new successful Stealth makes Mobs roll again.
- Out of combat, crawlers get two spot checks per hidden Mob: one at first, one more within 10 ft.
- Peeking through a door (or opening one quietly) is high risk: about 90% to be spotted with no Stealth, better with it. Mobs
  can't spot a peek in darkness without darkvision. A failed peek forfeits any surprise round.
  What a peek reveals depends on the light in the room beyond (a Mob in light is seen even from a dark hall; v.0451);
  whether Mobs notice the peeker depends on the light where the peeker stands.
- **Door health (v.0431):** doors have health pips of 5 HP each plus DR: weak rough wooden door 2 pips/DR 2, wooden plank
  3/3, double 4/4, iron-banded 5/5, heavy iron 7/8. A barricade adds pips (about its bonus ÷ 3, at least 1); a lock adds 1.
  A blow is d20 + Str Mod vs 10: made it = full damage, missed = half, nat 1 = none, nat 20 = max (Nd6 + Str Mod; N = 1,
  Large 2, Huge+ 3, for Mobs too). DR is subtracted each blow; explosives meet half the DR. Players only see Intact /
  Damaged / Splintered; the rolls go to 🙈 Hidden rolls (🚪 Doors). Generated maps mix door kinds (mostly wooden).
- **Door noise (v.0431):** each blow is ordinary noise (40 ft, Mobs investigate); only the door giving way is a loud crash,
  and that carries just 30 ft. Breaking in no longer pulls the whole map in.
- Door actions out of combat don't cost Explore clock time. Simultaneous door actions: first come, first served.
- Barricading needs something: a movable object in range (difficulty by size) or an item. A Fabricate-crafted door brace
  (quality levels) takes 2 full Actions. Crawlers breaking a barricade add the Floor; Mobs roll vs door + barricade.
- Noise (house rule, kept light): very loud noise pulls Mobs in aggressively; quieter noise makes them investigate the source
  without knowing exactly where it came from.

**Light**
- Darkness is the norm in the dungeon (GM): generated maps start at 100% darkness; sunlit areas only start to matter from
  Floor 3. The generator's Darkness slider (✏️ Edit) sets the map on the board as you drag: 67%+ Dark, 34-66% Dim, below
  Lit (the rules' three levels), and how dark it looks within that band.
- Light is seen at any range, but only the lit squares in a crawler's line of sight; the rest stays hidden until they see it.
  A Mob standing in light they can see is visible at any range (GM confirmed, Dec 2026).
- A carried light (a lit torch: bright 20 ft, dim 20 ft more; the Torch orb) counts as a light everywhere: the rules' light
  level, what Mobs see, and the per-square lighting picture (v.0460; before, it only lifted the fog).

**Traps**
- Trap detection is automatic only (no manual Search): every crawler gets one passive roll per trap, untrained at
  Disadvantage, no skill marks from passive rolls, no rerolls from moving around.
- A sprung trap shows its damage dice rolling in the normal damage layout.

**Items, Hotlist and packs**
- Putting something on the Hotlist mid-fight costs 1 Action; free out of combat and in the Setup phase.
- Sneak, Hide and Unarmed are fundamental: never on the Hotlist. Unarmed Combat is always a 1 AP attack.
- Any non-fundamental Skill or ability (utility Skills too) can go on the Hotlist.
- Worn gear (armour, clothes, rings, cloaks: anything equipped outside the hands) never goes on the Hotlist; the Spells and
  Skills it grants can (v.0459). A slot whose item no longer exists empties itself (no "(gone)" slots).
- **Cape slot (v.0555, GM):** 9 accessories (still max 1 belt) plus one Cape slot for capes and cloaks (`slot: 'cape'`, `equip.cape`); a cape no longer uses an accessory slot. Old saves convert on load (`capeToSlot`), and a cloak in the Torso slot moves too unless it gives DR.
- **No packs (v.0457, GM):** the 🧪 Potion Satchel, 🏹 Quiver and 💣 Bomb Belt are gone; the Hotlist is the one action bar.
  Potions, bombs and special arrows must be on the Hotlist to be used normally in a fight (from the bag: +1 Action, a
  Retrieve). Nocking a special arrow from the Hotlist is free; a potion on it can also be drunk in React as an Interrupt.
  Old pack contents move onto the Hotlist automatically.
- Spells innate to an item cost no Mana, are cast separately from a learned copy, and can't be leveled.
- Switching a weapon's form (e.g. sword cane) costs 1 Action in combat, free outside; players do it from their deck.
- Spent arrows and bolts can be recovered after a fight; bullets and shells can't.
- Rigged/heavy special arrows fire at Disadvantage (Donny's bow's Payload Rigging negates it); rigging takes a roll
  (Fabricate, or Explosives Handling for explosives) and uses Misc. Junk.
- Explosives: thrown at a spot; dynamite is 1d6 at the point of impact; Blast radius = full damage, Splash = half. Base dice,
  blast and splash are separate values (crafting builds up from 1d6). Explosives Handling covers throwing, crafting and
  disarming, never looting. Crawlers caught in an ally's blast outside the Evade window may spend an Action to Evade. At
  Throwing Rank 10 the thrower picks the bounce direction.
- Loot boxes open only in a saferoom. No intelligent weapons unless the GM overrides.

**Crawlers**
- New crawlers from the wizard start at Level 1; the GM gifts levels.
- Untrained Skills (Core p. 58): any Attack or Utility Skill can be tried untrained (Disadvantage, Stat Mod, no Ranks); Passive
  Skills (e.g. Catcher) and Spells can't. **Tutorial Floors (1–2) only:** at each 2-hour Skill Advancement a crawler may learn
  ONE Skill they tried untrained since the last one, at Rank 1 (success not needed). Floor 3+: trying never teaches a Skill.
  Source: the Starter Set as described in reviews (its rules booklet isn't in `C:\DCC`); swap in the exact wording if found.
- The real campaign crawlers live in `crawlers/roster.json`. When a crawler's gear or inventory is set up in chat, update that
  file too so they load with their gear.

## 4. UI rules

- **Look and feel:** a polished game with the System AI game-show vibe: textured art buttons and frames (the `skinShow`
  skin), not plain web forms or the rusty-metal look. Custom art comes from Gemini, cut with the scripts in `tools/`.
- **Icon batches for Gemini art:** sheets of 20 on a fixed 5×4 grid, same prompt template each time, sliced automatically.
- **Action bar:** World of Warcraft–style icon buttons with a hover pop-up (effects, cost). Any Skill or Spell with firing
  options (e.g. Magic Missile's Mana) pops up a required choice when its icon is clicked.
- **Player deck, Combat tab:** the Hotlist and Skills section always sits right below the hotkey icons (Sneak, Dynamite…). The
  action box has three switches: ⚔️ Attacks, 🛠️ Skills and 🎒 Items (v.0457: every item on the Hotlist, with Use / Throw /
  Nock). New additions to the crawler screen are hotkeys, not boxes.
- **Player deck, side bar:** the roll card is docked in a collapsible 🎲 Rolls box (below Status effects, above the tabs) with
  a history and Self / Allies / System / All filters. Nothing should float over the map.
- **Player deck, reacting:** in Step 2 (React) an "Incoming!" banner drops in at the top of the map listing the attacks, with
  🛡️ Evade (1 Action) and Pass (take it). Picking either closes it for that step; the Evade roll goes to the 🎲 Rolls box.
  🦶 Step 10 ft and 📢 Taunt (trained, or untrained at Disadvantage) sit in the banner as optional extras. On the Tutorial
  Floors an untrained Taunt is enough to keep a crawler from auto-locking. Not docked: it's meant to grab attention.
- **Interrupts on the deck (v.0454):** 🛡 Shield Block on the 🛠 Skills bar is the real Interrupt in Step 2 (React): 1 Action, a
  Block roll per physical attack coming in (as in the Incoming banner), not a generic Check. A refused deck action tells
  the deck why (`deckTry`).
- **Player deck, Inspect:** information only, no action buttons. It opens on the crawler's current or last target. Tapping
  your own token never jumps to Inspect; tapping any other token does.
- **Tokens:** sized to sit inside their square (v.0422: with the Game Show base, whose art is 126% of the token, a 1×1
  token is drawn at 0.78 of the square; plain pucks at 0.9), centred, so nothing hangs over the edges.
  Friend/foe base colours (blue crawlers, red Mobs). Crawler tokens show Health as a red overlay on the portrait
  (no HP/Mana rings) on the 2D board only: **3D figures and cards carry no Health tint (v.0538, GM: leave that for the side menus)**; the
  short red flash on a hit stays. The deck Health bar stays green until 2 or fewer slots, then red.
- **GM toolbar:** collapsed to a single ✏️ Edit button; opening it starts Edit mode, Select always picked; closing goes live.
  Edit opens on the 🎲 generator (v.0549 sliders: width, height, rooms, room size, longest hallway,
  water, treasure chests, traps, darkness; layout, biome, Mobs from, room themes; seed), which folds to a slim bar with 🔀 Reroll after generating. The hand-building tools
  (walls, doors, lights, props, fog and brushes) sit behind 🛠 Advanced edit. No Ruler or Fit buttons.
  The Edit bar has 📢 Publish, ✅ Done: go live, ↩ Discard and 🗑️ Clear canvas (v.0449: same as Blank canvas; Mobs go, crawlers stay).
  **While the GM edits, players can't do anything (v.0472, GM):** every deck/online request waits with a note (only claiming or
  releasing a crawler and messages to the GM get through), checked in `requestIn()` in `0170-sync.js`, the one door all requests
  use. The TV and decks are covered by default (the 🙈 cover card, "The GM is setting up the board"; only the crawlers go out);
  🙈 Players covered in the Edit bar toggles it. 📢 Publish while covered keeps players covered until ✅ Done.
  v.0454: after a map is generated (crawlers on their start spots) and again when Edit goes live, the fog closes in again.
  v.0456: a generated map always has fog of war on (a fresh board starts with it off); 📢 Publish or ✅ Done after generating
  turns it on and resets it.
  v.0451: nothing is explored (fog uncovered) while in Edit mode, so generating a map or dragging crawlers around while
  editing doesn't reveal anything; exploring starts from where the crawlers stand once it's live.
- **Lighting by square (v.0458, GM pick):** the darkness and the warm glow are drawn per square from the rules' light level
  (`lightGrid` in 0610: bright clear, dim half dark, dark full), one pixel per square stretched smoothly onto the board so
  edges blend over about half a square; the warm tint is strongest near each light and fades out, with a gentle flicker.
  No more circles cut by walls (they made hard light cones and could disagree with the rules).

- **Lighting look (v.0429):** smooth darkness with soft light pools (full light to a light's radius, dim to twice it, the
  same numbers as `lightLevelAt`), each pool cut off by walls so corners and the far side of walls stay in shadow; warm
  glow with a brighter core. Players see it darker than the GM. Generated maps get a light mood shade even when Lit (look
  only, the rules still say Lit); library maps keep their own painted light. Combat mode only, as before.
  v.0432: light glow and darkness sit under the fog, and players only see light where a crawler can currently see; a torch in
  a room they've only explored shows as a dim, unlit body with no flame.
  v.0454: the saferoom's blue dotted outline is drawn under the fog too (it showed through fog before).
  v.0454: the light glow on players' screens is clipped to the squares a crawler sees right now; out of sight, no light.
  v.0433: the move-area overlay fades with each square's light (full in light, ~half in dim, faint in darkness) so the
  ground stays visible; outlines stay readable. Water is drawn still (`WATER_ANIM = false` in `0740-liquids.js`): the animated
  WebGL water made the GM's laptop spin up; parked until asked for.
  v.0437: sight reaches a quarter square past every square a crawler sees (fog at 8 px per square, crisp; the player darkness
  borrows the light of the floor beside it), so wall tops and doors on the edge of sight show in full. A sight line through
  a wall joint (where two walls meet, e.g. a door and its wall) is blocked; grazing a lone wall end still sees past it.
  An open door lies on the side it swung to (doorInfo.swing, set when it opens, away from the opener) and closes from there.
  The deck's Incoming banner offers 🛡 Block (Shield Block) to a crawler holding a shield. The success glow and sparks sit
  on the roll card wherever it is (the Rolls box), off while it's hidden.
- **Pacing (v.0438):** with the dice in the 🎲 Rolls box, 🤖 Auto moves on quicker once nothing's left to do (1.2-1.5 s per
  step; a finished card closes after 1.5 s, an Evade card 2.5 s). Door bash cards play slower: the d20 tumbles ~1.6 s, a
  holder's Str die then rolls on its own, and the card stays ~4.5 s. Decks no
  longer flash "📣 Sent to the GM". A swarm's creatures wait for the hit to land like its Health Bar does.
- **Roll pace (v.0454, GM: turns felt slow):** the die spins 1.2 s and lands with its flash; after a short beat a shine sweeps
  across the die and every bonus/penalty chip in about 1 s, each one pulsing as the shine passes and its value landing on the
  Total (`ROLL_SWEEP_MS`, `rollSweepStep`; the step is the sweep split over the pieces). Damage dice use the same pace;
  everything that waits for the dice (the hit landing, Auto, CPU crawlers) follows `dmgShowMs` / `tallyNow`.
- **Evade card and TV roll card (v.0467, GM):** an Evade card closes as soon as its dice stop (in React too, unless the crawler
  can still spend AI Favor on it); results just play out. The deck's 🎲 Rolls box shows it at once as "Locked in" and fills
  in the result when Resolve reveals it. On the TV (`#player`) the roll card sits in the side bar under the Round box
  (`1574-tv-roll-dock.js`), never over the map.
- **Mob hits on the deck (v.0439):** when a Mob's attack lands on a crawler (Evaded or not), the deck's 🎲 Rolls box gets a
  damage entry: the Mob's damage dice (tumbling in), any flat bonus, the total, and what that crawler took. Recorded only when
  the damage lands (`state.mobHits`, `1570-mob-hit-dice.js`); a 🤖 System roll for the filter; unseen attackers stay unnamed.
- **Wall edges (v.0462, GM: walls blended into the background):** on generated maps each wall gets a dark shadow line with a
  pale stone highlight on top (`1572-wall-edges.js`, own layer above darkness and glow, under the fog), strongest where the
  wall is lit, ~half in dim light, faint in the dark; players only get it beside squares a crawler sees right now.
- **Ghost map (v.0463, GM: places they'd been looked confusing once out of sight):** on players' screens, squares the party
  explored but can't see right now get a faint grey wash and their walls a thin grey outline (`renderGhostMap` in
  `1572-wall-edges.js`, just above the fog). Memory only: no Mobs, light or items there; nothing new revealed. Not on the GM screen.
- **Height look (v.0450, GM picked style B):** raised squares +6%/step brighter with a soft shadow down-right onto lower floor;
  sunken squares −14%/step darker with the rim's shadow inside along their top/left; a dark step face hangs off the
  bottom/right of every drop (thicker for bigger drops), faint light line on top/left edges. `1571-height-shading.js`, drawn
  from `state.fog.elev` just above the map picture on every screen, under props, tokens and fog.
- **Move area (v.0452):** no text labels on the move bands (GM: busy, out of place); the colours carry it (blue = a 10 ft Step,
  green = the 1st Action's Move, yellow = the 2nd). `MOVE_LOOK` in `0720-combat-sight.js` picks the drawing style;
  v.0453: GM picked 'glow' (faint tint, a glowing outer edge per band, thin inner lines).
- **No round/step banners (v.0465, GM):** the big "ROUND n — STEP n" pop-up is gone on every screen (it covered the map at
  each step; the phase bar shows the round and step). Only the fight starting and ending still get a banner.
- **Deck Commit (v.0452):** if the GM side doesn't lock in a deck's Commit, the deck is told why (never a silent dead button).
- **📈 Frame-rate meter (v.0474, GM):** ⚙️ Toggles → 📈 Frame-rate meter shows it on every screen (GM, TV, decks); Shift+F toggles it
  on one screen until the GM flips the switch again (`1577-fps-meter.js`). Reads fps, the slowest frame in 5 s and stutters
  (frames over 50 ms) in 10 s, with a bar per frame. Use it to judge smoothness on the table's own devices.
- **Animations:** each spell and skill gets its own animation over time (Magic Missile: two red laser beams from the eyes,
  sized by Mana spent).

## 5. Parked and planned (don't build unless asked)

- **GM-less play** became the game (`docs/GAME.md`). A separate, simple combat map for play sessions comes before the mid-January 2027 session.

- **Explore mode** is greyed out as "under construction" until combat is locked in. When it returns: a generated maze from
  labeled Gemini tile sheets (themes by color adjustment), very large (far beyond 100×100), built in chunks, with zones,
  landmarks, a minimap, auto-walk and fast travel.
- Remake the floor stickers (rubble, bones, puddles, stairs, saferoom tile…) as cut-out objects with no background, so they
  sit on any floor without a halo (GM, later).
- Make each biome's walls look more distinct (GM: the six flat-wall sets are a bit samey; fine for now, revisit once the
  generator is fully in the game).
- **Door Breaching** (GM, Dec 2026): shoulder-charging a door (today's 💥 Break through, `1437-breach.js`) becomes its own
  Skill, to be expanded later (ranks, upgrades, tools).
- **Water from pieces** (done in v.0540 as one painted sheet, not separate pieces): drop the free-standing pre-made puddles and build pools from the Stone puddle sheet's
  row 4 (puddle_16-20: straight-edged pieces, liked by the GM) plus a plain all-water square, so water fills any shape of
  squares with natural edges. The all-water art is in: `assets/tiles/stone/water_full.webp` (the GM's seamless
  Gemini texture, 1024 px, tiles without seams; darker teal than the paler row-4 pieces, so match one to the other when used).
- Shops overhaul (incl. ammo packs like a box of 20 bullets).
- Rework of the "?" encounter markers.
- Video overlays for map effects (e.g. a real explosion clip).
- **Organizing pass** (started Dec 2026; GM picked: dead code, unwinding the worst layer stacks, docs). Done: v.0470 dead code
  sweep (retired features' leftovers, HTML built only to be stripped out later), v.0471 `playerState()` merged into one function.
  Still to do, each its own careful pass: `renderBoard` / `renderDeck` (some layers run the draw inside a hold or held-damage mode,
  so they can't simply become after-hooks), `startRoll` (a pipeline of roll modifiers), `act` (73 layers) and `handleRequest`
  (47 layers; the Edit-mode gate question is settled: v.0472 moved it to `requestIn()`, so every request waits while editing). No file regrouping (GM: not now).
- Possibly offering the app to other groups later (each downloads or imports their own maps).

## 6. Desktop app (v.0478, GM: an installed .exe that doesn't need GitHub)

- `desktop/` is the Windows app (Electron). The GM presses **Host a game**: the app serves the game from its own copy of the files
  on port 47800 (`desktop/server.js`) and announces it on the network every 2 s (UDP 47801). Players press **Join a game** in
  their own app: it lists announced games (or takes the GM PC's address) and opens `http://<gm-pc>:47800/index.html#deck`, so
  players always run the GM's version. The server only passes messages: GM page → all players; each player → the GM.
- In the game, `src/js/net/0172-table-network.js` (`LAN`) is the third route next to the in-browser channel and the Firebase room:
  `broadcast()` (and Edit mode's `rawSend`) send through `LAN.out`, players' requests go through `sendToGM()` (the one way a
  player screen reaches the GM), and arrive at `requestIn()` like every other request. Screens on the GM's own PC keep using the
  in-browser channel. New sending code must use these, never its own route.
- Updates: `build.py` writes `manifest.json` (every game file with size and SHA-256; `assets/skin/source/` left out). The app checks
  `version.json` on GitHub Pages when online, downloads only changed files, checks each, then swaps the copy (`desktop/updater.js`).
  Changing `desktop/` itself (the shell) needs a new installer.
- Building the installer: `cd desktop && npm install && npx electron-builder --win dir` (makes `dist/win-unpacked`), then
  `makensis -DVERSION=x.y.z installer.nsi` (NSIS's Linux compiler, e.g. from electron-builder's cache) for `dist/DCC VTT Setup x.y.z.exe`
  (per-user install, Desktop + Start menu shortcuts, uninstalls from Windows' app list). Wine isn't needed for this route.
- First time hosting, Windows asks to let DCC VTT through the firewall: allow **Private networks**, or players can't connect.

## 7. Local copy

The GM's PC keeps an older copy in `C:\DCC` (`dcc_vtt_core.html`, versions backed up in `C:\DCC\backups`). It does not update
itself and lacks the `assets/` folder, so the GitHub Pages link is the up-to-date version. Don't overwrite files there
without asking; if asked to update it, move the old file to `backups/` under its version number first.
