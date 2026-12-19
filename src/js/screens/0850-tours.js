/* ---------- v.0056: guided tours (a first-open offer, a ❓ Help topic picker, spotlight walk-throughs) ---------- */
// ===== Guided tours: each topic spotlights real controls one step at a time. Read-only: the tour never changes the game =====
const TOUR_SEEN = IS_DECK ? 'dccTourSeen_deck' : 'dccTourSeen_gm';
const tourGM = k => () => { if (tab !== k) { tab = k; renderSide(); } };
const tourDeck = k => () => { if (deckTab !== k) { deckTab = k; renderDeck(); } };
const tourMenu = id => () => { const d = document.querySelector(`#topbar details[data-menu="${id}"]`); if (d) d.open = true; };
const tourTool = name => () => { if (gmTool !== name) openTool(name); };
const GM_TOURS = [
  { k: 'start', icon: '🧭', name: 'The GM screen', sub: 'A quick lap around everything', steps: [
    { t: 'Welcome, GM', x: 'This screen is yours alone: secret DCs, mob stats and every crawler\'s full bag live here. Players see the TV window and their own phone decks. Use Next and Back (or the arrow keys); Esc ends the tour.' },
    { sel: '#topbar .tb-mid', t: 'Floor and round', x: 'The Floor number (F) feeds DCs, loot and crafting tables. RND is the combat round, and the five pills show which combat step you are on.' },
    { sel: '#topbar .tb-slider', t: 'Explore or Battle', x: 'Flip between free exploration and the battle grid. Combat buttons appear on the Battle side.' },
    { sel: '#topbar .tb-clock', t: 'Collapse clock and rest', x: 'Time until the floor collapses. +1h lets an hour pass; 💤 Rest runs short, long or full-day rests for crawlers in a saferoom.' },
    { sel: '#topbar details[data-menu="tools"] .tb-drop', go: tourMenu('tools'), t: 'GM Tools', x: 'Crawler wizard, Mob Builder, loot boxes, advancement, crafting, shops and the campaign deck. Saving, the TV window and player decks are down here too.' },
    { sel: '#topbar details[data-menu="toggles"] .tb-drop', go: tourMenu('toggles'), t: 'Toggles and house rules', x: 'Grid, fog, animations and the optional house rules. Anything marked "house rule" is off the book; leave it OFF for rules as written.' },
    { sel: '#maptools', t: 'Map tools', x: '✏️ Edit opens the map generator; 🛠 Advanced edit has walls, windows, doors, lights, height, water, props and fog.' },
    { sel: '#wrap', t: 'The board', x: 'Tokens live here. Click one to inspect it and drag it to move; in combat its reachable area is shown as it moves.' },
    { sel: ['#dock', '#topbar [data-act="toggleDeck"]'], t: 'The GM Deck', x: 'The strip along the bottom: everyone in the scene at a glance, plus quick Search, Sneak, Parley and other checks while exploring. 🛠️ GM Deck in the top bar shows or hides it.' },
    { sel: '#tabs', t: 'Side tabs', x: 'Inspect, Tools (combat and checks), Tokens, Sheet, Bestiary, Objects, Library, Map, Assets and Session (online play).' },
    { sel: '#topbar [data-tour="help"]', t: 'Help any time', x: 'Pick a topic here whenever you want a walk-through of one part: combat, inventory, crafting and more.' }] },
  { k: 'map', icon: '🗺️', name: 'Maps and tokens', sub: 'Load a map, draw walls, place mobs', steps: [
    { sel: '#panel', go: tourGM('map'), t: 'Map tab', x: 'Load the battle map image, set its grid and lighting, and load or save map setups.' },
    { sel: '#maptools', t: 'Walls, doors and lights', x: 'Walls block movement and sight; windows block movement only; sight lines block sight only; move lines block movement only. Doors open and close. Lights brighten dim or dark maps.' },
    { sel: '#maptools', t: 'Fog of war', x: 'Fog hides what the crawlers can\'t see. Sight sets how far each crawler\'s light reaches.' },
    { sel: '#panel', go: tourGM('bestiary'), t: 'Bestiary', x: 'Every Mob, Elite and Boss with its stats. Add one straight onto the board from here.' },
    { sel: '#panel', go: tourGM('traps'), t: 'Traps', x: 'Place traps, set their trigger range, and see which are armed. Traps spring on their own when a crawler steps on one or comes within range.' },
    { sel: '#topbar details[data-menu="tools"] .tb-drop', go: tourMenu('tools'), t: 'Mob Builder and saving', x: '🛠️ Mob Builder makes custom mobs. 🗺️ Save this map\'s setup keeps walls, lights and tokens for next time.' }] },
  { k: 'crawlers', icon: '🧙', name: 'Crawlers', sub: 'Create crawlers and read their sheets', steps: [
    { sel: '#topbar details[data-menu="tools"] .tb-drop', go: tourMenu('tools'), t: 'Crawler Creation Wizard', x: 'Step by step: stats, race, class and starting gear. 🧬 Race, Class & Deity changes those later.' },
    { sel: '#panel', go: tourGM('sheet'), t: 'Sheet', x: 'The selected crawler\'s full sheet: stats, Skills, Spells, gear and Inventory. Edits here are the GM\'s final word.' },
    { sel: '#panel', go: tourGM('inspect'), t: 'Inspect', x: 'A quick look at whoever is selected: Health Bar, Debuffs, Hotlist and attacks.' },
    { sel: '#topbar details[data-menu="tools"] .tb-drop', go: tourMenu('tools'), t: 'Advancement', x: '📈 Advancement & Grinding handles level-ups, Stat points and Skill training.' }] },
  { k: 'explore', icon: '🔦', name: 'Exploration', sub: 'Checks, time and saferooms', steps: [
    { sel: '#topbar .tb-slider', t: 'Explore mode', x: 'Free movement and role-play. No rounds and no Actions to count.' },
    { sel: ['#dock', '#topbar [data-act="toggleDeck"]'], t: 'Quick checks', x: 'Select a crawler, then press Search, Interact, Sneak, Parley or Lore to set up that check in the Tools tab.' },
    { sel: '#panel', go: tourGM('combat'), t: 'Skill / Stat Check', x: 'Set the DC and roll. The crawler\'s deck gets the roll card to reveal or reroll with AI Favor.' },
    { sel: '#topbar .tb-clock', t: 'Time', x: 'Time always rounds up to whole rounds. The collapse clock counts down; rest only in a saferoom.' }] },
  { k: 'combat', icon: '⚔️', name: 'Combat', sub: 'The five steps of a round', steps: [
    { sel: ['#topbar [data-act="startCombat"]', '#topbar [data-act="nextStep"]', '#topbar .tb-slider'], t: 'Starting a fight', x: 'Switch to Battle, then ⚔️ Start combat (or Surprise round). Round "S" is the setup before round 1.' },
    { sel: '#topbar .tb-mid', t: '1 · Declare', x: 'Mobs show their targets and intent. Crawlers see what\'s coming on their decks.' },
    { sel: '#topbar .tb-mid', t: '2 · React', x: 'Crawlers Evade, Intervene or plan a Step, then lock in from their decks. The Next button gets a ✓ once everyone is locked.' },
    { sel: '#topbar .tb-mid', t: '3 · Resolve', x: 'Mob actions land: damage and Debuffs are applied, DR included.' },
    { sel: '#topbar .tb-mid', t: '4 · Act', x: 'Crawlers spend their Actions: attack, cast, move, use Hotlist items. Crawlers can go in any order or together.' },
    { sel: '#topbar .tb-mid', t: '5 · Clean Up', x: 'Debuffs tick down and effects end. Then on to the next round.' },
    { sel: ['#topbar [data-act="nextStep"]', '#topbar .tb-row2'], t: 'Next, undo, reset, end', x: 'The gold button runs the next step. ↶ undoes, ⟲ restarts the round from step 1, End finishes the fight.' },
    { sel: '#panel', go: tourGM('combat'), t: 'Skill / Stat Check', x: 'Set up checks and roll. Rolls show up for the GM and on the crawler\'s deck.' }] },
  { k: 'loot', icon: '🎒', name: 'Inventory, loot and shops', sub: 'Bags, loot boxes, piles and shops', steps: [
    { sel: '#panel', go: tourGM('sheet'), t: 'Inventories', x: 'Each crawler\'s bag is on their Sheet. Players manage their own from the deck; only you and they see the full bag. Misc. Junk requests wait here for your OK.' },
    { sel: '#topbar details[data-menu="tools"] .tb-drop', go: tourMenu('tools'), t: 'Loot boxes and shops', x: '🎁 Loot Box Generator rolls boxes by tier. 🛒 Shops lets you stock and open a shop; open shops appear on player decks.' },
    { t: 'Loot piles', x: 'When a mob falls it leaves a 💰 pile on the map. A crawler within 5 ft can pick it up from their deck.' }] },
  { k: 'craft', icon: '🔨', name: 'Crafting', sub: 'Requests, rolls, tables and recipes', steps: [
    { sel: '#modal .mdl-card', go: tourTool('craft'), t: 'Crafting & Enchanting', x: 'Players plan projects in their deck\'s Workshop. Requests queue here for your OK; the crawler then rolls on their deck.' },
    { sel: '#modal .mdl-card', go: tourTool('craft'), t: 'Tables and recipes', x: 'Crafting tables (tier 1–10) add to the check and grow one tier per new Floor. Recipes saved here let players brew potion batches.' },
    { t: 'Results', x: 'A success makes the item; a failed roll salvages some materials back. Your own Craft and Enchant buttons roll through the crawler too.' }] },
  { k: 'online', icon: '🌐', name: 'Online play', sub: 'Rooms, player links and the TV', steps: [
    { sel: '#panel', go: tourGM('session'), t: 'Session tab', x: 'Open an online room here and share the player links. Each player claims a crawler on their phone deck.' },
    { sel: ['#topbar [data-act="coverOn"]', '#topbar [data-act="coverReveal"]'], t: 'Cover the TV', x: 'Hide the board on the TV while you set up, then reveal it.' },
    { sel: '#topbar [data-act="openPlayer"]', t: 'TV window', x: 'Opens the players\' TV view. It only ever shows what players may see.' }] }];
