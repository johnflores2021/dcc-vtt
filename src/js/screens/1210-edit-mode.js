/* ---------- v.0098: ✏️ Edit mode — a private workspace for setting things up ----------
   Turning it on freezes what the TV, the player decks and the online room see: they keep the last live version (board,
   tokens, fog, map picture, art), and nothing you change goes out until you 📢 Publish (stay in Edit mode) or ✅ Go live
   (leave it). ↩ Discard puts everything back the way it was when Edit mode began.
   • Every update leaves through broadcast(); in Edit mode it sends the frozen copy instead. Only two live things still go out:
     deck claims and deck notes, so a player can still pick their crawler and hear "the GM is setting up".
   • Players' requests (moves, attacks, items…) wait: they get a note instead. Claiming a crawler and messages to the GM still work.
     (v.0472: the check lives in requestIn() in 0170-sync.js, so it covers every request; and players are covered while you edit.)
   • The building tools only show in Edit mode: walls, windows, sight/move lines, doors, lights, props, grid, sight radius,
     saferoom/rough/height/liquid brushes, fog reset, and the Objects, Traps, Library, Map and Assets tabs.
     v.0400 (GM request): outside Edit mode the toolbar is collapsed to the ✏️ Edit button alone. Pressing it starts Edit mode and
     the tools slide out from it (Select is picked, always); the fog tools (Fog on/off, sight radius, Reveal/Hide) live in there
     too. Pressing ✏️ Edit again slides them back in and goes live (same as ✅ Done). The Ruler and Fit buttons are gone
     (F still fits the map).
   • GM drags in Edit mode ignore walls and taken squares and don't set off traps (the old 🧩 Setup, folded in).
   • Edit mode is remembered if the page reloads (so a reload can't leak the draft); the frozen copy isn't, so after a reload
     nothing new goes out until you publish. */
const EDIT_TABS = ['objects', 'traps', 'library', 'map', 'assets'];
let editLive = null; // { state, map, art, propart }: what players see while editing
let editSnap = null; // { json, map }: everything as it was when Edit mode began (for ↩ Discard)
function editOn() { return !IS_PLAYER && !!(state.edit && state.edit.on); }
function rawSend(msg) { // the same three routes broadcast() uses, without recomputing the player view
  try { window.NET && window.NET.out(msg); } catch (e) {}
  try { LAN.out(msg); } catch (e) {} // v.0478
  try { chan && chan.postMessage(msg); } catch (e) {}
  try { if (playerWin && !playerWin.closed) playerWin.postMessage(msg, '*'); } catch (e) {}
}
broadcast = (orig => function (msg) {
  if (!editOn() || !msg) return orig(msg);
  if (!editLive) return; // reloaded mid-edit: nothing goes out until you publish
  if (msg.t === 'state') { const now = playerState(); return rawSend({ t: 'state', state: editCovered() ? editCoverState(editLive.state, now) : { ...editLive.state, claims: now.claims, deckNotes: now.deckNotes } }); }
  if (msg.t === 'map') return rawSend({ t: 'map', img: editLive.map });
  if (msg.t === 'art') return rawSend({ t: 'art', art: editLive.art });
  if (msg.t === 'propart') return rawSend({ t: 'propart', art: editLive.propart });
})(broadcast);
/* v.0472 (GM request): while the GM edits, the TV and every deck are covered by default ("The GM is setting up the board"),
   using the same cover card as 🙈 Cover the TV. What goes out carries only the crawlers and their sheets: no walls, doors,
   lights, objects, loot, Mobs or fog, so nothing of the board being built leaks. 🙈 Players covered in the Edit bar turns it
   off (players then see the last live version, as before v.0472). */
