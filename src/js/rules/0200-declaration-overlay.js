/* ---------- Declaration overlay: ghosts, attack lines, themed area templates ---------- */
let boardMode = null; // { kind: 'move' | 'aim', declId, hover: {x,y} }
function animFor(kind) {
  if (kind === 'flicker') return `<animate attributeName="fill-opacity" values=".22;.46;.28;.52;.25;.4;.22" dur="1.1s" repeatCount="indefinite"/>`;
  if (kind === 'crackle') return `<animate attributeName="stroke-dashoffset" values="0;24" dur=".35s" repeatCount="indefinite"/><animate attributeName="fill-opacity" values=".15;.32;.12;.28;.15" dur=".5s" repeatCount="indefinite"/>`;
  if (kind === 'ripple') return `<animate attributeName="stroke-width" values="1;5;1" dur="1.2s" repeatCount="indefinite"/><animate attributeName="fill-opacity" values=".15;.3;.15" dur="1.2s" repeatCount="indefinite"/>`;
  return `<animate attributeName="fill-opacity" values=".16;.36;.16" dur="2.2s" repeatCount="indefinite"/>`;
}
function shapeEl(tag, attrs, th, splash) {
  const a = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ');
  return splash
    ? `<${tag} ${a} fill="${th.c}" fill-opacity=".1" stroke="${th.s}" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="4 4"/>`
    : `<${tag} ${a} fill="${th.c}" fill-opacity=".3" stroke="${th.s}" stroke-width="2" ${th.anim === 'crackle' ? 'stroke-dasharray="7 5"' : ''}>${animFor(th.anim)}</${tag}>`;
}
function declsSVG() {
  const m = state.map, c = m.cell, X = v => m.offX + v * c, Y = v => m.offY + v * c;
  let g = '';
  for (const d of state.decls) {
    if (d.resolved) continue;
    const mob = tok(d.mobId); if (!mob) continue;
    // previous position (before this declaration's move)
    let prev = { x: mob.x, y: mob.y };
    for (const x of declsOf(d.mobId)) { if (x.id === d.id) break; if (x.moveTo) prev = { ...x.moveTo }; }
    const ctr = p => ({ x: X(p.x + mob.size / 2), y: Y(p.y + mob.size / 2) });
    if (d.moveTo) {
      const a = ctr(prev), b = ctr(d.moveTo), rr = mob.size * c / 2 * 0.92;
      g += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-dasharray="6 6"/>`;
      g += `<circle cx="${b.x}" cy="${b.y}" r="${rr}" fill="${esc(mob.color)}" fill-opacity=".32" stroke="#fff" stroke-opacity=".8" stroke-width="2" stroke-dasharray="5 4"/>`;
      g += `<text x="${b.x}" y="${b.y + 5}" fill="#fff" fill-opacity=".85" font-size="${Math.max(11, rr * 0.7)}" font-weight="800" text-anchor="middle" font-family="system-ui">${esc(initials(mob.name))}</text>`;
    }
    const pos = mobPosForDecl(d), th = theme(d.type), mc = { x: pos.x + pos.size / 2, y: pos.y + pos.size / 2 };
    const ar = d.areaSpec;
    const aim = d.aim || (boardMode && boardMode.kind === 'aim' && boardMode.declId === d.id ? boardMode.hover : null);
    if (ar) {
      const r = ar.len / 5, sp = ar.splash / 5;
      if ((ar.shape === 'Blast' || ar.shape === 'Splash') && aim) {
        const ox = Math.floor(aim.x), oy = Math.floor(aim.y), rr = ar.shape === 'Splash' ? 0 : r;
        if (sp) g += shapeEl('rect', { x: X(ox - rr - sp), y: Y(oy - rr - sp), width: (2 * (rr + sp) + 1) * c, height: (2 * (rr + sp) + 1) * c, rx: c * .5 }, th, true);
        g += shapeEl('rect', { x: X(ox - rr), y: Y(oy - rr), width: (2 * rr + 1) * c, height: (2 * rr + 1) * c, rx: c * .45 }, th, false);
        const a = { x: X(mc.x), y: Y(mc.y) };
        g += `<line x1="${a.x}" y1="${a.y}" x2="${X(ox + .5)}" y2="${Y(oy + .5)}" stroke="${th.s}" stroke-opacity=".6" stroke-width="2" stroke-dasharray="3 5"/>`;
      } else if (ar.shape === 'Burst') {
        if (sp) g += shapeEl('rect', { x: X(pos.x - r - sp), y: Y(pos.y - r - sp), width: (pos.size + 2 * (r + sp)) * c, height: (pos.size + 2 * (r + sp)) * c, rx: c * .6 }, th, true);
        g += shapeEl('rect', { x: X(pos.x - r), y: Y(pos.y - r), width: (pos.size + 2 * r) * c, height: (pos.size + 2 * r) * c, rx: c * .55 }, th, false);
      } else if ((ar.shape === 'Cone' || ar.shape === 'Line') && aim) {
        const ang = Math.atan2(aim.y - mc.y, aim.x - mc.x);
        if (ar.shape === 'Cone') {
          const sector = (R, op) => { const a0 = ang - Math.PI / 6, a1 = ang + Math.PI / 6;
            return { d: `M${X(mc.x)} ${Y(mc.y)} L${X(mc.x + R * Math.cos(a0))} ${Y(mc.y + R * Math.sin(a0))} A${R * c} ${R * c} 0 0 1 ${X(mc.x + R * Math.cos(a1))} ${Y(mc.y + R * Math.sin(a1))} Z` }; };
          if (sp) g += shapeEl('path', sector(r + sp + pos.size / 2), th, true);
          g += shapeEl('path', sector(r + pos.size / 2), th, false);
        } else {
          const ux = Math.cos(ang), uy = Math.sin(ang), px = -uy * .5, py = ux * .5;
          const poly = (L0, L1) => ({ points: [[L0, 1], [L1, 1], [L1, -1], [L0, -1]].map(([L, k]) => `${X(mc.x + ux * L + px * k)},${Y(mc.y + uy * L + py * k)}`).join(' ') });
          const st = pos.size / 2;
          if (sp) g += shapeEl('polygon', poly(st + r, st + r + sp), th, true);
          g += shapeEl('polygon', poly(st, st + r), th, false);
        }
      }
    } else if (d.targetId) {
      const t = tok(d.targetId);
      if (t) {
        const a = { x: X(mc.x), y: Y(mc.y) }, b = { x: X(t.x + t.size / 2), y: Y(t.y + t.size / 2) };
        g += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${th.c}" stroke-width="3.5" stroke-opacity=".85" stroke-dasharray="10 5"><animate attributeName="stroke-dashoffset" values="30;0" dur=".9s" repeatCount="indefinite"/></line>`;
        g += `<circle cx="${b.x}" cy="${b.y}" r="${t.size * c * .62}" fill="none" stroke="${th.c}" stroke-width="2.5" stroke-opacity=".9"><animate attributeName="r" values="${t.size * c * .55};${t.size * c * .68};${t.size * c * .55}" dur="1.2s" repeatCount="indefinite"/></circle>`;
      }
    }
    // label
    if (d.attackName) {
      const stack = declsOf(d.mobId).filter(x => !x.resolved && x.attackName).findIndex(x => x.id === d.id);
      const lx = X(mc.x), ly = Y(pos.y) - 10 - Math.max(0, stack) * 21, w = Math.max(60, d.attackName.length * 7 + 26);
      g += `<rect x="${lx - w / 2}" y="${ly - 14}" width="${w}" height="18" rx="5" fill="#111" fill-opacity=".85" stroke="${th.c}"/>`;
      g += `<text x="${lx}" y="${ly}" fill="#fff" font-size="11" font-weight="700" text-anchor="middle" font-family="system-ui">${esc(d.attackName)}</text>`;
    }
  }
  // move-mode hover ghost
  if (boardMode && boardMode.kind === 'move' && boardMode.hover && !(boardMode.dragging && !boardMode.movedOnce)) {
    const d = state.decls.find(x => x.id === boardMode.declId), mob = d && tok(d.mobId);
    if (mob) { const p = cellForMove(mob, boardMode.hover), st = plannedPos(mob), h = boardMode.hover; g += `<rect x="${X(p.x)}" y="${Y(p.y)}" width="${mob.size * c}" height="${mob.size * c}" rx="${c * .5}" fill="#fff" fill-opacity=".12" stroke="#fff" stroke-dasharray="4 4"/>`;
      // v.0113: a smooth ghost under the pointer, tied back to where the mob starts; it snaps to the dashed square on drop
      g += `<line x1="${X(st.x + mob.size / 2)}" y1="${Y(st.y + mob.size / 2)}" x2="${X(h.x)}" y2="${Y(h.y)}" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>`;
      g += `<circle cx="${X(h.x)}" cy="${Y(h.y)}" r="${mob.size * c * .42}" fill="${esc(mob.color || '#ef4444')}" fill-opacity=".35" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>`; }
  }
  return g;
}
// Movement rings for the selected token in Phase 1 (Declare) and Phase 4 (Act): Step · Move + Step · second Move + Step (p. 69)
function moveRingsSVG() { return ''; } // replaced by the reachable-area flood on the move layer (see moveFieldDraw)
const cellForMove = (mob, h) => ({ x: Math.max(0, Math.floor(h.x - mob.size / 2 + .5)), y: Math.max(0, Math.floor(h.y - mob.size / 2 + .5)) });
function setBanner() {
  const b = $('#modeBanner'); if (!b) return;
  if (!boardMode) { b.style.display = 'none'; $('#wrap').classList.remove('aiming'); return; }
  b.style.display = 'block'; $('#wrap').classList.add('aiming');
  b.textContent = boardMode.kind === 'object' ? `Placing ${boardMode.def.name}: click squares to place (keeps placing). Right-click or Esc to stop.`
    : boardMode.kind === 'ruler' ? 'Ruler: drag from square to square. 5 ft a square (diagonals count 5 ft too). Right-click clears, Esc to finish.'
    : boardMode.kind === 'props' ? (boardMode.place ? `Placing ${assetLabel(boardMode.place)}: click to place (keeps placing). R rotates 90°, Shift+R 15°, hold Alt to skip snapping. Right-click or Esc to stop.` : 'Props: click a prop to select it, drag to move, R rotates, Delete or right-click removes. Pick art in the Assets tab. Esc to finish.')
    : boardMode.kind === 'wall' ? 'Wall: click anywhere to draw a wall (keeps going from the last point; ends snap to nearby wall ends, hold Shift to snap to grid corners). Squares left less than half open turn red: nobody can stand there. Right-click a wall to delete it, or to stop the line. Esc to finish.'
    : boardMode.kind === 'window' ? 'Window: click anywhere to draw a window (blocks movement, not sight or light). Shift snaps to grid corners. Right-click one to delete it. Esc to finish.'
    : boardMode.kind === 'sight' ? 'Sight line: blocks sight and light but not movement. Put it on the inner face of the wall art so players still see the details. Shift snaps to grid corners. Right-click one to delete it. Esc to finish.'
    : boardMode.kind === 'move' ? 'Move line: blocks movement but not sight or light. Put it in front of wall details so nobody walks onto them. Shift snaps to grid corners. Right-click one to delete it. Esc to finish.'
    : boardMode.kind === 'door' ? 'Door: click a wall to make that square a door, click again to open it, again to make it a wall.'
    : boardMode.kind === 'light' ? 'Light: click to place a light. Right-click a light to remove it. Esc to finish.'
    : boardMode.kind === 'paint' ? (boardMode.brush === 'elev' ? `Height: left-drag paints ${num(elevUI.level) ? (num(elevUI.level) > 0 ? '+' : '−') + Math.abs(num(elevUI.level)) * 5 + ' ft' : 'ground level (0 ft), to fix mistakes'} (pick the height on the toolbar), right-drag puts it back to ground level. Esc to stop.` : boardMode.brush === 'rough' ? 'Difficult Terrain: left-drag to paint it, right-drag to remove it. Moving through it costs double. Esc to stop.' : boardMode.brush === 'safe' ? 'Saferoom: left-drag to paint it, right-drag to remove it. Esc or click Saferoom again to stop.' : `Painting: ${(BRUSHES.find(x => x[0] === boardMode.brush) || ['', ''])[1]}. Drag across the map. Esc or click the brush again to stop.`) : boardMode.kind === 'move' ? 'Click where the mob will move (ghost only). Esc to cancel.' : 'Click to aim the area attack. Esc to cancel.';
}

