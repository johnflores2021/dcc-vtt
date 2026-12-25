/* ---------- Sync ---------- */
let chan = null, playerWin = null;
try { chan = new BroadcastChannel(GAME ? 'dcc-game-' + GAME_ID : 'dcc-vtt-core-v2'); chan.onmessage = e => handleMsg(e.data); } catch (e) {}
window.addEventListener('message', e => handleMsg(e.data));
function broadcast(msg) {
  if (IS_PLAYER) return;
  if (msg.t === 'state') msg = { t: 'state', state: playerState() };
  try { window.NET && window.NET.out(msg); } catch (e) {} // v.0046: online room (Firebase), if one is open
  try { LAN.out(msg); } catch (e) {} // v.0478: the desktop app's table network, if this is its host page
  try { chan && chan.postMessage(msg); } catch (e) {}
  try { if (playerWin && !playerWin.closed) playerWin.postMessage(msg, '*'); } catch (e) {}
}
// Players never receive DCs, mob stat blocks, hidden tokens or the GM log.
function playerState() {
  const s = JSON.parse(JSON.stringify(state));
  s.tokens = s.tokens.filter(t => !t.hidden && (t.kind === 'crawler' || inScene(t))).map(t => t.kind !== 'mob' ? t : {
    id: t.id, kind: t.kind, scene: t.scene, art: t.art, name: t.name, x: t.x, y: t.y, size: t.size, sizeClass: t.sizeClass, color: t.color, tier: t.tier,
    hb: Math.round(100 * t.hb / Math.max(1, t.hbSlots)), hbSlots: 100, debuffs: t.debuffs, /* mob HB sent as a percentage only */ dead: t.dead, dying: t.dying, petName: t.petName, petIcon: t.petIcon, attacks: [], looted: t.looted, buffs: t.buffs,
    swarm: t.swarm, unitSlots: num(t.swarm, 1) > 1 ? 100 / num(t.swarm, 1) : undefined, dodgeAt: t.dodgeAt, dodgeFrom: t.dodgeFrom, dodgeSide: t.dodgeSide, dot: t.dot });
  delete s.clueOffers;
  s.tokens.forEach(t => { if (t.inventory) t.inventory = t.inventory.map(i => i.lootBox ? { ...i, lootBox: { tier: i.lootBox.tier } } : i); }); // v.0048: a sealed loot box shows its tier only; the contents stay on the GM side until it's opened
  s.vfxq = (s.vfxq || []).filter(e => !e.hide); s.zones = (s.zones || []).filter(z => !z.hide);
  if (state.fog && state.fog.on) {
    const lit = litCells(), ex = new Set(state.fog.explored);
    s.tokens = s.tokens.filter(t => t.kind === 'crawler' || tokenCells(t).some(k => lit.has(k)));
    s.drops = (s.drops || []).filter(dp => ex.has(CK(dp.x, dp.y)) || lit.has(CK(dp.x, dp.y)));
    s.safe = (s.safe || []).filter(k => ex.has(k) || lit.has(k));
  }
  s.hood = { name: state.hood && state.hood.name || '' }; // the TV only gets the neighborhood's name
  s.objects = (s.objects || []).map(o => o.enc && !o.enc.done ? { id: o.id, x: o.x, y: o.y, cat: 'Encounter', name: '?', icon: '❓', color: '#fbbf24', light: 0, notes: '', enc: { done: false } } : o).filter(o => !o.hidden && (!o.trap || o.trap.detected)).map(o => o.trap ? { ...o, trap: { armed: o.trap.armed, detected: true, ...(o.trap.sprungAt ? { sprungAt: o.trap.sprungAt } : {}) /* v.0542: so the 3D trap plays on their screens too */ } } : o);
  { const out = new Set(s.objects.map(o => o.id)); s.lights = (s.lights || []).filter(l => !l.obj || out.has(l.obj)); } // v.0542: a hidden trap's own glow (fire rune, electric panel) gave its square away
  if (s.roll) { delete s.roll.dc; delete s.roll.modText; if (s.roll.dmg) { s.roll.dmg = { ...s.roll.dmg }; delete s.roll.dmg.dealt; delete s.roll.dmg.before; } /* v.0163: no Mob DR/HB on players cards */ if (s.roll.sealed) { s.roll.tier = 'Locked in'; } }
  if (s.roll && s.roll.batch) {
    s.roll.view = {};
    for (const k of s.roll.items || []) { const e = state.evades[k]; if (e) s.roll.view[k] = { label: e.label, dice: e.dice, nat: e.nat, mod: e.mod, total: e.total, rerolled: e.rerolled, tier: s.roll.sealed ? 'Locked in' : e.tier }; }
  }
  if (s.combat.step < 2) s.evades = {};
  s.log = []; s.lastRoll = null;
  const showDecl = s.combat.active && s.combat.round > 0 && s.combat.step >= 1;
  s.decls = showDecl ? s.decls.filter(d => !d.resolved && s.tokens.some(t => t.id === d.mobId)) : [];
  if (s.sel.attacker && !s.tokens.some(t => t.id === s.sel.attacker)) s.sel.attacker = null;
  if (s.sel.target && !s.tokens.some(t => t.id === s.sel.target)) s.sel.target = null;
  if (s.cover && s.cover.on) { // the TV only learns what the GM chose to hint
    const mobs = state.tokens.filter(t => t.kind === 'mob' && !t.hidden && !t.dead && inScene(t));
    s.cover.dots = mobs.length; s.cover.threat = mobs.some(isBoss) ? 'Boss level threat' : mobs.some(t => t.tier === 'elite') ? 'Elite threat' : '';
    s.tokens = s.tokens.filter(t => t.kind === 'crawler'); s.drops = []; s.decls = []; s.roll = null; s.sel = { ...s.sel, attacker: null, target: null };
  }
  /* ---------- v.0471 (GM request, code cleanup): everything players may not know is filtered here, in one place ----------
     These steps used to be 31 separate layers wrapped around this function, one per feature file (the info rules in CLAUDE.md
     §3 say "filter in playerState()"). They run in the same order as before; each says which version added it and why. */
  const src = id => tok(id), cover = !!(s.cover && s.cover.on);
  // v.0730 movement area: Mobs' move (for their reach) and the bump animation; floating numbers only for tokens players can see
  s.tokens.forEach(x => { const t = src(x.id); if (t && x.kind === 'mob') { x.move = t.move; x.bumpAt = t.bumpAt; x.bumpTo = t.bumpTo; } });
  s.floats = (s.floats || []).filter(f => !f.hide && s.tokens.some(x => x.id === f.tokenId));
  // 1020: the attacks coming at each crawler; a Mob nobody can see stays unnamed. The deck can't see sealed Evades, so the GM says who's locked in
  s.incoming = {};
  try { for (const c of state.tokens) if (c.kind === 'crawler' && !c.dead) {
    const inc = incomingFor(c); if (!inc.length) continue;
    s.incoming[c.id] = inc.map(({ d, zone }) => { const seen = s.tokens.some(t => t.id === d.mobId);
      return { zone, d: { id: d.id, mobId: seen ? d.mobId : null, attackName: seen ? (d.attackName || ((src(d.mobId) || {}).attacks || [])[d.atkIdx]?.name || '') : '', atkIdx: d.atkIdx, unseen: !seen } }; });
  } } catch (e) {}
  try { s.lockedIds = state.tokens.filter(c => c.kind === 'crawler' && isLocked(c)).map(c => c.id); } catch (e) {}
  // GM-only bookkeeping never leaves this screen: crawler wizard requests (1050), the edit snapshot (1210), the resolve queue (1245),
  // the GM inbox (1411), door listening (1422), start spots (1431), hidden rolls (1435), bug reports (1468)
  // 1600: the game's exits, chests and people only once a crawler has seen their square; what's still to come stays with the game master
  if (s.game && state.fog.on) { const seen = new Set(state.fog.explored || []); try { litCells().forEach(k => seen.add(k)); } catch (e) {} s.game.things = (s.game.things || []).filter(t => t.known || seen.has(CK(t.x, t.y))); delete s.game.next; }
  if (s.game) { // v.0578: a sealed box's contents, and Mobs in the fight nobody can see, stay with the game master too
    s.tokens.forEach(t => { if (t.inventory) t.inventory = t.inventory.map(i => i.gbox ? { ...i, gbox: { tier: i.gbox.tier } } : i); }); if (s.game.fight) { const seen = new Set(s.tokens.map(t => t.id)); s.game.fight.ids = s.game.fight.ids.filter(q => seen.has(q)); s.game.fight.fx = Object.fromEntries(Object.entries(s.game.fight.fx).filter(([k]) => seen.has(k))); } delete s.game.pot; delete s.game.hype; /* v.0582: what the Favorites come from stays with the game master */
  }
  delete s.crawlerReqs; delete s.edit; delete s.resolveQ; delete s.gmInbox; delete s.gmInboxRead; delete s.listenHeard;
  delete s.startSpots; delete s.startMeta; delete s.gmTrapRolls; delete s.gmTrapRead; delete s.gmHidden; delete s.gmHiddenRead; delete s.bugInbox;
  // 1215: the TV cover screen shows no map details at all
  if (cover) { s.walls = []; s.lights = []; s.objects = []; s.drops = []; if (s.fog) s.fog = { ...s.fog, explored: [] }; }
  // 1245: a token walking its route (look only)
  s.tokens.forEach(x => { const t = src(x.id); if (t && t.walking) x.walking = true; });
  // 1255: trap detection rolls are secret (who saw it, who rolled)
  (s.objects || []).forEach(o => { if (o.trap) { delete o.trap.seen; delete o.trap.rolled; delete o.trap.detLast; } });
  // 1360 Mob AI, 1415 CPU crawlers, 1421 Mob doors, 1430 Intimidate: the AI's reasons and plans stay with the GM
  (s.decls || []).forEach(d => { delete d.aiWhy; delete d.aiDoors; delete d.bashDoor; delete d.doorsDone; delete d.bashDone; });
  s.tokens.forEach(t => { delete t.aiPersona; delete t.aiGrudge; delete t.aiHome; delete t.aiOff; delete t.aiPrevTargets; delete t.cpuTurn; delete t.cpuGo; delete t.fleeFrom; });
  // 1398 + 1423: in a fight, Mobs the crawlers can't see but already know about show as red pings (numbered in token order), with their declarations
  s.ghosts = []; s.ghostDecls = [];
  if (state.combat.active && !cover) {
    const c = state.combat, seen = new Set(s.tokens.map(t => t.id)), ids = new Map();
    for (const m of state.tokens) {
      if (m.kind !== 'mob' || m.dead || !inScene(m) || m.hidden || m.unaware || seen.has(m.id)) continue;
      const gid = 'gh' + ids.size; ids.set(m.id, gid);
      if (m.crewKnows) s.ghosts.push({ id: gid, x: m.x, y: m.y, size: m.size || 1, scene: m.scene });
    }
    const known = new Set(s.ghosts.map(g => g.id));
    if (c.round > 0 && c.step >= 1) for (const d of state.decls) {
      if (d.resolved || !ids.has(d.mobId) || !known.has(ids.get(d.mobId))) continue;
      s.ghostDecls.push({ id: d.id, n: d.n, mobId: ids.get(d.mobId), moveTo: d.moveTo || null, atkIdx: d.atkIdx, targetId: d.targetId || null,
        areaSpec: d.areaSpec || null, aim: d.aim || null, type: d.type || '', resolved: false });
    }
  }
  // 1410: who spotted a trap and when (for the trap alert)
  (s.objects || []).forEach(o => { const t = o.trap && (state.objects || []).find(x => x.id === o.id); if (t && t.trap) { o.trap.spotAt = t.trap.spotAt; o.trap.spotBy = t.trap.spotBy; } });
  // 1441: open trades
  s.trades = (state.trades || []).map(o => ({ ...o }));
  // 1444 / 1445 / 1446: swarms' squares and the route their pack takes
  // (the old conga-line "squeeze" path was copied in, then always deleted again by the pack layer, so it's simply never sent)
  for (const t of s.tokens) { const o = src(t.id); delete t.squeeze; if (o && swarmOn(o)) { if (o.cells) t.cells = o.cells; if (o.packPath) t.packPath = o.packPath; } }
  // 1450: Mobs stay known once seen or peeked at; out of sight they show as the red ping (out of a fight, or still unaware in one)
  if (!cover) {
    const shown = new Set(s.tokens.map(t => t.id)), have = new Set(s.ghosts.map(g => `${g.x},${g.y}`)); let n = 0;
    for (const m of state.tokens) {
      if (m.kind !== 'mob' || m.dead || !inScene(m) || m.hidden || !m.crewKnows || shown.has(m.id)) continue;
      if (state.combat.active && !m.unaware) continue; // already a ping from the fight's own list
      if (have.has(`${m.x},${m.y}`)) continue;
      s.ghosts.push({ id: 'gk' + (n++), x: m.x, y: m.y, size: m.size || 1, scene: m.scene });
    }
  }
  // 1457: the damage card's "before" picture; a Mob's Health only as a percentage
  const db = state.roll && state.roll.dmg && state.roll.dmg.before;
  if (db && s.roll && s.roll.dmg) { const t = src(db.id); s.roll.dmg.before = t && t.kind === 'mob' ? { ...db, hb: Math.round(100 * num(db.hb) / Math.max(1, num(t.hbSlots))) } : { ...db }; }
  // 1458: barricade notes in words, not numbers
  (s.objects || []).forEach((o, i) => { if (o && /barricade a door: \+/i.test(o.notes || '')) s.objects[i] = { ...o, notes: barNoteWords(o.notes) }; });
  s.tokens.forEach(t => { if (Array.isArray(t.inventory) && t.inventory.some(i => /barricade a door: \+/i.test(i && i.notes || ''))) t.inventory = t.inventory.map(i => i && /barricade a door: \+/i.test(i.notes || '') ? { ...i, notes: barNoteWords(i.notes) } : i); });
  // 1486: only the reveal holds still running
  if (s.holds) s.holds = s.holds.filter(h => h.end > Date.now());
  // 1546: objects under the fog stay hidden until explored or in sight
  try { if (state.fog && state.fog.on && Array.isArray(s.objects)) {
    const seen = new Set(state.fog.explored || []); litCells().forEach(k => seen.add(k));
    s.objects = s.objects.filter(o => seen.has(CK(Math.floor(num(o.x)), Math.floor(num(o.y)))));
  } } catch (e) { console.warn('objects in fog', e); }
  // 1560: Mob Lore. Without it, only the Debuffs the party put on a Mob; higher Lore Ranks reveal more
  s.tokens.forEach(p => {
    if (p.kind !== 'mob') return; const m = src(p.id); if (!m) return; const L = loreOf(m);
    if (!L) { p.buffs = []; p.debuffs = (m.debuffs || []).filter(partySees).map(d => ({ ...d })); return; }
    const R = num(L.rank);
    p.lore = { rank: R, by: L.by, notes: m.noteNames || [], dr: R >= 10 ? drOf(m) : undefined, evade: R >= 10 ? num(m.evade) : undefined,
      attacks: (m.attacks || []).map(a => ({ name: a.name, range: a.range, type: a.type, dmg: R >= 5 ? a.dmg : undefined, hit: R >= 10 ? a.hit : undefined,
        effects: R >= 5 ? (a.effects || []).map(e => ({ trigger: e.trigger, debuff: e.debuff })) : undefined })) };
  });
  // 1561: trap rolls stay GM-only until the trap no longer matters
  if (s.roll && s.roll.ctx && s.roll.ctx.trapCheck && trapSecret(s.roll.ctx.trapCheck)) s.roll = null;
  s.trapRollsOut = (state.trapRollsHeld || []).filter(x => !trapSecret(x.trap)).map(({ trap, ...x }) => x); delete s.trapRollsHeld;
  // 1570: Mob hits on the deck's Rolls box (recent ones only)
  s.mobHits = (state.mobHits || []).filter(h => Date.now() - h.t < MOB_HIT_KEEP_MS);
  return s;
}
/* ---------- v.0472 (GM request): every player request comes in through this one door ----------
   Local decks (handleMsg) and online rooms (room.module.js) both call requestIn(). While the GM is in ✏️ Edit mode, players
   can't do anything: every request waits with a note, except claiming / releasing a crawler and messages to the GM.
   (Before, the Edit-mode check was a layer in 1210-edit-mode.js that only covered request kinds handled by older files, so
   throwing, hiding, ending a turn, door actions, trades and more still went through while the GM was editing.) */