const editCovered = () => editOn() && state.edit.cover !== false;
function editCoverState(live, now) {
  const s = JSON.parse(JSON.stringify(live));
  s.cover = { ...(s.cover || {}), on: true, title: 'The GM is setting up the board', sub: 'Hang tight while the System AI rearranges the dungeon.', hint: 'none', dots: 0, threat: '' };
  s.tokens = (s.tokens || []).filter(t => t.kind === 'crawler'); s.walls = []; s.lights = []; s.objects = []; s.drops = []; s.decls = []; s.roll = null;
  s.ghosts = []; s.ghostDecls = []; s.props = []; s.zones = []; s.incoming = {}; s.sel = { ...(s.sel || {}), attacker: null, target: null };
  if (s.fog) s.fog = { ...s.fog, explored: [] };
  s.claims = now.claims; s.deckNotes = now.deckNotes;
  return s;
}
function editFreeze() { editLive = { state: playerState(), map: mapImage, art: { ...tokenArt }, propart: { ...propArt } }; }
function editStart() {
  if (editOn()) return;
  editFreeze(); editSnap = { json: JSON.stringify(state), map: mapImage, mode: state.mode };
  boardMode = null; mutate(() => { state.edit = { on: true, since: Date.now() }; });
  log('✏️ Edit mode: changes stay on this screen until you publish.'); toast(state.edit.cover === false ? '✏️ Edit mode on. Players keep seeing the live version.' : '✏️ Edit mode on. Players see a cover card until you go live.');
}
function editPublish(leave) {
  if (!editOn()) return;
  if (state.edit.gen && state.fog) { state.fog.on = true; state.fog.explored = []; if (leave) delete state.edit.gen; } // v.0456: Publish / go live after generating = fog of war on and reset // v.0454: a map generated in this Edit session starts fogged from the crawlers' start spots
  if (leave) { boardMode = null; state.edit = { on: false }; editLive = null; editSnap = null; if (EDIT_TABS.includes(tab)) tab = 'inspect'; }
  else { editLive = null; }
  if (!leave && editCovered()) { // v.0472: covered players stay covered; this becomes the version shown if the cover comes off
    editFreeze(); editSnap = { json: JSON.stringify(state), map: mapImage, mode: state.mode }; saveSoon(); log('📢 Published (players stay covered until you go live).');
    commit(); toast('📢 Published. Players stay covered until you go live.'); return;
  }
  log(leave ? '✅ Edit mode off: everything is live.' : '📢 Published: players now see your changes.');
  saveSoon(); const was = state.edit; if (!leave) state.edit = { on: false };
  sendAll(); // everything goes out once, for real
  if (!leave) { state.edit = was; editFreeze(); editSnap = { json: JSON.stringify(state), map: mapImage, mode: state.mode }; }
  commit(); toast(leave ? '✅ Live. Players see everything now.' : '📢 Published. Still in Edit mode.');
}
function editDiscard() {
  if (!editOn()) return;
  if (!editSnap) { toast("This page was reloaded during Edit mode, so there's no starting point to go back to. Use Undo, or Publish."); return; }
  if (!confirm('Throw away every change made in Edit mode and go back to the live version?')) return;
  pushUndo(); const live = editLive; state = normalize(JSON.parse(editSnap.json)); state.edit = { on: false };
  if (state.mode !== editSnap.mode || mapImage !== editSnap.map) { mapImages[state.mode] = editSnap.map; mapImage = editSnap.map; sceneSwitched = true; }
  editLive = null; editSnap = null; boardMode = null; if (EDIT_TABS.includes(tab)) tab = 'inspect';
  log('↩ Edit mode changes discarded.'); commit(); if (live) sendAll(); toast('↩ Changes discarded. Back to the live version.');
}
act = (orig => function (name, id, el) {
  if (name === 'editStart') return editStart();
  if (name === 'editPublish') return editPublish(false);
  if (name === 'editDone') return editPublish(true);
  if (name === 'editDiscard') return editDiscard();
  if (name === 'editCover') { mutate(() => { state.edit.cover = state.edit.cover === false; }); renderChrome(); return; }
  if (name === 'tab' && EDIT_TABS.includes(id) && !editOn()) return toast('That tab is part of ✏️ Edit mode.');
  return orig(name, id, el);
})(act);
// the toolbar: collapsed to the ✏️ Edit button in play; in Edit mode the tools slide out of it, with Publish / Go live / Discard
let mtJustOpened = false, mtClosing = false;
renderMapTools = (orig => function () {
  orig(); if (IS_PLAYER) return; const el = $('#maptools'); if (!el) return;
  document.body.classList.toggle('gm-edit', editOn());
  el.querySelectorAll('.edit-ins').forEach(x => x.remove()); // setHTML keeps unchanged markup, so clear what was added last time
  el.querySelectorAll('.mt-bar').forEach(x => x.classList.remove('mt-slide', 'mt-closing'));
  /* v.0436 (GM report: closing Edit made the ✏️ Edit button vanish): the generator's panel (1564) sits in the toolbar while
     editing and is only cleared after this runs, so on the way out the button was being put inside that panel and thrown
     away with it. It now always goes into the toolbar's own bar. */
  const bar = el.querySelector('.mt-bar:not(.gen-ins):not(.edit-ins)'); if (!bar) return;
  if (editOn()) {
    const mins = state.edit.since ? Math.max(0, Math.round((Date.now() - state.edit.since) / 60000)) : 0;
    el.insertAdjacentHTML('afterbegin', `<div class="mt-bar edit-banner edit-ins"><button class="mt-btn edit-btn on" data-act="editToggle" title="Close the edit tools and go live (same as ✅ Done)">✏️ Edit</button><b>EDIT MODE</b><span class="mt-note">${editCovered() ? 'The TV and players see a cover card until you go live' : 'The TV and players still see the live version'}${editLive ? '' : ' (page reloaded: nothing goes out until you publish)'}${mins ? ` · editing ${mins} min` : ''}.</span>
      <span class="mt-sep"></span><button class="mt-btn ${state.edit.cover === false ? '' : 'on-soft'}" data-act="editCover" title="v.0472: while you edit, the TV and player decks show a cover card instead of the board. Click to let players see the last live version instead">${state.edit.cover === false ? '👁 Players see the live board' : '🙈 Players covered'}</button><button class="mt-btn" data-act="editPublish" title="Send your changes to the TV and players, and keep editing">📢 Publish</button><button class="mt-btn edit-go" data-act="editDone" title="Send your changes and leave Edit mode">✅ Done: go live</button><button class="mt-btn" data-act="editDiscard" title="Throw away every change made in Edit mode">↩ Discard</button><button class="mt-btn" data-act="clearMap" title="v.0449: wipe this map (picture, walls, doors, lights, water, fog, props, objects and its Mobs; crawlers stay). Asks first; ↩ Discard or Undo brings it back.">🗑️ Clear canvas</button></div>`);
    if (mtJustOpened) { el.querySelectorAll('.mt-bar').forEach(x => x.classList.add('mt-slide')); mtJustOpened = false; }
    if (mtClosing) el.querySelectorAll('.mt-bar').forEach(x => x.classList.add('mt-closing'));
  } else bar.insertAdjacentHTML('afterbegin', '<button class="mt-btn edit-btn edit-ins" data-act="editToggle" title="Open the edit tools: walls, lights, props, fog, traps, maps, tokens. Players keep seeing the live version until you publish.">✏️ Edit</button>');
})(renderMapTools);
act = (orig => function (name, id, el) {
  if (name !== 'editToggle') return orig(name, id, el);
  if (!editOn()) { mtJustOpened = true; boardMode = null; return editStart(); } // tools slide out, Select picked
  if (mtClosing) return; mtClosing = true;
  document.querySelectorAll('#maptools .mt-bar').forEach(x => { x.classList.remove('mt-slide'); x.classList.add('mt-closing'); });
  setTimeout(() => { mtClosing = false; boardMode = null; editPublish(true); }, 230); // slide back into the button, then go live
})(act);
editPublish = (orig => function (leave) { if (leave) boardMode = null; return orig.apply(this, arguments); })(editPublish);
renderSide = (orig => function () { if (!IS_PLAYER && !editOn() && EDIT_TABS.includes(tab)) tab = 'inspect'; return orig(); })(renderSide);
// GM drags in Edit mode go anywhere (what 🧩 Setup did): handled by setupOn() in the setup-mode file
document.head.insertAdjacentHTML('beforeend', `<style>
  body.gm:not(.gm-edit) #maptools .mt-bar > :not(.edit-btn), body.gm:not(.gm-edit) #maptools .mt-sub,
  body.gm:not(.gm-edit) #tabs [data-id="objects"], body.gm:not(.gm-edit) #tabs [data-id="traps"],
  body.gm:not(.gm-edit) #tabs [data-id="map"], body.gm:not(.gm-edit) #tabs [data-id="assets"], #setupBtn { display: none !important; }
  .mt-btn.edit-btn { background: #2a1f05; border-color: #b7791f; color: #fbbf24 }
  .edit-banner { background: rgba(60, 40, 5, .96) !important; border-color: #f59e0b !important; color: #fde68a }
  .edit-banner b { color: #fbbf24; letter-spacing: .06em; padding: 0 4px }
  body.gm:not(.gm-edit) #maptools .mt-bar { padding-right: 6px }
  #maptools .mt-bar.mt-slide { animation: mtSlideOut .32s cubic-bezier(.2,.8,.2,1) both }
  #maptools .mt-bar.mt-slide + .mt-bar.mt-slide { animation-delay: .05s }
  #maptools .mt-bar.mt-slide + .mt-bar.mt-slide + .mt-bar.mt-slide { animation-delay: .1s }
  #maptools .mt-bar.mt-closing { animation: mtSlideIn .22s ease-in both; pointer-events: none }
  @keyframes mtSlideOut { from { clip-path: inset(0 calc(100% - 92px) 0 0 round 10px); opacity: .6 } to { clip-path: inset(0 0 0 0 round 10px); opacity: 1 } }
  @keyframes mtSlideIn { from { clip-path: inset(0 0 0 0 round 10px); opacity: 1 } to { clip-path: inset(0 calc(100% - 92px) 0 0 round 10px); opacity: .5 } }
  .mt-btn.edit-go { background: #14532d; border-color: #22c55e; color: #dcfce7 }
  body.gm.gm-edit #board { box-shadow: inset 0 0 0 3px #f59e0b88 }
</style>`);
/* v.0118 (bug note): in Edit mode the GM moves tokens freely in any combat phase — no declarations, no Action cost,
   walls ignored — the same as holding Alt while dragging. */
if (!IS_PLAYER) {
  let editTokDrag = false;
  const forceAlt = e => { try { Object.defineProperty(e, 'altKey', { value: true }); } catch (x) {} };
  const w = document.getElementById('wrap');
  if (w) {
    w.addEventListener('pointerdown', e => { editTokDrag = editOn() && !!(e.target.closest && e.target.closest('.token')); if (editTokDrag) forceAlt(e); }, true);
    w.addEventListener('pointermove', e => { if (editTokDrag) forceAlt(e); }, true);
    const up = e => { if (editTokDrag) { forceAlt(e); setTimeout(() => { editTokDrag = false; }, 0); } };
    w.addEventListener('pointerup', up, true); w.addEventListener('pointercancel', up, true);
  }
}