const DECK_TOURS = [
  { k: 'start', icon: '🎭', name: 'Your deck', sub: 'A quick lap around your crawler', steps: [
    { t: 'Welcome, crawler', x: 'This deck follows the crawler you claimed. Your full Inventory is private: only you and the GM see it. Use Next and Back; Esc ends the tour.' },
    { sel: '#deckApp .deckHead', t: 'Your crawler', x: 'Name, level, race and class, and the Floor you\'re on. Release crawler frees them for someone else and takes you back to the pick screen (or Spectate from there).' },
    { sel: '#deckApp .deckBars', t: 'Health, Mana, Actions', x: 'HB slots (Health Bar), MP, Actions (AP) and AI Favor. Buffs and Debuffs show as chips under them.' },
    { sel: '#deckApp .tiles', t: 'At a glance', x: 'Evade bonus, DR, Move speed, and the round and combat step.' },
    { sel: '#deckApp .subtabs', t: 'Tabs', x: 'Combat, Skills, Spells, Inventory, Workshop and Story. A Shop tab appears while the GM has a shop open.' },
    { sel: '#deckMsg', t: 'Talk to the GM', x: 'Type anything here to send it to the GM.' },
    { sel: '#deckApp [data-tour="help"]', t: 'Help any time', x: 'Pick a topic here for a walk-through of combat, inventory or crafting.' }] },
  { k: 'combat', icon: '⚔️', name: 'Combat', sub: 'React, roll and attack', steps: [
    { sel: ['#deckApp .deckMapBox', '#wrap'], go: tourDeck('combat'), t: 'Your map', x: 'What your crawler can see, and how far you can move this turn. Drag your own token on the map to move; tap any token to inspect it.' },
    { sel: ['#deckApp .deckCall', '#deckApp .tiles'], go: tourDeck('combat'), t: 'Step 2: React', x: 'When mobs come at you, this bar lists what\'s incoming. 🛡️ Evade (1 Action), then Lock in so the GM can move on.' },
    { sel: ['#deckApp .rxBox', '#deckApp .deckBody'], go: tourDeck('combat'), t: 'Your rolls', x: 'When you roll, a card shows here: spend ★ AI Favor to reroll, or Commit to lock it in. When an ally barely fails, you can Intervene with +1d6.' },
    { sel: ['#deckApp .deckBody .deckRow', '#deckApp .deckBody'], go: tourDeck('combat'), t: 'Attacks', x: 'Your weapons and attack Skills with to-hit, damage and range. "I attack" tells the GM what you\'re doing.' }] },
  { k: 'skills', icon: '🔮', name: 'Skills and Spells', sub: 'What you can do', steps: [
    { sel: '#deckApp .deckBody', go: tourDeck('skills'), t: 'Skills', x: 'Each Skill with its Rank. Use tells the GM; passive Skills work on their own.' },
    { sel: '#deckApp .deckBody', go: tourDeck('spells'), t: 'Spells', x: 'Spells with Rank and Mana cost. Cast tells the GM. No Spells while Enraged.' }] },
  { k: 'inv', icon: '🎒', name: 'Inventory', sub: 'Hotlist, gear, potions and Junk', steps: [
    { sel: '#deckApp .deckBody', go: tourDeck('inv'), t: 'Your bag', x: 'Gold, Misc. Junk and every item you carry. Filter by category or search.' },
    { sel: '#deckApp .deckBody', go: tourDeck('inv'), t: 'The Hotlist', x: '10 quick slots. In combat you can only use items from the Hotlist, and putting one there costs 1 Action.' },
    { sel: ['#deckApp .deckBody .deckRow', '#deckApp .deckBody'], go: tourDeck('inv'), t: 'Items', x: 'Use, Hold or Equip right from the row. No armor swapping in combat. ⋯ lets you give, drop or throw an item away.' },
    { sel: '#deckApp .deckBody', go: tourDeck('inv'), t: 'Misc. Junk and loot', x: 'Ask the GM to pull a household item out of Misc. Junk. Loot boxes open in a saferoom, and 💰 piles within 5 ft show up as "On the ground".' }] },
  { k: 'craft', icon: '🔨', name: 'Workshop', sub: 'Craft, enchant, repair, brew', steps: [
    { sel: '#deckApp .deckBody', go: tourDeck('craft'), t: 'Pick a project', x: 'Common items, uncommon items, repairs, enchantments, scrolls, potions, concoctions, explosives and salvage.' },
    { sel: ['#deckApp .deckBody .deckCall', '#deckApp .deckBody'], go: tourDeck('craft'), t: 'Check and send', x: 'The line shows the Skill, DC, hours and Junk it will cost. Send to GM; once approved, roll it here. Crafting happens out of combat.' },
    { sel: '#deckApp .deckBody', go: tourDeck('craft'), t: 'Your projects', x: 'Each project shows whether it\'s waiting for the GM, ready to roll, done or failed.' }] },
  { k: 'shop', icon: '🛒', name: 'Shops', sub: 'Buy, and sell Junk', steps: [
    { sel: ['#deckApp .subtabs button[data-id="shop"]', '#deckApp .subtabs'], go: () => { if ((state.shops || []).some(s => s.open)) tourDeck('shop')(); }, t: 'The Shop tab', x: 'It appears while the GM has a shop open. Buy with your gold, sell Misc. Junk, or offer an item for the GM to price.' }] }];
