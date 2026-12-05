/* ---------- v.0068: players move their own crawler from their deck; the deck shows the full board; an Inspect tab on the deck ---------- */
// GM side: a deck's move goes through the same rules as a GM drag (walls, taken squares, the 10 ft Step in Step 2, Move Actions,
// Explore travel time). A refused move snaps back, and the reason goes to that player's deck (state.deckNotes). The TV stays pan/zoom only.
function deckNote(t, text) {
  if (!t || !text) return;
  (state.deckNotes = state.deckNotes || {})[t.id] = { id: uid(), text: String(text).replace(/\s*\((?:Hold Alt|Alt-drag)[^)]*\)/g, '').slice(0, 220), at: Date.now() };
}
function deckClaimOK(m) { // same check as every other deck request: only the deck (and online account) that claimed the crawler
  const t = tok(m && m.crawlerId), cl = t && (state.claims || {})[t.id];
  if (!t || t.kind !== 'crawler' || !cl || !m.dev || cl.dev !== m.dev) return null;
  if (cl.fbUid && m.fbUid !== cl.fbUid) return null;
  return t;
}
function withToasts(fn) { // run fn and collect what it says (it still shows on the GM screen)
  const said = [], was = toast;
  toast = msg => { said.push(msg); return was(msg); };
  try { fn(); } finally { toast = was; }
  return said;
}
function deckMoveCrawler(t, x, y) {
  const cb = state.combat, { cols, rows } = gridDims(), s = Math.max(1, num(t.size, 1));
  if (t.dead || t.dying != null) return deckNote(t, `${t.name} can't move right now.`);
  if (exploringParty() && state.party.set) return deckNote(t, 'The party travels together: drag the party token.');
  if (state.mode === 'combat' && cb.active && cb.round > 0 && (cb.step === 0 || cb.step === 2))
    return deckNote(t, 'Crawlers move in Step 4 (Act). In Step 2 (React) you can plan a 10 ft Step.');
  const why = cb.active && debuffBlock(t, 'move'); if (why) return deckNote(t, why);
  const to = { x: clamp(Math.round(num(x)), 0, Math.max(0, cols - s)), y: clamp(Math.round(num(y)), 0, Math.max(0, rows - s)) };
  if (to.x === Math.round(t.x) && to.y === Math.round(t.y)) return;
  const snap = JSON.stringify(state), d = { id: t.id, start: { x: t.x, y: t.y }, moved: true, snap };
  if (state.mode === 'explore' && !cb.active) // like the GM's drag: in Explore the whole party comes along
    d.party = state.tokens.filter(o => o.kind === 'crawler' && o.id !== t.id && !o.dead).map(o => ({ id: o.id, ox: o.x - t.x, oy: o.y - t.y }));
  t.x = to.x; t.y = to.y; (d.party || []).forEach(p => { const o = tok(p.id); if (o) { o.x = t.x + p.ox; o.y = t.y + p.oy; } });
  let ok = false;
  const said = withToasts(() => { ok = moveRules(t, d, false); if (ok && hasElev()) elevLanding(t, d, null); });
  if (!ok) { t.x = d.start.x; t.y = d.start.y; (d.party || []).forEach(p => { const o = tok(p.id); if (o) { o.x = d.start.x + p.ox; o.y = d.start.y + p.oy; } });
    return deckNote(t, said[said.length - 1] || `${t.name} can't move there.`); }
  const moved = Math.round(t.x) !== Math.round(d.start.x) || Math.round(t.y) !== Math.round(d.start.y);
  if (moved || t.planStep) pushUndo(snap);
  if (moved && state.mode === 'explore' && !cb.active) {
    const tiles = Math.round(Math.max(Math.abs(t.x - d.start.x), Math.abs(t.y - d.start.y)));
    if (tiles > 0) passTime(EXPLORE_TRAVEL_SEC * tiles, `${d.party && d.party.length ? 'The party travels' : t.name + ' moves'} ${tiles} tile${tiles === 1 ? '' : 's'}`);
  }
}
function deckMoveParty(t, x, y) {
  if (!exploringParty() || !state.party.set) return deckNote(t, 'There is no party token to move right now.');
  if (t.dead || t.dying != null) return deckNote(t, `${t.name} can't lead the party right now.`);
  const { cols, rows } = gridDims(), to = { x: clamp(Math.round(num(x)), 0, cols - 1), y: clamp(Math.round(num(y)), 0, rows - 1) };
  const from = { x: Math.round(state.party.x), y: Math.round(state.party.y) };
  if (to.x === from.x && to.y === from.y) return;
  if (!partyPathOK(from, to)) return deckNote(t, "The party can't get there: walls or closed doors are in the way.");
  const snap = JSON.stringify(state), wasSafe = new Set(state.safe).has(CK(from.x, from.y));
  state.party.x = to.x; state.party.y = to.y; pushUndo(snap);
  const tiles = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  passTime(EXPLORE_TRAVEL_SEC * tiles, `${t.name} leads the party ${tiles} square${tiles === 1 ? '' : 's'}`);
  if (partyInSaferoom() && !wasSafe) { log('The party enters a saferoom.'); celebrate('SAFEROOM', ['Saferoom rules apply', 'No fighting · Rest · Open loot boxes'], '#44c7e8'); }
  else if (!partyInSaferoom() && wasSafe) log('The party leaves the saferoom.');
  if (state.moveProp) state.moveProp = null; // the party has moved, so an open suggestion is out of date
  partyArrive();
}
handleRequest = (orig => function (m) {
  if (m && (m.kind === 'deckMove' || m.kind === 'deckParty')) {
    const t = deckClaimOK(m); if (!t) return;
    if (m.kind === 'deckMove') deckMoveCrawler(t, m.x, m.y); else deckMoveParty(t, m.x, m.y);
    commit(); return; // always send the board back, so a refused move snaps back on the deck
  }
  return orig(m);
})(handleRequest);

