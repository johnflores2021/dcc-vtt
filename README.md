# DCC VTT — Dungeon Crawler Carl virtual tabletop & combat tracker

The app is **one file: `index.html`**. Open it as is for the GM screen; add `#player` for the TV window or `#deck` for a player deck. GitHub Pages serves it from this repo, and a copy runs from `C:\DCC`.

`index.html` is **built** from the readable source in `src/`. Don't edit `index.html` by hand. Edit `src/`, then run:

```
python build.py           # writes index.html
python build.py --check   # confirms index.html matches src/ (changes nothing)
```

You only need Python 3. There are no packages to install.

## Where things live

| Folder | What's in it |
|---|---|
| `src/page.html` | The page shell. `@@` lines are filled in by the build. |
| `src/css/app.css` | All styles |
| `src/js/core/` | State, saving, undo/commit, helpers, input, the campaign save file |
| `src/js/rules/` | Rulebook mechanics: rolls, damage, combat steps, declarations, debuffs, interrupts, stealth |
| `src/js/map/` | Fog, sight, light, movement, walls, doors, elevation, liquids, props, traps, neighborhoods |
| `src/js/screens/` | Board drawing, GM panels, phase bar, tooltips, animations, VFX, tours, TV broadcast look |
| `src/js/dice/` | Roll card, 3D dice, AI Favor rerolls |
| `src/js/deck/` | Player deck: claiming, moves, inventory, spells, wizard |
| `src/js/crawlers/` | Sheets, random crawlers, races/classes, bestiary, mob builder, pets |
| `src/js/items/` | Loot boxes, crafting, workshop, shops, Item Maker, item mechanics, campaign kits |
| `src/js/net/` | GM ⇄ player sync and request checks |
| `src/js/boot/` | Startup |
| `src/online/` | Online rooms (Firebase) |
| `src/data/` | Bestiary, catalog (skills/spells/debuffs), races & classes, neighborhood guides |
| `src/data/art/` | Built-in token pictures (`slug.webp`) and their crop and group info (`art.json`) |
| `assets/vendor/three/` | Three.js (MIT licence), used by the 🧊 2.5D board |
| `desktop/` | The installed Windows app (Electron): Host / Join launcher, game server and relay, updater, installer script |
| `maps/` | All neighborhoods and their maps (`maps/<Neighborhood>/neighborhood.json` + one file per map). A **read-only library**: the GM app's 🗺 Map library shows them and imports one onto the board being edited (`1416-online-maps.js`, `1417-map-gallery.js`); maps are added or removed in the repo, not from the app. Saved, already-set-up boards are separate (`boards/`). This repo is public: no licensed map art here |

## Rules and notes

`CLAUDE.md` holds the rules every change needs. `docs/GAME.md` is the game, `docs/VTT.md` the table app, `docs/BOARD-3D.md` the 3D board and `docs/MAPS.md` maps and the generator (both apps). `docs/HISTORY.md` is old notes, for searching.

## How the code fits together

- **All `src/js` files run as one script, in number order.** The folders are only for finding things. `0230-gm-side-panel.js` runs before `1190-loot-names.js` no matter which folder each is in. A later file can use, or wrap, anything defined in an earlier one.
- **To add code, add a file** whose number falls between its neighbours, for example `1195-my-feature.js`. The numbers go up in steps of 10 to leave room. The build stops if two files share a number.
- **Many features are layered:** a later file replaces a function with a version that calls the earlier one (`fn = (orig => function (...) { … orig(...) … })(fn)`). When you change a behaviour, search all of `src/js` for the function's name to find every layer. Merging those layers back into one plain function, whenever a function gets touched, is the ongoing cleanup. Already merged: `playerState()` is one function in `src/js/net/0170-sync.js` (v.0471); add a step there, don't wrap it.
- **The GM screen holds the real state.** Players only ever receive `playerState()`, a filtered copy. Players send requests that the GM side checks in `handleRequest`.

## Conventions for new features

- **Hidden rolls:** any roll the players don't see (passive checks, GM-side rolls, checks whose result is secret) must call
  `hiddenLog(cat, { who, label, total, dc, nat, ok, dis, detail })` so it shows in the GM's 🙈 Hidden rolls list, in the right
  subtab (`HIDDEN_CATS` in `src/js/rules/1435-hidden-rolls.js`: traps, listening, stealth, spotting; add a category if none fits).

## Credits

Most of the talent icons (`assets/skin/talent-icons.svg`, every id that doesn't start with `g-`) are from [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
