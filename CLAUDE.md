# DCC: Dungeon Diver Extreme and the DCC VTT

Two apps share this repo and one code base:

- **🎮 Dungeon Diver Extreme**, the game (`play/`): the main focus now.
- **The DCC VTT**, the table app (`index.html`): stays online and working as it is.

## 0. Read the right file first

This file is what every change needs. **Before changing anything, read the file for what you're working on, and only that one:**

| Working on | Read |
|---|---|
| The game: `play/`, `src/js/game/`, talents, its fights, loot, quarters | `docs/GAME.md` |
| The table app: GM screen, TV, decks, table rulings, desktop app | `docs/VTT.md` |
| Anything drawn in 3D: props, walls, figures, light, speed (either app) | `docs/BOARD-3D.md` too |
| The map generator or the map library (either app) | `docs/MAPS.md` too |
| Why something old looks the way it does | search `docs/HISTORY.md`, don't read it through |

- **Game changes stay in the game (GM):** a rule, balance or gear change asked for while working on the game applies there only (behind `GAME` or `state.game`). Only plain bug fixes in shared code reach both.
- These rules were set by the GM (the owner) over many sessions. **Follow them without being asked.** If a request conflicts with one, point it out and ask before going ahead.
- **A new standing rule goes in the file it belongs to, in the same change.** Say what's true now in a line or two and replace the line it changes; don't stack version notes. Only add here what both apps need: this file is loaded into every chat, so keep it under 12 KB.
- The README covers the folder layout.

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
     fight, saferoom, sewer, minis, boss, continue, gaslamp, districts, talents, minions, procs, wizard, loading, options, ultra, table). Never ship with a failing test. A color or wording tweak needs the build check and one screenshot.
   - **Tests run in a sub-agent (GM, Dec 2026):** build it, see for yourself that it basically works, then hand the full tests, small fixes and the push to a sub-agent, so the GM can go on talking. One browser test at a time (memory); the next change goes in its own `git worktree`. Balance and design questions come back to the GM. A tiny tweak needs no sub-agent.
   - **Keep it short (GM, Dec 2026: "is there anyway to shorten the test time"):** the part for what changed plus `title`, and one more only if the change edits code that part covers. Nothing runs twice on the same code. Versions waiting together are tested once, as one. A look or a sound needs its own part only. The rest is for the big sweep.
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
- **This repo is public.** No licensed map art, no rulebook text dumps, no tokens, passwords or keys. The game (`play/`) uses nothing from the books: no names, art, Mobs or text (GM, Jan 2027; `docs/GAME.md`, 6b).
- **Secrets are filtered in `playerState()`** (`src/js/net/0170-sync.js`, one function: add a step there, never a layer), not just hidden on screen. Never show the damage or outcome of an attack or trap before its animation has played out. The full information rules are in `docs/VTT.md`, section 1.
