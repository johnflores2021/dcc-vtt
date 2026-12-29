# DCC VTT: development contract

Standing rules for any work on this app (Claude Code, the Claude app, or anyone else). These were set by the GM (the app's
owner) over many sessions. **Follow them without being asked.** If a request conflicts with one of these rules, point out the
conflict and ask before going ahead. If the GM sets a new standing rule, add it here in the same change.

The README covers the folder layout and how the code fits together; read it too.

---

## 1. Workflow

1. **Edit `src/`, never `index.html`.** `index.html` and `version.json` are built: `python build.py`.
2. **One version per shipped change.** Bump `v.NNNN` by one in both places:
   - `src/page.html` (the `<title>`)
   - `src/js/boot/9990-boot.js` (`const APP_VERSION`)
   Several requests handled together can share one version. Never skip or reuse a number.
3. **Mark new code with its version** in a header comment, saying what the GM asked for and the rule it follows:
   `/* ---------- v.0402 (GM request): … ---------- */`. Explain *why* in plain words, not just what.
4. **Test before shipping, only what the change touches** (GM, Dec 2026: "hold off on the balance sims and limit game tests to the feature being tested and we will occasionally do some big sweeps"):
   - `python build.py --check` must pass.
   - Run the tests for the feature that changed: `python tests/run_scenarios.py --only TEXT` (group or name) and, for the game, `python tests/run_game.py PART` (parts: title, classes, world,
     fight, saferoom, minis, boss, continue, gaslamp, districts, talents, loading, options, ultra, table). Never ship with a failing test. A color or wording tweak needs the build check and one screenshot.
   - **No balance sims** (`play_game.py`, `sim_game.js`) unless the GM asks; when a change moves the balance, say that it hasn't been measured.
   - **Big sweep, when the GM asks for one:** every scenario, the whole of `run_game.py`, and the balance sims. Offer one after a batch of rule changes, and when a change touches code the table app shares.
   - Test the actual feature in a headless browser too: open the GM page and a deck (`#deck`, with a claimed crawler) in the
     same browser context, do the thing, and look at a screenshot. GM and decks talk over BroadcastChannel, so serve the folder
     over `http://localhost` (not `file://`) for two-window tests.
   - For a new rule or mechanic, add a 🧪 Scenario (`src/js/tests/`). The GM uses the scenarios to *watch* rules play out,
     so make them readable.
5. **Push without asking.** Once it's built and tested, commit and push to `main` on GitHub. GitHub Pages
   (johnflores2021.github.io/dcc-vtt) is the live app. Commit message: `v.NNNN: what changed, in plain words`.
6. **Report back briefly:** the version, what changed, anything decided on the GM's behalf (say so, so it can be changed),
   and screenshots for anything visual.
7. **Ask before guessing** when a request is ambiguous and a wrong guess would be costly to undo (a new rule, a removed
   feature). For small UI details, pick the sensible option and say which.

## 2. Code rules

- **All `src/js` files run as one script, in number order.** Add features as new numbered files between their neighbours.
  File numbers must be unique across every folder.
- **Layering:** later files wrap earlier functions (`fn = (orig => function () { … orig.apply(this, arguments) … })(fn)`).
  Before changing a behaviour, search all of `src/js` for the function's name and find every layer.