// ----- Player deck: the full board (beside the deck on wide screens, a Map view on phones), dragging your own token, pinch zoom -----
let deckInsp = '', dkMapView = false, dkFitDone = false, dkDown = null, dkPinch = null, dkSeenNote = null;
const dkPointers = new Map();
const dkWide = () => window.matchMedia('(min-width: 900px)').matches;
const dkMe = () => { const t = tok(deckClaim()); return t && t.kind === 'crawler' ? t : null; };
const dkCanLead = () => { const t = dkMe(); return !!t && !t.dead && t.dying == null; };
function dkSend(kind, extra) { // like deckSend, without the "Sent to the GM" flash on every move
  const msg = { t: 'req', kind, crawlerId: deckClaim(), dev: DEV, ...extra };
  if (window.NET && window.NET.status === 'on') window.NET.send(msg);
  else try { if (chan) chan.postMessage(msg); else if (window.opener) window.opener.postMessage(msg, '*'); } catch (e) {}
}
function dkLayout() {
  if (!IS_DECK) return;
  const on = !!dkMe(), b = document.body;
  b.classList.toggle('dkBoard', on); b.classList.toggle('dkMapView', on && dkMapView);
  const sw = $('#dkSwitch'); if (sw) sw.textContent = dkMapView ? '📋 Deck' : '🗺️ Map';
  if (on) requestAnimationFrame(() => { // fit the map when it first shows, or when the space it has changed (phone rotated, Deck/Map switch)
    const r = $('#wrap').getBoundingClientRect(), k = Math.round(r.width) + 'x' + Math.round(r.height);
    if (r.width > 0 && (!dkFitDone || dkFitDone !== k)) { fitView(); dkFitDone = k; } });
}
function dkMarkTokens() {
  if (!IS_DECK) return; const me = deckClaim(), lead = dkCanLead();
  document.querySelectorAll('#tokens .token').forEach(el => {
    el.classList.toggle('mine', (el.dataset.id === me && lead) || (el.dataset.party === '1' && lead));
    el.classList.toggle('inspd', !!deckInsp && deckInsp !== me && el.dataset.id === deckInsp);
  });
}
function dkShowNote() {
  const n = (state.deckNotes || {})[deckClaim()];
  if (dkSeenNote === null) { dkSeenNote = n ? n.id : ''; return; } // notes from before this deck opened stay quiet
  if (!n || n.id === dkSeenNote) return; dkSeenNote = n.id;
  const el = $('#deckToast'); if (!el) return;
  el.textContent = '⚠️ ' + n.text; el.classList.add('on'); clearTimeout(dkShowNote.h); dkShowNote.h = setTimeout(() => el.classList.remove('on'), 4500);
}
function dkPick(id) { // a tap on a token opens it in the Inspect tab
  if (!id) return; deckInsp = id; deckTab = 'inspect';
  if (!dkWide()) dkMapView = false;
  renderDeck(); renderBoard();
}
function dkRevert(d) {
  if (!d) return;
  if (d.partyTok) { state.party.x = d.start.x; state.party.y = d.start.y; return; }
  const t = tok(d.id); if (!t) return; t.x = d.start.x; t.y = d.start.y;
  (d.party || []).forEach(p => { const o = tok(p.id); if (o) { o.x = d.start.x + p.ox; o.y = d.start.y + p.oy; } });
}
function dkZoomBy(f) {
  const r = wrap.getBoundingClientRect(), mx = r.width / 2, my = r.height / 2, ns = clamp(view.s * f, 0.1, 6);
  view.tx = mx - (mx - view.tx) * (ns / view.s); view.ty = my - (my - view.ty) * (ns / view.s); view.s = ns; applyView();
}
function dkCenterMe() {
  const me = dkMe(); if (!me) return; const m = state.map, c = m.cell, r = wrap.getBoundingClientRect(), party = exploringParty() && state.party.set;
  const px = m.offX + (party ? state.party.x + .5 : me.x + num(me.size, 1) / 2) * c, py = m.offY + (party ? state.party.y + .5 : me.y + num(me.size, 1) / 2) * c;
  view.tx = r.width / 2 - px * view.s; view.ty = r.height / 2 - py * view.s; applyView();
}
if (IS_PLAYER) { // pinch zoom on touch screens (the TV and the decks)
  const pinchStart = () => { const [a, b] = [...dkPointers.values()]; dkPinch = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, s: view.s, tx: view.tx, ty: view.ty }; };
  wrap.addEventListener('pointerdown', e => {
    dkPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dkPointers.size === 2) {
      if (drag && drag.deck) { dkRevert(drag); drag = null; renderBoard(); }
      pan = null; dkDown = null; wrap.classList.remove('panning', 'dragging'); pinchStart(); e.stopImmediatePropagation(); return;
    }
    if (dkPointers.size > 2) { e.stopImmediatePropagation(); return; }
    if (!IS_DECK || e.button !== 0 || e.target.closest('#phaseBar,#pbChips,#maptools')) return;
    const el = e.target.closest('.token'); dkDown = { x: e.clientX, y: e.clientY, id: el ? (el.dataset.party === '1' ? deckClaim() : el.dataset.id) : '' };
    const me = dkMe(); if (!el || !me || !dkCanLead()) return;
    const b = toBoard(e), m = state.map;
    if (el.dataset.party === '1') drag = { deck: true, partyTok: true, dx: b.x - (m.offX + state.party.x * m.cell), dy: b.y - (m.offY + state.party.y * m.cell), moved: false, start: { x: state.party.x, y: state.party.y } };
    else if (el.dataset.id === me.id) {
      drag = { deck: true, id: me.id, dx: b.x - (m.offX + me.x * m.cell), dy: b.y - (m.offY + me.y * m.cell), moved: false, start: { x: me.x, y: me.y } };
      if (state.mode === 'explore' && !state.combat.active) drag.party = state.tokens.filter(o => o.kind === 'crawler' && o.id !== me.id && !o.dead).map(o => ({ id: o.id, ox: o.x - me.x, oy: o.y - me.y }));
    } else return; // someone else's token: a tap inspects it, a drag pans the map
    e.stopImmediatePropagation(); wrap.setPointerCapture(e.pointerId); wrap.classList.add('dragging');
  }, true);
  wrap.addEventListener('pointermove', e => {
    if (dkPointers.has(e.pointerId)) dkPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!dkPinch || dkPointers.size < 2) return;
    e.stopImmediatePropagation();
    const [a, b] = [...dkPointers.values()], r = wrap.getBoundingClientRect(), P = dkPinch;
    const ns = clamp(P.s * Math.hypot(a.x - b.x, a.y - b.y) / P.d, 0.1, 6);
    const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top, ox = P.cx - r.left, oy = P.cy - r.top;
    view.s = ns; view.tx = cx - (ox - P.tx) * (ns / P.s); view.ty = cy - (oy - P.ty) * (ns / P.s); applyView();
  }, true);
  const up = e => {
    dkPointers.delete(e.pointerId);
    if (dkPinch) { if (dkPointers.size < 2) dkPinch = null; e.stopImmediatePropagation(); return; }
    if (!IS_DECK) return;
    if (drag && drag.deck) {
      e.stopImmediatePropagation(); const d = drag; drag = null; wrap.classList.remove('dragging'); dkDown = null;
      if (d.moved && e.type === 'pointerup') {
        if (d.partyTok) dkSend('deckParty', { x: Math.round(state.party.x), y: Math.round(state.party.y) });
        else { const t = tok(d.id); if (t) { t.x = Math.round(t.x); t.y = Math.round(t.y); dkSend('deckMove', { x: t.x, y: t.y }); } }
      } else { dkRevert(d); if (!d.moved) dkPick(d.partyTok ? deckClaim() : d.id); }
      renderBoard(); return;
    }
    const dn = dkDown; dkDown = null;
    if (dn && dn.id && e.type === 'pointerup' && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 6) dkPick(dn.id);
  };
  wrap.addEventListener('pointerup', up, true); wrap.addEventListener('pointercancel', up, true);
}
if (IS_DECK) {
  const z = document.createElement('div'); z.id = 'dkZoom';
  z.innerHTML = '<button data-dkz="in" title="Zoom in">＋</button><button data-dkz="out" title="Zoom out">－</button><button data-dkz="me" title="Center on my crawler">◎</button><button data-dkz="fit" title="Show the whole map">⤢</button>';
  document.body.appendChild(z);
  const sw = document.createElement('button'); sw.id = 'dkSwitch'; sw.textContent = '🗺️ Map'; document.body.appendChild(sw);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-dkins],[data-dkatk],[data-dktgt],[data-dkz],[data-dkmap],#dkSwitch'); if (!b || b.disabled) return;
    if (b.id === 'dkSwitch' || b.dataset.dkmap != null) { dkMapView = b.id === 'dkSwitch' ? !dkMapView : true; dkLayout(); return; }
    if (b.dataset.dkz) { const k = b.dataset.dkz; if (k === 'in') dkZoomBy(1.25); else if (k === 'out') dkZoomBy(0.8); else if (k === 'me') dkCenterMe(); else fitView(); return; }
    if (b.dataset.dkins) { deckInsp = b.dataset.dkins; renderDeck(); renderBoard(); return; }
    if (b.dataset.dktgt) { deckTgt = b.dataset.dktgt; renderDeck(); return; }
    if (b.dataset.dkatk != null) { deckTgt = b.dataset.tgt; deckSend('deckAtk', { k: num(b.dataset.dkatk), target: b.dataset.tgt }); }
  });
  window.addEventListener('resize', () => dkLayout());
  renderDeck = (orig => function () { orig(); try { dkLayout(); dkMarkTokens(); dkShowNote(); } catch (e) {} })(renderDeck);
  renderBoard = (orig => function (...a) { const r = orig(...a); try { dkMarkTokens(); } catch (e) {} return r; })(renderBoard);
  handleMsg = (orig => function (m) { if (m && m.t === 'map') dkFitDone = false; return orig(m); })(handleMsg);
}