let tourCur = null; // { list, ti, si, prev:{tab, deckTab} }
function tourEls() {
  let o = document.getElementById('tourLayer'); if (o) return o;
  o = document.createElement('div'); o.id = 'tourLayer'; o.innerHTML = '<div class="tr-block"></div><div class="tr-hole"></div><div class="tr-card" role="dialog" aria-live="polite"></div>';
  document.body.appendChild(o);
  o.addEventListener('click', e => { const b = e.target.closest('[data-tr]'); if (!b) return; e.stopPropagation();
    const k = b.dataset.tr, list = IS_DECK ? DECK_TOURS : GM_TOURS;
    if (k === 'next') tourStep(1); else if (k === 'back') tourStep(-1); else if (k === 'end') tourEnd();
    else if (k === 'topics') tourPicker(); else if (k === 'go') tourStart(b.dataset.id);
    else if (k === 'later') { tourSeen(); tourEnd(); } });
  return o;
}
function tourSeen() { try { localStorage.setItem(TOUR_SEEN, '1'); } catch (e) {} }
function tourList() { return IS_DECK ? DECK_TOURS : GM_TOURS; }
function tourPicker(first) { // the Help menu: pick a topic
  const o = tourEls(); tourCur = null; o.className = 'on picker';
  o.querySelector('.tr-card').innerHTML = `<div class="g-k">❓ ${first ? 'NEW HERE?' : 'HELP'}</div><h3 class="tr-t">${first ? 'Want a guided tour?' : 'Pick a topic'}</h3>
    <div class="muted small">${first ? 'Short walk-throughs that point at the real buttons. Nothing in the game changes. Help (❓) brings this back any time.' : 'Each tour points at the real buttons. Nothing in the game changes.'}</div>
    <div class="tr-topics">${tourList().map(T => `<button data-tr="go" data-id="${T.k}"><span class="tr-ic">${T.icon}</span><span class="grow"><b>${esc(T.name)}</b><span class="muted small">${esc(T.sub)} · ${T.steps.length} steps</span></span></button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><span class="grow"></span>${first ? '<button data-tr="later">Not now</button><button class="pri" data-tr="go" data-id="start">Start the tour ▸</button>' : '<button data-tr="end">Close</button>'}</div>`;
  tourPlace(null);
}
function tourStart(k) {
  const T = tourList().find(x => x.k === k); if (!T) return; tourSeen();
  if (!tourCur) tourCur = { prev: { tab: typeof tab !== 'undefined' ? tab : null, deckTab, tool: gmTool } };
  tourCur.T = T; tourCur.si = 0; tourShow();
}
function tourStep(d) { if (!tourCur) return; const n = tourCur.si + d; if (n < 0) return; if (n >= tourCur.T.steps.length) return tourEnd(); tourCur.si = n; tourShow(); }
function tourEnd() {
  const o = document.getElementById('tourLayer'); if (o) o.className = '';
  document.querySelectorAll('#topbar details[open]').forEach(d => d.open = false);
  if (tourCur && tourCur.prev) { const p = tourCur.prev; // put the screen back the way it was
    if (!IS_PLAYER && p.tab && tab !== p.tab) { tab = p.tab; renderSide(); }
    if (IS_DECK && deckTab !== p.deckTab) { deckTab = p.deckTab; renderDeck(); }
    if (!IS_PLAYER && gmTool && gmTool !== p.tool) closeModal(); }
  tourCur = null;
}
function tourTarget(s) { // the first of the step's selectors that is on screen
  if (!s || !s.sel) return null;
  for (const q of [].concat(s.sel)) { const el = document.querySelector(q); if (el) { const r = el.getBoundingClientRect(); if (r.width > 2 && r.height > 2) return el; } }
  return null;
}
function tourShow() {
  const o = tourEls(), T = tourCur.T, s = T.steps[tourCur.si], last = tourCur.si === T.steps.length - 1;
  document.querySelectorAll('#topbar details[open]').forEach(d => d.open = false);
  if (!IS_PLAYER && gmTool && gmTool !== tourCur.prev.tool && !(s.sel && [].concat(s.sel).some(q => q.includes('#modal')))) closeModal(); // a window the tour opened closes when the tour moves on
  try { if (s.go) s.go(); } catch (e) {}
  o.className = 'on';
  o.querySelector('.tr-card').innerHTML = `<div class="g-k">${T.icon} ${esc(T.name.toUpperCase())} · ${tourCur.si + 1}/${T.steps.length}</div><h3 class="tr-t">${esc(s.t)}</h3><div class="tr-x">${esc(s.x)}</div>
    <div class="tr-dots">${T.steps.map((_, i) => `<i class="${i === tourCur.si ? 'on' : ''}"></i>`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="sm" data-tr="topics">☰ Topics</button><span class="grow"></span><button data-tr="back" ${tourCur.si ? '' : 'disabled'}>◂ Back</button><button class="pri" data-tr="next">${last ? 'Done ✓' : 'Next ▸'}</button></div>`;
  requestAnimationFrame(() => tourPlace(s));
}
function tourPlace(s) { // move the spotlight and the card; re-run while open because screens re-render
  const o = document.getElementById('tourLayer'); if (!o || !o.classList.contains('on')) return;
  const hole = o.querySelector('.tr-hole'), card = o.querySelector('.tr-card'), el = tourTarget(s), W = innerWidth, H = innerHeight, pad = 6;
  if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (!el) { o.classList.add('nohole'); card.style.left = Math.max(8, (W - card.offsetWidth) / 2) + 'px'; card.style.top = Math.max(8, (H - card.offsetHeight) / 2) + 'px'; return; }
  o.classList.remove('nohole');
  const r = el.getBoundingClientRect(), x = Math.max(2, r.left - pad), y = Math.max(2, r.top - pad), w = Math.min(W - 4, r.right + pad) - x, h = Math.min(H - 4, r.bottom + pad) - y;
  Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const cw = card.offsetWidth, ch = card.offsetHeight; let cx, cy;
  if (y + h + 10 + ch <= H) { cy = y + h + 10; cx = x; }            // below
  else if (y - 10 - ch >= 0) { cy = y - 10 - ch; cx = x; }          // above
  else if (x + w + 10 + cw <= W) { cx = x + w + 10; cy = y; }       // right
  else if (x - 10 - cw >= 0) { cx = x - 10 - cw; cy = y; }          // left
  else { cx = (W - cw) / 2; cy = H - ch - 12; }                     // over it, at the bottom
  card.style.left = Math.max(8, Math.min(W - cw - 8, cx)) + 'px'; card.style.top = Math.max(8, Math.min(H - ch - 8, cy)) + 'px';
}
setInterval(() => { if (tourCur && tourCur.T) { const s = tourCur.T.steps[tourCur.si]; tourPlace(s); } }, 400);
addEventListener('resize', () => { if (tourCur && tourCur.T) tourPlace(tourCur.T.steps[tourCur.si]); else tourPlace(null); });
document.addEventListener('keydown', e => { const o = document.getElementById('tourLayer'); if (!o || !o.classList.contains('on')) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tourEnd(); }
  else if (tourCur && tourCur.T && (e.key === 'ArrowRight' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); tourStep(1); }
  else if (tourCur && tourCur.T && e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); tourStep(-1); } }, true);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-tour="help"]'); if (!b) return; e.preventDefault(); e.stopPropagation(); tourPicker(); }, true);
function tourFirstOffer() { // once per device: the GM screen on first open, a deck once a crawler is claimed
  let seen = false; try { seen = !!localStorage.getItem(TOUR_SEEN); } catch (e) { seen = true; }
  const L0 = document.getElementById('tourLayer'); if (seen || tourCur || (L0 && L0.classList.contains('picker') && L0.classList.contains('on'))) return;
  if (IS_DECK && !deckClaim()) return;
  tourPicker(true);
}
if (!IS_PLAYER || IS_DECK) {
  setTimeout(tourFirstOffer, 1500);
  if (IS_DECK) { const t0 = setInterval(() => { if (deckClaim()) { clearInterval(t0); setTimeout(tourFirstOffer, 600); } }, 1000); }
}