- **Cleanup as you go:** when touching a heavily layered function, prefer merging the change into the original over adding
  yet another layer (the old Gemini build died of spaghetti; don't repeat it).
- **Smoothness (v.0473, GM: the game should feel buttery smooth):** never throw a panel away and rebuild it. Put markup on screen
  with `patchHTML(el, html)` (or `setHTML`, which uses it): it changes only what differs, so scroll, focus, animations and
  pictures stay. Don't read layout (`offsetWidth`, `getBoundingClientRect`, `scrollTop`, `getComputedStyle`) right after
  changing the page: use a ResizeObserver or remember the value. Board drawing layers listed in `INK_IDS`
  (`0475-ink-layers.js`) take themselves out of the page while wiped clean; a new mostly-empty full-board layer belongs there.
  Animate with `transform` / `opacity`, never `background-position`, sizes or positions. Caches compare cheap fingerprints,
  not `JSON.stringify` of big lists.
- **Generic parts over one-offs:** item mechanics, skill effects and animations should be reusable building blocks any item,
  skill or spell can use, so new content is data, not new code.
- **The GM screen holds the real state.** Players only receive `playerState()`. Player actions arrive as requests and are
  checked on the GM side in `handleRequest` (`deckClaimOK` for deck requests). Never trust the deck to enforce a rule.
- **Every rule applies to every screen:** GM screen, TV (`#player`), decks (`#deck`) and online rooms.
- **This repo is public.** No licensed map art, no rulebook text dumps, no tokens, passwords or keys.

## 3. What players may know (information rules)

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

## 4. Rules authority

1. **Table rulings** (section 5) win over the book.
2. **The DCC RPG books** (Core Rulebook, GM's Toolkit, Atlas; PDFs in `C:\DCC`) for everything else. Cite the page in code
   comments when a rule comes from the book.
3. Where the book is silent, pick something simple, keep it light, and tell the GM it was your call.

Data sources: skills, spells and debuffs come from the GM's Home Brew Skills sheet (`src/data/catalog.json`); Mobs from the
books' bestiaries (`src/data/bestiary.json`). **Home-brew Skills are learnable only:** no crawler starts with home-brew content.

## 5. Table rulings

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

## 6. UI rules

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
  No more circles cut by walls (they made hard light cones and could disagree with the rules). The notes below describe
  the older circle look where they talk about pools and radii.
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
- **Animations:** each spell and skill gets its own animation over time (Magic Missile: two red laser beams from the eyes,
  sized by Mana spent).

## 7. Maps and content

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

## 8. Parked and planned (don't build unless asked)

- **Explore mode** is greyed out as "under construction" until combat is locked in. When it returns: a generated maze from
  labeled Gemini tile sheets (themes by color adjustment), very large (far beyond 100×100), built in chunks, with zones,
  landmarks, a minimap, auto-walk and fast travel.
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

## 8b. 🎮 Dungeon Diver Extreme, the game (v.0564, GM: "a huge pivot … a fully playable experience that could be done by 1 person")

**The game is the main focus now.** The table app stays online and working as it is (tag `vtt-v0563`); a separate simple combat map for play sessions comes
before the mid-January 2027 session. This replaces the older "GM-less play" and Explore-mode plans in section 8.
- `play/` opens `index.html#play`: the player's screen (`1610-game-screen.js`, `1612-game-hud.js`). It makes an unseen frame of the same app, `#engine-ID`, where `1600-game-master.js` is the GM with nobody at it
  and `1602-game-fight.js` runs the fights. `GAME` is 'play', 'engine' or '' (the table app). Same maps, light, sight, walking and `playerState()` limits. Saves start with `dccgame.` and use their own channel: never touch a table's saves.
- **Game changes stay in the game (v.0571, GM):** a rule, balance or gear change asked for while working on the game applies there only; the table app keeps its own rules. Only plain bug fixes in shared code reach both.
- **GM's decisions:** free walking with turn-based fights; player crawlers only (bots later); a roguelite. Numbers will be tuned as we go.
- **Its own rules since v.0578** (designed with the GM on Christmas 2026), all in `1601-game-rules.js`; the table's dice, Commit, Evade choices, Skills, Levels and 10-slot Health Bars aren't used in the game:
  - Out of 100: **your Accuracy is your chance to hit (v.0607, GM):** 50% for a new crawler (`GAME_ACC`), +2% a Rank. Mobs don't dodge, except a few whose special ability it is ("some mobs could have dodge as a special ability"): Riff Roughers 20%, Rayzers 15%, Scat Thugs 15% from floor 2, Pack Rats 10% from floor 3 (who and how much: Claude's call). It comes off your chance to hit, shows as 💨, and a Mob that is off balance or pinned can't use it. Every 1% past 100%, after Dodge, is 0.5% crit (GM); crit stops at 75%. **Talents alone must never get a weapon or Spell to 100% (GM); a scenario checks it** (92% at most today). Instant, no dice shown; the odds on screen are the odds rolled (`gOdds`). No critical fails. AI Favor is automatic: the next miss becomes a hit.
  - **Moving (v.0579, GM: "the 10 ft step rule is kinda meh"):** a turn is an attack + a move, or two moves; an ability, potion or Guard (the spare Action) takes the place of a move. No free steps. A move is 15 ft (`GAME_MOVE`; the rooms are small), Mobs 10-15, the Boss 20;
    a Mob that can't reach anybody with one move takes two. **v.0608 (GM): your own crawler is always the one selected for moving.** The outlines show whenever you can still move, and a right click walks there, in a fight and out of it. Left click picks who to hit; Move (M), or a click on your own crawler, makes the next left click move. WASD does nothing in a fight. The floor shows only outlines, never a fill: green round one move, red round two. Corners meet cleanly, never crossing. A walk never costs more than the outline showed, so dark squares don't cost double here. Only special features give a second attack.
  - Defending is automatic and free: Dodge, then Shield Block, then armor. Guard is a spare Action; there is no End turn button (v.0589, GM): Guard (Space) ends the turn when nobody is left to attack, and a second press always does (`gGuardEnds`). Health is a number (110 / 100 / 90 / 75); nothing comes back after a fight without the talent Catch Your Breath (5% of what's missing a point); Mana fills up to 40% (v.0610, GM; `gBreath`). Fights last about 5-6 rounds.
  - Four classes with **fixed kits, no picking Spells** (a starting weapon can be picked once the talent tree has opened one up, v.0604): Fighter, Rogue (Evasion since v.0608: +30% Dodge for a turn, and a melee Mob it dodges is open to a Backstab), Ranger, Wizard (staff; Dirt Clod to spam, Lightning Bolt as the nuke, Shield as the utility Spell; every caster gets one of each). Only casters have Mana;
    anybody else unlocks it with the first point in Magic or Healing. 0 gold to start, the Rogue 15. Skills run from Rank 1 to 15, climb by use, start over each run. **No Skill that does nothing** (Endurance, Tracking, Investigation, Sleight of Hand, Perception are shelved until they have a use).
  - **Sneaking (v.0581, GM):** the Rogue sneaks by default outside fights (C stands up); no other class has it, or sees the button, until its first point in the tree's Stealth branch (Claude's call, like Mana). Hidden crawlers kneel, and walk low when moving (`bodyCrouch`, 1594). Nobody can be spotted before their first step into an area (`t.g.at0`).
  - **Light armor looks like robes and wizard gear (v.0605, GM):** the `robe` look (`tools/build_robe3d.py`): pointed hat, long robe with bell sleeves, pointed shoes. In the game everything cloth wears it; the table app keeps its gambesons.
  - Armor is light / medium / heavy, no mail (its art is a second look for heavy). Common, Bronze, Silver, Gold, Legendary: the base bonus always stays, random affixes come on top. Anybody can wear anything.
  - Mobs come in groups (`GAME_GROUPS`); only the easy ones before the first saferoom. A Boss is only slowed by Shield Bash and breaks free of an arrow to the knee after a turn.
- **Attacks always wait for a target (v.0586, GM):** a button only readies the attack, even with one Mob in reach; the chance to hit stands over every Mob it reaches. Pointing at a Mob puts a gold ring round its base: that is who a click hits. Only the painted part of a figure can be clicked (`v25Painted`, 1579).
- **Character screen (v.0586, GM):** every number a crawler has (`gameCharHTML`, 1612; key P). A new stat goes on it in the same change.
- **Floor 1 (v.0613, GM: "include some mini bosses and the current boss should move the end of floor 1"):** Gaslamp District, Still Waters, Vibrant Walls, then Cypress Halls, where Crib Daddy waits; a saferoom after each of the first three (`GAME_RUN`, 1600). Each of the three has a mini boss (`mini` in `GAME_MOBS`, 1601): Captain Splatter (two guards; every third turn he shouts and they hit 50% harder the turn after), Old Snapper (every third bite is a Death Roll and holds you a turn), Count Coati (miss him in melee and he hits back). The last two guard the way out, which stays shut until they fall; the captain is in a side room and can be skipped. A mini boss is a bigger figure of its kind, and shrugs off Shield Bash and arrows like the Boss.
  **"mini bosses will drop a loot box it wont provide any other bonuses for now" (GM):** no Level, no extra viewers, no extra rest. The names, moves and numbers are Claude's; not measured. A longer floor gives no better loot grades (`GAME_DEEP`).
  **(GM, Dec 26): "work on the other bog bricks districts to add some more variety love to basicaly lock in the first floor"**: All four have their own look since v.0617. Next for floor 1: secret doors.
- **Water (v.0614, GM: "im fine with shallow water not slowing you down"), game only:** shallow water is looks only. In Still Waters deep water is walked around: 'Deep Pool' / 'Deep Pond' are props without a shape that block their squares, and the water is painted dark there.
- **Still Waters (v.0615; `1607-still-waters.js`):** the second quarter, on the GM's own art in `assets/tiles/stillwaters/` (the brick toned damper and browner than Gaslamp's: Claude's pick). One painted sheet of water over the whole map (`v25Water`, worked out from the seed on every screen, never in the shared state), daylight instead of torches (`Sunbeam`), about 20 swamp props, five kinds of rooms. Its shapes go into the Gaslamp's kit (`stillKit`) and wear the same picture; `tools/paint_district_swatches.py` adds colours to it.
- **Vibrant Walls (v.0617; `1609-vibrant-walls.js`):** the third quarter, a living jungle on the GM's art: daylight, clear pools to walk round, 17 props of its own, five kinds of rooms. Caps, petals and leaves wear plain swatches; only small spots glow (a whole glowing shape burns out to white). A colour name the kit doesn't know (`no cell …` in the console) stops every prop from being drawn.
- **Cypress Halls and the Boss (v.0616, GM: bigger, "a drum kit in his room", "trash princess guards that help him out", "all his attacks from the book but modified to fit the game"; `1608-cypress-halls.js`):** one jazz hall on the GM's blue brick, panelling and herringbone: a raised stage at the far end, him behind his drums, café tables 2 x 2 squares (GM: "make the tables bigger"). His moves are at `GAME_MOBS` (1601) and `gMobTurn` (1602):
  Pocket Groove up close (Woozy, -15% Accuracy), Stick-Click at 30 ft (Stuck), Downbeat on everybody within 30 ft every third turn, with a warning the turn before (Fatigued, a quarter less damage). A disarm near the kit doesn't last. Three turns beside him, or a melee crit on him, gives Sepsis. A Trash Princess per crawler and one more guard him (no gold or viewers) and are his backup too; once he's hurt they sometimes hit each other. Numbers are Claude's; not measured.
  **Districts shouldn't look alike (GM: "getting a bit hung up on the walls being very simliar between region"):** Vibrant Walls is living jungle with no brick, Cypress Halls a blue and wood jazz hall.
- **Three saferooms a floor (v.0596, GM: two; a third since v.0613):** the last one right before the Boss; you can rest once a floor (`gRests`, 1600), and the talent Room Service (Healing, was Regrowth) makes it twice. A floor is one time through GAME_RUN; the later saferooms don't count as deeper for loot (`GAME_DEEP`).
- **The saferoom is a small tavern (v.0609, GM: "shrink the safe room size a bit and add additional details"):** 11 x 8 squares, `1606-game-saferoom.js`: `DRESS.tavern` lays out the hearth, bar, tables and band corner; `gameCozy()` adds rugs, firelight and a string of lights (looks only).
- **Chests stay and open (v.0609, GM: "instead of chests dispearing can they just open"):** the object gets `open`, the lid swings back (`v25ChestModel(open)`).
- **Second Wind** works once a floor, not once a fight (v.0586, GM; `t.g.wind`).
- **Exits are in walls (v.0586, GM):** `gameExit()` (1600) puts every door, gate and stairs in a flat stretch of wall, never out on the floor.
- **Doors (v.0588, GM), game only:** wall-high, on hinges, swinging open and staying there (`1611-game-doors.js`). The table keeps its low doors under stone.
- **Every Skill says what it does (v.0588, GM):** one line in `GAME_SKILL_SAY` (1601), shown in the Skills window; a tree node must say what it does in plain words too, with the total for the points in it (3%, then 6%, 9%; v.0592, GM: `gNodeText`, `GAME_NODE_SAY`) and just the thing you get, no "first … then" or "teaches you" (v.0593, GM).
- **Attacks are acted out (v.0590, GM):** a crawler turns to whoever it attacks (`gFace`, 1602) and swings: every one-handed weapon like the sword (an axe or a mace gets it by itself, `gSwingOf`), the daggers one after the other (`BODY_SWINGS`, 1594; which weapon and when the blow lands: `GAME_SWING`, 1601). Damage shows when the blade lands. v.0591 (GM): Cleave is a flat slice across at shoulder height, and every swing leaves a swoosh along the blade's real path, white at the tip fading to silver.
- **Minimap (v.0594, GM):** top right (`1613-game-minimap.js`): thin wall outlines of explored ground only, red dots for Mobs in sight, blue for the party, squares for doors (hollow = open), diamonds for exits and chests, green for people (v.0608, GM). North is always up.
- **Parry (v.0595, GM):** the Rogue's left hand holds an off-hand dagger (`offhand` gear, `off` in GAME_CLASSES) whose stat is Parry, 6-12% by grade: a melee hit does nothing; shots and Spells can't be parried. Nobody else can use one.
- **Shop (v.0595, GM):** pointing at a price shows what's worn in that spot (`gameCmp`).
- **Few loot boxes (v.0608, GM: "fights should not drop loot boxes other than bosses"):** ordinary fights give gold; boxes come from chests, quests and Bosses. In the bag they have their own section with Open all. Pointing at gear in the bag boxes what it would replace.
- **Shields are loot (v.0608, GM):** +2 / 4 / 6 / 8 / 10% Block by grade.
- **Bosses call for backup (v.0608, GM: "generally have adds … that will continue to spawn"):** every 4 rounds (`GAME_BACKUP`) one Mob for each crawler, at most two each at once; no gold or viewers for them, and they run when he falls (numbers: Claude's call). Not measured.
- **Say what was stopped (v.0608, GM):** a hit reads "−26 (blocked 12)"; the same for absorbed damage.
- **Short text (v.0608, GM):** "keep text simple and short as possible reduce wordiness anywhere possible". Ranks 5, 10 and 15 are only mentioned for weapons and Spells.
- **Loot (v.0594, GM):** 1 piece in 4 is a weapon or shield; boxes can hold any kind (what a class can't use is for selling), the shop only what you can use; the last two kinds never repeat (`gameLootItem`).
- **Loot grades (v.0597, GM: "a very low chance of getting silvers early on and extremely rarely a gold"):** `GAME_TIER_ODDS` (1601) is the one table, by how deep you are, for boxes and the shop alike: the first area 3% Silver, 0.3% Gold, no Legendary; the second 12% and 2.6%. A Boss Box is still at least Silver.
- **Sneaking past a group (v.0597, GM: lower for a new Rogue; "the group checks together but the chance drops a bit for each additional member"):** one roll a group (`gSneakOdds`, 1601), 5% less for each extra Mob: 70 / 65 / 60% against 1 / 2 / 3 Pack Rats, when they could first see you and again within 10 ft. No rings on the floor (GM: visual noise).
- **Walking feels smooth (v.0598, GM: moving felt "unresponsive and jumpy"; "lets focus on mouse movement"):** the mouse is the main way to move. The figure never waits for an answer mid-walk: each square is sent just before it reaches the last (`gameStep`, `GP.sent`, `gameAnswer`, 1610), and the game master's answer always wins. A click puts a pale ring down at once, goes to the open square beside a wall or crate, and re-plans round what comes out of the dark. The camera glides after you, timed by the clock, never per frame.
  **Never draw for nobody:** in the game the flat board's fog, darkness, glow, buff rings and walking streaks aren't drawn, in either copy of the app (1600). They froze the page about 0.15 s a square. A new flat-board layer must be skipped the same way.
- **Walking pace (v.0584, GM: lower it in and out of combat):** `GAME_SQ_MS` (1601), 250 ms a square for everybody. Attacks and Mob turns wait until the walk is over.
- **Favorites (v.0578, were Fame):** v.0582 (GM): viewers and Favorites are two different numbers. Favorites grow steadily with what you do (a tally nobody is shown, `g.hype`; 15 = 1 Favorite since v.0606, 10 before) and are only shown once the run is over, for the class that earned them; viewers snowball off the same tally (`gCrowd`, plus luck). Never show the tally or a rate. Every class has its own tree. Points cost 50, 100 … 350, then +100 each, then +200; resets are free. Old Fame is a pool any class can use.
- **Talent tree (v.0602, built from the GM's Google Sheet "Dungeon Diver Extreme talent tree"; the GM edits it, so read it again before changing talents, and keep both the same):** every class sees all 11 branches of 16 plus 11 links, 188 talents; `1605-game-talents.js` has the data, 1601 / 1602 what they do, `1614-game-tree.js` the screen
  (drag, zoom, small map, fixed side panel). What one step costs in points (v.0604, GM): diamond (stat) 1, hexagon (strong passive) 2, octagon (Skill, Spell or game changer) 3, circle (capstone) 5; Health in the middle 1. The panel doesn't name the branch or what comes next (GM: "that should be obvious in the tree itself"). GM's look: no numbers on nodes, diamonds and hexagons fill from the bottom, icons dark until full, then white. Unlocks are per class; `sig` is what a class gets instead.
  **Stats (v.0604, GM):** every other talent on a path is +1 to a stat: 8 of each branch's 16, "peppered … like connecting nodes", and each branch starts with its own. `GAME_STATS` says what a point does, the GM's own list since v.0607: Strength +2% melee damage (not daggers, rapiers, spears), 1% less damage taken; Dexterity +1% melee and ranged Accuracy, +1% damage with daggers, rapiers, spears; Constitution +5 Health; Intelligence +1% Spell Accuracy, +1 Mana; Charisma +2% viewers (so Favorites too), 2% cheaper shops. Claude's additions: Dexterity's 1% also for bows and crossbows, Intelligence +1% Spell, wand and healing strength and wand Accuracy, unarmed counts as Strength. No breakpoints for now (GM). There are no spears yet.
  **One talent, one thing (GM):** "if a talent provides health it should not provide anything else". Class versions of capstones may add to theirs. A stat may do two small things.
  **Weapons (v.0604, GM):** the third talent of every weapon branch (a hexagon, `wp`) opens up a weapon to start runs with, picked while making the crawler; a class that has it already gets another. `S.weapon` is what's in hand, and `gIs` says what kind it is; abilities and talents that need a kind name it with `on`. You can equip what you've opened up or your own class's. Talents set aside in the rework are on the sheet's "Old talents (v.0603)" tab; their rules are still in 1601 / 1602, so bringing one back is one line of data.
  Next: the loadout (weapon attack plus 3 Skills or Spells; today everything unlocked is on the bar), Cleric as a starter class (Renew, and its own capstones), art polish. Icons in `assets/skin/talent-icons.svg` starting with g- are the GM's; the others are placeholders from game-icons.net (CC BY 3.0: keep the credit in the README and the file).
  The lines between talents never show through a node (v.0603, GM).
- **Any weapon, for anybody (GM, Dec 26, the long run):** "i want ppl to be able to find and use any weapon they want in runs not just the starting equipment". The rules can do it since v.0604; the limit left is `gWeapons()` in `gameBag` (1600) and the bag window (1612).
- **Pinned: a mastery tree (GM, Dec 26):** opens once you have two different capstones, for unusual builds like stealth magic. Don't build yet.
- **Pinned: nobody gets the whole tree (GM, Dec 26):** "it should be nearly impossible to get every point either thru expense or thru hard caps". Which of the two isn't decided. Don't build yet.
- **Pinned: endless mastery talents (GM, Dec 26):** "insanely expensive but infinite and get more expensive each time", after the tree. Don't build yet.
- **Long-run goal (GM, Dec 26):** the game runs "through the 6th floor of the dungeon eventually". Today one floor repeats and gets harder; judge talent and stat numbers against six floors, not one.
- **Pinned: big, short Accuracy buffs (GM, Dec 26):** "bards or some other classes has buffs that can raise accuracy temp or even a self buff for warriors rogues that bumps it up dramatically for 1 or 2 turns basically making crits a thing for a round or 2"; "great for co op". They may go past 100%: the limit is for talents that are always on. Numbers not agreed.
- **Pinned: a Summoner class (GM, Dec 26):** very squishy, with an extra tree of its own planned, "maybe a necromancer / summoner"; the details come later. Don't build yet.
- **How attacks look (v.0603, GM: "ditch the old style animations we had for mobs and other attacks besides the new ones we have setup for swinging"), game only:** `1615-game-attacks.js`. Crawlers act it out (`BODY_SWINGS`: swing, punch, kick, bow, cast), Mobs lunge, and what flies is one streak in the swoosh's style (`GAME_STREAK`). A new attack gets one of these, never an effect from the table app.
- **Leveling (GM, Dec 26): "id like to make leveling too slow then massage it upwards instead of to fast and trying to tone it back".** When a price or payout is in doubt, pick the slower one.
- **Difficulty target:** a new crawler nearly always dies to the first Boss, about half win at 6-7 points (a mid-tier talent), casters start weak and finish strong; never hopeless forever. Checked in the big sweeps with `python tests/play_game.py` (real maps, a stand-in player) and `node tests/sim_game.js` (quick and rough).
  Not measured since v.0601; v.0607 changed hitting and every stat. Measured in v.0579, new → 7 points: Fighter 12 → 42%, Rogue 2 → 25%, Ranger 12 → 42%, Wizard about 7 → 20%.
- **Too hard and too slow first, then tone it down (GM, Dec 26):** "the game should be much slower and harder to start with. and we will tone it down". When a number is in doubt, pick the harder one. v.0606: each floor adds 60% of the first floor's Health and 35% of its damage (`GAME_FLOOR_HP`, `GAME_FLOOR_DMG`; 30% and 15% before), the Boss too, and runs pay a third fewer Favorites (`GAME_HYPE`). Floor 1's Mobs are unchanged. Not measured.
- **Dying early is fine (GM, Dec 26):** "im 100% ok with lvl 1 crawlers dieing before reaching the first safe room". Don't ease the first area because of it.
- **No 3D, no game (v.0611):** a browser that refuses 3D gets a message saying how to turn it on (`v25Fail`), never an empty board; the table app falls back to 2D. Make every 3D renderer with `v25Renderer`, and hand it back when its screen closes (`gameDollEnd`; v.0612): Chrome allows 16 open at once and shuts the oldest, the board. Only a refused renderer counts as "no 3D", and the message shows the browser's reason.
- **Mobs hit 30% harder (v.0601, GM: "it feels kinda easy now"):** `GAME_MOB_DMG` (1601), ordinary Mobs only, not the Boss (Claude's call). Not measured: the numbers above are from before it.
- **Claude's calls, open to change:** Levels give +10 Health; a loot box holds one piece of gear (3 in 10 a weapon or shield your class uses) and sometimes a potion; gear sells for a quarter; Mobs you've beaten once show their numbers (the Wizard's Lore shows them all); Mobs notice you within 45 ft; Mobs that
  lose sight of you for three rounds give up; all the tree's nodes beyond what the GM named; the people's names; Gnawtria left out until it has art.
- **What a crawler starts with shows while making them (v.0566, GM):** `gameCrawler()` makes both the preview and the real crawler; change starting gear only there.
- **Props are solid (v.0570, GM), game only (`map/1597-solid-props.js`):** they block everybody, except low ones (`PROP_STAND`), which can be climbed and give +10% Accuracy against anybody lower. A new prop is solid unless listed there. `gameClear()` takes away whatever blocks the only way to something.
- **Pinned by the GM (don't build yet):** later classes and how they unlock: Sorcerer (Wizard 3 points), Duelist (Fighter 3 + Rogue 3), Monk (Fighter 3 + Ranger 3), Cleric (Fighter 3 + Wizard 3), Paladin (Fighter 5 + Cleric 3), Warlock (Rogue 5 + Sorcerer 3; keeps a dagger), and odd end-game ones; no characters from the books.
  Skills to Rank 20; achievements; clean animations for everything; more armor variety and looks (late polish); more Spells; a use for the shelved Skills; saving outside the browser; more floors and biomes; the rest of the UI rework.
  In since v.0608: Fortune's Restock (20 gold, doubling at that shop; 10 with the second step) and Bigger Shelves.
- 🐞 in the game copies a report to pass on (v.0578): the table's version sent it to the hidden game master, where nobody would see it.
- **Gaslamp District (v.0599, GM: use the book's own areas of the Bogbricks "to judge the look"; real 3D props "push to have a good variety … make the space look lived in"):** the first themed quarter, in the game only, the first area of every run since v.0601 (six streets,
  five fights; GM: "it should be a challenge for a lvl 0 crawler to even reach the first safe room"). `GAME_TEST` (1600) is a street on its own for tests: `gameAct('gaslamp')`. Its art is in `assets/tiles/gaslamp/` (the GM's Gemini sheets), its shapes in `1598-gaslamp-kit.js`, everything else in `1603-gaslamp.js`. Walls, tops and curbs follow `v25Dir()`; Stone's
  other pictures (doors, chests) are still shared. The sidewalk's curb is looks only. Next, in this order (GM): the whole quarter with bigger rooms (+30-40%) and secret doors, the new talent tree screen, then talents and loadouts a few branches at a time.
  Later quarters: Still Waters, Vibrant Walls, Cypress Halls (the Boss's jazz hall). Biomes other than Stone and this one stay shelved.
  v.0600 (GM: "walls that look like store fronts with windows and doors", decorative only; "sewer grates … cones on the street with the construction signs" so you can't just walk straight through every time): shop fronts and house doors and windows
  are built shapes hung on the walls (`gasFronts`; six shops, `GAS_PROPS` `looks` / `doors`), their pictures painted by `tools/paint_shopfronts.py` into the one shared props picture (2048 x 1024). Every street has obstacles that really block
  (`GAS_STREET`: works, open manholes, carts, planters, a fountain), never closing off a way through. Shop names are made up; nothing opens.
- **Load screen (v.0618, GM: "start hiding the maps loading behind a load screen"; `1616-game-load.js`):** the area's card stays up until every picture is in and the 3D board has drawn it, then fades. Pictures count by themselves
- **Faster loading (v.0621, GM: "Faster map loading"; `1619-game-shaders.js`):** most of a first visit's wait is the graphics card preparing shaders, not laying out the map. They're all asked for at once behind the load card, nothing is drawn while a map is laid out, and every area has the same number of lights (topped up with unlit ones), because **a different number of lights means a new set of shaders**. Keep it that way when adding lights.
  (three.js, `new Image()`, the crawlers' shapes), so a new area needs nothing extra. Nothing you press reaches the game until then (`gameCovered()`), and a missing picture gives up after 12 seconds.
- **⚙️ Options (v.0619, GM: "an options menu … like an sd hd mode toggle for laptops or low power vid cards"; `1617-game-options.js`):** Graphics is Auto (the 1583 steps), SD (Light 3D at plain resolution) or HD (everything on), kept per device for the game only.
  Auto quality never overrules SD or HD. **Ultra** (v.0620, `1618-game-ultra.js`; numbers in `GAME_ULTRA`) is HD plus moving shadows, six shadow lights at twice the sharpness, soft shading in corners, stronger lamps over less fill light, and damp ground. It must never slow the other three, and Auto never picks it.
- **Pretty, never bloated (GM: "always keep a mind on performance"):** still props of an area wear one picture with no vertex colours so they join (`v25JoinProps`, one shape per stretch of map), most props stay under about 1,000 triangles, most lamplight is painted.
  A new area isn't done until it has run on the GM's laptop; aim for 30 frames a second.
- **No token bases in the game (v.0599, GM: "is it time to lose the token bases"):** everybody stands on the ground in a thin blue or red ring (`V25_BASES`, 1578). The table keeps its bases.
- **3D enemies are next in line (GM, Dec 2026: "move on from the 2d sprites for enemies as well"):** don't cut new 2D sheets for the game.
- Test it with `python tests/run_game.py PART` (section 1, step 4).

## 9. Desktop app (v.0478, GM: an installed .exe that doesn't need GitHub)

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

## 10. Local copy

The GM's PC keeps an older copy in `C:\DCC` (`dcc_vtt_core.html`, versions backed up in `C:\DCC\backups`). It does not update
itself and lacks the `assets/` folder, so the GitHub Pages link is the up-to-date version. Don't overwrite files there
without asking; if asked to update it, move the old file to `backups/` under its version number first.