// ----- Player deck: the Inspect tab. Your crawler in full; allies and mobs only as the players see them (no mob stats or DCs) -----
function dkHBBar(cur, max) { const p = max ? clamp(num(cur) / max, 0, 1) : 0; return `<div class="dkHB"><i style="width:${Math.round(p * 100)}%;background:${HB_COLORS[hbBand(num(cur), max)]}"></i></div>`; }
function dkChips(t) {
  const b = (t.buffs || []).map(x => `<span class="chip buff" data-tip="b:${esc(x.name)}">${esc(x.name)}${modText(x.mods) ? ` <i>${esc(modText(x.mods))}</i>` : ''}${x.rounds != null ? ` (${x.rounds}r)` : ''}</span>`);
  const d = (t.debuffs || []).map(x => `<span class="chip" data-tip="d:${esc(x.name)}">${esc(x.name)}${x.stacks > 1 ? ' ×' + x.stacks : ''}${x.rounds != null ? ` (${x.rounds}r)` : ''}</span>`);
  return b.length || d.length ? `<div class="row chips">${b.join('')}${d.join('')}</div>` : '<div class="muted small">No Buffs or Debuffs.</div>';
}
function dkHead(t, sub) {
  return `${portraitHTML(t)}<div class="insp-head"><span class="dot" style="background:${esc(t.color)};width:16px;height:16px"></span><b class="big grow">${esc(t.name)}</b>
    ${t.dead ? '<span class="bad">dead</span>' : t.dying != null ? `<span class="bad">Dying ${t.dying}</span>` : ''}</div><div class="muted small" style="margin:-4px 0 6px">${sub}</div>`;
}
function deckInspectHTML(me) {
  const seen = [me, ...state.tokens.filter(x => x.id !== me.id && !x.hidden && inScene(x) && (x.kind === 'crawler' || (x.kind === 'mob' && !x.dead)))];
  const t = seen.find(x => x.id === deckInsp) || me;
  const pick = `<div class="dkInsPick">${seen.map(x => `<button class="sm ${x.id === t.id ? 'on' : ''}" data-dkins="${x.id}">${x.id === me.id ? '⭐ ' : x.kind === 'mob' ? (isBoss(x) ? '💀 ' : '👹 ') : '🛡️ '}${esc(x.name)}</button>`).join('')}</div>
    <div class="muted small" style="margin-bottom:6px">Tap a token on the map, or pick one here.${dkWide() ? '' : ' <button class="sm" data-dkmap="1">🗺️ Open the map</button>'}</div>`;
  return pick + (t.kind === 'mob' ? dkInspMob(me, t) : dkInspCrawler(me, t));
}
function dkInspCrawler(me, t) {
  const c = state.combat, mine = t.id === me.id, tile = (k, v, sub = '') => `<div class="tile"><span>${k}</span><b>${v}</b>${sub ? `<i>${sub}</i>` : ''}</div>`;
  const adv = (t.advVs || []).filter(id => tok(id) && !tok(id).dead);
  let h = `<div class="sec">${dkHead(t, `${t.pet ? 'Pet' : 'Crawler'} · Level ${t.level}${t.race ? ' · ' + esc(t.race) : ''}${t.cls ? ' ' + esc(t.cls) : ''}${mine ? '' : ` · ${distFt(me, t)} ft from you`}`)}
    <div class="row small"><b>HB ${t.hb}/${t.hbSlots}</b>${mpMax(t) ? `<b class="mp" style="margin-left:10px">MP ${t.mp}/${mpMax(t)}</b>` : ''}</div>${dkHBBar(t.hb, Math.max(1, t.hbSlots))}
    ${c.active ? `<div class="kv small" style="margin:4px 0 8px"><span>Actions</span><b>${t.actions} ${actionDots(t)}</b></div>` : ''}
    <div class="tiles">${tile('Evade', `+${statMod(st(t, 'dex')) + gearMod(t, 'evade')}`, 'roll vs DC')}${tile('Move', t.move + ' ft', '+10 ft Step')}${tile('DR', drOf(t))}${tile('AI Favor', '★ ' + t.favor)}</div>
    ${adv.length ? `<div class="row"><span class="chip" style="background:#163a22;border-color:#3fbf5f;padding-right:8px">Advantage ready vs ${adv.map(id => esc(tok(id).name)).join(', ')}</span></div>` : ''}
    ${inspStats(t)}<div class="subhead">Buffs and Debuffs</div>${dkChips(t)}</div>`;
  if (!mine) return h;
  if (c.active && c.round > 0) {
    let mv = ''; try { const b = moveBudget(t); mv = `Moved ${num(t.mv && t.mv.used)} ft this round · ${Math.max(0, b.free)} ft of Steps left · each Move Action adds ${num(t.move, 20)} ft`; } catch (e) {}
    h += `<div class="sec"><h3>Movement</h3><div class="small">${mv}</div><div class="muted small">${c.step === 1 ? 'Step 2 (React): drag your token to plan a 10 ft Step.' : c.step === 0 || c.step === 2 ? 'Crawlers move in Step 4 (Act).' : 'Drag your token on the map to move.'}</div>
      ${t.planStep ? '<div class="small ok">Step planned: it happens after the Mob attacks resolve.</div>' : ''}</div>`;
    if (c.step >= 1 && c.step <= 2) {
      const inc = incomingFor(t);
      h += `<div class="sec"><h3>Incoming</h3>${inc.map(({ d, zone }) => { const m = tok(d.mobId), ev = state.evades[`${d.id}:${t.id}`];
        return `<div class="row small"><b>${esc(m ? m.name : 'A mob')}</b><span>${esc(d.attackName || '')}${zone && zone !== 'single' ? ` · ${zone === 'splash' ? 'Splash' : 'area'}` : ''}</span><span class="grow"></span>
          ${ev ? `<span class="${SUCCESS_TIERS.includes(ev.tier) ? 'ok' : 'bad'}">${esc(ev.tier)}</span>` : `<span class="muted">${c.step === 1 ? 'not rolled' : 'no Evade'}</span>`}</div>`; }).join('') || '<div class="muted small">Nothing aimed at you.</div>'}
        ${c.step === 1 ? '<div class="muted small">Evade and Lock in from the ⚔️ Combat tab.</div>' : ''}</div>`;
    }
  }
  const atks = crawlerAttacks(t), tg = deckTargets(), ok = deckCanAct(t);
  h += `<div class="sec"><h3>Actions</h3>${atks.map((a, i) => { const inR = tg.filter(x => distFt(t, x) <= num(a.range, 5));
    return `<div class="atkCard"><div class="t"><b>${esc(a.name)}</b>${a.fromSkill ? `<span class="tag atk">R${a.rank}</span>` : ''}${a.viaItem ? `<span class="tag" title="Innate to ${esc(a.from)}: no Mana, doesn't level up">✨ ${esc(a.from)}</span>` : ''}${a.wname ? `<span class="tag">${esc(a.wname)}</span>` : ''}${a.ammo ? `<span class="tag ${a.ammoLeft ? '' : 'bad'}" title="${esc(AMMO_NAME[a.ammo])} left">🏹 ${a.ammoLeft}</span>` : ''}<span class="muted small">+${num(a.hit)} to hit · ${esc(a.dmg)} ${esc(a.type || '')} · ${rangeLabel(a)}</span></div>
      ${inR.length ? `<div class="row chips" style="margin-top:4px">${inR.map(x => `<button class="sm tgtBtn ${ok ? 'pri' : ''}${losOK(t, x) ? '' : ' warn'}" data-dkatk="${i}" data-tgt="${x.id}" ${ok ? '' : 'disabled'} title="${esc(x.name)} · ${distFt(t, x)} ft${losOK(t, x) ? '' : ' · no line of sight'}">${tgtAbbr(x)}</button>`).join('')}</div>` : '<div class="muted small">No one in range.</div>'}</div>`; }).join('') || '<div class="muted small">No attacks yet.</div>'}
    ${c.active && !ok ? `<div class="muted small">${!actPhase() ? 'Attacks happen in Step 4 (Act).' : 'No Actions left this round.'}</div>` : ''}</div>`;
  return h;
}
function dkInspMob(me, m) {
  const tier = isBoss(m) ? `${m.tier} Boss` : m.tier === 'elite' ? 'Elite' : 'Mob', d = distFt(me, m), los = losOK(me, m), atks = crawlerAttacks(me), ok = deckCanAct(me);
  return `<div class="sec">${dkHead(m, `${esc(tier)}${SIZE_CLASSES[m.sizeClass] ? ' · ' + SIZE_CLASSES[m.sizeClass] : ''}`)}
    <div class="row small"><b>Health ${num(m.hb)}%</b></div>${dkHBBar(num(m.hb), 100)}
    <div class="tiles"><div class="tile"><span>Distance</span><b>${d} ft</b></div><div class="tile"><span>Line of sight</span><b>${los ? '✓ Yes' : '⚠ No'}</b></div></div>
    <div class="subhead">Buffs and Debuffs</div>${dkChips(m)}</div>
    <div class="sec"><h3>Your attacks</h3>${atks.map((a, i) => { const inR = d <= num(a.range, 5);
      return `<div class="row small"><span class="grow"><b>${esc(a.name)}</b> <span class="muted">${rangeLabel(a)}${inR ? '' : ' · out of range'}</span></span><button class="sm ${inR && ok ? 'pri' : ''}" data-dkatk="${i}" data-tgt="${m.id}" ${inR && ok ? '' : 'disabled'}>Attack</button></div>`; }).join('') || '<div class="muted small">No attacks yet.</div>'}
      <div class="row" style="margin-top:6px"><button class="sm" data-dktgt="${m.id}">${deckTgt === m.id ? '✓ Your target' : '🎯 Make this my target'}</button></div>
      <div class="muted small">Mob stats and DCs stay with the GM.</div></div>`;
}


