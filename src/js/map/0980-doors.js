/* ---------- v.0069: doors open and close during play — the GM clicks a door marker; a crawler opens a door next to them from their deck ---------- */
// Door markers sit on every door (drawn with the Door tool or placed as a door prop). Clicking one flips it open/closed only,
// never back into a wall (the Door build tool still cycles wall → door → open → wall). Players only see doors next to
// squares they have explored or can see. A deck can only work a door its crawler (or the party token) is standing next to.
const isDoorW = w => w && (w[4] === 'door' || w[4] === 'open');
function doorMid(w) { return { x: (w[0] + w[2]) / 2, y: (w[1] + w[3]) / 2 }; }
function doorCells(w) { // the squares on both sides of the door's middle
  const L = Math.hypot(w[2] - w[0], w[3] - w[1]) || 1, nx = -(w[3] - w[1]) / L, ny = (w[2] - w[0]) / L, m = doorMid(w);
  return [CK(Math.floor(m.x + nx * .3), Math.floor(m.y + ny * .3)), CK(Math.floor(m.x - nx * .3), Math.floor(m.y - ny * .3))];
}
function doorFind(c) { return (state.walls || []).find(w => isDoorW(w) && [0, 1, 2, 3].every(k => Math.abs(num(w[k]) - num(c[k])) < .01)); }
function doorReach(t, w) { // standing next to the door: the token's edge within half a square of the door line
  const party = exploringParty() && state.party.set, s = party ? 1 : Math.max(1, num(t.size, 1));
  const cx = (party ? state.party.x : t.x) + s / 2, cy = (party ? state.party.y : t.y) + s / 2;
  const [x1, y1, x2, y2] = w, dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1, u = clamp(((cx - x1) * dx + (cy - y1) * dy) / L2, 0, 1);
  return Math.hypot(cx - (x1 + u * dx), cy - (y1 + u * dy)) <= s / 2 + .55;
}
const doorFight = () => state.combat.active && state.combat.round > 0; // v.0078: in combat a door takes 1 Action, in Step 4 (Act) only
function doorFlip(w) { w[4] = w[4] === 'open' ? 'door' : 'open'; return w[4] === 'open'; }
function doorMarksHTML() {
  if (IS_TV) return '';
  if (!IS_PLAYER && boardMode && [...LINE_KINDS, 'door', 'light'].includes(boardMode.kind)) return ''; // build tools draw the lines themselves
  const m = state.map, c = m.cell; let vis = null;
  if (IS_PLAYER && state.fog && state.fog.on) { vis = new Set(state.fog.explored || []); try { litCells().forEach(k => vis.add(k)); } catch (e) {} }
  const me = IS_DECK ? tok(deckClaim()) : null;
  return (state.walls || []).map(w => {
    if (!isDoorW(w) || (vis && !doorCells(w).some(k => vis.has(k)))) return '';
    const p = doorMid(w), z = Math.max(14, c * .42), open = w[4] === 'open', near = me && !me.dead && doorReach(me, w);
    const tip = IS_PLAYER ? (near ? `${open ? 'Open' : 'Closed'} door: tap to ${open ? 'close' : 'open'} it${doorFight() ? ' (1 Action, Step 4)' : ''}` : `${open ? 'Open' : 'Closed'} door: stand next to it to ${open ? 'close' : 'open'} it`) : `${open ? 'Open' : 'Closed'} door: click to ${open ? 'close' : 'open'}`;
    return `<div class="doorMk ${open ? 'open' : ''} ${IS_PLAYER && !near ? 'far' : ''}" data-door="${[w[0], w[1], w[2], w[3]].join(',')}" title="${tip}" style="left:${m.offX + p.x * c - z / 2}px;top:${m.offY + p.y * c - z / 2}px;width:${z}px;height:${z}px;font-size:${z * .6}px">${open ? '◫' : '🚪'}</div>`;
  }).join('');
}
renderBoard = (orig => function (...a) {
  const r = orig(...a);
  try { let el = $('#doorMarks'); if (!el) { el = document.createElement('div'); el.id = 'doorMarks'; $('#board').appendChild(el); }
    const h = doorMarksHTML(); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } } catch (e) {}
  return r;
})(renderBoard);
wrap.addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('.doorMk'); if (!el || e.button !== 0 || IS_TV) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const c = el.dataset.door.split(',').map(Number);
  if (IS_DECK) {
    const me = tok(deckClaim()), w = doorFind(c); if (!me || !w) return;
    const why = !doorReach(me, w) ? 'Move next to the door first.' : doorFight() && state.combat.step !== 3 ? 'In combat, doors open and close in Step 4 (Act).' : doorFight() && num(me.actions) < 1 ? 'No Actions left: a door takes 1 Action.' : '';
    if (why) { const n = $('#deckToast'); if (n) { n.textContent = why; n.classList.add('on'); setTimeout(() => n.classList.remove('on'), 2600); } return; }
    dkSend('deckDoor', { door: c }); return;
  }
  if (IS_PLAYER) return;
  const w = doorFind(c); if (!w) return;
  mutate(() => { const open = doorFlip(w); log(`🚪 The GM ${open ? 'opens' : 'closes'} a door.`); });
}, true);
handleRequest = (orig => function (m) {
  if (m && m.kind === 'deckDoor') {
    const t = deckClaimOK(m); if (!t) return;
    const w = doorFind(Array.isArray(m.door) ? m.door : []);
    if (!w) deckNote(t, 'That door is gone.');
    else if (t.dead || t.dying != null) deckNote(t, `${t.name} can't do that right now.`);
    else if (state.combat.active && debuffBlock(t, 'other')) deckNote(t, debuffBlock(t, 'other'));
    else if (!doorReach(t, w)) deckNote(t, `${t.name} has to stand next to the door.`);
    else if (doorFight() && state.combat.step !== 3) deckNote(t, 'In combat, doors open and close in Step 4 (Act).');
    else if (doorFight() && num(t.actions) < 1) deckNote(t, `${t.name} has no Actions left. A door takes 1 Action.`);
    else { pushUndo(JSON.stringify(state)); const open = doorFlip(w); if (doorFight()) t.actions--; log(`🚪 ${t.name} ${open ? 'opens' : 'closes'} a door${doorFight() ? ' (1 Action)' : ''}.`); }
    commit(); return;
  }
  return orig(m);
})(handleRequest);


