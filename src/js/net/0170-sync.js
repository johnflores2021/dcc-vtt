/* ---------- Sync ---------- */
let chan = null, playerWin = null;
try { chan = new BroadcastChannel('dcc-vtt-core-v2'); chan.onmessage = e => handleMsg(e.data); } catch (e) {}
window.addEventListener('message', e => handleMsg(e.data));
function broadcast(msg) {
  if (IS_PLAYER) return;
  if (msg.t === 'state') msg = { t: 'state', state: playerState() };
  try { window.NET && window.NET.out(msg); } catch (e) {} // v.0046: online room (Firebase), if one is open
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
  s.objects = (s.objects || []).map(o => o.enc && !o.enc.done ? { id: o.id, x: o.x, y: o.y, cat: 'Encounter', name: '?', icon: '❓', color: '#fbbf24', light: 0, notes: '', enc: { done: false } } : o).filter(o => !o.hidden && (!o.trap || o.trap.detected)).map(o => o.trap ? { ...o, trap: { armed: o.trap.armed, detected: true } } : o);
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
  return s;
}
function sendAll() { broadcast({ t: 'state', state }); broadcast({ t: 'map', img: mapImage }); broadcast({ t: 'art', art: tokenArt }); broadcast({ t: 'propart', art: propArt }); }
function handleMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (!IS_PLAYER) { if (m.t === 'hello') sendAll(); if (m.t === 'req') handleRequest(m); return; }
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
  try { chan && chan.postMessage({ t: 'hello' }); } catch (e) {}
  try { window.opener && window.opener.postMessage({ t: 'hello' }, '*'); } catch (e) {}
}