const EDIT_OK_REQS = ['claim', 'unclaim', 'ping'];
function requestIn(m) {
  if (!m || typeof m !== 'object') return;
  if (typeof editOn === 'function' && editOn() && !EDIT_OK_REQS.includes(m.kind)) {
    const t = m.crawlerId && tok(m.crawlerId); if (t) { deckNote(t, 'The GM is setting something up. Hang on a moment.'); commit(); }
    return;
  }
  return handleRequest(m);
}
function sendAll() { broadcast({ t: 'state', state }); broadcast({ t: 'map', img: mapImage }); broadcast({ t: 'art', art: tokenArt }); broadcast({ t: 'propart', art: propArt }); }
function handleMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (!IS_PLAYER) { if (m.t === 'hello') sendAll(); if (m.t === 'req') requestIn(m); return; }
  if (m.t === 'state') { state = normalize(m.state); renderBoard(); renderHud(); renderDeck(); if (!fitted) { fitView(); fitted = true; } }
  if (m.t === 'map') { mapImage = m.img || null; renderBoard(); fitView(); fitted = true; }
  if (m.t === 'art') { tokenArt = m.art || {}; recomputeArtCrop(); renderBoard(); renderHud(); renderDeck(); }
  if (m.t === 'propart') { Object.values(propURL).forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} }); propURL = {}; propArt = m.art || {}; propSig = ''; renderBoard(); }
}
// ===== Online play (v.0046): the Session tab's room panel. The Firebase code is the module at the end of the file =====
function netSection() {
  const N = window.NET, st = N ? N.status : 'loading';
  const intro = '<div class="muted small">Opens a room so players can join from their own devices. Only the player view is uploaded: DCs, mob stats and hidden tokens never leave this browser.</div>';
  if (!N || st === 'off' || st === 'error') return `<div class="sec"><h3>Online play</h3>
    <div class="row"><button class="pri" data-act="netHost" ${N ? '' : 'disabled'}>🌐 Go online</button></div>${intro}
    ${st === 'error' ? `<div class="small" style="color:#f87171;margin-top:6px">${esc(N.err)}</div>` : ''}</div>`;
  if (st === 'connecting') return `<div class="sec"><h3>Online play</h3><div class="muted small">Opening the room…</div></div>`;
  const base = location.origin + location.pathname, deck = `${base}?room=${N.code}#deck`, tv = `${base}?room=${N.code}#player`;
  return `<div class="sec"><h3>Online play</h3>
    <div class="row"><span class="muted small">Room</span><b style="font:800 22px 'JetBrains Mono',monospace;letter-spacing:3px">${esc(N.code)}</b><span class="grow"></span><span class="tag">${N.players} connected</span></div>
    <div class="row"><button class="sm pri" data-act="netCopy" data-link="${esc(deck)}">Copy player link</button><button class="sm" data-act="netCopy" data-link="${esc(tv)}">Copy TV link</button><span class="grow"></span><button class="sm" data-act="netStop">Close room</button></div>
    ${location.protocol === 'file:' ? '<div class="small" style="color:#fbbf24;margin-top:6px">This copy is opened from a file, so these links only work on this PC. Players on other devices need the hosted copy.</div>' : ''}</div>`;
}
function sayHello() {
  try { LAN.send({ t: 'hello' }); } catch (e) {} // v.0478 (also sent when the table network connects)
  try { chan && chan.postMessage({ t: 'hello' }); } catch (e) {}
  try { window.opener && window.opener.postMessage({ t: 'hello' }, '*'); } catch (e) {}
}

